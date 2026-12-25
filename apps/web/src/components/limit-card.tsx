import { formatUsdc, fromUsdc, toUsdc, type Ending, type Range } from "@truce/sdk";
import type { CSSProperties } from "react";
import { ENDING_COPY } from "@/lib/endings";
import { Sealed } from "./sealed";
import { Skeleton } from "./skeleton";

export type Party = "client" | "freelancer";

const TONES: Record<Party, { text: string; fill: string }> = {
  client: { text: "text-client", fill: "var(--color-client)" },
  freelancer: { text: "text-freelancer", fill: "var(--color-freelancer)" },
};

export interface LimitHint {
  label: string;
  range: Range | null;
}

interface LimitCardProps {
  ending: Ending;
  party: Party;
  value: number;
  total: number;
  step: number;
  sealed?: boolean;
  locked?: boolean;
  hint?: LimitHint;
  faded?: boolean;
  onChange: (value: number) => void;
}

export function LimitCard({ ending, party, value, total, step, sealed = false, locked = sealed, faded = false, hint, onChange }: LimitCardProps) {
  const { icon: Icon, title, [party]: question } = ENDING_COPY[ending];
  const amount = formatUsdc(toUsdc(value.toFixed(2)));
  return (
    <label
      className={`flex flex-col rounded-3xl bg-bone/7 p-5 transition focus-within:bg-bone/12 hover:bg-bone/10 ${faded ? "opacity-35" : ""}`}
    >
      <span className="flex items-center gap-2.5">
        <Icon size={26} weight="duotone" className={TONES[party].text} />
        <span className="font-[640]">{title}</span>
      </span>
      <span className="display mt-4 block text-[2.6rem] tabular-nums">{sealed ? <Sealed value={null} label="Your sealed limit" /> : amount}</span>
      <span className="mt-1 mb-auto block text-sm text-bone/60">{question}</span>
      <input
        type="range"
        min={0}
        max={Math.ceil(total / step) * step}
        step={step}
        value={value}
        disabled={locked}
        aria-label={`${question}. ${title}`}
        onChange={(event) => onChange(Math.min(total, Number(event.target.value)))}
        className="limit-range mt-3"
        style={{ "--fill": `${(value / total) * 100}%`, "--tone": TONES[party].fill } as CSSProperties}
      />
      {hint && <RangeHint {...hint} total={total} />}
    </label>
  );
}

function RangeHint({ label, range, total }: LimitHint & { total: number }) {
  if (!range) return <Skeleton className="mt-2 h-14 rounded-xl" />;
  const [from, to] = [range.lowest, range.highest].map((value) => (fromUsdc(value) / total) * 100) as [number, number];
  return (
    <span className="mt-2 block">
      <span className="relative mx-[13px] block h-1.5 rounded-full bg-bone/8" aria-hidden="true">
        <span
          className="absolute inset-y-0 rounded-full bg-client transition-all duration-700 ease-settle"
          style={{ left: `${from}%`, width: `${to - from}%` }}
        />
      </span>
      <span className="mt-2.5 block text-sm leading-snug text-bone/60">
        {label}{" "}
        <span className="font-[620] whitespace-nowrap text-client tabular-nums">
          {formatUsdc(range.lowest)} and {formatUsdc(range.highest)}
        </span>
      </span>
    </span>
  );
}
