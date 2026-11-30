import { requireWriteSession } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";
import type { EventSubmission } from "@arrakis/contracts";
import { dbAppendEvents, dbId } from "@/lib/db";

export const dynamic = "force-dynamic";

const eventTypes = new Set(["view", "try", "share"]);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  let events: EventSubmission[];
  try {
    const body = await req.json() as { events?: EventSubmission[]; sessionScope?: unknown } | null;
    if (!Array.isArray(body?.events)) return NextResponse.json({ error: "invalid_events" }, { status: 400 });
    if (body.sessionScope !== session.scope) return NextResponse.json({ accepted: 0 }, { status: 202 });
    events = body.events;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (events.length > 100 || events.some((event) => !event ||
    !dbId(event.postId) || !eventTypes.has(event.type) ||
    typeof event.ts !== "string" || Number.isNaN(Date.parse(event.ts)) ||
    (event.id !== undefined && (typeof event.id !== "string" || !uuid.test(event.id))) ||
    (event.value !== undefined && !Number.isFinite(event.value)))) {
    return NextResponse.json({ error: "invalid_events" }, { status: 400 });
  }
  try {
    if (events.length > 0) await dbAppendEvents(events.map(({ id, postId, type, ts, value }) => ({
      id, postId, type, ts, value, userId: session.viewer.id,
    })));
    return NextResponse.json({ accepted: events.length }, { status: 202 });
  } catch (error) {
    console.error("[events] insert failed", error);
    return NextResponse.json({ error: "events_write_failed" }, { status: 503 });
  }
}
