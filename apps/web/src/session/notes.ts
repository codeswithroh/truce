import type { Address, Brief, Deal, Hex, TruceGateway } from "@truce/sdk";
import { DEPLOYMENT, openBrief, openText } from "@truce/sdk";
import { load, save } from "./storage";

export interface DealNotes {
  secret?: Hex;
}

type Mode = TruceGateway["mode"];

const PLACE: Record<Mode, string> = { practice: "practice", chain: `chain:${DEPLOYMENT.truce.toLowerCase()}` };

const keyFor = (mode: Mode, dealId: number) => `${PLACE[mode]}:notes:${dealId}`;

export const readNotes = (mode: Mode, dealId: number) => load<DealNotes>(keyFor(mode, dealId), {});

export const writeNotes = (mode: Mode, dealId: number, notes: DealNotes) =>
  save(keyFor(mode, dealId), { ...readNotes(mode, dealId), ...notes });

export const readBrief = async (mode: Mode, deal: Deal): Promise<Brief | null> => {
  const { secret } = readNotes(mode, deal.id);
  return secret ? openBrief(deal.sealedBrief, secret).catch(() => null) : null;
};

export interface CaseEntry {
  author: Address;
  at: number;
  isDelivery: boolean;
  text: string | null;
}

export const readCase = async (mode: Mode, deal: Deal): Promise<CaseEntry[]> => {
  const { secret } = readNotes(mode, deal.id);
  return Promise.all(
    deal.notes.map(async ({ sealedText, ...entry }) => ({
      ...entry,
      text: secret ? await openText(sealedText, secret).catch(() => null) : null,
    })),
  );
};
