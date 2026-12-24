import type { Address, Hex } from "viem";

export const STATUSES = [
  "none",
  "open",
  "working",
  "delivered",
  "sealing",
  "resolving",
  "ruling",
  "paid",
  "refunded",
  "settled",
  "ruled",
  "cancelled",
] as const;

export const ENDINGS = ["clientKeepsWork", "freelancerKeepsWork", "fixAndFinish"] as const;

export type Status = (typeof STATUSES)[number];
export type Ending = (typeof ENDINGS)[number];
export type Role = "client" | "freelancer" | "arbiter" | "visitor";
export type Limits = readonly [bigint, bigint, bigint];
export type AmountField = "pot" | "award";

export interface Terms {
  invite: Address;
  arbiter: Address;
  workWindow: number;
  reviewWindow: number;
  fixWindow: number;
  arbiterFee: bigint;
}

export interface SealedNote {
  author: Address;
  at: number;
  isDelivery: boolean;
  sealedText: Hex;
}

export interface Moment {
  actor: Address;
  at: number;
  status: Status;
  round: number;
}

export interface Deal {
  id: number;
  client: Address;
  freelancer: Address | null;
  terms: Terms;
  stageDeadline: number;
  status: Status;
  ending: Ending | null;
  round: number;
  rulingPercent: number;
  clientSealed: boolean;
  freelancerSealed: boolean;
  sealedBrief: Hex;
  notes: SealedNote[];
  history: Moment[];
}

export interface Brief {
  title: string;
  scope: string;
  amount?: string;
}

export interface DealDraft {
  brief: Brief;
  amount: bigint;
  arbiter: Address;
  workWindow: number;
  reviewWindow: number;
  fixWindow: number;
  arbiterFee?: bigint;
}

export interface OpenedDeal {
  dealId: number;
  secret: Hex;
}

export interface TruceGateway {
  readonly mode: "chain" | "practice";
  readonly account: Address;
  now(): Promise<number>;
  listDeals(): Promise<Deal[]>;
  getDeal(dealId: number): Promise<Deal>;
  readBalance(): Promise<bigint>;
  readAmount(dealId: number, field: AmountField): Promise<bigint>;
  readCaseKey(dealId: number): Promise<Hex>;
  readOwnLimits(dealId: number): Promise<Limits>;
  addTestFunds(amount: bigint): Promise<void>;
  openDeal(draft: DealDraft): Promise<OpenedDeal>;
  joinDeal(dealId: number, secret: Hex): Promise<void>;
  cancelDeal(dealId: number): Promise<void>;
  deliver(dealId: number, evidence: string, secret: Hex): Promise<void>;
  addNote(dealId: number, text: string, secret: Hex): Promise<void>;
  release(dealId: number): Promise<void>;
  forgo(dealId: number): Promise<void>;
  claimAfterReview(dealId: number): Promise<void>;
  reclaimAfterMissedWork(dealId: number): Promise<void>;
  openDispute(dealId: number): Promise<void>;
  sealLimits(dealId: number, limits: Limits): Promise<void>;
  resolveRound(dealId: number): Promise<Ending | null>;
  escalate(dealId: number): Promise<void>;
  rule(dealId: number, freelancerPercent: number): Promise<void>;
  splitAfterSilence(dealId: number): Promise<void>;
  discloseAmount(dealId: number, viewer: Address): Promise<void>;
}
