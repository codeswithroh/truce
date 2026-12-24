"use client";

import { ClockCounterClockwise, LockKey } from "@phosphor-icons/react";
import { formatUsdc, fromUsdc, toUsdc, type Deal, type Limits, type Role } from "@truce/sdk";
import { useState } from "react";
import { Button } from "@/components/button";
import { Skeleton } from "@/components/skeleton";
import { ENDING_COPY, ENDING_ORDER } from "@/lib/endings";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";

const NOTCHES = 84;
const OPENING: Record<"client" | "freelancer", readonly number[]> = {
  client: [0.45, 0.2, 0.6],
  freelancer: [0.7, 0.3, 0.8],
};

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

const niceStep = (total: number) => {
  const rough = total / NOTCHES;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const multiple = [1, 2, 5, 10].find((candidate) => candidate * magnitude >= rough) ?? 10;
  return Math.max(multiple * magnitude, 0.01);
};

export function SealForm({ deal, role }: { deal: Deal; role: Extract<Role, "client" | "freelancer"> }) {
  const { run, pending, mode } = useSession();
  const { data: pot, error } = useQuery(`deal:${deal.id}:pot:${deal.status}:${deal.round}`, (gateway) =>
    gateway.readAmount(deal.id, "pot"),
  );
  const [edits, setEdits] = useState<Record<number, number>>({});
  const [recalling, setRecalling] = useState(false);

  if (error) return <p className="text-client">{error}</p>;
  if (pot === undefined) return <SealSkeleton signing={mode === "chain"} />;

  const total = fromUsdc(pot);
  const step = niceStep(total);
  const values = ENDING_ORDER.map((_, index) => edits[index] ?? Math.min(total, roundTo(total * OPENING[role][index]!, step)));
  const isClient = role === "client";

  const recall = async () => {
    setRecalling(true);
    const last = await run("recall", (gateway) => gateway.readOwnLimits(deal.id));
    if (last) setEdits(Object.fromEntries(last.map((limit, index) => [index, fromUsdc(limit)])));
    setRecalling(false);
  };

  const seal = () =>
    run(
      "seal",
      (gateway) => gateway.sealLimits(deal.id, values.map((value) => toUsdc(value.toFixed(2))) as unknown as Limits),
      "Sealed. Only you can open those numbers.",
    );

  return (
    <div>
      <div className="grid gap-3 lg:grid-cols-3">
        {ENDING_ORDER.map((ending, index) => {
          const { icon: Icon, title, client, freelancer } = ENDING_COPY[ending];
          const value = values[index]!;
          return (
            <label key={ending} className="block rounded-3xl bg-bone/7 p-5 transition focus-within:bg-bone/12 hover:bg-bone/10">
              <span className="flex items-center gap-2.5">
                <Icon size={26} weight="duotone" className={isClient ? "text-client" : "text-freelancer"} />
                <span className="font-[640]">{title}</span>
              </span>
              <span className="display mt-4 block text-[2.6rem] tabular-nums">{formatUsdc(toUsdc(value.toFixed(2)))}</span>
              <span className="mt-1 block text-sm text-bone/60">{isClient ? client : freelancer}</span>
              <input
                type="range"
                min={0}
                max={Math.ceil(total / step) * step}
                step={step}
                value={value}
                aria-label={`${isClient ? client : freelancer}. ${title}`}
                onChange={(event) => setEdits({ ...edits, [index]: Math.min(total, Number(event.target.value)) })}
                className="limit-range mt-3"
                style={
                  {
                    "--fill": `${(value / total) * 100}%`,
                    "--tone": isClient ? "var(--color-client)" : "var(--color-freelancer)",
                  } as React.CSSProperties
                }
              />
            </label>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button look={isClient ? "main" : "cool"} icon={LockKey} busy={pending === "seal"} onClick={seal} className="h-13 px-7">
          {pending === "seal" ? (mode === "chain" ? "Encrypting, then check your wallet" : "Sealing") : "Seal all three"}
        </Button>
        {deal.round > 1 && (
          <Button look="quiet" icon={ClockCounterClockwise} busy={recalling} onClick={recall} tip="Only you can open these" tipSide="top">
            Start from last round’s numbers
          </Button>
        )}
        <p className="text-sm text-bone/60">
          {isClient ? "$0 means you’d only accept that ending for free." : "The full amount means you’d only accept that ending on full pay."}
        </p>
      </div>
    </div>
  );
}

function SealSkeleton({ signing }: { signing: boolean }) {
  return (
    <div>
      <div className="grid gap-3 lg:grid-cols-3">
        {ENDING_ORDER.map((ending) => (
          <Skeleton key={ending} className="h-52 rounded-3xl" />
        ))}
      </div>
      {signing && <p className="mt-4 text-sm text-bone/65">Sign in your wallet to open the deal amount. It costs no gas.</p>}
    </div>
  );
}
