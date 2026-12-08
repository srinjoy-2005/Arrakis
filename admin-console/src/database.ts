import pg from "pg";
import type { AdminEvent, AdminPeriod, AdminPostDetail, AdminPostSummary } from "../../packages/contracts/src/admin-console.ts";

const windows: Record<AdminPeriod, string | null> = { "24h": "24 hours", "7d": "7 days", "30d": "30 days", all: null };
let pool: pg.Pool | undefined;

export function parsePeriod(value: string | null): AdminPeriod {
  if (value === null) return "7d";
  if (!Object.hasOwn(windows, value)) throw new Error("invalid_period");
  return value as AdminPeriod;
}

// Read-only applies inside each transaction, including when using a transaction pooler.
async function read<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  if (!process.env.DATABASE_URL) throw new Error("database_unconfigured");
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 5000 });
    pool.on("error", () => console.error("[admin] An idle database connection was interrupted."));
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await client.query("SET LOCAL statement_timeout = '8s'");
    const value = await work(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally { client.release(); }
}

// Older or unexpected event payloads must not break analytics casts.
const numeric = (key: string) => `CASE WHEN jsonb_typeof(details->'${key}') = 'number' THEN (details->>'${key}')::numeric END`;
const summaries = `
  WITH selected AS (
    SELECT * FROM arrakis.interaction_events
    WHERE ($1::interval IS NULL OR occurred_at >= now() - $1::interval)
      AND ($2::int IS NULL OR project_id = $2)
  ), activity AS (
    SELECT project_id, count(*)::int AS events, count(DISTINCT actor_id)::int AS actors,
      count(*) FILTER (WHERE event_type = 'view')::int AS views,
      count(*) FILTER (WHERE event_type = 'try_clicked')::int AS tries,
      count(*) FILTER (WHERE event_type = 'share')::int AS shares,
      count(*) FILTER (WHERE event_type = 'post_liked')::int AS likes_added,
      count(*) FILTER (WHERE event_type = 'post_unliked')::int AS likes_removed,
      count(*) FILTER (WHERE event_type = 'comment_created')::int AS comments_added,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry')::int AS previews,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->>'quick_feedback_tag' IS NULL)::int AS no_feedback,
      round(avg(${numeric("value")}) FILTER (WHERE event_type = 'view'), 1)::float8 AS average_feed_dwell,
      round(avg(${numeric("active_dwell_seconds")}) FILTER (WHERE event_type = 'sandbox_telemetry'), 1)::float8 AS average_preview_dwell,
      round(avg(${numeric("interaction_bursts")}) FILTER (WHERE event_type = 'sandbox_telemetry'), 1)::float8 AS average_bursts,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->>'quick_feedback_tag' = 'WORKS_GREAT')::int AS works_great,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->>'quick_feedback_tag' = 'BUGGY')::int AS buggy,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->>'run_tier' = 'BOUNCE')::int AS bounce,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->>'run_tier' = 'SINGLE')::int AS single,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->>'run_tier' = 'MULTI')::int AS multi,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->'health_ok' = 'true'::jsonb)::int AS healthy_checks,
      count(*) FILTER (WHERE event_type = 'sandbox_telemetry' AND details->'health_ok' = 'false'::jsonb)::int AS failed_checks,
      max(occurred_at) AS last_event
    FROM selected GROUP BY project_id
  )
  SELECT p.id, p.title, u.username AS author, p.category, p.created_at,
    ${["events", "actors", "views", "tries", "shares", "likes_added", "likes_removed", "comments_added", "previews", "no_feedback", "works_great", "buggy", "bounce", "single", "multi", "healthy_checks", "failed_checks"].map(key => `COALESCE(a.${key}, 0) AS ${key}`).join(", ")},
    a.average_feed_dwell, a.average_preview_dwell, a.average_bursts, a.last_event,
    (SELECT count(*)::int FROM arrakis.project_likes WHERE project_id = p.id) AS current_likes,
    (SELECT count(*)::int FROM arrakis.comments WHERE project_id = p.id AND deleted_at IS NULL) AS current_comments
  FROM arrakis.projects p JOIN arrakis.users u ON u.id = p.user_id
  LEFT JOIN activity a ON a.project_id = p.id
  WHERE ($2::int IS NULL OR p.id = $2)
  ORDER BY events DESC, p.id DESC`;

export const listPosts = (period: AdminPeriod) => read(async client =>
  (await client.query<AdminPostSummary>(summaries, [windows[period], null])).rows);

export function decodeCursor(value: string | null): { time: string; id: string } | null {
  if (!value) return null;
  try {
    const result: unknown = JSON.parse(Buffer.from(value, "base64url").toString());
    if (!result || typeof result !== "object" || !("time" in result) || !("id" in result) ||
      typeof result.time !== "string" || Number.isNaN(Date.parse(result.time)) ||
      typeof result.id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(result.id)) throw new Error();
    return { time: result.time, id: result.id };
  } catch { throw new Error("invalid_cursor"); }
}

export function getPost(id: number, period: AdminPeriod, type: string | null, cursor: string | null): Promise<AdminPostDetail | null> {
  const after = decodeCursor(cursor);
  return read(async client => {
    const post = (await client.query<AdminPostSummary>(summaries, [windows[period], id])).rows[0];
    if (!post) return null;
    const parameters = [id, windows[period]];
    const daily = await client.query<AdminPostDetail["daily"][number]>(`
      SELECT to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS events,
        count(*) FILTER (WHERE event_type = 'view')::int AS views,
        count(*) FILTER (WHERE event_type = 'sandbox_telemetry')::int AS previews
      FROM arrakis.interaction_events WHERE project_id = $1
        AND ($2::interval IS NULL OR occurred_at >= now() - $2::interval)
      GROUP BY day ORDER BY day`, parameters);
    const eventTypes = await client.query<{ type: string; count: number }>(`
      SELECT event_type AS type, count(*)::int AS count FROM arrakis.interaction_events
      WHERE project_id = $1 AND ($2::interval IS NULL OR occurred_at >= now() - $2::interval)
      GROUP BY event_type ORDER BY count DESC, event_type`, parameters);
    // Preserve microseconds in the cursor; JS Date truncates them and can skip rows.
    const result = await client.query<AdminEvent & { cursor_time: string }>(`
      SELECT e.id, e.actor_id, u.username AS actor, e.event_type, e.occurred_at,
        e.payload_version, e.details,
        to_char(e.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_time
      FROM arrakis.interaction_events e JOIN arrakis.users u ON u.id = e.actor_id
      WHERE e.project_id = $1 AND ($2::interval IS NULL OR e.occurred_at >= now() - $2::interval)
        AND ($3::text IS NULL OR e.event_type = $3)
        AND ($4::timestamptz IS NULL OR (e.occurred_at, e.id) < ($4::timestamptz, $5::uuid))
      ORDER BY e.occurred_at DESC, e.id DESC LIMIT 51`, [...parameters, type, after?.time ?? null, after?.id ?? null]);
    const page = result.rows.slice(0, 50);
    const last = page.at(-1);
    return { post, daily: daily.rows, event_types: eventTypes.rows,
      events: page.map(({ cursor_time: _, ...event }) => event),
      next_cursor: result.rows.length > 50 && last
        ? Buffer.from(JSON.stringify({ time: last.cursor_time, id: last.id })).toString("base64url") : null };
  });
}

export const closeDatabase = async () => { await pool?.end(); };
