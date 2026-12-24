import type { Address, Hex } from "@truce/sdk";
import { formatEther, parseEther } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { PracticeRole } from "./practice";
import { load, save } from "./storage";

const KEY = "crew:keys";
const ROLES: PracticeRole[] = ["client", "freelancer", "arbiter"];
const SHARE = parseEther("0.0015");
const LOW = SHARE / 3n;

export const CREW_GAS = parseEther("0.005");
export const CREW_GAS_LABEL = `${formatEther(CREW_GAS)} tBNB`;

export type CrewKeys = Record<PracticeRole, Hex>;
export type CrewAddresses = Record<PracticeRole, Address>;

export const readCrew = () => load<CrewKeys | null>(KEY, null);

export const createCrew = (): CrewKeys => {
  const keys = Object.fromEntries(ROLES.map((role) => [role, generatePrivateKey()])) as CrewKeys;
  save(KEY, keys);
  return keys;
};

export const crewAddresses = (keys: CrewKeys) =>
  Object.fromEntries(ROLES.map((role) => [role, privateKeyToAccount(keys[role]).address])) as CrewAddresses;

export const crewIsFuelled = async (keys: CrewKeys) => {
  const { readGas } = await import("@truce/sdk/web");
  const levels = await Promise.all(Object.values(crewAddresses(keys)).map(readGas));
  return levels.every((level) => level >= LOW);
};

export const clientHasGas = async (keys: CrewKeys) => {
  const { readGas } = await import("@truce/sdk/web");
  return (await readGas(crewAddresses(keys).client)) >= CREW_GAS;
};

export const shareGas = async (keys: CrewKeys) => {
  const { readGas, sendGas } = await import("@truce/sdk/web");
  const addresses = crewAddresses(keys);
  for (const role of ["freelancer", "arbiter"] as const) {
    if ((await readGas(addresses[role])) < LOW) await sendGas(keys.client, addresses[role], SHARE);
  }
};
