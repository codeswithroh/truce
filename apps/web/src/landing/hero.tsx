"use client";

import { ArrowRight, LockKey } from "@phosphor-icons/react";
import { useRef } from "react";
import { ArcText } from "./arc-text";
import { Pill } from "./buttons";
import { useScrollScene } from "./stage-context";

export function Hero({ ready }: { ready: boolean }) {
  const rootRef = useRef<HTMLElement>(null);

  useScrollScene(rootRef, (timeline, state, root) => {
    timeline
      .fromTo(state, { gap: 1 }, { gap: 1.9, duration: 1 }, 0)
      .fromTo(root.querySelector("[data-copy]"), { y: 0, opacity: 1 }, { y: -160, opacity: 0, duration: 0.6 }, 0);
  });

  return (
    <section ref={rootRef} className="relative h-[165svh]">
      <div className="sticky top-0 flex h-svh flex-col justify-between px-5 pt-[12svh] pb-[6svh] sm:px-8">
        <div data-copy className="flex h-full flex-col justify-between">
          <ArcText
            as="h1"
            play={ready}
            lines={["Settle the job.", "Keep your number."]}
            className="text-center text-[clamp(2.6rem,min(7.4vw,13svh),7rem)]"
          />
          <div className={`flex flex-col gap-6 transition duration-1000 delay-700 md:flex-row md:items-end md:justify-between ${ready ? "opacity-100" : "translate-y-4 opacity-0"}`}>
            <p className="max-w-[27rem] text-[17px] leading-snug text-bone/80">
              Truce holds the payment while the work gets done. If you fall out, you each seal the deal you could live
              with. The contract finds one that fits both, and neither of you sees the other&rsquo;s limit.
            </p>
            <div className="flex flex-wrap gap-3">
              <Pill href="/duel" title="Real encryption on testnet. No wallet needed">
                <LockKey weight="bold" size={17} /> Play a live round
              </Pill>
              <Pill href="/app/new" look="line">
                Open a deal <ArrowRight weight="bold" size={17} />
              </Pill>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
