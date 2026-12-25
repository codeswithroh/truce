# Security notes

Truce runs on BSC testnet and has not been audited.

## What an outsider can learn

- Which wallets are in a deal, and who the arbiter is.
- When each step happened, and how many rounds it took.
- The winning ending, or that a round had no overlap.
- The arbiter's percentage, if it got that far, and the flat fee they were offered.
- How many sealed notes a deal has, who wrote each one, when, and roughly how long it is.
- How much USDC a wallet turned into cUSDC or back. If you wrap $4,200 and open a deal a minute later, anyone can guess the amount. Wrap ahead of time, and more than you need.

## What the two sides learn about each other

- **After a settlement:** the amount falls between 12.5% and 87.5% of the way through the overlap. Knowing your own limit and the amount puts bounds on theirs. If you'd have taken $2,300 and got $2,500, their limit was somewhere between $2,528 and $3,900. The arithmetic is in `ceilingBounds` in [`rules.ts`](../packages/sdk/src/rules.ts), and a live round shows you the result. It does not give you the exact number.
- **After a failed round:** you learn that no ending overlapped. Someone could use the three rounds to probe, moving their limits each time. Three rounds is the cap for this reason.
- **Fix and finish:** the new price becomes the deal amount, which both sides can open.

## What the arbiter learns

The fee is capped at the pot under encryption, so an arbiter who rules and gets the whole fee learns that the pot was at least that big. If the pot was smaller, they learn its size, because they receive all of it. Keep the fee well under the deal amount.

## Who you have to trust

- **Zama's key holders.** Decryption is done by a threshold network. If enough of its members worked together, they could open anything encrypted under the network key.
- **The arbiter,** for fairness. They can't see the amount or take more than the fee, but they choose the split. An arbiter who misses the 14 days earns nothing. Both sides know who it is before the job starts.
- **The token.** cUSDC is Zama's wrapper around USDC. If the wrapper breaks, so does the money in Truce.
- **Your browser.** Limits are encrypted there. A compromised browser sees them first.

There is no owner, no pause, no upgrade and no platform fee in the contract.

## How the contract protects the parties

- **Nobody can freeze the money.** Every stage has a deadline, and missing it gives someone a way out. Anyone can call it.
- **Nobody can be paid more than the pot.** The client's limits are capped at the pot under encryption before the comparison, so the refund can't underflow.
- **A forged ending is rejected.** `resolveRound` checks the decryption signatures against the stored handle.
- **A stolen invite is useless to a watcher.** The freelancer's address is part of what the invite key signs, so copying a pending transaction doesn't let someone else join. Anyone who gets the link itself first can join, so send it privately.
- **Settling is always possible by hand.** The client can pay in full, or the freelancer can refund in full, while a dispute is being sealed or ruled on.

## Checks we ran

- 39 Foundry tests, including fuzzed limits and random walks that count every cent. They run on every push.
- [Slither](https://github.com/crytic/slither) reports nothing of high severity. Its 28 medium findings are four reentrancy warnings on calls to Zama's own contracts, which don't call back into Truce, 23 ignored return values from access grants and transfers of money the contract already holds, and one array that is filled in the loop right after it is declared.
- The app refuses to open a deal your cUSDC balance doesn't cover.

None of this replaces an audit.

## Live rounds

- `Rival.sol` holds test money only and exists so anyone can try Truce. It is not part of the escrow.
- It has access to the limits it drew, as any party has to its own, but it has no function that shows them or shares them.
- The range of each limit is public, in `rangeOf`. A settled round narrows it further, and the page shows by how much.
- The wallets that lend you gas have public keys, made from a phrase in [`gas-tap.ts`](../packages/sdk/src/gas-tap.ts). Anyone can empty them. If they run dry, live rounds stop until we top them up, and nothing else is affected.
- Your own wallet for the round is made in your tab and is gone when you close it.
- A **guest wallet** in the app borrows from the same place. Its key stays in your browser's storage so you can come back to the deal. Clear your browser data and the wallet is gone, with your side of the deal. It is for test money only.

## Known limits

- The brief, the delivery link and the notes are encrypted with one key. It is in the invite link, and the contract keeps a copy under FHE. Whoever gets the link can read all of them, now and later. They stay on chain for good, so don't put passwords in them.
- The freelancer stores the key when they join. A freelancer who stores a wrong one locks the arbiter out of the notes, not out of ruling. The client's browser still has the right one from opening the deal.
- The arbiter's access to the key can't be taken back once a case reaches them. It never opens the amount.
- **Play all three sides** keeps three private keys in your browser's storage. They are for test money only.
- A client who skips the app and funds with less cUSDC than they claim creates a deal for zero, because a confidential transfer hides a shortfall. The invite says what the client promised, and once the freelancer opens the amount the app compares the two and warns if they differ.
