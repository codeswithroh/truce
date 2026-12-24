import { formatUsdc, toUsdc, type Ending } from "@truce/sdk";
import type { CSSProperties } from "react";
import { ENDING_COPY } from "@/lib/endings";
import { Sealed } from "./sealed";

export type Party = "client" | "freelancer";

const TONES: Record<Party, { text: string; fill: string }> = {
  client: { text: "text-client", fill: "var(--color-client)" },
  freelancer: { text: "text-freelancer", fill: "var(--color-freelancer)" },
};

interface LimitCardProps {
  ending: Ending;
  party: Party;
  value: number;
  total: number;
  step: number;
  sealed?: boolean;
  faded?: boolean;
  onChange: (value: number) => void;
}

export function LimitCard({ ending, party, value, total, step, sealed = false, faded = false, onChange }: LimitCardProps) {
  const { icon: Icon, title, [party]: question } = ENDING_COPY[ending];
  const amount = formatUsdc(toUsdc(value.toFixed(2)));
  return (
    <label
      className={`block rounded-3xl bg-bone/7 p-5 transition focus-within:bg-bone/12 hover:bg-bone/10 ${faded ? "opacity-35" : ""}`}
    >
      <span className="flex items-center gap-2.5">
        <Icon size={26} weight="duotone" className={TONES[party].text} />
        <span className="font-[640]">{title}</span>
      </span>
      <span className="display mt-4 block text-[2.6rem] tabular-nums">{sealed ? <Sealed value={null} label="Your sealed limit" /> : amount}</span>
      <span className="mt-1 block text-sm text-bone/60">{question}</span>
      <input
        type="range"
        min={0}
        max={Math.ceil(total / step) * step}
        step={step}
        value={value}
        disabled={sealed}
        aria-label={`${question}. ${title}`}
        onChange={(event) => onChange(Math.min(total, Number(event.target.value)))}
        className="limit-range mt-3"
        style={{ "--fill": `${(value / total) * 100}%`, "--tone": TONES[party].fill } as CSSProperties}
      />
    </label>
  );
}
