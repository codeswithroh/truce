"use client";

import { useEffect, useRef } from "react";
import { rgb } from "@/lib/brand";

const CELL = 4;

const pixelColor = (hex: string) => {
  const [red, green, blue] = rgb(hex);
  return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
};

interface DitherEdgeProps {
  color: string;
  direction: "up" | "down";
}

export function DitherEdge({ color, direction }: DitherEdgeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const paint = () => {
      const columns = Math.ceil(canvas.clientWidth / CELL);
      const rows = Math.ceil(canvas.clientHeight / CELL);
      canvas.width = columns;
      canvas.height = rows;
      const context = canvas.getContext("2d")!;
      const image = context.createImageData(columns, rows);
      const pixels = new Uint32Array(image.data.buffer);
      const ink = pixelColor(color);
      for (let row = 0; row < rows; row += 1) {
        const depth = (row + 0.5) / rows;
        const density = (direction === "up" ? depth : 1 - depth) ** 1.7;
        for (let column = 0; column < columns; column += 1) {
          if (Math.random() < density) pixels[row * columns + column] = ink;
        }
      }
      context.putImageData(image, 0, 0);
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [color, direction]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 h-[34vh] w-full [image-rendering:pixelated] ${
        direction === "up" ? "bottom-full translate-y-px" : "top-full -translate-y-px"
      }`}
    />
  );
}
