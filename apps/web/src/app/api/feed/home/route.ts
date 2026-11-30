import { authError, getViewer, privateHeaders } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";
import { fetchHomeFeed } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mode = sp.get("mode") === "following" ? "following" : "for_you";
  try {
    const viewerId = (await getViewer())?.id ?? "";
    if (mode === "following" && !viewerId) return authError("sign_in_required", 401);
    const feed = await fetchHomeFeed(viewerId, mode, sp.get("cursor"));
    return NextResponse.json(feed, { headers: privateHeaders });
  } catch {
    return NextResponse.json({ error: "feed_unavailable" }, { status: 502 });
  }
}
