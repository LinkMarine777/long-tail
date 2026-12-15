# Terminal 7 · Long Tail

Entries to the CoinGecko x Superteam **Long Tail** hackathon, one folder each. Every folder is its own app with its own README. The four web apps are live on [terminal7.xyz](https://terminal7.xyz); `seeker-app` is the native Android app.

| Track | Folder | Live |
|---|---|---|
| Analytics, Data & Media | [launch-survival](launch-survival/) | [terminal7.xyz/survival](https://terminal7.xyz/survival/) |
| Trading & Financial Markets | [execution-quality](execution-quality/) | [terminal7.xyz/execution](https://terminal7.xyz/execution/) |
| AI Agents | [launch-scout](launch-scout/) | [terminal7.xyz/scout](https://terminal7.xyz/scout/) |
| Consumer Apps | [will-it-survive](will-it-survive/) | [terminal7.xyz/survive](https://terminal7.xyz/survive/) |
| Seeker Mobile | [seeker-app](seeker-app/) (Degen terminal for Android, Mobile Wallet Adapter) | [APK](https://github.com/LinkMarine777/long-tail/raw/main/seeker-app/release/terminal7-seeker-1.4.2.apk) |

Plus [long-tail-bot](long-tail-bot/) ([terminal7.xyz/ltbot](https://terminal7.xyz/ltbot/)): the four web apps working together in one practice wallet.

## Run one

```bash
git clone https://github.com/LinkMarine777/long-tail
cd long-tail/execution-quality      # or any web app's folder (long-tail-bot too)
npm install
cp .env.example .dev.vars         # optional: your own CoinGecko API key
npm run dev                         # http://localhost:8787
npm test
```

Every app also runs without a key, on CoinGecko's public GeckoTerminal API. Keys are read only on the server and `.dev.vars` is git-ignored: never commit one.

## The Long Tail Bot

A practice wallet that uses all four tools in one loop (Scout finds launches, Will It Survive?'s odds decide, the Survival Study's day-1 check sells a dead one, every fill graded against CoinGecko like the Execution Quality Report), beside a random twin. No money moves: no wallet, no key, real Jupiter quotes only. Its own folder: [long-tail-bot](long-tail-bot/), live at [terminal7.xyz/ltbot](https://terminal7.xyz/ltbot/).

Not advice. Built during the hackathon from 1 December 2026; see each folder's README for what is new.
