"use client";

import { useRef, useState } from "react";
import type { Icon } from "@phosphor-icons/react";
import { CircleNotch } from "@phosphor-icons/react";
import { Tip } from "@/components/tip";

const HOLD_MS = 900;

interface HoldButtonProps {
  children: string;
  icon: Icon;
  tip: string;
  busy: boolean;
  onDone(): void;
}

export function HoldButton({ children, icon: Icon, tip, busy, onDone }: HoldButtonProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(0);

  const begin = () => {
    if (busy || holding) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      setHolding(false);
      onDone();
    }, HOLD_MS);
  };
  const cancel = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };

  return (
    <Tip text={tip} side="top">
      <button
        type="button"
        aria-busy={busy}
        onPointerDown={begin}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && !event.repeat && begin()}
        onKeyUp={cancel}
        onContextMenu={(event) => event.preventDefault()}
        className="relative inline-flex h-12 touch-none items-center gap-2 overflow-hidden rounded-full bg-bone px-6 font-[640] text-ink select-none"
      >
        <span
          className="absolute inset-0 origin-left bg-freelancer"
          style={{
            transform: `scaleX(${holding ? 1 : 0})`,
            transition: `transform ${holding ? HOLD_MS : 220}ms linear`,
          }}
        />
        <span className="relative flex items-center gap-2">
          {busy ? <CircleNotch size={19} weight="bold" className="animate-spin" /> : <Icon size={19} weight="bold" />}
          {holding ? "Keep holding" : children}
        </span>
      </button>
    </Tip>
  );
}
