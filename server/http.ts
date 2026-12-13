import type { IncomingMessage, ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { service } from "./service.js";
import { identity, transfers, type Database } from "./store.js";
import { Fault, requireThat } from "./domain.js";
import { postgres } from "./postgres.js";
export function compose(embedded?: () => Promise<Database>) {
  const env = process.env;
  const hosted = !!env.VERCEL || !embedded;
  const mode = env.APP_ENV ?? (hosted ? "" : "local");
  const defaults = mode === "local" && !hosted;
  if (
    (env.FILE_STORE ?? (defaults ? "postgres" : "")) !== "postgres" ||
    (env.IDENTITY_PROVIDER ?? (defaults ? "demo" : "")) !== "demo"
  )
    throw new Fault(
      503,
      "config",
      "Set FILE_STORE and IDENTITY_PROVIDER on the server.",
    );
  let db: Promise<Database>;
  if (defaults && !env.DATABASE_URL) db = embedded!();
  else if (
    mode === "production" &&
    env.DATABASE_URL &&
    /^postgres(ql)?:\/\//.test(env.DATABASE_URL)
  )
    db = Promise.resolve(postgres(env.DATABASE_URL));
  else
    throw new Fault(
      503,
      "config",
      "Check APP_ENV and DATABASE_URL. Hosted demos require PostgreSQL.",
    );
  return db.then((db) =>
    service({
      records: transfers(db),
      identity,
      art: (v) => readFileSync("artwork/" + v + ".png"),
    }),
  );
}
export function handler(factory: () => ReturnType<typeof compose>) {
  let app: ReturnType<typeof compose> | undefined;
  return async (
    req: IncomingMessage & { body?: unknown },
    res: ServerResponse,
  ) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "application/json");
    try {
      requireThat(
        req.method === "POST" &&
          req.headers["content-type"]?.split(";")[0] === "application/json" &&
          req.headers["sec-fetch-site"] !== "cross-site",
        400,
        "request",
        "Use a same-origin JSON request.",
      );
      requireThat(
        Number(req.headers["content-length"] ?? 0) < 8192,
        413,
        "size",
        "Request too large.",
      );
      let body = req.body;
      if (body === undefined) {
        let raw = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          raw += chunk;
          requireThat(raw.length < 8192, 413);
        }
        try {
          body = JSON.parse(raw);
        } catch {
          throw new Fault(400, "json", "Invalid JSON.");
        }
      }
      requireThat(
        body && typeof body === "object" && !Array.isArray(body),
        400,
      );
      const run = await (app ??= factory().catch((e) => {
        app = undefined;
        throw e;
      }));
      const result = await run(
        req.headers.authorization?.replace(/^Bearer /, "") ?? "",
        body as Record<string, unknown>,
      );
      if (result.bytes) {
        res.setHeader(
          "Content-Type",
          result.name!.endsWith(".png")
            ? "image/png"
            : result.name!.endsWith(".zip")
              ? "application/zip"
              : "text/plain; charset=utf-8",
        );
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="' + result.name + '"',
        );
        res.end(result.bytes);
      } else res.end(JSON.stringify(result.json));
    } catch (e) {
      const err =
        e instanceof Fault
          ? e
          : new Fault(
              500,
              "server",
              "Could not complete this request. Retry or check server settings.",
            );
      res.statusCode = err.status;
      res.end(JSON.stringify({ code: err.code, message: err.message }));
    }
  };
}
