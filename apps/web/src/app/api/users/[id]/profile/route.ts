import { requireWriteSession } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";
import { dbUpdateUserProfile } from "@/lib/db";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: Context) {
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  const { id } = await context.params;
  if (id !== session.viewer.id) {
    return NextResponse.json({ error: "profile_identity_mismatch" }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = await req.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const bio = typeof body.bio === "string" ? body.bio.trim() : "";
  const githubUrl = typeof body.githubUrl === "string" ? body.githubUrl.trim() : undefined;
  if (!displayName || displayName.length > 80 || bio.length > 500 ||
      (githubUrl && !/^https:\/\/github\.com\//.test(githubUrl))) {
    return NextResponse.json({ error: "invalid_profile" }, { status: 400 });
  }
  try {
    const user = await dbUpdateUserProfile(id, {
      displayName, bio, githubUrl, cofounderOpen: body.cofounderOpen === true,
    });
    if (!user) return NextResponse.json({ error: "user_not_found" }, { status: 404 });
    return NextResponse.json({ user });
  } catch (error) {
    console.error("[profile] write failed", error);
    return NextResponse.json({ error: "profile_write_failed" }, { status: 503 });
  }
}
