import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, ctx: Ctx) {
  const { id: postId } = await ctx.params;
  const sandboxUrl = process.env.NEXT_PUBLIC_SANDBOX_URL;
  if (!sandboxUrl) return NextResponse.json({ error: "sandbox_unavailable" }, { status: 503 });
  try {
    const res = await fetch(`${sandboxUrl}/try/${encodeURIComponent(postId)}`, { method: "POST" });
    return NextResponse.json(await res.json(), { status: res.status });
  } catch (error) {
    console.error("[try] sandbox unavailable", error);
    return NextResponse.json({ error: "sandbox_unavailable" }, { status: 503 });
  }
}
