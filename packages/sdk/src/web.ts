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
import { DUEL_BRIEF, OUT_OF_GAS, setUpDuel, takeSeat, type Duel, type DuelStep, type Seat } from "./duel";
import { DUEL_GAS, TAP_ADDRESSES, TAP_KEYS, TAP_RESERVE, shuffled } from "./gas-tap";
import { createFheGateway, createReader, rpcTransport } from "./fhe-gateway";
import { DEPLOYMENT, NETWORK } from "./networks";
import { readSealedValues } from "./record";

const publicClient = createReader();

const injectedWallet = (provider: EIP1193Provider, account?: Address) =>
  createWalletClient({ account, chain: NETWORK, transport: custom(provider) });

const localWallet = (privateKey: Hex) =>
  createWalletClient({ account: privateKeyToAccount(privateKey), chain: NETWORK, transport: rpcTransport() });

const gatewayFor = (walletClient: WalletClient, account: Address) =>
  createFheGateway({ account, publicClient, walletClient, relayer: web(), storage: indexedDBStorage });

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

export const createLocalGateway = (privateKey: Hex) => {
  const wallet = localWallet(privateKey);
  return gatewayFor(wallet, wallet.account.address);
};

export const createStrangerGateway = () => createLocalGateway(generatePrivateKey());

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

const sponsorFrom = async (tap: Hex, { gateway, secret }: Seat): Promise<number> => {
  const gas = await sendPayment(localWallet(tap), gateway.account, DUEL_GAS);
  const { dealId } = await createLocalGateway(tap).challengeRival(DUEL_BRIEF, secret);
  await publicClient.waitForTransactionReceipt({ hash: gas });
  return dealId;
};

const sponsor = async (seat: Seat): Promise<number> => {
  for (const tap of shuffled(TAP_KEYS)) {
    if ((await readGas(privateKeyToAccount(tap).address)) < DUEL_GAS + TAP_RESERVE) continue;
    const dealId = await sponsorFrom(tap, seat).catch(() => null);
    if (dealId !== null) return dealId;
  }
  throw new Error(OUT_OF_GAS);
};

export const prepareSeat = (): Promise<Seat> => takeSeat(createStrangerGateway());

export const startDuel = (seat: Promise<Seat>, onStep: (step: DuelStep) => void): Promise<Duel> =>
  setUpDuel({ seat, sponsor, onStep });

export const returnDuelGas = ({ gateway }: Duel) => gateway.returnGas(shuffled(TAP_ADDRESSES)[0]!);

export const tryToReadRival = ({ gateway, dealId }: Duel) => refusedOr(gateway.readRivalLimit(dealId));

export const countDuels = async (): Promise<number> =>
  Number(await publicClient.readContract({ address: DEPLOYMENT.rival, abi: rivalAbi, functionName: "duels" }));

export const tryToOpenAsStranger = async (dealId: number): Promise<BreakIn> => {
  const gateway = createStrangerGateway();
  const opened = await refusedOr(gateway.readAmount(dealId, "pot"));
  return { stranger: gateway.account, opened };
};
