import { DUEL_STEPS, toUsdc, type Duel, type DuelStep, type Ending, type Limits, type Seat } from "@truce/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import { explain } from "@/session/errors";

export type DuelPhase = "write" | "sealing" | "comparing" | "opening" | "settled" | "missed" | "exhausted" | "failed";

export interface DuelResult {
  ending: Ending;
  award: bigint;
}

type Peek = "idle" | "trying" | "refused" | "opened";

const LAST_ROUND = 3;

interface DuelState {
  phase: DuelPhase;
  ready: number;
  round: number;
  dealId: number | null;
  result: DuelResult | null;
  peek: Peek;
  problem: string | null;
  resumable: boolean;
}

const FRESH: DuelState = {
  phase: "write",
  ready: -1,
  round: 1,
  dealId: null,
  result: null,
  peek: "idle",
  problem: null,
  resumable: false,
};

const web = () => import("@truce/sdk/web");

const giveGasBack = (duel: Duel) =>
  web()
    .then(({ returnDuelGas }) => returnDuelGas(duel))
    .catch(() => undefined);

export function useDuel() {
  const [state, setState] = useState<DuelState>(FRESH);
  const seat = useRef<Promise<Seat> | null>(null);
  const setup = useRef<Promise<Duel> | null>(null);
  const reveal = useRef<(() => Promise<void>) | null>(null);
  const run = useRef(0);

  const patch = useCallback((change: Partial<DuelState>) => setState((current) => ({ ...current, ...change })), []);

  const takeSeat = useCallback(() => {
    if (!seat.current) {
      seat.current = web().then(({ prepareSeat }) => prepareSeat());
      seat.current.catch(() => {
        seat.current = null;
      });
    }
    return seat.current;
  }, []);

  const begin = useCallback((): Promise<Duel> => {
    if (setup.current) return setup.current;
    const mine = run.current;
    const report = (step: DuelStep) => mine === run.current && patch({ ready: DUEL_STEPS.indexOf(step) });
    const started = web()
      .then(({ startDuel }) => startDuel(takeSeat(), report))
      .then((duel) => {
        if (mine === run.current) patch({ ready: DUEL_STEPS.length, dealId: duel.dealId });
        return duel;
      });
    started.catch(() => {
      if (mine === run.current) setup.current = null;
    });
    setup.current = started;
    return started;
  }, [patch, takeSeat]);

  const guard = useCallback(
    async (work: () => Promise<void>) => {
      const mine = run.current;
      try {
        await work();
      } catch (error) {
        if (mine === run.current) patch({ phase: "failed", problem: explain(error), resumable: reveal.current !== null });
      }
    },
    [patch],
  );

  const revealWith = useCallback(
    (duel: Duel, round: number) => async () => {
      let ending: Ending | null | undefined;
      const attempt = async () => {
        if (ending === undefined) {
          patch({ phase: "comparing", problem: null });
          ending = await duel.gateway.resolveRound(duel.dealId);
        }
        reveal.current = attempt;
        if (ending === null) {
          reveal.current = null;
          if (round < LAST_ROUND) return patch({ phase: "missed" });
          void giveGasBack(duel);
          patch({ phase: "exhausted" });
          return;
        }
        patch({ phase: "opening", problem: null });
        const award = await duel.gateway.readAmount(duel.dealId, "award");
        reveal.current = null;
        void giveGasBack(duel);
        patch({ phase: "settled", result: { ending, award } });
      };
      reveal.current = attempt;
      await attempt();
    },
    [patch],
  );

  const seal = (limits: number[]) =>
    guard(async () => {
      patch({ phase: "sealing", problem: null });
      const duel = await begin();
      await duel.gateway.sealLimits(duel.dealId, limits.map(toUsdc) as unknown as Limits);
      await revealWith(duel, state.round)();
    });

  const resume = () => guard(async () => reveal.current?.());

  const nextRound = () => {
    const previous = setup.current;
    if (!previous) return;
    setup.current = previous.then(async (duel) => {
      await duel.gateway.askRival(duel.dealId);
      patch({ ready: DUEL_STEPS.length });
      return duel;
    });
    setup.current.catch(() => undefined);
    patch({ phase: "write", round: state.round + 1, ready: DUEL_STEPS.length - 1 });
  };

  const restart = () => {
    run.current += 1;
    seat.current = null;
    setup.current = null;
    reveal.current = null;
    setState(FRESH);
    void takeSeat().catch(() => undefined);
  };

  const peek = async () => {
    patch({ peek: "trying" });
    const verdict = await Promise.all([begin(), web()])
      .then(([duel, { tryToReadRival }]) => tryToReadRival(duel))
      .then(
        (value): Peek => (value === null ? "refused" : "opened"),
        (): Peek => "idle",
      );
    patch({ peek: verdict });
  };

  useEffect(() => {
    void takeSeat().catch(() => undefined);
    return () => {
      run.current += 1;
    };
  }, [takeSeat]);

  return { state, begin, seal, resume, nextRound, restart, peek };
}
