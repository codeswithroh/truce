import type { Brief, Deal, Hex, TruceGateway } from "@truce/sdk";
import { openBrief } from "@truce/sdk";
import { load, save } from "./storage";

export interface DealNotes {
  secret?: Hex;
  delivery?: string;
}

type Mode = TruceGateway["mode"];

const keyFor = (mode: Mode, dealId: number) => `${mode}:notes:${dealId}`;

export const readNotes = (mode: Mode, dealId: number) => load<DealNotes>(keyFor(mode, dealId), {});

export const writeNotes = (mode: Mode, dealId: number, notes: DealNotes) =>
  save(keyFor(mode, dealId), { ...readNotes(mode, dealId), ...notes });

export const readBrief = async (mode: Mode, deal: Deal): Promise<Brief | null> => {
  const { secret } = readNotes(mode, deal.id);
  return secret ? openBrief(deal.sealedBrief, secret).catch(() => null) : null;
};
