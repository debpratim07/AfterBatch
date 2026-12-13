import { ApiError, errorOf } from "./client.js";
import { Recovery } from "./Recovery.js";
import { Opening } from "./Scene.js";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  Download,
  LockKeyhole,
  Check,
  CheckCircle2,
  Files,
  FileText,
  ChevronDown,
  RefreshCw,
  Copy,
  StickyNote,
  History,
  Ellipsis,
  Eye,
  ShieldCheck,
  Package,
  GraduationCap,
  FolderOpen,
  ExternalLink,
} from "lucide-react";
import type { Snapshot, Version, FileRef } from "../server/domain.js";
import {
  type Job,
  request,
  remember,
  session,
  download,
  fileData,
} from "./client.js";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import { Workspace, Navigation } from "./Workspace.js";
import { Modal } from "./Modal.js";
import "./workspace.css";
import "./premium.css";
import { Mark, Portrait } from "./Transfer.js";

const versions: Version[] = ["v2", "v3"];
function Logo() {
  return (
    <div className="logo">
      <Mark />
      AfterBatch
    </div>
  );
}
function Poster({
  job,
  v,
  onOpen,
}: {
  job: Job;
  v: Version;
  onOpen: (f: FileRef) => void;
}) {
  const [url, set] = useState(""),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  const f = job.art[v];
  useEffect(() => {
    let keep = true,
      url = "";
    set("");
    fail(false);
    fileData(job.id, f, job.revision)
      .then((b) => {
        if (keep) {
          url = URL.createObjectURL(b);
          set(url);
        }
      })
      .catch(() => {
        if (keep) fail(true);
      });
    return () => {
      keep = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [f.id, attempt, job.id, job.revision]);
  return (
    <button
      className="poster"
      aria-label={failed ? "Retry " + v : "View poster " + v}
      onClick={() => {
        if (failed) {
          fail(false);
          retry(attempt + 1);
        } else onOpen(f);
      }}
    >
      {url ? (
        <img
          width="1200"
          height="1600"
          src={url}
          alt={
            "Monsoon Press Fest " +
            v +
            ", sponsor strip at the " +
            (v === "v2" ? "bottom" : "top")
          }
        />
      ) : failed ? (
        "Retry preview"
      ) : (
        "Loading…"
      )}
    </button>
  );
}
type Panel =
  | "preview"
  | "approve"
  | "share"
  | "edit"
  | "duplicate"
  | "history"
  | "file"
  | "personas"
  | "jobs"
  | "fresh";
function App() {
  const [route, routeTo] = useState(() => location.hash.slice(1));
  const print = route.startsWith("print/");
  function goPrint(id: string) {
    location.hash = "print/" + id;
  }
  useEffect(() => {
    const positions = new Map<string, number>();
    let previous = location.hash.slice(1);
    function navigate() {
      const next = location.hash.slice(1);
      positions.set(previous, window.scrollY);
      const source = previous;
      previous = next;
      routeTo(next);
      show(undefined);
      warn("");
      say("");
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const trigger =
            !next && source.includes("/")
              ? Array.from(
                  document.querySelectorAll<HTMLElement>("[data-job]"),
                ).find((el) => el.dataset.job === source.split("/")[1])
              : undefined;
          window.scrollTo(0, positions.get(next) ?? 0);
          const dest =
            trigger ??
            (next.startsWith("task/")
              ? document.querySelector<HTMLElement>(".inspector")
              : null) ??
            document.getElementById("main");
          dest?.focus({ preventScroll: true });
          if (trigger) trigger.scrollIntoView({ block: "nearest" });
        }),
      );
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const [data, set] = useState<Snapshot>(),
    [busy, working] = useState(false),
    [error, warn] = useState<ApiError | string>(""),
    [panel, show] = useState<Panel>(),
    [version, choose] = useState<Version>(),
    [doc, openDoc] = useState<{
      f: FileRef;
      url: string;
      text: string;
      blob: Blob;
    }>(),
    [message, say] = useState("");
  const lock = useRef(false),
    ticket = useRef(0);
  const t = data?.tasks.find((x) => x.id === route.slice(6)) ?? data?.tasks[0];
  const out = data?.persona === "outgoing";
  function close() {
    show(undefined);
    warn("");
    openDoc(undefined);
  }
  useEffect(
    () => () => {
      if (doc) URL.revokeObjectURL(doc.url);
    },
    [doc],
  );
  async function act(fn: () => Promise<void>) {
    if (lock.current) return;
    ticket.current++;
    lock.current = true;
    working(true);
    warn("");
    say("");
    try {
      await fn();
    } catch (e) {
      warn(errorOf(e));
    } finally {
      working(false);
      lock.current = false;
    }
  }
  async function refresh() {
    if (!session() || lock.current) return;
    const n = ++ticket.current;
    try {
      const res = await request("state");
      if (n === ticket.current) {
        set(res);
        warn("");
      }
    } catch (e) {
      if (n === ticket.current) warn(errorOf(e));
    }
  }
  async function start(keepRoute = false) {
    const res = await request("start");
    remember(res.token);
    set(res);
    if (!keepRoute) location.hash = "";
    choose(undefined);
    close();
  }
  useEffect(() => {
    void act(async () => {
      if (session()) set(await request("state"));
      else await start(true);
    });
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  useEffect(() => {
    choose(undefined);
    if (panel && panel !== "history") close();
  }, [t?.id, t?.revision, t?.editVersion]);
  function change(op: string, extra: object = {}, msg = "") {
    if (!t) return;
    void act(async () => {
      const res = await request(op, {
        task: t.id,
        revision: t.revision,
        editVersion: t.editVersion,
        ...extra,
      });
      set(res);
      if (op === "duplicate") goPrint(res.tasks[0].id);
      close();
      say(msg);
    });
  }
  function incoming() {
    openIncoming(location.hash);
  }
  function openIncoming(destination: string) {
    if (lock.current || !t) return;
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      warn("Allow pop-ups for this site and try again.");
      return;
    }
    tab.document.title = "Opening incoming demo…";
    void act(async () => {
      try {
        const res = await request("incoming");
        remember(res.token, tab);

        tab.opener = null;
        tab.location.replace(location.origin + "/" + destination);
        close();
      } catch (e) {
        tab.close();
        throw e;
      }
    });
  }

  const home = () => {
    close();
    location.hash = "";
    if (session()) void refresh();
    else void act(start);
  };
  const recover = (fault: ApiError | string) => (
    <Recovery
      error={fault}
      home={home}
      retry={() => {
        close();
        if (session()) void refresh();
        else void act(start);
      }}
      fresh={() => {
        close();
        void act(start);
      }}
    />
  );
  const alert = error && recover(error);
  if (!data || !t || (error instanceof ApiError && error.status === 401))
    return (
      <main className="loading">
        <Logo />
        {alert || <span role="status">Opening your society…</span>}
      </main>
    );
  const valid =
    !route ||
    ["vault", "activity"].includes(route) ||
    (print && data.tasks.some((job) => job.id === route.slice(6))) ||
    (route.startsWith("task/") &&
      data.duties.some((d) => d.id === route.slice(5)));
  const job = t;
  const stale = !t.rehearsed && t.runs.length > 0;
  const status = t.rehearsed
    ? "Rehearsed"
    : !t.shared && !stale
      ? "Access blocked"
      : "Rehearsal needed";
  const brief = t.brief;
  function inspect(f: FileRef) {
    void act(async () => {
      const blob = await fileData(job.id, f, job.revision);
      openDoc({
        f,
        blob,
        url: URL.createObjectURL(blob),
        text: f.name.endsWith(".txt") ? await blob.text() : "",
      });
      show("file");
    });
  }
  function pack() {
    void act(async () => {
      const blob = await request(
        "pack",
        { task: job.id, revision: job.revision, version },
        true,
      );
      download(blob, "print-pack-" + version + ".zip");
      set(await request("state"));
      say("Print pack downloaded. No order was placed.");
    });
  }
  const viewBrief = brief ? () => inspect(brief) : undefined;
  const openApproval = () => inspect(t.approval);
  const action = (
    <button
      className="primary full"
      onClick={() => (t.shared ? incoming() : show("share"))}
    >
      {t.shared
        ? "Open incoming tab"
        : t.role === "Design lead"
          ? "Share with design leads"
          : "Share printer brief"}
      {t.shared ? <ExternalLink /> : <ArrowRight />}
    </button>
  );
  const matrix = (
    <table className="matrix" aria-label="File access by lead">
      <thead>
        <tr>
          <th scope="col">Resource</th>
          <th scope="col">Outgoing</th>
          <th scope="col">Incoming</th>
        </tr>
      </thead>
      <tbody>
        {(
          [
            ["Posters", t.access.art, () => inspect(t.art[t.approved])],
            ["Approval", t.access.approval, openApproval],
            ["Printer brief", t.access.brief, viewBrief],
          ] as const
        ).map(([name, ok, fn]) => (
          <tr key={name}>
            <th scope="row">
              <button disabled={!fn} onClick={fn}>
                {name === "Posters" ? (
                  <Files />
                ) : name === "Approval" ? (
                  <ShieldCheck />
                ) : (
                  <FileText />
                )}
                {name}
                <ArrowUpRight className="open" />
              </button>
            </th>
            <td>
              <Check role="img" aria-label="Accessible" />
            </td>
            <td>
              {ok ? (
                <Check role="img" aria-label="Accessible" />
              ) : (
                <LockKeyhole
                  role="img"
                  className="lock"
                  aria-label="Restricted"
                />
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const warning = !t.shared ? (
    <p className="warning">
      <LockKeyhole />
      Only the outgoing lead can open this brief.
    </p>
  ) : stale ? (
    <p className="warning">
      <RefreshCw />
      {t.runs[0].version !== t.approved
        ? "Approval changed. Run again."
        : "Inputs changed. Run again."}
    </p>
  ) : null;
  const edit = panel === "edit";
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to workspace
      </a>
      <header>
        <div className="wrap top">
          <Logo />
          <div className="society">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <rect x="0" y="0" width="32" height="32" rx="9" fill="#202533" />
              <path
                d="M6 13c6 0 5-7 11-4s4 5 9 3M6 18c6 0 5-7 11-4s4 5 9 3M6 23c6 0 5-7 11-4s4 5 9 3"
                fill="none"
                stroke="#9edee6"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span>
              Ink &amp; Tide <small>Design Society</small>
            </span>
            {out && (
              <button className="mobileDev" onClick={incoming}>
                Open Dev’s tab <ExternalLink />
              </button>
            )}
          </div>
          <Navigation route={route} out={out} incoming={incoming} />
          <button
            className="person"
            aria-haspopup="dialog"
            onClick={() => show("personas")}
          >
            <Portrait dev={!out} />
            <span>
              {out ? "Mira" : "Dev"} <em>Demo</em>
              <small>{out ? "Outgoing" : "Incoming"} lead</small>
            </span>
            <ChevronDown />
          </button>
        </div>
      </header>
      {busy && (
        <div role="status" className="progress">
          Working…
        </div>
      )}

      {!valid ? (
        <main className="wrap missing" id="main" tabIndex={-1}>
          {recover(new ApiError(404, "missing", ""))}
        </main>
      ) : !print ? (
        <Workspace
          route={route}
          data={data}
          restart={() => void act(start)}
          save={async (op, body) => {
            if (lock.current)
              throw Error("Please wait for the current request.");
            ticket.current++;
            lock.current = true;
            working(true);
            try {
              const res: Snapshot = await request(op, body);
              set(res);
              return res;
            } finally {
              lock.current = false;
              working(false);
            }
          }}
          reload={refresh}
          parentAlert={panel ? null : alert}
          incoming={(path) => openIncoming(path ? "#" + path : location.hash)}
          fresh={() => show("fresh")}
        />
      ) : (
        <main className="wrap" id="main" tabIndex={-1}>
          <div className="crumb">
            <button onClick={() => (location.hash = "")}>← Handover</button>
            <span className="trail">/ {t.name}</span>
            <button className="jobs" onClick={() => show("jobs")}>
              <FolderOpen />
              Handover vault
              <ChevronDown />
            </button>
          </div>
          <div className="line heading">
            <h1>{t.name}</h1>
            <a
              href="#access"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("access")?.focus();
              }}
              className={"status " + (t.rehearsed ? "green" : "")}
            >
              {t.rehearsed ? (
                <CheckCircle2 />
              ) : t.shared ? (
                <RefreshCw />
              ) : (
                <LockKeyhole />
              )}
              {status}
              <ChevronDown className="jump" aria-hidden="true" />
            </a>
            <div className="actions">
              <button onClick={() => show("history")}>
                <History />
                History{t.runs.length ? " (" + t.runs.length + ")" : ""}
              </button>
              {out && (
                <button
                  aria-label="Edit or duplicate task"
                  onClick={() => show("edit")}
                >
                  <Ellipsis />
                </button>
              )}
            </div>
          </div>
          {out && error && !panel && alert}
          {out && message && <p role="status">{message}</p>}
          <div className="columns">
            <section>
              <div className="line">
                <h2>Poster artwork</h2>
                {out ? (
                  <button className="link" onClick={() => show("approve")}>
                    Change approval
                    <ChevronDown />
                  </button>
                ) : (
                  <span>Choose a version</span>
                )}
              </div>
              <div className="prints">
                {versions.map((v) => (
                  <article
                    key={v}
                    className={v === t.approved ? "signed" : undefined}
                  >
                    <Poster job={t} v={v} onOpen={inspect} />
                    <div className="line caption">
                      <b>Poster {v}</b>
                      <button
                        className="icon"
                        aria-label={"Download " + v}
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            const artwork = await fileData(
                              t.id,
                              t.art[v],
                              t.revision,
                            );
                            download(artwork, t.art[v].name);
                            say("Poster " + v + " download started.");
                          })
                        }
                      >
                        <Download />
                      </button>
                    </div>
                    {v === t.approved ? (
                      <span className="approved">
                        <CheckCircle2 />
                        Approved for print
                      </span>
                    ) : (
                      <span className="alternative">Alternate version</span>
                    )}
                    {!out && (
                      <button
                        className={
                          "full pick " + (version === v ? "selected" : "")
                        }
                        aria-pressed={version === v}
                        onClick={() => {
                          warn("");
                          say("");
                          choose(v);
                        }}
                      >
                        {version === v ? "Selected" : "Select"} {v}
                      </button>
                    )}
                  </article>
                ))}
              </div>
              <div className="note">
                <StickyNote />
                <div>
                  <b>From the last print run</b>
                  <p>{t.note}</p>
                  {t.approved === "v3" && (
                    <p>
                      <strong>
                        The new v3 proof supersedes the earlier placement.
                      </strong>
                    </p>
                  )}
                </div>
              </div>
            </section>
            <aside>
              <section className="side" id="access" tabIndex={-1}>
                <div className="line">
                  <h2>{out ? "Handover access" : "Your print pack"}</h2>
                  {out && <GraduationCap />}
                </div>
                <p className="sub">Incoming role · {t.role}</p>
                {out ? (
                  matrix
                ) : (
                  <div className="resources">
                    <button onClick={viewBrief} disabled={!brief}>
                      <FileText />
                      Printer brief {brief ? <ArrowUpRight /> : <LockKeyhole />}
                    </button>
                    <button onClick={openApproval}>
                      <ShieldCheck />
                      Approval · {t.approved}
                      <ArrowUpRight />
                    </button>
                  </div>
                )}
                {warning}
                {!out && !panel && alert}
                {!out && message && (
                  <p className="success" role="status">
                    <CheckCircle2 />
                    {message}
                  </p>
                )}
                {out ? (
                  <>
                    {action}
                    <button
                      className="full preview"
                      onClick={() => show("preview")}
                    >
                      <Eye />
                      Preview graduation
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="primary full"
                      onClick={pack}
                      disabled={!t.shared || !version || busy}
                    >
                      <Package />
                      {t.rehearsed ? "Download" : "Create"} print pack
                    </button>
                    <small>
                      {!t.shared
                        ? "Ask Mira to share in the outgoing tab. Return here to refresh."
                        : !version
                          ? "Select a poster to continue."
                          : "Downloads a ZIP. No order is placed."}
                    </small>
                  </>
                )}
              </section>
              <section className="record">
                <h2>Print approval</h2>
                <button onClick={openApproval}>
                  <span className="fileicon">
                    <ShieldCheck />
                  </span>
                  <span>
                    Signed proof · {t.approved}
                    <small>Print committee</small>
                  </span>
                  <ArrowUpRight />
                </button>
                {out && t.shared && (
                  <button onClick={() => inspect(t.original!)}>
                    <LockKeyhole />
                    Private original
                    <ArrowUpRight />
                  </button>
                )}
              </section>
            </aside>
          </div>
        </main>
      )}
      {panel && (
        <Modal
          close={close}
          title={
            {
              preview: "Graduation preview",
              share: "Share printer brief?",
              approve: "Change approval",
              edit: "Edit task",
              duplicate: "Duplicate task",
              jobs: "Handover vault",
              personas: "Demo personas",
              history: "Task history",
              file: doc?.f.name ?? "File",
              fresh: "Start a fresh demo?",
            }[panel]
          }
        >
          {alert}
          {panel === "file" && doc && (
            <>
              {doc.text ? (
                <pre>{doc.text}</pre>
              ) : (
                <img
                  width="1200"
                  height="1600"
                  src={doc.url}
                  alt="Poster proof"
                />
              )}
              <button
                className="primary full"
                onClick={() => download(doc.blob, doc.f.name)}
              >
                <Download />
                Download file
              </button>
            </>
          )}
          {panel === "preview" && (
            <>
              <p>
                After Mira graduates, the incoming {t.role.toLowerCase()} keeps
                access to club files. Private originals stay with Mira.
              </p>
              {matrix}
              {warning}
              {action}
              {!t.shared && (
                <button className="full preview" onClick={incoming}>
                  Open incoming tab <ExternalLink />
                </button>
              )}
            </>
          )}
          {panel === "share" && (
            <>
              <p>
                Give the incoming <b>{t.role}</b> a club-owned copy of the
                printer brief. Your original stays private.
              </p>
              <button
                className="primary full"
                disabled={busy}
                onClick={() =>
                  change("share", {
                    original: t.original!.id,
                    recipient: t.role,
                  })
                }
              >
                Confirm share
              </button>
            </>
          )}
          {panel === "approve" && (
            <>
              <p>
                Current signed proof · {t.approved}. Changing it requires a new
                rehearsal.
              </p>
              {versions.map((v) => (
                <button
                  className="full preview"
                  key={v}
                  disabled={v === t.approved || busy}
                  onClick={() => change("approve", { version: v })}
                >
                  Approve {v} · sponsor strip {v === "v2" ? "below" : "above"}
                </button>
              ))}
            </>
          )}
          {panel === "history" && (
            <>
              {!t.runs.length && <p>No rehearsals yet.</p>}
              {t.runs.map((run, i) => (
                <details key={run.id}>
                  <summary>
                    {run.version} · {run.actor} ·{" "}
                    {i === 0 && t.rehearsed ? "Current" : "Past"} ·{" "}
                    {new Date(run.time).toLocaleString()}
                  </summary>
                  <p>
                    {run.role} · revision {run.revision}
                  </p>
                  {run.files.map((f) => (
                    <pre key={f.name}>
                      {f.name} · SHA-256 {f.hash}
                    </pre>
                  ))}
                </details>
              ))}
              {t.log.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </>
          )}
          {panel === "fresh" && (
            <>
              <p>
                This tab will start with new fictional files and sessions. Other
                tabs keep their existing demo.{" "}
                {out &&
                  "You will lose access to manage the current demo from this tab."}
              </p>
              <button className="primary full" onClick={() => act(start)}>
                Start fresh demo
              </button>
            </>
          )}
          {panel === "personas" && (
            <>
              <button className="full preview" onClick={() => show("fresh")}>
                <RefreshCw />
                Fresh demo
              </button>
              <p>Mira · Outgoing lead {out ? "(this tab)" : ""}</p>
              <p>Dev · Incoming lead {!out ? "(this tab)" : ""}</p>
              {out ? (
                <button className="primary full" onClick={incoming}>
                  Open incoming tab <ExternalLink />
                </button>
              ) : (
                <p>Return to Mira’s original tab to manage this handover.</p>
              )}
            </>
          )}
          {panel === "jobs" && (
            <>
              {data?.tasks.map((task) => (
                <button
                  key={task.id}
                  className="full preview"
                  onClick={() => {
                    goPrint(task.id);
                    close();
                  }}
                >
                  {task.name}
                  {task.id === t.id && <Check />}
                </button>
              ))}
              {out && (
                <button
                  className="full primary"
                  onClick={() => show("duplicate")}
                >
                  <Copy />
                  Duplicate task
                </button>
              )}
            </>
          )}
          {(edit || panel === "duplicate") && (
            <form
              autoComplete="off"
              key={panel}
              onSubmit={(e) => {
                e.preventDefault();
                change(
                  edit ? "edit" : "duplicate",
                  Object.fromEntries(new FormData(e.currentTarget)),
                  "Task saved.",
                );
              }}
            >
              {!edit && (
                <label>
                  New fictional task name
                  <input name="name" required maxLength={60} />
                </label>
              )}
              <label>
                Incoming role
                <input
                  name="role"
                  defaultValue={t.role}
                  required
                  maxLength={40}
                />
              </label>
              <label>
                Handover note
                <textarea
                  name="note"
                  rows={4}
                  defaultValue={t.note}
                  required
                  maxLength={300}
                />
              </label>
              {edit ? (
                <label>
                  Replacement brief (optional, share again after saving)
                  <textarea
                    name="brief"
                    maxLength={600}
                    placeholder="For example, 60 copies on matte paper…"
                  />
                </label>
              ) : (
                <label>
                  Approved poster
                  <select name="version" defaultValue={t.approved}>
                    <option>v2</option>
                    <option>v3</option>
                  </select>
                </label>
              )}
              <button disabled={busy} className="primary full">
                {edit ? "Save changes" : "Create task"}
              </button>
              {edit && (
                <button
                  type="button"
                  className="preview full"
                  onClick={() => show("duplicate")}
                >
                  <Copy />
                  Duplicate task
                </button>
              )}
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
class WorkspaceBoundary extends React.Component<React.PropsWithChildren> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const reload = () => window.location.reload();
    return (
      <main className="loading">
        <Logo />
        <Recovery
          error={new ApiError(500, "unexpected", "")}
          retry={reload}
          home={reload}
          fresh={reload}
        />
      </main>
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <WorkspaceBoundary>
    <Opening />
    <App />
  </WorkspaceBoundary>,
);
