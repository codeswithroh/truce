import { Check, CircleNotch, Handshake, LockKey, Vault, Wallet, type Icon } from "@phosphor-icons/react";
import { DUEL_STEPS, type DuelStep } from "@truce/sdk";
import { Tip } from "@/components/tip";

const STEPS: Record<DuelStep, { icon: Icon; label: string; tip: string }> = {
  wallet: { icon: Wallet, label: "Wallet", tip: "This tab made a new wallet for you, and we lend it a little test BNB" },
  escrow: { icon: Vault, label: "Escrow", tip: "The client contract locks $4,200 in encrypted test cUSDC" },
  join: { icon: Handshake, label: "Joined", tip: "You join as the freelancer, with the case key sealed on chain" },
  rival: { icon: LockKey, label: "Client sealed", tip: "The contract draws three random limits under encryption" },
};

export function SetupTrack({ ready }: { ready: number }) {
  return (
    <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="What is happening on chain">
      {DUEL_STEPS.map((step, index) => {
        const { icon: StepIcon, label, tip } = STEPS[step];
        const done = ready > index;
        const active = ready === index;
        return (
          <li key={step}>
            <Tip text={tip} side="top" className="w-full">
              <span
                className={`flex h-11 w-full items-center gap-2.5 rounded-2xl px-4 text-sm font-[600] transition-colors duration-500 ${
                  done ? "bg-freelancer text-ink" : active ? "skeleton text-bone" : "bg-bone/7 text-bone/65"
                }`}
              >
                {done ? (
                  <Check size={17} weight="bold" />
                ) : active ? (
                  <CircleNotch size={17} weight="bold" className="animate-spin" />
                ) : (
                  <StepIcon size={18} weight="duotone" />
                )}
                {label}
              </span>
            </Tip>
          </li>
        );
      })}
    </ol>
  );
}
