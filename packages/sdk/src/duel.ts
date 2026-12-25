import type { Hex } from "viem";
import type { ChainGateway, ReceiptListener, SealedKey } from "./chain-gateway";
import { createInviteSecret } from "./invite";
import { toUsdc } from "./money";
import type { Brief } from "./types";

export const DUEL_STEPS = ["wallet", "escrow", "join", "rival", "seal", "result"] as const;
export type DuelStep = (typeof DUEL_STEPS)[number];

export type StepListener = (step: DuelStep, hash: Hex) => void;

const STEP_OF_CALL: Record<string, DuelStep> = {
  challenge: "escrow",
  joinDeal: "join",
  answer: "rival",
  sealLimits: "seal",
  resolveRound: "result",
};

export const reportSteps =
  (onStep: StepListener): ReceiptListener =>
  (functionName, hash) => {
    const step = STEP_OF_CALL[functionName];
    if (step) onStep(step, hash);
  };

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

export const takeSeat = async (gateway: ChainGateway): Promise<Seat> => {
  const secret = createInviteSecret();
  return { gateway, secret, sealedKey: await gateway.sealCaseKey(secret) };
};

export const setUpDuel = async (
  { gateway, secret, sealedKey }: Seat,
  sponsor: (seat: Seat) => Promise<number>,
): Promise<Duel> => {
  const dealId = await sponsor({ gateway, secret, sealedKey });
  await gateway.joinDeal(dealId, secret, sealedKey);
  await gateway.askRival(dealId);
  return { gateway, dealId };
};
