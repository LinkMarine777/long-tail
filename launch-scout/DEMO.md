# Demo script (under 3 minutes)

Record at 1440 px wide on terminal7.xyz/scout, dark mode, cursor visible. One take.

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | terminal7.xyz/scout | "Launch Scout gives any AI agent live Solana launch data. It's an MCP server: no key, no sign-up." |
| 0:15 | The four tools | "Four tools: new launches, survival odds for a coin, how each launchpad's launches survive, and what a wallet's swaps really cost." |
| 0:35 | Try a tool: new_launches, then survival_odds | "This is exactly what an agent gets back: text for the model, structured data for code." |
| 1:00 | Terminal: `claude mcp add --transport http launch-scout <url>`, then ask Claude Code "what launched on letsbonk in the last hour and how do those usually survive?" | "Plug it into Claude Code in one line, and ask in plain words." |
| 1:40 | Terminal: `node agent/scout-agent.mjs --watch` | "Or run our example agent. It uses the Claude API's MCP connector and checks every new launch every ten minutes." |
| 2:20 | Its output | "A short read of each launch: launchpad, first blocks, odds. Numbers first, never a buy or sell call." |
| 2:45 | README | "Backed by CoinGecko's on-chain API. Run your own server from the repo." |
