"use client";

import {
  ArrowCounterClockwise,
  Briefcase,
  CheckCircle,
  FastForward,
  Flask,
  Gavel,
  Lightning,
  Plus,
  PlusCircle,
  SignOut,
  Wallet,
  WarningCircle,
  type Icon,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/button";
import { Wordmark } from "@/components/mark";
import { Tip } from "@/components/tip";
import type { PracticeRole } from "@/session/practice";
import { useSession, type Mode } from "@/session/session-provider";
import { SecretAmount } from "./amount";
import { ConnectPanel } from "./connect-panel";
import { shortAddress } from "./deal-view";
import { useTopUp } from "./use-top-up";

const DAY = 86_400;

const ROLES: { id: PracticeRole; label: string; icon: Icon; tone: string; tip: string }[] = [
  { id: "client", label: "Client", icon: Wallet, tone: "bg-client", tip: "Play the person paying" },
  { id: "freelancer", label: "Freelancer", icon: Briefcase, tone: "bg-freelancer", tip: "Play the person working" },
  { id: "arbiter", label: "Arbiter", icon: Gavel, tone: "bg-bone", tip: "Play the person who rules" },
];

const MODES: { id: Mode; label: string; icon: Icon; tip: string }[] = [
  { id: "practice", label: "Practice", icon: Flask, tip: "Runs in this browser. No wallet, no encryption" },
  { id: "chain", label: "Testnet", icon: Lightning, tip: "Real encryption on BSC testnet" },
];

const slide = { type: "spring", stiffness: 420, damping: 34 } as const;

export function Shell({ children }: { children: ReactNode }) {
  const { gateway, playing, watching, askingForWallet } = useSession();
  const readableByAnyone = /^\/app\/(deal|join)\//.test(usePathname());
  const waiting = watching && (askingForWallet || !readableByAnyone);
  return (
    <div className="min-h-svh overflow-x-clip bg-ink text-bone">
      <header className="sticky top-0 z-30 bg-ink/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
          <Link href="/" className="mr-auto" aria-label="Truce home" title="Back to the front page">
            <Wordmark />
          </Link>
          <ModeSwitch />
          <span className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <Purse />
            <Link
              href="/app/new"
              title="Put money in escrow and invite a freelancer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-client px-5 text-[15px] font-[640] text-ink transition hover:bg-bone active:scale-[0.96]"
            >
              <Plus size={17} weight="bold" /> New deal
            </Link>
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pt-4 pb-36 sm:px-6">{waiting ? <ConnectPanel /> : children}</main>
      {playing && gateway && <CastBar />}
      <Notices />
    </div>
  );
}

function ModeSwitch() {
  const { mode, setMode } = useSession();
  return (
    <div role="radiogroup" aria-label="Where deals run" className="flex rounded-full bg-bone/10 p-1">
      {MODES.map(({ id, label, icon: Icon, tip }) => (
        <Tip key={id} text={tip}>
          <button
            type="button"
            role="radio"
            aria-checked={mode === id}
            onClick={() => setMode(id)}
            className={`relative flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-[620] transition-colors ${
              mode === id ? "text-ink" : "text-bone/65 hover:text-bone"
            }`}
          >
            {mode === id && <motion.span layoutId="mode" transition={slide} className="absolute inset-0 rounded-full bg-bone" />}
            <Icon size={16} weight="fill" className="relative" />
            <span className="relative">{label}</span>
          </button>
        </Tip>
      ))}
    </div>
  );
}

function Purse() {
  const { adding, topUp } = useTopUp();
  const { gateway, mode, disconnect, playing, guest, watching, askForWallet } = useSession();
  if (watching) {
    return (
      <Button look="quiet" icon={Wallet} onClick={askForWallet} tip="You’re looking as a stranger. Connect to take part">
        Connect
      </Button>
    );
  }
  if (!gateway) return null;
  return (
    <span className="flex h-11 items-center gap-1 rounded-full bg-bone/10 pr-1 pl-4 font-[640]">
      <SecretAmount name="balance" read={(source) => source.readBalance()} />
      <Tip text="Add 5,000 test cUSDC">
        <button
          type="button"
          aria-label="Add 5,000 test cUSDC"
          disabled={adding}
          onClick={topUp}
          className="grid h-9 w-9 place-items-center rounded-full transition hover:bg-bone/15 active:scale-90 disabled:animate-pulse"
        >
          <PlusCircle size={22} weight="duotone" />
        </button>
      </Tip>
      {mode === "chain" && (
        <Tip text={playing
              ? "Leave the test cast. Its wallets stay in this browser"
              : guest
                ? `Leave guest ${shortAddress(gateway.account)}. It stays in this browser`
                : `Disconnect ${shortAddress(gateway.account)}`}>
          <button
            type="button"
            aria-label="Disconnect wallet"
            onClick={disconnect}
            className="grid h-9 w-9 place-items-center rounded-full transition hover:bg-bone/15 active:scale-90"
          >
            <SignOut size={19} weight="bold" />
          </button>
        </Tip>
      )}
    </span>
  );
}

function CastBar() {
  const { mode, role, setRole, skipTime, restartPractice } = useSession();
  return (
    <div className="fixed inset-x-0 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center gap-1 rounded-full bg-soot p-1.5 shadow-[0_12px_50px_#000a] ring-1 ring-bone/15">
      <div role="radiogroup" aria-label="Who you are playing" className="flex">
        {ROLES.map(({ id, label, icon: Icon, tone, tip }) => (
          <Tip key={id} text={tip} side="top">
            <button
              type="button"
              role="radio"
              aria-checked={role === id}
              aria-label={label}
              onClick={() => setRole(id)}
              className={`relative flex h-11 items-center gap-2 rounded-full px-3.5 text-[15px] font-[640] transition-colors sm:px-4 ${
                role === id ? "text-ink" : "text-bone/65 hover:text-bone"
              }`}
            >
              {role === id && <motion.span layoutId="role" transition={slide} className={`absolute inset-0 rounded-full ${tone}`} />}
              <Icon size={19} weight="duotone" className="relative" />
              <span className={`relative ${role === id ? "" : "hidden sm:inline"}`}>{label}</span>
            </button>
          </Tip>
        ))}
      </div>
      {mode === "practice" && (
        <>
          <span className="mx-1 h-6 w-px bg-bone/15" />
          <Button look="quiet" icon={FastForward} tip="Skip one day ahead" tipSide="top" onClick={() => skipTime(DAY)} className="bg-transparent" />
          <Button
            look="quiet"
            icon={ArrowCounterClockwise}
            tip="Start practice over"
            tipSide="top"
            onClick={restartPractice}
            className="bg-transparent"
          />
        </>
      )}
    </div>
  );
}

function Notices() {
  const { notices, dismiss } = useSession();
  return (
    <div className="fixed inset-x-0 top-[4.75rem] z-[60] mx-auto flex w-fit max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {notices.map(({ id, tone, text }) => (
          <motion.button
            key={id}
            type="button"
            layout
            onClick={() => dismiss(id)}
            title="Dismiss"
            initial={{ opacity: 0, y: -30, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.94 }}
            transition={slide}
            className={`flex items-start gap-3 rounded-2xl p-4 text-left text-[15px] leading-snug font-[580] text-ink shadow-2xl ${
              tone === "good" ? "bg-bone" : "bg-client"
            }`}
          >
            {tone === "good" ? <CheckCircle size={21} weight="fill" /> : <WarningCircle size={21} weight="fill" />}
            <span>{text}</span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
