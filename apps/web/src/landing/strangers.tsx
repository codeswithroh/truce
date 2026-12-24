"use client";

import { ArrowUpRight } from "@phosphor-icons/react";
import { useRef, type PointerEvent } from "react";
import { BreakInButton } from "@/components/break-in";
import { PROOF_DEAL } from "@/lib/testnet-proof";
import { ArcText } from "./arc-text";
import { CONTRACT_LINK } from "./links";
import { useScrollScene, useStage } from "./stage-context";

export function Strangers() {
  const rootRef = useRef<HTMLElement>(null);
  const stage = useStage();

  useScrollScene(
    rootRef,
    (timeline, state, root) => {
      timeline
        .fromTo(state, { fan: 0 }, { fan: 1, duration: 0.24 }, 0.06)
        .fromTo(state, { scatter: 0 }, { scatter: 1, duration: 0.26 }, 0.4)
        .fromTo(state, { spin: 0 }, { spin: 1, duration: 0.62 }, 0.38)
        .fromTo(root.querySelector("[data-note]"), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.1 }, 0.62)
        .to(state, { fan: 0, duration: 0.1 }, 0.94);
    },
    { start: "top 70%", end: "bottom 30%" },
  );

  const spin = (event: PointerEvent) => {
    if (stage && event.buttons === 1) stage.drag += event.movementX * 0.006;
  };

  return (
    <section ref={rootRef} id="strangers" className="relative h-[420svh]">
      <div className="grab sticky top-0 h-svh select-none px-5 text-center" onPointerMove={spin} title="Drag to spin">
        <div className="absolute inset-x-5 top-[11svh]">
          <ArcText lines={["Here’s what the chain shows."]} className="text-[clamp(2rem,5vw,4.6rem)]" />
        </div>
        <div data-note className="absolute inset-x-5 bottom-[13svh] mx-auto max-w-xl rounded-[28px] bg-ink/85 p-6 text-[16px] leading-snug text-bone/85 opacity-0 backdrop-blur-md">
          These are the stored values from deal {PROOF_DEAL.id} on BSC testnet. It settled for {PROOF_DEAL.settledFor}. Only the
          two parties can open that amount. Go on, try it.{" "}
          <a
            href={CONTRACT_LINK}
            className="inline-flex items-center gap-1 font-[620] text-client hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            Look it up <ArrowUpRight weight="bold" size={14} />
          </a>
          <BreakInButton dealId={PROOF_DEAL.id} className="mt-5" />
        </div>
      </div>
    </section>
  );
}
