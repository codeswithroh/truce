"use client";

import { ArrowRight, Gavel, LockKey } from "@phosphor-icons/react";
import { formatUsdc, PRACTICE_ACCOUNTS, toUsdc } from "@truce/sdk";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { isAddress, isAddressEqual, type Address } from "viem";
import { Button } from "@/components/button";
import { DitherSpheres } from "@/components/dither-spheres";
import { crewAddresses } from "@/session/crew";
import { keepCaseKey } from "@/session/notes";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";
import { useTopUp } from "./use-top-up";

const DAY = 86_400;
const POSE = { distance: 2.2, client: 1, freelancer: 0.16, restless: 0.2 };
const TEST_ARBITER: Address = "0x4BD62Af7F835ea45aaD92EeDdc0267df44Ef9CD6";

const WINDOWS = [
  { key: "workWindow", label: "Time to deliver", options: [3, 7, 14, 30] },
  { key: "reviewWindow", label: "Time to review", options: [2, 5, 7, 14] },
  { key: "fixWindow", label: "Time to fix, if it comes to that", options: [3, 7, 14] },
] as const;

const FEES = [0, 25, 50, 100] as const;

type WindowKey = (typeof WINDOWS)[number]["key"];

const line = "w-full rounded-2xl bg-bone/8 px-5 text-bone placeholder:text-bone/35 transition focus:bg-bone/14 focus:outline-none focus:ring-2 focus:ring-client";

