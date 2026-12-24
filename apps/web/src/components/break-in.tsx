"use client";

import { Prohibit, UserFocus } from "@phosphor-icons/react";
import { formatUsdc } from "@truce/sdk";
import { AnimatePresence, motion } from "motion/react";
import { useBreakIn, type BreakInState } from "@/session/use-break-in";
import { Button } from "./button";

const LABELS: Record<BreakInState["stage"], string> = {
  idle: "Try to open the amount",
  trying: "Checking Zama’s access list",
  failed: "Try again",
  answered: "Try with another wallet",
};

const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

const verdict = (state: BreakInState): string | null => {
  if (state.stage === "failed") return state.reason;
  if (state.stage !== "answered") return null;
  if (state.opened !== null) return `It opened: ${formatUsdc(state.opened)}.`;
  return `Refused. We made wallet ${short(state.stranger)} just now, and it has no right to this number.`;
};

export function BreakInButton({ dealId, className = "" }: { dealId: number; className?: string }) {
  const { state, attempt } = useBreakIn(dealId);
  const line = verdict(state);
  return (
    <div className={className}>
      <motion.div
        key={line ?? "waiting"}
        animate={state.stage === "answered" ? { x: [0, -9, 8, -5, 3, 0] } : { x: 0 }}
        transition={{ duration: 0.45 }}
        className="inline-block"
      >
        <Button look="main" icon={UserFocus} busy={state.stage === "trying"} onClick={attempt} className="h-12 px-6">
          {LABELS[state.stage]}
        </Button>
      </motion.div>
      <div aria-live="polite">
        <AnimatePresence mode="popLayout">
          {line && (
            <motion.p
              key={line}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 flex items-start gap-2.5 text-left leading-snug text-bone/85"
            >
              <Prohibit size={22} weight="fill" className="shrink-0 text-client" /> {line}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
