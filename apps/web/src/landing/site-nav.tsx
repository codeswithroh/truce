"use client";

import { useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Wordmark } from "@/components/mark";
import { REPOSITORY } from "./links";

const LINKS = [
  { href: "#round", label: "Try a round" },
  { href: "#strangers", label: "What leaks" },
  { href: "#access", label: "Who sees what" },
  { href: REPOSITORY, label: "Code" },
];

export function SiteNav({ onPaper }: { onPaper: boolean }) {
  const [away, setAway] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (current) => {
    const change = current - (scrollY.getPrevious() ?? 0);
    if (Math.abs(change) > 2) setAway(change > 0 && current > 240);
  });

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 flex items-center justify-between px-5 py-4 transition duration-500 ease-settle sm:px-8 ${away ? "-translate-y-full" : ""} ${
        onPaper ? "text-ink" : "text-bone"
      }`}
    >
      <Link href="/" aria-label="Truce home">
        <Wordmark />
      </Link>
      <nav className="hidden gap-7 text-sm font-[540] md:flex">
        {LINKS.map(({ href, label }) => (
          <a key={href} href={href} className="opacity-70 transition-opacity hover:opacity-100">
            {label}
          </a>
        ))}
      </nav>
      <Link
        href="/app"
        className={`rounded-full px-4 py-2 text-sm font-[620] transition-colors duration-500 hover:bg-client hover:text-ink ${
          onPaper ? "bg-ink text-bone" : "bg-bone text-ink"
        }`}
      >
        Open app
      </Link>
    </header>
  );
}
