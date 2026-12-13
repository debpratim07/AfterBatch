import { randomUUID } from "node:crypto";
import { requireThat, type State, type Member } from "./domain.js";

export const categories = [
  "Event plan",
  "Vendor instructions",
  "Budget note",
  "Lesson",
  "Delivery note",
  "Procedure",
  "Reference",
] as const;
export const routes = [
  "Student activities desk",
  "Faculty coordinator",
  "Campus estates office",
];
export const days = [3, 7, 14];
export type RecordType = (typeof categories)[number];
type Entry = {
  id: string;
  title: string;
  body: string;
  category: RecordType;
  revision: number;
  private: boolean;
  source?: string;
  sourceRevision?: number;
  route?: string;
  days?: number;
};
type Evidence = {
  actor: string;
  time: string;
  task: string;
  role: string;
  revision: number;
  outcome: "Accepted" | "Rehearsed";
  text: string;
  inputs: { id: string; revision: number }[];
};
type Duty = {
  id: string;
  name: string;
  kind: "general" | "venue";
  role: string;
  note: string;
  due?: string;
  revision: number;
  required: string[];
  runs: Evidence[];
};
type Change = { time: string; actor: string; event: string; task?: string };
export type Society = { records: Entry[]; duties: Duty[]; changes: Change[] };
const stamp = () => new Date().toISOString();
function entry(
  title: string,
  body: string,
  category: RecordType,
  privateOnly = false,
): Entry {
  return {
    id: randomUUID(),
    title,
    body,
    category,
    private: privateOnly,
    revision: 1,
  };
}
export function seed(): Society {
  const contact = entry(
    "Orbit delivery instructions",
    "Address the proof to the Orbit partnership desk. Include a photograph of the lower sponsor strip and request written confirmation before archiving. Use the fictional society mailbox only.",
    "Delivery note",
    true,
  );
  const plan = entry(
    "Sponsor commitments",
    "Orbit supported the print festival. Send a proof of placement and a thank-you note. Retain the final acknowledgement in the club archive.",
    "Event plan",
  );
  const lesson = entry(
    "After the festival",
    "Last year’s sponsor needed one clear close-up of the logo. A photo of the whole room was not enough.",
    "Lesson",
  );
  const procedure = entry(
    "Room booking procedure",
    "Request Studio 3 for a 24-seat screen printing workshop on 22 January 2027, 14:00–16:00. Include two wash stations and a drying rack.",
    "Procedure",
  );
  procedure.route = routes[1];
  procedure.days = 7;
  const budget = entry(
    "Workshop budget",
    "Planning estimate only. Reuse society screens and allow 1,200 fictional credits for paper and inks. No payments are processed.",
    "Budget note",
  );
  return {
    records: [contact, plan, lesson, procedure, budget],
    changes: [],
    duties: [
      {
        id: randomUUID(),
        kind: "general",
        name: "Sponsor follow-up",
        role: "Partnerships lead",
        note: "Send Orbit a close-up of the sponsor strip before requesting sign-off.",
        due: "15 Dec",
        required: [contact.id, plan.id, lesson.id],
        revision: 1,
        runs: [],
      },
      {
        id: randomUUID(),
        kind: "venue",
        name: "Workshop venue booking",
        role: "Workshop lead",
        note: "Confirm access to a sink before reserving the studio. Last year the inks dried on the screens.",
        due: "18 Dec",
        required: [procedure.id, budget.id],
        revision: 1,
        runs: [],
      },
    ],
  };
}
export function society(s: State) {
  return (s.society ??= { records: [], duties: [], changes: [] });
}
const get = (g: Society, id: unknown) => {
  const r = g.records.find((x) => x.id === id);
  requireThat(r, 404, "missing", "Record unavailable.");
  return r;
};
const shared = (g: Society, t: Duty) =>
  t.required.every((id) => !get(g, id).private);
