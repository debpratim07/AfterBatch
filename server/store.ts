import { createHash } from "node:crypto";
import { requireThat, type State, type FileRef } from "./domain.js";
export const hash = (b: Uint8Array | string) =>
  createHash("sha256").update(b).digest("hex");
export type Query = (
  sql: string,
  params?: unknown[],
) => Promise<{ rows: any[] }>;
export interface Database {
  transaction<T>(fn: (q: Query) => Promise<T>): Promise<T>;
}
export interface FileStore {
  put(file: FileRef, bytes: Buffer): Promise<void>;
  get(file: FileRef): Promise<Buffer>;
}
export interface Identity {
  resolve(state: State, secret: string): State["members"][string];
}
export const identity: Identity = {
  resolve(state, secret) {
    const actor = state.members[hash(secret)];
    requireThat(
      actor?.enabled,
      401,
      "session",
      "This demo session is unavailable. Start a fresh demo.",
    );
    return actor;
  },
};
export function sqlFiles(q: Query, demo: string): FileStore {
  return {
    async put(f, b) {
      if (f.name.endsWith(".png")) {
        await q(
          "INSERT INTO editions (digest, bytes) VALUES ($1,$2) ON CONFLICT DO NOTHING",
          [f.hash, b],
        );
        return;
      }
      await q("INSERT INTO files(demo,id,bytes) VALUES ($1,$2,$3)", [
        demo,
        f.id,
        b,
      ]);
    },
    async get(f) {
      const edition = f.name.endsWith(".png")
        ? (await q("SELECT bytes FROM editions WHERE digest=$1", [f.hash]))
            .rows[0]
        : null;
      const row =
        edition ??
        (
          await q("SELECT bytes FROM files WHERE demo=$1 AND id=$2", [
            demo,
            f.id,
          ])
        ).rows[0];
      requireThat(
        row && hash(row.bytes) === f.hash,
        409,
        "integrity",
        "File integrity check failed.",
      );
      return Buffer.from(row.bytes);
    },
  };
}
export interface TransferRecords {
  transaction<T>(
    work: (tx: {
      create: (demo: string) => Promise<void>;
      read: (demo: string) => Promise<State | undefined>;
      save: (demo: string, state: State) => Promise<void>;
      files: (demo: string) => FileStore;
    }) => Promise<T>,
  ): Promise<T>;
}
export function transfers(db: Database, files = sqlFiles): TransferRecords {
  return {
    transaction: (work) =>
      db.transaction((q) =>
        work({
          async create(demo) {
            await q("INSERT INTO demos(id,state) VALUES ($1,'{}')", [demo]);
          },
          // Serialize the read, permission check, file verification and run append within a demo.
          async read(demo) {
            return (
              await q(
                "SELECT state FROM demos WHERE id=$1 AND expires_at>now() FOR UPDATE",
                [demo],
              )
            ).rows[0]?.state;
          },
          async save(demo, state) {
            await q("UPDATE demos SET state=$2 WHERE id=$1", [
              demo,
              JSON.stringify(state),
            ]);
          },
          files: (demo) => files(q, demo),
        }),
      ),
  };
}
