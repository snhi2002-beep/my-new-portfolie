const pool = require("../config/database");
const env = require("../config/env");

async function attachCurrentUser(req, res, next) {
  try {
    req.user = null;

    if (req.session.userId) {
      const authenticatedAt = Number(req.session.authenticatedAt);
      const sessionTooOld =
        !Number.isFinite(authenticatedAt) ||
        Date.now() - authenticatedAt > env.sessionAbsoluteMaxAgeMs;

      if (sessionTooOld) {
        delete req.session.userId;
        delete req.session.authenticatedAt;
        req.flash("info", "Your session expired. Please sign in again.");
      } else {
        const result = await pool.query(
          `SELECT id, email_normalized AS email, display_name AS "displayName",
                  email_verified_at AS "emailVerifiedAt", created_at AS "createdAt"
           FROM users
           WHERE id = $1 AND disabled_at IS NULL`,
          [req.session.userId]
        );

        req.user = result.rows[0] || null;

        if (!req.user) {
          delete req.session.userId;
          delete req.session.authenticatedAt;
        }
      }
    }

    res.locals.currentUser = req.user;
    next();
  } catch (error) {
    next(error);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) {
    req.flash("error", "Please sign in to continue.");
    return res.redirect("/auth/login");
  }

  next();
}

module.exports = {
  attachCurrentUser,
  requireAuth,
};
