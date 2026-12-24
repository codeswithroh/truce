import {
  availableActions,
  hasSealed,
  isClosed,
  isDisputed,
  WINDOWS,
  whoseMove,
  type Action,
  type Deal,
  type Role,
  type Status,
} from "@truce/sdk";
import type { SpherePose } from "@/components/dither-spheres";

const DISTANCE: Record<Status, number> = {
  none: 2.5,
  open: 2.5,
  working: 1.95,
  delivered: 1.75,
  sealing: 2.45,
  resolving: 1.9,
  ruling: 2.6,
  paid: 0.95,
  refunded: 2.2,
  settled: 0.95,
  ruled: 1.35,
  cancelled: 2.5,
};

export const spherePose = (deal: Deal): SpherePose => ({
  distance: DISTANCE[deal.status],
  client: deal.status === "cancelled" ? 0.35 : 1,
  freelancer: deal.freelancer ? 1 : 0.16,
  restless: deal.status === "resolving" ? 1 : isDisputed(deal.status) ? 0.45 : 0,
});

const STATUS_LINE: Record<Status, string> = {
  none: "Not started",
  open: "Waiting for a freelancer",
  working: "Work in progress",
  delivered: "Work is in, under review",
  sealing: "Both sides sealing limits",
  resolving: "Limits sealed, ready to open",
  ruling: "With the arbiter",
  paid: "Paid in full",
  refunded: "Refunded",
  settled: "Settled",
  ruled: "Ruled by the arbiter",
  cancelled: "Cancelled",
};

export const statusLine = (deal: Deal) => {
  if (deal.status === "working" && deal.ending === "fixAndFinish") return "Settled on a fix, work resumed";
  if (deal.status === "sealing") return `Round ${deal.round} of 3, sealing limits`;
  return STATUS_LINE[deal.status];
};

export const TRACK = ["Funded", "Working", "Delivered", "Closed"] as const;

export const trackPosition = (deal: Deal): number => {
  if (isClosed(deal.status)) return 3;
  if (deal.status === "open") return 0;
  if (deal.status === "working") return 1;
  return 2;
};

const MOVES: Partial<Record<Status, Partial<Record<Role, string>>>> = {
  open: { client: "Send the invite link" },
  working: { freelancer: "Deliver the work", client: "Wait for delivery, or pay early" },
  delivered: { client: "Pay, or dispute the work", freelancer: "Wait for the client’s review" },
  sealing: { client: "Seal your three numbers", freelancer: "Seal your three numbers" },
  resolving: { client: "You’re both sealed", freelancer: "You’re both sealed", arbiter: "Both sides are sealed" },
  ruling: { arbiter: "Rule by percentage", client: "Wait for the ruling", freelancer: "Wait for the ruling" },
};

export const nextStep = (deal: Deal, role: Role, now: number): string => {
  if (deal.status === "sealing" && hasSealed(deal, role)) return "Your numbers are sealed. Waiting on the other side";
  const late = lateAction(deal, role, now);
  if (late) return LATE_LINE[late] ?? statusLine(deal);
  return MOVES[deal.status]?.[role] ?? statusLine(deal);
};

const LATE_LINE: Partial<Record<Action, string>> = {
  claim: "Review time is up. The payment can be claimed",
  reclaim: "The delivery deadline passed. The money can go back",
  escalate: "Time is up. This can go to the arbiter",
  split: "The arbiter went quiet. The money can be split",
};

export const lateAction = (deal: Deal, role: Role, now: number): Action | undefined =>
  availableActions(deal, role, now).find((action) => action in LATE_LINE);

export const needsRole = (deal: Deal, role: Role, now: number): boolean =>
  whoseMove(deal, now).includes(role) || (role === "client" && deal.status === "open");

export const stageLength = (deal: Deal): number =>
  ({
    working: deal.ending === "fixAndFinish" ? deal.terms.fixWindow : deal.terms.workWindow,
    delivered: deal.terms.reviewWindow,
    sealing: WINDOWS.round,
    resolving: WINDOWS.resolve,
    ruling: WINDOWS.ruling,
  })[deal.status as string] ?? 0;

export const formatSpan = (seconds: number): string => {
  const span = Math.max(0, seconds);
  const days = Math.floor(span / 86_400);
  const hours = Math.floor((span % 86_400) / 3600);
  const minutes = Math.floor((span % 3600) / 60);
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days} ${days === 1 ? "day" : "days"}`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${Math.floor(span % 60)}s`;
};

export const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
