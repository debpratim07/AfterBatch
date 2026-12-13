import pg from "pg";
import type { Database } from "./store.js";
export function postgres(url: string): Database {
  const pool = new pg.Pool({
    connectionString: url,
    max: 3,
    connectionTimeoutMillis: 8000,
  });
  return pooled(pool);
}
export function pooled(pool: pg.Pool): Database {
  pool.on("error", () => console.error("Database connection interrupted"));
  return {
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn((sql, args) => client.query(sql, args));
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
  };
}
