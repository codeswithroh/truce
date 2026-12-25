import { chromium } from "playwright-core";

const SITE = process.argv[2] ?? "https://truce-escrow.vercel.app";
const LIMITS = ["1600", "300", "2200"];
const ROUND_MS = 180_000;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
try {
  await page.goto(`${SITE}/duel`);
  const sliders = page.locator("input[type=range]");
  for (const [index, limit] of LIMITS.entries()) await sliders.nth(index).fill(limit);

  const startedAt = Date.now();
  await page.getByRole("button", { name: "Seal all three" }).click();
  const outcome = page.getByRole("button", { name: /Play another|Lower my numbers|Try the reveal again/ });
  await outcome.waitFor({ timeout: ROUND_MS });
  const seconds = Math.round((Date.now() - startedAt) / 1000);

  const client = page.getByRole("region", { name: "The client" });
  const text = await client.innerText();
  if (!text.includes("over your limit")) throw new Error(`The round did not settle:\n${text}`);

  await page.getByRole("button", { name: "Try to read their numbers" }).click();
  await page.getByText("Zama refused").waitFor({ timeout: 60_000 });

  const transactions = await page.locator("ol a").evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
  console.log(`Settled on ${SITE} in ${seconds} seconds. Zama refused to open the client's limits.`);
  console.log(transactions.join("\n"));
} finally {
  await page.screenshot({ path: "live-round.png", fullPage: true });
  await browser.close();
}
