# Degen Terminal on Seeker

**A paper trading terminal for Solana on your phone: trade any coin with leverage, limits and bots, see how long launches like it last,
and see every fill graded against CoinGecko's price.**

A native Android app for the **Seeker Mobile** track of the CoinGecko x Superteam Long Tail hackathon, scaffolded with Solana Mobile's
official CLI (`npx solana-mobile@latest create`, template `expo-web3js-minimal`). It is the mobile version of Terminal 7's Degen Emulator
(terminal7.xyz/degen, built during the hackathon) with the four Long Tail tools inside it. Every screen is native React Native: no web views.

> Download the APK: **[terminal7-seeker-1.1.0.apk](https://github.com/LinkMarine777/long-tail/raw/main/seeker-app/release/terminal7-seeker-1.1.0.apk)** (Android, signed with the debug key).
> Already installed? The app checks for a newer version when it opens and offers it (see *Updates* below).

<!-- screenshots: replace with phone captures -->
| Launches | Coin | Paper wallet |
|---|---|---|
| ![Launches](docs/launches.png) | ![Coin](docs/coin.png) | ![Paper wallet](docs/wallet.png) |

## What it does

- **Markets:** trending coins per launchpad (StonkFun, pump.fun, letsbonk, LaunchLab, Bags), majors and stocks, and new launches from
  Launch Scout, each with the share of launches like it still alive a week later. Search any coin.
- **The coin terminal:** a candle chart (1m to 4h) with the price levels where leveraged traders get liquidated, price / market cap /
  liquidity / holders / open interest / funding, live trades, and tabs:
  - **Trade:** spot or leverage (2-50x, long or short), market or limit price, take profit / stop loss, the estimated liquidation price.
  - **Brain:** a plain-words read of the coin (see below).
  - **Leverage:** open interest, funding, what got liquidated in 24 h, who is at risk, by exchange.
  - **Survive?:** out of launches that started like this one, how many were still alive after 1, 3, 7, 14 and 30 days.
- **Portfolio:** a 100 SOL practice wallet with your open positions (close part or all, add size or margin, move take profit / stop loss,
  cancel limit orders), closed trades and every fill graded against CoinGecko. Nothing is ever sent on chain and no funds move.
- **Bots:** run the Long Tail Bot or one of Terminal 7's top 25 paper strategies (by results) on your paper wallet.
- **Brain:** Top Signals (the coins most of Terminal 7's signal families agree on), the signals firing now, and Ask the brain about any coin.
- **Long Tail:** the four hackathon tools: Launch Survival (each launchpad's 1-day and 7-day survival), Swap X-Ray (what any wallet's swaps
  really cost against the market), Will It Survive? (any coin's odds), Launch Scout + the Long Tail Bot.
- **Ranks:** the weekly paper trading competition (top 3 win free days of Terminal 7's Trader plan).

**Built for the hackathon vs. used from Terminal 7:** the app, the Degen Emulator it mirrors and the four Long Tail tools were built during
the hackathon. The brain's reads and the trading signals come from Terminal 7's existing data service, which the app calls like any API.

**Everything unlocked:** during the hackathon (until Jan 1, 2027) anyone signed in through the app gets Terminal 7's paid trading
features: the live signal feed, up to 100 brain reads a day and every bot.

## How Coingecko API is used

All CoinGecko calls run on Terminal 7's server (`api.terminal7.xyz`); the app talks only to that server.

| Screen | CoinGecko data (on-chain API / GeckoTerminal) |
|---|---|
| Launches | new pools per launchpad (`/onchain/pools/megafilter` sorted by creation; `/networks/solana/new_pools` without a key), then checkpoints at 1 h to 30 days (`/networks/solana/tokens/multi`: liquidity over all pools + 24 h volume) that make the survival odds |
| Coin | price, market cap, logo, liquidity, 24 h volume (`/networks/solana/tokens/{address}`), its first pool (`tokens/{address}/pools`) and first trades (`pools/{pool}/trades/range`) to match it with launches like it |
| Find | search (`/onchain/search/pools`) |
| Long Tail | Launch Survival (the checkpoints above, per launchpad), Swap X-Ray (the wallet's swaps from `/networks/solana/wallets/{wallet}/trades`, each priced against the minute before it on the token's deepest pool: `tokens/multi?include=top_pools`, `/networks/solana/pools/{pool}/ohlcv/minute`), Will It Survive? (the odds above) |
| Paper wallet | each buy graded against the token's CoinGecko price at the moment it filled (`/networks/solana/tokens/{address}`) |

Every screen that shows CoinGecko data carries "Data provided by CoinGecko", linked to coingecko.com.

## How Solana Mobile is used

- **Mobile Wallet Adapter** (`@wallet-ui/react-native-web3js` from the template, over `@solana-mobile/mobile-wallet-adapter-protocol`):
  **Connect wallet** runs one MWA `authorize` with a **Sign In With Solana** payload. The wallet (Seeker's Seed Vault wallet, Phantom,
  Solflare, or the Fake Wallet on an emulator) approves the connection and signs the message in one step; the server checks the
  signature and opens the paper account for that wallet.
- The app never asks the wallet to send or sign a transaction: paper trading moves no funds.
- Dark Android UI with an adaptive icon, release-signed APK.

## Keys

**No API key is in this app or this repo.** The CoinGecko key lives in the server's secrets (`COINGECKO_API_KEY`). The only setting is
the server address, in `.env.example`.

## Updates

The app reads `release/latest.json` in this repo when it opens. When its `versionCode` is higher than the installed one, a bar at the top
offers the new APK. Every build is signed with the same key, so the new one installs over the old one and keeps your sign-in.

## Run it

Needs Node 20+, JDK 17+ and the Android SDK (`ANDROID_HOME`).

```bash
cd seeker-app
npm install
cp .env.example .env        # optional: another server
npm run typecheck
npm run build:apk           # -> android/app/build/outputs/apk/release/app-release.apk
adb install android/app/build/outputs/apk/release/app-release.apk
```

Or a development build with live reload: `npm run android`.

No Seeker needed: any Android phone with an MWA wallet (Phantom, Solflare) works, as does the Android emulator with Solana Mobile's
Fake Wallet (`mobile-wallet-adapter` repo, `android/fakewallet`).

## Built during the hackathon

Started 1 Dec 2026 or later: this app (all of it) is new for the Seeker track. It reads data services Terminal 7 built for the hackathon
(the Launch Survival study's odds, Swap X-Ray's fill grading); those are entered separately as web apps in their own tracks, and this app
is its own product: a mobile paper trading terminal.

Not advice. Paper money only.
