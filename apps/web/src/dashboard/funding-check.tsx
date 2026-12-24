"use client";

import { SealCheck, SealWarning } from "@phosphor-icons/react";
import { formatUsdc, toUsdc, type Deal } from "@truce/sdk";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";

export function FundingCheck({ deal, claimed }: { deal: Deal; claimed: string }) {
  const { playing } = useSession();
  const untouched = deal.status === "working" && deal.round === 0;
  const { data: pot } = useQuery(`deal:${deal.id}:pot:${deal.status}:${deal.round}`, (gateway) => gateway.readAmount(deal.id, "pot"), {
    enabled: untouched && playing,
  });
  if (!untouched || pot === undefined) return null;
  const genuine = pot === toUsdc(claimed);
  const Glyph = genuine ? SealCheck : SealWarning;
  return (
    <p className={`mb-5 flex items-center gap-2.5 font-[600] ${genuine ? "text-freelancer" : "text-client"}`}>
      <Glyph size={22} weight="fill" className="shrink-0" />
      {genuine
        ? "The money in escrow matches what the client promised."
        : `Stop. The client promised ${formatUsdc(toUsdc(claimed))}, but escrow holds ${formatUsdc(pot)}.`}
    </p>
  );
}
