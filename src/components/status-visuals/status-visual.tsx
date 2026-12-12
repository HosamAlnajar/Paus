import type { Status, Theme } from "@/lib/constants";

// Inline SVG status visuals. Colours come from CSS variables, so the low-stimulation
// palette (`.low-stim` on an ancestor) applies automatically. Each status also differs in
// shape, never in colour alone. The red face looks sad/concerned — never angry.

const fill: Record<Status, string> = {
  green: "var(--status-green)",
  yellow: "var(--status-yellow)",
  red: "var(--status-red)",
};
const soft: Record<Status, string> = {
  green: "var(--status-green-soft)",
  yellow: "var(--status-yellow-soft)",
  red: "var(--status-red-soft)",
};

const INK = "#3b3a4a";

function Face({ status }: { status: Status }) {
  return (
    <g>
      <circle cx="50" cy="50" r="44" fill={fill[status]} stroke={INK} strokeWidth="3" />
      {/* eyes */}
      <circle cx="36" cy="44" r="5" fill={INK} />
      <circle cx="64" cy="44" r="5" fill={INK} />
      {status === "green" && (
        <>
          <path d="M30 60 Q50 80 70 60" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <circle cx="26" cy="58" r="5" fill="#ffffff" opacity="0.35" />
          <circle cx="74" cy="58" r="5" fill="#ffffff" opacity="0.35" />
        </>
      )}
      {status === "yellow" && (
        <path d="M34 66 L66 66" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      )}
      {status === "red" && (
        <>
          {/* worried brows: inner ends raised (sad, not angry) */}
          <path d="M27 34 L41 29" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M73 34 L59 29" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M34 71 Q50 60 66 71" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

function Sun({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const x1 = cx + Math.cos(a) * (r + 5);
    const y1 = cy + Math.sin(a) * (r + 5);
    const x2 = cx + Math.cos(a) * (r + 13);
    const y2 = cy + Math.sin(a) * (r + 13);
    return (
      <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e8a317" strokeWidth="4" strokeLinecap="round" />
    );
  });
  return (
    <g>
      {rays}
      <circle cx={cx} cy={cy} r={r} fill="#ffc83d" stroke="#e8a317" strokeWidth="3" />
    </g>
  );
}

function Cloud({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M10 40 a14 14 0 0 1 4 -27 a18 18 0 0 1 33 -5 a14 14 0 0 1 19 13 a12 12 0 0 1 -2 19 Z"
        fill={color}
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </g>
  );
}

function Weather({ status }: { status: Status }) {
  return (
    <g>
      <circle cx="50" cy="50" r="46" fill={soft[status]} stroke={fill[status]} strokeWidth="4" />
      {status === "green" && <Sun cx={50} cy={50} r={20} />}
      {status === "yellow" && (
        <>
          <Sun cx={38} cy={38} r={15} />
          <Cloud x={22} y={38} color="#ffffff" />
        </>
      )}
      {status === "red" && (
        <>
          <Cloud x={17} y={20} color="#c9d3e3" />
          {[30, 46, 62].map((x, i) => (
            <path
              key={x}
              d={`M${x} ${68 + (i % 2) * 4} q-3 7 0 9 q3 -2 0 -9`}
              fill="#5b8fd6"
              stroke="#3f6fb3"
              strokeWidth="1.5"
            />
          ))}
        </>
      )}
    </g>
  );
}

function Traffic({ status }: { status: Status }) {
  const lights: Status[] = ["red", "yellow", "green"];
  return (
    <g>
      <rect x="28" y="4" width="44" height="92" rx="14" fill="#3b3a4a" />
      {lights.map((s, i) => {
        const on = s === status;
        return (
          <circle
            key={s}
            cx="50"
            cy={20 + i * 30}
            r="11"
            fill={on ? fill[s] : "#5c5b6b"}
            stroke={on ? "#ffffff" : "none"}
            strokeWidth={on ? 3 : 0}
            opacity={on ? 1 : 0.55}
          />
        );
      })}
    </g>
  );
}

export function StatusVisual({
  theme,
  status,
  size = 96,
  label,
  className,
}: {
  theme: Theme;
  status: Status;
  /** Pixel size; pass null to size it with CSS (className). */
  size?: number | null;
  /** Accessible label; when omitted the visual is decorative. */
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size ?? undefined}
      height={size ?? undefined}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-status={status}
      data-theme={theme}
    >
      {theme === "faces" && <Face status={status} />}
      {theme === "weather" && <Weather status={status} />}
      {theme === "traffic" && <Traffic status={status} />}
    </svg>
  );
}
