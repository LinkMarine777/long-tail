# Terminal 7 on Seeker

**Paper trade Solana launches on your phone, see how long launches like them last, and see every fill graded against CoinGecko's price.**

A native Android app for the **Seeker Mobile** track of the CoinGecko x Superteam Long Tail hackathon, scaffolded with Solana Mobile's
official CLI (`npx solana-mobile@latest create`, template `expo-web3js-minimal`) and built on from there.

> Download the APK: **[terminal7-seeker-1.0.0.apk](https://github.com/LinkMarine777/long-tail/raw/main/seeker-app/release/terminal7-seeker-1.0.0.apk)** (Android, signed with the debug key)

<!-- screenshots: replace with phone captures -->
| Launches | Coin | Paper wallet |
|---|---|---|
| ![Launches](docs/launches.png) | ![Coin](docs/coin.png) | ![Paper wallet](docs/wallet.png) |

## What it does

- **Launches:** brand-new Solana launches (all, StonkFun, pump.fun, letsbonk, LaunchLab, Bags), each with the share of launches like it
  that were still alive a week later.
- **Coin:** price, market cap, pool and 24 h volume, and **Will it survive?**: how many launches like this one were still alive after
  1, 3, 7, 14 and 30 days.
- **Paper buy / sell:** a 100 SOL practice wallet. Buys fill at a real Jupiter quote; nothing is ever sent on chain and no funds move.
- **Fills vs CoinGecko:** every buy's price is compared with CoinGecko's price at that moment, so you see what a real swap would have
  cost you over the market.
- **Leaderboard:** a weekly paper trading competition (top 3 win free days of Terminal 7's Trader plan).

## How Coingecko API is used

All CoinGecko calls run on Terminal 7's server (`api.terminal7.xyz`); the app talks only to that server.

| Screen | CoinGecko data (on-chain API / GeckoTerminal) |
|---|---|
| Launches | new pools per launchpad (`/onchain/pools/megafilter` sorted by creation; `/networks/solana/new_pools` without a key), then checkpoints at 1 h to 30 days (`/networks/solana/tokens/multi`: liquidity over all pools + 24 h volume) that make the survival odds |
| Coin | price, market cap, logo, liquidity, 24 h volume (`/networks/solana/tokens/{address}`), its first pool (`tokens/{address}/pools`) and first trades (`pools/{pool}/trades/range`) to match it with launches like it |
| Find | search (`/onchain/search/pools`) |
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
