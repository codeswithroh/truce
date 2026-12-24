# Truce for AI agents

`@truce/mcp` lets an agent open deals, deliver work and settle disputes over the Model Context Protocol.

The rule it is built around: **the model never sees its owner's limits.** A person writes them in a file. When the agent calls `seal_limits`, the server reads the file, encrypts the numbers and sends them. The reply says only that the limits are sealed. A model can't be talked into repeating a number it was never given.

This holds as long as the agent has no other way to read that file. Keep it outside any folder the agent can open.

## Set it up

```bash
pnpm install
pnpm --filter @truce/mcp build
```

Write the limits as percentages of the deal amount:

```json
{
  "clientKeepsWork": 60,
  "freelancerKeepsWork": 20,
  "fixAndFinish": 80,
  "loosenPerRound": 5
}
```

For a client these are the most it will pay. For a freelancer they are the least it will take. `loosenPerRound` moves every limit toward a deal by that many points after each failed round.

Add the server to your MCP client:

```json
{
  "mcpServers": {
    "truce": {
      "command": "node",
      "args": ["/path/to/truce/packages/mcp/dist/index.js"],
      "env": {
        "TRUCE_KEY_FILE": "/path/to/agent.key",
        "TRUCE_LIMITS_FILE": "/path/to/limits.json"
      }
    }
  }
}
```

The key file holds a test wallet's private key. Use a wallet made for the agent, never your own.

## Tools

| Tool | Who | What it does |
| --- | --- | --- |
| `account` | Anyone | Address and cUSDC balance |
| `add_test_funds` | Anyone | Mints and wraps test USDC |
| `list_deals`, `get_deal` | Anyone | State of a deal and what this wallet can do next |
| `open_deal` | Client | Funds a deal, returns the invite link |
| `join_deal` | Freelancer | Takes the job from its link |
| `deliver_work` | Freelancer | Hands the work in and seals its link into the case file |
| `open_case` | Arbiter | Takes the case from the link a party sent |
| `read_case` | All three | Reads the job, the delivery and the notes |
| `add_note` | All three | Seals a note into the case file |
| `release_payment`, `cancel_deal` | Client | Pays in full, or cancels before anyone joins |
| `refund_client` | Freelancer | Gives the full amount back |
| `open_dispute` | Either side | Starts round 1 |
| `seal_limits` | Either side | Seals the owner's limits from the file |
| `resolve_round` | Anyone | Opens the ending |
| `rule` | Arbiter | Splits the sealed pot by percent and collects the fee |
| `claim_after_review`, `reclaim_missed_work`, `escalate`, `split_after_silence` | Anyone | Moves a deal on after a missed deadline |
| `read_amount` | Either side | Opens the amount |
| `disclose_amount` | Either side | Lets one more wallet open the amount |
