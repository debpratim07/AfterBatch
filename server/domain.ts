import type { Society, SocietyView } from "./society.js";
export type Persona = "outgoing" | "incoming";
export type Version = "v2" | "v3";
export type FileRef = {
  id: string;
  name: string;
  hash: string;
  owner: "club" | "outgoing";
  grant: "members" | "outgoing" | string;
};
export type Run = {
  id: string;
  actor: string;
  task: string;
  time: string;
  revision: number;
  version: Version;
  files: FileRef[];
  role: string;
};
export type Task = {
  editVersion?: number;
  id: string;
  name: string;
  note: string;
  role: string;
  revision: number;
  art: Record<Version, FileRef>;
  approved: Version;
  approval: FileRef;
  original: FileRef;
  copy?: FileRef;
  runs: Run[];
  log: string[];
};
export type Member = { actor: string; persona: Persona; enabled: boolean };
export type State = {
  society?: Society;
  members: Record<string, Member>;
  tasks: Task[];
};
export class Fault extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function requireThat(
  test: unknown,
  status = 403,
  code = "forbidden",
  msg = "This action is unavailable for this lead.",
): asserts test {
  if (!test) throw new Fault(status, code, msg);
}
export function readable(t: Task, file: FileRef, m: Member) {
  return (
    m.enabled &&
    (m.persona === "outgoing" ||
      (file.owner === "club" &&
        (file.grant === "members" || file.grant === t.role)))
  );
}
export function inputs(t: Task) {
  return [t.art[t.approved], t.copy, t.approval];
}
export function current(t: Task, successor: Member) {
  const run = t.runs[0];
  return (
    !!run &&
    run.revision === t.revision &&
    run.role === t.role &&
    run.version === t.approved &&
    inputs(t).every(
      (f, i) =>
        f &&
        readable(t, f, successor) &&
        f.id === run.files[i].id &&
        f.hash === run.files[i].hash,
    )
  );
}
export function validate(
  t: Task,
  m: Member,
  version: unknown,
  revision: unknown,
) {
  requireThat(m.persona === "incoming" && m.enabled);
  requireThat(
    revision === t.revision,
    409,
    "stale",
    "The task changed. Review the latest approval and try again.",
  );
  requireThat(
    version === t.approved,
    409,
    "wrong_version",
    "The signed approval names " +
      t.approved +
      ". Select " +
      t.approved +
      " to create the pack.",
  );
  const files = inputs(t);
  requireThat(
    files.every((f) => f && readable(t, f, m)),
    403,
    "restricted",
    "The incoming lead needs a shared printer brief.",
  );
  return files as FileRef[];
}
export function view(t: Task, m: Member, next: Member) {
  const { original, copy } = t;
  const brief = copy ?? original;
  return {
    id: t.id,
    editVersion: t.editVersion ?? 0,
    name: t.name,
    role: t.role,
    note: t.note,
    revision: t.revision,
    approved: t.approved,
    approval: t.approval,
    art: t.art,
    log: t.log,
    runs: t.runs.map((r) => ({
      id: r.id,
      task: r.task,
      time: r.time,
      actor: r.actor,
      role: r.role,
      revision: r.revision,
      version: r.version,
      files: r.files.map((f) => ({ name: f.name, hash: f.hash })),
    })),
    brief: readable(t, brief, m) ? brief : null,
    original: m.persona === "outgoing" ? original : undefined,
    shared: !!copy,
    access: {
      art: Object.values(t.art).every((f) => readable(t, f, next)),
      brief: readable(t, brief, next),
      approval: readable(t, t.approval, next),
    },
    rehearsed: current(t, next),
  };
}
export type Snapshot = SocietyView & {
  persona: Persona;
  tasks: ReturnType<typeof view>[];
};
