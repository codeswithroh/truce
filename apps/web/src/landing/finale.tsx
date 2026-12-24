"use client";

import { ArrowRight } from "@phosphor-icons/react";
import Link from "next/link";
import { useRef } from "react";
import { Wordmark } from "@/components/mark";
import { ArcText } from "./arc-text";
import { Pill } from "./buttons";
import { CONTRACT_LINK, REPOSITORY } from "./links";
import { useScrollScene } from "./stage-context";

const FOOTER = [
  { href: "/app", label: "App" },
  { href: REPOSITORY, label: "GitHub" },
  { href: CONTRACT_LINK, label: "Contract" },
];

export function Finale() {
  const rootRef = useRef<HTMLElement>(null);

  useScrollScene(
    rootRef,
    (timeline, state) => {
      timeline
        .set(state, { gap: 1.9 }, 0)
        .fromTo(state, { hands: 0 }, { hands: 1, duration: 0.2 }, 0.02)
        .fromTo(state, { gap: 1.9 }, { gap: 1, duration: 0.5 }, 0.1)
        .fromTo(state, { clasp: 0 }, { clasp: 1, duration: 0.32 }, 0.6);
    },
    { start: "top 80%" },
  );

  return (
    <section ref={rootRef} className="relative h-[260svh]">
      <div className="sticky top-0 flex h-svh flex-col items-center px-5 pt-[15svh] text-center">
        <ArcText lines={["Shake on it."]} className="text-[clamp(3.4rem,12vw,11.5rem)]" />
        <div className="mt-auto mb-[9svh] flex flex-col items-center gap-5">
          <Pill href="/app">
            Open Truce <ArrowRight weight="bold" size={17} />
          </Pill>
          <p className="text-sm text-bone/60">Runs on BSC testnet with test money. The contract has not been audited.</p>
        </div>
        <footer className="absolute inset-x-5 bottom-5 flex items-center justify-between text-sm sm:inset-x-8">
          <Wordmark />
          <nav className="flex gap-5 text-bone/70">
            {FOOTER.map(({ href, label }) => (
              <Link key={href} href={href} className="hover:text-bone">
                {label}
              </Link>
            ))}
          </nav>
        </footer>
      </div>
    </section>
  );
}
