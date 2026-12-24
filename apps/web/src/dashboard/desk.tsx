"use client";

import { isClosed, isDisputed, roleOf, type Deal, type Role } from "@truce/sdk";
import { Plus } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DitherSpheres } from "@/components/dither-spheres";
import { Skeleton } from "@/components/skeleton";
import { useClock } from "@/session/use-clock";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";
import { DealAmount } from "./amount";
import { Countdown } from "./countdown";
import { needsRole, nextStep, spherePose, statusLine, TRACK, trackPosition } from "./deal-view";
import { useBrief } from "./use-deal";

type Filter = "all" | "mine" | "disputed" | "closed";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "mine", label: "My move" },
  { id: "disputed", label: "Disputed" },
  { id: "closed", label: "Closed" },
];

const headline = (count: number) =>
  count === 0 ? "Nothing waits on you." : count === 1 ? "One deal needs you." : `${count} deals need you.`;

export function Desk() {
  const { gateway } = useSession();
  const now = useClock();
  const [filter, setFilter] = useState<Filter>("all");
  const { data: deals, loading } = useQuery("deals", (source) => source.listDeals());

  const rows = useMemo(
    () =>
      (deals ?? [])
        .map((deal) => ({ deal, role: roleOf(deal, gateway!.account) }))
        .map((row) => ({ ...row, urgent: needsRole(row.deal, row.role, now) }))
        .sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.deal.id - a.deal.id),
    [deals, gateway, now],
  );

  const passes: Record<Filter, (row: (typeof rows)[number]) => boolean> = {
    all: () => true,
    mine: ({ urgent }) => urgent,
    disputed: ({ deal }) => isDisputed(deal.status),
    closed: ({ deal }) => isClosed(deal.status),
  };
  const visible = rows.filter(passes[filter]);
  const counts = Object.fromEntries(FILTERS.map(({ id }) => [id, rows.filter(passes[id]).length])) as Record<Filter, number>;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5 pt-6 pb-7">
        {loading ? (
          <Skeleton className="h-14 w-96 max-w-full" />
        ) : (
          <h1 className="display text-[clamp(2.2rem,5vw,4.2rem)]">{headline(counts.mine)}</h1>
        )}
        <div className="flex gap-1.5 overflow-x-auto" role="group" aria-label="Filter deals">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`h-10 rounded-full px-4 text-sm font-[620] whitespace-nowrap transition ${
                filter === id ? "bg-bone text-ink" : "bg-bone/8 text-bone/70 hover:bg-bone/16"
              }`}
            >
              {label} <span className="opacity-55">{loading ? "" : counts[id]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {loading && [0, 1, 2].map((slot) => <Skeleton key={slot} className="h-[25rem] rounded-[28px]" />)}
        <AnimatePresence mode="popLayout">
          {visible.map(({ deal, role, urgent }, index) => (
            <motion.div
              key={deal.id}
              layout
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 280, damping: 30, delay: index * 0.045 }}
            >
              <DealCard deal={deal} role={role} urgent={urgent} now={now} />
            </motion.div>
          ))}
        </AnimatePresence>
        {!loading && (
          <Link
            href="/app/new"
            className="group grid min-h-60 place-items-center rounded-[28px] border-2 border-dashed border-bone/18 text-bone/65 transition hover:border-client hover:text-client"
          >
            <span className="flex flex-col items-center gap-3 font-[620]">
              <Plus size={36} weight="light" className="transition-transform duration-500 ease-settle group-hover:rotate-90" />
              Open a deal
            </span>
          </Link>
        )}
      </div>
    </>
  );
}

function DealCard({ deal, role, urgent, now }: { deal: Deal; role: Role; urgent: boolean; now: number }) {
  const { data: brief, loading } = useBrief(deal, role);
  const step = trackPosition(deal);
  return (
    <Link
      href={`/app/deal/${deal.id}`}
      className={`group flex h-[25rem] flex-col overflow-hidden rounded-[28px] bg-coal p-6 transition duration-300 ease-settle hover:-translate-y-1.5 hover:bg-soot ${
        urgent ? "ring-2 ring-client" : "ring-1 ring-bone/8"
      }`}
    >
      <span className="flex items-start justify-between gap-4">
        <span className="min-w-0">
          {loading ? (
            <Skeleton className="h-7 w-44" />
          ) : (
            <span className="block truncate text-xl font-[660] tracking-tight">{brief?.title ?? "Sealed brief"}</span>
          )}
          <span className="mt-1 block text-sm text-bone/60">{statusLine(deal)}</span>
        </span>
        <span className="text-lg font-[660]" onClick={(event) => event.preventDefault()}>
          <DealAmount deal={deal} readable={role === "client" || role === "freelancer"} />
        </span>
      </span>
      <DitherSpheres
        pose={spherePose(deal)}
        cell={3}
        className="my-auto h-40 transition-transform duration-700 ease-settle group-hover:scale-[1.06]"
      />
      <span className="flex items-center justify-between gap-3">
        <span className={`text-[15px] font-[600] ${urgent ? "text-client" : "text-bone/75"}`}>{nextStep(deal, role, now)}</span>
        <Countdown deal={deal} now={now} size={30} />
      </span>
      <span className="mt-4 flex gap-1.5" aria-label={`Stage: ${TRACK[step]}`}>
        {TRACK.map((label, index) => (
          <span
            key={label}
            title={label}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              index > step ? "bg-bone/12" : isDisputed(deal.status) && index === 2 ? "bg-client" : "bg-bone"
            }`}
          />
        ))}
      </span>
    </Link>
  );
}
