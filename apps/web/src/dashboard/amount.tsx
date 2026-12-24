"use client";

import { formatUsdc, type AmountField, type Deal } from "@truce/sdk";
import { useState } from "react";
import { Sealed } from "@/components/sealed";
import { Tip } from "@/components/tip";
import { useSession } from "@/session/session-provider";
import { useQuery } from "@/session/use-query";

interface SecretAmountProps {
  name: string;
  read: Parameters<typeof useQuery<bigint>>[1];
  readable?: boolean;
  className?: string;
}

export function SecretAmount({ name, read, readable = true, className }: SecretAmountProps) {
  const { mode } = useSession();
  const [asked, setAsked] = useState(false);
  const enabled = readable && (asked || mode === "practice");
  const { data, error, loading } = useQuery(name, read, { enabled });
  const value = readable && data !== undefined ? formatUsdc(data) : null;

  if (value || !readable) {
    const sealed = <Sealed value={value} className={className} label="Sealed from you" />;
    return value ? sealed : <Tip text="Sealed from you. Only the client and the freelancer can open it.">{sealed}</Tip>;
  }
  return (
    <Tip text={error ?? (asked && loading ? "Decrypting for your wallet" : "Open with a wallet signature. No gas.")}>
      <button type="button" onClick={() => setAsked(true)} className={asked && loading ? "animate-pulse" : ""}>
        <Sealed value={null} className={className} label="Sealed amount, press to open" />
      </button>
    </Tip>
  );
}

export function DealAmount({ deal, field = "pot", readable, className }: {
  deal: Deal;
  field?: AmountField;
  readable: boolean;
  className?: string;
}) {
  return (
    <SecretAmount
      name={`deal:${deal.id}:${field}:${deal.status}:${deal.round}`}
      read={(gateway) => gateway.readAmount(deal.id, field)}
      readable={readable}
      className={className}
    />
  );
}
