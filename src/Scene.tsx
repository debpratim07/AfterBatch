import { useId, useState, useEffect } from "react";
import {
  Check,
  LockKeyhole,
  Search,
  FileQuestion,
  History,
  Unplug,
  WifiOff,
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
} from "lucide-react";
import { Mark } from "./Transfer.js";
const marks = {
  vault: Search,
  activity: History,
  private: LockKeyhole,
  denied: LockKeyhole,
  lost: FileQuestion,
  expired: Unplug,
  offline: WifiOff,
  fault: AlertTriangle,
  conflict: ArrowLeftRight,
  shared: Check,
  rehearsed: BookOpen,
  complete: Check,
};
export function Scene({ kind }: { kind: keyof typeof marks }) {
  const id = useId(),
    Icon = marks[kind];
  const issue = ["offline", "expired", "fault", "lost"].includes(kind);
  const good = ["shared", "rehearsed", "complete"].includes(kind);
  return (
    <svg
      className={"scene " + kind}
      aria-hidden="true"
      viewBox="0 0 240 120"
      fill="none"
    >
      <defs>
        <linearGradient id={id} x2=".8" y2="1">
          <stop stopColor="#bdacff" />
          <stop offset="1" stopColor="#5633ac" />
        </linearGradient>
      </defs>
      <g stroke="#9980fc" opacity=".4" strokeWidth=".9">
        <path
          d="M5 67 107 14q13-7 26 0l102 53-105 46q-10 5-20 0Z"
          strokeDasharray="2 5"
        />
        <path
          d="M21 80 152 15M64 99 196 32m-5 56L68 27M140 105 28 52"
          opacity=".44"
        />
      </g>
      <path
        className="trace"
        pathLength="1"
        stroke={good ? "#65e2b5" : "#a589ff"}
        strokeWidth="1.6"
        d={
          issue
            ? "M13 72Q28 36 63 55M177 73Q211 103 229 51"
            : "M13 72C42 13 73 93 118 59S195 104 227 40"
        }
      />
      <g stroke="#c0acff" fill="#241f43">
        {[
          [13, 72],
          [227, issue ? 51 : 40],
          [64, 55],
          [188, 80],
        ].map(([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r="3" />
        ))}
      </g>
      {kind === "offline" && (
        <g
          className="signal"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M176 26q12 4 13 17M178 17q19 5 21 26M179 8q28 6 30 34" />
        </g>
      )}
      <g transform="translate(117 68)">
        <g className="leaves">
          {[18, 4, -10].map((y, i) => (
            <g key={y} transform={"translate(0 " + y + ")"}>
              <path
                d="m-43-5 38-20q5-3 10 0L43-5q5 3 0 6L5 21q-5 3-10 0L-43 1q-5-3 0-6Z"
                fill={i === 2 ? "url(#" + id + ")" : "#31265e"}
                stroke="#b29bff"
                strokeWidth="1.4"
              />
              {i === 2 && (
                <path
                  d="m-13-6 19 10m-11-15 19 10"
                  stroke="#eee9ff"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}
            </g>
          ))}
        </g>
        <g className="seal">
          <circle
            cx="32"
            cy="-22"
            r="17"
            fill="#151529"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <Icon x="22" y="-32" width="20" height="20" />
        </g>
      </g>
    </svg>
  );
}
export function Opening() {
  const [show, set] = useState(
    () =>
      !sessionStorage.getItem("ab:arrival") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    sessionStorage.setItem("ab:arrival", "1");
    const t = setTimeout(() => set(false), 740);
    return () => clearTimeout(t);
  }, []);
  return show ? (
    <div className="arrival" aria-hidden="true">
      <span />
      <span />
      <svg className="threadIntro" viewBox="0 0 600 96">
        <path
          pathLength="1"
          d="M0 80C146 80 143 12 300 48S469 14 600 14"
          stroke="#be9dff"
          fill="none"
        />
      </svg>
      <Mark />
    </div>
  ) : null;
}
