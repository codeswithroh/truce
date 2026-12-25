"use client";

import { ArrowClockwise, ArrowUpRight, Eye, Gavel, LockKey, Prohibit } from "@phosphor-icons/react";
import { DEPLOYMENT, ceilingBounds, explorerLink, formatUsdc, networkQuery, overlapOf, toUsdc, type Ending } from "@truce/sdk";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { DitherSpheres, type SpherePose } from "@/components/dither-spheres";
import { LimitCard, type LimitHint } from "@/components/limit-card";
import { Wordmark } from "@/components/mark";
import { Sealed } from "@/components/sealed";
import { ENDING_COPY, ENDING_ORDER } from "@/lib/endings";
import { DuelCount } from "./duel-count";
import { StepTrack } from "./step-track";
import { useDuel, type DuelPhase } from "./use-duel";

const PRICE = 4200;
const STEP = 50;
const OPENING = [2600, 900, 3000];

const POSES: Record<DuelPhase, SpherePose> = {
  write: { distance: 2.3, client: 0.85, freelancer: 0.5, restless: 0.5 },
  sealing: { distance: 1.9, client: 0.95, freelancer: 0.95, restless: 0.8 },
  comparing: { distance: 1.35, client: 1, freelancer: 1, restless: 1 },
  opening: { distance: 1.1, client: 1, freelancer: 1, restless: 0.7 },
  settled: { distance: 1.1, client: 1, freelancer: 1, restless: 0.15 },
  missed: { distance: 2.7, client: 0.6, freelancer: 0.6, restless: 0.2 },
  exhausted: { distance: 2.9, client: 0.35, freelancer: 0.35, restless: 0.2 },
  failed: { distance: 1.9, client: 0.5, freelancer: 0.5, restless: 0.2 },
};

const WAITING: Partial<Record<DuelPhase, string>> = {
  sealing: "Encrypting in your browser",
  comparing: "Comparing numbers nobody can read",
  opening: "Opening your amount",
};

const COACHING: Partial<Record<DuelPhase, string>> = {
  sealing: "Your numbers get encrypted before they leave this tab.",
  comparing: "The contract is comparing six encrypted numbers. Zama’s network decrypts one thing: which ending won, or that none did.",
  opening: "Only your wallet and the client can open the amount.",
};

const WATCHED: DuelPhase[] = ["comparing", "settled", "missed", "exhausted", "failed"];

const reveal = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { type: "spring", stiffness: 240, damping: 27 },
} as const;

