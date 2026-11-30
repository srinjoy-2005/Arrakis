import assert from "node:assert/strict";
import { test } from "node:test";
import { safeReturnPath } from "../src/lib/auth-path.ts";
import {
  hashPassword, hashSessionToken, newSessionToken, normalizeEmail, passwordIsValid,
  sessionTokenIsValid, telemetryScope, usernameIsValid, verifyPassword,
} from "../src/lib/auth-crypto.ts";

test("password verification preserves whitespace and uses an independent salt", async () => {
  const password = " a long password ";
  const first = await hashPassword(password);
  assert.notEqual(first, await hashPassword(password));
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword(password.trim(), first), false);
  assert.equal(await verifyPassword(password), false);
});

test("normalizes email and bounds password input", () => {
  assert.equal(normalizeEmail("  Person@Example.COM "), "person@example.com");
  assert.equal(normalizeEmail("person@example"), null);
  assert.equal(passwordIsValid("🔑".repeat(128)), true);
  assert.equal(passwordIsValid("🔑".repeat(129)), false);
  assert.equal(passwordIsValid("short"), false);
  assert.equal(usernameIsValid("123"), false);
  assert.equal(usernameIsValid("member123"), true);
});

test("return paths stay on Arrakis, including after URL normalization", () => {
  assert.equal(safeReturnPath("/create?hackathon=demo#video"), "/create?hackathon=demo#video");
  for (const path of ["https://other.invalid", "//other.invalid", "/\\other.invalid", "/x/..//other.invalid", "/login"]) {
    assert.equal(safeReturnPath(path), "/", path);
  }
});

test("session credentials cannot be reconstructed from the stored digest or confused with telemetry scope", () => {
  const token = newSessionToken();
  assert.equal(sessionTokenIsValid(token), true);
  assert.equal(sessionTokenIsValid(hashSessionToken(token)), false);
  assert.notEqual(hashSessionToken(token), telemetryScope(token));
});
