const app = require("./app");
const env = require("./config/env");
const pool = require("./config/database");
const redis = require("./config/redis");

let server;

async function start() {
  await pool.query("SELECT 1 FROM users LIMIT 0");
  await redis.connectRedis();

  if (env.isProduction && !redis.client) {
    console.warn("REDIS_URL is not configured. Rate limits will be local to this app instance; configure Redis when running multiple instances.");
  }

  server = app.listen(env.port, () => {
    console.log("Server listening on port " + env.port);
    console.log("Environment: " + env.nodeEnv);
  });

  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

async function shutdown(signal) {
  console.log(signal + " received. Shutting down gracefully.");

  if (server) {
    server.close(async (error) => {
      if (error) {
        console.error("HTTP server shutdown error:", error);
        process.exitCode = 1;
      }

      try {
        await redis.closeRedis();
        await pool.end();
      } catch (shutdownError) {
        console.error("Resource shutdown error:", shutdownError);
        process.exitCode = 1;
      }
    });
  } else {
    await redis.closeRedis().catch(() => {});
    await pool.end().catch(() => {});
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

start().catch(async (error) => {
  console.error("Application startup failed:", error);
  await redis.closeRedis().catch(() => {});
  await pool.end().catch(() => {});
  process.exit(1);
});
