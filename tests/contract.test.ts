import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync } from "fflate";
import { local } from "../server/local.js";
import { service } from "../server/service.js";
import {
  identity,
  transfers,
  hash,
  sqlFiles,
  type Database,
} from "../server/store.js";
import { type State, type Snapshot } from "../server/domain.js";
import { compose } from "../server/http.js";

async function contract(db: Database, files: typeof sqlFiles) {
  const run = service({
    records: transfers(db, files),
    identity,
    art: (v) => readFileSync("artwork/" + v + ".png"),
  });
  const start = async () =>
    (await run("", { op: "start" })).json as Snapshot & { token: string };
  const a = await start(),
    other = await start(),
    t = a.tasks[0],
    owner = a.token;
  const token = (
    (await run(owner, { op: "incoming" })).json as { token: string }
  ).token;
  const state = async (who: string) =>
    (await run(who, { op: "state" })).json as Snapshot;
  const call = (who: string, op: string, more = {}) =>
    run(who, { op, task: t.id, revision: t.revision, ...more });
  const read = async (who: string, file: string) =>
    call(who, "file", {
      file,
      revision: (await state(who)).tasks.find((x) => x.id === t.id)?.revision,
    });
  const share = { recipient: t.role, original: t.original!.id };
  const guest = await state(token);
  assert.equal(guest.tasks[0].brief, null);
  assert.equal(guest.tasks[0].access.brief, false);
  assert.equal(guest.tasks[0].original, undefined);
  assert(!JSON.stringify(guest).includes(t.original!.id));

  const [sponsor, venue] = a.duties;
  const hiddenRecord = a.records[0];
  for (const field of [hiddenRecord.title, hiddenRecord.body, hiddenRecord.id])
    assert(!JSON.stringify(guest).includes(field));
  assert.equal(guest.duties[0].required[0], null);
  const pub = {
    task: sponsor.id,
    revision: sponsor.revision,
    record: hiddenRecord.id,
    recordRevision: hiddenRecord.revision,
  };
  for (const op of ["publish", "resource", "createDuty", "updateDuty"])
    await assert.rejects(call(token, op, { ...pub, persona: "outgoing" }), {
      status: 403,
    });
  await assert.rejects(call(other.token, "publish", pub), { status: 404 });
  await assert.rejects(call(token, "complete", pub), { status: 403 });
  await assert.rejects(call(owner, "complete", pub), { status: 403 });
  const lesson = {
    title: "Keep this private",
    body: "Only the outgoing lead reads this.",
    category: "Lesson",
    private: true,
  };
  await call(owner, "resource", lesson);
  const secretEntry = (await state(owner)).records[0];
  await Promise.all([call(owner, "publish", pub), call(owner, "publish", pub)]);
  const released = await state(token);
  assert(!JSON.stringify(released).includes(secretEntry.id));
  assert.equal(
    released.records.filter((x) => x.title === hiddenRecord.title).length,
    1,
  );
  assert(
    (await state(owner)).records.some(
      (x) => x.id === hiddenRecord.id && x.private,
    ),
  );
  const [ready] = released.duties;
  assert.equal(ready.status, "Ready");
  const accept = {
    task: ready.id,
    revision: ready.revision,
    note: "Collect photo evidence for Orbit.",
    selected: ready.required,
    accept: true,
  };
  await assert.rejects(call(token, "complete", { ...accept, accept: false }), {
    code: "accept",
  });
  await assert.rejects(call(token, "complete", { ...accept, selected: [] }), {
    code: "accept",
  });
  await Promise.all([
    call(token, "complete", accept),
    call(token, "complete", accept),
  ]);
  const evidence = (await state(token)).duties[0];
  assert.equal(evidence.status, "Accepted");
  assert.equal(evidence.runs.length, 1);
  assert.deepEqual(
    evidence.runs[0].inputs.map((x) => x.id),
    ready.required,
  );
  const booking = {
    task: venue.id,
    revision: venue.revision,
    route: "Faculty coordinator",
    days: 7,
  };
  await assert.rejects(call(token, "complete", { ...booking, days: 3 }), {
    code: "procedure",
  });
  await assert.rejects(
    call(token, "complete", { ...booking, route: "Student activities desk" }),
    { code: "procedure" },
  );
  await call(token, "complete", booking);
  assert.match((await state(token)).duties[1].runs[0].text!, /Studio 3/);
  const proc = a.records.find((x) => x.category === "Procedure")!;
  const edit = {
    record: proc.id,
    recordRevision: 1,
    title: proc.title,
    body: proc.body,
    private: false,
    route: "Campus estates office",
    days: 14,
  };
  await call(owner, "resource", edit);
  await assert.rejects(call(owner, "resource", edit), { code: "stale" });
  await assert.rejects(call(token, "complete", booking), { code: "stale" });
  await assert.rejects(call(token, "complete", { ...booking, revision: 2 }), {
    code: "procedure",
  });
  assert.deepEqual(
    (await state(token)).duties.map((d) => d.status),
    ["Accepted", "Review needed"],
  );
  await call(token, "complete", {
    ...booking,
    revision: 2,
    days: 14,
    route: edit.route,
  });
  const club = released.records.find((x) => x.id === ready.required[0])!;
  await call(owner, "resource", {
    record: club.id,
    recordRevision: club.revision,
    title: club.title,
    body: club.body,
    private: true,
  });
  const hidden = await state(token);
  assert.deepEqual(
    hidden.duties.map((d) => d.status),
    ["Review needed", "Rehearsed"],
  );
  for (const value of [club.id, club.body, accept.note])
    assert(!JSON.stringify(hidden).includes(value));
  await assert.rejects(call(token, "complete", accept), { code: "stale" });
  const blank = {
    name: "Ink inventory",
    role: "Stock lead",
    note: "Count bottles.",
    required: [proc.id],
  };
  await assert.rejects(
    call(owner, "createDuty", { ...blank, required: [other.records[0].id] }),
    { status: 404 },
  );
  await assert.rejects(call(owner, "createDuty", { ...blank, required: [] }), {
    code: "links",
  });
  await call(owner, "createDuty", blank);
  const created = (await state(token)).duties[0];
  await call(token, "complete", {
    ...accept,
    task: created.id,
    revision: 1,
    selected: blank.required,
  });
  await call(owner, "updateDuty", {
    ...blank,
    task: created.id,
    revision: 1,
    role: "New stock lead",
  });
  assert.equal((await state(owner)).duties[0].status, "Review needed");
  const legacyId = other.token.split(".")[0];
  await db.transaction(async (q) => {
    const s: State = (
      await q("SELECT state FROM demos WHERE id=$1 FOR UPDATE", [legacyId])
    ).rows[0].state;
    delete s.society;
    await q("UPDATE demos SET state=$2 WHERE id=$1", [
      legacyId,
      JSON.stringify(s),
    ]);
  });
  const legacy = await state(other.token);
  assert.equal(legacy.duties.length, 0);
  assert.deepEqual(legacy.tasks, other.tasks);
  const before = await read(owner, t.original!.id);
  assert(before.bytes?.toString().includes("120 copies"));
  for (const f of [t.art.v2, t.art.v3, t.approval])
    assert.equal(hash((await read(token, f.id)).bytes!), f.hash);
  await assert.rejects(read(token, t.original!.id), { status: 403 });
  await assert.rejects(call(token, "pack", { version: "v2" }), {
    code: "restricted",
  });
  await assert.rejects(call(owner, "pack", { version: "v2" }), { status: 403 });
  for (const op of ["share", "approve", "edit", "duplicate", "incoming"])
    await assert.rejects(
      call(token, op, {
        ...share,
        role: "outgoing",
        persona: "outgoing",
        club: other.token.split(".")[0],
      }),
      { status: 403 },
    );
  await assert.rejects(call(other.token, "share", share), { status: 404 });
  await assert.rejects(read(other.token, t.art.v2.id), { status: 404 });

  await assert.rejects(
    call(other.token, "file", {
      task: other.tasks[0].id,
      file: t.original!.id,
    }),
    { status: 403 },
  );
  await assert.rejects(
    state(other.token.split(".")[0] + "." + token.split(".")[1]),
    { status: 401 },
  );
  await assert.rejects(
    call(owner, "share", { ...share, recipient: "Someone else" }),
    { code: "recipient" },
  );
  await Promise.all([call(owner, "share", share), call(owner, "share", share)]);
  const shared = (await state(token)).tasks[0];
  assert.equal(shared.log.length, 1);
  assert.equal(shared.rehearsed, false);
  assert.notEqual(shared.brief!.id, t.original!.id);
  assert.equal(shared.brief!.owner, "club");
  assert.deepEqual((await read(token, shared.brief!.id)).bytes, before.bytes);
  await assert.rejects(read(token, t.original!.id), { status: 403 });
  assert.deepEqual((await read(owner, t.original!.id)).bytes, before.bytes);
  await assert.rejects(call(token, "file", { file: t.art.v2.id }), {
    code: "stale",
  });
  const pack = (version: string, revision = shared.revision) =>
    call(token, "pack", { version, revision });
  await assert.rejects(pack("v3"), { code: "wrong_version" });
  const [first] = await Promise.all([pack("v2"), pack("v2")]);
  const zip = unzipSync(first.bytes!);
  const done = (await state(owner)).tasks[0];
  assert(done.rehearsed);
  assert.equal(done.runs.length, 1);
  const record = done.runs[0];
  assert.equal(record.task, t.id);
  assert.equal(record.actor, "Dev");
  assert(Number.isFinite(Date.parse(record.time)));
  assert.equal(Object.keys(zip).length, 3);
  for (const f of record.files) {
    assert.equal(f.hash, hash(zip[f.name]));
    assert(
      (
        await read(
          token,
          [shared.art.v2, shared.approval, shared.brief!].find(
            (ref) => ref.name === f.name,
          )!.id,
        )
      ).bytes!.equals(zip[f.name]),
    );
  }
  await call(owner, "duplicate", {
    name: "Rain club",
    note: "Review the proof.",
    role: "Print lead",
    version: "v3",
    revision: shared.revision,
  });
  const [copy, unchanged] = (await state(owner)).tasks;
  assert.equal(copy.shared, false);
  assert(!copy.rehearsed && unchanged.rehearsed);
  await call(owner, "share", {
    task: copy.id,
    recipient: copy.role,
    original: copy.original!.id,
  });
  await call(token, "pack", { task: copy.id, version: "v3", revision: 2 });
  await call(owner, "approve", { version: "v3", revision: shared.revision });
  const [separate, changed] = (await state(token)).tasks;
  assert(separate.rehearsed && !changed.rehearsed);
  assert.equal(changed.runs.length, 1);
  await assert.rejects(pack("v3"), { code: "stale" });
  await assert.rejects(pack("v2"), { code: "stale" });
  await pack("v3", changed.revision);
  assert.equal((await state(token)).tasks[1].runs.length, 2);
  await call(owner, "edit", {
    task: copy.id,
    note: "Review again.",
    role: "Print lead",
    revision: 2,
  });
  assert((await state(token)).tasks[0].rehearsed);
  await assert.rejects(
    call(owner, "edit", {
      task: copy.id,
      role: "Print lead",
      note: "Stale note",
      revision: 2,
    }),
    { code: "stale" },
  );
  await call(owner, "edit", {
    task: copy.id,
    editVersion: 1,
    brief: "25 copies",
    role: "Press lead",
    note: "Different run",
    revision: 2,
  });
  assert.equal((await state(token)).tasks[0].brief, null);
  assert(!(await state(token)).tasks[0].rehearsed);
  const [demo, secret] = owner.split(".");
  await db.transaction(async (q) => {
    const s: State = (
      await q("SELECT state FROM demos WHERE id=$1 FOR UPDATE", [demo])
    ).rows[0].state;
    s.members[hash(secret)].enabled = false;
    await q("UPDATE demos SET state=$2 WHERE id=$1", [demo, JSON.stringify(s)]);
  });
  await assert.rejects(state(owner), { status: 401 });
  assert.deepEqual((await read(token, shared.brief!.id)).bytes, before.bytes);
  assert((await state(token)).tasks[1].rehearsed);
  assert(!(await state(other.token)).tasks[0].shared);
  assert.equal((await state(token)).duties[2].status, "Rehearsed");
  return { token, demo };
}
test("handover contract with embedded PostgreSQL, including restart", async () => {
  const path = join(mkdtempSync(join(tmpdir(), "afterbatch-")), "cache", "db");
  const db = await local(path);
  const { token } = await contract(db, sqlFiles).finally(() => db.close());
  const reopened = await local(path);
  try {
    const response = await service({
      records: transfers(reopened),
      identity,
      art: () => Buffer.alloc(0),
    })(token, { op: "state" });
    assert((response.json as Snapshot).tasks[1].rehearsed);
    assert.equal((response.json as Snapshot).duties[2].status, "Rehearsed");
  } finally {
    await reopened.close();
  }
});
test("hosted handler fails closed without explicit configuration", () => {
  const previous = process.env.APP_ENV;
  try {
    process.env.APP_ENV = "local";
    assert.throws(() => compose(), { code: "config" });
  } finally {
    if (previous === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = previous;
  }
});
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { createPgConfig } from "@electric-sql/pglite/node-postgres";
import { pooled } from "../server/postgres.js";
import { privateObjects } from "../server/s3.js";

test("same contract through the pg pool using an embedded transport", async () => {
  const embedded = new PGlite();
  await embedded.exec(readFileSync("migrations/001.sql", "utf8"));
  const pool = new pg.Pool({
    ...createPgConfig(embedded),
    max: 1,
  } as pg.PoolConfig);
  try {
    await contract(pooled(pool), sqlFiles);
  } finally {
    await pool.end();
    await embedded.close();
  }
});
test("same contract with offline object storage double, no AWS access", async () => {
  const db = await local("memory://");
  const objects = new Map<string, Buffer>();
  const adapter: typeof sqlFiles = (_, demo) =>
    privateObjects(
      {
        async putObject(input) {
          assert(!objects.has(input.Key));
          assert.equal(input.IfNoneMatch, "*");
          objects.set(input.Key, input.Body);
        },
        async getObject(input) {
          return {
            Body: {
              async transformToByteArray() {
                return objects.get(input.Key)!;
              },
            },
          };
        },
      },
      "test",
      demo,
    );
  try {
    await contract(db, adapter);
  } finally {
    await db.close();
  }
});
