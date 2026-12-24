import type { Metadata } from "next";
import { NewDeal } from "@/dashboard/new-deal";

export const metadata: Metadata = { title: "New deal" };

export default function Page() {
  return <NewDeal />;
}
