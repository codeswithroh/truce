"use client";

import { ArrowRight, Handshake, UserCirclePlus } from "@phosphor-icons/react";
import { formatUsdc, openBrief, parseInviteHash, toUsdc, type Brief, type Hex } from "@truce/sdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/button";
import { DitherSpheres } from "@/components/dither-spheres";
import { Sealed } from "@/components/sealed";
import { Skeleton } from "@/components/skeleton";
import { keepCaseKey } from "@/session/notes";
import { useSession } from "@/session/session-provider";
import { formatSpan, shortAddress } from "./deal-view";
import { useDeal } from "./use-deal";

export function JoinPage({ dealId }: { dealId: number }) {
  const router = useRouter();
  const { mode, run, pending, setRole, playing, watching, enterGuest, askForWallet } = useSession();
  const { deal, role, error } = useDeal(dealId);
  const [secret, setSecret] = useState<Hex | null>(null);
  const [brief, setBrief] = useState<Brief | null | undefined>(undefined);

  useEffect(() => setSecret(parseInviteHash(window.location.hash)), []);

  useEffect(() => {
    if (!deal) return;
    if (!secret) {
      setBrief(null);
      return;
    }
    openBrief(deal.sealedBrief, secret).then(
      (opened) => {
        keepCaseKey(mode, dealId, secret);
        setBrief(opened);
      },
      () => setBrief(null),
    );
  }, [deal?.sealedBrief, secret, mode, dealId]);

  useEffect(() => {
    if (deal && brief && deal.status !== "open" && role !== "visitor") router.replace(`/app/deal/${dealId}`);
  }, [deal, brief, role, router, dealId]);

  const playFreelancer = playing && role !== "visitor";

  const join = async () => {
    const joined = await run("join", async (gateway) => {
      await gateway.joinDeal(dealId, secret!);
      return true;
    }, "You’re in. The money is waiting.");
    if (joined) router.push(`/app/deal/${dealId}`);
  };

  if (error || brief === null) {
    return (
      <p className="display mx-auto max-w-2xl pt-[16vh] text-center text-4xl">
        This invite doesn’t open deal {dealId}. Ask the client for the full link.
      </p>
    );
  }

  return (
    <section className="mx-auto max-w-3xl pt-6 text-center">
      <DitherSpheres pose={{ distance: 1.95, client: 1, freelancer: 0.4, restless: 0.3 }} className="h-52" />
      {deal && brief ? (
        <>
          <p className="mt-6 text-bone/65">{shortAddress(deal.client)} wants to hire you</p>
          <h1 className="display mt-3 text-[clamp(2.4rem,6vw,4.6rem)]">{brief.title}</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-snug text-bone/75">{brief.scope}</p>
          <dl className="mt-9 grid grid-cols-3 gap-3 text-left">
            {[
              ["Deliver within", formatSpan(deal.terms.workWindow)],
              ["They review within", formatSpan(deal.terms.reviewWindow)],
              [
                deal.terms.arbiterFee > 0n ? `Rules a dispute for ${formatUsdc(deal.terms.arbiterFee)}` : "Rules a dispute, for free",
                shortAddress(deal.terms.arbiter),
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-3xl bg-coal p-4 sm:p-5">
                <dt className="text-sm text-bone/55">{label}</dt>
                <dd className="mt-1 text-lg font-[640] sm:text-xl">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mx-auto mt-8 max-w-xl leading-relaxed text-bone/70">
            {brief.amount ? (
              <>
                The client says <span className="text-2xl font-[680] text-bone">{formatUsdc(toUsdc(brief.amount))}</span> is in
                escrow. Open the amount once you join and Truce compares the two.
              </>
            ) : (
              <>
                In escrow <Sealed value={null} className="text-2xl font-[680] text-bone" /> opens once you join.
              </>
            )}
          </p>
          <div className="mt-6">
            {playFreelancer ? (
              <Button look="cool" onClick={() => setRole("freelancer")} className="h-14 px-7">
                Switch to the freelancer <ArrowRight size={18} weight="bold" />
              </Button>
            ) : watching && deal.status === "open" ? (
              <div className="flex flex-wrap justify-center gap-3">
                <Button
                  look="cool"
                  icon={UserCirclePlus}
                  busy={pending === "guest"}
                  onClick={enterGuest}
                  tip="Makes a test wallet in this browser and lends it the gas"
                  tipSide="top"
                  className="h-14 px-7"
                >
                  {pending === "guest" ? "Lending it gas" : "Continue without a wallet"}
                </Button>
                <Button look="quiet" onClick={askForWallet} className="h-14 px-7">
                  Use my own wallet
                </Button>
              </div>
            ) : (
              <Button
                look="cool"
                icon={Handshake}
                busy={pending === "join"}
                disabled={deal.status !== "open"}
                onClick={join}
                className="h-14 px-7"
              >
                {deal.status === "open" ? "Take the job" : "Someone already joined"}
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="mt-6 flex flex-col items-center gap-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-16 w-full max-w-lg" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
    </section>
  );
}
