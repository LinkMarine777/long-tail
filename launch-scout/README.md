# Launch Scout

**AI Agents track** · CoinGecko x Superteam Long Tail hackathon · live at [terminal7.xyz/scout](https://terminal7.xyz/scout/)

An MCP server that gives any AI agent (Claude Code, Claude Desktop, Cursor, or one you build) live Solana launch data from CoinGecko, plus an example agent that watches new launches. No key, no sign-up.

Server: `https://war-room-bot.linkmarine777.workers.dev/scout/mcp` (streamable HTTP, MCP 2025-06-18).

| Tool | What it answers |
| --- | --- |
| `new_launches` | The newest coins on Solana launchpads, each with its first blocks and the share of launches like it still alive 7 days later |
| `survival_odds` | For one coin: launchpad, age, alive now, its first blocks, the odds it survives to each checkpoint |
| `launchpad_survival` | How each launchpad's launches survive, 1 hour to 30 days |
| `swap_cost` | What a wallet's swaps really cost against the market: impact, transfer tax, app fees, network fees |

```bash
claude mcp add --transport http launch-scout https://war-room-bot.linkmarine777.workers.dev/scout/mcp
```

| Desktop | Phone |
|---|---|
| ![Launch Scout](docs/scout-desktop.png) | ![Launch Scout, phone](docs/scout-phone.png) |

## Built during the hackathon

Terminal 7 already existed (a Solana token terminal: charts, launch radar, holder reads). Everything in this repo is new, built from 1 December 2026: the MCP server (`src/scout.js`), the engines it serves (`src/survival.js`, `src/odds.js`, `src/execq.js`), the example agent (`agent/scout-agent.mjs`).

## Run it yourself

You need Node 20+.

```bash
git clone https://github.com/LinkMarine777/long-tail && cd long-tail/launch-scout
npm install
cp .env.example .dev.vars   # optional: your CoinGecko API key (the hackathon's free Analyst plan works)
npm run dev                      # http://localhost:8787
```

- Your server is at http://localhost:8787/mcp; the page at http://localhost:8787 lists its tools and runs them.
- The collector runs every 10 minutes (`npm run tick` to run it now).
- Unit tests: `npm test`.

**The example agent** (Claude API with the MCP connector: Claude calls the tools itself):

```bash
npm install
ANTHROPIC_API_KEY=... npm run agent -- "Is it worth looking at the newest letsbonk launches?"
ANTHROPIC_API_KEY=... npm run agent -- --watch          # every 10 minutes: a short read of each new launch
SCOUT_MCP=http://localhost:8787/mcp npm run agent -- "..."   # against your own server
```

It runs on your own Anthropic key. It is told to give numbers, never to tell anyone to buy or sell.

The key is read only on the server (the Worker) and never sent to the browser. `.dev.vars` is git-ignored. Never commit a key.

To deploy: `npx wrangler d1 create launch-scout`, put the id in `wrangler.toml`, `npx wrangler secret put COINGECKO_API_KEY`, `npm run deploy`.

## How CoinGecko API is used

**Launch Survival Study**

| Endpoint | What for |
| --- | --- |
| `/onchain/pools/megafilter` (`dexes=pump-fun`, `stonkfun`, `letsbonk-fun`, `bags-fm`, `raydium-launchlab`, `boop-fun`, `meteora-dbc`; `sort=pool_created_at_desc`) | New launches per launchpad, every 10 minutes. pump.fun: its 10 newest each run, a sample. The others: every launch. Meteora DBC is the bonding curve Believe, Jupiter Studio and other launchpads share, so CoinGecko lists them as one |
| `/onchain/pools/megafilter` (`dexes=` the 13 smaller launchpads: Moonit, Moonshot, Heaven, Daos.fun, Virtuals, Token Mill, Wavebreak, Zora, Clanker, Printr, MetaDAO, Meme.fun, EasyA Kickstart) | Their launches in one call an hour |
| `/onchain/networks/solana/tokens/multi/{30 mints}` | Each launch's total liquidity over all its pools and its 24 h volume, at every checkpoint. All pools, so a coin that graduated from its bonding curve to a DEX pool still counts |
| `/onchain/networks/solana/pools/{pool}/trades/range` | The first 15 minutes of each launch's first pool: who bought in blocks 0-5, their share of the buying, who sold inside a minute |
| `/onchain/pools/megafilter` by pool age + `/onchain/networks/solana/tokens/{mint}/ohlcv/day` | Past cohorts (one launch hour a day per launchpad, the hour rotating through the day, Sep 1 to Nov 30; ~8,000 calls in all), judged by daily volume |

Alive at a checkpoint = the coin's pools hold **$5,000+** AND it traded **$1,000+** in the 24 h before. No liquidity history exists in any API, so past cohorts are judged by volume alone and shown separately.


**Execution Quality Report**

| Endpoint | What for |
| --- | --- |
| `/onchain/networks/solana/wallets/{wallet}/trades` | The wallet's swaps over 90 days (three 30-day windows, CoinGecko's limit per call). A route through several pools is merged into one swap by transaction. These are the pool's side of each trade; what the wallet actually paid comes from the transaction itself (below), and the difference is shown as **app fees + tips** |
| `/onchain/networks/solana/tokens/multi/{mints}` | Token symbols |
| `/onchain/networks/solana/tokens/{mint}/pools?sort=h24_volume_usd_desc` | Each token's market: its busiest pool over 24 h |
| `/onchain/networks/solana/pools/{pool}/ohlcv/minute` (`before_timestamp`, `token={mint}`) | Each leg's price: the close of the minute before the swap |

