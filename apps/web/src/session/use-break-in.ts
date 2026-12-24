import { useCallback, useState } from "react";
import type { BreakIn } from "@truce/sdk/web";
import { explain } from "./errors";

export type BreakInState =
  | { stage: "idle" }
  | { stage: "trying" }
  | { stage: "failed"; reason: string }
  | ({ stage: "answered" } & BreakIn);

export function useBreakIn(dealId: number) {
  const [state, setState] = useState<BreakInState>({ stage: "idle" });
  const attempt = useCallback(async () => {
    setState({ stage: "trying" });
    try {
      const { tryToOpenAsStranger } = await import("@truce/sdk/web");
      setState({ stage: "answered", ...(await tryToOpenAsStranger(dealId)) });
    } catch (error) {
      setState({ stage: "failed", reason: explain(error) });
    }
  }, [dealId]);
  return { state, attempt };
}
