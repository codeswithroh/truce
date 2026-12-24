"use client";

import { useRef } from "react";
import { ArcText } from "./arc-text";
import { STUDY_LINK } from "./links";
import { useScrollScene } from "./stage-context";

const START = 0.7;

export function Problem() {
  const rootRef = useRef<HTMLElement>(null);

  useScrollScene(rootRef, (timeline, state, root) => {
    const counter = { value: START };
    const figure = root.querySelector("[data-figure]")!;
    const bar = root.querySelector("[data-bar]")!;
    const quote = root.querySelectorAll("[data-word]");
    timeline
      .fromTo(state, { hands: 1 }, { hands: 0, duration: 0.2 }, 0)
      .fromTo(quote, { opacity: 0.16 }, { opacity: 1, stagger: 0.035, duration: 0.05 }, 0.12)
      .fromTo(
        counter,
        { value: START },
        {
          value: 0,
          duration: 0.32,
          onUpdate: () => {
            figure.textContent = counter.value.toFixed(2);
          },
        },
        0.5,
      )
      .fromTo(bar, { scaleX: 1 }, { scaleX: 0, duration: 0.32 }, 0.5)
      .to({}, { duration: 0.18 }, 0.82);
  }, { start: "top 70%" });

  return (
    <section ref={rootRef} className="relative -mt-[30svh] h-[280svh]">
      <div className="sticky top-0 flex h-svh flex-col items-center justify-center gap-[7svh] px-5 text-center">
        <ArcText lines={["Say your limit out loud", "and it becomes the price."]} className="text-[clamp(2.1rem,5.4vw,5.2rem)]" />
        <p className="text-2xl font-[560] tracking-tight sm:text-3xl">
          {"“I could go as low as $2,700.”".split(" ").map((word, index) => (
            <span key={index} data-word>
              {word}{" "}
            </span>
          ))}
        </p>
        <div className="w-full max-w-3xl">
          <div className="flex items-end justify-between gap-6 text-left">
            <span data-figure className="display text-[clamp(4.5rem,13vw,11rem)] text-client">
              0.70
            </span>
            <p className="max-w-[17rem] pb-3 text-[15px] leading-snug text-bone/70">
              Share of the gain a negotiator kept before and after one sentence gave its limit away, in{" "}
              <a className="underline decoration-bone/40 underline-offset-3 hover:text-client" href={STUDY_LINK}>
                a benchmark of 1,764 scenarios
              </a>
              .
            </p>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bone/12">
            <div data-bar className="h-full origin-left rounded-full bg-client" />
          </div>
        </div>
      </div>
    </section>
  );
}
