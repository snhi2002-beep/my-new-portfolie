const test = require("node:test");
const assert = require("node:assert/strict");
const {
  registerSchema,
  loginSchema,
  passwordSchema,
  resetPasswordSchema,
} = require("../src/validators/auth.schemas");

test("registration accepts a valid account and normalizes email", () => {
  const result = registerSchema.safeParse({
    displayName: "Example User",
    email: "  USER@Example.com ",
    password: "a-long-and-unique-passphrase",
    confirmPassword: "a-long-and-unique-passphrase",
    _csrf: "ignored-by-schema",
  });

  assert.equal(result.success, true);
  assert.equal(result.data.email, "user@example.com");
});

test("registration rejects mismatched passwords", () => {
  const result = registerSchema.safeParse({
    displayName: "Example User",
    email: "user@example.com",
    password: "a-long-and-unique-passphrase",
    confirmPassword: "a-different-passphrase",
  });

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === "confirmPassword"));
});

test("password must be at least 12 characters", () => {
  assert.equal(passwordSchema.safeParse("too-short").success, false);
  assert.equal(passwordSchema.safeParse("long-enough-passphrase").success, true);
});

test("login requires a valid email and non-empty password", () => {
  assert.equal(loginSchema.safeParse({ email: "not-an-email", password: "secret" }).success, false);
  assert.equal(loginSchema.safeParse({ email: "user@example.com", password: "secret" }).success, true);
});

test("password reset requires matching passwords and a valid token shape", () => {
  const result = resetPasswordSchema.safeParse({
    token: "A".repeat(43),
    password: "new-long-and-unique-passphrase",
    confirmPassword: "new-long-and-unique-passphrase",
  });

  assert.equal(result.success, true);
});
