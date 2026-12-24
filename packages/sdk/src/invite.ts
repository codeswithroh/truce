import { bytesToHex, hexToBytes, keccak256, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { Brief, TruceGateway } from "./types";

const IV_BYTES = 12;

export const createInviteSecret = (): Hex => generatePrivateKey();

export const inviteAddress = (secret: Hex): Address => privateKeyToAccount(secret).address;

export function signJoin(params: {
  secret: Hex;
  chainId: number;
  truce: Address;
  dealId: number;
  freelancer: Address;
}): Promise<Hex> {
  return privateKeyToAccount(params.secret).signTypedData({
    domain: { name: "Truce", version: "1", chainId: params.chainId, verifyingContract: params.truce },
    types: {
      JoinDeal: [
        { name: "dealId", type: "uint256" },
        { name: "freelancer", type: "address" },
      ],
    },
    primaryType: "JoinDeal",
    message: { dealId: BigInt(params.dealId), freelancer: params.freelancer },
  });
}

const briefKey = (secret: Hex) =>
  crypto.subtle.importKey("raw", new Uint8Array(hexToBytes(keccak256(secret))), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);

export async function sealText(text: string, secret: Hex): Promise<Hex> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const plain = new TextEncoder().encode(text);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await briefKey(secret), plain);
  return bytesToHex(new Uint8Array([...iv, ...new Uint8Array(cipher)]));
}

export async function openText(sealed: Hex, secret: Hex): Promise<string> {
  const bytes = new Uint8Array(hexToBytes(sealed));
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, IV_BYTES) },
    await briefKey(secret),
    bytes.slice(IV_BYTES),
  );
  return new TextDecoder().decode(plain);
}

export const sealBrief = (brief: Brief, secret: Hex): Promise<Hex> => sealText(JSON.stringify(brief), secret);

export const openBrief = async (sealed: Hex, secret: Hex): Promise<Brief> =>
  JSON.parse(await openText(sealed, secret)) as Brief;

type Mode = TruceGateway["mode"];

const TESTNET_QUERY = "net=testnet";

export const networkQuery = (mode: Mode): string => (mode === "chain" ? `?${TESTNET_QUERY}` : "");

export const pointsToTestnet = (search: string): boolean => search.replace(/^\?/, "").split("&").includes(TESTNET_QUERY);

export const invitePath = (dealId: number, secret: Hex, mode: Mode = "chain"): string =>
  `/app/join/${dealId}${networkQuery(mode)}#${secret.slice(2)}`;

export const casePath = (dealId: number, secret: Hex, mode: Mode = "chain"): string =>
  `/app/deal/${dealId}${networkQuery(mode)}#${secret.slice(2)}`;

export function parseInviteHash(hash: string): Hex | null {
  const value = hash.replace(/^#/, "");
  return /^[0-9a-f]{64}$/i.test(value) ? `0x${value}` : null;
}
