import {
  CheckCircle,
  FolderOpen,
  Gavel,
  HandCoins,
  Handshake,
  LockKey,
  PaperPlaneTilt,
  Scales,
  XCircle,
  type Icon,
} from "@phosphor-icons/react";
import { isAddressEqual } from "viem";
import type { Address, Deal, Moment, Status } from "@truce/sdk";
import { formatSpan } from "./deal-view";

const LOOKS: Record<Status, { icon: Icon; text: string }> = {
  none: { icon: FolderOpen, text: "Created" },
  open: { icon: HandCoins, text: "Funded the deal" },
  working: { icon: Handshake, text: "Work started" },
  delivered: { icon: PaperPlaneTilt, text: "Delivered the work" },
  sealing: { icon: LockKey, text: "Round" },
  resolving: { icon: Scales, text: "Both sides sealed" },
  ruling: { icon: Gavel, text: "Sent to the arbiter" },
  paid: { icon: CheckCircle, text: "Paid in full" },
  refunded: { icon: CheckCircle, text: "Refunded the client" },
  settled: { icon: Handshake, text: "Settled" },
  ruled: { icon: Gavel, text: "Ruling paid out" },
  cancelled: { icon: XCircle, text: "Cancelled" },
};

const describe = (moment: Moment, previous: Moment | undefined): string => {
  if (moment.status !== "sealing") {
    return moment.status === "working" && moment.round > 0 ? "Settled on a fix" : LOOKS[moment.status].text;
  }
  const continued = previous?.status === "sealing" && previous.round === moment.round;
  if (continued) return "Sealed their numbers";
  return moment.round === 1 ? "Disputed, round 1 opened" : `No overlap, round ${moment.round} opened`;
};

const isDetail = (moment: Moment, previous: Moment | undefined) =>
  moment.status === "resolving" || (moment.status === "sealing" && previous?.status === "sealing" && previous.round === moment.round);

const condense = (history: Moment[], round: number) =>
  history
    .map((moment, index) => ({ moment, previous: history[index - 1] }))
    .filter(({ moment, previous }) => moment.round === round || !isDetail(moment, previous))
    .toReversed();

export function History({ deal, now }: { deal: Deal; now: number }) {
  const actorTone = (actor: Address) => {
    if (isAddressEqual(actor, deal.client)) return "bg-client text-ink";
    if (deal.freelancer && isAddressEqual(actor, deal.freelancer)) return "bg-freelancer text-ink";
    return "bg-bone text-ink";
  };
  const actorName = (actor: Address) => {
    if (isAddressEqual(actor, deal.client)) return "Client";
    if (deal.freelancer && isAddressEqual(actor, deal.freelancer)) return "Freelancer";
    return isAddressEqual(actor, deal.terms.arbiter) ? "Arbiter" : "Someone else";
  };
  return (
    <ol className="relative grid gap-4">
      <span className="absolute top-4 bottom-4 left-[17px] w-0.5 bg-bone/12" aria-hidden="true" />
      {condense(deal.history, deal.round).map(({ moment, previous }, index, all) => {
        const { icon: Glyph } = LOOKS[moment.status];
        const ago = now - moment.at;
        return (
          <li key={`${moment.at}-${all.length - index}`} className="relative flex items-center gap-3.5">
            <span className={`z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full ${actorTone(moment.actor)}`}>
              <Glyph size={18} weight="bold" />
            </span>
            <span className="min-w-0">
              <span className="block leading-tight font-[620]">{describe(moment, previous)}</span>
              <span className="text-sm text-bone/55" title={new Date(moment.at * 1000).toLocaleString()}>
                {actorName(moment.actor)}, {ago < 60 ? "just now" : `${formatSpan(ago)} ago`}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
