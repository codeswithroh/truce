import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Abi, Address, Hex } from "viem";
import { NETWORK, TESTNET_TOKENS, explorerLink } from "@truce/sdk";
import { createNodeClients } from "@truce/sdk/node";
import { testWallet } from "./keys";

const root = fileURLToPath(new URL("..", import.meta.url));
const registry = `${root}packages/sdk/src/deployments.json`;

const { publicClient, walletClient } = createNodeClients(testWallet("deployer"));

const deploy = async (name: string, args: Address[]) => {
  const { abi, bytecode } = JSON.parse(readFileSync(`${root}contracts/out/${name}.sol/${name}.json`, "utf8")) as {
    abi: Abi;
    bytecode: { object: Hex };
  };
  const hash = await walletClient.deployContract({ abi, bytecode: bytecode.object, args });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`${name} failed to deploy: ${hash}`);
  console.log(name, explorerLink("address", receipt.contractAddress));
  return { address: receipt.contractAddress, block: Number(receipt.blockNumber) };
};

const truce = await deploy("Truce", [TESTNET_TOKENS.token]);
const { address: arbiter } = createNodeClients(testWallet("arbiter")).account;
const rival = await deploy("Rival", [truce.address, arbiter]);

const deployments = JSON.parse(readFileSync(registry, "utf8"));
deployments[NETWORK.id] = {
  truce: truce.address,
  rival: rival.address,
  ...TESTNET_TOKENS,
  deployedAtBlock: truce.block,
};
writeFileSync(registry, `${JSON.stringify(deployments, null, 2)}\n`);
