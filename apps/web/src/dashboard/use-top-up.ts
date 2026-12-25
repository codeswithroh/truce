import { toUsdc } from "@truce/sdk";
import { useSession } from "@/session/session-provider";

const TOP_UP = toUsdc(5000);

export function useTopUp() {
  const { run, pending } = useSession();
  return {
    adding: pending === "fund",
    topUp: () => run("fund", (gateway) => gateway.addTestFunds(TOP_UP), "5,000 test cUSDC added."),
  };
}
