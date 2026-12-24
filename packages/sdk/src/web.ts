import { indexedDBStorage, NotEntitledError } from "@zama-fhe/sdk";
import { web } from "@zama-fhe/sdk/web";
import {
  createPublicClient,
  createWalletClient,
  custom,
  type Address,
  type EIP1193Provider,
  type Hex,
  type WalletClient,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createFheGateway, rpcTransport } from "./fhe-gateway";
import { DEPLOYMENT, NETWORK } from "./networks";
import { readSealedValues } from "./record";

const publicClient = createPublicClient({ chain: NETWORK, transport: rpcTransport() });

const injectedWallet = (provider: EIP1193Provider, account?: Address) =>
  createWalletClient({ account, chain: NETWORK, transport: custom(provider) });

const localWallet = (privateKey: Hex) =>
  createWalletClient({ account: privateKeyToAccount(privateKey), chain: NETWORK, transport: rpcTransport() });

const gatewayFor = (walletClient: WalletClient, account: Address) =>
  createFheGateway({ account, publicClient, walletClient, relayer: web(), storage: indexedDBStorage });

const pay = async (wallet: WalletClient, to: Address, value: bigint) => {
  const hash = await wallet.sendTransaction({ account: wallet.account!, chain: NETWORK, to, value });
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

export const tryToOpenAsStranger = async (dealId: number): Promise<BreakIn> => {
  const gateway = createStrangerGateway();
  const opened = await gateway.readAmount(dealId, "pot").catch((error) => {
    if (error instanceof NotEntitledError) return null;
    throw error;
  });
  return { stranger: gateway.account, opened };
};
