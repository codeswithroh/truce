import type { ZamaSDK } from "@zama-fhe/sdk";
import {
  encodeAbiParameters,
  numberToHex,
  getContract,
  parseEventLogs,
  zeroAddress,
  type Address,
  type ContractFunctionArgs,
  type ContractFunctionName,
  type Hex,
  type PublicClient,
  type TransactionReceipt,
  type WalletClient,
} from "viem";
import { confidentialTokenAbi, rivalAbi, testUsdcAbi, truceAbi } from "./abi";
import { SHORT_BALANCE } from "./money";
import { createInviteSecret, inviteAddress, sealBrief, sealText, signJoin } from "./invite";
import {
  ENDINGS,
  STATUSES,
  type AmountField,
  type Brief,
  type Deal,
  type DealDraft,
  type Ending,
  type Limits,
  type OpenedDeal,
  type TruceGateway,
} from "./types";

export interface TruceContracts {
  truce: Address;
  token: Address;
  underlying: Address;
  rival: Address;
}

export interface ChainGatewayOptions {
  sdk: ZamaSDK;
  publicClient: PublicClient;
  walletClient: WalletClient;
  account: Address;
  contracts: TruceContracts;
  onReceipt?: ReceiptListener;
}

export type ReceiptListener = (functionName: string, hash: Hex) => void;

export type SealedKey = Awaited<ReturnType<ZamaSDK["encrypt"]>>;

type TruceWrite = ContractFunctionName<typeof truceAbi, "nonpayable">;

const TRANSFER_GAS = 21_000n;

const ZERO_HANDLE = `0x${"0".repeat(64)}`;

const TERMS_ABI = [
  {
    type: "tuple",
    components: [
      { name: "invite", type: "address" },
      { name: "arbiter", type: "address" },
      { name: "workWindow", type: "uint32" },
      { name: "reviewWindow", type: "uint32" },
      { name: "fixWindow", type: "uint32" },
      { name: "arbiterFee", type: "uint64" },
    ],
  },
  { type: "bytes" },
] as const;

const openedDealId = ({ logs }: TransactionReceipt): number => {
  const [opened] = parseEventLogs({ abi: truceAbi, logs, eventName: "DealOpened" });
  if (!opened) throw new Error("The deal was not created.");
  return Number(opened.args.dealId);
};

const truceReader = (client: PublicClient, address: Address) => getContract({ address, abi: truceAbi, client });

export class ChainGateway implements TruceGateway {
  readonly mode = "chain";
  readonly account: Address;

  private readonly contract;

  constructor(private readonly options: ChainGatewayOptions) {
    this.account = options.account;
    this.contract = truceReader(options.publicClient, options.contracts.truce);
  }

  async now(): Promise<number> {
    return Number((await this.options.publicClient.getBlock()).timestamp);
  }

  async listDeals(): Promise<Deal[]> {
    const ids = await this.contract.read.dealsOf([this.account]);
    const unique = [...new Set(ids.map(Number))].reverse();
    return Promise.all(unique.map((id) => this.getDeal(id)));
  }

  async getDeal(dealId: number): Promise<Deal> {
    const args = [BigInt(dealId)] as const;
    const [raw, history, sealedBrief, notes] = await Promise.all([
      this.contract.read.getDeal(args),
      this.contract.read.getHistory(args),
      this.contract.read.getBrief(args),
      this.contract.read.getNotes(args),
    ]);
    if (raw.client === zeroAddress) throw new Error(`Deal ${dealId} does not exist.`);
    return {
      id: dealId,
      client: raw.client,
      freelancer: raw.freelancer === zeroAddress ? null : raw.freelancer,
      terms: raw.terms,
      stageDeadline: raw.stageDeadline,
      status: STATUSES[raw.status]!,
      ending: ENDINGS[raw.ending - 1] ?? null,
      round: raw.round,
      rulingPercent: raw.rulingPercent,
      clientSealed: raw.clientSealed,
      freelancerSealed: raw.freelancerSealed,
      sealedBrief,
      notes: [...notes],
      history: history.map((moment) => ({ ...moment, status: STATUSES[moment.status]! })),
    };
  }

