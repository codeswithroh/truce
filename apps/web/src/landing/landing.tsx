"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "@phosphor-icons/react";
import Lenis from "lenis";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Mark } from "@/components/mark";
import type { Stage } from "@/scene/stage";
import { Access } from "./access";
import { Finale } from "./finale";
import { Hero } from "./hero";
import { Preloader } from "./preloader";
import { Problem } from "./problem";
import { Sealing } from "./sealing";
import { Simulator } from "./simulator";
import { SiteNav } from "./site-nav";
import { StageContext } from "./stage-context";
import { Strangers } from "./strangers";

gsap.registerPlugin(ScrollTrigger);

const INTRO_SECONDS = 2.2;

const useSmoothScroll = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    const lenis = new Lenis({ lerp: 0.11, anchors: true });
    const tick = (time: number) => lenis.raf(time * 1000);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    ScrollTrigger.refresh();
    const linked = document.getElementById(window.location.hash.slice(1));
    if (linked) lenis.scrollTo(linked, { immediate: true, force: true });
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [enabled]);
};

const useStageSetup = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let active = true;
    let current: Stage | null = null;
    const resize = () => {
      current?.resize(window.innerWidth, window.innerHeight);
    };
    const point = (event: PointerEvent) => {
      if (!current) return;
      current.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      current.pointer.y = 1 - (event.clientY / window.innerHeight) * 2;
    };
    const setup = async () => {
      const { Stage: StageClass } = await import("@/scene/stage");
      if (!active) return;
      current = new StageClass(canvasRef.current!);
      await current.load((value) => active && setProgress(value));
      if (!active) return;
      resize();
      current.warm();
      current.start();
      setStage(current);
      gsap.to(current.state, { reveal: 1, duration: INTRO_SECONDS, delay: 0.35, ease: "power2.inOut" });
    };
    void setup();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", point, { passive: true });
    return () => {
      active = false;
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", point);
      current?.dispose();
    };
  }, []);

  return { canvasRef, stage, progress };
};

const usePaper = (stage: Stage | null) => {
  const [onPaper, setOnPaper] = useState(false);
  useEffect(() => {
    if (!stage) return;
    const triggers = gsap.utils.toArray<HTMLElement>("[data-paper]").map((trigger) =>
      ScrollTrigger.create({ trigger, start: "top 40px", end: "bottom 40px", onToggle: (self) => setOnPaper(self.isActive) }),
    );
    return () => triggers.forEach((trigger) => trigger.kill());
  }, [stage]);
  return onPaper;
};

function Overlay({ stage }: { stage: Stage | null }) {
  const onPaper = usePaper(stage);
  return (
    <>
      <SiteNav onPaper={onPaper} />
      <StickyCta hidden={onPaper} />
    </>
  );
}

function StickyCta({ hidden }: { hidden: boolean }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const trigger = ScrollTrigger.create({
      start: () => window.innerHeight * 0.8,
      end: () => ScrollTrigger.maxScroll(window) - window.innerHeight * 1.2,
      onToggle: (self) => setShown(self.isActive),
    });
    return () => trigger.kill();
  }, []);
  return (
    <AnimatePresence>
      {shown && !hidden && (
        <motion.div
          className="fixed inset-x-0 bottom-5 z-40 mx-auto w-fit"
          initial={{ y: 90 }}
          animate={{ y: 0 }}
          exit={{ y: 90 }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
        >
          <Link
            href="/app/new"
            className="group flex items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-4 text-[15px] font-[620] text-bone ring-1 ring-bone/20"
          >
            <Mark className="h-5 transition-transform duration-500 ease-settle group-hover:scale-125" />
            <span className="flex h-10 items-center gap-2 rounded-full bg-bone px-5 text-ink transition-colors group-hover:bg-client">
              Open a deal <ArrowRight weight="bold" size={16} />
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Landing() {
  const { canvasRef, stage, progress } = useStageSetup();
  const ready = stage !== null;
  useSmoothScroll(ready);

  return (
    <StageContext value={stage}>
      <canvas ref={canvasRef} className="fixed inset-0 h-svh w-full" aria-hidden="true" />
      <Preloader progress={progress} done={ready} />
      <main className={`relative ${ready ? "" : "h-svh overflow-hidden"}`}>
        <Hero ready={ready} />
        <Problem />
        <Sealing />
        <Simulator />
        <Strangers />
        <Access />
        <Finale />
      </main>
      <Overlay stage={stage} />
    </StageContext>
  );
}