export function NewDeal() {
  const { gateway, mode, run, pending, playing, prompts, guest, crew } = useSession();
  const { adding, topUp } = useTopUp();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [scope, setScope] = useState("");
  const [amount, setAmount] = useState("");
  const [arbiter, setArbiter] = useState("");
  const [fee, setFee] = useState(25);
  const [days, setDays] = useState<Record<WindowKey, number>>({ workWindow: 14, reviewWindow: 5, fixWindow: 7 });
  const { data: balance } = useQuery("balance", (source) => source.readBalance(), { enabled: mode === "practice" || guest });

  const practice = mode === "practice";
  const referee = practice ? PRACTICE_ACCOUNTS.arbiter : playing && crew ? crewAddresses(crew).arbiter : arbiter;
  const price = Number(amount.replace(/,/g, "")) || 0;
  const short = balance !== undefined && toUsdc(price) > balance;
  const arbiterProblem = !referee
    ? null
    : !isAddress(referee)
      ? "That isn’t a wallet address."
      : gateway && isAddressEqual(referee, gateway.account)
        ? "The arbiter can’t be you."
        : null;
  const ready = title.trim() && price > 0 && !short && isAddress(referee) && !arbiterProblem;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || !gateway) return;
    const opened = await run(
      "open",
      (source) =>
        source.openDeal({
          brief: { title: title.trim(), scope: scope.trim(), amount: String(price) },
          amount: toUsdc(price),
          arbiter: referee as Address,
          workWindow: days.workWindow * DAY,
          reviewWindow: days.reviewWindow * DAY,
          fixWindow: days.fixWindow * DAY,
          arbiterFee: toUsdc(fee),
        }),
      "Money’s in escrow. Send the invite.",
    );
    if (!opened) return;
    keepCaseKey(mode, opened.dealId, opened.secret);
    router.push(`/app/deal/${opened.dealId}`);
  };

  return (
    <form onSubmit={submit} className="grid gap-10 pt-6 lg:grid-cols-[1.25fr_1fr]">
      <div className="grid gap-7">
        <label className="block">
          <span className="font-[620]">What’s the job?</span>
          <input
            autoFocus
            value={title}
            maxLength={80}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Storefront redesign"
            className={`${line} mt-2 h-18 text-2xl font-[640] tracking-tight sm:text-3xl`}
          />
        </label>
        <label className="block">
          <span className="font-[620]">What counts as done?</span>
          <textarea
            value={scope}
            maxLength={900}
            rows={3}
            onChange={(event) => setScope(event.target.value)}
            placeholder="Five responsive pages, handed over as source files."
            className={`${line} mt-2 resize-none py-4 text-lg leading-snug`}
          />
        </label>
        <div className="grid gap-5">
          {WINDOWS.map(({ key, label, options }) => (
            <Choice
              key={key}
              label={label}
              options={options}
              value={days[key]}
              onPick={(option) => setDays({ ...days, [key]: option })}
              format={(option) => `${option} days`}
            />
          ))}
        </div>
        <Choice label="What the arbiter earns if they rule" options={FEES} value={fee} onPick={setFee} format={(option) => (option ? `$${option}` : "Nothing")} />
        {!playing && (
          <label className="block">
            <span className="flex items-center justify-between font-[620]">
              Who rules if you can’t agree?
              <button
                type="button"
                onClick={() => setArbiter(TEST_ARBITER)}
                title="Nobody answers at this address. If a dispute gets that far, the money splits evenly after 14 days."
                className="inline-flex items-center gap-1.5 text-sm text-client hover:underline"
              >
                <Gavel size={15} weight="bold" /> Use the unstaffed test arbiter
              </button>
            </span>
            <input
              value={arbiter}
              spellCheck={false}
              onChange={(event) => setArbiter(event.target.value.trim())}
              placeholder="0x…"
              className={`${line} mt-2 h-14`}
            />
            {arbiterProblem && <span className="mt-2 block text-sm text-client">{arbiterProblem}</span>}
          </label>
        )}
      </div>

      <aside className="flex flex-col rounded-[28px] bg-client p-6 text-ink sm:p-8 lg:sticky lg:top-24 lg:self-start">
        <label className="block">
          <span className="font-[620]">You put in escrow</span>
          <span className="mt-1 flex items-baseline text-[clamp(3rem,7vw,5.4rem)]">
            <span className="display">$</span>
            <input
              value={amount}
              inputMode="decimal"
              onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, "").slice(0, 9))}
              placeholder="4200"
              aria-label="Amount in dollars"
              className="display w-full min-w-0 bg-transparent placeholder:text-ink/30 focus:outline-none"
            />
          </span>
        </label>
        <p className={`text-sm ${short ? "font-[660]" : "text-ink/80"}`}>
          {balance === undefined
            ? "Paid in test cUSDC from your wallet."
            : short
              ? `You only have ${formatUsdc(balance)}. `
              : `You have ${formatUsdc(balance)}.`}
          {short && (
            <button type="button" disabled={adding} onClick={topUp} className="underline underline-offset-4 hover:no-underline disabled:opacity-60">
              {adding ? "Adding 5,000 test cUSDC" : "Add 5,000 test cUSDC"}
            </button>
          )}
        </p>
        <DitherSpheres pose={POSE} className="my-6 h-36 rounded-3xl bg-ink" />
        <p className="flex items-start gap-2.5 text-[15px] leading-snug">
          <LockKey size={20} weight="fill" className="mt-0.5 shrink-0" />
          {practice
            ? "On testnet the amount is encrypted before it leaves your browser. The job text is locked with the invite link."
            : "The amount is encrypted before it leaves your browser. The job text is locked with the invite link."}
        </p>
        <Button
          type="submit"
          disabled={!ready}
          busy={pending === "open"}
          className="mt-6 h-14 w-full !bg-ink !text-bone hover:!bg-soot"
          tip={ready ? undefined : "Add a job, an amount and an arbiter first"}
          tipSide="top"
        >
          {pending === "open" ? (practice ? "Opening" : prompts ? "Encrypting, then check your wallet" : "Encrypting") : "Fund the deal"}
          {pending !== "open" && <ArrowRight size={18} weight="bold" />}
        </Button>
      </aside>
    </form>
  );
}

interface ChoiceProps {
  label: string;
  options: readonly number[];
  value: number;
  onPick(option: number): void;
  format(option: number): string;
}

function Choice({ label, options, value, onPick, format }: ChoiceProps) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      <span className="font-[620]">{label}</span>
      <span className="flex gap-1.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            onClick={() => onPick(option)}
            className={`h-11 rounded-full px-3 font-[620] whitespace-nowrap transition active:scale-95 sm:px-4 ${
              value === option ? "bg-bone text-ink" : "bg-bone/8 text-bone/70 hover:bg-bone/16"
            }`}
          >
            {format(option)}
          </button>
        ))}
      </span>
    </div>
  );
}
