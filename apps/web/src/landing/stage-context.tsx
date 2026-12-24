"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createContext, useContext, useEffect, type RefObject } from "react";
import type { Stage, StageState } from "@/scene/stage";

export const StageContext = createContext<Stage | null>(null);

type Direct = (timeline: gsap.core.Timeline, state: StageState, root: HTMLElement) => void;

export function useScrollScene(
  rootRef: RefObject<HTMLElement | null>,
  direct: Direct,
  trigger: Omit<ScrollTrigger.Vars, "trigger"> = {},
) {
  const stage = useContext(StageContext);

  useEffect(() => {
    if (!stage || !rootRef.current) return;
    const root = rootRef.current;
    const context = gsap.context(() => {
      const timeline = gsap.timeline({
        defaults: { ease: "none", immediateRender: false },
        scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: 0.6, ...trigger },
      });
      direct(timeline, stage.state, root);
    }, root);
    return () => context.revert();
  }, [stage]);
}

export const useStage = () => useContext(StageContext);
