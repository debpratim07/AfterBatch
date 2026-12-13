import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Folder,
  Pencil,
  Share2,
  History,
  LockKeyhole,
  ExternalLink,
  LockOpen,
} from "lucide-react";
import type { Snapshot } from "../server/domain.js";
import { fileData } from "./client.js";
import { Scene } from "./Scene.js";
import { Portrait } from "./Transfer.js";

type EventItem = { actor: string; time: string; event: string; task?: string };
type Job = { title: string; id: string; status: string; blocked: boolean };
type Props = { timeline: EventItem[]; jobs: Job[]; go: (id: string) => void };
const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const hour = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
const type = (event: string) =>
  /Accepted|[Rr]ehearsed/.test(event)
    ? "Evidence"
    : /Shared|Reassigned/.test(event)
      ? "Access"
      : "Changes";
export function Recent({ timeline }: { timeline: EventItem[] }) {
  if (!timeline.length) return null;
  return (
    <div className="recent">
      <div className="line">
        <h3>Recent activity</h3>
        <button className="link" onClick={() => (location.hash = "activity")}>
          View all <ArrowRight />
        </button>
      </div>
      {timeline.slice(0, 2).map((a, i) => (
        <div className="event" key={i}>
          <Portrait dev={a.actor === "Dev"} />
          <span>
            {a.actor} · {a.event}
          </span>
          <time dateTime={a.time} title={day(a.time)}>
            {hour(a.time)}
          </time>
        </div>
      ))}
    </div>
  );
}
export function Activity({ timeline, jobs, go }: Props) {
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState("");
  const shares = timeline.filter((a) => a.event.startsWith("Shared")).length;
  const filtered = timeline.filter(
    (e) => filter === "All" || type(e.event) === filter,
  );
  const keyOf = (a: EventItem) => a.time + a.event + a.task;
  const a = filtered.find((e) => keyOf(e) === selected) ?? filtered[0];
  const job = jobs.find((j) => j.id === a?.task);
  const n = jobs.filter(
    (j) => !j.blocked && ["Accepted", "Rehearsed"].includes(j.status),
  ).length;
  return (
    <>
      <div className="title">
        <h1>Activity</h1>
        <p className="sub">
          Follow access, changes and evidence across this handover.
        </p>
      </div>
      <div className="strip">
        <span>
          <History />
          {timeline.length} {timeline.length === 1 ? "event" : "events"}
        </span>
        <span>
          <Share2 />
          {shares} {shares === 1 ? "share" : "shares"}
        </span>
        <span>
          <CheckCircle2 />
          {n} of {jobs.length} complete
        </span>
      </div>
      <div className="splitView">
        <section className="library journal" aria-label="Society history">
          <div className="line journalHead">
            <h2>Timeline</h2>
            {timeline.length > 0 && (
              <select
                aria-label="Filter activity"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setSelected("");
                }}
              >
                {["All", "Access", "Evidence", "Changes"].map((t) => (
                  <option value={t} key={t}>
                    {t === "All" ? "All events" : t}
                  </option>
                ))}
              </select>
            )}
          </div>
          {!filtered.length ? (
            <div className="quiet">
              <Scene kind="activity" />
              <h3>
                {timeline.length ? "No matching events" : "No activity yet"}
              </h3>
              <p>
                {timeline.length
                  ? "Choose another event type."
                  : "Share a record or complete a task. Your society’s first action will appear here."}
              </p>
              <button
                className="preview"
                onClick={() =>
                  timeline.length ? setFilter("All") : (location.hash = "")
                }
              >
                {timeline.length ? "Show all events" : "Go to handover"}
                <ArrowRight />
              </button>
            </div>
          ) : (
            <div className="eventList">
              <svg
                className="thread"
                viewBox="0 0 10 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M5 0V100"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {filtered.map((e, i) => {
                const row = jobs.find((j) => j.id === e.task);
                const EventIcon =
                  type(e.event) === "Access"
                    ? Share2
                    : type(e.event) === "Evidence"
                      ? CheckCircle2
                      : Pencil;
                return (
                  <div key={keyOf(e)}>
                    {(!i || day(e.time) !== day(filtered[i - 1].time)) && (
                      <h3>{day(e.time)}</h3>
                    )}
                    <button
                      className="eventBtn"
                      aria-pressed={a === e}
                      onClick={() => {
                        setSelected(keyOf(e));
                        if (matchMedia("(max-width:920px)").matches)
                          requestAnimationFrame(() =>
                            document.getElementById("evidence")?.focus(),
                          );
                      }}
                    >
                      <Portrait dev={e.actor === "Dev"} />
                      <span>
                        <strong>{e.actor}</strong> · {e.event}
                        <small>
                          {hour(e.time)} {row && " · " + row.title}
                        </small>
                      </span>
                      <EventIcon />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        <section className="sidePanel" id="evidence" tabIndex={-1}>
          {a ? (
            <div key={keyOf(a)}>
              <div className="breadcrumbs">
                Activity / <b>Event details</b>
              </div>
              <div className="identity">
                <Portrait dev={a.actor === "Dev"} />
                <span>
                  {a.actor}
                  <small>
                    {a.actor === "Dev" ? "Incoming" : "Outgoing"} lead
                  </small>
                </span>
              </div>
              <h2>{a.event}</h2>
              <p className="sub">
                <time dateTime={a.time}>
                  {new Date(a.time).toLocaleString()}
                </time>
              </p>
              {job ? (
                <>
                  <div className="rule">
                    <strong>{job.title}</strong>
                    <small>
                      Current state · {job.blocked ? "Blocked" : job.status}
                    </small>
                  </div>
                  <button className="primary full" onClick={() => go(job.id)}>
                    View responsibility <ArrowRight />
                  </button>
                </>
              ) : (
                <button
                  className="preview full"
                  onClick={() => (location.hash = "vault")}
                >
                  Browse vault <Folder />
                </button>
              )}
            </div>
          ) : (
            <>
              <h2>Handover milestones</h2>
              <p className="sub">Current evidence for each responsibility</p>
              {jobs.map((j) => (
                <button
                  key={j.id}
                  className="milestone"
                  onClick={() => go(j.id)}
                >
                  {j.blocked ? (
                    <LockKeyhole className="pendingLock" />
                  ) : !["Accepted", "Rehearsed"].includes(j.status) ? (
                    <LockOpen />
                  ) : (
                    <CheckCircle2 className="achieved" />
                  )}
                  <span>
                    {j.title}
                    <small>{j.blocked ? "Waiting for access" : j.status}</small>
                  </span>
                  <ArrowUpRight />
                </button>
              ))}
            </>
          )}
        </section>
      </div>
    </>
  );
}

type Print = Snapshot["tasks"][number];
export function Thumb({
  job,
  version,
  open,
}: {
  job: Print;
  version: "v2" | "v3";
  open: (id: string) => void;
}) {
  const [url, set] = useState("");
  const file = job.art[version];
  const [attempt, retry] = useState(0);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true,
      src = "";
    set("");
    fail(false);
    fileData(job.id, file, job.revision)
      .then((blob) => {
        if (!active) return;
        if (blob.type !== "image/png") return fail(true);
        src = URL.createObjectURL(blob);
        set(src);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [job.id, job.revision, file.id, attempt]);
  return (
    <button onClick={() => (failed ? retry(attempt + 1) : open(job.id))}>
      {url && !failed ? (
        <img
          className="thumb"
          src={url}
          onError={() => fail(true)}
          alt={"Monsoon Press Fest " + version}
        />
      ) : (
        <span className="thumb" role="status">
          {failed ? "Retry " + version : "Loading " + version + "…"}
        </span>
      )}
      <span>
        {version}{" "}
        <small className={version === job.approved ? "good" : ""}>
          {version === job.approved ? "Approved" : "Alternate"}
        </small>
      </span>
    </button>
  );
}
export function Collection({
  tasks,
  open,
}: {
  tasks: Print[];
  open: (id: string) => void;
}) {
  const [choice, choose] = useState("");
  const job = tasks.find((t) => t.id === choice) ?? tasks[0];
  return (
    <section className="sidePanel collection">
      <div className="micro">Linked artwork</div>
      <h2>{job.name}</h2>
      {tasks.length > 1 && (
        <select
          aria-label="Artwork collection"
          value={job.id}
          onChange={(e) => choose(e.target.value)}
        >
          {tasks.map((t) => (
            <option value={t.id} key={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}
      <div className="miniPrints">
        {(["v2", "v3"] as const).map((v) => (
          <Thumb key={job.id + v} job={job} version={v} open={open} />
        ))}
      </div>
      <p className="sub">{job.note}</p>
      <button className="preview full" onClick={() => open(job.id)}>
        Review print files <ExternalLink />
      </button>
    </section>
  );
}
