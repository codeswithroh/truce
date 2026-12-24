import { isAddressEqual, type Address, type Hex } from "viem";
import { createInviteSecret, inviteAddress, sealBrief, sealText } from "./invite";
import { SHORT_BALANCE, toUsdc } from "./money";
import { availableActions, drawWeight, hasSealed, holdsCaseKey, MAX_ROUNDS, roleOf, settle, WINDOWS, type Action } from "./rules";
import type {
  AmountField,
  Deal,
  DealDraft,
  Ending,
  Limits,
  OpenedDeal,
  Role,
  Status,
  TruceGateway,
} from "./types";

export const PRACTICE_ACCOUNTS: Record<Exclude<Role, "visitor">, Address> = {
  client: "0xC11e000000000000000000000000000000000001",
  freelancer: "0xF1ee000000000000000000000000000000000002",
  arbiter: "0xA4b1000000000000000000000000000000000003",
};

interface PracticeVault {
  caseKey: Hex | null;
  pot: bigint;
  award: bigint;
  ceilings: Limits | null;
  floors: Limits | null;
  sealedEnding: Ending | null;
  disclosedTo: Address[];
}

export interface PracticeState {
  clockOffset: number;
  deals: Deal[];
  vaults: Record<number, PracticeVault>;
  balances: Record<Address, bigint>;
}

export const emptyPracticeState = (): PracticeState => ({
  clockOffset: 0,
  deals: [],
  vaults: {},
  balances: {
    [PRACTICE_ACCOUNTS.client]: toUsdc(25_000),
    [PRACTICE_ACCOUNTS.freelancer]: toUsdc(1_200),
    [PRACTICE_ACCOUNTS.arbiter]: 0n,
  },
});

export interface PracticeStore {
  read(): PracticeState;
  write(state: PracticeState): void;
}

const NO_LIMITS: Limits = [0n, 0n, 0n];

export class PracticeGateway implements TruceGateway {
  readonly mode = "practice";

  constructor(
    private readonly store: PracticeStore,
    readonly account: Address,
    private readonly randomByte: () => number = () => crypto.getRandomValues(new Uint8Array(1))[0]!,
  ) {}

  async now(): Promise<number> {
    return this.clock(this.store.read());
  }

  async listDeals(): Promise<Deal[]> {
    return this.store
      .read()
      .deals.filter((deal) => roleOf(deal, this.account) !== "visitor")
      .toReversed();
  }

  async getDeal(dealId: number): Promise<Deal> {
    return this.find(this.store.read(), dealId);
  }

  async readBalance(): Promise<bigint> {
    return this.store.read().balances[this.account] ?? 0n;
  }

  async readAmount(dealId: number, field: AmountField): Promise<bigint> {
    const state = this.store.read();
    const role = roleOf(this.find(state, dealId), this.account);
    const vault = state.vaults[dealId]!;
    const canRead =
      role === "client" ||
      role === "freelancer" ||
      vault.disclosedTo.some((viewer) => isAddressEqual(viewer, this.account));
    if (!canRead) throw new Error("This amount is sealed from you.");
    return vault[field];
  }

  async readCaseKey(dealId: number): Promise<Hex> {
    const state = this.store.read();
    const deal = this.find(state, dealId);
    const { caseKey } = state.vaults[dealId]!;
    if (!caseKey || !holdsCaseKey(deal, roleOf(deal, this.account))) throw new Error("This case is sealed from you.");
    return caseKey;
  }

  async readOwnLimits(dealId: number): Promise<Limits> {
    const state = this.store.read();
    const role = roleOf(this.find(state, dealId), this.account);
    const vault = state.vaults[dealId]!;
    return (role === "client" ? vault.ceilings : role === "freelancer" ? vault.floors : null) ?? NO_LIMITS;
  }

  async addTestFunds(amount: bigint): Promise<void> {
    this.change((state) => this.credit(state, this.account, amount));
  }

