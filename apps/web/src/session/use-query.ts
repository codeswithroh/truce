"use client";

import type { TruceGateway } from "@truce/sdk";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { explain } from "./errors";
import { useSession } from "./session-provider";

const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();

const publish = (key: string, value: unknown) => {
  cache.set(key, value);
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

interface QueryOptions {
  enabled?: boolean;
  live?: boolean;
}

export function useQuery<Value>(
  name: string,
  read: (gateway: TruceGateway) => Promise<Value>,
  { enabled = true, live = true }: QueryOptions = {},
) {
  const { gateway, version } = useSession();
  const [error, setError] = useState<string | null>(null);
  const key = gateway ? `${gateway.mode}:${gateway.account}:${name}` : null;
  const snapshot = useCallback(() => (key ? (cache.get(key) as Value | undefined) : undefined), [key]);
  const data = useSyncExternalStore(subscribe, snapshot, () => undefined);
  const revision = live ? version : 0;

  useEffect(() => {
    if (!gateway || !key || !enabled) return;
    let active = true;
    setError(null);
    read(gateway).then(
      (value) => active && publish(key, value),
      (reason) => active && setError(explain(reason)),
    );
    return () => {
      active = false;
    };
  }, [gateway, key, enabled, revision]);

  return { data, error, loading: data === undefined && error === null };
}
