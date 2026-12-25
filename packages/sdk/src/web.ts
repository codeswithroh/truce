import { indexedDBStorage, NotEntitledError } from "@zama-fhe/sdk";
import { web } from "@zama-fhe/sdk/web";
import {
  createWalletClient,
  custom,
  type Address,
  type EIP1193Provider,
  type Hex,
  type WalletClient,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { rivalAbi } from "./abi";
import type { ReceiptListener } from "./chain-gateway";
import { DUEL_BRIEF, OUT_OF_GAS, reportSteps, setUpDuel, takeSeat, type Duel, type Seat, type StepListener } from "./duel";
import { DUEL_GAS, GUEST_GAS, TAP_ADDRESSES, TAP_KEYS, TAP_RESERVE, shuffled } from "./gas-tap";
import { createFheGateway, createReader, rpcTransport } from "./fhe-gateway";
import { DEPLOYMENT, NETWORK } from "./networks";
import { readSealedValues } from "./record";
import type { Range } from "./rules";
import { ENDINGS } from "./types";

const publicClient = createReader();

const injectedWallet = (provider: EIP1193Provider, account?: Address) =>
  createWalletClient({ account, chain: NETWORK, transport: custom(provider) });

const localWallet = (privateKey: Hex) =>
  createWalletClient({ account: privateKeyToAccount(privateKey), chain: NETWORK, transport: rpcTransport() });

const gatewayFor = (walletClient: WalletClient, account: Address, onReceipt?: ReceiptListener) =>
  createFheGateway({ account, publicClient, walletClient, relayer: web(), storage: indexedDBStorage, onReceipt });

const sendPayment = (wallet: WalletClient, to: Address, value: bigint) =>
  wallet.sendTransaction({ account: wallet.account!, chain: NETWORK, to, value });

const pay = async (wallet: WalletClient, to: Address, value: bigint) => {
  const hash = await sendPayment(wallet, to, value);
  await publicClient.waitForTransactionReceipt({ hash });
};

export const connectWallet = async (provider: EIP1193Provider): Promise<Address> => {
  const wallet = injectedWallet(provider);
  const [account] = await wallet.requestAddresses();
  if (!account) throw new Error("No account was shared.");
  if ((await wallet.getChainId()) !== NETWORK.id) {
    await wallet.switchChain({ id: NETWORK.id }).catch(() => wallet.addChain({ chain: NETWORK }));
  }
  return account;
};

export const createWebGateway = (provider: EIP1193Provider, account: Address) =>
  gatewayFor(injectedWallet(provider, account), account);

export const createLocalGateway = (privateKey: Hex, onReceipt?: ReceiptListener) => {
  const wallet = localWallet(privateKey);
  return gatewayFor(wallet, wallet.account.address, onReceipt);
};

export const createStrangerGateway = (onReceipt?: ReceiptListener) => createLocalGateway(generatePrivateKey(), onReceipt);

export const readGas = (address: Address): Promise<bigint> => publicClient.getBalance({ address });

export const sendGas = (privateKey: Hex, to: Address, value: bigint) => pay(localWallet(privateKey), to, value);

export const sendGasFromWallet = async (provider: EIP1193Provider, to: Address, value: bigint) =>
  pay(injectedWallet(provider, await connectWallet(provider)), to, value);

export const readSealedDeal = (dealId: number) => readSealedValues(publicClient, DEPLOYMENT.truce, dealId);

export interface BreakIn {
  stranger: Address;
  opened: bigint | null;
}

const refusedOr = <Value>(reading: Promise<Value>): Promise<Value | null> =>
  reading.catch((error) => {
    if (error instanceof NotEntitledError) return null;
    throw error;
  });

const sponsorFrom = async (tap: Hex, { gateway, secret }: Seat, onStep: StepListener): Promise<number> => {
  const gas = await sendPayment(localWallet(tap), gateway.account, DUEL_GAS);
  const funded = publicClient.waitForTransactionReceipt({ hash: gas }).then(() => onStep("wallet", gas));
  const { dealId } = await createLocalGateway(tap, reportSteps(onStep)).challengeRival(DUEL_BRIEF, secret);
  await funded;
  return dealId;
};

const fromTap = async <Result>(work: (tap: Hex) => Promise<Result>): Promise<Result> => {
  for (const tap of shuffled(TAP_KEYS)) {
    if ((await readGas(privateKeyToAccount(tap).address)) < DUEL_GAS + TAP_RESERVE) continue;
    const outcome = await work(tap).then(
      (result) => ({ result }),
      () => null,
    );
    if (outcome) return outcome.result;
  }
  throw new Error(OUT_OF_GAS);
};

const sponsorWith = (onStep: StepListener) => (seat: Seat): Promise<number> => fromTap((tap) => sponsorFrom(tap, seat, onStep));

export const borrowGas = (to: Address): Promise<void> => fromTap((tap) => sendGas(tap, to, GUEST_GAS));

export const prepareSeat = (onStep: StepListener): Promise<Seat> => takeSeat(createStrangerGateway(reportSteps(onStep)));

export const startDuel = async (seat: Promise<Seat>, onStep: StepListener): Promise<Duel> =>
  setUpDuel(await seat, sponsorWith(onStep));

const readRival = { address: DEPLOYMENT.rival, abi: rivalAbi } as const;

export const readRivalRanges = (): Promise<Range[]> =>
  Promise.all(
    ENDINGS.map((_, index) => publicClient.readContract({ ...readRival, functionName: "rangeOf", args: [index + 1] })),
  );

export const returnDuelGas = ({ gateway }: Duel) => gateway.returnGas(shuffled(TAP_ADDRESSES)[0]!);

export const tryToReadRival = ({ gateway, dealId }: Duel) => refusedOr(gateway.readRivalLimit(dealId));

export const countDuels = async (): Promise<number> =>
  Number(await publicClient.readContract({ ...readRival, functionName: "duels" }));

export const tryToOpenAsStranger = async (dealId: number): Promise<BreakIn> => {
  const gateway = createStrangerGateway();
  const opened = await refusedOr(gateway.readAmount(dealId, "pot"));
  return { stranger: gateway.account, opened };
};
