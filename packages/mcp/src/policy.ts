import { ENDINGS, type Limits, type Role } from "@truce/sdk";
import { z } from "zod";

const percent = z.number().min(0).max(100);

const policySchema = z.object({
  clientKeepsWork: percent,
  freelancerKeepsWork: percent,
  fixAndFinish: percent,
  loosenPerRound: percent.default(0),
});

export type Policy = z.infer<typeof policySchema>;

export const parsePolicy = (text: string): Policy => policySchema.parse(JSON.parse(text));

const SCALE = 10_000n;

export const limitsFor = (policy: Policy, pot: bigint, round: number, role: Extract<Role, "client" | "freelancer">): Limits => {
  const direction = role === "client" ? 1 : -1;
  const shift = policy.loosenPerRound * (round - 1) * direction;
  const amounts = ENDINGS.map((ending) => {
    const share = Math.min(100, Math.max(0, policy[ending] + shift));
    return (pot * BigInt(Math.round(share * 100))) / SCALE;
  });
  return amounts as unknown as Limits;
};
