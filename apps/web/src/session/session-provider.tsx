"use client";

import { pointsToTestnet, type Address, type TruceGateway } from "@truce/sdk";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createCrew, readCrew, type CrewKeys } from "./crew";
import { explain } from "./errors";
import { fuelGuest, openGuest } from "./guest";
import { ensurePractice, practiceGateway, resetPractice, type PracticeRole } from "./practice";
import { load, save } from "./storage";
import { watchWallets, type WalletOption } from "./wallets";

export type Mode = TruceGateway["mode"];

export interface Notice {
  id: number;
  tone: "good" | "bad";
  text: string;
}

interface Session {
  booted: boolean;
  mode: Mode;
  setMode(mode: Mode): void;
  role: PracticeRole;
  setRole(role: PracticeRole): void;
  gateway: TruceGateway | null;
  wallets: WalletOption[];
  connect(wallet: WalletOption): Promise<void>;
  disconnect(): void;
  guest: boolean;
  enterGuest(): Promise<void>;
  prompts: boolean;
  crew: CrewKeys | null;
  assembleCrew(): void;
  enterCrew(): Promise<void>;
  playing: boolean;
  watching: boolean;
  askingForWallet: boolean;
  askForWallet(): void;
  version: number;
  pending: string | null;
  run<Result>(label: string, work: (gateway: TruceGateway) => Promise<Result>, done?: string): Promise<Result | undefined>;
  skipTime(seconds: number): Promise<void>;
  restartPractice(): Promise<void>;
  notices: Notice[];
  dismiss(id: number): void;
}

