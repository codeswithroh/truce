"use client";

import { Check, CopySimple, PaperPlaneTilt, SealCheck, SealWarning } from "@phosphor-icons/react";
import type { Deal, Role } from "@truce/sdk";
import { useEffect, useState } from "react";
import { keccak256, toBytes } from "viem";
import { Button } from "@/components/button";
import { readNotes, writeNotes } from "@/session/notes";
import { useSession } from "@/session/session-provider";

const matches = (deal: Deal, note: string) => keccak256(toBytes(note)) === deal.deliveryHash;

export function DeliverForm({ deal }: { deal: Deal }) {
  const { mode, run, pending } = useSession();
  const [note, setNote] = useState("");
  const send = () =>
    run(
      "deliver",
      async (gateway) => {
        await gateway.deliver(deal.id, note.trim());
        writeNotes(mode, deal.id, { delivery: note.trim() });
      },
      "Delivered. The review clock is running.",
    );
  return (
    <div className="flex flex-wrap gap-3">
      <input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Link to the finished work"
        aria-label="Link to the finished work"
        className="h-13 min-w-0 flex-1 basis-64 rounded-full bg-bone/8 px-6 text-lg placeholder:text-bone/35 focus:bg-bone/14 focus:ring-2 focus:ring-freelancer focus:outline-none"
      />
      <Button look="cool" icon={PaperPlaneTilt} disabled={!note.trim()} busy={pending === "deliver"} onClick={send} className="h-13 px-6">
        Deliver
      </Button>
    </div>
  );
}

export function DeliveryNote({ deal, role }: { deal: Deal; role: Role }) {
  const { mode, version } = useSession();
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const shared = new URLSearchParams(window.location.hash.slice(1)).get("delivery");
    if (shared) writeNotes(mode, deal.id, { delivery: shared });
    setNote(shared ?? readNotes(mode, deal.id).delivery ?? "");
  }, [mode, deal.id, version]);

  if (/^0x0+$/.test(deal.deliveryHash)) return null;
  const genuine = note !== "" && matches(deal, note);

  const share = async () => {
    const link = `${window.location.origin}/app/deal/${deal.id}#${new URLSearchParams({ delivery: note })}`;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const change = (value: string) => {
    setNote(value);
    if (matches(deal, value)) writeNotes(mode, deal.id, { delivery: value });
  };

  return (
    <div className="rounded-3xl bg-coal p-5">
      <span className="flex items-center justify-between gap-3">
        <span className="font-[640]">Delivery</span>
        {note !== "" && (
          <span className={`inline-flex items-center gap-1.5 text-sm font-[620] ${genuine ? "text-freelancer" : "text-client"}`}>
            {genuine ? <SealCheck size={18} weight="fill" /> : <SealWarning size={18} weight="fill" />}
            {genuine ? "Matches the chain" : "Not what was delivered"}
          </span>
        )}
      </span>
      {role === "freelancer" && genuine ? (
        <button type="button" onClick={share} title="Copy a link that shows the client this delivery" className="mt-3 flex w-full items-center gap-3 text-left">
          <span className="min-w-0 flex-1 truncate text-bone/75">{note}</span>
          {copied ? <Check size={19} weight="bold" /> : <CopySimple size={19} weight="bold" />}
        </button>
      ) : (
        <input
          value={note}
          onChange={(event) => change(event.target.value)}
          placeholder="Paste the link you were sent to check it"
          aria-label="Delivery link to check"
          className="mt-3 w-full bg-transparent text-bone/75 placeholder:text-bone/35 focus:outline-none"
        />
      )}
    </div>
  );
}
