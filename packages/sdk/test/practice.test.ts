import { beforeEach, describe, expect, it } from "vitest";
import {
  drawWeight,
  emptyPracticeState,
  openBrief,
  parseInviteHash,
  PRACTICE_ACCOUNTS,
  PracticeGateway,
  settle,
  toUsdc,
  WEIGHT_MAX,
  WEIGHT_MIN,
  whoseMove,
  type Limits,
  type PracticeState,
} from "../src";

const DAY = 86_400;
const limits = (a: number, b: number, c: number): Limits => [toUsdc(a), toUsdc(b), toUsdc(c)];

let state: PracticeState;
const store = { read: () => state, write: (next: PracticeState) => void (state = next) };
const as = (role: keyof typeof PRACTICE_ACCOUNTS) => new PracticeGateway(store, PRACTICE_ACCOUNTS[role], () => 128);

const total = () =>
  Object.values(state.balances).reduce((sum, value) => sum + value, 0n);

async function startDispute() {
  const { dealId, secret } = await as("client").openDeal({
    brief: { title: "Logo", scope: "Three concepts" },
    amount: toUsdc(10_000),
    arbiter: PRACTICE_ACCOUNTS.arbiter,
    workWindow: 14 * DAY,
    reviewWindow: 5 * DAY,
    fixWindow: 7 * DAY,
  });
  await as("freelancer").joinDeal(dealId, secret);
  await as("freelancer").deliver(dealId, "https://example.com/logo");
  await as("client").openDispute(dealId);
  return { dealId, secret };
}

async function playRound(dealId: number, ceilings: Limits, floors: Limits) {
  await as("client").sealLimits(dealId, ceilings);
  await as("freelancer").sealLimits(dealId, floors);
  return as("client").resolveRound(dealId);
}

beforeEach(() => {
  state = emptyPracticeState();
});

describe("settlement rules", () => {
  it("keeps every draw inside the published band", () => {
    const weights = Array.from({ length: 256 }, (_, byte) => drawWeight(byte));
    expect(Math.min(...weights)).toBe(WEIGHT_MIN);
    expect(Math.max(...weights)).toBe(WEIGHT_MAX);
  });

  it("never pays outside either limit, even for tiny gaps", () => {
    for (let gap = 0n; gap < 20n; gap++) {
      for (const weight of [WEIGHT_MIN, WEIGHT_MAX]) {
        const { award } = settle([1_000n + gap, 0n, 0n], [1_000n, 9n, 9n], 5_000n, weight);
        expect(award >= 1_000n && award <= 1_000n + gap).toBe(true);
      }
    }
  });

  it("caps the client at the deposit", () => {
    expect(settle([99n, 0n, 0n], [60n, 9n, 9n], 50n, WEIGHT_MIN).ending).toBeNull();
  });
});

describe("practice mode", () => {
  it("settles on the ending with the most room and conserves money", async () => {
    const before = total();
    const { dealId } = await startDispute();
    const ending = await playRound(dealId, limits(6_000, 1_000, 5_000), limits(4_000, 2_000, 4_500));
    expect(ending).toBe("clientKeepsWork");
    expect((await as("client").getDeal(dealId)).status).toBe("settled");
    expect(total()).toBe(before);
  });

  it("reopens work after a fix-and-finish settlement", async () => {
    const { dealId } = await startDispute();
    await playRound(dealId, limits(0, 0, 8_000), limits(9_000, 9_000, 6_000));
    const deal = await as("freelancer").getDeal(dealId);
    expect(deal.status).toBe("working");
    expect(whoseMove(deal, await as("freelancer").now())).toEqual(["freelancer"]);
  });

  it("sends three failed rounds to the arbiter, who rules blind", async () => {
    const { dealId } = await startDispute();
    for (let round = 0; round < 3; round++) await playRound(dealId, limits(1, 1, 1), limits(2, 2, 2));
    await expect(as("arbiter").readAmount(dealId, "pot")).rejects.toThrow();
    await as("arbiter").rule(dealId, 35);
    expect(await as("freelancer").readBalance()).toBe(toUsdc(1_200 + 3_500));
  });

  it("only offers late steps once the clock has passed", async () => {
    const { dealId } = await startDispute();
    await expect(as("client").escalate(dealId)).rejects.toThrow();
    await as("client").skipTime(4 * DAY);
    await as("client").escalate(dealId);
    expect((await as("client").getDeal(dealId)).status).toBe("ruling");
  });

  it("opens the brief only with the invite secret", async () => {
    const { dealId, secret } = await startDispute();
    const { sealedBrief } = await as("freelancer").getDeal(dealId);
    expect((await openBrief(sealedBrief, secret)).title).toBe("Logo");
    await expect(openBrief(sealedBrief, `0x${"11".repeat(32)}`)).rejects.toThrow();
    expect(parseInviteHash(`#${secret.slice(2)}`)).toBe(secret);
  });
});
