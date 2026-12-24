import "@fontsource-variable/mona-sans/wdth.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

const title = "Truce: settle the job, keep your number";
const description =
  "Escrow for freelance work on BNB Chain. In a dispute, both sides seal their limits and the contract finds a deal without opening them.";

export const metadata: Metadata = {
  title: { default: title, template: "%s | Truce" },
  description,
  openGraph: { title, description, type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#0b0a0a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
