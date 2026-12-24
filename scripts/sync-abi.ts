import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (name: string) =>
  JSON.parse(readFileSync(`${root}contracts/out/${name}.sol/${name}.json`, "utf8")).abi;

const asExport = (name: string, abi: unknown) =>
  `export const ${name} = ${JSON.stringify(abi, null, 2)} as const;\n`;

const output = [
  asExport("truceAbi", read("Truce")),
  asExport("rivalAbi", read("Rival")),
  asExport("confidentialTokenAbi", read("ERC7984ERC20Wrapper")),
  asExport("testUsdcAbi", read("TestUSDC")),
].join("\n");

writeFileSync(`${root}packages/sdk/src/abi.ts`, output);
