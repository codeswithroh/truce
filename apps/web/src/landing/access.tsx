"use client";

import {
  Binoculars,
  Briefcase,
  Clock,
  Gavel,
  HandCoins,
  Wrench,
  Robot,
  Scales,
  Wallet,
  type Icon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useState } from "react";
import { DitherEdge } from "@/components/dither-edge";
import { Sealed } from "@/components/sealed";
import { ArcText } from "./arc-text";

type Viewer = "client" | "freelancer" | "arbiter" | "stranger";

const VIEWERS: { id: Viewer; label: string; icon: Icon }[] = [
  { id: "client", label: "Client", icon: Wallet },
  { id: "freelancer", label: "Freelancer", icon: Briefcase },
  { id: "arbiter", label: "Arbiter", icon: Gavel },
  { id: "stranger", label: "Anyone else", icon: Binoculars },
];

const PARTIES: Viewer[] = ["client", "freelancer"];
const EVERYONE: Viewer[] = ["client", "freelancer", "arbiter", "stranger"];

const SECRETS: { label: string; value: string; readers: Viewer[] }[] = [
  { label: "Deal amount", value: "$4,200", readers: PARTIES },
  { label: "Client’s limits", value: "$2.6k $0.4k $3.4k", readers: ["client"] },
  { label: "Freelancer’s limits", value: "$2.9k $0.7k $2.7k", readers: ["freelancer"] },
  { label: "Settled amount", value: "$2,921.48", readers: PARTIES },
  { label: "Which ending won", value: "Fix and finish", readers: EVERYONE },
  { label: "Wallets and dates", value: "Public", readers: EVERYONE },
];

const SILENCES = [
  { who: "The freelancer never delivers", then: "The client takes the money back." },
  { who: "The client never reviews", then: "The freelancer claims the payment." },
  { who: "Someone won’t seal in 3 days", then: "Either side sends it to the arbiter." },
  { who: "The arbiter goes quiet for 14 days", then: "The money splits down the middle." },
];

const TOOLS = ["open_deal", "deliver_work", "seal_limits", "read_case", "rule"];

const tile = "rounded-[28px] p-6 sm:p-8";

export function Access() {
  return (
    <section id="access" data-paper className="relative mt-[34vh] mb-[34vh] bg-paper px-5 py-24 text-ink sm:px-8">
      <DitherEdge color="#faf6ef" direction="up" />
      <DitherEdge color="#faf6ef" direction="down" />
      <div className="mx-auto max-w-6xl">
        <ArcText lines={["Pick a pair of eyes."]} className="text-[clamp(2.2rem,5.6vw,5.2rem)]" />
        <div className="mt-12 grid gap-4 md:grid-cols-6">
          <ViewerTile />
          <RulingTile />
          <SilenceTile />
          <AgentTile />
        </div>
      </div>
    </section>
  );
}

function ViewerTile() {
  const [viewer, setViewer] = useState<Viewer>("client");
  return (
    <div className={`${tile} bg-ink text-bone md:col-span-6`}>
      <div role="tablist" aria-label="Who is looking" className="flex flex-wrap gap-2">
        {VIEWERS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={viewer === id}
            onClick={() => setViewer(id)}
            onPointerEnter={(event) => event.pointerType === "mouse" && setViewer(id)}
            className={`relative inline-flex h-12 items-center gap-2.5 rounded-full px-5 font-[620] transition-colors ${
              viewer === id ? "text-ink" : "text-bone/70 hover:text-bone"
            }`}
          >
            {viewer === id && (
              <motion.span
                layoutId="viewer"
                className="absolute inset-0 rounded-full bg-bone"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
              />
            )}
            <Icon weight="duotone" size={21} className="relative" />
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>
      <dl className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
        {SECRETS.map(({ label, value, readers }) => (
          <div key={label}>
            <dt className="text-sm text-bone/60">{label}</dt>
            <dd className="mt-1.5 text-2xl font-[660] tracking-tight whitespace-nowrap [font-stretch:110%] sm:text-[1.7rem]">
              <Sealed value={readers.includes(viewer) ? value : null} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function RulingTile() {
  const [percent, setPercent] = useState(60);
  return (
    <div className={`${tile} flex flex-col justify-between gap-8 bg-client md:col-span-3`}>
      <div>
        <Scales weight="duotone" size={34} />
        <h3 className="mt-4 text-2xl font-[680] tracking-tight">Three rounds, then a ruling.</h3>
        <p className="mt-2 leading-snug text-ink/75">
          Both sides agreed on the arbiter. The contract hands them the sealed case file only now, and they split the pot by percent for a flat fee. The amount stays sealed from them.
        </p>
      </div>
      <div>
        <div className="flex h-24 gap-1.5 text-xl font-[680]">
          <motion.div
            className="flex items-end overflow-hidden rounded-2xl bg-freelancer p-3"
            animate={{ flexGrow: Math.max(percent, 1) }}
            transition={{ type: "spring", stiffness: 220, damping: 26 }}
          >
            {percent}%
          </motion.div>
          <motion.div
            className="flex items-end justify-end overflow-hidden rounded-2xl bg-ink p-3 text-bone"
            animate={{ flexGrow: Math.max(100 - percent, 1) }}
            transition={{ type: "spring", stiffness: 220, damping: 26 }}
          >
            {100 - percent}%
          </motion.div>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={percent}
          onChange={(event) => setPercent(Number(event.target.value))}
          aria-label="Freelancer's share of the ruling"
          className="limit-range mt-3"
          style={{ "--fill": `${percent}%`, "--tone": "var(--color-ink)" } as React.CSSProperties}
        />
      </div>
    </div>
  );
}

function SilenceTile() {
  const [active, setActive] = useState(0);
  return (
    <div className={`${tile} bg-freelancer md:col-span-3`}>
      <Clock weight="duotone" size={34} />
      <h3 className="mt-4 text-2xl font-[680] tracking-tight">Nobody can stall you.</h3>
      <ul className="mt-5 grid gap-1.5">
        {SILENCES.map(({ who, then }, index) => (
          <li key={who}>
            <button
              type="button"
              onClick={() => setActive(index)}
              onPointerEnter={() => setActive(index)}
              aria-expanded={active === index}
              className={`w-full rounded-2xl px-4 py-3 text-left transition-colors duration-300 ${
                active === index ? "bg-ink text-bone" : "bg-ink/8"
              }`}
            >
              <span className="block font-[600]">{who}</span>
              <span
                className={`grid transition-[grid-template-rows] duration-500 ease-settle ${
                  active === index ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                }`}
              >
                <span className="flex items-center gap-2 overflow-hidden text-freelancer">
                  <HandCoins weight="fill" size={17} className="shrink-0" /> {then}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AgentTile() {
  return (
    <div className={`${tile} grid items-center gap-8 bg-ink text-bone md:col-span-6 md:grid-cols-2`}>
      <div>
        <Robot weight="duotone" size={34} className="text-client" />
        <h3 className="mt-4 text-2xl font-[680] tracking-tight">Your agent can settle too.</h3>
        <p className="mt-2 max-w-md leading-snug text-bone/70">
          You write your limits in a file. The agent seals them through the Truce MCP server without ever seeing them, so
          there is nothing for it to let slip.
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {TOOLS.map((tool) => (
          <motion.li
            key={tool}
            whileHover={{ y: -5, rotate: -2 }}
            className="flex items-center gap-2 rounded-2xl bg-bone/10 px-4 py-3 text-lg font-[560]"
          >
            <Wrench size={17} weight="bold" className="text-client" /> {tool}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
