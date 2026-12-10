const session = require("express-session");
const connectPgSimple = require("connect-pg-simple");
const pool = require("./database");
const env = require("./env");

const PgSessionStore = connectPgSimple(session);

const sessionStore = new PgSessionStore({
  pool,
  tableName: "user_sessions",
  createTableIfMissing: true,
  pruneSessionInterval: 15 * 60,
});

const sessionMiddleware = session({
  name: env.sessionCookieName,
  secret: env.sessionSecret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: env.sessionMaxAgeMs,
  },
});

module.exports = {
  sessionMiddleware,
  sessionStore,
};
