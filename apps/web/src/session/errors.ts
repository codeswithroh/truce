import { OUT_OF_GAS, SHORT_BALANCE } from "@truce/sdk";
import { BaseError, ContractFunctionRevertedError } from "viem";

const CONTRACT_ERRORS: Record<string, string> = {
  WrongStatus: "The deal has moved on since this page loaded.",
  NotAllowed: "This wallet can’t do that on this deal.",
  DeadlinePassed: "The deadline for this step has passed.",
  DeadlinePending: "The deadline hasn’t passed yet.",
  InvalidInvite: "This invite link isn’t valid for this deal.",
  InvalidTerms: "Those terms aren’t allowed. Check the arbiter and the time limits.",
  AlreadySealed: "You’ve already sealed your numbers for this round.",
};

const PATTERNS: [RegExp, string][] = [
  [new RegExp(SHORT_BALANCE), "You don’t have that much cUSDC. Press the plus in the top bar for test money."],
  [new RegExp(OUT_OF_GAS), "The shared test BNB has run out. Practice mode still works, and so does your own wallet."],
  [/not ready|readiness/i, "Zama’s testnet is running slow. Your numbers are sealed, so try the reveal again in a minute."],
  [/user rejected|denied|4001/i, "You cancelled this in your wallet."],
  [/insufficient funds/i, "Your wallet needs a little test BNB for gas."],
  [/fetch|network|timeout/i, "The network didn’t answer. Try again."],
];

export const explain = (error: unknown): string => {
  if (error instanceof BaseError) {
    const reverted = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
    const name = reverted instanceof ContractFunctionRevertedError ? reverted.data?.errorName : undefined;
    if (name && CONTRACT_ERRORS[name]) return CONTRACT_ERRORS[name];
  }
  const message = error instanceof Error ? error.message : String(error);
  const known = PATTERNS.find(([pattern]) => pattern.test(message));
  if (known) return known[1];
  return error instanceof BaseError ? error.shortMessage : message;
};
