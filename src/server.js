const app = require("./app");
const env = require("./config/env");

const server = app.listen(env.port, () => {
  console.log(`Server running at http://localhost:${env.port}`);
  console.log(`Environment: ${env.nodeEnv}`);
});

const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down...`);

  server.close((error) => {
    if (error) {
      console.error("Error while shutting down:", error);
      process.exit(1);
    }

    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
