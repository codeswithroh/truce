import { memoryStorage } from "@zama-fhe/sdk";
import { node } from "@zama-fhe/sdk/node";
import { createPublicClient, createWalletClient, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { TruceContracts } from "./chain-gateway";
import { createFheGateway, rpcTransport } from "./fhe-gateway";
import { NETWORK } from "./networks";

export const createNodeClients = (privateKey: Hex) => {
  const account = privateKeyToAccount(privateKey);
  return {
    account,
    publicClient: createPublicClient({ chain: NETWORK, transport: rpcTransport() }),
    walletClient: createWalletClient({ account, chain: NETWORK, transport: rpcTransport() }),
  };
};

export const createNodeGateway = (privateKey: Hex, contracts?: TruceContracts) => {
  const { account, publicClient, walletClient } = createNodeClients(privateKey);
  return createFheGateway({
    account: account.address,
    publicClient,
    walletClient,
    relayer: node(),
    storage: memoryStorage,
    contracts,
  });
};
