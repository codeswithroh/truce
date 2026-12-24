import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/dashboard/shell";
import { SessionProvider } from "@/session/session-provider";

export const metadata: Metadata = { title: "Deals" };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Shell>{children}</Shell>
    </SessionProvider>
  );
}
