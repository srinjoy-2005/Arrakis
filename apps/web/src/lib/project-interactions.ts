import type { ProjectComment, ProjectCommentsPage, ProjectLikeState } from "@arrakis/contracts";
import { pool } from "./db";

export async function getProjectLike(projectId: number, actorId: number | null) {
  const { rows } = await pool().query<ProjectLikeState>(`
    SELECT count(l.user_id)::int AS count,
           COALESCE(bool_or(l.user_id = $2), false) AS liked
    FROM arrakis.projects p
    LEFT JOIN arrakis.project_likes l ON l.project_id = p.id
    WHERE p.id = $1
    GROUP BY p.id
  `, [projectId, actorId]);
  return rows[0] ?? null;
}

export async function setProjectLike(projectId: number, actorId: number, liked: boolean) {
  const change = liked
    ? `INSERT INTO arrakis.project_likes (project_id, user_id)
       SELECT id, $2 FROM arrakis.projects WHERE id = $1
       ON CONFLICT (project_id, user_id) DO NOTHING`
    : "DELETE FROM arrakis.project_likes WHERE project_id = $1 AND user_id = $2";
  await pool().query(`
    WITH changed AS (${change} RETURNING project_id, user_id)
    INSERT INTO arrakis.interaction_events (actor_id, project_id, event_type)
    SELECT user_id, project_id, $3 FROM changed
  `, [projectId, actorId, liked ? "post_liked" : "post_unliked"]);
  return getProjectLike(projectId, actorId);
}

type CommentRow = {
  id: number;
  parent_id: number | null;
  author_id: number;
  username: string;
  display_name: string | null;
  body: string | null;
  created_at: Date;
};

function toComment(row: CommentRow): ProjectComment {
  return {
    id: String(row.id),
    parentId: row.parent_id === null ? null : String(row.parent_id),
    author: { id: String(row.author_id), handle: row.username, displayName: row.display_name ?? row.username },
    body: row.body,
    createdAt: row.created_at.toISOString(),
  };
}

const pageSize = 30;

export async function listProjectComments(projectId: number, after: number): Promise<ProjectCommentsPage | null> {
  const { rows } = await pool().query<CommentRow | { id: null }>(`
    SELECT c.*, u.username, u.display_name
    FROM arrakis.projects p
    LEFT JOIN LATERAL (
      SELECT id, parent_id, author_id, body, created_at
      FROM arrakis.comments
      WHERE project_id = p.id AND id > $2
      ORDER BY id LIMIT $3
    ) c ON true
    LEFT JOIN arrakis.users u ON u.id = c.author_id
    WHERE p.id = $1
    ORDER BY c.id
  `, [projectId, after, pageSize + 1]);
  if (!rows.length) return null;
  const page = rows.filter((row): row is CommentRow => row.id !== null).slice(0, pageSize);
  return {
    comments: page.map(toComment),
    nextCursor: rows.length > pageSize ? String(page.at(-1)?.id) : null,
  };
}

export async function addProjectComment(projectId: number, actorId: number, body: string, parentId: number | null) {
  const { rows } = await pool().query<CommentRow>(`
    WITH added AS (
      INSERT INTO arrakis.comments (project_id, author_id, body, parent_id)
      SELECT p.id, $2, $3, $4 FROM arrakis.projects p
      WHERE p.id = $1 AND ($4::int IS NULL OR EXISTS (
        SELECT 1 FROM arrakis.comments parent WHERE parent.project_id = p.id AND parent.id = $4
      ))
      RETURNING *
    ), recorded AS (
      INSERT INTO arrakis.interaction_events (actor_id, project_id, event_type, details)
      SELECT author_id, project_id, 'comment_created',
             jsonb_build_object('comment_id', id, 'parent_id', parent_id)
      FROM added
    )
    SELECT a.*, u.username, u.display_name FROM added a JOIN arrakis.users u ON u.id = a.author_id
  `, [projectId, actorId, body, parentId]);
  return rows[0] ? toComment(rows[0]) : null;
}
