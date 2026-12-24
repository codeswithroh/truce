"use client";

import { ArrowLeft, ArrowUpRight, Binoculars, CalendarPlus, LockKey } from "@phosphor-icons/react";
import { DEPLOYMENT, explorerLink, isClosed, isDisputed, networkQuery, parseInviteHash, type Deal, type Ending, type Role } from "@truce/sdk";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DitherSpheres } from "@/components/dither-spheres";
import { Skeleton } from "@/components/skeleton";
import { Tip } from "@/components/tip";
import { Button } from "@/components/button";
import { saveReminder } from "@/lib/calendar";
import { ENDING_COPY } from "@/lib/endings";
import { keepCaseKey } from "@/session/notes";
import { useClock } from "@/session/use-clock";
import { useSession } from "@/session/session-provider";
import { ActionPanel } from "./action-panel";
import { CaseFile } from "./case-file";
import { FundingCheck } from "./funding-check";
import { DealAmount } from "./amount";
import { Countdown } from "./countdown";
import { nextStep, shortAddress, spherePose, statusLine } from "./deal-view";
import { Disclose } from "./disclose";
import { History } from "./history";
import { Receipt } from "./receipt";
import { StrangerView } from "./stranger-view";
import { useBrief, useDeal } from "./use-deal";

const spring = { type: "spring", stiffness: 260, damping: 28 } as const;

type Verdict = Ending | "none";

const isParty = (role: Role) => role === "client" || role === "freelancer";

export function DealPage({ dealId }: { dealId: number }) {
  const { deal, role, error } = useDeal(dealId);
  const now = useClock();
  const { mode, booted } = useSession();
  const [keyed, setKeyed] = useState(false);
  useEffect(() => {
    if (!booted) return;
    const secret = parseInviteHash(window.location.hash);
    if (secret) keepCaseKey(mode, dealId, secret);
    window.history.replaceState(null, "", `${window.location.pathname}${networkQuery(mode)}`);
    setKeyed(true);
  }, [booted, mode, dealId]);
  if (error) return <p className="display pt-[16vh] text-center text-4xl">{error}</p>;
  return deal && keyed ? <DealRoom deal={deal} role={role} now={now} /> : <RoomSkeleton />;
}

