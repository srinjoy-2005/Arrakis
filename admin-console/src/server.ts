import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { closeDatabase, getPost, listPosts, parsePeriod } from "./database.ts";
import type { AdminOverview } from "../../packages/contracts/src/admin-console.ts";

// Keep explicit shell environment values; the console's local file overrides the web fallback.
for (const file of ["../.env.local", "../../apps/web/.env.local"]) {
  const path = fileURLToPath(new URL(file, import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}

const assets: Record<string, [string, string]> = {
  "/": ["../public/index.html", "text/html; charset=utf-8"],
  "/styles.css": ["../public/styles.css", "text/css; charset=utf-8"],
  "/app.js": ["../dist/admin-console/src/client.js", "text/javascript; charset=utf-8"],
};

export const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  const json = (status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(body));
  };
  // Loopback binding plus a strict Host allowlist prevents LAN access and DNS rebinding.
  if (!/^(localhost|127\.0\.0\.1):3333$/.test(req.headers.host ?? "")) return json(403, { error: "local_access_only" });
  if (req.headers.origin && !["http://localhost:3333", "http://127.0.0.1:3333"].includes(req.headers.origin)) return json(403, { error: "local_access_only" });
  if (req.method !== "GET") return json(405, { error: "read_only" });
  try {
    const url = new URL(req.url ?? "/", "http://localhost:3333");
    const asset = assets[url.pathname];
    if (asset) {
      const content = await readFile(new URL(asset[0], import.meta.url));
      res.writeHead(200, { "Content-Type": asset[1] });
      return res.end(content);
    }
    if (url.pathname === "/api/posts") {
      const period = parsePeriod(url.searchParams.get("period"));
      const overview: AdminOverview = { period, updated_at: new Date().toISOString(), posts: await listPosts(period) };
      return json(200, overview);
    }
    const match = /^\/api\/posts\/([1-9]\d*)$/.exec(url.pathname);
    if (match) {
      const id = Number(match[1]);
      if (!Number.isSafeInteger(id) || id > 2147483647) return json(400, { error: "invalid_post" });
      const detail = await getPost(id, parsePeriod(url.searchParams.get("period")), url.searchParams.get("type") || null, url.searchParams.get("cursor"));
      return detail ? json(200, detail) : json(404, { error: "post_not_found" });
    }
    return json(404, { error: "not_found" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "invalid_period" || message === "invalid_cursor") return json(400, { error: message });
    // Do not expose driver errors, connection strings, or stored data in logs.
    return json(503, { error: message === "database_unconfigured" ? message : "database_unavailable" });
  }
});

server.listen(3333, "127.0.0.1", () => console.log("Arrakis admin console: http://localhost:3333 (local, read-only)"));
server.on("error", (error: NodeJS.ErrnoException) => {
  console.error(error.code === "EADDRINUSE" ? "Port 3333 is already in use." : "Could not start the admin console.");
  process.exitCode = 1;
});
for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => {
  server.close(() => { void closeDatabase().then(() => process.exit(0)); });
});
