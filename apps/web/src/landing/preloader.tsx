"use client";

import { AnimatePresence, motion } from "motion/react";

export function Preloader({ progress, done }: { progress: number; done: boolean }) {
  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-50"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          role="status"
          aria-label="Loading Truce"
        >
          <span className="display absolute right-6 bottom-5 text-7xl sm:right-10 sm:text-8xl">
            {Math.round(progress * 100)}%
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
