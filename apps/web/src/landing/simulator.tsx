"use client";

import { ArrowClockwise, Eye, LockKey, Pencil } from "@phosphor-icons/react";
import { drawWeight, formatUsdc, settle, toUsdc, type Ending, type Limits } from "@truce/sdk";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { DitherEdge } from "@/components/dither-edge";
import { Sealed } from "@/components/sealed";
import { COLORS } from "@/lib/brand";
import { ENDING_COPY, ENDING_ORDER } from "@/lib/endings";
import { ArcText } from "./arc-text";

const PRICE = 4200;
const STEP = 50;
const START = [1800, 900, 2600] as const;
const MAX_ROUNDS = 3;

type Phase = "write" | "comparing" | "done";

const between = (low: number, high: number) => Math.round((low + Math.random() * (high - low)) / STEP) * STEP;
const rivalFloors = (): Limits => [
  toUsdc(between(2300, 3500)),
  toUsdc(between(600, 1500)),
  toUsdc(between(2200, 3700)),
];
const randomWeight = () => drawWeight(crypto.getRandomValues(new Uint8Array(1))[0]!);

export function Simulator() {
  const [ceilings, setCeilings] = useState<number[]>([...START]);
  const [floors, setFloors] = useState(rivalFloors);
  const [phase, setPhase] = useState<Phase>("write");
  const [round, setRound] = useState(1);
  const [result, setResult] = useState<{ ending: Ending | null; award: bigint } | null>(null);
  const [peeks, setPeeks] = useState(0);
  const [rivalRef, animate] = useAnimate<HTMLDivElement>();

  const compare = () => {
    setPhase("comparing");
    window.setTimeout(() => {
      setResult(settle(ceilings.map(toUsdc) as unknown as Limits, floors, toUsdc(PRICE), randomWeight()));
      setPhase("done");
    }, 1500);
  };

  const retry = () => {
    setRound((current) => current + 1);
    setResult(null);
    setPhase("write");
  };

  const restart = () => {
    setFloors(rivalFloors());
    setRound(1);
    setPeeks(0);
    setResult(null);
    setPhase("write");
  };

  const peek = () => {
    setPeeks((current) => current + 1);
    animate(rivalRef.current, { x: [0, -9, 8, -5, 3, 0] }, { duration: 0.42 });
  };

  const settled = result?.ending;
  const exhausted = phase === "done" && !settled && round === MAX_ROUNDS;

  return (
    <section id="round" data-paper className="relative mt-[34vh] mb-[34vh] bg-paper px-5 py-24 text-ink sm:px-8">
      <DitherEdge color="#faf6ef" direction="up" />
      <DitherEdge color="#faf6ef" direction="down" />
      <div className="mx-auto max-w-6xl">
        <ArcText lines={["You’re the client.", "Name your limits."]} className="text-[clamp(2.2rem,5.6vw,5.2rem)]" />
        <p className="mt-5 max-w-xl text-[17px] leading-snug text-ink/80">
          You paid ${PRICE.toLocaleString("en-US")} into escrow for a new shop. The work is late and half right. The
          freelancer has already sealed three numbers. This round plays out in your browser.{" "}
          <Link href="/duel" className="font-[620] underline underline-offset-4 hover:text-client">
            Play one on testnet
          </Link>{" "}
          with real encryption.
        </p>

        <div className="mt-12 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <div className="rounded-[28px] bg-ink p-5 text-bone sm:p-8">
            <div className="grid gap-7">
              {ENDING_ORDER.map((ending, index) => {
                const { icon: Icon, title, client } = ENDING_COPY[ending];
                const won = settled === ending;
                return (
                  <label key={ending} className={`block transition-opacity ${settled && !won ? "opacity-35" : ""}`}>
                    <span className="flex items-center justify-between gap-4">
                      <span className="flex items-center gap-3">
                        <Icon weight="duotone" size={28} className="text-client" />
                        <span>
                          <span className="block font-[640]">{title}</span>
                          <span className="block text-sm text-bone/60">{client}</span>
                        </span>
                      </span>
                      <span className="text-3xl font-[680] tracking-tight [font-stretch:115%] sm:text-4xl">
                        <Sealed value={phase === "write" ? `$${ceilings[index]!.toLocaleString("en-US")}` : null} />
                      </span>
                    </span>
                    <input
                      type="range"
                      className="limit-range mt-4"
                      min={0}
                      max={PRICE}
                      step={STEP}
                      value={ceilings[index]}
                      disabled={phase !== "write"}
                      aria-label={`Most you would pay if ${title.toLowerCase()}`}
                      style={{ "--fill": `${(ceilings[index]! / PRICE) * 100}%` } as React.CSSProperties}
                      onChange={(event) =>
                        setCeilings(ceilings.map((value, at) => (at === index ? Number(event.target.value) : value)))
                      }
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div ref={rivalRef} className="rounded-[28px] bg-freelancer p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="font-[640]">Freelancer&rsquo;s limits</span>
                <LockKey weight="fill" size={22} />
              </div>
              <div className="mt-4 flex gap-4 text-2xl font-[680] [font-stretch:110%]">
                {ENDING_ORDER.map((ending) => (
                  <Sealed key={ending} value={null} label="Freelancer's sealed limit" />
                ))}
              </div>
              <button
                type="button"
                onClick={peek}
                className="mt-5 inline-flex items-center gap-2 text-sm font-[620] underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
              >
                <Eye weight="bold" size={16} />
                {peeks === 0 ? "Show me their numbers" : peeks < 3 ? "No. That’s the product." : "Still no."}
              </button>
            </div>

            <div className="relative flex min-h-64 flex-1 flex-col justify-between overflow-hidden rounded-[28px] bg-soot p-5 text-bone sm:p-7">
              <AnimatePresence mode="wait">
                {phase !== "done" ? (
                  <motion.div key="idle" exit={{ opacity: 0, y: -12 }}>
                    <Overlap closing={phase === "comparing"} />
                    <p className="mt-4 text-sm text-bone/65">
                      Round {round} of {MAX_ROUNDS}
                    </p>
                  </motion.div>
                ) : (
                  <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} aria-live="polite">
                    <p className="display text-4xl sm:text-5xl">{settled ? ENDING_COPY[settled].title : "No overlap."}</p>
                    <p className="mt-3 text-[15px] leading-snug text-bone/75">
                      {settled ? (
                        <>
                          The freelancer gets <b className="text-bone">{formatUsdc(result!.award)}</b> and you get{" "}
                          <b className="text-bone">{formatUsdc(toUsdc(PRICE) - result!.award)}</b> back. Their limits stay
                          sealed, and so do yours.
                        </>
                      ) : exhausted ? (
                        "Three rounds are up. An arbiter now rules by percentage, without seeing the amount."
                      ) : (
                        "None of your three numbers reached theirs. You learn that much and nothing else."
                      )}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
              <button
                type="button"
                disabled={phase === "comparing"}
                onClick={phase === "write" ? compare : settled || exhausted ? restart : retry}
                className="mt-6 inline-flex h-13 items-center justify-center gap-2.5 rounded-full bg-client font-[660] text-ink transition hover:bg-bone disabled:opacity-60"
              >
                {phase === "write" && <><LockKey weight="bold" size={18} /> Seal and compare</>}
                {phase === "comparing" && "Comparing sealed numbers"}
                {phase === "done" &&
                  (settled || exhausted ? (
                    <><ArrowClockwise weight="bold" size={18} /> New dispute</>
                  ) : (
                    <><Pencil weight="bold" size={18} /> Change my numbers</>
                  ))}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Overlap({ closing }: { closing: boolean }) {
  const shift = closing ? 17 : 40;
  const spring = { type: "spring", stiffness: 60, damping: 12 } as const;
  return (
    <svg viewBox="0 0 220 96" className="h-28 w-full" aria-hidden="true">
      <motion.circle cy="48" r="38" fill={COLORS.client} initial={false} animate={{ cx: 110 - shift }} transition={spring} />
      <motion.circle
        cy="48"
        r="38"
        fill={COLORS.freelancer}
        style={{ mixBlendMode: "screen" }}
        initial={false}
        animate={{ cx: 110 + shift }}
        transition={spring}
      />
    </svg>
  );
}
