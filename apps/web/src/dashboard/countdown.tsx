import type { Deal } from "@truce/sdk";
import { formatSpan, stageLength } from "./deal-view";

const RADIUS = 20;
const LENGTH = 2 * Math.PI * RADIUS;

export function Countdown({ deal, now, size = 48 }: { deal: Deal; now: number; size?: number }) {
  const total = stageLength(deal);
  if (!total || !deal.stageDeadline) return null;
  const left = deal.stageDeadline - now;
  const share = Math.min(1, Math.max(0, left / total));
  const late = left <= 0;
  return (
    <span className="inline-flex items-center gap-2.5 font-[600] tabular-nums" role="timer">
      <svg viewBox="0 0 48 48" width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx="24" cy="24" r={RADIUS} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="6" />
        <circle
          cx="24"
          cy="24"
          r={RADIUS}
          fill="none"
          stroke={share < 0.25 ? "var(--color-client)" : "var(--color-bone)"}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - share)}
          className="transition-[stroke-dashoffset] duration-700 ease-settle"
        />
      </svg>
      {late ? <span className="text-client">Time’s up</span> : formatSpan(left)}
    </span>
  );
}
