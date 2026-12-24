import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Abi, Hex } from "viem";
import { NETWORK, TESTNET_TOKENS, explorerLink } from "@truce/sdk";
import { createNodeClients } from "@truce/sdk/node";
import { testWallet } from "./keys";

const root = fileURLToPath(new URL("..", import.meta.url));
const registry = `${root}packages/sdk/src/deployments.json`;

const artifact = JSON.parse(readFileSync(`${root}contracts/out/Truce.sol/Truce.json`, "utf8")) as {
  abi: Abi;
  bytecode: { object: Hex };
};

const { publicClient, walletClient } = createNodeClients(testWallet("deployer"));
const hash = await walletClient.deployContract({
  abi: artifact.abi,
  bytecode: artifact.bytecode.object,
  args: [TESTNET_TOKENS.token],
});
const receipt = await publicClient.waitForTransactionReceipt({ hash });
if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`Deployment failed: ${hash}`);

const deployments = JSON.parse(readFileSync(registry, "utf8"));
deployments[NETWORK.id] = {
  truce: receipt.contractAddress,
  ...TESTNET_TOKENS,
  deployedAtBlock: Number(receipt.blockNumber),
};
writeFileSync(registry, `${JSON.stringify(deployments, null, 2)}\n`);
console.log(explorerLink("address", receipt.contractAddress));
