# Execution Quality Report

**Trading & Financial Markets track** · CoinGecko x Superteam Long Tail hackathon · live at [terminal7.xyz/execution](https://terminal7.xyz/execution/)

Every swap a Solana wallet made, priced against the market the minute before it. What slippage, price impact, a coin's own transfer tax (StonkFun coins' holder tax and other Token-2022 fees), app fees, tips and network fees really cost. No profits shown: only how well the trades were executed.

![Execution Quality Report](docs/execution-desktop.png)

## Built during the hackathon

Terminal 7 already existed (a Solana token terminal: charts, launch radar, holder reads). Everything in this repo is new, built from 1 December 2026: the CoinGecko client (`src/cg.js`), the report engine (`src/execq.js`), the page (`public/lt.js`, `public/lt.css`), the Long Tail Bot (`src/ltbot.js`, from 2 December). Terminal 7's own older trading bot is not part of this entry.

## Run it yourself

You need Node 20+.

```bash
git clone https://github.com/LinkMarine777/long-tail && cd long-tail/execution-quality
npm install
cp .dev.vars.example .dev.vars   # optional: your CoinGecko API key (the hackathon's free Analyst plan works)
npm run dev                      # http://localhost:8787
```

- Open http://localhost:8787, paste any Solana wallet address (or connect Phantom / Solflare / Backpack), press *Check this wallet*.
- Unit tests: `npm test`.
- **With a key:** the wallet's swaps from CoinGecko's wallet-trades record (200 swaps, 90 days).
- **Without a key:** the latest 25 swaps read from the chain, priced with GeckoTerminal.

The key is read only on the server (the Worker) and never sent to the browser. `.dev.vars` is git-ignored. Never commit a key.

To deploy: `npx wrangler d1 create execution-quality`, put the id in `wrangler.toml`, `npx wrangler secret put COINGECKO_API_KEY`, `npm run deploy`.

## How CoinGecko API is used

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

Why the busiest pool and not the biggest reserve: CoinGecko's top pool for SOL by reported reserve is a SOL/MONERO pool showing $1.4B of liquidity and no trades for hours. By volume, SOL resolves to its SOL/USDC pool.

```
hidden cost = amount in x price in (minute before) - amount out x price out (minute before) + network fee
```

- Every token is priced this way, SOL and stablecoins too; nothing is assumed to be $1.
- A token's transfer tax (Token-2022) ends up in the cost, because it is a real cost.
- A fill more than 50% off the market is flagged CHECK and left out of the totals, instead of being guessed.
- Amounts are the wallet's own balance changes in each transaction, so a trading bot's fee (Photon, Axiom, BullX...), a Jito tip or an app's fee counts. With the key, CoinGecko's trade rows tell those apart from the price impact.
- Gasless swaps (another signer pays the network fee, e.g. Jupiter Ultra) are kept, with no fee charged to the wallet.

- A coin's transfer tax is read from the balances every account in the transaction shows and shown as its own line, apart from the price impact.

**Budget and caching.** Every call is counted per UTC day (`lt_use`) with a cap of 15,000 a day; a 429 pauses all calls for 60 s. Minute prices, token pools (a day) and reports (an hour) are kept in D1. Estimated use: about 1,500 calls a day for both tools, under 10% of the Analyst plan; the live count is on terminal7's status page.

## The Solana token registry (optional)

