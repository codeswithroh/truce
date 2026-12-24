# Security notes

Truce runs on BSC testnet and has not been audited.

## What an outsider can learn

- Which wallets are in a deal, and who the arbiter is.
- When each step happened, and how many rounds it took.
- The winning ending, or that a round had no overlap.
- The arbiter's percentage, if it got that far.
- How much USDC a wallet turned into cUSDC or back. If you wrap $4,200 and open a deal a minute later, anyone can guess the amount. Wrap ahead of time, and more than you need.

## What the two sides learn about each other

- **After a settlement:** the amount falls between 12.5% and 87.5% of the way through the overlap. Knowing your own limit and the amount puts a bound on theirs. It does not give you the exact number.
- **After a failed round:** you learn that no ending overlapped. Someone could use the three rounds to probe, moving their limits each time. Three rounds is the cap for this reason.
- **Fix and finish:** the new price becomes the deal amount, which both sides can open.

## Who you have to trust

- **Zama's key holders.** Decryption is done by a threshold network. If enough of its members worked together, they could open anything encrypted under the network key.
- **The arbiter,** for fairness. They can't see amounts or take money, but they choose the split. Both sides know who it is before the job starts.
- **The token.** cUSDC is Zama's wrapper around USDC. If the wrapper breaks, so does the money in Truce.
- **Your browser.** Limits are encrypted there. A compromised browser sees them first.

There is no owner, no pause, no upgrade and no fee in the contract.

## How the contract protects the parties

- **Nobody can freeze the money.** Every stage has a deadline, and missing it gives someone a way out. Anyone can call it.
- **Nobody can be paid more than the pot.** The client's limits are capped at the pot under encryption before the comparison, so the refund can't underflow.
- **A forged ending is rejected.** `resolveRound` checks the decryption signatures against the stored handle.
- **A stolen invite is useless to a watcher.** The freelancer's address is part of what the invite key signs, so copying a pending transaction doesn't let someone else join. Anyone who gets the link itself first can join, so send it privately.
- **Settling is always possible by hand.** The client can pay in full, or the freelancer can refund in full, while a dispute is being sealed or ruled on.

## Known limits

- The brief is encrypted with a key held in the invite link. Whoever has the link can read it.
- Only a hash of the delivery link goes on chain. The link itself travels between the two sides.
- The arbiter sees neither the amount nor, without the link, the brief. The parties must show them the work.
- A client who funds with less cUSDC than they typed creates a deal for zero, because a confidential transfer hides a shortfall. The freelancer can open the amount as soon as they join and should check it before starting.
