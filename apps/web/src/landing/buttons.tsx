import Link from "next/link";
import type { ReactNode } from "react";
import { Magnetic } from "@/components/magnetic";

const LOOKS = {
  solid: "bg-bone text-ink hover:bg-client",
  dark: "bg-ink text-bone hover:bg-client hover:text-ink",
  line: "text-bone ring-1 ring-inset ring-bone/30 hover:bg-bone/10",
} as const;

interface PillProps {
  href: string;
  look?: keyof typeof LOOKS;
  title?: string;
  children: ReactNode;
}

export function Pill({ href, look = "solid", title, children }: PillProps) {
  return (
    <Magnetic>
      <Link
        href={href}
        title={title}
        className={`inline-flex h-12 items-center gap-2.5 rounded-full px-6 text-[15px] font-[620] transition-colors duration-300 ${LOOKS[look]}`}
      >
        {children}
      </Link>
    </Magnetic>
  );
}
