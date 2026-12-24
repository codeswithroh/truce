import { memoryStorage, ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet as fheNetwork } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/viem";
import { createPublicClient, createWalletClient, fallback, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ChainGateway, type TruceContracts } from "./chain-gateway";
import { DEPLOYMENT, NETWORK, RPC_URLS } from "./networks";

const transport = () => fallback(RPC_URLS.map((url) => http(url)));

export const createNodeClients = (privateKey: Hex) => {
  const account = privateKeyToAccount(privateKey);
  return {
    account,
    publicClient: createPublicClient({ chain: NETWORK, transport: transport() }),
    walletClient: createWalletClient({ account, chain: NETWORK, transport: transport() }),
  };
};

export const createNodeGateway = (privateKey: Hex, contracts: TruceContracts = DEPLOYMENT) => {
  const { account, publicClient, walletClient } = createNodeClients(privateKey);
  const chain = { ...fheNetwork, network: RPC_URLS[0] };
  const config = createConfig({
    chains: [chain],
    publicClient,
    walletClient,
    storage: memoryStorage,
    relayers: { [chain.id]: node() },
  });
  return new ChainGateway({
    sdk: new ZamaSDK(config),
    publicClient,
    walletClient,
    account: account.address,
    contracts,
  });
};
