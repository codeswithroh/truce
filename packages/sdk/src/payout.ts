import { WINDOWS } from "./rules";
import type { Deal, Role } from "./types";

export type Payout = Record<Exclude<Role, "visitor">, bigint>;

const smaller = (a: bigint, b: bigint) => (a < b ? a : b);

export const arbiterStayedSilent = ({ history }: Deal): boolean => {
  const [sent, closed] = history.slice(-2);
  return sent?.status === "ruling" && closed?.status === "ruled" && closed.at > sent.at + WINDOWS.ruling;
};

export function payoutOf(deal: Deal, pot: bigint, award: bigint): Payout {
  if (deal.status === "settled") return { client: pot - award, freelancer: award, arbiter: 0n };
  if (deal.status === "paid") return { client: 0n, freelancer: pot, arbiter: 0n };
  if (deal.status !== "ruled") return { client: pot, freelancer: 0n, arbiter: 0n };
  const arbiter = arbiterStayedSilent(deal) ? 0n : smaller(pot, deal.terms.arbiterFee);
  const freelancer = ((pot - arbiter) * BigInt(deal.rulingPercent)) / 100n;
  return { client: pot - arbiter - freelancer, freelancer, arbiter };
}