function safeRecord(r: Entry) {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    category: r.category,
    revision: r.revision,
    private: r.private,
    route: r.route,
    days: r.days,
  };
}
export function project(g: Society, m: Member) {
  const owner = m.persona === "outgoing";
  const visible = (id: string) => owner || !get(g, id).private;
  return {
    categories,
    routes,
    days,
    records: g.records.filter((r) => visible(r.id)).map(safeRecord),
    changes: g.changes.map((c) => ({
      event: c.event,
      actor: c.actor,
      time: c.time,
      task: c.task,
    })),
    duties: g.duties.map((t) => {
      const open = shared(g, t);
      const last = t.runs[0];
      const valid =
        open &&
        last?.revision === t.revision &&
        last.role === t.role &&
        last.inputs.length === t.required.length &&
        last.inputs.every(
          (i, j) =>
            i.id === t.required[j] && get(g, i.id).revision === i.revision,
        );
      return {
        id: t.id,
        name: t.name,
        kind: t.kind,
        role: t.role,
        note: t.note,
        revision: t.revision,
        due: t.due,
        blocked: !open,
        status: valid
          ? last.outcome
          : last
            ? "Review needed"
            : open
              ? "Ready"
              : "Blocked",
        required: t.required.map((id) => (visible(id) ? id : null)),
        runs: t.runs.map((r) => {
          const allowed =
            owner ||
            r.inputs.every(
              (i) => visible(i.id) && get(g, i.id).revision === i.revision,
            );
          return {
            actor: r.actor,
            time: r.time,
            revision: r.revision,
            outcome: r.outcome,
            role: r.role,
            task: r.task,
            text: allowed ? r.text : undefined,
            inputs: r.inputs.map((i) => ({
              revision: i.revision,
              id: visible(i.id) ? i.id : undefined,
            })),
          };
        }),
      };
    }),
  };
}
export type SocietyView = ReturnType<typeof project>;
const check = (actual: number, expected: unknown) =>
  requireThat(
    actual === expected,
    409,
    "stale",
    "This item changed. Refresh to review the latest version.",
  );
