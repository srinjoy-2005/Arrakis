import { type IncomingMessage, type ServerResponse, createServer } from "node:http";

const PORT = Number(process.env.SANDBOX_PORT ?? 4002);
const DRIVER = process.env.SANDBOX_DRIVER ?? "unconfigured";

const server = createServer((req: IncomingMessage, res: ServerResponse) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

  if (req.method === "GET" && url.pathname === "/healthz") {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "unavailable", service: "sandbox", driver: DRIVER }));
    return;
  }

  // POST /try/:postId
  const tryMatch = url.pathname.match(/^\/try\/([^/]+)$/);
  if (req.method === "POST" && tryMatch) {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "sandbox_driver_not_implemented" }));
    return;
  }

  // GET /try/:runId/stream (SSE)
  const streamMatch = url.pathname.match(/^\/try\/([^/]+)\/stream$/);
  if (req.method === "GET" && streamMatch) {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "sandbox_stream_not_implemented" }));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

if (process.env.NODE_ENV !== "test") {
  server.listen(PORT, () => {
    console.log(`[arrakis:sandbox] Listening on http://localhost:${PORT} (driver=${DRIVER})`);
  });
}
