import { ZamaSDK, type GenericStorage, type RelayerConfig } from "@zama-fhe/sdk";
import { bscTestnet as fheNetwork } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";
import { createPublicClient, fallback, http, type Address, type PublicClient, type WalletClient } from "viem";
import { ChainGateway, type ReceiptListener, type TruceContracts } from "./chain-gateway";
import { DEPLOYMENT, NETWORK, RPC_URLS } from "./networks";

export interface FheGatewayOptions {
  account: Address;
  publicClient: PublicClient;
  walletClient: WalletClient;
  relayer: RelayerConfig;
  storage: GenericStorage;
  contracts?: TruceContracts;
  onReceipt?: ReceiptListener;
}

export const rpcTransport = () => fallback(RPC_URLS.map((url) => http(url)));

const POLLING_MS = 400;

export const createReader = () =>
  createPublicClient({ chain: NETWORK, transport: rpcTransport(), pollingInterval: POLLING_MS });

export const createFheGateway = ({ account, publicClient, walletClient, relayer, storage, contracts, onReceipt }: FheGatewayOptions) => {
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
    onReceipt,
  });
};
