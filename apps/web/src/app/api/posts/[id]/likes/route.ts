import { getViewer, privateHeaders, requireWriteSession } from "@/lib/auth";
import { NextResponse } from "next/server";
import { dbId } from "@/lib/db";
import { getProjectLike, setProjectLike } from "@/lib/project-interactions";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

async function respond(request: Request, context: Context, liked?: boolean) {
  const projectId = dbId((await context.params).id);
  if (!projectId) return NextResponse.json({ error: "invalid_project_id" }, { status: 400 });
  try {
    let state;
    if (liked === undefined) {
      state = await getProjectLike(projectId, dbId((await getViewer())?.id));
    } else {
      const session = await requireWriteSession(request);
      if (session instanceof Response) return session;
      state = await setProjectLike(projectId, Number(session.viewer.id), liked);
    }
    return state ? NextResponse.json(state, { headers: privateHeaders }) : NextResponse.json({ error: "project_not_found" }, { status: 404 });
  } catch (error) {
    console.error("[project likes] request failed", error);
    return NextResponse.json({ error: "likes_unavailable" }, { status: 503 });
  }
}

export function GET(request: Request, context: Context) { return respond(request, context); }
export function PUT(request: Request, context: Context) { return respond(request, context, true); }
export function DELETE(request: Request, context: Context) { return respond(request, context, false); }
