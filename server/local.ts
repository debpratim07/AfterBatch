import { PGlite } from "@electric-sql/pglite";
import { mkdirSync, readFileSync } from "node:fs";
import type { Database } from "./store.js";
export async function local(
  path = ".data",
): Promise<Database & { close: () => Promise<void> }> {
  if (path !== "memory://") mkdirSync(path, { recursive: true });
  const pg = new PGlite(path);
  await pg.exec(readFileSync("migrations/001.sql", "utf8"));
  return {
    transaction: (fn) =>
      pg.transaction((tx) => fn((sql, args) => tx.query(sql, args))),
    close: () => pg.close(),
  };
}
