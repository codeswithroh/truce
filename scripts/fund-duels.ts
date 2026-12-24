import { formatEther, parseEther } from "viem";
import { DEPLOYMENT, confidentialTokenAbi, testUsdcAbi, toUsdc } from "@truce/sdk";
import { TAP_ADDRESSES } from "@truce/sdk/gas-tap";
import { createNodeClients } from "@truce/sdk/node";
import { testWallet } from "./keys";

const TAP_LEVEL = parseEther(process.argv[2] ?? "0.003");
const POT_STOCK = toUsdc(process.argv[3] ?? "0");

const { account, publicClient, walletClient } = createNodeClients(testWallet("deployer"));
const settle = (hash: `0x${string}`) => publicClient.waitForTransactionReceipt({ hash });

for (const to of TAP_ADDRESSES) {
  const level = await publicClient.getBalance({ address: to });
  if (level < TAP_LEVEL) await settle(await walletClient.sendTransaction({ to, value: TAP_LEVEL - level }));
}

if (POT_STOCK > 0n) {
  const { underlying, token, rival } = DEPLOYMENT;
  const erc20 = { address: underlying, abi: testUsdcAbi } as const;
  await settle(await walletClient.writeContract({ ...erc20, functionName: "mint", args: [account.address, POT_STOCK] }));
  await settle(await walletClient.writeContract({ ...erc20, functionName: "approve", args: [token, POT_STOCK] }));
  await settle(
    await walletClient.writeContract({
      address: token,
      abi: confidentialTokenAbi,
      functionName: "wrap",
      args: [rival, POT_STOCK],
    }),
  );
}

console.log(`Deployer has ${formatEther(await publicClient.getBalance({ address: account.address }))} tBNB left.`);
