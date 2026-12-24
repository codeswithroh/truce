"use client";

import { useEffect, useState } from "react";
import { Tip } from "@/components/tip";
import { Skeleton } from "@/components/skeleton";

export function DuelCount({ refreshKey }: { refreshKey: number | null }) {
  const [count, setCount] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    import("@truce/sdk/web")
      .then(({ countDuels }) => countDuels())
      .then(
        (value) => active && setCount(value),
        () => active && setMissing(true),
      );
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (missing) return null;
  return (
    <Tip text="Counted by the contract. It includes our own test runs">
      <span className="flex items-center gap-2 rounded-full bg-bone/10 px-4 py-2.5 text-sm font-[600]">
        {count === null ? <Skeleton className="h-4 w-24 rounded-full" /> : `${count} played on testnet`}
      </span>
    </Tip>
  );
}
