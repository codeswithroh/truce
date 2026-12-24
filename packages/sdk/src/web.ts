import { indexedDBStorage } from "@zama-fhe/sdk";
import { web } from "@zama-fhe/sdk/web";
import { createPublicClient, createWalletClient, custom, type Address, type EIP1193Provider } from "viem";
import { createFheGateway, rpcTransport } from "./fhe-gateway";
import { NETWORK } from "./networks";

export const connectWallet = async (provider: EIP1193Provider): Promise<Address> => {
  const wallet = createWalletClient({ chain: NETWORK, transport: custom(provider) });
  const [account] = await wallet.requestAddresses();
  if (!account) throw new Error("No account was shared.");
  if ((await wallet.getChainId()) !== NETWORK.id) {
    await wallet.switchChain({ id: NETWORK.id }).catch(() => wallet.addChain({ chain: NETWORK }));
  }
  return account;
};

export const createWebGateway = (provider: EIP1193Provider, account: Address) =>
  createFheGateway({
    account,
    publicClient: createPublicClient({ chain: NETWORK, transport: rpcTransport() }),
    walletClient: createWalletClient({ account, chain: NETWORK, transport: custom(provider) }),
    relayer: web(),
    storage: indexedDBStorage,
  });