const SessionContext = createContext<Session | null>(null);
const POLL_MS = 12_000;
const NOTICE_MS = 5_500;
const CREW_SEAT = "crew";
const GUEST_SEAT = "guest";
let noticeId = 0;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [booted, setBooted] = useState(false);
  const [stranger, setStranger] = useState<TruceGateway | null>(null);
  const [askingForWallet, setAskingForWallet] = useState(false);
  const [mode, setModeState] = useState<Mode>("practice");
  const [role, setRoleState] = useState<PracticeRole>("client");
  const [practiceReady, setPracticeReady] = useState(false);
  const [chainGateway, setChainGateway] = useState<TruceGateway | null>(null);
  const [guest, setGuest] = useState(false);
  const [crew, setCrew] = useState<CrewKeys | null>(null);
  const [crewGateways, setCrewGateways] = useState<Record<PracticeRole, TruceGateway> | null>(null);
  const [wallets, setWallets] = useState<WalletOption[]>([]);
  const [version, setVersion] = useState(0);
  const [pending, setPending] = useState<string | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);

  const refresh = useCallback(() => setVersion((current) => current + 1), []);
  const dismiss = useCallback((id: number) => setNotices((all) => all.filter((notice) => notice.id !== id)), []);
  const notify = useCallback(
    (tone: Notice["tone"], text: string) => {
      noticeId += 1;
      const id = noticeId;
      setNotices([{ id, tone, text }]);
      window.setTimeout(() => dismiss(id), NOTICE_MS);
    },
    [dismiss],
  );

  const connect = useCallback(
    async (wallet: WalletOption) => {
      setPending("connect");
      try {
        const { connectWallet, createWebGateway } = await import("@truce/sdk/web");
        const account = await connectWallet(wallet.provider);
        setChainGateway(createWebGateway(wallet.provider, account));
        setGuest(false);
        save("wallet", wallet.id);
        wallet.provider.on("accountsChanged", ([next]: Address[]) =>
          setChainGateway(next ? createWebGateway(wallet.provider, next) : null),
        );
      } catch (error) {
        notify("bad", explain(error));
      } finally {
        setPending(null);
      }
    },
    [notify],
  );

  const enterGuest = useCallback(async () => {
    setPending("guest");
    try {
      await fuelGuest();
      setChainGateway(await openGuest());
      setCrewGateways(null);
      setGuest(true);
      save("wallet", GUEST_SEAT);
    } catch (error) {
      notify("bad", explain(error));
    } finally {
      setPending(null);
    }
  }, [notify]);

  const enterCrew = useCallback(async () => {
    const keys = readCrew();
    if (!keys) return;
    const { createLocalGateway } = await import("@truce/sdk/web");
    setCrewGateways({
      client: createLocalGateway(keys.client),
      freelancer: createLocalGateway(keys.freelancer),
      arbiter: createLocalGateway(keys.arbiter),
    });
    setGuest(false);
    save("wallet", CREW_SEAT);
  }, []);

  useEffect(() => {
    if (pointsToTestnet(window.location.search)) save("mode", "chain");
    setModeState(load<Mode>("mode", "practice"));
    setBooted(true);
    setRoleState(load<PracticeRole>("role", "client"));
    void ensurePractice().then(() => setPracticeReady(true));
    const last = load<string | null>("wallet", null);
    setCrew(readCrew());
    if (last === CREW_SEAT) void enterCrew();
    if (last === GUEST_SEAT) {
      setGuest(true);
      void openGuest().then(setChainGateway);
    }
    const stopWatching = watchWallets((wallet) => {
      setWallets((all) => (all.some(({ id }) => id === wallet.id) ? all : [...all, wallet]));
      if (wallet.id === last && load<Mode>("mode", "practice") === "chain") void connect(wallet);
    });
    window.addEventListener("storage", refresh);
    return () => {
      stopWatching();
      window.removeEventListener("storage", refresh);
    };
  }, [connect, enterCrew, refresh]);

  const seated = crewGateways?.[role] ?? chainGateway;
  const watching = mode === "chain" && !seated;

  useEffect(() => {
    if (seated) setAskingForWallet(false);
  }, [seated]);

  useEffect(() => {
    if (!watching || stranger) return;
    void import("@truce/sdk/web").then(({ createStrangerGateway }) => setStranger(createStrangerGateway()));
  }, [watching, stranger]);

  useEffect(() => {
    if (mode !== "chain") return;
    const timer = window.setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [mode, refresh]);

  const gateway = useMemo(
    () => {
      if (mode === "chain") return seated ?? stranger;
      return practiceReady ? practiceGateway(role) : null;
    },
    [mode, seated, stranger, practiceReady, role],
  );

  const run = useCallback<Session["run"]>(
    async (label, work, done) => {
      if (!gateway) return undefined;
      if (watching) {
        setAskingForWallet(true);
        return undefined;
      }
      setPending(label);
      try {
        if (guest && mode === "chain") await fuelGuest();
        const result = await work(gateway);
        if (done) notify("good", done);
        refresh();
        return result;
      } catch (error) {
        notify("bad", explain(error));
        return undefined;
      } finally {
        setPending(null);
      }
    },
    [gateway, guest, mode, watching, notify, refresh],
  );

  const session = useMemo<Session>(
    () => ({
      booted,
      mode,
      setMode: (next) => {
        save("mode", next);
        setAskingForWallet(false);
        setModeState(next);
      },
      role,
      setRole: (next) => {
        save("role", next);
        setRoleState(next);
      },
      gateway,
      wallets,
      connect,
      disconnect: () => {
        save("wallet", null);
        setChainGateway(null);
        setCrewGateways(null);
        setGuest(false);
      },
      guest,
      enterGuest,
      prompts: mode === "chain" && !guest && crewGateways === null,
      crew,
      assembleCrew: () => setCrew(createCrew()),
      enterCrew,
      playing: mode === "practice" || crewGateways !== null,
      watching,
      askingForWallet,
      askForWallet: () => setAskingForWallet(true),
      version,
      pending,
      run,
      skipTime: async (seconds) => {
        await practiceGateway(role).skipTime(seconds);
        refresh();
      },
      restartPractice: async () => {
        await resetPractice();
        refresh();
        notify("good", "Practice deals reset.");
      },
      notices,
      dismiss,
    }),
    [booted, watching, askingForWallet, mode, role, gateway, wallets, connect, guest, enterGuest, crew, enterCrew, crewGateways, version, pending, run, refresh, notify, notices, dismiss],
  );

  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a SessionProvider.");
  return session;
}
