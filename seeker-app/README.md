# Terminal 7 for Solana Seeker

A native Android app (React Native / Expo, from Solana Mobile's official Expo template) for the **Seeker Mobile** track of the CoinGecko x Superteam Long Tail hackathon. It starts with Terminal 7's degen terminal: coin lists and a paper trading wallet. More of Terminal 7 joins as tabs later.

- **Sign in with the phone's wallet** through Mobile Wallet Adapter: one approval connects and signs a Sign In With Solana message. Nothing is ever sent on chain.
- **Coins:** StonkFun's and all of Solana's top coins (Jupiter's public data API).
- **Paper wallet:** 100 SOL of paper money per wallet on Terminal 7's paper trading engine. Fills are real Jupiter quotes graded against CoinGecko's price at that moment.

## Data and keys

The app holds **no API keys**. Every CoinGecko call happens on Terminal 7's server (`https://api.terminal7.xyz`), which keeps the CoinGecko key in its own secrets. The only setting is that server's address (`.env.example`).

Data: [CoinGecko](https://www.coingecko.com) (on-chain prices, pools and trades: fill grading, launch survival, swap costs), Jupiter (coin lists, quotes), Solana Mobile's Mobile Wallet Adapter (sign-in).

## Run it

Needs Node 18+, JDK 17+ and the Android SDK (`ANDROID_HOME`).

```bash
cd seeker-app
npm install
cp .env.example .env          # optional
npm run typecheck
npm run build:apk             # android/app/build/outputs/apk/release/app-release.apk
```

No Seeker needed to test: run the APK in the Android emulator with Solana Mobile's Fake Wallet (from the `mobile-wallet-adapter` repo), or on any Android phone with a Mobile Wallet Adapter wallet (Phantom, Solflare). The Solana Saga works the same way as a Seeker.

Not advice. Paper money only.
