import type { ReactNode } from "react";

interface TipProps {
  text: string;
  children: ReactNode;
  side?: "top" | "bottom";
  className?: string;
}

export function Tip({ text, children, side = "bottom", className = "" }: TipProps) {
  return (
    <span className={`group/tip relative inline-flex ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-50 w-max max-w-60 -translate-x-1/2 scale-95 rounded-xl bg-bone px-3 py-2 text-center text-[13px] leading-snug font-[560] text-ink opacity-0 shadow-xl transition duration-200 ease-settle group-hover/tip:scale-100 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-has-focus-visible/tip:scale-100 group-has-focus-visible/tip:opacity-100 ${
          side === "top" ? "bottom-full mb-2" : "top-full mt-2"
        }`}
      >
        {text}
      </span>
    </span>
  );
}
