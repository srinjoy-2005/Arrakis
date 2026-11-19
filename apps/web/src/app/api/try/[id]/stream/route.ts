import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { id: runId } = await ctx.params;
  const postId = req.nextUrl.searchParams.get("postId");

  const sandboxUrl = process.env.NEXT_PUBLIC_SANDBOX_URL;
  if (sandboxUrl && postId) {
    try {
      const upstream = await fetch(
        `${sandboxUrl}/try/${encodeURIComponent(runId)}/stream?postId=${encodeURIComponent(postId)}`,
      );
      if (upstream.ok && upstream.body) {
        return new Response(upstream.body, {
          status: upstream.status,
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          },
        });
      }
    } catch (error) {
      console.error("[try] stream unavailable", error);
    }
  }
  return Response.json({ error: "sandbox_stream_unavailable" }, { status: 503 });
}
