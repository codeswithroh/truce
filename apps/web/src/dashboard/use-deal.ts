"use client";

import { holdsCaseKey, roleOf, type Deal, type Role } from "@truce/sdk";
import { useEffect } from "react";
import { keepCaseKey, readBrief, readCaseKey } from "@/session/notes";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";

export const useBrief = (deal: Deal, role: Role) => {
  const { mode } = useSession();
  const secret = readCaseKey(mode, deal.id, role);
  return useQuery(`brief:${deal.id}:${secret !== null}`, () => readBrief(deal, secret));
};

export const useCaseKey = (deal: Deal, role: Role) => {
  const { mode, run, pending, playing } = useSession();
  const secret = readCaseKey(mode, deal.id, role);
  const canUnlock = secret === null && holdsCaseKey(deal, role);
  const unlock = () =>
    run("unlock", async (gateway) => keepCaseKey(mode, deal.id, await gateway.readCaseKey(deal.id), role));

  useEffect(() => {
    if (canUnlock && playing) void unlock();
  }, [canUnlock, playing]);

  return { secret, canUnlock, unlock, unlocking: pending === "unlock" };
};

export const useDeal = (dealId: number) => {
  const { gateway } = useSession();
  const { data: deal, error, loading } = useQuery(`deal:${dealId}`, (source) => source.getDeal(dealId));
  return { deal, error, loading, role: deal && gateway ? roleOf(deal, gateway.account) : ("visitor" as const) };
};
