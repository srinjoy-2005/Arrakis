import { NextResponse, type NextRequest } from "next/server";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "@/lib/project-media";

const formats = {
  "video/mp4": { extension: "mp4", matches: (b: Buffer) => b.subarray(4, 8).toString() === "ftyp" },
  "video/webm": { extension: "webm", matches: (b: Buffer) =>
    b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) && b.subarray(0, 128).includes("webm") },
  "image/jpeg": { extension: "jpg", matches: (b: Buffer) =>
    b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { extension: "png", matches: (b: Buffer) =>
    b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { extension: "webp", matches: (b: Buffer) =>
    b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
};

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  // This app currently has a shared development user and no upload authorization.
  const host = req.headers.get("host");
  const requestOrigin = req.headers.get("origin");
  if (process.env.NODE_ENV !== "development" ||
      !host || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host) ||
      requestOrigin !== `http://${host}`) {
    return fail("File uploads are available in local development only.", 403);
  }

  const origin = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "post-media";
  if (!origin || !URL.canParse(origin) || !key?.startsWith("sb_secret_") || !/^[a-zA-Z0-9_-]+$/.test(bucket)) {
    return fail("Set the Supabase Storage credentials and bucket in apps/web/.env.local.", 503);
  }
  const storage = new URL(origin);
  if (storage.protocol !== "https:" || !storage.hostname.endsWith(".supabase.co") || storage.username || storage.password) {
    return fail("SUPABASE_URL must be your HTTPS Supabase project URL.", 503);
  }

  const type = req.headers.get("content-type") ?? "";
  const format = Object.hasOwn(formats, type) ? formats[type as keyof typeof formats] : undefined;
  if (!format || !req.body) return fail("Choose an MP4, WebM, JPEG, PNG, or WebP file.", 415);
  const video = type.startsWith("video/");
  const limit = video ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  const sizeError = video ? "Video must be 40 MiB or smaller." : "Image must be 5 MiB or smaller.";
  if (Number(req.headers.get("content-length")) > limit) return fail(sizeError, 413);

  const reader = req.body.getReader();
  try {
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        void reader.cancel().catch(() => {});
        return fail(sizeError, 413);
      }
      chunks.push(value);
    }
    const file = Buffer.concat(chunks, length);
    if (!format.matches(file)) return fail("The file content does not match its selected format.", 415);

    const path = `${bucket}/projects/${crypto.randomUUID()}.${format.extension}`;
    const response = await fetch(`${storage.origin}/storage/v1/object/${path}`, {
      method: "POST",
      headers: { apikey: key, "content-type": type, "x-upsert": "false" },
      body: file,
      redirect: "error",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(60_000)]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.error("[project-media] Storage rejected upload", response.status);
      return fail("Storage rejected the upload. Check the bucket, file limits, and credentials.", 502);
    }
    await response.body?.cancel();
    return NextResponse.json({ url: `${storage.origin}/storage/v1/object/public/${path}` }, { status: 201 });
  } catch {
    return fail("Upload failed. Try again.", 502);
  } finally {
    reader.releaseLock();
  }
}
