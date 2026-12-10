const fs = require("node:fs");
const path = require("node:path");
const pool = require("../src/config/database");

const migrationName = "001_initial";
const migrationPath = path.join(__dirname, "..", "database", "migrations", migrationName + ".sql");
const migrationSql = fs.readFileSync(migrationPath, "utf8");

async function migrate() {
  const client = await pool.connect();

  try {
    await client.query("SELECT pg_advisory_lock($1)", [78342109]);
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        version varchar(100) PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT NOW()
      )`
    );

    const existing = await client.query(
      "SELECT 1 FROM schema_migrations WHERE version = $1",
      [migrationName]
    );

    if (existing.rowCount > 0) {
      console.log("Database is up to date.");
      return;
    }

    await client.query("BEGIN");
    await client.query(migrationSql);
    await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [migrationName]);
    await client.query("COMMIT");
    console.log("Applied migration: " + migrationName);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [78342109]).catch(() => {});
    client.release();
    await pool.end();
  }
}

migrate().catch(async (error) => {
  console.error("Database migration failed:", error);
  await pool.end().catch(() => {});
  process.exitCode = 1;
});
