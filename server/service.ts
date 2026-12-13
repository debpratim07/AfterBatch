import { project, society, seed, update } from "./society.js";
import { randomBytes, randomUUID } from "node:crypto";
import { zipSync } from "fflate";
import {
  requireThat,
  readable,
  view,
  validate,
  current,
  type FileRef,
  type State,
  type Task,
  type Version,
  type Member,
} from "./domain.js";
import {
  hash,
  type TransferRecords,
  type FileStore,
  type Identity,
} from "./store.js";

const now = () => new Date().toISOString();
const txt = (value: unknown, max: number) => {
  requireThat(
    typeof value === "string" &&
      value.trim().length > 0 &&
      value.length <= max &&
      !/[\x00-\x1f]/.test(value),
    400,
    "invalid",
    "Please check the length and content of each field.",
  );
  return value.trim();
};
function successorRole(value: unknown) {
  const role = txt(value, 40);
  requireThat(
    !["outgoing", "members"].includes(role.toLowerCase()),
    400,
    "role",
    "Choose a successor title.",
  );
  return role;
}
const issue = () => randomBytes(32).toString("hex");
const next = (s: State) =>
  Object.values(s.members).find((m) => m.persona === "incoming")!;
const snapshot = (s: State, m: Member) => ({
  persona: m.persona,
  ...project(society(s), m),
  tasks: s.tasks.map((t) => view(t, m, next(s))),
});
export type Providers = {
  records: TransferRecords;
  identity: Identity;
  art: (v: Version) => Buffer;
};
export type Reply = { json?: unknown; bytes?: Buffer; name?: string };
async function save(
  store: FileStore,
  name: string,
  data: string | Buffer,
  grant = "members",
): Promise<FileRef> {
  const bytes = Buffer.from(data);
  const file: FileRef = {
    id: randomUUID(),
    name,
    hash: hash(bytes),
    owner: grant === "outgoing" ? "outgoing" : "club",
    grant,
  };
  await store.put(file, bytes);
  return file;
}
async function proof(store: FileStore, name: string, v: Version, f: FileRef) {
  return save(
    store,
    "approval-" + v + ".txt",
    name +
      "\nApproved for print — " +
      v +
      "\nArtwork — " +
      f.name +
      "\nSigned by Ink & Tide Design Society · Print committee\n" +
      now() +
      "\nSHA-256 " +
      f.hash,
  );
}
async function createTask(
  store: FileStore,
  art: Task["art"],
  name: string,
  note: string,
  role: string,
  approved: Version,
  brief: string,
): Promise<Task> {
  return {
    id: randomUUID(),
    name,
    note,
    role,
    approved,
    revision: 1,
    art,
    runs: [],
    log: [],
    approval: await proof(store, name, approved, art[approved]),
    original: await save(store, "printer-brief.txt", brief, "outgoing"),
  };
}
export function service(p: Providers) {
  return async (token: string, b: Record<string, unknown>): Promise<Reply> =>
    p.records.transaction(async (tx) => {
      const op = b.op;
      if (op === "start") {
        const demo = randomUUID(),
          secret = issue(),
          files = tx.files(demo);
        await tx.create(demo);
        const art = {
          v2: await save(files, "monsoon-v2.png", p.art("v2")),
          v3: await save(files, "monsoon-v3.png", p.art("v3")),
        };
        const task = await createTask(
          files,
          art,
          "Monsoon Press Fest",
          "The printer needs the sponsor strip on the lower edge. Check the signed proof before sending artwork.",
          "Design lead",
          "v2",
          "Paper Heron Printworks (fictional)\n120 copies · 12 × 16 in · 170 gsm matte stock\nSupply the approved 3:4 PNG and signed proof. Confirm sponsor placement against the current proof before printing.",
        );
        const state: State = {
          members: {
            [hash(secret)]: {
              actor: "Mira",
              persona: "outgoing",
              enabled: true,
            },
            pending: { actor: "Dev", persona: "incoming", enabled: true },
          },
          tasks: [task],
          society: seed(),
        };
        await tx.save(demo, state);
        return {
          json: {
            token: demo + "." + secret,
            ...snapshot(state, state.members[hash(secret)]),
          },
        };
      }
      const [demo, secret] = token.split(".");
      requireThat(
        /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.[a-f0-9]{64}$/.test(
          token,
        ),
        401,
        "session",
        "Start a fresh demo.",
      );
      const s = await tx.read(demo);
      requireThat(s, 401, "session", "Demo expired. Start a fresh demo.");
      const m = p.identity.resolve(s, secret),
        store = tx.files(demo);
      const persist = () => tx.save(demo, s);
      if (op === "state") return { json: snapshot(s, m) };
      if (op === "incoming") {
        requireThat(m.persona === "outgoing");
        const key = issue();
        requireThat(
          Object.keys(s.members).length < 100,
          429,
          "limit",
          "Start a fresh demo to open more sessions.",
        );
        s.members[hash(key)] = next(s);
        await persist();
        return { json: { token: demo + "." + key } };
      }
      if (
        [
          "resource",
          "createDuty",
          "updateDuty",
          "publish",
          "complete",
        ].includes(String(op))
      ) {
        update(society(s), m, b);
        await persist();
        return { json: snapshot(s, m) };
      }
      const t = s.tasks.find((t) => t.id === b.task);
      requireThat(t, 404, "missing", "Task unavailable in this demo.");
      if (op === "file") {
        const f = [
          t.original,
          t.copy,
          t.approval,
          ...Object.values(t.art),
        ].find((f) => f && f.id === b.file);
        requireThat(f && readable(t, f, m));
        requireThat(
          t.revision === b.revision,
          409,
          "stale",
          "Refresh to access the current file.",
        );
        return { bytes: await store.get(f), name: f.name };
      }
      if (op === "pack") {
        const files = validate(t, m, b.version, b.revision);
        const entries: Record<string, Buffer> = {};
        for (const f of files) entries[f.name] = await store.get(f);
        const bytes = Buffer.from(zipSync(entries, { level: 0 }));
        if (!current(t, m)) {
          t.runs.unshift({
            id: randomUUID(),
            actor: m.actor,
            time: now(),
            task: t.id,
            role: t.role,
            revision: t.revision,
            version: t.approved,
            files,
          });
          await persist();
        }
        return { bytes, name: "print-pack-" + t.approved + ".zip" };
      }
      requireThat(m.persona === "outgoing");
      if (
        op === "share" &&
        t.copy &&
        b.original === t.original.id &&
        b.recipient === t.role
      )
        return { json: snapshot(s, m) };
      requireThat(
        b.revision === t.revision,
        409,
        "stale",
        "Task changed. Refresh and review it again.",
      );
      const audit = (event: string) =>
        t.log.unshift(now() + " · " + m.actor + " · " + event);
      if (op === "share") {
        requireThat(
          b.recipient === t.role && b.original === t.original.id,
          409,
          "recipient",
          "Check the recipient and brief again.",
        );
        t.copy = await save(
          store,
          t.original.name,
          await store.get(t.original),
          t.role,
        );
        audit("Shared a club copy with " + t.role);
        t.revision++;
      } else if (op === "approve") {
        const v = b.version;
        requireThat(
          v === "v2" || v === "v3",
          400,
          "version",
          "Choose v2 or v3.",
        );
        if (v !== t.approved) {
          t.approval = await proof(store, t.name, v, t.art[v]);
          t.approved = v;
          t.revision++;
          audit("Approved " + v);
        }
      } else if (op === "duplicate") {
        requireThat(
          s.tasks.length < 12,
          409,
          "limit",
          "Demo limit reached. Start a fresh demo.",
        );
        const v = b.version;
        requireThat(v === "v2" || v === "v3", 400);
        const name = txt(b.name, 60);
        requireThat(
          !s.tasks.some((t) => t.name.toLowerCase() === name.toLowerCase()),
          409,
          "name",
          "Choose a unique task name.",
        );
        s.tasks.unshift(
          await createTask(
            store,
            t.art,
            name,
            txt(b.note, 300),
            successorRole(b.role),
            v,
            (await store.get(t.original)).toString(),
          ),
        );
      } else if (op === "edit") {
        requireThat(
          (b.editVersion ?? 0) === (t.editVersion ?? 0),
          409,
          "stale",
          "The handover note changed. Refresh and try again.",
        );
        t.editVersion = (t.editVersion ?? 0) + 1;
        const role = successorRole(b.role);
        if (role !== t.role) {
          t.role = role;
          t.copy = undefined;
          t.revision++;
          audit("Reassigned to " + role);
        }
        const note = txt(b.note, 300);
        if (note !== t.note) audit("Edited the print lesson");
        t.note = note;
        if (b.brief) {
          t.original = await save(
            store,
            "printer-brief.txt",
            txt(b.brief, 600),
            "outgoing",
          );
          t.copy = undefined;
          t.revision++;
          audit("Replaced private brief");
        }
      } else requireThat(false, 400, "operation", "Unknown operation.");
      await persist();
      return { json: snapshot(s, m) };
    });
}
