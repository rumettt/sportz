import "dotenv/config";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("Database connectivity check failed: DATABASE_URL is not set.");
  process.exitCode = 1;
} else {
  const pool = new Pool({ connectionString });

  try {
    await pool.query("SELECT 1");
    console.log("Database connectivity check succeeded.");
  } catch {
    console.error("Database connectivity check failed.");
    process.exitCode = 1;
  } finally {
    try {
      await pool.end();
    } catch {
      console.error("Database connection cleanup failed.");
      process.exitCode = 1;
    }
  }
}
