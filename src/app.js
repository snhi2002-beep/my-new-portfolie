const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const expressLayouts = require("express-ejs-layouts");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const env = require("./config/env");
const pool = require("./config/database");
const { sessionMiddleware } = require("./config/session");
const flashMiddleware = require("./middleware/flash");
const csrfProtection = require("./middleware/csrf");
const { attachCurrentUser } = require("./middleware/auth");
const indexRoutes = require("./routes/index.routes");
const authRoutes = require("./routes/auth.routes");
const accountRoutes = require("./routes/account.routes");

const app = express();

if (env.trustProxy > 0) {
  app.set("trust proxy", env.trustProxy);
}

app.disable("x-powered-by");
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.set("layout", "layouts/main");
app.use(expressLayouts);

const cspDirectives = {
  defaultSrc: ["'self'"],
  baseUri: ["'self'"],
  connectSrc: ["'self'"],
  fontSrc: ["'self'", "data:"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
  imgSrc: ["'self'", "data:"],
  objectSrc: ["'none'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'"],
};

if (env.isProduction) {
  cspDirectives.upgradeInsecureRequests = [];
}

app.use(helmet({
  contentSecurityPolicy: {
    directives: cspDirectives,
  },
  referrerPolicy: {
    policy: "no-referrer",
  },
  crossOriginEmbedderPolicy: false,
}));

app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
});

app.use(morgan((tokens, req, res) => [
  tokens["remote-addr"](req, res),
  tokens.method(req, res),
  req.path,
  tokens.status(req, res),
  tokens.res(req, res, "content-length") || "-",
  tokens["response-time"](req, res) + "ms",
].join(" "), {
  skip: (req) => req.path === "/healthz",
}));

app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: env.isProduction ? "1h" : 0,
}));

app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.get("/healthz", async (req, res) => {
  try {
    await pool.query("SELECT 1 FROM users LIMIT 0");
    res.status(200).json({
      status: "ok",
      service: "my-new-portfolie",
      database: "ok",
    });
  } catch (error) {
    console.error("Health check failed:", error);
    res.status(503).json({
      status: "unavailable",
      service: "my-new-portfolie",
    });
  }
});

app.use(sessionMiddleware);
app.use(flashMiddleware);
app.use((req, res, next) => {
  res.locals.currentUser = null;
  next();
});
app.use(attachCurrentUser);
app.use(csrfProtection);

app.use("/", indexRoutes);
app.use("/auth", authRoutes);
app.use("/account", accountRoutes);

app.use((req, res) => {
  res.status(404).render("errors/error", {
    title: "Page not found",
    statusCode: 404,
    message: "The page you are looking for does not exist.",
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error({
    message: error.message,
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    stack: env.isProduction ? undefined : error.stack,
  });

  return res.status(500).render("errors/error", {
    title: "Something went wrong",
    statusCode: 500,
    message: "An unexpected error occurred. Please try again later. Reference: " + req.requestId,
  });
});

module.exports = app;
