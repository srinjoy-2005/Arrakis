import { requireWriteSession } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";
import { toggleFollow } from "@/lib/data";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ userId: string }> };

async function forward(method: "POST" | "DELETE", userId: string, followerId: string) {
  if (!followerId) return NextResponse.json({ error: "follower_id_required" }, { status: 400 });
  try {
    const result = await toggleFollow(followerId, userId, method === "POST");
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    console.error("[follow] write failed", error);
    return NextResponse.json({ error: "follow_write_failed" }, { status: 503 });
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  const { userId } = await ctx.params;
  return forward("POST", userId, session.viewer.id);
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  const { userId } = await ctx.params;
  return forward("DELETE", userId, session.viewer.id);
}
