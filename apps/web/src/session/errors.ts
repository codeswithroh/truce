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
