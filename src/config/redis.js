const { createClient } = require("redis");
const env = require("./env");

let client = null;

if (env.redisUrl) {
  client = createClient({ url: env.redisUrl });
  client.on("error", (error) => {
    console.error("Redis client error:", error);
  });
}

async function connectRedis() {
  if (client && !client.isOpen) {
    await client.connect();
  }
}

async function closeRedis() {
  if (client && client.isOpen) {
    await client.quit();
  }
}

module.exports = {
  client,
  connectRedis,
  closeRedis,
};
