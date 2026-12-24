import {
  emptyPracticeState,
  PRACTICE_ACCOUNTS,
  PracticeGateway,
  toUsdc,
  type Brief,
  type Limits,
  type PracticeState,
  type PracticeStore,
  type Role,
} from "@truce/sdk";
import { load, save } from "./storage";
import { writeNotes } from "./notes";

const KEY = "practice:state:2";
const DAY = 86_400;

export type PracticeRole = Exclude<Role, "visitor">;

export const practiceStore: PracticeStore = {
  read: () => load<PracticeState>(KEY, emptyPracticeState()),
  write: (state) => save(KEY, state),
};

export const practiceGateway = (role: PracticeRole) => new PracticeGateway(practiceStore, PRACTICE_ACCOUNTS[role]);

const limits = (...values: [number, number, number]) => values.map(toUsdc) as unknown as Limits;

const SAMPLES: { brief: Brief; amount: number; until: "open" | "delivered" | "sealing" }[] = [
  {
    brief: { title: "Product photos, 24 shots", scope: "White background, two angles each, retouched." },
    amount: 960,
    until: "open",
  },
  {
    brief: { title: "Podcast intro music", scope: "Thirty seconds, stems included, two revisions." },
    amount: 1350,
    until: "delivered",
  },
  {
    brief: { title: "Storefront redesign", scope: "Five responsive pages, handed over as source files." },
    amount: 4200,
    until: "sealing",
  },
];

const COMPLAINT = "Three of the five pages are here. The cart breaks on phones.";
const DELIVERY = "https://files.example/handover-v2.zip";

export const ensurePractice = async () => {
  if (practiceStore.read().deals.length > 0) return;
  const client = practiceGateway("client");
  const freelancer = practiceGateway("freelancer");
  for (const { brief, amount, until } of SAMPLES) {
    const { dealId, secret } = await client.openDeal({
      brief: { ...brief, amount: String(amount) },
      amount: toUsdc(amount),
      arbiter: PRACTICE_ACCOUNTS.arbiter,
      workWindow: 14 * DAY,
      reviewWindow: 5 * DAY,
      fixWindow: 7 * DAY,
      arbiterFee: toUsdc(25),
    });
    writeNotes("practice", dealId, { secret });
    if (until === "open") continue;
    await freelancer.joinDeal(dealId, secret);
    await freelancer.deliver(dealId, DELIVERY, secret);
    if (until === "delivered") continue;
    await client.addNote(dealId, COMPLAINT, secret);
    await client.openDispute(dealId);
    await freelancer.sealLimits(dealId, limits(2900, 700, 2700));
  }
};

export const resetPractice = async () => {
  practiceStore.write(emptyPracticeState());
  await ensurePractice();
};
