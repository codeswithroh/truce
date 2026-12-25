import { formatUnits, parseUnits } from "viem";

export const USDC_DECIMALS = 6;

const formatter = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2, trailingZeroDisplay: "stripIfInteger" });

export const toUsdc = (value: string | number): bigint => parseUnits(String(value), USDC_DECIMALS);

export const fromUsdc = (value: bigint): number => Number(formatUnits(value, USDC_DECIMALS));

export const formatUsdc = (value: bigint): string => `$${formatter.format(fromUsdc(value))}`;

export const SHORT_BALANCE = "Your balance does not cover this deposit.";
