const dotenv = require("dotenv");
const { z } = require("zod");

dotenv.config();

const optionalUrl = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : value),
  z.string().url().optional()
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  BASE_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must contain at least 32 characters"),
  SESSION_COOKIE_NAME: z.string().min(1).default("portfolio.sid"),
  SESSION_MAX_AGE_MS: z.coerce.number().int().min(60000).default(28800000),
  SESSION_ABSOLUTE_MAX_AGE_MS: z.coerce.number().int().min(60000).default(604800000),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  REDIS_URL: optionalUrl,
  MAIL_HOST: z.string().default(""),
  MAIL_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  MAIL_SECURE: z.enum(["true", "false"]).default("false"),
  MAIL_USER: z.string().default(""),
  MAIL_PASS: z.string().default(""),
  MAIL_FROM: z.string().default(""),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment configuration:");
  console.error(result.error.flatten().fieldErrors);
  process.exit(1);
}

const values = result.data;

if (values.NODE_ENV === "production") {
  if (!values.MAIL_HOST || !values.MAIL_FROM) {
    console.error("MAIL_HOST and MAIL_FROM are required in production so account verification and password reset emails can be delivered.");
    process.exit(1);
  }

  if (new URL(values.BASE_URL).protocol !== "https:") {
    console.error("BASE_URL must use HTTPS in production.");
    process.exit(1);
  }
}

module.exports = Object.freeze({
  nodeEnv: values.NODE_ENV,
  isProduction: values.NODE_ENV === "production",
  port: values.PORT,
  baseUrl: values.BASE_URL.replace(/\/$/, ""),
  databaseUrl: values.DATABASE_URL,
  dbPoolMax: values.DB_POOL_MAX,
  sessionSecret: values.SESSION_SECRET,
  sessionCookieName: values.SESSION_COOKIE_NAME,
  sessionMaxAgeMs: values.SESSION_MAX_AGE_MS,
  sessionAbsoluteMaxAgeMs: values.SESSION_ABSOLUTE_MAX_AGE_MS,
  trustProxy: values.TRUST_PROXY,
  redisUrl: values.REDIS_URL,
  mailHost: values.MAIL_HOST,
  mailPort: values.MAIL_PORT,
  mailSecure: values.MAIL_SECURE === "true",
  mailUser: values.MAIL_USER,
  mailPass: values.MAIL_PASS,
  mailFrom: values.MAIL_FROM,
});
