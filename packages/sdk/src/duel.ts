import type { Hex } from "viem";
import type { ChainGateway, SealedKey } from "./chain-gateway";
import { createInviteSecret } from "./invite";
import { toUsdc } from "./money";
import type { Brief } from "./types";

export const DUEL_STEPS = ["wallet", "escrow", "join", "rival"] as const;
export type DuelStep = (typeof DUEL_STEPS)[number];

export const DUEL_POT = toUsdc(4200);

export const DUEL_BRIEF: Brief = {
  title: "Storefront redesign",
  scope: "Five responsive pages. Three arrived, and the cart breaks on phones.",
  amount: "4200",
};

export const OUT_OF_GAS = "The shared test BNB has run out.";

export interface Seat {
  gateway: ChainGateway;
  secret: Hex;
  sealedKey: SealedKey;
}

export interface Duel {
  gateway: ChainGateway;
  dealId: number;
}

export interface DuelSetup {
  seat: Promise<Seat>;
  sponsor: (seat: Seat) => Promise<number>;
  onStep: (step: DuelStep) => void;
}

export const takeSeat = async (gateway: ChainGateway): Promise<Seat> => {
  const secret = createInviteSecret();
  return { gateway, secret, sealedKey: await gateway.sealCaseKey(secret) };
};

export const setUpDuel = async ({ seat, sponsor, onStep }: DuelSetup): Promise<Duel> => {
  onStep("wallet");
  const { gateway, secret, sealedKey } = await seat;
  onStep("escrow");
  const dealId = await sponsor({ gateway, secret, sealedKey });
  onStep("join");
  await gateway.joinDeal(dealId, secret, sealedKey);
  onStep("rival");
  await gateway.askRival(dealId);
  return { gateway, dealId };
};
