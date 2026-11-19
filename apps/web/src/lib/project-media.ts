export const MAX_SCREENSHOTS = 8;
export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function isHttpsMediaUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048 || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}
