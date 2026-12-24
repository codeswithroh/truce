"use client";

import { AnimatePresence, motion } from "motion/react";
import { LOGO, MARK_BOX } from "@/lib/logo";

const APART = 13;
const settle = { type: "spring", stiffness: 90, damping: 18 } as const;

const HALVES = [
  { path: LOGO.left, tone: "var(--color-client)", side: -1 },
  { path: LOGO.right, tone: "var(--color-freelancer)", side: 1 },
];

export function Preloader({ progress, done }: { progress: number; done: boolean }) {
  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-50 grid place-items-center"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          role="status"
          aria-label="Loading Truce"
        >
          <svg viewBox={MARK_BOX} className="h-20 overflow-visible sm:h-24" aria-hidden="true">
            {HALVES.map(({ path, tone, side }) => (
              <motion.path
                key={side}
                d={path}
                fill={tone}
                initial={{ x: side * APART, y: side * -APART * 0.4 }}
                animate={{ x: side * APART * (1 - progress), y: side * -APART * 0.4 * (1 - progress) }}
                transition={settle}
              />
            ))}
          </svg>
          <span className="display absolute right-6 bottom-5 text-7xl sm:right-10 sm:text-8xl">
            {Math.round(progress * 100)}%
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