With `TOKENS_API_KEY` set (the Solana Foundation's [tokens.xyz](https://tokens.xyz)), both tools use its read of each coin: the survival study checks every launch an hour after it and compares survival for coins flagged as sharing a known coin's name or ticker, or under a caution / compromised / blocked notice; the execution report tags swaps into flagged coins. Without the key, both work as before. Client: `src/registry.js`.

## How Solana is used

- **Wallet connect:** connect a Solana wallet (Phantom, Solflare, Backpack) to report on your own swaps, or paste any address.
- **Solana RPC:** `getTransaction` for each swap's network and priority fee, what the wallet actually paid and received (so bot fees, tips and transfer taxes count), whether the swap was gasless, and the programs it went through (Jupiter, JupiterZ, DFlow, OKX, Photon, PumpSwap, HumidiFi, SolFi, Raydium, Meteora, Orca, pump.fun, LaunchLab...).

## The Long Tail Bot: all four tools in one loop

Live at [terminal7.xyz/ltbot](https://terminal7.xyz/ltbot/), and at http://localhost:8787/bot when you run this repo. A practice wallet that trades brand-new Solana launches using the four Terminal 7 entries together, next to a twin that picks launches at random:

1. **Find** (Launch Scout's feed): new launches on six launchpads, 20 minutes to 3 hours old, with their first blocks read from CoinGecko's trades.
2. **Decide** (Will It Survive?): buy only when launches that started the same way (same launchpad, same first-blocks signs) were alive at day 1 at least 3 points more often than the launchpad's average, on 20+ launches, and the coin is alive now ($5,000+ in its pools, $1,000+ traded).
3. **Prove** (Launch Survival Study): the history those odds come from, and the day-1 check that sells a launch once it's dead.
4. **Grade** (this report's yardstick): every fill's price against CoinGecko's price at that moment, buying and selling.

**No money moves.** There is no wallet and no key: every buy and sale is a real Jupiter quote (Ultra order with no taker), recorded as if it had been sent. $20 a buy, at most 8 a day and 20 open. Exits never change: half at 2x, the rest at -60%, when the study finds it dead at its day-1 check, or at day 7; a sale with no route counts as $0. **The random twin** buys one launch at random, alive now, for each gated buy, from the same candidates, with the same exits. The gate counts only if it beats its twin after 30+ closed trades each, in both the older and the newer half. Practice only, not advice.

Code: `src/ltbot.js` (gate, quotes, exits, the record), the cron in `src/worker.js` (the study's collector, then the bot, every 10 minutes), `public/ltbot.js` + `public/bot.html`. `GET /api/longtail/bot` = both wallets' records, trades and the gate's latest decisions.

## Files

```
src/cg.js          CoinGecko client: key or keyless, daily call budget, 429 pause
src/registry.js    optional: the Solana token registry (tokens.xyz)
src/execq.js       the report, built a few steps per request
src/survival.js    the launch collector (shared with launch-survival): new launches, first blocks, checkpoints
src/odds.js        survival odds (shared with will-it-survive)
src/ltbot.js       the Long Tail Bot: the gate, real Jupiter quotes, fixed exits, the random twin
src/worker.js      the Worker: /api/execution/<wallet>, /api/longtail/bot, the 10-minute cron, the pages
public/            index.html, lt.js, lt.css; bot.html + ltbot.js (the bot's page)
test/unit.mjs      route merging, cost maths, balance changes, gasless, bot fees, transfer tax, pool choice
```

## Limits, said plainly

- Limit-order and DCA fills are made by the app's keeper, not the wallet, so they are not in the report (the page says so).
- The execution report does not attribute MEV. A sandwich shows up as a worse fill, which is what it costs you.

## Demo

See [DEMO.md](DEMO.md).

## The other Terminal 7 entries

One tool per track, each its own repo, built from 1 December 2026 for the CoinGecko x Superteam Long Tail hackathon. They share the same CoinGecko client and launch collector:

| Track | Repo | Live |
| --- | --- | --- |
| Analytics, Data & Media | [launch-survival](https://github.com/LinkMarine777/long-tail/tree/main/launch-survival) | [terminal7.xyz/survival](https://terminal7.xyz/survival/) |
| Trading & Financial Markets | [execution-quality](https://github.com/LinkMarine777/long-tail/tree/main/execution-quality) | [terminal7.xyz/execution](https://terminal7.xyz/execution/) |
| AI Agents | [launch-scout](https://github.com/LinkMarine777/long-tail/tree/main/launch-scout) | [terminal7.xyz/scout](https://terminal7.xyz/scout/) |
| Consumer Apps | [will-it-survive](https://github.com/LinkMarine777/long-tail/tree/main/will-it-survive) | [terminal7.xyz/survive](https://terminal7.xyz/survive/) |

All four work together in [the Long Tail Bot](https://terminal7.xyz/ltbot/): Scout finds the launches, Will It Survive?'s odds decide, the Survival Study's day-1 check sells the dead, and every fill is graded like the Execution Quality Report, beside a random twin. A practice wallet, no money moved (code in execution-quality, `src/ltbot.js`).

## License

Copyright (c) 2026 Terminal 7. All rights reserved. Shared for the Long Tail hackathon judging: you may read and run it, not republish it.
