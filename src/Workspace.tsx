import { Scene } from "./Scene.js";
import { ApiError, errorOf } from "./client.js";
import { Recovery } from "./Recovery.js";
import { Collection, Activity, Recent } from "./Views.js";
import { Portrait, Transfer } from "./Transfer.js";
import {
  ReceiptText,
  ClipboardList,
  Lightbulb,
  Truck,
  ScrollText,
  PackageCheck,
  Share2,
  FileImage,
} from "lucide-react";
import React, {
  useEffect,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  BookOpen,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  FileText,
  GraduationCap,
  ExternalLink,
  FolderOpen,
  History,
  Layers,
  LockKeyhole,
  CheckCircle2,
  Plus,
  Pencil,
  Search,
  Printer,
  CalendarDays,
  Send,
  Clock,
  NotebookPen,
  RefreshCw,
} from "lucide-react";
import type { Snapshot } from "../server/domain.js";
import { Modal } from "./Modal.js";
import { download } from "./client.js";
type Duty = Snapshot["duties"][number];
type Entry = Snapshot["records"][number];
type Print = Snapshot["tasks"][number];
type Props = {
  route: string;
  data: Snapshot;
  incoming: (path?: string) => void;
  fresh: () => void;
  restart: () => void;
  parentAlert: ReactNode;
  reload: () => Promise<void>;
  save: (op: string, b: object) => Promise<Snapshot>;
};
function TypeIcon({ category }: { category: string }) {
  const icons = {
    "Budget note": [ReceiptText, "mint"],
    Procedure: [ClipboardList, "ice"],
    Lesson: [Lightbulb, "gold"],
    "Event plan": [CalendarDays, "purple"],
    "Vendor instructions": [Truck, "rose"],
    "Delivery note": [Send, "rose"],
    Artwork: [FileImage, "ice"],
    Approval: [ScrollText, "mint"],
  } as const;
  const [Icon, tint] = icons[category as keyof typeof icons] ?? [
    FileText,
    "purple",
  ];
  return (
    <span className={"typeIcon " + tint}>
      <Icon />
    </span>
  );
}
function go(path: string) {
  location.hash = path;
}
const nav = [
  ["Handover", Layers],
  ["Vault", FolderOpen],
  ["Activity", History],
] as const;
export function Navigation({
  route,
  out,
  incoming,
}: {
  route: string;
  out: boolean;
  incoming: () => void;
}) {
  return (
    <div className="navBand">
      <nav className="wrap" aria-label="Society">
        {nav.map(([name, Icon], i) => (
          <a
            key={name}
            href={"#" + ["", "vault", "activity"][i]}
            aria-current={
              (
                i === 1
                  ? route === "vault"
                  : i === 2
                    ? route === "activity"
                    : !["activity", "vault"].includes(route)
              )
                ? "page"
                : undefined
            }
          >
            <Icon />
            {name}
          </a>
        ))}
        {out && (
          <button className="link desktopOnly" onClick={incoming}>
            <ExternalLink /> Open incoming tab
          </button>
        )}
      </nav>
    </div>
  );
}
type Row = {
  id: string;
  title: string;
  role: string;
  kind: string;
  status: string;
  reason: string;
  cta: string;
  blocked: boolean;
  due?: string;
  duty?: Duty;
  print?: Print;
};
function current(row: Row) {
  return row.status === "Accepted" || row.status === "Rehearsed";
}
function rows(s: Snapshot) {
  const out = s.persona === "outgoing";
  const jobs: Row[] = s.duties.map((d) => {
    const restricted = d.required.filter(
      (id) => !id || s.records.find((x) => x.id === id)?.private,
    );
    const issue =
      restricted.length === 1
        ? "Private · " +
          (s.records.find((x) => x.id === restricted[0])?.title ||
            "Required record")
        : restricted.length + " private records";
    return {
      id: d.id,
      kind: d.kind,
      title: d.name,
      role: d.role,
      due: d.due,
      duty: d,
      blocked: d.blocked,
      status: d.status,
      reason: d.blocked
        ? issue
        : d.status === "Review needed"
          ? "Inputs changed. Review again."
          : d.status === "Accepted"
            ? "Dev accepted responsibility"
            : d.status === "Rehearsed"
              ? "Venue draft validated"
              : d.kind === "venue"
                ? "Ready for a venue request"
                : "Ready for a handover note",
      cta: d.blocked
        ? out
          ? "Share"
          : "See blocker"
        : d.status === "Accepted" || d.status === "Rehearsed"
          ? "Evidence"
          : out
            ? "Review"
            : d.kind === "venue"
              ? "Prepare"
              : "Accept",
    };
  });
  for (const t of s.tasks) {
    const blocked = !t.access.brief;
    jobs.push({
      id: t.id,
      title: t.name,
      kind: "print",
      role: t.role,
      print: t,
      blocked,
      status: blocked
        ? "Blocked"
        : t.rehearsed
          ? "Rehearsed"
          : t.runs.length
            ? "Review needed"
            : "Ready",
      reason: blocked
        ? "Printer brief is private"
        : t.rehearsed
          ? "Print pack verified · " + t.approved
          : t.runs.length
            ? "Approval or files changed"
            : "Approved " + t.approved + " · ready to print",
      cta: "Open",
    });
  }
  const score = (r: Row) => (r.blocked ? 0 : current(r) ? 2 : 1);
  return jobs.sort((a, b) => score(a) - score(b));
}
function symbol(r: Row) {
  const Icon =
    r.kind === "print"
      ? Printer
      : r.kind === "venue"
        ? CalendarDays
        : r.title === "Sponsor follow-up"
          ? Send
          : NotebookPen;
  return (
    <span className={"stamp " + r.kind}>
      <Icon />
    </span>
  );
}
function formValues(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
type Overlay =
  | { kind: "preview" | "newTask" | "newRecord" }
  | { kind: "record" | "editRecord" | "publish"; r: Entry; d?: Duty }
  | { kind: "editTask"; d: Duty };
export function Workspace({
  data,
  route,
  save,
  reload,
  incoming,
  parentAlert,
  fresh,
  restart,
}: Props) {
  const out = data.persona === "outgoing";
  const jobs = rows(data);
  const blocked = jobs.filter((j) => j.blocked).length,
    done = jobs.filter(current).length;
  const review = jobs.filter(
    (j) => !j.blocked && j.status === "Review needed",
  ).length;
  const ready = jobs.length - blocked - done - review;
  function available(j: Row) {
    if (j.print)
      return [
        j.print.access.art ? "Artwork " + j.print.approved : null,
        j.print.access.approval ? "Approval" : null,
        j.print.access.brief ? "Printer brief" : null,
      ].filter(Boolean);
    return j.duty!.required.flatMap((id) => {
      const r = data.records.find((x) => x.id === id);
      return r && !r.private ? [r.title] : [];
    });
  }
  const slots = jobs.reduce((n, j) => n + (j.duty?.required.length ?? 3), 0);
  const retained = jobs.reduce((n, j) => n + available(j).length, 0);
  const preview = () => open({ kind: "preview" });
  const vault = route === "vault",
    activity = route === "activity",
    detail = route.startsWith("task/");
  const [pinned, pin] = useState("");
  const focus =
    jobs.find((j) => j.id === (detail ? route.slice(5) : pinned)) ?? jobs[0];
  const [overlay, open] = useState<Overlay>(),
    [error, fail] = useState<ApiError | string>(""),
    [success, notify] = useState(""),
    [busy, wait] = useState(false),
    [query, search] = useState(""),
    [filter, choose] = useState("All");
  const close = () => {
    open(undefined);
    fail("");
  };
  useEffect(() => {
    close();
    notify("");
  }, [route, data.tasks[0].id]);
  function jump(row: Row) {
    close();
    pin(row.id);
    go((row.print ? "print/" : "task/") + row.id);
    if (!row.print)
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>(".inspector")
            ?.focus({ preventScroll: true }),
        ),
      );
  }
  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    fail("");
    notify("");
    try {
      await fn();
      close();
    } catch (e) {
      fail(errorOf(e));
    } finally {
      wait(false);
    }
  }
  function submit(op: string, values: object, successText: string) {
    void perform(async () => {
      if (!detail && !vault)
        pin(overlay?.kind === "publish" && overlay.d ? overlay.d.id : focus.id);
      const result = await save(op, values);
      if (op === "createDuty") go("task/" + result.duties[0].id);
      else {
        notify(successText);
      }
    });
  }
  const feedback = error ? (
    <Recovery
      error={error}
      retry={() => {
        fail("");
        void reload();
      }}
      home={() => {
        close();
        go("");
        void reload();
      }}
      fresh={() => {
        close();
        restart();
      }}
    />
  ) : success ? (
    <div className="success" role="status">
      <Scene
        kind={
          success.includes("shared")
            ? "shared"
            : success.includes("accepted")
              ? "complete"
              : "rehearsed"
        }
      />
      {success}
    </div>
  ) : null;
  function linked(r: Entry) {
    return data.duties.filter((d) => d.required.includes(r.id));
  }
  function details(r: Entry, d?: Duty) {
    open({ kind: "record", r, d });
  }
  function labels(row: Row) {
    return (
      <span
        className={
          "why " + (row.blocked ? "problem" : current(row) ? "good" : "")
        }
      >
        {row.blocked ? (
          <LockKeyhole />
        ) : current(row) ? (
          <CheckCircle2 />
        ) : (
          <Clock />
        )}
        {row.reason}
      </span>
    );
  }
  function links(d: Duty) {
    return (
      <div className="dependencies">
        {d.required.map((id, i) => {
          const r = data.records.find((x) => x.id === id);
          return r ? (
            <button key={id} onClick={() => details(r, d)}>
              <TypeIcon category={r.category} />
              <span>
                {r.title}
                <small>
                  {r.private ? "Only Mira" : r.category} · rev {r.revision}
                </small>
              </span>
              {r.private ? <LockKeyhole className="lock" /> : <ChevronRight />}
            </button>
          ) : (
            <p className="warning" key={i}>
              <LockKeyhole />
              Private record · Ask Mira to share
            </p>
          );
        })}
      </div>
    );
  }
  function action(j: Row) {
    if (j.print)
      return (
        <button className="primary full" onClick={() => jump(j)}>
          Open print task <ArrowRight />
        </button>
      );
    const d = j.duty!;
    const missing = data.records.find(
      (r) => d.required.includes(r.id) && r.private,
    );
    if (missing && out)
      return (
        <button
          className="primary full"
          onClick={() => open({ kind: "publish", r: missing, d })}
        >
          Share club copy <ArrowRight />
        </button>
      );
    if (j.blocked)
      return (
        <p className="sub">
          Mira must share the missing record. Return to this tab to refresh.
        </p>
      );
    if (current(j))
      return (
        <div className="proof">
          <Scene kind={j.status === "Accepted" ? "complete" : "rehearsed"} />
          <strong>
            <CheckCircle2 /> {j.status} by Dev
          </strong>
          <pre>{d.runs[0].text}</pre>
          <button
            className="link"
            onClick={() =>
              download(
                new Blob([d.runs[0].text || ""], { type: "text/plain" }),
                d.kind === "venue" ? "venue-request.txt" : "handover-note.txt",
              )
            }
          >
            Save {d.kind === "venue" ? "draft" : "note"} <ArrowRight />
          </button>
        </div>
      );
    if (out)
      return (
        <button
          className="primary full"
          onClick={() => incoming("task/" + j.id)}
        >
          Open incoming tab <ExternalLink />
        </button>
      );
    return (
      <form
        key={d.id + d.revision}
        onSubmit={(e) => {
          const f = formValues(e);
          submit(
            "complete",
            {
              task: d.id,
              revision: d.revision,
              selected: f.getAll("selected"),
              accept: f.has("accept"),
              note: f.get("note"),
              route: f.get("route"),
              days: Number(f.get("days")),
            },
            d.kind === "venue"
              ? "Request checked. Nothing was sent."
              : "Responsibility accepted.",
          );
        }}
      >
        {d.kind === "venue" ? (
          <>
            <label>
              Approval route
              <select name="route" required defaultValue="">
                <option value="" disabled>
                  Choose the approver
                </option>
                {data.routes.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Lead time
              <select name="days" required defaultValue="">
                <option value="" disabled>
                  Choose the lead time
                </option>
                {data.days.map((n) => (
                  <option key={n} value={n}>
                    {n} days
                  </option>
                ))}
              </select>
            </label>
            <button className="primary full" disabled={busy}>
              Prepare venue request
            </button>
            <small>Draft only. No booking will be sent.</small>
          </>
        ) : (
          <>
            <fieldset>
              <legend>Records used in your note</legend>
              {d.required.map((id) => (
                <label key={id} className="tick">
                  <input type="checkbox" required name="selected" value={id!} />
                  {data.records.find((r) => r.id === id)?.title}
                </label>
              ))}
            </fieldset>
            <label>
              Handover note
              <textarea
                name="note"
                required
                maxLength={700}
                placeholder="What will you do next?"
                rows={3}
              />
            </label>
            <label className="tick">
              <input type="checkbox" required name="accept" />I accept
              responsibility for this task
            </label>
            <button className="primary full" disabled={busy}>
              Accept handover
            </button>
          </>
        )}
      </form>
    );
  }
  function inspector(j: Row) {
    const d = j.duty;
    return (
      <section
        className="inspector"
        tabIndex={-1}
        aria-label={j.title}
        key={j.id}
      >
        <div className="line">
          <span className="muted">
            {j.kind === "print"
              ? "Poster reprint"
              : j.kind === "venue"
                ? "Venue request"
                : "Handover note"}
          </span>
          <span
            className={
              "state " + (j.blocked ? "problem" : current(j) ? "good" : "")
            }
          >
            {j.blocked ? "Blocked" : j.status}
          </span>
          {out && d && (
            <button
              className="icon"
              aria-label="Edit task"
              onClick={() => open({ kind: "editTask", d })}
            >
              <Pencil />
            </button>
          )}
        </div>
        <h2>{j.title}</h2>
        <p className="sub">
          Dev · {j.role}
          {j.due ? " · Due " + j.due : ""}
        </p>
        {j.blocked && (
          <div className="blocker">
            <Scene kind="private" />
            <div>
              <b>Mira needs to share access</b>
              <small>{j.reason}</small>
            </div>
          </div>
        )}
        {j.status === "Review needed" && (
          <div className="blocker">
            <RefreshCw />
            Inputs changed. Review again.
          </div>
        )}
        {out && j.blocked && action(j)}
        <p className="lesson">
          <BookOpen />
          <strong>Handover instructions</strong>
          <span>{d?.note ?? j.print?.note}</span>
        </p>
        <h3>Required resources</h3>
        {d ? links(d) : <p>Poster artwork, signed proof and printer brief.</p>}
        {(!out || !j.blocked) && action(j)}
        {!overlay && detail && feedback}
        {d && d.runs.length > 0 && (
          <details>
            <summary>Evidence history ({d.runs.length})</summary>
            {d.runs.map((r, i) => (
              <div key={r.time}>
                <b>
                  {r.outcome} · {i === 0 && current(j) ? "Current" : "Past"}
                </b>
                <small>
                  {r.actor} · {r.role} · {new Date(r.time).toLocaleString()}
                </small>
                <p>Task rev {r.revision}</p>
                {r.inputs.map((ref, k) => (
                  <small key={k}>
                    {data.records.find((x) => x.id === ref.id)?.title ||
                      "Private record"}{" "}
                    · rev {ref.revision}
                  </small>
                ))}
                {r.text && <pre>{r.text}</pre>}
              </div>
            ))}
          </details>
        )}
      </section>
    );
  }

  const matches = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const records = data.records.filter(
    (r) =>
      (filter === "All" || filter === r.category) &&
      matches(r.title + " " + r.body),
  );
  const allFiles = data.tasks.flatMap((t) =>
    [t.art.v2, t.art.v3, t.approval, t.brief, t.original]
      .filter((f, i, a) => f && a.findIndex((x) => x?.id === f.id) === i)
      .map((f) => ({ f: f!, t })),
  );
  const privateTotal =
    data.records.filter((r) => r.private).length +
    allFiles.filter((x) => x.f.owner !== "club").length;
  const files = allFiles.filter(
    ({ f, t }) =>
      (filter === "All" || filter === "Files") &&
      matches(f.name + " " + t.name),
  );
  const timeline = [
    ...data.changes,
    ...data.duties.flatMap((d) =>
      d.runs.map((r) => ({
        time: r.time,
        event:
          r.outcome +
          " · rev " +
          r.revision +
          (d.revision === r.revision ? "" : " · Past"),
        actor: r.actor,
        task: r.task,
      })),
    ),
    ...data.tasks.flatMap((t) => [
      ...t.runs.map((r) => ({
        time: r.time,
        event:
          "Print pack rehearsed · " +
          r.version +
          (t.revision === r.revision ? "" : " · Past"),
        actor: r.actor,
        task: r.task,
      })),
      ...t.log.map((l) => ({
        time: l.split(" · ")[0],
        event: l.split(" · ").slice(2).join(" · "),
        actor: "Mira",
        task: t.id,
      })),
    ]),
  ].sort((a, b) => b.time.localeCompare(a.time));
  function taskForm(d?: Duty) {
    const mandatory = d?.kind === "venue" ? d.required[0] : null;
    return (
      <form
        onSubmit={(e) => {
          const f = formValues(e);
          submit(
            d ? "updateDuty" : "createDuty",
            {
              task: d?.id,
              revision: d?.revision,
              ...Object.fromEntries(f),
              required: f.getAll("required"),
            },
            "Task updated.",
          );
        }}
      >
        <label>
          Task title
          <input required name="name" defaultValue={d?.name} maxLength={60} />
        </label>
        <label>
          Owner role · assigned to Dev
          <input required name="role" defaultValue={d?.role} maxLength={40} />
        </label>
        <label>
          Instructions and lesson
          <textarea
            required
            name="note"
            defaultValue={d?.note}
            maxLength={400}
          />
        </label>
        <fieldset>
          <legend>Required vault records</legend>
          {mandatory && (
            <>
              <input type="hidden" name="required" value={mandatory} />
              <p>
                {data.records.find((r) => r.id === mandatory)?.title} · required
              </p>
            </>
          )}
          {data.records
            .filter((r) => r.id !== mandatory)
            .map((r) => (
              <label className="tick" key={r.id}>
                <input
                  type="checkbox"
                  name="required"
                  defaultChecked={d?.required.includes(r.id)}
                  value={r.id}
                />
                {r.title}
                {r.private ? " · Private" : ""}
              </label>
            ))}
        </fieldset>
        <button disabled={busy} className="primary full">
          {d ? "Save task" : "Create task"}
        </button>
      </form>
    );
  }
  function resourceForm(r?: Entry) {
    return (
      <form
        onSubmit={(e) => {
          const f = formValues(e);
          submit(
            "resource",
            {
              record: r?.id,
              recordRevision: r?.revision,
              ...Object.fromEntries(f),
              private: r?.private || f.get("visibility") === "private",
            },
            "Vault record saved.",
          );
        }}
      >
        <label>
          Record title
          <input name="title" defaultValue={r?.title} maxLength={80} required />
        </label>
        {!r && (
          <label>
            Category
            <select name="category">
              {data.categories
                .filter((c) => c !== "Procedure")
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
          </label>
        )}
        <label>
          Contents
          <textarea
            required
            name="body"
            rows={4}
            defaultValue={r?.body}
            maxLength={1500}
          />
        </label>
        {r?.category === "Procedure" && (
          <>
            <label>
              Approval route
              <select name="route" defaultValue={r.route}>
                {data.routes.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Lead time
              <select name="days" defaultValue={r.days}>
                {data.days.map((v) => (
                  <option key={v} value={v}>
                    {v} days
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {r?.private ? (
          <small>Private original. Share a club copy from the record.</small>
        ) : (
          <label>
            Visibility
            <select name="visibility" defaultValue={r ? "club" : "private"}>
              <option value="private">Private · Mira only</option>
              <option value="club">Club · Mira and Dev</option>
            </select>
          </label>
        )}
        <p className="sub">
          Use fictional information only. Keep credentials, personal details and
          payment data out.
        </p>
        <button disabled={busy} className="primary full">
          Save record
        </button>
      </form>
    );
  }
  function recordPanel(r: Entry, d?: Duty) {
    const live = data.records.find((x) => x.id === r.id);
    if (!live || live.revision !== r.revision)
      return <p>Access or content changed. Reopen this record.</p>;
    return (
      <>
        <p className="muted">
          {r.category} · {r.private ? "Private to Mira" : "Club"} · rev{" "}
          {r.revision}
        </p>
        <pre>{r.body}</pre>
        {r.route && (
          <p>
            <strong>
              {r.route} · {r.days} days in advance
            </strong>
          </p>
        )}
        <h3>Used by</h3>
        {linked(r).map((t) => (
          <button
            key={t.id}
            className="link"
            onClick={() => jump(jobs.find((j) => j.id === t.id)!)}
          >
            {t.name}
            <ArrowRight />
          </button>
        ))}
        {!linked(r).length && <p>No linked tasks.</p>}
        {out && (
          <>
            <button
              className="preview full"
              onClick={() => open({ kind: "editRecord", r })}
            >
              <Pencil />
              Edit record
            </button>
            {r.private && (
              <button
                className="primary full"
                onClick={() => open({ kind: "publish", r, d })}
              >
                Share club copy
              </button>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <main
      id="main"
      tabIndex={-1}
      className={"wrap workspace " + (detail ? "drill" : "")}
    >
      {parentAlert}
      {(vault || activity) && !overlay && feedback}
      {vault ? (
        <>
          <div className="line title">
            <div>
              <h1>Vault</h1>
              <p className="sub">
                Records and files available to {out ? "Mira" : "Dev"}.
              </p>
            </div>
            {out && (
              <button
                className="primary"
                onClick={() => open({ kind: "newRecord" })}
              >
                <Plus />
                New record
              </button>
            )}
          </div>
          <div className="strip">
            <span>
              <FolderOpen />
              {allFiles.length + data.records.length - privateTotal} shared
            </span>
            <span>
              <LockKeyhole />
              {privateTotal} private
            </span>
            <span>
              <FileText />
              {allFiles.length} linked files
            </span>
          </div>
          <div className="filters">
            <label>
              <Search />
              <input
                aria-label="Search vault"
                type="search"
                placeholder="Search vault"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter vault"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              {["All", ...data.categories, "Files"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
          {(query || filter !== "All") && (
            <div className="applied">
              <span role="status">
                {records.length + files.length} results · {filter}
              </span>
              <button
                className="link"
                onClick={() => {
                  search("");
                  choose("All");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
          <div className="splitView">
            {" "}
            <section className="library vault" aria-label="Resources">
              {records.map((r) => (
                <button key={r.id} onClick={() => details(r)}>
                  <TypeIcon category={r.category} />
                  <span>
                    {r.title}
                    <small>
                      {r.category} · {linked(r).length} linked
                    </small>
                  </span>
                  <span className="snippet">{r.body}</span>
                  <span className="ownership">
                    {r.private ? "Mira only" : "Club"}
                  </span>
                  {r.private ? (
                    <LockKeyhole aria-label="Private" className="lock" />
                  ) : (
                    <ChevronRight />
                  )}
                </button>
              ))}
              {files.map(({ t, f }) => (
                <button
                  key={t.id + f.id}
                  onClick={() => jump(jobs.find((j) => j.id === t.id)!)}
                >
                  <TypeIcon
                    category={
                      f.name.endsWith(".png")
                        ? "Artwork"
                        : f.name.startsWith("approval")
                          ? "Approval"
                          : "Vendor instructions"
                    }
                  />
                  <span>
                    {f.name}
                    <small>
                      {t.name} · {f.owner === "club" ? "Club" : "Private"} ·
                      View in print task
                    </small>
                  </span>
                  <ArrowRight />
                </button>
              ))}
              {!records.length && !files.length && (
                <div className="quiet">
                  <Scene kind="vault" />
                  <h3>
                    {query || filter !== "All"
                      ? "No records found"
                      : "Your vault is empty"}
                  </h3>
                  <p>
                    {query || filter !== "All"
                      ? "Try another name or category."
                      : "Add a record to connect it to a responsibility."}
                  </p>
                </div>
              )}
            </section>
            {files.length > 0 ? (
              <Collection
                tasks={data.tasks.filter((t) =>
                  files.some((x) => x.t.id === t.id),
                )}
                open={(id) => jump(jobs.find((j) => j.id === id)!)}
              />
            ) : records.length > 0 ? (
              <section className="sidePanel">
                <div className="micro">Record preview</div>
                <h2>{records[0].title}</h2>
                <pre>{records[0].body}</pre>
                <button
                  className="preview full"
                  onClick={() => details(records[0])}
                >
                  Open record <ArrowRight />
                </button>
              </section>
            ) : null}
          </div>
        </>
      ) : activity ? (
        <Activity
          timeline={timeline}
          jobs={jobs}
          go={(id) => jump(jobs.find((j) => j.id === id)!)}
        />
      ) : (
        <>
          <div className="overview">
            <div className="line title">
              <div>
                <h1>Handover</h1>
                <p className="sub">
                  If your seniors graduated today, what would still work?
                </p>
              </div>
              <button className="primary" onClick={preview}>
                <GraduationCap />
                Preview graduation
              </button>
            </div>
            <section className="handoff" aria-label="Transfer progress">
              <button
                className="showTransfer"
                onClick={preview}
                aria-label={`View Dev’s access after Mira graduates. ${retained} of ${slots} required resources retained.`}
              >
                <Transfer
                  missing={slots - retained}
                  done={done}
                  total={jobs.length}
                />
              </button>
              <div className="metrics">
                <div className="line">
                  <strong>
                    {jobs.length}{" "}
                    {jobs.length === 1 ? "responsibility" : "responsibilities"}
                  </strong>
                  <span className="legend" aria-live="polite">
                    <span className="problem">{blocked} blocked</span> ·{" "}
                    <span>{ready} ready</span>
                    {review > 0 && (
                      <>
                        {" "}
                        ·{" "}
                        <span className="recheck">
                          {review} need{review === 1 ? "s" : ""} review
                        </span>
                      </>
                    )}{" "}
                    · <span className="good">{done} complete</span>
                  </span>
                </div>
                <div className="bar" aria-hidden="true">
                  {[blocked, ready, review, done].map((count, i) => (
                    <span
                      key={i}
                      className={count ? "" : "absent"}
                      style={{ flexGrow: count }}
                    />
                  ))}
                </div>
              </div>
            </section>
          </div>

          {!data.duties.length && (
            <button className="link" onClick={fresh}>
              Open a fresh demo with all three responsibilities <ArrowRight />
            </button>
          )}
          {!detail && !overlay && feedback}
          <div className="desk">
            <div className="primaryColumn">
              {" "}
              <section className="list">
                <div className="line">
                  <h2>Responsibilities</h2>
                  {out && (
                    <button
                      className="link"
                      onClick={() => open({ kind: "newTask" })}
                    >
                      <Plus />
                      New task
                    </button>
                  )}
                </div>
                {jobs.map((j) => {
                  const r =
                    out &&
                    j.duty &&
                    data.records.find(
                      (x) => x.private && j.duty!.required.includes(x.id),
                    );
                  return (
                    <div
                      key={j.id}
                      className={"row " + (j.id === focus.id ? "active" : "")}
                    >
                      <button
                        className="inspectTask"
                        data-job={j.id}
                        aria-current={
                          detail && focus.id === j.id ? "true" : undefined
                        }
                        onClick={() => jump(j)}
                      >
                        {symbol(j)}
                        <span className="summary">
                          <strong>{j.title}</strong>
                          <small>
                            {j.role}
                            {j.due ? " · " + j.due : ""}
                          </small>
                          {labels(j)}
                        </span>
                        {!r && (
                          <span className="cta">
                            {j.cta}
                            <ChevronRight />
                          </span>
                        )}
                      </button>
                      {r && (
                        <button
                          className="cta direct"
                          aria-label={"Share for " + j.title}
                          onClick={() =>
                            open({ kind: "publish", r, d: j.duty })
                          }
                        >
                          Share
                          <ChevronRight />
                        </button>
                      )}
                    </div>
                  );
                })}
              </section>
              <Recent timeline={timeline} />
            </div>
            <div className="detail">
              {detail && (
                <div className="breadcrumbs breadcrumbMobile">
                  <a href="#">Handover</a> / <b>{focus.title}</b>
                </div>
              )}
              <button className="back link" onClick={() => go("")}>
                <ArrowLeft />
                Back to handover
              </button>
              {inspector(focus)}
            </div>
          </div>
        </>
      )}
      {overlay && (
        <Modal
          parent={vault ? "Vault" : "Handover"}
          close={close}
          title={
            overlay.kind === "record"
              ? overlay.r.title
              : (
                  {
                    newTask: "New responsibility",
                    editTask: "Edit responsibility",
                    newRecord: "New vault record",
                    editRecord: "Edit vault record",
                    publish: "Share a club copy?",
                    preview: "Preview graduation",
                  } as const
                )[overlay.kind]
          }
        >
          {overlay.kind === "preview" && (
            <>
              <div className="simulation">
                <Transfer
                  missing={slots - retained}
                  done={done}
                  total={jobs.length}
                />
              </div>
              <div className="compareAccess">
                <div>
                  <small>Before · with Mira</small>
                  <strong>{slots} available</strong>
                  <div className="meter">
                    <i />
                  </div>
                </div>
                <ArrowRight />
                <div>
                  <small>After · Dev alone</small>
                  <strong>{retained} retained</strong>
                  <div className="meter">
                    <i
                      style={{
                        width: (slots ? (retained / slots) * 100 : 0) + "%",
                      }}
                    />
                  </div>
                </div>
              </div>
              <h3>What would Dev keep?</h3>
              <p className="report">
                <strong>
                  {retained} of {slots}
                </strong>{" "}
                resources stay accessible.{" "}
                <strong>
                  {blocked} of {jobs.length}
                </strong>{" "}
                tasks would be blocked.
              </p>
              <small>Read-only preview. Select a task to review access.</small>

              {jobs.map((j) => (
                <button
                  className="previewRow"
                  key={j.id}
                  onClick={() => jump(j)}
                >
                  <span>
                    {j.title}
                    {labels(j)}
                    <small className="kept">
                      Retained · {available(j).join(" · ") || "None"}
                    </small>
                    <small>
                      {current(j)
                        ? j.status
                        : j.blocked
                          ? j.print
                            ? "Mira must share access to the brief"
                            : "Mira must share access via a club copy"
                          : "Dev can complete this task"}
                    </small>
                  </span>
                  <ArrowRight />
                </button>
              ))}
              {out && (
                <button
                  className="preview full"
                  onClick={() => {
                    close();
                    incoming();
                  }}
                >
                  Open incoming tab <ExternalLink />
                </button>
              )}
            </>
          )}
          {overlay.kind === "record" && recordPanel(overlay.r, overlay.d)}
          {overlay.kind === "publish" && (
            <>
              <p>
                Share <strong>{overlay.r.title}</strong> with Dev and retain
                Mira’s private original. The club copy will replace this
                dependency in {linked(overlay.r).length} linked tasks.
              </p>
              <button
                disabled={busy}
                className="primary full"
                onClick={() =>
                  submit(
                    "publish",
                    {
                      record: overlay.r.id,
                      recordRevision: overlay.r.revision,
                      task: overlay.d?.id,
                      revision: overlay.d?.revision,
                    },
                    "Club copy shared. Dev can now open it.",
                  )
                }
              >
                Confirm share
              </button>
            </>
          )}
          {overlay.kind === "newTask" && taskForm()}
          {overlay.kind === "editTask" && taskForm(overlay.d)}
          {overlay.kind === "newRecord" && resourceForm()}
          {overlay.kind === "editRecord" && resourceForm(overlay.r)}
          {error && feedback}
        </Modal>
      )}
    </main>
  );
}
