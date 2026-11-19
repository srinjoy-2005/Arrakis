import { createServer } from "node:http";

const PORT = Number(process.env.SCORING_PORT ?? 4003);

const server = createServer((_req, res) => {
  res.writeHead(503, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "persistent_scoring_service_not_implemented" }));
});

if (process.env.NODE_ENV !== "test" && import.meta.url === `file://${process.argv[1]}`) {
  server.listen(PORT, () => {
    console.log(`[arrakis:scoring] Listening on http://localhost:${PORT} (unavailable)`);
  });
}