Why the busiest pool and not the biggest reserve: CoinGecko's top pool for SOL by reported reserve is a SOL/MONERO pool showing $1.4B of liquidity and no trades for hours. By volume, SOL resolves to its SOL/USDC pool.

```
hidden cost = amount in x price in (minute before) - amount out x price out (minute before) + network fee
```

- Every token is priced this way, SOL and stablecoins too; nothing is assumed to be $1.
- A token's transfer tax (Token-2022) ends up in the cost, because it is a real cost.
- A fill more than 50% off the market is flagged CHECK and left out of the totals, instead of being guessed.
- Amounts are the wallet's own balance changes in each transaction, so a trading bot's fee (Photon, Axiom, BullX...), a Jito tip or an app's fee counts. With the key, CoinGecko's trade rows tell those apart from the price impact.
- Gasless swaps (another signer pays the network fee, e.g. Jupiter Ultra) are kept, with no fee charged to the wallet.


**Budget and caching.** Every call is counted per UTC day (`lt_use`) with a cap of 15,000 a day; a 429 pauses all calls for 60 s. Minute prices, token pools (a day) and reports (an hour) are kept in D1. Estimated use: about 1,500 calls a day for both tools, under 10% of the Analyst plan; the live count is on terminal7's status page.

## The Solana token registry (optional)

With `TOKENS_API_KEY` set (the Solana Foundation's [tokens.xyz](https://tokens.xyz)), both tools use its read of each coin: the survival study checks every launch an hour after it and compares survival for coins flagged as sharing a known coin's name or ticker, or under a caution / compromised / blocked notice; the execution report tags swaps into flagged coins. Without the key, both work as before. Client: `src/registry.js`.

## How Solana is used

- **Solana on-chain data:** every launch pool on Solana launchpads (pump.fun, StonkFun, letsbonk, Bags, Raydium LaunchLab, boop, Meteora DBC and 13 smaller ones), followed from its first pool.
- **Block reads:** the first blocks of trading come from each launch's on-chain trades (block numbers, wallets, buy/sell).
- **Solana RPC:** `getTransaction` for `swap_cost` (each swap's fee, what the wallet paid and received, transfer taxes, the programs it went through).

## Files

```
src/cg.js          CoinGecko client: key or keyless, daily call budget, 429 pause
src/registry.js    optional: the Solana token registry (tokens.xyz)
src/survival.js    the launch collector (cron)
src/odds.js        survival odds, new launches
src/execq.js       swap costs
src/scout.js       the MCP server: tools/list, tools/call, JSON-RPC over HTTP
src/worker.js      the Worker: /mcp, the page, the cron
agent/             scout-agent.mjs, the example agent (Claude API + MCP connector)
public/            index.html, scout.js, lt.css
test/unit.mjs      every engine the tools use
```

## Limits, said plainly

- pump.fun launches about 20,000 coins a day; the study follows a fixed sample, its 10 newest every 10 minutes. The page says so. The 13 smaller launchpads are read once an hour; past cohorts cover the 7 main ones.
- A launch's first blocks are read from CoinGecko's trades of its first pool. In keyless mode only the last 300 trades are available; when they don't reach the launch, that launch has no first-blocks read rather than a wrong one.
- 30-day survival of launches followed live fills in from 31 Dec. Before then the 7 and 30 day lines come from past cohorts (volume only).
- Limit-order and DCA fills are made by the app's keeper, not the wallet, so they are not in the report (the page says so).
- The execution report does not attribute MEV. A sandwich shows up as a worse fill, which is what it costs you.
- `swap_cost` builds a new wallet's report over a few calls; it answers `working` until it's ready (ask again).

## Demo

See [DEMO.md](DEMO.md).

## The other Terminal 7 entries

One tool per track, each its own folder in this repo, built from 1 December 2026 for the CoinGecko x Superteam Long Tail hackathon. They share the same CoinGecko client and launch collector:

| Track | Folder | Live |
| --- | --- | --- |
| Analytics, Data & Media | [launch-survival](https://github.com/LinkMarine777/long-tail/tree/main/launch-survival) | [terminal7.xyz/survival](https://terminal7.xyz/survival/) |
| Trading & Financial Markets | [execution-quality](https://github.com/LinkMarine777/long-tail/tree/main/execution-quality) | [terminal7.xyz/execution](https://terminal7.xyz/execution/) |
| AI Agents | [launch-scout](https://github.com/LinkMarine777/long-tail/tree/main/launch-scout) | [terminal7.xyz/scout](https://terminal7.xyz/scout/) |
| Consumer Apps | [will-it-survive](https://github.com/LinkMarine777/long-tail/tree/main/will-it-survive) | [terminal7.xyz/survive](https://terminal7.xyz/survive/) |

All four work together in [the Long Tail Bot](https://terminal7.xyz/ltbot/): Scout finds the launches, Will It Survive?'s odds decide, the Survival Study's day-1 check sells the dead, and every fill is graded like the Execution Quality Report, beside a random twin. A practice wallet, no money moved (code in [long-tail-bot](../long-tail-bot/)).

## License

Copyright (c) 2026 Terminal 7. All rights reserved. Shared for the Long Tail hackathon judging: you may read and run it, not republish it.
