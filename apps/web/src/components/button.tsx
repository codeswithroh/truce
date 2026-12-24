"use client";

import { CircleNotch, type Icon } from "@phosphor-icons/react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Tip } from "./tip";

const LOOKS = {
  main: "bg-client text-ink hover:bg-bone",
  cool: "bg-freelancer text-ink hover:bg-bone",
  bone: "bg-bone text-ink hover:bg-client",
  quiet: "bg-bone/10 text-bone hover:bg-bone/20",
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: keyof typeof LOOKS;
  icon?: Icon;
  busy?: boolean;
  tip?: string;
  tipSide?: "top" | "bottom";
  children?: ReactNode;
}

export function Button({ look = "bone", icon: Icon, busy, tip, tipSide, children, className = "", disabled, ...rest }: ButtonProps) {
  const button = (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy}
      aria-label={children ? undefined : tip}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-full text-[15px] font-[620] whitespace-nowrap transition duration-200 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 ${
        children ? "px-5" : "w-11"
      } ${LOOKS[look]} ${className}`}
      {...rest}
    >
      {busy ? <CircleNotch size={18} weight="bold" className="animate-spin" /> : Icon && <Icon size={18} weight="bold" />}
      {children}
    </button>
  );
  return tip ? (
    <Tip text={tip} side={tipSide} className={className.includes("w-full") ? "w-full" : ""}>
      {button}
    </Tip>
  ) : (
    button
  );
}
