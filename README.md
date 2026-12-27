<div align="center">

<a href="https://truce-escrow.vercel.app"><img src="docs/images/hero.jpg" alt="Truce landing page: two hands reaching for each other under the words Settle the job. Keep your number." width="100%"></a>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/wordmark-on-dark.svg">
  <img src="docs/brand/wordmark-on-light.svg" alt="Truce" width="220">
</picture>

**Escrow for freelance work, with a way to settle a fight without showing your number.**

[![Live app](https://img.shields.io/badge/live-truce--escrow.vercel.app-ff6b3d?style=flat-square)](https://truce-escrow.vercel.app)
[![BSC testnet](https://img.shields.io/badge/BSC_testnet-verified_contract-9db6ff?style=flat-square)](https://testnet.bscscan.com/address/0x170c325424b83c5e78ba10c3862661bd29b66486#code)
[![Built with Zama](https://img.shields.io/badge/built_with-Zama_Protocol-f1ebe1?style=flat-square)](https://docs.zama.org)
[![Checks](https://img.shields.io/github/actions/workflow/status/codeswithroh/truce/checks.yml?branch=main&style=flat-square&label=checks)](https://github.com/codeswithroh/truce/actions/workflows/checks.yml)
[![MIT](https://img.shields.io/badge/license-MIT-0b0a0a?style=flat-square)](LICENSE)

[Watch the demo (1:32)](https://youtu.be/CqKJkyZK20M) · [Play a live round](https://truce-escrow.vercel.app/duel) · [Open the app](https://truce-escrow.vercel.app/app) · [How it works](#how-it-works) · [What stays sealed](#what-stays-sealed) · [Run it](#run-it) · [MCP server](docs/agents.md) · [Security notes](docs/security.md)

</div>

## Contents

- [The problem](#the-problem)
- [Try it without a wallet](#try-it-without-a-wallet)
- [How it works](#how-it-works)
- [What stays sealed](#what-stays-sealed)
- [Why it needs Zama](#why-it-needs-zama)
- [Proof on testnet](#proof-on-testnet)
- [Run it](#run-it)
- [Use it from code](#use-it-from-code)
- [Repository map](#repository-map)
- [Tests](#tests)
- [Path to mainnet](#path-to-mainnet)
- [Credits](#credits)

## The problem

A client puts $4,200 in escrow for a website. It arrives late and half right. The client would pay $2,900 to have it fixed. The freelancer would fix it for $2,300. There is a deal here, and it often dies, because whoever says a number first has just set the price.

Escrow contracts on public chains make it worse. The amount is public, offers would be public, and most of them end in one of two ways: pay everything or refund everything.

The cost of naming your limit has been measured. In [a benchmark of 1,764 negotiation scenarios](https://arxiv.org/abs/2607.02814), one disclosing sentence took a rule-based negotiator's share of the gain from 0.70 to 0.00. The language models tested gave away their owner's limit in 2% to 80% of episodes.

Settling with sealed numbers is an old idea. By September 2005, [New York City had settled more than 1,000 claims](https://comptroller.nyc.gov/wp-content/uploads/documents/cafr2005.pdf) through a private company that compared both sides' sealed offers. That company could read every offer. Truce does the comparison in a contract that can't.

## Try it without a wallet

[Play a live round](https://truce-escrow.vercel.app/duel). You're the freelancer, and the client is [a contract](contracts/src/Rival.sol) that draws its three limits under encryption. Its code publishes the range each limit falls in, and the page marks that range under your slider. The limits themselves were never in the clear, so nobody knows them, and that includes us.

The page makes a throwaway wallet in your tab, and we lend it the test BNB. From there it is an ordinary Truce deal on BSC testnet: $4,200 of test cUSDC in escrow, your limits encrypted in your browser, and a comparison on chain. Each step links to its transaction on BscScan. When the round settles, the page shows the closest anyone could get to the client's limit from the amount. Then you can ask for the client's numbers and watch Zama refuse. The whole round takes under a minute. The contract counts how many rounds have been played. That count includes our own test runs.

<img src="docs/images/live-round.jpg" alt="A finished live round: the freelancer's sealed limits, the client's sealed limits, and the settled amount only the player can open" width="100%">

You can also run a real deal with somebody else, and neither of you needs a wallet. Pick **Use a guest wallet** on [a new deal](https://truce-escrow.vercel.app/app/new?net=testnet), send the invite link, and they press **Continue without a wallet**. Each browser makes its own test wallet and we lend it the gas.

## How it works

<img src="docs/images/seal.jpg" alt="A dispute in the Truce dashboard, with three sliders for the client's limits" width="100%">

1. **Fund.** The client locks confidential cUSDC (ERC-7984) and sends an invite link.
2. **Work.** The freelancer joins and delivers. If the client is happy, they release the payment and it ends there.
3. **Dispute.** Either side can open one. There are three ways out:

   | Ending | Who has the work | What happens |
   | --- | --- | --- |
   | Client keeps the work | Client | Freelancer gets part of the pot, client gets the rest back |
   | Freelancer keeps the work | Freelancer | Freelancer gets a smaller fee for the time spent |
   | Fix and finish | Client, once fixed | The price is reset and the freelancer goes back to work |

4. **Seal.** The client seals the most they would pay for each ending. The freelancer seals the least they would take.
5. **Compare.** The contract compares all six numbers while they are encrypted. It picks the ending with the widest overlap and draws the amount at an encrypted random point inside it.
6. **Settle.** Only the ending is revealed. The contract pays both sides, and each can open the amount.

If nothing overlaps, the round reveals "no deal" and both sides may try again. After three rounds the arbiter both sides agreed to steps in. They read the sealed case file and split the pot by whole percent, without seeing how much is in it. They earn a flat fee, set when the deal opens, and only if they rule.

The case file lives on chain. The delivery link and any notes are encrypted before they are stored. Their key is on chain too, as an `euint256` that the two sides can open from any device. The arbiter's wallet is given access in the same transaction that sends them the case, and not before. Every stage has a deadline, and nobody can freeze the money by going quiet.

```mermaid
stateDiagram-v2
    [*] --> Open: client funds
    Open --> Working: freelancer joins
    Open --> Cancelled: client cancels
    Working --> Delivered: work handed in
    Working --> Refunded: deadline missed
    Delivered --> Paid: released, or review deadline missed
    Working --> Sealing: dispute
    Delivered --> Sealing: dispute
    Sealing --> Resolving: both sealed
    Resolving --> Sealing: no overlap, next round
    Resolving --> Settled: one side keeps the work
    Resolving --> Working: fix and finish at the new price
    Sealing --> Ruling: someone went quiet
    Resolving --> Ruling: round 3 failed
    Ruling --> Ruled: arbiter rules, or 50/50 after 14 days
```

## What stays sealed

| Value | Client | Freelancer | Arbiter | Everyone else |
| --- | :---: | :---: | :---: | :---: |
| Deal amount | Opens | Opens | Sealed | Sealed |
| Client's three limits | Opens | Sealed | Sealed | Sealed |
| Freelancer's three limits | Sealed | Opens | Sealed | Sealed |
| Settled amount | Opens | Opens | Sealed | Sealed |
| Job, delivery link and notes | Opens | Opens | Once the dispute reaches them | Sealed |
| Winning ending, or no deal | Public | Public | Public | Public |
| Wallet addresses, times, ruling percent, arbiter's fee | Public | Public | Public | Public |

<img src="docs/images/stranger.jpg" alt="The view of a deal that a stranger gets: wallets and dates in the clear, eight encrypted values, and a refusal to open the amount" width="100%">

Either party can let one more wallet, such as an accountant's, open the amount. Limits can't be shared this way.

Truce hides amounts. It does not hide who is dealing with whom. Turning USDC into cUSDC and back is public too. After a settlement, each side knows its own limit and the final amount, so it learns a bound on the other side's limit, but it cannot recover the exact number, because the point inside the overlap is random and stays encrypted. The full list of what leaks is in [docs/security.md](docs/security.md).

## Why it needs Zama

Take the encryption away and the product breaks. The first person to type a limit has shown it to the other side.

| What Truce needs | What does it |
| --- | --- |
| Compare two people's secrets that neither may see | `FHE.le`, `FHE.gt` and `FHE.select` over six `euint64` limits |
| Pick a price neither side can steer | `FHE.randEuint8` and `FHE.mulDiv`, never decrypted |
| Reveal the ending and nothing else | `makePubliclyDecryptable` on one `euint8`, checked on chain with `FHE.checkSignatures` |
| Let an arbiter split a pot they can't see | `FHE.mulDiv` on the encrypted pot with a public percent |
| Pay that arbiter without checking the pot | `FHE.min` and `FHE.sub` cap the fee at whatever is there |
| Hand over a case file at the right moment | The file's key is an `euint256`. `FHE.allow` adds the arbiter when round 3 fails |
| Bargain against limits no person has seen | `Rival.sol` draws them with `FHE.randEuint16` and seals them through `sealHeldLimits`, so another contract can be a party |
| Give each value its own readers | `FHE.allow` per wallet, per value |
| Move the money without printing the amount | ERC-7984 cUSDC through `confidentialTransferAndCall` |

A commit and reveal scheme would show both limits at the end. A zero-knowledge proof still needs somebody who knows both numbers to write it.

## Proof on testnet

The contract runs on BSC testnet at [`0x170c325424b83c5e78ba10c3862661bd29b66486`](https://testnet.bscscan.com/address/0x170c325424b83c5e78ba10c3862661bd29b66486) against Zama's test cUSDC. The client in live rounds is a second contract, at [`0x7b2aa90435165ee3ec3fc6c9adc4be29f955c9b7`](https://testnet.bscscan.com/address/0x7b2aa90435165ee3ec3fc6c9adc4be29f955c9b7).

- **Deal 11** went through a full dispute with three wallets. It ended in fix and finish at $2,921.48. The arbiter's wallet asked to open the amount and was refused. [The front page](https://truce-escrow.vercel.app/#strangers) lets you try the same with a wallet made on the spot.
- **Deal 13** was played in the browser by one person holding all three wallets. It went through three failed rounds, a ruling with a $25 fee, and an arbiter who opened the case with the key from the contract, in about three minutes.
- **Deal 12** is [open to look around](https://truce-escrow.vercel.app/app/deal/12?net=testnet#1e891f9cd008c342ed8ac89e135d22449d03c890ed4c39ecc946473238eda1e4), no wallet needed. It took two rounds. You can read the job and the notes, because its key is in that link, and you still can't open the amount.
- Sealing three limits took 6 to 7 seconds and opening a result about 15, measured from a script on testnet.
- The comparison uses 5.76M of the 20M compute units Zama allows per transaction.

## Run it

You need Node 22 or later and pnpm 10.

```bash
git clone https://github.com/codeswithroh/truce
cd truce
pnpm install
pnpm dev
```

Open `http://localhost:3000`. Practice mode needs no wallet: you play the client, the freelancer and the arbiter, and can skip time forward. Testnet mode uses real encryption on BSC testnet. Use a guest wallet that borrows its gas, bring a browser wallet, or press **Play all three sides** and the app makes three test wallets in your browser. Send 0.005 tBNB to the first and it shares with the others. The app mints the test USDC for you.

<details>
<summary>Deploy your own contract and run a dispute from the terminal</summary>

Put funded test keys in `~/.truce/deployer.key`, `freelancer.key` and `arbiter.key`, or let the script create them and fund the addresses it prints.

```bash
pnpm --filter @truce/contracts build
pnpm sync-abi
pnpm deploy:testnet
pnpm fund:duels 0.003 1000000
pnpm walkthrough
```

</details>

## Use it from code

The SDK handles encryption, proofs and decryption.

```ts
import { toUsdc } from "@truce/sdk";
import { createNodeGateway } from "@truce/sdk/node";

const truce = createNodeGateway(privateKey);

await truce.sealLimits(dealId, [toUsdc(1900), toUsdc(850), toUsdc(2500)]);
const ending = await truce.resolveRound(dealId);
const award = await truce.readAmount(dealId, "award");
```

AI agents get the same thing over MCP. Their owner writes the limits in a file, the server seals them, and the model never sees them. Setup is in [docs/agents.md](docs/agents.md).

## Repository map

| Path | What it holds |
| --- | --- |
| [`contracts/`](contracts) | `Truce.sol` runs the deal. `SealedSettlement.sol` does the encrypted comparison. `Rival.sol` is the client in a live round. Foundry tests |
| [`packages/sdk/`](packages/sdk) | TypeScript client for Node and the browser, plus the practice engine |
| [`packages/mcp/`](packages/mcp) | MCP server for agents |
| [`apps/web/`](apps/web) | Landing page and dashboard, Next.js and three.js |
| [`scripts/`](scripts) | Deployment, the testnet walkthrough and topping up live rounds |
| [`docs/`](docs) | [Security notes](docs/security.md) and [agent setup](docs/agents.md) |

## Tests

```bash
pnpm test
pnpm typecheck
```

39 contract tests cover every state change, each deadline, access to every sealed value and the cost ceiling. One of them takes 64 random walks of 40 steps across three deals, and checks that no money appears or disappears and that every deal can still be ended. 14 SDK tests cover the settlement rules, what a settled amount gives away, the payout arithmetic, deal links and the practice engine. 6 MCP tests run agents through a dispute and check that none is ever shown a limit. All of it runs on every push. A separate [live round](https://github.com/codeswithroh/truce/actions/workflows/live-round.yml) opens the public site twice a week in a clean browser, settles a dispute on testnet and checks that Zama refuses to open the client's limits.

## Path to mainnet

Truce is on testnet with test money and has not been audited. Before real money goes in:

1. An outside audit of the contracts.
2. Point the constructor at mainnet cUSDC. Zama's addresses are already resolved per chain by the contract's config.
3. Arbiters who have agreed to do the job. Today you name any wallet, and nothing checks that its owner will answer.
4. A relayer key, and gas sponsorship to replace the test wallets that lend gas today, so a freelancer can join without holding BNB.

There is no admin key, no upgrade path and no platform fee in the contract today.

## Credits

- [Zama Protocol](https://docs.zama.org), [OpenZeppelin Confidential Contracts](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts)
- Hand model from [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT
- [Mona Sans](https://github.com/github/mona-sans), [Phosphor Icons](https://phosphoricons.com)
- Built for the Zama track of the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)

[MIT](LICENSE)
