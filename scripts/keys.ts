import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Hex } from "viem";
import { generatePrivateKey } from "viem/accounts";

const directory = process.env.TRUCE_KEYS ?? join(homedir(), ".truce");

export const testWallet = (name: string): Hex => {
  const path = join(directory, `${name}.key`);
  if (!existsSync(path)) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(path, generatePrivateKey());
    chmodSync(path, 0o600);
  }
  return readFileSync(path, "utf8").trim() as Hex;
};
