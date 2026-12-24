"use client";

import { LockKeyOpen } from "@phosphor-icons/react";
import { formatUsdc, payoutOf, type Deal, type Payout } from "@truce/sdk";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/button";
import { Sealed } from "@/components/sealed";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";

type Side = keyof Payout;

const SIDES: { side: Side; label: string; tone: string }[] = [
  { side: "client", label: "Client", tone: "bg-client" },
  { side: "freelancer", label: "Freelancer", tone: "bg-freelancer" },
  { side: "arbiter", label: "Arbiter’s fee", tone: "bg-bone" },
];

const FEE_WIDTH = 9;

const roughShares = (deal: Deal): Payout => {
  if (deal.status === "settled") return { client: 50n, freelancer: 50n, arbiter: 0n };
  return payoutOf({ ...deal, terms: { ...deal.terms, arbiterFee: deal.terms.arbiterFee > 0n ? 1n : 0n } }, 100n, 0n);
};

const width = (side: Side, amount: bigint, total: bigint) =>
  Math.max((Number(amount) / Number(total || 1n)) * 100, side === "arbiter" ? FEE_WIDTH : 0);

export function Receipt({ deal, readable }: { deal: Deal; readable: boolean }) {
  const { mode } = useSession();
  const [asked, setAsked] = useState(false);
  const enabled = readable && (asked || mode === "practice");
  const { data, error, loading } = useQuery(
    `receipt:${deal.id}`,
    async (gateway) => {
      const [pot, award] = await Promise.all([gateway.readAmount(deal.id, "pot"), gateway.readAmount(deal.id, "award")]);
      return payoutOf(deal, pot, award);
    },
    { enabled },
  );
  const payout = readable ? data : undefined;
  const shares = payout ?? roughShares(deal);
  const total = shares.client + shares.freelancer + shares.arbiter;

  return (
    <div>
      <ul className="flex flex-col gap-2 text-ink sm:h-40 sm:flex-row" aria-label="Who got what">
        {SIDES.filter(({ side }) => shares[side] > 0n).map(({ side, label, tone }, index) => (
          <motion.li
            key={side}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0, flexGrow: width(side, shares[side], total) }}
            transition={{ type: "spring", stiffness: 200, damping: 26, delay: index * 0.07 }}
            className={`flex min-w-0 basis-0 flex-row items-center justify-between gap-2 overflow-hidden rounded-3xl p-5 whitespace-nowrap sm:min-w-36 sm:flex-col sm:items-start ${tone}`}
          >
            <span className="font-[640]">{label}</span>
            <Sealed
              value={payout ? formatUsdc(payout[side]) : side === "arbiter" ? formatUsdc(deal.terms.arbiterFee) : null}
              label="Sealed payout"
              className="text-3xl font-[690] tracking-tight"
            />
          </motion.li>
        ))}
      </ul>
      {readable && !payout && (
        <Button
          look="quiet"
          icon={LockKeyOpen}
          busy={enabled && loading}
          onClick={() => setAsked(true)}
          tip={error ?? "Open with a wallet signature. No gas."}
          tipSide="top"
          className="mt-4 h-12 px-6"
        >
          {enabled && loading ? "Decrypting" : "Open the payout"}
        </Button>
      )}
      {!readable && <p className="mt-4 text-sm text-bone/60">Only the client and the freelancer can open the payout.</p>}
    </div>
  );
}