  async readBalance(): Promise<bigint> {
    const handle = await this.options.publicClient.readContract({
      address: this.options.contracts.token,
      abi: confidentialTokenAbi,
      functionName: "confidentialBalanceOf",
      args: [this.account],
    });
    return this.decrypt(handle, this.options.contracts.token);
  }

  async readAmount(dealId: number, field: AmountField): Promise<bigint> {
    const deal = await this.contract.read.getDeal([BigInt(dealId)]);
    return this.decrypt(deal[field], this.options.contracts.truce);
  }

  async readCaseKey(dealId: number): Promise<Hex> {
    const handle = await this.contract.read.getCaseKey([BigInt(dealId)]);
    return numberToHex(await this.decrypt(handle, this.options.contracts.truce), { size: 32 });
  }

  async readOwnLimits(dealId: number): Promise<Limits> {
    const [[ceilings, floors], deal] = await Promise.all([
      this.contract.read.getLimits([BigInt(dealId)]),
      this.contract.read.getDeal([BigInt(dealId)]),
    ]);
    const handles = deal.client.toLowerCase() === this.account.toLowerCase() ? ceilings : floors;
    const values = await this.options.sdk.decryption.decryptValues(
      handles.map((encryptedValue) => ({ encryptedValue, contractAddress: this.options.contracts.truce })),
    );
    return [BigInt(values[handles[0]]!), BigInt(values[handles[1]]!), BigInt(values[handles[2]]!)];
  }

  async addTestFunds(amount: bigint): Promise<void> {
    const { underlying, token } = this.options.contracts;
    const erc20 = { address: underlying, abi: testUsdcAbi } as const;
    await this.send({ ...erc20, functionName: "mint", args: [this.account, amount] });
    await this.send({ ...erc20, functionName: "approve", args: [token, amount] });
    await this.send({
      address: token,
      abi: confidentialTokenAbi,
      functionName: "wrap",
      args: [this.account, amount],
    });
  }

  async openDeal(draft: DealDraft): Promise<OpenedDeal> {
    if (draft.amount > (await this.readBalance())) throw new Error(SHORT_BALANCE);
    const { sdk, contracts } = this.options;
    const secret = createInviteSecret();
    const [sealedBrief, encrypted] = await Promise.all([
      sealBrief(draft.brief, secret),
      sdk.encrypt({
        values: [{ value: draft.amount, type: "euint64" }],
        contractAddress: contracts.token,
        userAddress: this.account,
      }),
    ]);
    const { arbiter, workWindow, reviewWindow, fixWindow, arbiterFee = 0n } = draft;
    const terms = { invite: inviteAddress(secret), arbiter, workWindow, reviewWindow, fixWindow, arbiterFee };
    const receipt = await this.send({
      address: contracts.token,
      abi: confidentialTokenAbi,
      functionName: "confidentialTransferAndCall",
      args: [
        contracts.truce,
        encrypted.encryptedValues[0]!,
        encrypted.inputProof,
        encodeAbiParameters(TERMS_ABI, [terms, sealedBrief]),
      ],
    });
    return { dealId: openedDealId(receipt), secret };
  }

  async challengeRival(brief: Brief, secret: Hex): Promise<OpenedDeal> {
    const receipt = await this.send({
      ...this.rival,
      functionName: "challenge",
      args: [inviteAddress(secret), await sealBrief(brief, secret)],
    });
    return { dealId: openedDealId(receipt), secret };
  }

  async askRival(dealId: number): Promise<void> {
    await this.send({ ...this.rival, functionName: "answer", args: [BigInt(dealId)] });
  }

  async readRivalLimit(dealId: number): Promise<bigint> {
    const [ceilings] = await this.contract.read.getLimits([BigInt(dealId)]);
    return this.decrypt(ceilings[0], this.options.contracts.truce);
  }

  sealCaseKey(secret: Hex): Promise<SealedKey> {
    return this.options.sdk.encrypt({
      values: [{ value: BigInt(secret), type: "euint256" }],
      contractAddress: this.options.contracts.truce,
      userAddress: this.account,
    });
  }

  async joinDeal(dealId: number, secret: Hex, prepared?: SealedKey): Promise<void> {
    const { publicClient, contracts } = this.options;
    const [signature, sealedKey] = await Promise.all([
      publicClient
        .getChainId()
        .then((chainId) => signJoin({ secret, dealId, freelancer: this.account, truce: contracts.truce, chainId })),
      prepared ?? this.sealCaseKey(secret),
    ]);
    await this.write("joinDeal", [BigInt(dealId), signature, sealedKey.encryptedValues[0]!, sealedKey.inputProof]);
  }

