import { parseEther, type Hex } from "viem";
import { formatUsdc, toUsdc, type Limits, type TruceGateway } from "@truce/sdk";
import { createNodeClients, createNodeGateway } from "@truce/sdk/node";
import { testWallet } from "./keys";

const GAS_FLOAT = parseEther("0.01");

const step = async <Result>(label: string, work: () => Promise<Result>): Promise<Result> => {
  const startedAt = performance.now();
  const result = await work();
  console.log(`${label} (${((performance.now() - startedAt) / 1000).toFixed(1)} s)`);
  return result;
};

const fundGas = async (key: Hex) => {
  const funder = createNodeClients(testWallet("deployer"));
  const { account, publicClient } = createNodeClients(key);
  if ((await publicClient.getBalance({ address: account.address })) >= GAS_FLOAT / 2n) return;
  const hash = await funder.walletClient.sendTransaction({ to: account.address, value: GAS_FLOAT });
  await publicClient.waitForTransactionReceipt({ hash });
};

const limits = (...amounts: [string, string, string]): Limits => {
  const [first, second, third] = amounts.map(toUsdc);
  return [first!, second!, third!];
};

const keys = { client: testWallet("deployer"), freelancer: testWallet("freelancer"), arbiter: testWallet("arbiter") };
await step("Funded gas", async () => {
  await fundGas(keys.freelancer);
  await fundGas(keys.arbiter);
});

const client: TruceGateway = createNodeGateway(keys.client);
const freelancer: TruceGateway = createNodeGateway(keys.freelancer);
const arbiter: TruceGateway = createNodeGateway(keys.arbiter);

await step("Client wrapped 5,000 test USDC", () => client.addTestFunds(toUsdc("5000")));
const { dealId, secret } = await step("Client opened a sealed deal", () =>
  client.openDeal({
    brief: { title: "Storefront redesign", scope: "Five responsive pages, handed over as source files." },
    amount: toUsdc("4200"),
    arbiter: arbiter.account,
    workWindow: 14 * 86_400,
    reviewWindow: 5 * 86_400,
    fixWindow: 7 * 86_400,
    arbiterFee: toUsdc("25"),
  }),
);
await step("Freelancer joined", () => freelancer.joinDeal(dealId, secret));
await step("Freelancer delivered", () => freelancer.deliver(dealId, "https://example.com/handover", secret));
await step("Client opened a dispute", () => client.openDispute(dealId));
await step("Client sealed limits", () => client.sealLimits(dealId, limits("2600", "400", "3400")));
await step("Freelancer sealed limits", () => freelancer.sealLimits(dealId, limits("2900", "700", "2700")));
const ending = await step("Round resolved", () => client.resolveRound(dealId));
const award = await step("Freelancer read the award", () => freelancer.readAmount(dealId, "award"));
const arbiterView = await arbiter.readAmount(dealId, "award").then(
  () => "readable",
  () => "refused",
);

console.log({ dealId, ending, award: formatUsdc(award), arbiterView, status: (await client.getDeal(dealId)).status });

process.exit(0);
