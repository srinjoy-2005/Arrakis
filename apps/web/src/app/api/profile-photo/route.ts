import { NextResponse, type NextRequest } from "next/server";
import { requireWriteSession } from "@/lib/auth";
import { dbUpdateUserAvatar } from "@/lib/db";
import { MAX_IMAGE_BYTES, IMAGE_TYPES } from "@/lib/project-media";
import { getStorageConfig, isPublicStorageObjectUrl, removeStorageObjects, storageObjectKey } from "@/lib/storage";

export const dynamic = "force-dynamic";

function imageMatches(type: string, bytes: Buffer) {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return type === "image/webp" && bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
}

export async function POST(req: NextRequest) {
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  const type = (req.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!(IMAGE_TYPES as readonly string[]).includes(type) || !req.body) {
    return NextResponse.json({ error: "Choose a JPEG, PNG, or WebP image." }, { status: 415 });
  }
  if (Number(req.headers.get("content-length")) > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Photo must be 5 MiB or smaller." }, { status: 413 });
  }
  let storage: ReturnType<typeof getStorageConfig>;
  try { storage = getStorageConfig(); } catch {
    return NextResponse.json({ error: "Profile photo storage is unavailable." }, { status: 503 });
  }

  const extension = type === "image/jpeg" ? "jpg" : type.slice("image/".length);
  const objectKey = `profiles/${session.viewer.id}/${crypto.randomUUID()}.${extension}`;
  const encodedKey = objectKey.split("/").map(encodeURIComponent).join("/");
  const reader = req.body.getReader();
  try {
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_IMAGE_BYTES) {
        void reader.cancel().catch(() => {});
        return NextResponse.json({ error: "Photo must be 5 MiB or smaller." }, { status: 413 });
      }
      chunks.push(value);
    }
    const file = Buffer.concat(chunks, length);
    if (!imageMatches(type, file)) {
      return NextResponse.json({ error: "The file content does not match its selected format." }, { status: 415 });
    }

    const response = await fetch(`${storage.origin}/storage/v1/object/${encodeURIComponent(storage.bucket)}/${encodedKey}`, {
      method: "POST",
      headers: { apikey: storage.key, "content-type": type, "x-upsert": "false" },
      body: file,
      redirect: "error",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(60_000)]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return NextResponse.json({ error: "Storage rejected the profile photo." }, { status: 502 });
    }
    await response.body?.cancel();

    const avatarUrl = `${storage.origin}/storage/v1/object/public/${encodeURIComponent(storage.bucket)}/${encodedKey}`;
    let previousPhotoDeleted = true;
    try {
      const oldUrl = await dbUpdateUserAvatar(session.viewer.id, avatarUrl);
      if (oldUrl) {
        const oldKey = storageObjectKey(oldUrl, storage.bucket);
        if (oldKey) previousPhotoDeleted = await removeStorageObjects([oldKey]);
        else if (isPublicStorageObjectUrl(oldUrl)) previousPhotoDeleted = false;
      }
    } catch {
      await removeStorageObjects([objectKey]);
      return NextResponse.json({ error: "Profile photo could not be saved." }, { status: 503 });
    }
    return NextResponse.json({ avatarUrl, previousPhotoDeleted }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Profile photo upload failed. Try again." }, { status: 502 });
  } finally {
    reader.releaseLock();
  }
}

export async function DELETE(req: NextRequest) {
  const session = await requireWriteSession(req);
  if (session instanceof Response) return session;
  try {
    const oldUrl = await dbUpdateUserAvatar(session.viewer.id, "/icon.svg");
    const oldKey = oldUrl ? storageObjectKey(oldUrl, process.env.SUPABASE_STORAGE_BUCKET || "post-media") : null;
    const mediaDeleted = oldKey ? await removeStorageObjects([oldKey]) : !oldUrl || !isPublicStorageObjectUrl(oldUrl);
    return NextResponse.json({ avatarUrl: "/icon.svg", mediaDeleted });
  } catch {
    return NextResponse.json({ error: "Profile photo could not be removed." }, { status: 503 });
  }
}
