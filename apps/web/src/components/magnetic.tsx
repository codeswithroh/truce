"use client";

import { motion, useSpring } from "motion/react";
import type { PointerEvent, ReactNode } from "react";

const SPRING = { stiffness: 260, damping: 18, mass: 0.5 };

export function Magnetic({ children, strength = 0.28 }: { children: ReactNode; strength?: number }) {
  const x = useSpring(0, SPRING);
  const y = useSpring(0, SPRING);

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - box.left - box.width / 2) * strength);
    y.set((event.clientY - box.top - box.height / 2) * strength);
  };

  const settle = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div className="inline-block" style={{ x, y }} onPointerMove={follow} onPointerLeave={settle}>
      {children}
    </motion.div>
  );
}
