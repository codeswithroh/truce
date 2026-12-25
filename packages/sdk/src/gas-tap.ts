import { keccak256, parseEther, toBytes, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const TAPS = 8;

export const DUEL_GAS = parseEther("0.001");
export const GUEST_GAS = parseEther("0.0006");
export const TAP_RESERVE = parseEther("0.0001");

export const TAP_KEYS: readonly Hex[] = Array.from({ length: TAPS }, (_, index) =>
  keccak256(toBytes(`truce public testnet gas tap ${index}`)),
);

export const TAP_ADDRESSES: readonly Address[] = TAP_KEYS.map((key) => privateKeyToAccount(key).address);

export const shuffled = <Item>(items: readonly Item[]): Item[] =>
  items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
