import { NextResponse, type NextRequest } from "next/server";
import type { UploadPostInput } from "@arrakis/contracts";
import { isHttpsMediaUrl, MAX_SCREENSHOTS } from "@/lib/project-media";
import { createPost, deletePost } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: Partial<UploadPostInput>;
  try {
    body = (await req.json()) as Partial<UploadPostInput>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body.authorId || !body.title?.trim() || !body.problemStatement?.trim() ||
      !body.videoUrl?.trim() || !body.demo?.target?.trim()) {
    return NextResponse.json(
      { error: "authorId, title, problemStatement, videoUrl and demo target are required" },
      { status: 400 },
    );
  }
  try {
    const video = new URL(body.videoUrl);
    if (video.protocol !== "https:" && video.protocol !== "http:") throw new Error("invalid_url");
  } catch {
    return NextResponse.json({ error: "persistent_video_url_required" }, { status: 400 });
  }
  if (body.thumbUrl && !isHttpsMediaUrl(body.thumbUrl)) {
    return NextResponse.json({ error: "Thumbnail must be an HTTPS image URL." }, { status: 400 });
  }
  if (body.screenshotUrls !== undefined && (!Array.isArray(body.screenshotUrls) ||
      body.screenshotUrls.length > MAX_SCREENSHOTS || !body.screenshotUrls.every(isHttpsMediaUrl))) {
    return NextResponse.json({ error: "Provide at most eight HTTPS screenshot URLs." }, { status: 400 });
  }
  try {
    const result = await createPost({
      ...body,
      authorId: body.authorId,
      title: body.title,
      problemStatement: body.problemStatement,
      videoUrl: body.videoUrl,
      category: body.category ?? "Uncategorized",
      durationSec: body.durationSec ?? 0,
      demo: body.demo,
      tags: body.tags ?? [],
    });
    return NextResponse.json({
      ...result.post, post: result.post, deduplicated: result.deduplicated,
      deduplication: {
        status: result.deduplicated ? "merged_existing" : "unique_new",
        matchedPostId: result.matchedPostId,
        contentHash: result.contentHash, simHash: result.simHash,
      },
    }, { status: 201 });
  } catch (error) {
    console.error("[posts] create failed", error);
    return NextResponse.json({ error: "post_write_failed" }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const authorId = req.nextUrl.searchParams.get("authorId");
  if (!id || !authorId) {
    return NextResponse.json({ error: "id and authorId are required" }, { status: 400 });
  }
  try {
    const deleted = await deletePost(id, authorId);
    return NextResponse.json({ deleted }, { status: deleted ? 200 : 404 });
  } catch (error) {
    console.error("[posts] delete failed", error);
    return NextResponse.json({ error: "post_delete_failed" }, { status: 503 });
  }
}
