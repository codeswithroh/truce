"use client";

import { ArrowsSplit, Gavel, HandCoins, HandHeart, Scales, ShieldWarning, Vault, type Icon } from "@phosphor-icons/react";
import { availableActions, type Action, type Deal, type Role, type TruceGateway } from "@truce/sdk";
import type { ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/button";
import { useSession } from "@/session/session-provider";
import { DeliverForm } from "./delivery-panel";
import { HoldButton } from "./hold-button";
import { InvitePanel } from "./invite-panel";
import { RulingForm } from "./ruling-form";
import { SealForm } from "./seal-form";

interface Move {
  label: string;
  icon: Icon;
  tip: string;
  done: string;
  hold?: boolean;
  look?: ButtonProps["look"];
  act(gateway: TruceGateway, dealId: number): Promise<unknown>;
}

const MOVES: Partial<Record<Action, Move>> = {
  release: {
    label: "Hold to pay in full",
    icon: HandCoins,
    tip: "Pays the freelancer everything in escrow",
    done: "Paid in full.",
    hold: true,
    act: (gateway, id) => gateway.release(id),
  },
  claim: {
    label: "Claim the payment",
    icon: Vault,
    tip: "The client missed the review deadline",
    done: "The payment is out.",
    look: "cool",
    act: (gateway, id) => gateway.claimAfterReview(id),
  },
  reclaim: {
    label: "Return the money",
    icon: Vault,
    tip: "The work missed its deadline",
    done: "The money is back with the client.",
    look: "main",
    act: (gateway, id) => gateway.reclaimAfterMissedWork(id),
  },
  escalate: {
    label: "Send it to the arbiter",
    icon: Gavel,
    tip: "The time for this step ran out",
    done: "The arbiter has it now.",
    look: "main",
    act: (gateway, id) => gateway.escalate(id),
  },
  split: {
    label: "Split it evenly",
    icon: ArrowsSplit,
    tip: "The arbiter missed the 14 days",
    done: "Split down the middle.",
    look: "main",
    act: (gateway, id) => gateway.splitAfterSilence(id),
  },
  dispute: {
    label: "Dispute the work",
    icon: ShieldWarning,
    tip: "Starts round 1. Each side gets 3 days to seal",
    done: "Round 1 is open.",
    look: "quiet",
    act: (gateway, id) => gateway.openDispute(id),
  },
  forgo: {
    label: "Give the money back",
    icon: HandHeart,
    tip: "Refunds the client in full and closes the deal",
    done: "Refunded the client.",
    look: "quiet",
    act: (gateway, id) => gateway.forgo(id),
  },
};

const ORDER: Action[] = ["claim", "reclaim", "escalate", "split", "release", "dispute", "forgo"];

interface ActionPanelProps {
  deal: Deal;
  role: Role;
  now: number;
  onResolve(): void;
}

export function ActionPanel({ deal, role, now, onResolve }: ActionPanelProps) {
  const { run, pending } = useSession();
  const actions = availableActions(deal, role, now);
  const can = (action: Action) => actions.includes(action);
  const party = role === "client" || role === "freelancer";
  const moves = ORDER.filter(can).map((action) => ({ action, ...MOVES[action]! }));

  const forms: [boolean, ReactNode][] = [
    [can("cancel"), <InvitePanel key="invite" deal={deal} />],
    [can("deliver"), <DeliverForm key="deliver" deal={deal} />],
    [can("seal") && party, <SealForm key={`seal-${deal.round}`} deal={deal} role={role as "client" | "freelancer"} />],
    [can("rule"), <RulingForm key="rule" deal={deal} />],
    [
      can("resolve"),
      <Button key="resolve" look="main" icon={Scales} busy={pending === "resolve"} onClick={onResolve} className="h-14 justify-self-start px-7 text-lg">
        {pending === "resolve" ? "Opening the result" : "Open the result"}
      </Button>,
    ],
  ];

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      {forms.filter(([shown]) => shown).map(([, form]) => form)}
      {moves.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          {moves.map(({ action, label, icon, tip, done, hold, look, act }) => {
            const start = () => run(action, (gateway) => act(gateway, deal.id), done);
            const busy = pending === action;
            return hold ? (
              <HoldButton key={action} icon={icon} tip={tip} busy={busy} onDone={start}>
                {label}
              </HoldButton>
            ) : (
              <Button key={action} look={look} icon={icon} tip={tip} tipSide="top" busy={busy} onClick={start} className="h-12 px-6">
                {label}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
