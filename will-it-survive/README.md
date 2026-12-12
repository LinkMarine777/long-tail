# Will It Survive?

**Consumer Apps track** · CoinGecko x Superteam Long Tail hackathon · live at [terminal7.xyz/survive](https://terminal7.xyz/survive/)

Paste any new Solana coin and see, in one big number, how many coins launched like it were still alive days later: same launchpad, same kind of first blocks, same state now. A share card for X, a list of coins that launched minutes ago, phone first.

| | |
| --- | --- |
| ![Will It Survive?, desktop](docs/survive-desktop.png) | ![Will It Survive?, phone](docs/survive-phone.png) |

## Built during the hackathon

Terminal 7 already existed (a Solana token terminal: charts, launch radar, holder reads). Everything in this repo is new, built from 1 December 2026: the CoinGecko client (`src/cg.js`), the launch collector it learns from (`src/survival.js`), the odds engine (`src/odds.js`), the page with its share card (`public/survive.js`).

## Run it yourself

You need Node 20+.

```bash
git clone https://github.com/LinkMarine777/long-tail && cd long-tail/will-it-survive
npm install
cp .dev.vars.example .dev.vars   # optional: your CoinGecko API key (the hackathon's free Analyst plan works)
npm run dev                      # http://localhost:8787
```

- The collector runs every 10 minutes (`npm run tick` to run it now). Odds need at least 20 launches in the same state, so a fresh copy shows the coin's facts first and odds once enough launches have aged; the live site has been collecting since 1 Dec.
- Unit tests: `npm test`.
- Odds are conditional: a coin 3 days old and dead is compared with launches that were dead at day 3, not with fresh ones.

The key is read only on the server (the Worker) and never sent to the browser. `.dev.vars` is git-ignored. Never commit a key.

To deploy: `npx wrangler d1 create will-it-survive`, put the id in `wrangler.toml`, `npx wrangler secret put COINGECKO_API_KEY`, `npm run deploy`.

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


A coin you check: `/onchain/networks/solana/tokens/{mint}` and its pools (launchpad, age, liquidity, 24 h volume, first pool), its first trades when it is under a day old, and `/onchain/search/pools` for the name search.

**Budget and caching.** Every call is counted per UTC day (`lt_use`) with a cap of 15,000 a day; a 429 pauses all calls for 60 s. Minute prices, token pools (a day) and reports (an hour) are kept in D1. Estimated use: about 1,500 calls a day for both tools, under 10% of the Analyst plan; the live count is on terminal7's status page.

## The Solana token registry (optional)

With `TOKENS_API_KEY` set (the Solana Foundation's [tokens.xyz](https://tokens.xyz)), both tools use its read of each coin: the survival study checks every launch an hour after it and compares survival for coins flagged as sharing a known coin's name or ticker, or under a caution / compromised / blocked notice; the execution report tags swaps into flagged coins. Without the key, both work as before. Client: `src/registry.js`.

## How Solana is used

- **Solana on-chain data:** every launch pool on Solana launchpads (pump.fun, StonkFun, letsbonk, Bags, Raydium LaunchLab, boop, Meteora DBC and 13 smaller ones), followed from its first pool.
- **Block reads:** the first blocks of trading come from each launch's on-chain trades (block numbers, wallets, buy/sell).
- **Any Solana coin:** looked up by its mint address; its first pool's on-chain trades give its first blocks.

## Files

```
src/cg.js          CoinGecko client: key or keyless, daily call budget, 429 pause
src/registry.js    optional: the Solana token registry (tokens.xyz)
src/survival.js    the collector the odds are learned from (cron)
src/odds.js        a coin's odds from launches like it, name search, just launched
src/worker.js      the Worker: /api/survive/*, the page, the cron
public/            index.html, survive.js (the page + share card), lt.css
test/unit.mjs      first blocks, alive rule, odds groups
```

## Limits, said plainly

- pump.fun launches about 20,000 coins a day; the study follows a fixed sample, its 10 newest every 10 minutes. The page says so. The 13 smaller launchpads are read once an hour; past cohorts cover the 7 main ones.
- A launch's first blocks are read from CoinGecko's trades of its first pool. In keyless mode only the last 300 trades are available; when they don't reach the launch, that launch has no first-blocks read rather than a wrong one.
- 30-day survival of launches followed live fills in from 31 Dec. Before then the 7 and 30 day lines come from past cohorts (volume only).
- Odds are history from launches like it, not a prediction and not advice. Under 20 comparable launches, no odds are shown.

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
