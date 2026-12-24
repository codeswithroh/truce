import type { Address, Brief, Deal, Hex, Role, TruceGateway } from "@truce/sdk";
import { DEPLOYMENT, openBrief, openText } from "@truce/sdk";
import { load, save } from "./storage";

type Mode = TruceGateway["mode"];

const PLACE: Record<Mode, string> = { practice: "practice", chain: `chain:${DEPLOYMENT.truce.toLowerCase()}` };

const keyFor = (mode: Mode, dealId: number, role: Role) =>
  `${PLACE[mode]}:${role === "arbiter" ? "arbiter-key" : "case-key"}:${dealId}`;

export const readCaseKey = (mode: Mode, dealId: number, role: Role): Hex | null =>
  load<Hex | null>(keyFor(mode, dealId, role), null);

export const keepCaseKey = (mode: Mode, dealId: number, secret: Hex, role: Role = "visitor") =>
  save(keyFor(mode, dealId, role), secret);

export const readBrief = async (deal: Deal, secret: Hex | null): Promise<Brief | null> =>
  secret ? openBrief(deal.sealedBrief, secret).catch(() => null) : null;

export interface CaseEntry {
  author: Address;
  at: number;
  isDelivery: boolean;
  text: string | null;
}

export const readCase = (deal: Deal, secret: Hex | null): Promise<CaseEntry[]> =>
  Promise.all(
    deal.notes.map(async ({ sealedText, ...entry }) => ({
      ...entry,
      text: secret ? await openText(sealedText, secret).catch(() => null) : null,
    })),
  );
