// Terminal 7 on Seeker. Every read goes to Terminal 7's server (war-room-bot), the same one terminal7.xyz uses:
// it holds the CoinGecko API key, so no key ships in this app, and a change there shows on the site and here at once.
export const AppConfig = {
  name: 'Terminal 7',
  uri: 'https://terminal7.xyz',
  bot: process.env.EXPO_PUBLIC_T7_API || 'https://api.terminal7.xyz',
  // the server ties a wallet sign-in to the site it was asked from; a native app sends no browser Origin, so it names the site itself
  origin: 'https://terminal7.xyz',
  // read-only RPC for MWA (this app never sends a transaction)
  rpc: 'https://api.mainnet-beta.solana.com',
  cg: 'https://www.coingecko.com/?utm_source=terminal7&utm_medium=referral',
}
