"use client";

import { useRef } from "react";
import { ArcText } from "./arc-text";
import { useScrollScene } from "./stage-context";

const STEPS = [
  "The client writes the most they’d pay for each ending. The freelancer writes the least they’d take.",
  "Numbers are encrypted in the browser. The contract compares all six while they stay encrypted.",
  "One ending comes out. The amount goes to the two people it belongs to.",
];

export function Sealing() {
  const rootRef = useRef<HTMLElement>(null);

  useScrollScene(
    rootRef,
    (timeline, state, root) => {
      const steps = root.querySelectorAll("[data-step]");
      const show = (index: number, at: number, until: number) =>
        timeline
          .fromTo(steps[index]!, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.05 }, at)
          .to(steps[index]!, { opacity: 0, y: -24, duration: 0.05 }, until);
      timeline
        .fromTo(state, { arrive: 0 }, { arrive: 1, duration: 0.24 }, 0)
        .fromTo(state, { seal: 0 }, { seal: 1, duration: 0.14 }, 0.3)
        .fromTo(state, { sink: 1 }, { sink: 0, duration: 0.14 }, 0.34)
        .fromTo(root.querySelector("[data-title]"), { opacity: 1, y: 0 }, { opacity: 0, y: 50, duration: 0.08 }, 0.34)
        .fromTo(state, { drop: 0 }, { drop: 1, duration: 0.18 }, 0.46)
        .fromTo(state, { lid: 1 }, { lid: 0, duration: 0.06 }, 0.63)
        .fromTo(state, { heat: 0 }, { heat: 1, duration: 0.07 }, 0.66)
        .to(state, { lid: 1, duration: 0.05 }, 0.76)
        .to(state, { heat: 0.35, duration: 0.06 }, 0.78)
        .fromTo(state, { verdict: 0 }, { verdict: 1, duration: 0.1 }, 0.74)
        .to(state, { sink: 1, duration: 0.07 }, 0.95)
        .set(state, { arrive: 0, heat: 0 }, 1.02);
      show(0, 0.12, 0.34);
      show(1, 0.42, 0.7);
      show(2, 0.75, 0.86);
    },
    { start: "top 60%", end: "bottom 15%" },
  );

  return (
    <section ref={rootRef} className="relative h-[480svh]">
      <div className="sticky top-0 h-svh px-5 text-center">
        <div data-title className="absolute inset-x-5 top-[54%]">
          <ArcText lines={["Three ways out.", "One sealed number for each."]} className="text-[clamp(2rem,5vw,4.8rem)]" />
        </div>
        {STEPS.map((step) => (
          <p
            key={step}
            data-step
            className="absolute inset-x-5 bottom-[13svh] mx-auto max-w-xl text-lg leading-snug text-bone/85 opacity-0"
          >
            {step}
          </p>
        ))}
      </div>
    </section>
  );
}
