"use client";

import { ArrowUpRight, Briefcase, Check, CircleNotch, CopySimple, Gavel, Wallet, type Icon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";
import { clientHasGas, CREW_GAS, CREW_GAS_LABEL, crewAddresses, crewIsFuelled, shareGas, type CrewKeys } from "@/session/crew";
import { explain } from "@/session/errors";
import type { PracticeRole } from "@/session/practice";
import { useSession } from "@/session/session-provider";
import { useCopy } from "@/session/use-copy";
import type { WalletOption } from "@/session/wallets";
import { FAUCET } from "./connect-panel";
import { shortAddress } from "./deal-view";

const POLL_MS = 4000;

const CAST: { role: PracticeRole; label: string; icon: Icon; tone: string }[] = [
  { role: "client", label: "Client", icon: Wallet, tone: "bg-client" },
  { role: "freelancer", label: "Freelancer", icon: Briefcase, tone: "bg-freelancer" },
  { role: "arbiter", label: "Arbiter", icon: Gavel, tone: "bg-bone" },
];

type Stage = "checking" | "empty" | "sharing";

export function CrewPanel({ keys }: { keys: CrewKeys }) {
  const { wallets, enterCrew, enterGuest, pending } = useSession();
  const addresses = crewAddresses(keys);
  const [stage, setStage] = useState<Stage>("checking");
  const [sender, setSender] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { copied, copy } = useCopy();

  useEffect(() => {
    let active = true;
    let timer = 0;
    const check = async () => {
      try {
        if (await crewIsFuelled(keys)) return void (active && (await enterCrew()));
        if (await clientHasGas(keys)) {
          if (!active) return;
          setStage("sharing");
          await shareGas(keys);
          return void (active && (await enterCrew()));
        }
        if (!active) return;
        setStage("empty");
      } catch (error) {
        if (active) setProblem(explain(error));
      }
      if (active) timer = window.setTimeout(check, POLL_MS);
    };
    void check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [keys, enterCrew, attempt]);

  const send = async (wallet: WalletOption) => {
    setSender(wallet.id);
    setProblem(null);
    try {
      const { sendGasFromWallet } = await import("@truce/sdk/web");
      await sendGasFromWallet(wallet.provider, addresses.client, CREW_GAS);
      setAttempt((count) => count + 1);
    } catch (error) {
      setProblem(explain(error));
    } finally {
      setSender(null);
    }
  };

  return (
    <section className="mx-auto mt-[5vh] max-w-3xl text-center">
      <ul className="grid gap-3 sm:grid-cols-3">
        {CAST.map(({ role, label, icon: Glyph, tone }, index) => (
          <motion.li
            key={role}
            initial={{ opacity: 0, y: 40, rotate: (index - 1) * 5 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 22, delay: index * 0.08 }}
            className={`flex items-center gap-4 rounded-[28px] p-5 text-left text-ink sm:block sm:p-6 ${tone}`}
          >
            <Glyph size={34} weight="duotone" />
            <span className="block sm:mt-10">
              <span className="block text-xl font-[680] tracking-tight">{label}</span>
              <span className="text-sm text-ink/80">{shortAddress(addresses[role])}</span>
            </span>
          </motion.li>
        ))}
      </ul>
      <h1 className="display mt-10 text-[clamp(2.4rem,6vw,3.6rem)]">
        {stage === "sharing" ? "Sharing the gas." : stage === "checking" ? "Checking the tank." : "They need gas."}
      </h1>
      {stage === "empty" ? (
        <>
          <p className="mx-auto mt-4 max-w-lg leading-snug text-bone/70">
            Send {CREW_GAS_LABEL} to the client and it shares with the other two. These wallets live in this browser only, so
            never send them real money.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {wallets.map((wallet) => (
              <Button key={wallet.id} look="main" busy={sender === wallet.id} onClick={() => send(wallet)} className="h-13 px-6">
                <img src={wallet.icon} alt="" className="h-6 w-6 rounded-md" /> Send from {wallet.name}
              </Button>
            ))}
            <Button icon={copied ? Check : CopySimple} onClick={() => copy(addresses.client)} className="h-13 px-6">
              {copied ? "Copied" : "Copy the client’s address"}
            </Button>
            <a
              href={FAUCET}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-13 items-center gap-2 rounded-full bg-bone/10 px-6 text-[15px] font-[620] transition hover:bg-bone/20"
            >
              Get test BNB <ArrowUpRight size={16} weight="bold" />
            </a>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-bone/55">
            <CircleNotch size={16} weight="bold" className="animate-spin" /> This page moves on when the gas lands.
          </p>
          <p className="mt-3 text-bone/70">
            No test BNB?{" "}
            <button type="button" disabled={pending === "guest"} onClick={enterGuest} className="underline underline-offset-4 hover:text-bone">
              {pending === "guest" ? "Lending a guest wallet gas" : "Use one guest wallet and we’ll lend it"}
            </button>
          </p>
        </>
      ) : (
        <CircleNotch size={30} weight="bold" className="mx-auto mt-7 animate-spin text-client" />
      )}
      {problem && <p className="mt-4 text-sm text-client">{problem}</p>}
    </section>
  );
}
