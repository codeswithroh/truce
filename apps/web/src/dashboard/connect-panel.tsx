"use client";

import { ArrowUpRight, Flask, UserCirclePlus, UsersThree } from "@phosphor-icons/react";
import { CrewPanel } from "./crew-panel";
import { Button } from "@/components/button";
import { SHOWCASE_PATH } from "@/lib/showcase";
import { DitherSpheres } from "@/components/dither-spheres";
import Link from "next/link";
import { useSession } from "@/session/session-provider";

export const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";
const POSE = { distance: 2.5, client: 0.16, freelancer: 0.16, restless: 0.4 };

export function ConnectPanel() {
  const { wallets, connect, pending, setMode, enterGuest, crew, assembleCrew } = useSession();
  if (crew) return <CrewPanel keys={crew} />;
  return (
    <section className="mx-auto mt-[6vh] max-w-xl text-center">
      <DitherSpheres pose={POSE} className="h-44" />
      <h1 className="display mt-6 text-5xl">Pick a seat.</h1>
      <p className="mx-auto mt-4 max-w-md leading-snug text-bone/70">
        Testnet deals use real encryption on BSC testnet with test money. A guest wallet is made in this browser and we lend it the
        gas. Your own wallet, or a cast of three, needs a little{" "}
        <a href={FAUCET} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-bone underline underline-offset-3">
          test BNB <ArrowUpRight size={13} weight="bold" />
        </a>
        .
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button
          look="main"
          icon={UserCirclePlus}
          busy={pending === "guest"}
          onClick={enterGuest}
          tip="Nothing to install. Good for either side of a deal"
          tipSide="top"
          className="h-13 px-6"
        >
          {pending === "guest" ? "Lending it gas" : "Use a guest wallet"}
        </Button>
        {wallets.map((wallet) => (
          <Button key={wallet.id} busy={pending === "connect"} onClick={() => connect(wallet)} className="h-13 px-6">
            <img src={wallet.icon} alt="" className="h-6 w-6 rounded-md" /> {wallet.name}
          </Button>
        ))}
        <Button
          look="quiet"
          icon={UsersThree}
          onClick={assembleCrew}
          tip="Makes three test wallets in this browser, so you can run a whole dispute alone"
          tipSide="top"
          className="h-13 px-6"
        >
          Play all three sides
        </Button>
        <Button look="quiet" icon={Flask} onClick={() => setMode("practice")} className="h-13 px-6">
          Practice without one
        </Button>
      </div>
      <p className="mt-7 text-bone/70">
        Short on time?{" "}
        <Link href="/duel" className="underline underline-offset-4 hover:text-bone">
          Play a live round
        </Link>{" "}
        or{" "}
        <Link href={SHOWCASE_PATH} className="underline underline-offset-4 hover:text-bone">
          look around a finished dispute
        </Link>
        .
      </p>
    </section>
  );
}
