import { useState, useEffect, useRef } from "react";
import { ApiError } from "./client.js";
import { Scene } from "./Scene.js";
const problems = {
  401: [
    "expired",
    "Your session has ended",
    "Start a separate demo to continue. This will only switch this tab.",
  ],
  403: [
    "denied",
    "This resource is private",
    "Ask the outgoing lead to share a club copy. Return to your workspace to check access.",
  ],
  404: [
    "lost",
    "Lost in the handover",
    "This item is unavailable in the current demo. Check your task list.",
  ],
  409: [
    "conflict",
    "Something changed",
    "Review the latest version before submitting again.",
  ],
  500: [
    "fault",
    "Something interrupted the transfer",
    "Check the latest activity before repeating an action.",
  ],
  503: [
    "offline",
    "Connection interrupted",
    "Temporary interruption. Check your connection and retry.",
  ],
} as const;
export function Recovery({
  error,
  retry,
  home,
  fresh,
}: {
  error: ApiError | string;
  retry: () => void;
  home: () => void;
  fresh: () => void;
}) {
  const [ask, confirm] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    alert.current?.scrollIntoView({ block: "nearest" });
  }, [error, ask]);
  useEffect(() => {
    if (typeof error === "string" || ![0, 503].includes(error.status)) return;
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [error]);
  if (
    typeof error === "string" ||
    error.status === 400 ||
    error.status === 429 ||
    error.status === 413 ||
    [
      "wrong_version",
      "procedure",
      "name",
      "recipient",
      "accept",
      "limit",
    ].includes(error.code)
  )
    return (
      <div ref={alert} className="alert" role="alert">
        {typeof error === "string"
          ? error
          : error.message || "Check the fields and try again."}
      </div>
    );
  const status = error.status || 503;
  const [kind, title, copy] =
    problems[status as keyof typeof problems] ?? problems[500];
  return (
    <div ref={alert} role="alert" className={"recovery " + kind}>
      <Scene kind={kind} />
      <div>
        <strong>{title}</strong>
        <p>
          {status === 503 && !online
            ? "You’re offline. Reconnect, then retry to check the latest state."
            : copy}
        </p>
        {status === 401 ? (
          ask ? (
            <div className="confirmLine">
              <button onClick={() => confirm(false)}>Cancel</button>
              <button className="primary" onClick={fresh}>
                Start fresh demo
              </button>
            </div>
          ) : (
            <button className="preview" onClick={() => confirm(true)}>
              Fresh demo
            </button>
          )
        ) : status === 404 || status === 403 ? (
          <button className="preview" onClick={home}>
            Return to Handover
          </button>
        ) : (
          <button className="preview" onClick={retry}>
            {status === 409 ? "Refresh and review" : "Retry connection"}
          </button>
        )}
      </div>
    </div>
  );
}
