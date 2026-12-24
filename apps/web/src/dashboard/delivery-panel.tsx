"use client";

import { PaperPlaneTilt } from "@phosphor-icons/react";
import type { Deal } from "@truce/sdk";
import { useState } from "react";
import { Button } from "@/components/button";
import { readNotes } from "@/session/notes";
import { useSession } from "@/session/session-provider";

export function DeliverForm({ deal }: { deal: Deal }) {
  const { mode, run, pending } = useSession();
  const [link, setLink] = useState("");
  const { secret } = readNotes(mode, deal.id);
  if (!secret) return <p className="text-bone/70">Open this deal from its invite link first. That link holds the key.</p>;
  return (
    <div className="flex flex-wrap gap-3">
      <input
        value={link}
        maxLength={1500}
        onChange={(event) => setLink(event.target.value)}
        placeholder="Link to the finished work"
        aria-label="Link to the finished work"
        className="h-13 min-w-0 flex-1 basis-64 rounded-full bg-bone/8 px-6 text-lg placeholder:text-bone/35 focus:bg-bone/14 focus:ring-2 focus:ring-freelancer focus:outline-none"
      />
      <Button
        look="cool"
        icon={PaperPlaneTilt}
        disabled={!link.trim()}
        busy={pending === "deliver"}
        onClick={() => run("deliver", (gateway) => gateway.deliver(deal.id, link.trim(), secret), "Delivered. The review clock is running.")}
        className="h-13 px-6"
      >
        Deliver
      </Button>
    </div>
  );
}
