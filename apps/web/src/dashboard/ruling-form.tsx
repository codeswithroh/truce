"use client";

import { Gavel } from "@phosphor-icons/react";
import type { Deal } from "@truce/sdk";
import { motion } from "motion/react";
import { useState } from "react";
import { useSession } from "@/session/session-provider";
import { HoldButton } from "./hold-button";

const spring = { type: "spring", stiffness: 240, damping: 28 } as const;

export function RulingForm({ deal }: { deal: Deal }) {
  const { run, pending } = useSession();
  const [percent, setPercent] = useState(50);
  const shares = [
    { label: "Client", value: 100 - percent, tone: "bg-client" },
    { label: "Freelancer", value: percent, tone: "bg-freelancer text-right" },
  ];
  return (
    <div>
      <div className="flex h-32 gap-2 text-ink">
        {shares.map(({ label, value, tone }) => (
          <motion.div
            key={label}
            animate={{ flexGrow: Math.max(value, 0.5) }}
            transition={spring}
            className={`min-w-0 basis-0 overflow-hidden rounded-3xl p-4 whitespace-nowrap ${tone}`}
          >
            <span className="display block text-4xl">{value}%</span>
            <span className="text-sm font-[620]">{label}</span>
          </motion.div>
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={percent}
        aria-label="Freelancer's share"
        onChange={(event) => setPercent(Number(event.target.value))}
        className="limit-range mt-4 -scale-x-100"
        style={{ "--fill": `${percent}%`, "--tone": "var(--color-freelancer)" } as React.CSSProperties}
      />
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <HoldButton
          icon={Gavel}
          tip="Pays both sides now. It can’t be undone"
          busy={pending === "rule"}
          onDone={() => run("rule", (gateway) => gateway.rule(deal.id, percent), "Ruling made. Both sides are paid.")}
        >
          Hold to rule
        </HoldButton>
        <p className="text-sm text-bone/60">You split a sealed amount. You never see what it is.</p>
      </div>
    </div>
  );
}
