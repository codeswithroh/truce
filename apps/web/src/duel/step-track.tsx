import { ArrowUpRight, Check, CircleNotch, Handshake, LockKey, PencilSimpleLine, Scales, Vault, Wallet, type Icon } from "@phosphor-icons/react";
import { DUEL_STEPS, explorerLink, type DuelStep } from "@truce/sdk";
import { Tip } from "@/components/tip";
import type { Receipts } from "./use-duel";

const STEPS: Record<DuelStep, { icon: Icon; label: string; tip: string }> = {
  wallet: { icon: Wallet, label: "Gas lent", tip: "This tab made a new wallet for you, and we lend it a little test BNB" },
  escrow: { icon: Vault, label: "Escrow", tip: "The client contract locks $4,200 in encrypted test cUSDC" },
  join: { icon: Handshake, label: "You joined", tip: "You join as the freelancer, with the case key sealed on chain" },
  rival: { icon: LockKey, label: "Client sealed", tip: "The contract draws three random limits under encryption" },
  seal: { icon: PencilSimpleLine, label: "You sealed", tip: "Your three limits land on chain, already encrypted" },
  result: { icon: Scales, label: "Result", tip: "The contract checks Zama’s signatures on the ending before it moves any money" },
};

const SHARED = "flex h-11 w-full items-center gap-1.5 rounded-2xl px-3 text-[13px] whitespace-nowrap sm:gap-2.5 sm:px-4 sm:text-sm font-[600] transition-colors duration-500";

interface StepTrackProps {
  receipts: Receipts;
  settingUp: boolean;
  sealing: boolean;
  comparing: boolean;
}

export function StepTrack({ receipts, settingUp, sealing, comparing }: StepTrackProps) {
  const busy: Partial<Record<DuelStep, boolean>> = { seal: sealing, result: comparing };
  const next = DUEL_STEPS.find((step) => !receipts[step]);
  return (
    <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="What is happening on chain">
      {DUEL_STEPS.map((step) => {
        const { icon: StepIcon, label, tip } = STEPS[step];
        const hash = receipts[step];
        const active = step === next && (busy[step] ?? settingUp);
        return (
          <li key={step}>
            <Tip text={hash ? `${tip}. Open the transaction` : tip} side="top" className="w-full">
              {hash ? (
                <a
                  href={explorerLink("tx", hash)}
                  target="_blank"
                  rel="noreferrer"
                  className={`${SHARED} bg-freelancer text-ink hover:bg-bone`}
                >
                  <Check size={17} weight="bold" />
                  {label}
                  <ArrowUpRight size={14} weight="bold" className="ml-auto" />
                </a>
              ) : (
                <span className={`${SHARED} ${active ? "skeleton text-bone" : "bg-bone/7 text-bone/65"}`}>
                  {active ? (
                    <CircleNotch size={17} weight="bold" className="animate-spin" />
                  ) : (
                    <StepIcon size={18} weight="duotone" />
                  )}
                  {label}
                </span>
              )}
            </Tip>
          </li>
        );
      })}
    </ol>
  );
}
