"use client";

import { useEffect, useRef } from "react";

const CELL = 3;
const FRAME_MS = 90;
const REVEAL_MS = 650;

interface SealedProps {
  value: string | null;
  className?: string;
  label?: string;
}

export function Sealed({ value, className = "", label = "Sealed value" }: SealedProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const open = value !== null;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d")!;
    const color = getComputedStyle(canvas).color;
    const columns = Math.max(1, Math.ceil(canvas.clientWidth / CELL));
    const rows = Math.max(1, Math.ceil(canvas.clientHeight / CELL));
    canvas.width = columns;
    canvas.height = rows;
    const thresholds = Float32Array.from({ length: columns * rows }, Math.random);
    const startedAt = performance.now();
    let frame = 0;
    let last = 0;
    let inView = false;
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry!.isIntersecting;
    });
    observer.observe(canvas);

    const draw = (now: number) => {
      const progress = Math.min((now - startedAt) / REVEAL_MS, 1);
      const coverage = open ? 1 - progress : 1;
      if (open || (inView && now - last > FRAME_MS)) {
        last = now;
        context.clearRect(0, 0, columns, rows);
        context.fillStyle = color;
        thresholds.forEach((threshold, index) => {
          if (threshold > coverage || Math.random() > 0.46) return;
          context.fillRect(index % columns, Math.floor(index / columns), 1, 1);
        });
      }
      if (open && progress === 1) return;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [open]);

  return (
    <span className={`relative inline-block ${className}`} aria-label={open ? value : label} role="text">
      <span className={`transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`} aria-hidden="true">
        {value ?? "$0,000"}
      </span>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 inset-y-[12%] h-[76%] w-full rounded-[0.12em] [image-rendering:pixelated]"
      />
    </span>
  );
}
