import pg from "pg";
import { readFileSync } from "node:fs";
const url = process.env.DATABASE_URL;
if (!url) throw Error("Missing DATABASE_URL");
const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  await client.query(readFileSync("migrations/001.sql", "utf8"));
  console.log("Schema applied");
} catch {
  console.error("Migration failed. Check database settings.");
  process.exitCode = 1;
} finally {
  await client.end();
}
