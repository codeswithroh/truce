"use client";

import { Eye } from "@phosphor-icons/react";
import type { Address, Deal } from "@truce/sdk";
import { useState } from "react";
import { isAddress } from "viem";
import { Button } from "@/components/button";
import { useSession } from "@/session/session-provider";

export function Disclose({ deal }: { deal: Deal }) {
  const { run, pending } = useSession();
  const [viewer, setViewer] = useState("");
  const share = async () => {
    const done = await run("disclose", async (gateway) => {
      await gateway.discloseAmount(deal.id, viewer as Address);
      return true;
    }, "They can open the amount now.");
    if (done) setViewer("");
  };
  return (
    <div className="rounded-3xl bg-coal p-5">
      <span className="font-[640]">Show the amount to someone</span>
      <p className="mt-1 text-sm leading-snug text-bone/60">Say, your accountant. They see the amount and no limits. You can’t take it back.</p>
      <span className="mt-3 flex items-center gap-2">
        <input
          value={viewer}
          spellCheck={false}
          onChange={(event) => setViewer(event.target.value.trim())}
          placeholder="0x…"
          aria-label="Wallet that may open the amount"
          className="h-11 min-w-0 flex-1 rounded-full bg-bone/8 px-4 placeholder:text-bone/35 focus:ring-2 focus:ring-client focus:outline-none"
        />
        <Button
          look="quiet"
          icon={Eye}
          tip="Let this wallet open the amount"
          tipSide="top"
          disabled={!isAddress(viewer)}
          busy={pending === "disclose"}
          onClick={share}
        />
      </span>
    </div>
  );
}