function text(value: unknown, length: number) {
  requireThat(
    typeof value === "string" &&
      value.trim() &&
      value.length <= length &&
      !/[\u0000-\u0008\u000b-\u001f]/.test(value),
    400,
    "invalid",
    "Check all required fields and their lengths.",
  );
  return value.trim();
}
export function update(g: Society, m: Member, b: Record<string, unknown>) {
  const duty = g.duties.find((d) => d.id === b.task);
  function log(event: string, task?: string) {
    g.changes.unshift({ event, actor: m.actor, time: stamp(), task });
  }
  if (b.op === "complete") {
    requireThat(m.persona === "incoming");
    requireThat(duty, 404, "missing", "Task unavailable.");
    check(duty.revision, b.revision);
    requireThat(
      shared(g, duty),
      403,
      "private",
      "Mira needs to share a required record.",
    );
    const inputs = duty.required.map((id) => ({
      id,
      revision: get(g, id).revision,
    }));

    let result: string;
    if (duty.kind === "venue") {
      const p = get(g, duty.required[0]);
      requireThat(
        b.route === p.route && b.days === p.days,
        409,
        "procedure",
        "Check the approval route and lead time in the current booking procedure.",
      );
      result =
        "To " +
        p.route +
        "\nSubject — Workshop venue request\n\nPlease reserve the space under the following terms. " +
        p.body +
        "\n\nSubmitted as a draft with " +
        p.days +
        " days of lead time. Please confirm availability and equipment.\nDev · " +
        duty.role;
    } else {
      const chosen = b.selected;
      requireThat(
        b.accept === true &&
          Array.isArray(chosen) &&
          chosen.length === inputs.length &&
          inputs.every((i) => chosen.includes(i.id)),
        400,
        "accept",
        "Select every required record and accept responsibility.",
      );
      result = text(b.note, 700);
    }
    if (duty.runs[0]?.revision === duty.revision) {
      requireThat(
        duty.runs[0].text === result,
        409,
        "done",
        "Already completed. Refresh to see the accepted result.",
      );
      return;
    }
    duty.runs.unshift({
      actor: m.actor,
      task: duty.id,
      time: stamp(),
      revision: duty.revision,
      role: duty.role,
      inputs,
      text: result,
      outcome: duty.kind === "venue" ? "Rehearsed" : "Accepted",
    });
    return;
  }
  requireThat(m.persona === "outgoing");
  if (b.op === "resource") {
    const original = b.record !== undefined ? get(g, b.record) : null;
    if (original) check(original.revision, b.recordRevision);
    const category = original?.category ?? (b.category as RecordType);
    requireThat(
      categories.includes(category) && typeof b.private === "boolean",
      400,
    );
    const title = text(b.title, 80),
      body = text(b.body, 1500);
    const r = original ?? entry(title, body, category, b.private);
    if (category === "Procedure") {
      requireThat(
        routes.includes(String(b.route)) && days.includes(Number(b.days)),
        400,
        "procedure",
        "Choose a valid approval route and lead time.",
      );
      r.route = String(b.route);
      r.days = Number(b.days);
    }
    if (original) {
      requireThat(
        !original.private || b.private,
        400,
        "copy",
        "Share a club copy to preserve the private original.",
      );
      Object.assign(r, {
        title,
        body,
        private: b.private,
        revision: r.revision + 1,
      });
      for (const d of g.duties) if (d.required.includes(r.id)) d.revision++;
    } else {
      requireThat(
        g.records.length < 80,
        409,
        "limit",
        "Demo record limit reached.",
      );
      g.records.unshift(r);
    }
    log(original ? "Edited a vault record" : "Added a vault record");
    return;
  }
  if (b.op === "createDuty" || b.op === "updateDuty") {
    if (b.op === "updateDuty") {
      requireThat(duty, 404, "missing", "Task unavailable.");
      check(duty.revision, b.revision);
    }
    const ids = b.required;
    requireThat(
      Array.isArray(ids) &&
        ids.length &&
        ids.length <= 15 &&
        new Set(ids).size === ids.length,
      400,
      "links",
      "Choose at least one required record.",
    );
    for (const id of ids) get(g, id);
    const name = text(b.name, 60),
      role = text(b.role, 40),
      note = text(b.note, 400);
    const target = b.op === "updateDuty" ? duty : undefined;
    requireThat(
      !g.duties.some(
        (d) => d !== target && d.name.toLowerCase() === name.toLowerCase(),
      ),
      409,
      "name",
      "Choose a different task name.",
    );
    if (target) {
      if (target.kind === "venue")
        requireThat(
          get(g, ids[0]).category === "Procedure",
          400,
          "procedure",
          "Keep the booking procedure first.",
        );
      Object.assign(target, {
        name,
        role,
        note,
        required: ids,
        revision: target.revision + 1,
      });
      log("Updated responsibility", target.id);
    } else {
      requireThat(
        g.duties.length < 30,
        409,
        "limit",
        "Demo task limit reached.",
      );
      const id = randomUUID();
      g.duties.unshift({
        id,
        name,
        role,
        note,
        kind: "general",
        required: ids,
        revision: 1,
        runs: [],
      });
      log("Created responsibility", id);
    }
    return;
  }
  requireThat(b.op === "publish", 400, "operation", "Unknown action.");
  const r = get(g, b.record);
  check(r.revision, b.recordRevision);
  requireThat(r.private, 409, "shared", "Already a club record.");
  const existing = g.records.find(
    (x) => x.source === r.id && x.sourceRevision === r.revision && !x.private,
  );
  if (b.task) {
    requireThat(duty, 404, "missing", "Task unavailable.");
    if (
      existing &&
      duty.required.includes(existing.id) &&
      !duty.required.includes(r.id)
    )
      return;
    check(duty.revision, b.revision);
    requireThat(duty.required.includes(r.id));
  }
  if (existing && !g.duties.some((d) => d.required.includes(r.id))) return;
  requireThat(
    existing || g.records.length < 80,
    409,
    "limit",
    "Demo record limit reached.",
  );
  const copy = existing ?? {
    ...r,
    id: randomUUID(),
    private: false,
    source: r.id,
    sourceRevision: r.revision,
    revision: 1,
  };
  if (!existing) g.records.unshift(copy);
  for (const d of g.duties)
    if (d.required.includes(r.id)) {
      d.required = [
        ...new Set(d.required.map((id) => (id === r.id ? copy.id : id))),
      ];
      d.revision++;
    }
  log("Shared a club copy", duty?.id);
}
