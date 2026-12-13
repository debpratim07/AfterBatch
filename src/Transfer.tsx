import { useId, useRef, useEffect } from "react";

export function Mark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" fill="none">
      <path d="M2 13 18 4q2-1 4 0l16 9-9 5-9-5-9 5Z" fill="#d8caff" />
      <path d="m2 13 18 10 18-10v9L20 32 2 22Z" fill="#a880ff" />
      <path d="M2 23v5l18 10V23L2 13v6l11 6v4z" fill="#8953f6" />
      <path d="m20 23 18-10v6l-11 6v4l11-6v5L20 38Z" fill="#6838dc" />
    </svg>
  );
}
export function Portrait({ dev = false }: { dev?: boolean }) {
  const id = useId();
  return (
    <svg
      className="portrait"
      viewBox="0 0 80 80"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <clipPath id={id}>
          <circle cx="40" cy="40" r="40" />
        </clipPath>
      </defs>
      <g clipPath={"url(#" + id + ")"}>
        <path fill={dev ? "#82cfcc" : "#c3a5ff"} d="M0 0H80V80H0Z" />
        <path fill={dev ? "#a6ede1" : "#dfcfff"} d="M0 60Q27 20 80 19V80H0Z" />
        <g transform={dev ? "translate(80) scale(-1 1)" : undefined}>
          {!dev && (
            <path
              fill="#291e3e"
              d="M3 77C21 61 11 43 16 27 20 7 43 3 55 14 68 26 56 53 72 70Z"
            />
          )}
          <path
            fill={dev ? "#124a50" : "#503399"}
            d="M5 84Q10 64 29 61L47 60Q66 62 73 84Z"
          />
          <path fill="#cc7956" d="M31 49V63Q44 74 48 62L47 49Z" />
          <path fill="#a94d3a" d="M31 52 47 56V62Q36 61 31 52Z" />
          <path
            fill={dev ? "#d68a60" : "#f3ae80"}
            d="M24 30C24 10 59 12 59 33L58 43C57 66 30 60 26 45 17 47 17 33 24 35Z"
          />
          <path
            fill="#251f35"
            d={
              dev
                ? "M21 38Q16 35 17 27C8 18 21 10 26 12 28 3 40 4 43 7 52 2 57 10 57 13 67 13 68 27 58 27L53 22Q48 29 41 23 38 31 29 28L27 39Z"
                : "M19 36C12 12 40 4 54 14Q65 19 60 34 50 30 47 20 40 32 29 33L27 43 24 36Z"
            }
          />
          <path
            d="M34 33Q38 31 41 33M51 33Q54 31 56 33"
            stroke="#4c2b2a"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M46 37 49 43 46 44"
            stroke="#a54e39"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M40 48Q46 53 51 48"
            stroke="#7c352e"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <g fill="#281327">
            <ellipse cx="38" cy="38" rx="1.6" ry="2.4" />
            <ellipse cx="54" cy="38" rx="1.6" ry="2.4" />
          </g>
          {dev ? (
            <g stroke="#28233a" strokeWidth="1.8">
              <circle cx="37" cy="39" r="7" />
              <circle cx="55" cy="39" r="6.5" />
              <path d="M44 38H49M30 38 24 36" />
            </g>
          ) : (
            <>
              <circle
                cx="24"
                cy="45"
                r="3"
                stroke="#ffdc88"
                strokeWidth="1.8"
              />
              <path d="M19 30Q23 13 39 13" stroke="#60487c" strokeWidth="2" />
            </>
          )}
          <path
            fill={dev ? "#278588" : "#9061ec"}
            d="M29 59Q36 68 47 62L51 82H34L23 64Z"
          />
          <path
            stroke={dev ? "#69c6c9" : "#cbb6ff"}
            d="M24 63 33 78M52 63 56 78"
            strokeWidth="2"
          />
        </g>
      </g>
    </svg>
  );
}
function LayerArt({ missing, done }: { missing: number; done: number }) {
  const id = useId();
  const ref = (s: string) => "url(#" + id + s + ")";
  return (
    <svg
      className="layersArt"
      viewBox="0 0 540 144"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + "a"} x2="1" y2="1">
          <stop stopColor="#eee7ff" />
          <stop offset=".45" stopColor="#b599ff" />
          <stop offset="1" stopColor="#7650de" />
        </linearGradient>
        <linearGradient id={id + "b"} x1="0" y1="0" x2="1" y2=".3">
          <stop stopColor="#4d28a0" />
          <stop offset=".55" stopColor="#9256ff" />
          <stop offset="1" stopColor="#b29bff" />
        </linearGradient>
        <linearGradient id={id + "c"}>
          <stop stopColor="#9155ff" stopOpacity="0" />
          <stop offset=".28" stopColor="#a685ff" />
          <stop offset=".64" stopColor="#a588ff" />
          <stop offset="1" stopColor="#74e7e1" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g stroke={ref("c")}>
        {[-1, 1].map((sign) => (
          <g
            key={sign}
            transform={sign === 1 ? "" : "translate(0 144) scale(1 -1)"}
          >
            <path
              opacity=".46"
              d="M0 72C104 72 108 17 220 51L320 51C419 29 430 72 540 72"
            />
            <path
              opacity=".24"
              d="M0 72C103 75 120 -8 251 44H282C414 -8 440 72 540 72"
            />
            <path
              opacity=".65"
              strokeDasharray="2 5"
              d="M0 72C116 72 143 45 223 63H322C408 45 419 72 540 72"
            />
          </g>
        ))}
        <path
          className="wire"
          strokeWidth="1.6"
          d={missing ? "M0 72H340M381 72H540" : "M0 72H540"}
        />
        <circle className="packet" cx="40" cy="72" r="4" fill="#bba6ff" />
        {missing > 0 && (
          <path
            d="M344 68l8 8m0-8-8 8"
            stroke="#ffc378"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
      </g>
      <g
        stroke="#c9afff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m136 68 5 4-5 4m7-8 5 4-5 4m245-8 5 4-5 4m7-8 5 4-5 4" />
      </g>
      {[
        [95, 53],
        [365, 100],
        [176, 102],
        [431, 52],
        [187, 31],
        [357, 32],
        [111, 85],
        [441, 85],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i % 2 ? 1.7 : 2.4}
          fill={i < 5 ? "#d5c3ff" : "#9f76ed"}
        />
      ))}
      <g transform="translate(270 74)">
        <path
          d="m-87 14 77-39q10-5 20 0l77 39q8 5 0 9l-77 40q-10 5-20 0l-77-40q-8-5 0-9Z"
          stroke="#ae8fff"
          strokeOpacity=".3"
          strokeDasharray="4 5"
        />
        {[24, 10, -4].map((y, i) => (
          <g key={i} className="sheet" transform={"translate(0 " + y + ")"}>
            <path
              d="M-67-4V1Q-67 5-62 7L-6 35Q0 38 6 35L62 7Q67 5 67 1V-4"
              fill={ref("b")}
              stroke="#a283ff"
            />
            <path
              d="M-63-8-6-36Q0-39 6-36L63-8Q72-4 63 0L6 28Q0 31-6 28L-63 0Q-72-4-63-8Z"
              fill={i === 2 ? ref("a") : i === 1 ? "#8157e7" : "#5836b4"}
              stroke={i === 2 ? "#ede6ff" : "#bb9fff"}
              strokeWidth="1.4"
            />
          </g>
        ))}
        <g className="flight">
          <path
            d="M-60-25-6-52Q0-55 6-52L46-32 60-18 7 9Q0 13-6 10L-60-17Q-69-21-60-25Z"
            fill={ref("a")}
            stroke="#f5f0ff"
            strokeWidth="1.4"
          />
          <path d="M46-32 38-21 60-18Z" fill="#fff" opacity=".9" />
          <path
            d="m-24-28 32 16m-41-11 22 11m-2-21 33 16"
            stroke="#5d36b8"
            strokeWidth="3"
            strokeLinecap="round"
            opacity=".8"
          />
        </g>
        <circle
          cx="51"
          cy="22"
          r="15"
          fill="#191728"
          stroke={missing ? "#ffc077" : "#4adeab"}
          strokeWidth="1.5"
        />
        {missing ? (
          <path
            d="M45 21h12v9H45zm2 0v-3a4 4 0 0 1 8 0v3"
            stroke="#ffc077"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="m45 22 4 4 8-9"
            stroke="#4adeab"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        )}
        {done > 0 && <circle cx="-65" cy="8" r="5" fill="#64ecbf" />}
      </g>
    </svg>
  );
}
export function Transfer({
  missing,
  done,
  total,
}: {
  missing: number;
  done: number;
  total: number;
}) {
  const prior = useRef({ missing, done });
  const node = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const elem = node.current;
    const sent = done > prior.current.done,
      lifted = missing < prior.current.missing;
    prior.current = { missing, done };
    if (elem && (sent || lifted)) {
      elem.classList.add(sent ? "delivered" : "released");
      const timer = setTimeout(
        () => elem.classList.remove("delivered", "released"),
        700,
      );
      return () => {
        clearTimeout(timer);
        elem.classList.remove("delivered", "released");
      };
    }
  }, [done, missing]);
  return (
    <span
      ref={node}
      className={
        "bridge " +
        (done === total ? "complete" : missing ? "restricted" : "linked")
      }
    >
      <span className="lead">
        <Portrait />
        <span>
          Mira<small>Outgoing lead</small>
        </span>
      </span>
      <span className="flow">
        <LayerArt missing={missing} done={done} />
      </span>
      {done === total && <span className="transferEnd">All handed over</span>}
      <span className="lead next">
        <Portrait dev />
        <span>
          Dev<small>Incoming lead</small>
        </span>
      </span>
    </span>
  );
}
