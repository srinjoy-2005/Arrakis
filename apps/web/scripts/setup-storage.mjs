import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

// Resolve from this script so the command also works from a workspace directory.
try {
  loadEnvFile(fileURLToPath(new URL("../.env.local", import.meta.url)));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

async function main() {
  const origin = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "post-media";
  if (!origin || !URL.canParse(origin) || !key?.startsWith("sb_secret_")) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY (sb_secret_) in apps/web/.env.local.");
  }
  const url = new URL(origin);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co") || url.username || url.password) {
    throw new Error("SUPABASE_URL must be your HTTPS Supabase project URL.");
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(bucket)) throw new Error("Invalid SUPABASE_STORAGE_BUCKET name.");

  async function request(path, { method = "GET", body, contentType = "application/json", authenticated = true } = {}) {
    return fetch(`${url.origin}/storage/v1${path}`, {
      method,
      headers: { ...(authenticated ? { apikey: key } : {}), "content-type": contentType },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
  }

  async function checked(response, action) {
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`${action} failed (HTTP ${response.status}). Check the project credentials and Storage settings.`);
    }
    return response;
  }

  const types = ["video/mp4", "video/webm", "image/jpeg", "image/png", "image/webp"];
  const limit = 40 * 1024 * 1024;
  // Listing avoids relying on the error status used for an absent bucket.
  const buckets = await (await checked(await request("/bucket"), "List buckets")).json();
  if (!buckets.some((item) => item.id === bucket)) {
    await (await checked(await request("/bucket", {
      method: "POST",
      body: JSON.stringify({ id: bucket, name: bucket, public: true, file_size_limit: limit, allowed_mime_types: types }),
    }), "Create bucket")).body?.cancel();
    console.log(`Created public bucket: ${bucket}`);
  }

  // Do not silently make an existing private bucket public or change its limits.
  const config = await (await checked(await request(`/bucket/${bucket}`), "Read bucket configuration")).json();
  assert.equal(config.public, true, "Existing bucket must be public for feed media.");
  assert.equal(Number(config.file_size_limit), limit, "Bucket file size limit must be 41943040 bytes (40 MiB).");
  assert.deepEqual([...(config.allowed_mime_types ?? [])].sort(), [...types].sort(), "Bucket must allow exactly the five supported media types.");
  console.log("Verified bucket visibility, file size limit, and MIME restrictions.");

  const object = `_storage-check/${randomUUID()}.png`;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  let uploaded = false;
  try {
    await (await checked(await request(`/object/${bucket}/${object}`, {
      method: "POST", body: png, contentType: "image/png",
    }), "Upload verification image")).body?.cancel();
    uploaded = true;
    const download = await checked(await request(`/object/public/${bucket}/${object}`, { authenticated: false }), "Public download");
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), png, "Downloaded bytes must match the upload.");
    console.log("Verified server upload and anonymous public download.");
  } finally {
    if (uploaded) {
      const removed = await (await checked(await request(`/object/${bucket}`, {
        method: "DELETE", body: JSON.stringify({ prefixes: [object] }),
      }), "Delete verification image")).json();
      assert.ok(removed.some((item) => item.name === object), "Verification image must be removed.");
      console.log("Deleted verification image.");
    }
  }
  console.log("Supabase Storage is ready. Uploads remain behind the app's session checks; no client write policies are needed.");
}

main().catch((error) => {
  // Never print fetch errors/requests that could contain credentials.
  console.error(error instanceof assert.AssertionError || error?.message?.startsWith("Set ") || error?.message?.includes("failed (HTTP")
    ? error.message
    : "Storage setup failed. Check the project URL, bucket configuration, and network connection.");
  process.exitCode = 1;
});