  async openDeal(draft: DealDraft): Promise<OpenedDeal> {
    if (draft.amount > (await this.readBalance())) throw new Error(SHORT_BALANCE);
    const secret = createInviteSecret();
    const sealedBrief = await sealBrief(draft.brief, secret);
    const { arbiter, workWindow, reviewWindow, fixWindow, amount, arbiterFee = 0n } = draft;
    return this.change((state) => {
      const dealId = state.deals.length + 1;
      const deal: Deal = {
        id: dealId,
        client: this.account,
        freelancer: null,
        terms: { invite: inviteAddress(secret), arbiter, workWindow, reviewWindow, fixWindow, arbiterFee },
        stageDeadline: 0,
        status: "none",
        ending: null,
        round: 0,
        rulingPercent: 0,
        clientSealed: false,
        freelancerSealed: false,
        sealedBrief,
        notes: [],
        history: [],
      };
      state.deals.push(deal);
      state.vaults[dealId] = { caseKey: null, pot: amount, award: 0n, ceilings: null, floors: null, sealedEnding: null, disclosedTo: [] };
      this.credit(state, this.account, -amount);
      this.record(state, deal, "open");
      return { dealId, secret };
    });
  }

  async joinDeal(dealId: number, secret: Hex): Promise<void> {
    this.act(dealId, "join", (state, deal, vault) => {
      if (!isAddressEqual(inviteAddress(secret), deal.terms.invite)) throw new Error("This invite is not valid.");
      deal.freelancer = this.account;
      vault.caseKey = secret;
      this.enter(state, deal, "working", deal.terms.workWindow);
    });
  }

  async cancelDeal(dealId: number): Promise<void> {
    this.act(dealId, "cancel", (state, deal) => this.refund(state, deal, "cancelled"));
  }

  async deliver(dealId: number, evidence: string, secret: Hex): Promise<void> {
    const sealedText = await sealText(evidence, secret);
    this.act(dealId, "deliver", (state, deal) => {
      this.keepNote(state, deal, sealedText, true);
      this.enter(state, deal, "delivered", deal.terms.reviewWindow);
    });
  }

  async addNote(dealId: number, text: string, secret: Hex): Promise<void> {
    const sealedText = await sealText(text, secret);
    this.act(dealId, "note", (state, deal) => this.keepNote(state, deal, sealedText, false));
  }

  async release(dealId: number): Promise<void> {
    this.act(dealId, "release", (state, deal) => this.payOut(state, deal));
  }

  async forgo(dealId: number): Promise<void> {
    this.act(dealId, "forgo", (state, deal) => this.refund(state, deal, "refunded"));
  }

  async claimAfterReview(dealId: number): Promise<void> {
    this.act(dealId, "claim", (state, deal) => this.payOut(state, deal));
  }

  async reclaimAfterMissedWork(dealId: number): Promise<void> {
    this.act(dealId, "reclaim", (state, deal) => this.refund(state, deal, "refunded"));
  }

  async openDispute(dealId: number): Promise<void> {
    this.act(dealId, "dispute", (state, deal) => this.nextRound(state, deal));
  }

  async sealLimits(dealId: number, limits: Limits): Promise<void> {
    this.act(dealId, "seal", (state, deal, vault) => {
      const isClient = roleOf(deal, this.account) === "client";
      if (isClient) {
        vault.ceilings = limits.map((limit) => (limit < vault.pot ? limit : vault.pot)) as unknown as Limits;
        deal.clientSealed = true;
      } else {
        vault.floors = limits;
        deal.freelancerSealed = true;
      }
      this.record(state, deal, "sealing");
      if (!hasSealed(deal, "client") || !hasSealed(deal, "freelancer")) return;

      const weight = drawWeight(this.randomByte());
      const { ending, award } = settle(vault.ceilings!, vault.floors!, vault.pot, weight);
      vault.sealedEnding = ending;
      vault.award = award;
      this.enter(state, deal, "resolving", WINDOWS.resolve);
    });
  }

  async resolveRound(dealId: number): Promise<Ending | null> {
    return this.act(dealId, "resolve", (state, deal, vault) => {
      const ending = vault.sealedEnding;
      if (!ending) {
        this.nextRound(state, deal);
        return null;
      }
      const refund = vault.pot - vault.award;
      deal.ending = ending;
      this.credit(state, deal.client, refund);
      if (ending === "fixAndFinish") {
        vault.pot = vault.award;
        this.enter(state, deal, "working", deal.terms.fixWindow);
      } else {
        this.close(state, deal, "settled");
        this.credit(state, deal.freelancer!, vault.award);
      }
      return ending;
    });
  }

