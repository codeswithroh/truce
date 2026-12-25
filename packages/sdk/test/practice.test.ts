import { beforeEach, describe, expect, it } from "vitest";
import {
  casePath,
  ceilingBounds,
  invitePath,
  pointsToTestnet,
  drawWeight,
  emptyPracticeState,
  openBrief,
  openText,
  parseInviteHash,
  payoutOf,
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
const FEE = toUsdc(100);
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
    arbiterFee: FEE,
  });
  await as("freelancer").joinDeal(dealId, secret);
  await as("freelancer").deliver(dealId, "https://example.com/logo", secret);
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
    expect(await as("freelancer").readBalance()).toBe(toUsdc(1_200 + 3_465));
  });

  it("pays the arbiter for ruling and nothing for silence", async () => {
    const before = total();
    const { dealId } = await startDispute();
    await as("client").skipTime(4 * DAY);
    await as("client").escalate(dealId);
    await as("arbiter").rule(dealId, 50);
    expect(await as("arbiter").readBalance()).toBe(FEE);

    const second = await startDispute();
    await as("client").skipTime(4 * DAY);
    await as("client").escalate(second.dealId);
    await as("client").skipTime(15 * DAY);
    await as("client").splitAfterSilence(second.dealId);
    expect(await as("arbiter").readBalance()).toBe(FEE);
    expect(total()).toBe(before);
  });

  it("keeps the delivery and the case notes sealed without the secret", async () => {
    const { dealId, secret } = await startDispute();
    await as("client").addNote(dealId, "Two pages are missing.", secret);
    const { notes } = await as("arbiter").getDeal(dealId);
    expect(notes.map(({ isDelivery }) => isDelivery)).toEqual([true, false]);
    expect(await openText(notes[1]!.sealedText, secret)).toBe("Two pages are missing.");
    await expect(openText(notes[0]!.sealedText, `0x${"11".repeat(32)}`)).rejects.toThrow();
  });

  it("only offers late steps once the clock has passed", async () => {
    const { dealId } = await startDispute();
    await expect(as("client").escalate(dealId)).rejects.toThrow();
    await as("client").skipTime(4 * DAY);
    await as("client").escalate(dealId);
    expect((await as("client").getDeal(dealId)).status).toBe("ruling");
  });

  it("hands the arbiter the case key only when the case arrives", async () => {
    const { dealId, secret } = await startDispute();
    expect(await as("client").readCaseKey(dealId)).toBe(secret);
    expect(await as("freelancer").readCaseKey(dealId)).toBe(secret);
    await expect(as("arbiter").readCaseKey(dealId)).rejects.toThrow("sealed from you");
    await expect(as("arbiter").addNote(dealId, "Too soon", secret)).rejects.toThrow("not available");
    for (let round = 0; round < 3; round++) await playRound(dealId, limits(0, 0, 0), limits(9000, 9000, 9000));
    expect(await as("arbiter").readCaseKey(dealId)).toBe(secret);
  });

  it("opens the brief only with the invite secret", async () => {
    const { dealId, secret } = await startDispute();
    const { sealedBrief } = await as("freelancer").getDeal(dealId);
    expect((await openBrief(sealedBrief, secret)).title).toBe("Logo");
    await expect(openBrief(sealedBrief, `0x${"11".repeat(32)}`)).rejects.toThrow();
    expect(parseInviteHash(`#${secret.slice(2)}`)).toBe(secret);
  });

  it("reports the payout that each side really received", async () => {
    const pots = () => ({ ...state.balances });
    const gained = (before: Record<string, bigint>, role: keyof typeof PRACTICE_ACCOUNTS) =>
      state.balances[PRACTICE_ACCOUNTS[role]]! - before[PRACTICE_ACCOUNTS[role]]!;
    const expectPayout = async (dealId: number, before: Record<string, bigint>) => {
      const client = as("client");
      const [deal, pot, award] = await Promise.all([
        client.getDeal(dealId),
        client.readAmount(dealId, "pot"),
        client.readAmount(dealId, "award"),
      ]);
      expect(payoutOf(deal, pot, award)).toEqual({
        client: gained(before, "client"),
        freelancer: gained(before, "freelancer"),
        arbiter: gained(before, "arbiter"),
      });
    };

    const settled = await startDispute();
    const beforeSettlement = pots();
    await playRound(settled.dealId, limits(6000, 0, 0), limits(4000, 1, 1));
    await expectPayout(settled.dealId, beforeSettlement);

    for (const silent of [false, true]) {
      const { dealId } = await startDispute();
      for (let round = 0; round < 3; round++) await playRound(dealId, limits(0, 0, 0), limits(9000, 9000, 9000));
      const beforeRuling = pots();
      if (silent) {
        await as("client").skipTime(15 * DAY);
        await as("client").splitAfterSilence(dealId);
      } else {
        await as("arbiter").rule(dealId, 37);
      }
      await expectPayout(dealId, beforeRuling);
    }
  });
});

describe("deal links", () => {
  const secret = `0x${"ab".repeat(32)}` as const;
  const parse = (path: string) => new URL(path, "https://truce.test");

  it("tells a fresh browser which network the deal is on", () => {
    for (const makePath of [invitePath, casePath]) {
      expect(pointsToTestnet(parse(makePath(4, secret)).search)).toBe(true);
      expect(pointsToTestnet(parse(makePath(4, secret, "practice")).search)).toBe(false);
      expect(parseInviteHash(parse(makePath(4, secret)).hash)).toBe(secret);
    }
  });
});

describe("what an award gives away", () => {
  const floor = toUsdc(2300);
  const pot = toUsdc(4200);

  it("always leaves the true limit inside the bounds, and more than one candidate", () => {
    for (const ceiling of [2300, 2300.000001, 2301, 2650, 2900, 4200].map(toUsdc)) {
      for (let byte = 0; byte < 256; byte++) {
        const { award } = settle([0n, 0n, ceiling], [pot, pot, floor], pot, drawWeight(byte));
        const { lowest, highest } = ceilingBounds(floor, award);
        expect(lowest <= ceiling && ceiling <= highest).toBe(true);
        expect(highest).toBeGreaterThan(lowest);
      }
    }
  });
});
