import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { emptyPracticeState, PRACTICE_ACCOUNTS, PracticeGateway, toUsdc, type PracticeState } from "@truce/sdk";
import { beforeEach, describe, expect, it } from "vitest";
import { memoryNotes } from "../src/notes";
import { limitsFor, type Policy } from "../src/policy";
import { createServer } from "../src/server";

const GENEROUS: Policy = { clientKeepsWork: 61, freelancerKeepsWork: 23, fixAndFinish: 87, loosenPerRound: 0 };
const STUBBORN: Policy = { clientKeepsWork: 1, freelancerKeepsWork: 1, fixAndFinish: 1, loosenPerRound: 0 };
const FLEXIBLE: Policy = { clientKeepsWork: 57, freelancerKeepsWork: 19, fixAndFinish: 53, loosenPerRound: 0 };

type Role = keyof typeof PRACTICE_ACCOUNTS;

const connect = async (store: { read(): PracticeState; write(state: PracticeState): void }, role: Role, policy: Policy) => {
  const server = createServer({
    gateway: new PracticeGateway(store, PRACTICE_ACCOUNTS[role]),
    notes: memoryNotes(),
    readPolicy: () => policy,
    appUrl: "https://truce.test",
  });
  const client = new Client({ name: "test", version: "1" });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  const transcript: string[] = [];
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    const text = (result.content as { text: string }[])[0]!.text;
    transcript.push(text);
    if (result.isError) throw new Error(text);
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  };
  return { call, transcript, client };
};

describe("truce mcp server", () => {
  let store: { read(): PracticeState; write(state: PracticeState): void };

  beforeEach(() => {
    let state = emptyPracticeState();
    store = {
      read: () => state,
      write: (next) => {
        state = next;
      },
    };
  });

  const disputed = async (clientPolicy = GENEROUS) => {
    const client = await connect(store, "client", clientPolicy);
    const freelancer = await connect(store, "freelancer", FLEXIBLE);
    const { dealId, inviteLink } = await client.call("open_deal", {
      title: "Scrape and clean 400 listings",
      scope: "CSV with no duplicates",
      amount: 1000,
      arbiter: PRACTICE_ACCOUNTS.arbiter,
    });
    await freelancer.call("join_deal", { inviteLink });
    await freelancer.call("deliver_work", { dealId, link: "https://files.test/listings.csv" });
    await client.call("open_dispute", { dealId });
    return { client, freelancer, dealId };
  };

  it("lets two agents settle a dispute", async () => {
    const { client, freelancer, dealId } = await disputed();
    await client.call("seal_limits", { dealId });
    await freelancer.call("seal_limits", { dealId });
    const result = await client.call("resolve_round", { dealId });
    expect(result.ending).toBe("fixAndFinish");
    expect(result.status).toBe("working");
  });

  it("never shows an agent its own limits", async () => {
    const { client, freelancer, dealId } = await disputed();
    await client.call("seal_limits", { dealId });
    await freelancer.call("seal_limits", { dealId });
    const seen = [...client.transcript, ...freelancer.transcript].join("\n");
    for (const amount of ["610", "230", "870", "570", "190", "530"]) expect(seen).not.toMatch(new RegExp(`\\$${amount}\\b`));
  });

  it("gives the arbiter the case but never the amount", async () => {
    const { client, freelancer, dealId } = await disputed(STUBBORN);
    const arbiter = await connect(store, "arbiter", GENEROUS);
    await client.call("add_note", { dealId, text: "Half the rows are duplicates." });
    await expect(arbiter.call("read_case", { dealId })).rejects.toThrow("sealed from you");
    for (let round = 0; round < 3; round++) {
      await client.call("seal_limits", { dealId });
      await freelancer.call("seal_limits", { dealId });
      await client.call("resolve_round", { dealId });
    }
    const file = await arbiter.call("read_case", { dealId });
    expect(file.map((entry: { kind: string }) => entry.kind)).toEqual(["delivery", "note"]);
    await expect(arbiter.call("read_amount", { dealId })).rejects.toThrow("sealed from you");
  });

  it("describes every tool in a schema agents can read", async () => {
    const { client } = await connect(store, "client", GENEROUS);
    const names = (await client.listTools()).tools.map((tool) => tool.name);
    expect(names).toEqual(expect.arrayContaining(["open_deal", "deliver_work", "seal_limits", "resolve_round", "rule"]));
  });

  it("refuses to seal for the arbiter", async () => {
    const { dealId } = await disputed();
    const arbiter = await connect(store, "arbiter", GENEROUS);
    await expect(arbiter.call("seal_limits", { dealId })).rejects.toThrow("Only the client and the freelancer");
    await expect(arbiter.call("read_amount", { dealId })).rejects.toThrow("sealed from you");
  });

  it("loosens limits each round in the right direction", () => {
    const policy = { ...GENEROUS, clientKeepsWork: 50, loosenPerRound: 5 };
    expect(limitsFor(policy, toUsdc(1000), 3, "client")[0]).toBe(toUsdc(600));
    expect(limitsFor(policy, toUsdc(1000), 3, "freelancer")[0]).toBe(toUsdc(400));
  });
});
