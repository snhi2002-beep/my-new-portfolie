const { rateLimit } = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const redis = require("../config/redis");

function createStore(prefix) {
  if (!redis.client) {
    return undefined;
  }

  return new RedisStore({
    prefix: "portfolio:" + prefix + ":",
    sendCommand: (...args) => redis.client.sendCommand(args),
  });
}

function createAuthLimiter(prefix, limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    store: createStore(prefix),
    handler: (req, res) => {
      res.status(429).render("errors/error", {
        title: "Too many attempts",
        statusCode: 429,
        message: "Too many attempts were made. Please wait a little while before trying again.",
      });
    },
  });
}

module.exports = {
  loginLimiter: createAuthLimiter("login", 8),
  registerLimiter: createAuthLimiter("register", 5),
  recoveryLimiter: createAuthLimiter("recovery", 5),
};
