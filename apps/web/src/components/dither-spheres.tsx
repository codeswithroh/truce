"use client";

import { useEffect, useRef } from "react";
import { COLORS } from "@/lib/brand";

export interface SpherePose {
  distance: number;
  client: number;
  freelancer: number;
  restless: number;
}

interface DitherSpheresProps {
  pose: SpherePose;
  cell?: number;
  className?: string;
  lively?: boolean;
}

const FRAME_MS = 70;
const SPRING = 0.14;

const rgb = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
const CLIENT = rgb(COLORS.client);
const FREELANCER = rgb(COLORS.freelancer);
const SHARED = rgb(COLORS.bone);

const shade = (x: number, y: number, radius: number) => {
  const reach = (x * x + y * y) / (radius * radius);
  if (reach >= 1) return 0;
  const z = Math.sqrt(1 - reach);
  return Math.max(0.05, (-x / radius) * 0.38 + (-y / radius) * 0.55 + z * 0.62);
};

export function DitherSpheres({ pose, cell = 3, className = "", lively = true }: DitherSpheresProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useRef(pose);
  const wake = useRef<() => void>(() => undefined);

  useEffect(() => {
    target.current = pose;
    wake.current();
  }, [pose.distance, pose.client, pose.freelancer, pose.restless]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d")!;
    const current: SpherePose = { distance: 2.6, client: 0, freelancer: 0, restless: 0 };
    let image = context.createImageData(1, 1);
    let grain = new Float32Array(1);
    let frame = 0;
    let last = 0;
    let tick = 0;

    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth / cell));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight / cell));
      image = context.createImageData(canvas.width, canvas.height);
      grain = Float32Array.from({ length: canvas.width * canvas.height }, Math.random);
      wake.current();
    };

    const paint = () => {
      const { width, height } = canvas;
      const radius = Math.min(height * 0.46, width * 0.235);
      const sway = Math.sin(tick * 0.9) * current.restless * 0.05;
      const offset = (current.distance / 2 + sway) * radius;
      const middle = width / 2;
      for (let index = 0; index < grain.length; index += 1) {
        const x = (index % width) - middle;
        const y = Math.floor(index / width) - height / 2;
        const left = shade(x + offset, y, radius) * current.client;
        const right = shade(x - offset, y, radius) * current.freelancer;
        const strength = Math.max(left, right);
        const flicker = current.restless * 0.3 * Math.random();
        const lit = strength > 0 && grain[index]! * (1 - flicker) + flicker * 0.6 < strength * 1.08;
        const color = left > 0 && right > 0 ? SHARED : left > right ? CLIENT : FREELANCER;
        const at = index * 4;
        image.data[at] = color[0];
        image.data[at + 1] = color[1];
        image.data[at + 2] = color[2];
        image.data[at + 3] = lit ? 255 : 0;
      }
      context.putImageData(image, 0, 0);
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      tick += 0.12;
      let motion = 0;
      (Object.keys(current) as (keyof SpherePose)[]).forEach((key) => {
        const step = (target.current[key] - current[key]) * SPRING * 1.6;
        current[key] += step;
        motion += Math.abs(step);
      });
      paint();
      if (motion < 0.002 && !(lively && current.restless > 0.05)) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    wake.current = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      wake.current = () => undefined;
      observer.disconnect();
    };
  }, [cell, lively]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`w-full [image-rendering:pixelated] ${className}`} />;
}