function DealRoom({ deal, role, now }: { deal: Deal; role: Role; now: number }) {
  const { run, mode } = useSession();
  const { data: brief } = useBrief(deal, role);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const party = isParty(role);
  const field = deal.status === "settled" ? "award" : "pot";

  const remind = () =>
    saveReminder({
      id: `truce-${mode}-${deal.id}-${deal.status}-${deal.round}`,
      title: `${brief?.title ?? `Deal ${deal.id}`}: ${nextStep(deal, role, now)}`,
      at: deal.stageDeadline,
      url: `${window.location.origin}/app/deal/${deal.id}${networkQuery(mode)}`,
    });

  const resolve = async () => {
    const result = await run("resolve", async (gateway) => ({ ending: await gateway.resolveRound(deal.id) }));
    if (result) setVerdict(result.ending ?? "none");
  };

  return (
    <div className="grid grid-cols-1 gap-4 pt-3 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <section className="relative overflow-hidden rounded-[32px] bg-coal">
        <div className="flex items-start justify-between gap-6 p-6 pb-0 sm:p-8 sm:pb-0">
          <div className="min-w-0">
            <Link href="/app" className="inline-flex items-center gap-1.5 text-sm text-bone/60 hover:text-bone">
              <ArrowLeft size={15} weight="bold" /> All deals
            </Link>
            <h1 className="mt-2 text-3xl font-[680] tracking-tight sm:text-4xl">{brief?.title ?? "Sealed brief"}</h1>
            <p className="mt-1.5 max-w-xl leading-snug text-bone/65">
              {brief?.scope ??
                (role === "arbiter" ? "You can read this if the dispute reaches you." : "Only the two sides can read what this job is.")}
            </p>
          </div>
          <span className="shrink-0 text-right">
            <span className="block text-sm text-bone/55">{deal.status === "settled" ? "Settled at" : "In the deal"}</span>
            <DealAmount deal={deal} field={field} readable={party} className="text-3xl font-[690] tracking-tight sm:text-4xl" />
          </span>
        </div>

        <DitherSpheres pose={spherePose(deal)} cell={4} className="mt-3 h-44 sm:h-56" />
        <div className="flex justify-between px-6 sm:-mt-16 sm:px-8">
          <Seat side="left" deal={deal} role={role} />
          <Seat side="right" deal={deal} role={role} />
        </div>

        <div className="p-6 sm:p-8">
          <motion.p
            key={nextStep(deal, role, now)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
            className="display mb-6 text-3xl sm:text-4xl"
          >
            {isClosed(deal.status) ? <Outcome deal={deal} /> : nextStep(deal, role, now)}
          </motion.p>
          {role === "freelancer" && brief?.amount && <FundingCheck deal={deal} claimed={brief.amount} />}
          {isClosed(deal.status) && deal.status !== "cancelled" && <Receipt deal={deal} readable={party} />}
          <ActionPanel deal={deal} role={role} now={now} onResolve={resolve} />
          {role === "arbiter" && !isDisputed(deal.status) && !isClosed(deal.status) && (
            <p className="flex items-center gap-2 text-bone/60">
              <Binoculars size={20} weight="duotone" /> You’re only needed if three rounds fail.
            </p>
          )}
        </div>
        <AnimatePresence>
          {verdict && <VerdictCurtain verdict={verdict} deal={deal} onClose={() => setVerdict(null)} />}
        </AnimatePresence>
      </section>

      <aside className="grid content-start gap-4">
        {!isClosed(deal.status) && deal.stageDeadline > 0 && (
          <div className="rounded-3xl bg-coal p-5">
            <span className="mb-3 block font-[640]">{statusLine(deal)}</span>
            <span className="flex items-center justify-between gap-3 text-2xl">
              <Countdown deal={deal} now={now} size={56} />
              <Button
                look="quiet"
                icon={CalendarPlus}
                tip="Put this deadline in your calendar"
                onClick={remind}
              />
            </span>
          </div>
        )}
        <CaseFile deal={deal} role={role} now={now} />
        <div className="rounded-3xl bg-coal p-5">
          <span className="mb-4 block font-[640]">What happened</span>
          <History deal={deal} now={now} />
        </div>
        {party && deal.status !== "open" && deal.status !== "cancelled" && <Disclose deal={deal} />}
        {mode === "chain" && <StrangerView deal={deal} />}
        {mode === "chain" && (
          <a
            href={explorerLink("address", DEPLOYMENT.truce)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-3xl bg-coal p-5 font-[620] transition hover:bg-soot"
          >
            See the contract on BscScan <ArrowUpRight size={18} weight="bold" />
          </a>
        )}
      </aside>
    </div>
  );
}

function Seat({ side, deal, role }: { side: "left" | "right"; deal: Deal; role: Role }) {
  const isClient = side === "left";
  const address = isClient ? deal.client : deal.freelancer;
  const sealed = isClient ? deal.clientSealed : deal.freelancerSealed;
  const mine = role === (isClient ? "client" : "freelancer");
  const inRound = deal.status === "sealing" || deal.status === "resolving";
  return (
    <div className={isClient ? "" : "text-right"}>
      <span className={`block font-[660] ${isClient ? "text-client" : "text-freelancer"}`}>
        {isClient ? "Client" : "Freelancer"}
        {mine && ", you"}
      </span>
      <span className="block text-sm text-bone/55">{address ? shortAddress(address) : "Not here yet"}</span>
      <AnimatePresence>
        {inRound && (
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="mt-2 inline-block"
          >
            <Tip side="top" text={sealed ? "Three numbers, encrypted" : "Still deciding"}>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-[640] ${
                  sealed ? "bg-bone text-ink" : "bg-bone/10 text-bone/60"
                }`}
              >
                <LockKey size={15} weight={sealed ? "fill" : "regular"} /> {sealed ? "Sealed" : "Deciding"}
              </span>
            </Tip>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function Outcome({ deal }: { deal: Deal }) {
  if (deal.status === "settled" && deal.ending) return <>Settled. {ENDING_COPY[deal.ending].title}.</>;
  if (deal.status === "ruled") return <>Ruled. {deal.rulingPercent}% to the freelancer.</>;
  if (deal.status === "paid") return <>{deal.ending === "fixAndFinish" ? "Fixed and paid." : "Paid in full."}</>;
  return <>{deal.status === "cancelled" ? "Cancelled before it began." : "The client has the money back."}</>;
}

function VerdictCurtain({ verdict, deal, onClose }: { verdict: Verdict; deal: Deal; onClose(): void }) {
  const agreed = verdict !== "none";
  const handedOver = deal.status === "ruling";
  return (
    <motion.button
      type="button"
      onClick={onClose}
      title="Close"
      initial={{ clipPath: "circle(0% at 50% 40%)" }}
      animate={{ clipPath: "circle(120% at 50% 40%)" }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.75, ease: [0.2, 0.8, 0.2, 1] }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-8 text-center text-ink ${agreed ? "bg-bone" : "bg-client"}`}
    >
      <motion.span
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ ...spring, delay: 0.25 }}
        className="display text-[clamp(3rem,8vw,6.6rem)]"
      >
        {agreed ? ENDING_COPY[verdict].title : "No overlap."}
      </motion.span>
      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-5 max-w-md text-lg leading-snug">
        {agreed
          ? "That’s the ending that suited you both best. Neither side’s limits were opened."
          : handedOver
            ? "Three rounds are done, so the arbiter takes it from here."
            : "Nothing matched this time. Change your numbers and seal again."}
      </motion.span>
    </motion.button>
  );
}

function RoomSkeleton() {
  return (
    <div className="grid gap-4 pt-3 lg:grid-cols-[1fr_21rem]" role="status" aria-label="Loading the deal">
      <Skeleton className="h-[42rem] rounded-[32px]" />
      <div className="grid content-start gap-4">
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-36 rounded-3xl" />
      </div>
    </div>
  );
}
