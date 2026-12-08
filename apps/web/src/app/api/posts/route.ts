import { requireWriteSession } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";
import type { ProjectPublishInput } from "@arrakis/contracts";
import { isHttpsMediaUrl, MAX_SCREENSHOTS } from "@/lib/project-media";
import { createPost, deletePost } from "@/lib/data";
import { isPublicStorageObjectUrl, removeStorageObjects, storageObjectKey } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  let body: Partial<ProjectPublishInput>;
  try {
    body = (await req.json()) as Partial<ProjectPublishInput>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body || typeof body.title !== "string" || !body.title.trim() ||
      typeof body.problemStatement !== "string" || !body.problemStatement.trim() ||
      typeof body.videoUrl !== "string" || !body.videoUrl.trim() ||
      typeof body.demo?.target !== "string" || !body.demo.target.trim()) {
    return NextResponse.json(
      { error: "title, problemStatement, videoUrl and demo target are required" },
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
      authorId: session.viewer.id,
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
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }
  try {
    const result = await deletePost(id, session.viewer.id);
    if (!result.deleted) return NextResponse.json({ deleted: false }, { status: 404 });
    const keys = result.mediaUrls.map((url) => storageObjectKey(url, process.env.SUPABASE_STORAGE_BUCKET || "post-media"))
      .filter((key): key is string => key !== null);
    const storedMedia = result.mediaUrls.filter(isPublicStorageObjectUrl);
    const mediaDeleted = keys.length === storedMedia.length && await removeStorageObjects(keys);
    return NextResponse.json({ deleted: true, mediaDeleted }, { status: 200 });
  } catch (error) {
    console.error("[posts] delete failed", error);
    return NextResponse.json({ error: "post_delete_failed" }, { status: 503 });
  }
}
