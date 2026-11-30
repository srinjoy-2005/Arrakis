export function safeReturnPath(input: unknown): string {
  if (typeof input !== "string" || !input.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(input)) return "/";
  try {
    const base = "https://arrakis.invalid";
    const url = new URL(input, base);
    if (url.origin !== base || url.pathname.startsWith("//") || url.username || url.password) return "/";
    if (/^\/(login|register)(\/|$)/.test(url.pathname)) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}

export function loginPath(next: string) {
  return `/login?next=${encodeURIComponent(safeReturnPath(next))}`;
}
