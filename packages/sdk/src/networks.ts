import type { Address } from "viem";
import { bscTestnet } from "viem/chains";
import type { TruceContracts } from "./chain-gateway";
import deployments from "./deployments.json";

export interface Deployment extends TruceContracts {
  deployedAtBlock: number;
}

export const NETWORK = bscTestnet;

export const RPC_URLS = ["https://bsc-testnet-rpc.publicnode.com", "https://bsc-testnet.bnbchain.org"] as const;

export const TESTNET_TOKENS = {
  token: "0xbD875FBC6048461f703691793049Da082CeF9e78",
  underlying: "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC",
} as const satisfies Record<string, Address>;

export const DEPLOYMENT = (deployments as unknown as Record<string, Deployment>)[NETWORK.id]!;

export const explorerLink = (kind: "address" | "tx", value: string) =>
  `${NETWORK.blockExplorers.default.url}/${kind}/${value}`;
