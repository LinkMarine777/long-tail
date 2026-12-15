# Degen Terminal on Seeker

**A paper trading terminal for Solana in your pocket: trade any coin by hand, with leverage, in a range or with a bot, from a
100 SOL paper wallet your phone's wallet signs you into, and see whether a coin is likely to survive before you buy it.**

A native Android app for the **Seeker Mobile Apps** track of the CoinGecko x Superteam Long Tail hackathon. Scaffolded with Solana
Mobile's official CLI (`npx solana-mobile@latest create`, template `expo-web3js-minimal`), built in React Native / Expo. Every screen is
native: no web views, no wrapped site, no PWA.

> **Download the APK: [terminal7-seeker-1.4.1.apk](https://github.com/LinkMarine777/long-tail/raw/main/seeker-app/release/terminal7-seeker-1.4.1.apk)**
> (Android; any phone with an MWA wallet, or the emulator with Solana Mobile's Fake Wallet). Installed already? The app offers each new
> version itself, downloads it and opens Android's installer (see *Updates*).

| The terminal | Will it survive? | Swap X-Ray | Scout + the bot |
|---|---|---|---|
| ![The terminal](docs/coin.png) | ![Will it survive?](docs/survive.png) | ![Swap X-Ray](docs/xray.png) | ![Scout](docs/scout.png) |

## What it does

- **Connect your wallet** (the wallet button, top right): your phone's wallet signs one Sign In With Solana message. Nothing is sent, no
  funds move. You get a paper wallet with 100 SOL; the wallet sheet shows its worth and P&L, your positions and sign out.
- **The coin:** price with its 5m / 1h / 6h / 24h moves, market cap, volume, liquidity, holders, open interest and funding. The coins
  sliding along the top and the coin list (Trending, New, Majors, Watchlist, by launchpad) open any coin in the terminal.
- **The chart:** line or candles from 1m to all time, every Terminal 7 indicator (moving averages, Bollinger, VWAP, Ichimoku, Supertrend,
  RSI, MACD and more), Terminal 7's own marks (big trades, payouts, REAL calls, signals), liquidation / volume / leverage heatmaps and
  order-book depth.
- **Positions · Trades · Overview · CLOBr · chat:** your trades with their controls (close part or all, add size or margin, take profit /
  stop loss, cancel orders, stop bots) and every fill graded against CoinGecko's price; the coin's live trades and liquidations; its
  overview (holders, rewards, leverage, lending, news); its order book; its chat.
- **BUY:** Market, Leverage (2-50x, with the liquidation price), Range (a liquidity position or grid orders) and Bots. Fills are real
  Jupiter quotes; nothing is ever sent on chain.
- **Will it survive? and the Long Tail tools** at the bottom: any coin's odds of still being alive at its next checkpoint (an odds dial,
  and the trending coins each with their own), what a wallet's swaps really cost (known traders to tap, a scan that grades each swap),
  which launchpad's launches last longest (a day 1 / day 7 race), and new launches as they appear with the bot that trades them.
- A short loading screen: our own gecko darts in and its tail becomes the dash of the T7 logo.

## How CoinGecko API is used

CoinGecko's on-chain API is at the core: the odds, the launch study, the fill grading and Swap X-Ray are all built from it. All CoinGecko
calls run on Terminal 7's server (`api.terminal7.xyz`); the app only talks to that server.

| Screen | CoinGecko data (on-chain API) |
|---|---|
| Will it survive? / New launches | new pools per launchpad (`/onchain/pools/megafilter` sorted by creation), then checkpoints at 1 h to 30 days (`/networks/solana/tokens/multi`: liquidity over all pools + 24 h volume): the survival odds of launches like the coin |
| The coin | price, market cap, liquidity, 24 h volume (`/networks/solana/tokens/{address}`), its first pool (`tokens/{address}/pools`) and first trades (`pools/{pool}/trades/range`), to match it with launches like it |
| Launch survival | the same checkpoints, per launchpad |
| Swap X-Ray | a wallet's swaps (`/networks/solana/wallets/{wallet}/trades`), each priced against the minute before it on the token's deepest pool (`tokens/multi?include=top_pools`, `/networks/solana/pools/{pool}/ohlcv/minute`) |
| Paper wallet | each buy graded against the token's CoinGecko price at the moment it filled (`/networks/solana/tokens/{address}`) |
| Find | search (`/onchain/search/pools`) |

Every screen that shows CoinGecko data says "Data provided by CoinGecko", linked to coingecko.com. Other data (Jupiter quotes and prices,
exchange order books and liquidations, Terminal 7's signals) is used beside it.

## How Solana Mobile is used

- **Mobile Wallet Adapter** (`@wallet-ui/react-native-web3js` from the template, over `@solana-mobile/mobile-wallet-adapter-protocol`):
  **Connect wallet** runs one MWA `authorize` with a **Sign In With Solana** payload. The wallet (the Seeker's Seed Vault wallet, Phantom,
  Solflare, or the Fake Wallet on an emulator) approves the connection and signs the message in one step; the server checks the
  signature and opens the paper account for that wallet. Sign out ends the session.
- The app never asks the wallet to send or sign a transaction: paper trading moves no funds.
- Built for the phone: a native terminal with bottom sheets, a floating BUY bar, pull to refresh, and in-app
  updates (it downloads its own new APK and opens Android's installer).

## Keys

**No API key is in this app or this repo.** The CoinGecko key lives in the server's secrets (`COINGECKO_API_KEY`) and every build is
checked for it. The only setting is the server address, in `.env.example`.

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

Or a development build with live reload: `npm run android`. No Seeker needed: any Android phone with an MWA wallet (Phantom, Solflare)
works, as does the Android emulator with Solana Mobile's Fake Wallet (`mobile-wallet-adapter` repo, `android/fakewallet`).

## Updates

The app reads `release/latest.json` in this repo when it opens. When its `versionCode` is higher than the installed one, a bar offers
it; a tap downloads the APK inside the app and opens Android's installer. Every build is signed with the same key, so it installs over the
old one and keeps your sign-in.

## Built during the hackathon (from 1 Dec 2026)

**This app is new: all of it was built from 1 Dec 2026 for the Seeker track.** It is its own product, a mobile paper trading terminal,
and it is entered in this track only.

What it uses that existed before or is entered elsewhere, called like any API:
- **Terminal 7's existing data service** (before Dec 1): the brain's reads, the trading signals, holder labels, the order books, the
  leverage data and the chat.
- **Terminal 7's Long Tail services** (built from Dec 1, entered as separate web projects in the Analytics, Trading, Consumer and AI
  Agents tracks): the survival odds, the launch study and Swap X-Ray's fill grading. The app does not re-enter them: it reads their
  numbers to help a phone user decide before a paper trade, and draws them its own way.

Not advice. Paper money only.

## Skins

Every colour that changes with the skin lives in `constants/theme.ts`: `SKINS` holds each skin's dark and light colours and its
art (the loading light, the gecko, the T7 mark's gradient, the brain's logo and its eight signal-family colours). This build
wears `SKIN = 'gecko'` (the Long Tail look); `'t7'` is Terminal 7's own blue. Components read `C` and `C.art` when they draw,
so swapping the skin is one line. Colours that mean the same in every skin (buy green, sell red, CLOBr's orange, CoinGecko's
own green in its credit line) stay where they are.

