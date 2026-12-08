const bucketName = () => process.env.SUPABASE_STORAGE_BUCKET || "post-media";

export function getStorageConfig() {
  const origin = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const bucket = bucketName();
  if (!origin || !URL.canParse(origin) || !key?.startsWith("sb_secret_") || !/^[a-zA-Z0-9_-]+$/.test(bucket)) {
    throw new Error("Storage is not configured.");
  }
  const url = new URL(origin);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co") || url.username || url.password) {
    throw new Error("Storage URL is invalid.");
  }
  return { origin: url.origin, key, bucket };
}

export function storageObjectKey(value: string, bucket: string): string | null {
  try {
    const { origin } = getStorageConfig();
    const url = new URL(value);
    const prefix = `/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
    if (url.origin !== origin || !url.pathname.startsWith(prefix)) return null;
    const key = url.pathname.slice(prefix.length).split("/").map(decodeURIComponent).join("/");
    if (!key || key.split("/").some((part) => !part || part === "." || part === "..")) return null;
    return key;
  } catch {
    return null;
  }
}

export function isPublicStorageObjectUrl(value: string): boolean {
  try {
    return new URL(value).pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

export async function removeStorageObjects(keys: string[]): Promise<boolean> {
  const unique = [...new Set(keys.filter((key) => key && !key.startsWith("/")))];
  if (!unique.length) return true;
  try {
    const { origin, key, bucket } = getStorageConfig();
    const response = await fetch(`${origin}/storage/v1/object/${encodeURIComponent(bucket)}`, {
      method: "DELETE",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify({ prefixes: unique }),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}
