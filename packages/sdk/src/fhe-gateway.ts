import { ZamaSDK, type GenericStorage, type RelayerConfig } from "@zama-fhe/sdk";
import { bscTestnet as fheNetwork } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";
import { fallback, http, type Address, type PublicClient, type WalletClient } from "viem";
import { ChainGateway, type TruceContracts } from "./chain-gateway";
import { DEPLOYMENT, RPC_URLS } from "./networks";

export interface FheGatewayOptions {
  account: Address;
  publicClient: PublicClient;
  walletClient: WalletClient;
  relayer: RelayerConfig;
  storage: GenericStorage;
  contracts?: TruceContracts;
}

export const rpcTransport = () => fallback(RPC_URLS.map((url) => http(url)));

export const createFheGateway = ({ account, publicClient, walletClient, relayer, storage, contracts }: FheGatewayOptions) => {
  const chain = { ...fheNetwork, network: RPC_URLS[0] };
  const config = createConfig({
    chains: [chain],
    publicClient,
    walletClient,
    storage,
    relayers: { [chain.id]: relayer },
  });
  return new ChainGateway({
    sdk: new ZamaSDK(config),
    publicClient,
    walletClient,
    account,
    contracts: contracts ?? DEPLOYMENT,
  });
};