export function DuelPage() {
  const { state, ranges, begin, seal, resume, nextRound, restart, peek } = useDuel();
  const [floors, setFloors] = useState(OPENING);
  const { phase, result, round } = state;
  const writing = phase === "write";
  const clientRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (WATCHED.includes(phase)) clientRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [phase]);

  const floorOf = (ending: Ending) => toUsdc(floors[ENDING_ORDER.indexOf(ending)]!);

  const hintFor = (ending: Ending, index: number): LimitHint | undefined => {
    if (ranges?.length === 0) return undefined;
    const range = ranges?.[index] ?? null;
    if (!range || result?.ending !== ending) return { label: "Client’s limit is between", range };
    return {
      label: "Best guess is now between",
      range: overlapOf(range, ceilingBounds(floorOf(ending), result.award)),
    };
  };

  const adjust = (index: number, value: number) => {
    setFloors(floors.map((floor, at) => (at === index ? value : floor)));
    void begin().catch(() => undefined);
  };

  return (
    <div className="min-h-svh overflow-x-clip bg-ink text-bone">
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" aria-label="Truce home" title="Back to the front page">
          <Wordmark />
        </Link>
        <DuelCount refreshKey={state.dealId} />
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid items-end gap-5 pt-4 lg:grid-cols-[2fr_1fr] lg:gap-12">
          <h1 className="display text-[clamp(2.4rem,4.7vw,4rem)]">Bargain with a number nobody has seen.</h1>
          <p className="max-w-md pb-1.5 leading-snug text-bone/75">
            You did a $4,200 job and the client is unhappy. Here the client is a contract. It drew its three limits under
            encryption, so nobody knows them, and that includes us. No wallet needed.
          </p>
        </div>

        <div className="mt-7 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          <section className="rounded-[32px] bg-coal p-5 sm:p-7" aria-label="Your limits">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-[660]">Your limits</h2>
              <span className="text-sm text-bone/60">Round {round} of 3</span>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {ENDING_ORDER.map((ending, index) => (
                <LimitCard
                  key={ending}
                  ending={ending}
                  party="freelancer"
                  value={floors[index]!}
                  total={PRICE}
                  step={STEP}
                  sealed={WAITING[phase] !== undefined}
                  locked={!writing}
                  hint={hintFor(ending, index)}
                  faded={result !== null && result.ending !== ending}
                  onChange={(value) => adjust(index, value)}
                />
              ))}
            </div>
            <div className="mt-5 min-h-13">
              {writing ? (
                <Button look="cool" icon={LockKey} onClick={() => seal(floors)} className="h-13 px-7">
                  Seal all three
                </Button>
              ) : WAITING[phase] ? (
                <Button look="cool" busy className="h-13 px-7">
                  {WAITING[phase]}
                </Button>
              ) : phase === "missed" ? (
                <Button look="cool" icon={ArrowClockwise} onClick={nextRound} className="h-13 px-7">
                  Lower my numbers
                </Button>
              ) : phase === "failed" && state.resumable ? (
                <Button look="cool" icon={ArrowClockwise} onClick={resume} className="h-13 px-7">
                  Try the reveal again
                </Button>
              ) : (
                <Button look="cool" icon={ArrowClockwise} onClick={restart} className="h-13 px-7">
                  Play another
                </Button>
              )}
            </div>
            <StepTrack
              receipts={state.receipts}
              settingUp={state.settingUp}
              sealing={phase === "sealing"}
              comparing={phase === "comparing"}
            />
          </section>

          <section ref={clientRef} className="relative flex flex-col overflow-hidden rounded-[32px] bg-coal p-5 sm:p-7" aria-label="The client">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-[660]">The client&rsquo;s limits</h2>
              <a
                href={explorerLink("address", DEPLOYMENT.rival)}
                target="_blank"
                rel="noreferrer"
                title="Read the contract you’re playing"
                className="inline-flex items-center gap-1 text-sm text-bone/70 hover:text-bone"
              >
                Contract <ArrowUpRight size={13} weight="bold" />
              </a>
            </div>
            <div className="mt-4 flex justify-between gap-3 text-2xl font-[680] text-client [font-stretch:110%]">
              {ENDING_ORDER.map((ending) => (
                <Sealed key={ending} value={null} label="The client's sealed limit" />
              ))}
            </div>
            <DitherSpheres pose={POSES[phase]} cell={4} className="mt-3 h-44 lg:h-56" />
            <div className="flex flex-1 flex-col justify-end" aria-live="polite">
              <AnimatePresence mode="wait">
                {phase === "settled" && result ? (
                  <motion.div key="settled" {...reveal}>
                    <p className="text-bone/70">
                      {ENDING_COPY[result.ending].title}. {result.ending === "fixAndFinish" ? "The job’s new price" : "You get"}
                    </p>
                    <p className="display mt-1 text-6xl text-freelancer">
                      <Sealed value={formatUsdc(result.award)} />
                    </p>
                    <p className="mt-3 leading-snug text-bone/75">
                      That&rsquo;s {formatUsdc(result.award - floorOf(result.ending))} over your limit, which the client never sees.
                    </p>
                  </motion.div>
                ) : phase === "missed" ? (
                  <motion.p key="missed" {...reveal} className="display text-4xl">
                    No overlap. Neither side learns how close it was.
                  </motion.p>
                ) : phase === "exhausted" ? (
                  <motion.div key="exhausted" {...reveal}>
                    <Gavel size={30} weight="duotone" />
                    <p className="display mt-3 text-4xl">Three rounds, no deal.</p>
                    <p className="mt-3 leading-snug text-bone/75">
                      In a real job the arbiter now splits the money by percent, without seeing how much there is.
                    </p>
                  </motion.div>
                ) : phase === "failed" ? (
                  <motion.div key="failed" {...reveal} className="leading-snug">
                    <p className="text-client">{state.problem}</p>
                    {!state.resumable && (
                      <Link href="/#round" className="mt-3 inline-block underline underline-offset-4 hover:text-client">
                        Play a practice round in this browser
                      </Link>
                    )}
                  </motion.div>
                ) : (
                  <motion.p key={phase} {...reveal} className="leading-snug text-bone/75">
                    {COACHING[phase] ??
                      "Set the least you’d take for each ending. If any of them fits under the client’s limit, you have a deal."}
                  </motion.p>
                )}
              </AnimatePresence>
              {state.dealId !== null && <PeekButton peek={state.peek} onPeek={peek} />}
            </div>
          </section>
        </div>

        <footer className="mt-7 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-sm text-bone/65">
          <p className="max-w-2xl leading-snug">
            Your browser made a throwaway wallet for this, and its key stays in this tab. The money is test cUSDC on BSC testnet,
            and we pay the gas.
          </p>
          <span className="flex gap-6">
            {state.dealId !== null && (
              <Link href={`/app/deal/${state.dealId}${networkQuery("chain")}`} className="underline underline-offset-4 hover:text-bone">
                Deal {state.dealId} on chain
              </Link>
            )}
            <Link href="/app/new" className="underline underline-offset-4 hover:text-bone">
              Open a deal with a person
            </Link>
          </span>
        </footer>
      </main>
    </div>
  );
}

function PeekButton({ peek, onPeek }: { peek: ReturnType<typeof useDuel>["state"]["peek"]; onPeek: () => void }) {
  if (peek === "refused") {
    return (
      <motion.p
        initial={{ opacity: 0, x: 0 }}
        animate={{ opacity: 1, x: [0, -9, 8, -5, 3, 0] }}
        transition={{ duration: 0.45 }}
        className="mt-5 flex items-start gap-2.5 leading-snug"
      >
        <Prohibit size={22} weight="fill" className="shrink-0 text-client" /> Zama refused. Your wallet has no right to the
        client&rsquo;s numbers, even though you&rsquo;re in the deal.
      </motion.p>
    );
  }
  if (peek === "opened") return <p className="mt-5">It opened. That shouldn&rsquo;t happen, so please tell us.</p>;
  return (
    <Button look="quiet" icon={Eye} busy={peek === "trying"} onClick={onPeek} className="mt-5 self-start">
      {peek === "trying" ? "Asking Zama" : "Try to read their numbers"}
    </Button>
  );
}
