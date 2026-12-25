import type { Hex } from "@truce/sdk";
import { parseEther } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { load, save } from "./storage";

const KEY = "guest:key";
const LOW = parseEther("0.0004");

const guestKey = (): Hex => {
  const known = load<Hex | null>(KEY, null);
  if (known) return known;
  const fresh = generatePrivateKey();
  save(KEY, fresh);
  return fresh;
};

export const fuelGuest = async () => {
  const { address } = privateKeyToAccount(guestKey());
  const { borrowGas, readGas } = await import("@truce/sdk/web");
  if ((await readGas(address)) < LOW) await borrowGas(address);
};

export const openGuest = async () => {
  const { createLocalGateway } = await import("@truce/sdk/web");
  return createLocalGateway(guestKey());
};
