"use client";

import { ArrowRight, Check, CopySimple, X } from "@phosphor-icons/react";
import { invitePath, type Deal } from "@truce/sdk";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/button";
import { readNotes } from "@/session/notes";
import { useSession } from "@/session/session-provider";

const COPIED_MS = 1800;

export function InvitePanel({ deal }: { deal: Deal }) {
  const { mode, run, pending, setRole } = useSession();
  const [copied, setCopied] = useState(false);
  const { secret } = readNotes(mode, deal.id);
  const path = secret ? invitePath(deal.id, secret) : null;

  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_MS);
  };

  return (
    <div>
      {path ? (
        <button
          type="button"
          onClick={copy}
          title="Copy the invite link"
          className="group flex w-full items-center justify-between gap-4 rounded-3xl bg-bone/8 p-5 text-left transition hover:bg-bone/14"
        >
          <span className="min-w-0 truncate text-lg text-bone/80">{`truce${path}`}</span>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-client text-ink transition group-active:scale-90">
            {copied ? <Check size={20} weight="bold" /> : <CopySimple size={20} weight="bold" />}
          </span>
        </button>
      ) : (
        <p className="text-bone/70">The invite link lives in the browser that opened this deal.</p>
      )}
      <p className="mt-3 text-sm text-bone/60" aria-live="polite">
        {copied ? "Copied. Send it to the freelancer only." : "Whoever has this link can read the brief and take the job."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {mode === "practice" && path && (
          <Link
            href={path}
            onClick={() => setRole("freelancer")}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-freelancer px-6 font-[640] text-ink transition hover:bg-bone"
          >
            Open it as the freelancer <ArrowRight size={18} weight="bold" />
          </Link>
        )}
        <Button
          look="quiet"
          icon={X}
          busy={pending === "cancel"}
          tip="Takes the money back. The link stops working"
          tipSide="top"
          className="h-12"
          onClick={() => run("cancel", (gateway) => gateway.cancelDeal(deal.id), "Cancelled. Your money’s back.")}
        >
          Cancel the deal
        </Button>
      </div>
    </div>
  );
}
