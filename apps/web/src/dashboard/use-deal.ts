"use client";

import { roleOf, type Deal } from "@truce/sdk";
import { readBrief } from "@/session/notes";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";

export const useBrief = (deal: Deal | undefined) => {
  const { mode } = useSession();
  return useQuery(`brief:${deal?.id}`, () => readBrief(mode, deal!), { enabled: deal !== undefined });
};

export const useDeal = (dealId: number) => {
  const { gateway } = useSession();
  const { data: deal, error, loading } = useQuery(`deal:${dealId}`, (source) => source.getDeal(dealId));
  return { deal, error, loading, role: deal && gateway ? roleOf(deal, gateway.account) : ("visitor" as const) };
};
