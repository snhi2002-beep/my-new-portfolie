const test = require("node:test");
const assert = require("node:assert/strict");
const { createRawToken, hashToken } = require("../src/utils/tokens");

test("raw tokens are URL-safe and cryptographically sized", () => {
  const token = createRawToken();
  assert.match(token, /^[A-Za-z0-9_-]{40,}$/);
});

test("token hashes are deterministic SHA-256 hex digests", () => {
  const token = "test-token";
  assert.equal(hashToken(token), hashToken(token));
  assert.match(hashToken(token), /^[a-f0-9]{64}$/);
  assert.notEqual(hashToken(token), token);
});
