import type { Address, Hex, PublicClient } from "viem";
import { truceAbi } from "./abi";

export interface SealedValue {
  label: string;
  handle: Hex | null;
}

const EMPTY = /^0x0+$/;
const NUMBERS = ["first", "second", "third"];

export async function readSealedValues(client: PublicClient, truce: Address, dealId: number): Promise<SealedValue[]> {
  const read = { address: truce, abi: truceAbi, args: [BigInt(dealId)] } as const;
  const [deal, [ceilings, floors]] = await Promise.all([
    client.readContract({ ...read, functionName: "getDeal" }),
    client.readContract({ ...read, functionName: "getLimits" }),
  ]);
  const limits = (side: string, handles: readonly Hex[]) =>
    handles.map((handle, index) => ({ label: `${side}’s ${NUMBERS[index]} limit`, handle }));
  return [
    { label: "Money in escrow", handle: deal.pot },
    { label: "Settled amount", handle: deal.award },
    ...limits("Client", ceilings),
    ...limits("Freelancer", floors),
  ].map(({ label, handle }) => ({ label, handle: EMPTY.test(handle) ? null : handle }));
}
