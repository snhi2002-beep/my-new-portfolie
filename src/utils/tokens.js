const { createHash, randomBytes } = require("node:crypto");

function createRawToken() {
  return randomBytes(32).toString("base64url");
}

function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

module.exports = {
  createRawToken,
  hashToken,
};
