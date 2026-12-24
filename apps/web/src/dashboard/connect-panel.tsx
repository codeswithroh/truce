"use client";

import { ArrowUpRight, Flask } from "@phosphor-icons/react";
import { Button } from "@/components/button";
import { DitherSpheres } from "@/components/dither-spheres";
import { useSession } from "@/session/session-provider";

const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";
const POSE = { distance: 2.5, client: 0.16, freelancer: 0.16, restless: 0.4 };

export function ConnectPanel() {
  const { wallets, connect, pending, setMode } = useSession();
  return (
    <section className="mx-auto mt-[6vh] max-w-xl text-center">
      <DitherSpheres pose={POSE} className="h-44" />
      <h1 className="display mt-6 text-5xl">Bring a wallet.</h1>
      <p className="mx-auto mt-4 max-w-md leading-snug text-bone/70">
        Testnet deals use real encryption on BSC testnet with test money. You need a browser wallet and a little{" "}
        <a href={FAUCET} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-bone underline underline-offset-3">
          test BNB <ArrowUpRight size={13} weight="bold" />
        </a>
        .
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {wallets.map((wallet) => (
          <Button key={wallet.id} busy={pending === "connect"} onClick={() => connect(wallet)} className="h-13 px-6">
            <img src={wallet.icon} alt="" className="h-6 w-6 rounded-md" /> {wallet.name}
          </Button>
        ))}
        <Button look={wallets.length ? "quiet" : "main"} icon={Flask} onClick={() => setMode("practice")} className="h-13 px-6">
          Practice without one
        </Button>
      </div>
      {wallets.length === 0 && <p className="mt-6 text-sm text-bone/55">No wallet found in this browser.</p>}
    </section>
  );
}
