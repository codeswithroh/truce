import type { Metadata } from "next";
import { DuelPage } from "@/duel/duel-page";

export const metadata: Metadata = {
  title: "Bargain with a number nobody has seen",
  description: "Seal your limits against a contract that drew its own under encryption. Live on BSC testnet, no wallet needed.",
};

export default function Page() {
  return <DuelPage />;
}
