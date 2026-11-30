import assert from "node:assert/strict";
import test from "node:test";
import { decodeCursor, parsePeriod } from "../src/database.ts";

test("only supported reporting windows are accepted", () => {
  assert.equal(parsePeriod(null), "7d");
  for (const period of ["24h", "7d", "30d", "all"] as const) assert.equal(parsePeriod(period), period);
  for (const invalid of ["", "toString", "__proto__", "1 year", "7d; DROP TABLE"]) {
    assert.throws(() => parsePeriod(invalid), /invalid_period/);
  }
});

test("pagination preserves timestamp precision and rejects malformed cursors", () => {
  assert.equal(decodeCursor(null), null);
  const cursor = { time: "2026-12-01T01:02:03.123456Z", id: "12345678-1234-1234-1234-123456789012" };
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  assert.deepEqual(decodeCursor(encode(cursor)), cursor);
  for (const value of [null, [], {}, { ...cursor, id: "not-a-uuid" }, { ...cursor, time: "bad-date" }]) {
    assert.throws(() => decodeCursor(encode(value)), /invalid_cursor/);
  }
  assert.throws(() => decodeCursor("not-json"), /invalid_cursor/);
});
