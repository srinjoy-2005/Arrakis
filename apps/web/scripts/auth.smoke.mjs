// Run against a local HTTPS server backed by a disposable, migrated database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.ARRAKIS_SMOKE_ORIGIN;
assert.match(origin ?? "", /^https:\/\/localhost:\d+$/);
const password = "An integration test password.";
const suffix = randomUUID().replaceAll("-", "").slice(0, 10);
const email = `member_${suffix}@example.test`;

async function call(path, { method = "GET", body, cookie, requestOrigin = origin } = {}) {
  return fetch(origin + path, {
    method, redirect: "manual",
    headers: {
      ...(method === "GET" ? {} : { Origin: requestOrigin }),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

assert.equal((await call("/api/feed")).status, 200);
assert.equal((await call("/api/feed?mode=following&userId=1")).status, 401);
assert.equal((await call("/api/project-media", { method: "POST" })).status, 401);
assert.equal((await call("/api/posts", { method: "POST", requestOrigin: "https://other.example" })).status, 403);

const first = await call("/api/auth/register", { method: "POST", body: { email, password, username: `a_${suffix}` } });
assert.equal(first.status, 201, await first.clone().text());
const { viewer: alice } = await first.json();
const header = first.headers.get("set-cookie");
assert.match(header, /^__Host-arrakis_session=[A-Za-z0-9_-]{43};/);
for (const flag of [/; Secure/i, /; HttpOnly/i, /; SameSite=lax/i, /; Path=\//i, /; Max-Age=604800/i]) assert.match(header, flag);
assert.doesNotMatch(header, /; Domain=/i);
const aliceCookie = header.split(";")[0];

const [duplicate, second] = await Promise.all([
  call("/api/auth/register", { method: "POST", body: { email: email.toUpperCase(), password, username: `duplicate_${suffix}` } }),
  call("/api/auth/register", { method: "POST", body: { email: `b_${email}`, password, username: `b_${suffix}` } }),
]);
assert.equal(duplicate.status, 409);
assert.equal(second.status, 201);
const { viewer: bob } = await second.json();
const bobCookie = second.headers.get("set-cookie").split(";")[0];

const posted = await call("/api/posts", {
  method: "POST", cookie: aliceCookie,
  body: {
    authorId: bob.id, title: `Auth smoke ${suffix}`, problemStatement: "A project for testing ownership.",
    videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    demo: { mode: "web", target: "https://example.com" },
  },
});
assert.equal(posted.status, 201, await posted.clone().text());
const { post } = await posted.json();
assert.equal(post.authorId, alice.id);
assert.equal((await call(`/api/posts?id=${post.id}&authorId=${alice.id}`, { method: "DELETE", cookie: bobCookie })).status, 404);
assert.equal((await call(`/api/users/${alice.id}/profile`, {
  method: "PATCH", cookie: bobCookie, body: { displayName: "Unauthorized update" },
})).status, 403);
assert.equal((await call(`/api/posts/${post.id}/likes`, { method: "PUT", cookie: bobCookie })).status, 200);
assert.equal((await (await call(`/api/posts/${post.id}/likes`, { cookie: aliceCookie })).json()).liked, false);
assert.equal((await call("/api/auth/logout", { method: "POST", cookie: aliceCookie })).status, 204);
assert.equal((await (await call("/api/auth/session", { cookie: aliceCookie })).json()).viewer, null);

const wrong = await call("/api/auth/login", { method: "POST", body: { email, password: "incorrect" } });
assert.equal(wrong.status, 401);
const login = await call("/api/auth/login", { method: "POST", body: { email, password } });
assert.equal(login.status, 200);
assert.equal((await login.json()).viewer.id, alice.id);
const newCookie = login.headers.get("set-cookie").split(";")[0];
assert.notEqual(newCookie, aliceCookie);
assert.equal((await call(`/api/posts?id=${post.id}`, { method: "DELETE", cookie: newCookie })).status, 200);
console.log("Auth smoke passed against local HTTPS and Postgres.");
