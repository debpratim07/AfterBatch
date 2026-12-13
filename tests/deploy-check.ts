import { strict as assert } from "node:assert";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import handler from "../api/transfer.js";
import { once } from "node:events";
const config = JSON.parse(readFileSync("vercel.json", "utf8"));
assert.equal(config.functions["api/transfer.ts"].includeFiles, "artwork/*.png");
for (const f of [
  "artwork/v2.png",
  "artwork/v3.png",
  "migrations/001.sql",
  "dist/index.html",
  "api/transfer.ts",
])
  assert(existsSync(f));
assert.equal(config.outputDirectory, "dist");
assert.equal(config.buildCommand, "npm run build");
const assets = readdirSync("dist/assets");
const css = assets
  .filter((name) => name.endsWith(".css"))
  .map((name) => readFileSync("dist/assets/" + name, "utf8"))
  .join("\n");
assert.doesNotMatch(
  css,
  /url\(["']?data:font/i,
  "Embedded fonts violate deployment CSP",
);
const fonts = [...css.matchAll(/\/assets\/([^"'()]+\.woff2)/g)];
assert(fonts.length > 0);
for (const [, file] of fonts)
  assert(assets.includes(file), "Missing deployed font");
const policy = config.headers[0].headers.find(
  (h: { key: string }) => h.key === "Content-Security-Policy",
).value;
assert.match(policy, /default-src 'self'/);
assert.match(policy, /img-src 'self' blob:/);
console.log(
  "Verified same-origin fonts and policy for authorized blob previews.",
);
delete process.env.DATABASE_URL;
process.env.APP_ENV = "production";
process.env.FILE_STORE = "postgres";
process.env.IDENTITY_PROVIDER = "demo";
const server = createServer(handler);
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port + "/api/transfer";
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: '{"op":"start"}',
  });
  assert.equal(res.status, 503);
  assert.match(res.headers.get("cache-control") || "", /no-store/);
  assert.equal(((await res.json()) as { code: string }).code, "config");
  assert.equal((await fetch(url)).status, 400);
  console.log(
    "Build assets, function entry, private cache headers and missing-database refusal verified locally.",
  );
} finally {
  server.close();
}
