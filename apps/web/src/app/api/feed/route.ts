import { authError, getViewer, privateHeaders } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";
import { fetchGlobalFeed, fetchHomeFeed, rankedFeedProjects } from "@/lib/data";
import type { DemoMode } from "@arrakis/contracts";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const limit = Math.min(25, Math.max(1, Math.trunc(Number(sp.get("limit") ?? 10) || 10)));
  const rawMode = sp.get("mode");
  const q = sp.get("q") ?? undefined;

  try {
    const viewerId = (await getViewer())?.id ?? "";
    if (rawMode === "global" || q !== undefined) {
      const demoMode = (sp.get("demoMode") as DemoMode | null) ?? undefined;
      const category = sp.get("category") ?? undefined;
      const verifiedOnly = sp.get("verified") === "1";
      const globalFeed = await fetchGlobalFeed({ q, mode: demoMode, category, verifiedOnly }, viewerId);
      return NextResponse.json({
        ...globalFeed,
        projects: globalFeed.items.map((i) => i.post),
      }, { headers: privateHeaders });
    }

    const mode = rawMode === "following" ? "following" : "for_you";
    const projects = mode === "following" ? [] : await rankedFeedProjects(limit, viewerId);
    if (mode === "following" && !viewerId) return authError("sign_in_required", 401);
    const feed = await fetchHomeFeed(viewerId, mode, sp.get("cursor"));
    return NextResponse.json({
      ...feed,
      projects: projects.length > 0 ? projects : feed.items.map((i) => i.post),
      user_vector: null,
    }, { headers: privateHeaders });
  } catch (err) {
    console.error("[feed] failed", err);
    return NextResponse.json({ error: "feed_unavailable" }, { status: 502 });
  }
}
