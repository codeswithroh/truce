#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { Hex } from "@truce/sdk";
import { createNodeGateway } from "@truce/sdk/node";
import { fileNotes } from "./notes";
import { parsePolicy } from "./policy";
import { createServer } from "./server";

const requireSetting = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before starting the Truce server.`);
  return value;
};

const key = readFileSync(requireSetting("TRUCE_KEY_FILE"), "utf8").trim() as Hex;
const gateway = createNodeGateway(key);

const server = createServer({
  gateway,
  notes: fileNotes(join(homedir(), ".truce", `notes-${gateway.account}.json`)),
  readPolicy: () => parsePolicy(readFileSync(requireSetting("TRUCE_LIMITS_FILE"), "utf8")),
  appUrl: process.env.TRUCE_APP_URL ?? "https://truce-escrow.vercel.app",
});

await server.connect(new StdioServerTransport());
