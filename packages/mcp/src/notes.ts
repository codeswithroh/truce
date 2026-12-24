import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Hex } from "@truce/sdk";

export interface NoteStore {
  secretFor(dealId: number): Hex | undefined;
  remember(dealId: number, secret: Hex): void;
}

export const memoryNotes = (): NoteStore => {
  const secrets = new Map<number, Hex>();
  return {
    secretFor: (dealId) => secrets.get(dealId),
    remember: (dealId, secret) => void secrets.set(dealId, secret),
  };
};

export const fileNotes = (path: string): NoteStore => {
  const read = (): Record<string, Hex> => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {});
  return {
    secretFor: (dealId) => read()[dealId],
    remember: (dealId, secret) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, JSON.stringify({ ...read(), [dealId]: secret }), { mode: 0o600 });
    },
  };
};
