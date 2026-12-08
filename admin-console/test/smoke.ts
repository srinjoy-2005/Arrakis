/** Read-only integration happy path. Start the console before running this script. */
import assert from "node:assert/strict";
import { request } from "node:http";
import type { AdminOverview, AdminPostDetail } from "../../packages/contracts/src/admin-console.ts";

const base = "http://127.0.0.1:3333";
const home = await fetch(base);
assert.equal(home.status, 200);
assert.match(await home.text(), /Every post\. Every signal\./);
for (const asset of ["/app.js", "/styles.css"]) assert.equal((await fetch(base + asset)).status, 200);
assert.equal((await fetch(base + "/api/posts", { method: "POST" })).status, 405);
assert.equal((await fetch(base + "/api/posts", { headers: { Origin: "https://example.com" } })).status, 403);
const foreignHostStatus = await new Promise<number | undefined>((resolve, reject) => {
  const req = request(base + "/api/posts", { headers: { Host: "attacker.example:3333" } }, response => {
    response.resume(); resolve(response.statusCode);
  });
  req.on("error", reject); req.end();
});
assert.equal(foreignHostStatus, 403);
assert.equal((await fetch(base + "/api/posts?period=invalid")).status, 400);
assert.equal((await fetch(base + "/api/posts/1?cursor=invalid")).status, 400);
assert.equal((await fetch(base + "/api/posts/2147483648")).status, 400);
const overviewResponse = await fetch(base + "/api/posts?period=all");
assert.equal(overviewResponse.status, 200, "A real database connection is required for the integration check.");
const overview = await overviewResponse.json() as AdminOverview;
assert.equal(overview.period, "all");
assert.ok(Array.isArray(overview.posts));
for (const post of overview.posts.slice(0, 3)) {
  const response = await fetch(`${base}/api/posts/${post.id}?period=all`);
  assert.equal(response.status, 200);
  const detail = await response.json() as AdminPostDetail;
  assert.equal(detail.post.id, post.id);
  assert.equal(detail.post.no_feedback, post.no_feedback);
  assert.ok(Number.isInteger(detail.post.no_feedback) && detail.post.no_feedback >= 0);
  assert.ok(detail.post.no_feedback + detail.post.works_great + detail.post.buggy <= detail.post.previews);
  assert.equal(detail.event_types.reduce((sum, type) => sum + type.count, 0), detail.post.events);
  assert.equal(detail.daily.reduce((sum, day) => sum + day.events, 0), detail.post.events);
  assert.ok(detail.events.length <= 50);
  const ids = new Set(detail.events.map(event => event.id));
  if (detail.post.previews > 0) {
    const previews = await (await fetch(`${base}/api/posts/${post.id}?period=all&type=sandbox_telemetry`)).json() as AdminPostDetail;
    assert.ok(previews.events.every(event => event.event_type === "sandbox_telemetry"));
    if (!previews.next_cursor) {
      assert.equal(previews.events.filter(event => event.details.quick_feedback_tag == null).length, detail.post.no_feedback);
    }
  }
  if (detail.next_cursor) {
    const next = await (await fetch(`${base}/api/posts/${post.id}?period=all&cursor=${encodeURIComponent(detail.next_cursor)}`)).json() as AdminPostDetail;
    assert.ok(next.events.every(event => !ids.has(event.id)));
  }
  const type = detail.event_types[0]?.type;
  if (type) {
    const filtered = await (await fetch(`${base}/api/posts/${post.id}?period=all&type=${encodeURIComponent(type)}`)).json() as AdminPostDetail;
    assert.ok(filtered.events.every(event => event.event_type === type));
  }
}
console.log(`Console HTTP happy path passed against the real database (${overview.posts.length} posts).`);
