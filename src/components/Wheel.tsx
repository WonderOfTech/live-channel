import { forwardRef, memo } from "react";
import { wheelLabel, type WheelEntry } from "../lib/wheel";

const R = 196;
const TEXT_R = 188;
const HUB = 30;

const FILLS = [
  { bg: "var(--color-primary)", fg: "var(--color-on-primary)" },
  { bg: "var(--color-surface)", fg: "var(--color-text)" },
];
/** Keeps the first and last slice apart when the count is odd. */
const ODD_FILL = { bg: "var(--color-border)", fg: "var(--color-text)" };

function point(deg: number): string {
  const a = (deg * Math.PI) / 180;
  return `${(R * Math.sin(a)).toFixed(3)} ${(-R * Math.cos(a)).toFixed(3)}`;
}

/** Slice 0 starts at the top and slices go clockwise. The parent rotates the svg through the ref. */
const Wheel = forwardRef<SVGSVGElement, { entries: WheelEntry[] }>(function Wheel({ entries }, ref) {
  const n = entries.length;
  const step = 360 / Math.max(n, 1);
  const font = Math.min(15, Math.max(3.5, ((2 * Math.PI * TEXT_R) / Math.max(n, 1)) * 0.75));
  // Slices narrow towards the hub: stop the text where it would start covering its neighbours.
  const innerR = Math.max(HUB + 8, (font * 0.7 * n) / (2 * Math.PI));
  const maxEm = (TEXT_R - innerR) / font;
  return (
    <svg ref={ref} className="wheel-svg" viewBox="-200 -200 400 400" aria-hidden="true">
      {n < 2 && <circle r={R} fill={n ? FILLS[0].bg : "var(--color-surface)"} />}
      {entries.map((e, i) => {
        const fill = n % 2 === 1 && n > 1 && i === n - 1 ? ODD_FILL : FILLS[i % 2];
        return (
          <g key={e.id}>
            {n > 1 && <path d={`M0 0L${point(i * step)}A${R} ${R} 0 0 1 ${point((i + 1) * step)}Z`} fill={fill.bg} />}
            <text
              transform={`rotate(${(i + 0.5) * step - 90})`} x={TEXT_R} textAnchor="end" dominantBaseline="central"
              fontSize={font} fill={fill.fg}
            >
              {wheelLabel(e.name, maxEm)}
            </text>
          </g>
        );
      })}
      <circle r={R} fill="none" stroke="var(--color-primary)" strokeWidth={4} />
      <circle r={HUB} fill="var(--color-surface)" stroke="var(--color-primary)" strokeWidth={4} />
    </svg>
  );
});

export default memo(Wheel);
