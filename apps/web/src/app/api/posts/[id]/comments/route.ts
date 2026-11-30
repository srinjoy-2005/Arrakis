import { requireWriteSession } from "@/lib/auth";
import { PROJECT_COMMENT_MAX_LENGTH } from "@arrakis/contracts";
import { NextResponse, type NextRequest } from "next/server";
import { dbId } from "@/lib/db";
import { addProjectComment, listProjectComments } from "@/lib/project-interactions";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  const projectId = dbId((await context.params).id);
  const rawCursor = request.nextUrl.searchParams.get("after");
  const cursor = rawCursor === null ? 0 : dbId(rawCursor);
  if (!projectId || cursor === null) return NextResponse.json({ error: "invalid_project_or_cursor" }, { status: 400 });
  try {
    const page = await listProjectComments(projectId, cursor);
    return page ? NextResponse.json(page) : NextResponse.json({ error: "project_not_found" }, { status: 404 });
  } catch (error) {
    console.error("[project comments] read failed", error);
    return NextResponse.json({ error: "comments_unavailable" }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: Context) {
  const projectId = dbId((await context.params).id);
  if (!projectId) return NextResponse.json({ error: "invalid_project_id" }, { status: 400 });
  const session = await requireWriteSession(request);
  if (session instanceof Response) return session;
  const actorId = Number(session.viewer.id);

  let input: { body?: unknown; parentId?: unknown } | null;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  const parent = input?.parentId == null ? null : dbId(input.parentId);
  if (!body || body.length > PROJECT_COMMENT_MAX_LENGTH || (input?.parentId != null && !parent)) {
    return NextResponse.json({ error: "invalid_comment" }, { status: 400 });
  }
  try {
    const comment = await addProjectComment(projectId, actorId, body, parent);
    return comment
      ? NextResponse.json(comment, { status: 201 })
      : NextResponse.json({ error: "project_or_parent_not_found" }, { status: 404 });
  } catch (error) {
    console.error("[project comments] write failed", error);
    return NextResponse.json({ error: "comments_unavailable" }, { status: 503 });
  }
}
