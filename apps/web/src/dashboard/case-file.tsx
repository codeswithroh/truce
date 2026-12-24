"use client";

import { ArrowUpRight, Check, Gavel, PaperPlaneRight } from "@phosphor-icons/react";
import { availableActions, casePath, roleOf, type Deal, type Role } from "@truce/sdk";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Sealed } from "@/components/sealed";
import { readCase, readNotes, type CaseEntry } from "@/session/notes";
import { useSession } from "@/session/session-provider";
import { useCopy } from "@/session/use-copy";
import { useQuery } from "@/session/use-query";

const BUBBLES: Record<Role, string> = {
  client: "mr-auto rounded-bl-md bg-client text-ink",
  freelancer: "ml-auto rounded-br-md bg-freelancer text-ink",
  arbiter: "mx-auto bg-bone text-ink",
  visitor: "mx-auto bg-bone text-ink",
};

const linkIn = (text: string) => (/^https?:\/\/\S+$/i.test(text) ? text : null);

export function CaseFile({ deal, role, now }: { deal: Deal; role: Role; now: number }) {
  const { mode, run, pending } = useSession();
  const { data: entries } = useQuery(`case:${deal.id}:${deal.notes.length}`, () => readCase(mode, deal));
  const { secret } = readNotes(mode, deal.id);
  const { copied, copy } = useCopy();
  const [text, setText] = useState("");
  const canWrite = secret !== undefined && availableActions(deal, role, now).includes("note");
  const party = role === "client" || role === "freelancer";
  if (!deal.notes.length && !canWrite) return null;

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!secret || !text.trim()) return;
    const sent = await run("note", async (gateway) => {
      await gateway.addNote(deal.id, text.trim(), secret);
      return true;
    });
    if (sent) setText("");
  };

  return (
    <div className="rounded-3xl bg-coal p-5">
      <span className="flex items-center justify-between gap-3">
        <span className="font-[640]">Case file</span>
        {party && secret && (
          <Button
            look="quiet"
            icon={copied ? Check : Gavel}
            tip="Copy a link that lets the arbiter read the job and these notes. It never shows the amount"
            tipSide="top"
            onClick={() => copy(`${window.location.origin}${casePath(deal.id, secret, mode)}`)}
            className="h-9 !text-sm"
          >
            {copied ? "Copied" : "Arbiter link"}
          </Button>
        )}
      </span>
      <ol className="mt-4 grid gap-2">
        <AnimatePresence initial={false}>
          {(entries ?? []).map((entry, index) => (
            <motion.li
              key={index}
              initial={{ opacity: 0, scale: 0.85, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 340, damping: 26 }}
              className={`max-w-[88%] min-w-0 rounded-2xl px-4 py-2.5 text-[15px] leading-snug font-[560] ${BUBBLES[roleOf(deal, entry.author)]}`}
            >
              <Entry entry={entry} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      {canWrite && (
        <form onSubmit={send} className="mt-3 flex items-center gap-2">
          <input
            value={text}
            maxLength={1500}
            onChange={(event) => setText(event.target.value)}
            placeholder={party ? "Add your side" : "Ask them something"}
            aria-label="Add a note to the case file"
            className="h-11 min-w-0 flex-1 rounded-full bg-bone/8 px-4 placeholder:text-bone/35 focus:ring-2 focus:ring-client focus:outline-none"
          />
          <Button
            type="submit"
            look="quiet"
            icon={PaperPlaneRight}
            tip="Seal it for the two sides and the arbiter. It can’t be removed"
            tipSide="top"
            disabled={!text.trim()}
            busy={pending === "note"}
          />
        </form>
      )}
    </div>
  );
}

function Entry({ entry }: { entry: CaseEntry }) {
  if (entry.text === null) return <Sealed value={null} label="Sealed note" />;
  const href = linkIn(entry.text);
  return (
    <>
      {entry.isDelivery && <span className="block text-xs font-[660] text-ink/80">Delivered</span>}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 underline underline-offset-3">
          <span className="truncate">{href.replace(/^https?:\/\//, "")}</span> <ArrowUpRight size={15} weight="bold" className="shrink-0" />
        </a>
      ) : (
        <span className="break-words">{entry.text}</span>
      )}
    </>
  );
}
