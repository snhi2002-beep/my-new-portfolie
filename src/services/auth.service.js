const argon2 = require("argon2");
const { randomBytes } = require("node:crypto");
const pool = require("../config/database");
const { createRawToken, hashToken } = require("../utils/tokens");

const dummyHashPromise = argon2.hash(randomBytes(32).toString("hex"), {
  type: argon2.argon2id,
});

async function createUser({ displayName, email, password }) {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

  try {
    const result = await pool.query(
      `INSERT INTO users (id, email_normalized, display_name, password_hash)
       VALUES (gen_random_uuid(), $1, $2, $3)
       RETURNING id, email_normalized AS email, display_name AS "displayName",
                 email_verified_at AS "emailVerifiedAt", created_at AS "createdAt"`,
      [email, displayName, passwordHash]
    );

    return result.rows[0];
  } catch (error) {
    if (error.code === "23505") {
      return null;
    }

    throw error;
  }
}

async function findUserByEmail(email) {
  const result = await pool.query(
    `SELECT id, email_normalized AS email, display_name AS "displayName",
            password_hash AS "passwordHash", email_verified_at AS "emailVerifiedAt",
            disabled_at AS "disabledAt"
     FROM users
     WHERE email_normalized = $1
     LIMIT 1`,
    [email]
  );

  return result.rows[0] || null;
}

async function findUserById(id) {
  const result = await pool.query(
    `SELECT id, email_normalized AS email, display_name AS "displayName",
            email_verified_at AS "emailVerifiedAt", created_at AS "createdAt"
     FROM users
     WHERE id = $1 AND disabled_at IS NULL
     LIMIT 1`,
    [id]
  );

  return result.rows[0] || null;
}

async function authenticate(email, password) {
  const user = await findUserByEmail(email);

  if (!user) {
    const dummyHash = await dummyHashPromise;
    await argon2.verify(dummyHash, password).catch(() => false);
    return { status: "invalid", user: null };
  }

  const passwordMatches = await argon2.verify(user.passwordHash, password).catch(() => false);

  if (!passwordMatches || user.disabledAt) {
    return { status: "invalid", user: null };
  }

  if (!user.emailVerifiedAt) {
    return { status: "unverified", user: null };
  }

  await pool.query("UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1", [user.id]);

  return {
    status: "authenticated",
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      emailVerifiedAt: user.emailVerifiedAt,
    },
  };
}

async function createEmailVerificationToken(userId) {
  const token = createRawToken();
  const tokenHash = hashToken(token);

  await pool.query("DELETE FROM email_verification_tokens WHERE user_id = $1", [userId]);
  await pool.query(
    `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at)
     VALUES (gen_random_uuid(), $1, $2, NOW() + INTERVAL '24 hours')`,
    [userId, tokenHash]
  );

  return token;
}

async function isEmailVerificationTokenValid(token) {
  const result = await pool.query(
    "SELECT 1 FROM email_verification_tokens WHERE token_hash = $1 AND expires_at > NOW()",
    [hashToken(token)]
  );

  return result.rowCount > 0;
}

async function verifyEmailToken(token) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT user_id
       FROM email_verification_tokens
       WHERE token_hash = $1 AND expires_at > NOW()
       FOR UPDATE`,
      [hashToken(token)]
    );

    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return false;
    }

    const userId = result.rows[0].user_id;
    await client.query(
      "UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()), updated_at = NOW() WHERE id = $1",
      [userId]
    );
    await client.query("DELETE FROM email_verification_tokens WHERE user_id = $1", [userId]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function createPasswordResetToken(userId) {
  const token = createRawToken();
  const tokenHash = hashToken(token);

  await pool.query("DELETE FROM password_reset_tokens WHERE user_id = $1", [userId]);
  await pool.query(
    `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
     VALUES (gen_random_uuid(), $1, $2, NOW() + INTERVAL '30 minutes')`,
    [userId, tokenHash]
  );

  return token;
}

async function isPasswordResetTokenValid(token) {
  const result = await pool.query(
    "SELECT 1 FROM password_reset_tokens WHERE token_hash = $1 AND expires_at > NOW()",
    [hashToken(token)]
  );

  return result.rowCount > 0;
}

async function resetPassword(token, password) {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT user_id
       FROM password_reset_tokens
       WHERE token_hash = $1 AND expires_at > NOW()
       FOR UPDATE`,
      [hashToken(token)]
    );

    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return false;
    }

    const userId = result.rows[0].user_id;
    await client.query(
      "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
      [passwordHash, userId]
    );
    await client.query("DELETE FROM password_reset_tokens WHERE user_id = $1", [userId]);
    await client.query("DELETE FROM user_sessions WHERE sess->>'userId' = $1", [userId]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function changePassword(userId, currentPassword, nextPassword, currentSessionId) {
  const result = await pool.query(
    "SELECT password_hash FROM users WHERE id = $1 AND disabled_at IS NULL",
    [userId]
  );
  const user = result.rows[0];

  if (!user || !(await argon2.verify(user.password_hash, currentPassword).catch(() => false))) {
    return false;
  }

  const passwordHash = await argon2.hash(nextPassword, { type: argon2.argon2id });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
      [passwordHash, userId]
    );
    await client.query(
      "DELETE FROM user_sessions WHERE sess->>'userId' = $1 AND sid <> $2",
      [userId, currentSessionId]
    );
    await client.query("DELETE FROM password_reset_tokens WHERE user_id = $1", [userId]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
  authenticate,
  createEmailVerificationToken,
  isEmailVerificationTokenValid,
  verifyEmailToken,
  createPasswordResetToken,
  isPasswordResetTokenValid,
  resetPassword,
  changePassword,
};
