import { isAddressEqual, type Address } from "viem";
import { ENDINGS, type Deal, type Ending, type Limits, type Role, type Status } from "./types";

const HOUR = 3600;
const DAY = 24 * HOUR;

export const MAX_ROUNDS = 3;
export const WINDOWS = { round: 3 * DAY, resolve: DAY, ruling: 14 * DAY, min: HOUR, max: 365 * DAY } as const;
export const WEIGHT_SCALE = 256n;
export const WEIGHT_MIN = 32;
export const WEIGHT_MAX = 224;

export interface Settlement {
  ending: Ending | null;
  award: bigint;
}

export type Action =
  | "join"
  | "cancel"
  | "deliver"
  | "release"
  | "forgo"
  | "claim"
  | "reclaim"
  | "dispute"
  | "seal"
  | "resolve"
  | "escalate"
  | "rule"
  | "split"
  | "disclose"
  | "note";

const min = (a: bigint, b: bigint) => (a < b ? a : b);

export const drawWeight = (byte: number): number => byte - (byte >> 2) + WEIGHT_MIN;

export function settle(ceilings: Limits, floors: Limits, pot: bigint, weight: number): Settlement {
  const best = ENDINGS.reduce(
    (current, ending, index) => {
      const ceiling = min(ceilings[index]!, pot);
      const floor = floors[index]!;
      const score = floor <= ceiling ? ceiling - floor + 1n : 0n;
      return score > current.score ? { ending, floor, score } : current;
    },
    { ending: null as Ending | null, floor: 0n, score: 0n },
  );
  return { ending: best.ending, award: best.floor + (best.score * BigInt(weight)) / WEIGHT_SCALE };
}

export interface Range {
  lowest: bigint;
  highest: bigint;
}

export function ceilingBounds(floor: bigint, award: bigint): Range {
  const gained = award - floor;
  const most = BigInt(WEIGHT_MAX);
  const least = BigInt(WEIGHT_MIN);
  const narrowest = (gained * WEIGHT_SCALE + most - 1n) / most;
  const widest = ((gained + 1n) * WEIGHT_SCALE - 1n) / least;
  return { lowest: floor + (narrowest > 0n ? narrowest - 1n : 0n), highest: floor + widest - 1n };
}

export const overlapOf = (a: Range, b: Range): Range => ({
  lowest: a.lowest > b.lowest ? a.lowest : b.lowest,
  highest: min(a.highest, b.highest),
});

export const isClosed = (status: Status): boolean =>
  ["paid", "refunded", "settled", "ruled", "cancelled"].includes(status);

export const isDisputed = (status: Status): boolean => ["sealing", "resolving", "ruling"].includes(status);

export function roleOf(deal: Deal, account: Address): Role {
  if (isAddressEqual(deal.client, account)) return "client";
  if (deal.freelancer && isAddressEqual(deal.freelancer, account)) return "freelancer";
  if (isAddressEqual(deal.terms.arbiter, account)) return "arbiter";
  return "visitor";
}

export const holdsCaseKey = (deal: Deal, role: Role): boolean => {
  if (role === "arbiter") return deal.history.some(({ status }) => status === "ruling");
  return role !== "visitor" && deal.freelancer !== null;
};

export const hasSealed = (deal: Deal, role: Role): boolean =>
  (role === "client" && deal.clientSealed) || (role === "freelancer" && deal.freelancerSealed);

export function availableActions(deal: Deal, role: Role, now: number): Action[] {
  const late = now > deal.stageDeadline;
  const isParty = role === "client" || role === "freelancer";
  const partyActions = (client: Action[], freelancer: Action[]): Action[] =>
    role === "client" ? client : role === "freelancer" ? freelancer : [];

  const byStatus: Partial<Record<Status, Action[]>> = {
    open: role === "client" ? ["cancel"] : role === "visitor" ? ["join"] : [],
    working: late ? ["reclaim"] : partyActions(["release", "dispute"], ["deliver", "dispute", "forgo"]),
    delivered: late ? ["claim"] : partyActions(["release", "dispute"], ["dispute", "forgo"]),
    sealing: [
      ...(late ? (["escalate"] as const) : isParty && !hasSealed(deal, role) ? (["seal"] as const) : []),
      ...partyActions(["release"], ["forgo"]),
    ],
    resolving: late ? ["resolve", "escalate"] : ["resolve"],
    ruling: [
      ...(late ? (["split"] as const) : role === "arbiter" ? (["rule"] as const) : []),
      ...partyActions(["release"], ["forgo"]),
    ],
  };
  const disclosure: Action[] = isParty && deal.status !== "open" ? ["disclose"] : [];
  const canNote = deal.status !== "open" && !isClosed(deal.status) && (isParty || (role === "arbiter" && deal.status === "ruling"));
  return [...(byStatus[deal.status] ?? []), ...disclosure, ...(canNote ? (["note"] as const) : [])];
}

export function whoseMove(deal: Deal, now: number): Role[] {
  if (isClosed(deal.status)) return [];
  const roles: Role[] = ["client", "freelancer", "arbiter"];
  const required: Partial<Record<Status, Action>> = {
    working: "deliver",
    delivered: "release",
    sealing: "seal",
    resolving: "resolve",
    ruling: "rule",
  };
  const action = required[deal.status];
  if (!action) return [];
  return roles.filter((role) => availableActions(deal, role, now).includes(action));
}
