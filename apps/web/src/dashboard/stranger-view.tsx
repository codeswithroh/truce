"use client";

import { Binoculars, X } from "@phosphor-icons/react";
import { formatUsdc, type Deal } from "@truce/sdk";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import { BreakInButton } from "@/components/break-in";
import { Button } from "@/components/button";
import { Skeleton } from "@/components/skeleton";
import { useQuery } from "@/session/use-query";
import { shortAddress, statusLine } from "./deal-view";

const date = (seconds: number) => new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const publicFacts = (deal: Deal): [string, string][] => [
  ["Client", shortAddress(deal.client)],
  ["Freelancer", deal.freelancer ? shortAddress(deal.freelancer) : "Nobody yet"],
  ["Arbiter", shortAddress(deal.terms.arbiter)],
  ["Where it stands", statusLine(deal)],
  ["Opened", date(deal.history[0]!.at)],
  ["Arbiter’s fee", formatUsdc(deal.terms.arbiterFee)],
  ["Sealed notes", String(deal.notes.length)],
];

export function StrangerView({ deal }: { deal: Deal }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const show = () => {
    dialogRef.current?.showModal();
    setOpen(true);
  };
  return (
    <>
      <button
        type="button"
        onClick={show}
        className="flex items-center justify-between rounded-3xl bg-coal p-5 text-left font-[620] transition hover:bg-soot"
      >
        See it as a stranger <Binoculars size={20} weight="duotone" />
      </button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        aria-label="What a stranger sees"
        className="m-auto max-h-[92svh] w-[min(60rem,calc(100vw-1.5rem))] rounded-[32px] bg-coal text-bone backdrop:bg-ink/85 backdrop:backdrop-blur-sm"
      >
        {open && <Record deal={deal} onClose={() => dialogRef.current?.close()} />}
      </dialog>
    </>
  );
}

function Record({ deal, onClose }: { deal: Deal; onClose(): void }) {
  const { data: values, error } = useQuery(`sealed:${deal.id}`, async () => {
    const { readSealedDeal } = await import("@truce/sdk/web");
    return readSealedDeal(deal.id);
  });
  return (
    <div className="p-6 sm:p-9">
      <div className="flex items-start justify-between gap-4">
        <h2 className="display text-4xl sm:text-5xl">What everyone can see</h2>
        <Button look="quiet" icon={X} onClick={onClose} aria-label="Close" />
      </div>
      <div className="mt-8 grid gap-8 md:grid-cols-[15rem_minmax(0,1fr)]">
        <dl className="grid content-start gap-3.5">
          {publicFacts(deal).map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-bone/55">{label}</dt>
              <dd className="font-[640]">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="min-w-0">
          <ol className="grid gap-1.5">
            {values
              ? values.map(({ label, handle }, index) => (
                  <motion.li
                    key={label}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.04, type: "spring", stiffness: 300, damping: 30 }}
                    className="rounded-2xl bg-bone/6 px-4 py-2.5"
                  >
                    <span className="block text-sm text-bone/55">{label}</span>
                    <span className="block truncate font-mono text-sm" title={handle ?? undefined}>
                      {handle ?? "Not written yet"}
                    </span>
                  </motion.li>
                ))
              : Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-[3.9rem] rounded-2xl" />)}
          </ol>
          {error && <p className="mt-3 text-client">{error}</p>}
          <BreakInButton dealId={deal.id} className="mt-6 min-h-28" />
        </div>
      </div>
    </div>
  );
}