  async escalate(dealId: number): Promise<void> {
    this.act(dealId, "escalate", (state, deal) => this.enter(state, deal, "ruling", WINDOWS.ruling));
  }

  async rule(dealId: number, freelancerPercent: number): Promise<void> {
    if (!Number.isInteger(freelancerPercent) || freelancerPercent < 0 || freelancerPercent > 100) {
      throw new Error("A ruling must be a whole number from 0 to 100.");
    }
    this.act(dealId, "rule", (state, deal, { pot }) => {
      const fee = deal.terms.arbiterFee < pot ? deal.terms.arbiterFee : pot;
      this.credit(state, deal.terms.arbiter, fee);
      this.applyRuling(state, deal, freelancerPercent, pot - fee);
    });
  }

  async splitAfterSilence(dealId: number): Promise<void> {
    this.act(dealId, "split", (state, deal, { pot }) => this.applyRuling(state, deal, 50, pot));
  }

  async discloseAmount(dealId: number, viewer: Address): Promise<void> {
    this.act(dealId, "disclose", (_state, _deal, vault) => {
      vault.disclosedTo.push(viewer);
    });
  }

  async skipTime(seconds: number): Promise<void> {
    this.change((state) => {
      state.clockOffset += seconds;
    });
  }

  private clock(state: PracticeState): number {
    return Math.floor(Date.now() / 1000) + state.clockOffset;
  }

  private find(state: PracticeState, dealId: number): Deal {
    const deal = state.deals.find((candidate) => candidate.id === dealId);
    if (!deal) throw new Error(`Deal ${dealId} does not exist.`);
    return deal;
  }

  private change<Result>(mutate: (state: PracticeState) => Result): Result {
    const state = structuredClone(this.store.read());
    const result = mutate(state);
    this.store.write(state);
    return result;
  }

  private act<Result>(
    dealId: number,
    action: Action,
    mutate: (state: PracticeState, deal: Deal, vault: PracticeVault) => Result,
  ): Result {
    return this.change((state) => {
      const deal = this.find(state, dealId);
      const allowed = availableActions(deal, roleOf(deal, this.account), this.clock(state));
      if (!allowed.includes(action)) throw new Error("This step is not available right now.");
      return mutate(state, deal, state.vaults[dealId]!);
    });
  }

  private keepNote(state: PracticeState, deal: Deal, sealedText: Hex, isDelivery: boolean): void {
    deal.notes.push({ author: this.account, at: this.clock(state), isDelivery, sealedText });
  }

  private record(state: PracticeState, deal: Deal, status: Status): void {
    deal.status = status;
    deal.history.push({ actor: this.account, at: this.clock(state), status, round: deal.round });
  }

  private enter(state: PracticeState, deal: Deal, status: Status, window: number): void {
    this.record(state, deal, status);
    deal.stageDeadline = this.clock(state) + window;
  }

  private close(state: PracticeState, deal: Deal, status: Status): void {
    this.record(state, deal, status);
    deal.stageDeadline = 0;
  }

  private credit(state: PracticeState, account: Address, amount: bigint): void {
    state.balances[account] = (state.balances[account] ?? 0n) + amount;
  }

  private nextRound(state: PracticeState, deal: Deal): void {
    if (deal.round === MAX_ROUNDS) {
      this.enter(state, deal, "ruling", WINDOWS.ruling);
      return;
    }
    deal.round += 1;
    deal.clientSealed = false;
    deal.freelancerSealed = false;
    this.enter(state, deal, "sealing", WINDOWS.round);
  }

  private payOut(state: PracticeState, deal: Deal): void {
    this.close(state, deal, "paid");
    this.credit(state, deal.freelancer!, state.vaults[deal.id]!.pot);
  }

  private refund(state: PracticeState, deal: Deal, status: Status): void {
    this.close(state, deal, status);
    this.credit(state, deal.client, state.vaults[deal.id]!.pot);
  }

  private applyRuling(state: PracticeState, deal: Deal, percent: number, amount: bigint): void {
    const freelancerCut = (amount * BigInt(percent)) / 100n;
    deal.rulingPercent = percent;
    this.close(state, deal, "ruled");
    this.credit(state, deal.freelancer!, freelancerCut);
    this.credit(state, deal.client, amount - freelancerCut);
  }
}
