# The Long Tail Bot

**All four Terminal 7 entries in one loop** · CoinGecko x Superteam Long Tail hackathon · live at [terminal7.xyz/ltbot](https://terminal7.xyz/ltbot/)

A practice wallet that trades brand-new Solana launches using the four Terminal 7 tools together, next to a twin that picks launches at random. It is not an entry of its own: it shows the four entries working as one system.

1. **Find** ([Launch Scout](../launch-scout/)'s feed): new launches on six launchpads, 20 minutes to 3 hours old, with their first blocks read from CoinGecko's trades.
2. **Decide** ([Will It Survive?](../will-it-survive/)): buy only when launches that started the same way (same launchpad, same first-blocks signs) were alive at day 1 at least 3 points more often than the launchpad's average, on 20+ launches, and the coin is alive now ($5,000+ in its pools, $1,000+ traded).
3. **Prove** ([Launch Survival Study](../launch-survival/)): the history those odds come from, and the day-1 check that sells a launch once it's dead.
4. **Grade** ([Execution Quality Report](../execution-quality/)'s yardstick): every fill's price against CoinGecko's price at that moment, buying and selling.

**No money moves.** There is no wallet and no key: every buy and sale is a real Jupiter quote (an Ultra order with no taker), recorded as if it had been sent. $20 a buy, at most 8 a day and 20 open. Exits never change: half at 2x, the rest at -60%, when the study finds it dead at its day-1 check, or at day 7; a sale with no route counts as $0.

**The random twin** buys one launch at random, alive now, for each gated buy, from the same candidates, with the same exits. The gate counts only if it beats its twin after 30+ closed trades each, in both the older and the newer half. Practice only, not advice.

## Built during the hackathon

Everything here is new, built from 2 December 2026. Terminal 7's own older trading bot is not part of it.

## Run it yourself

You need Node 20+.

```bash
git clone https://github.com/LinkMarine777/long-tail && cd long-tail/long-tail-bot
npm install
cp .dev.vars.example .dev.vars   # optional: your CoinGecko API key (the hackathon's free Analyst plan works)
npm run dev                      # http://localhost:8787
curl -X POST http://localhost:8787/api/tick   # run one collector + bot step now (the cron does it every 10 minutes)
npm test
```

The bot needs launch history before its gate can buy: the collector fills it every 10 minutes (with a key, past cohorts from CoinGecko arrive within hours). The key is read only on the server and never sent to the browser. `.dev.vars` is git-ignored: never commit a key.

To deploy: `npx wrangler d1 create long-tail-bot`, put the id in `wrangler.toml`, `npx wrangler secret put COINGECKO_API_KEY`, `npm run deploy`.

## How CoinGecko API is used

| Endpoint | What for |
| --- | --- |
| `/onchain/pools/megafilter`, `/onchain/networks/solana/new_pools` | New launch pools per launchpad (the collector, shared with launch-survival) |
| `/onchain/networks/solana/pools/{pool}/trades` | Each launch's first blocks: who bought, how much, who sold inside a minute |
| `/onchain/networks/solana/tokens/multi/{mints}` | Liquidity and 24 h volume at each checkpoint: alive or not |
| `/onchain/networks/solana/tokens/{mint}` | The price at the moment of each paper buy and sale, to grade the fill |

Every call is counted per UTC day with a cap; a 429 pauses all calls for 60 s.

## How Solana is used

- **Jupiter Ultra quotes** (no taker): each paper buy and sale is the amount a real swap would have returned at that moment, routing and fees included.
- **Solana RPC:** each LaunchLab pool's platform account, so StonkFun launches CoinGecko files as plain LaunchLab are counted as StonkFun.

## Files

```
src/cg.js          CoinGecko client: key or keyless, daily call budget, 429 pause
src/survival.js    the launch collector (shared with launch-survival): new launches, first blocks, checkpoints
src/odds.js        survival odds (shared with will-it-survive)
src/ltbot.js       the bot: the gate, real Jupiter quotes, fixed exits, the random twin, the record
src/registry.js    optional: the Solana token registry (tokens.xyz)
src/worker.js      the Worker: /api/longtail/bot, /api/tick, the 10-minute cron, the page
public/            index.html, ltbot.js, lt.css
test/unit.mjs      the gate
```

`GET /api/longtail/bot` = both wallets' records, trades and the gate's latest decisions.

## Demo

See [DEMO.md](DEMO.md).

## License

Copyright (c) 2026 Terminal 7. All rights reserved. Shared for the Long Tail hackathon judging: you may read and run it, not republish it.