  cancelDeal = (dealId: number) => this.write("cancelDeal", [BigInt(dealId)]);
  release = (dealId: number) => this.write("release", [BigInt(dealId)]);
  forgo = (dealId: number) => this.write("forgo", [BigInt(dealId)]);
  claimAfterReview = (dealId: number) => this.write("claimAfterReview", [BigInt(dealId)]);
  reclaimAfterMissedWork = (dealId: number) => this.write("reclaimAfterMissedWork", [BigInt(dealId)]);
  openDispute = (dealId: number) => this.write("openDispute", [BigInt(dealId)]);
  escalate = (dealId: number) => this.write("escalate", [BigInt(dealId)]);
  rule = (dealId: number, percent: number) => this.write("rule", [BigInt(dealId), percent]);
  splitAfterSilence = (dealId: number) => this.write("splitAfterSilence", [BigInt(dealId)]);
  discloseAmount = (dealId: number, viewer: Address) => this.write("discloseAmount", [BigInt(dealId), viewer]);
  deliver = async (dealId: number, evidence: string, secret: Hex) =>
    this.write("deliver", [BigInt(dealId), await sealText(evidence, secret)]);
  addNote = async (dealId: number, text: string, secret: Hex) =>
    this.write("addNote", [BigInt(dealId), await sealText(text, secret)]);

  async sealLimits(dealId: number, limits: Limits): Promise<void> {
    const { encryptedValues, inputProof } = await this.options.sdk.encrypt({
      values: limits.map((value) => ({ value, type: "euint64" as const })),
      contractAddress: this.options.contracts.truce,
      userAddress: this.account,
    });
    const [first, second, third] = encryptedValues;
    await this.write("sealLimits", [BigInt(dealId), [first!, second!, third!], inputProof]);
  }

  async resolveRound(dealId: number): Promise<Ending | null> {
    const { sealedEnding } = await this.contract.read.getDeal([BigInt(dealId)]);
    const { clearValues, decryptionProof } = await this.options.sdk.decryption.decryptPublicValues([sealedEnding]);
    const ending = Number(clearValues[sealedEnding]);
    await this.write("resolveRound", [BigInt(dealId), ending, decryptionProof]);
    return ENDINGS[ending - 1] ?? null;
  }

  async returnGas(to: Address): Promise<void> {
    const { publicClient, walletClient } = this.options;
    const [balance, gasPrice] = await Promise.all([
      publicClient.getBalance({ address: this.account }),
      publicClient.getGasPrice(),
    ]);
    const value = balance - TRANSFER_GAS * gasPrice;
    if (value <= 0n) return;
    await walletClient.sendTransaction({
      account: walletClient.account ?? this.account,
      chain: walletClient.chain,
      to,
      value,
      gas: TRANSFER_GAS,
      gasPrice,
    });
  }

  private get rival() {
    return { address: this.options.contracts.rival, abi: rivalAbi } as const;
  }

  private async decrypt(encryptedValue: Hex, contractAddress: Address): Promise<bigint> {
    if (encryptedValue === ZERO_HANDLE) return 0n;
    const values = await this.options.sdk.decryption.decryptValues([{ encryptedValue, contractAddress }]);
    return BigInt(values[encryptedValue]!);
  }

  private async write<Name extends TruceWrite>(
    functionName: Name,
    args: ContractFunctionArgs<typeof truceAbi, "nonpayable", Name>,
  ): Promise<void> {
    await this.send({
      address: this.options.contracts.truce,
      abi: truceAbi,
      functionName,
      args,
    } as unknown as Parameters<PublicClient["simulateContract"]>[0]);
  }

  private async send(call: Parameters<PublicClient["simulateContract"]>[0]): Promise<TransactionReceipt> {
    const { publicClient, walletClient } = this.options;
    const { request } = await publicClient.simulateContract({
      ...call,
      account: walletClient.account ?? this.account,
    });
    const hash = await walletClient.writeContract(request);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error("The transaction was reverted.");
    this.options.onReceipt?.(call.functionName, hash);
    return receipt;
  }
}
