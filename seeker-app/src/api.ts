// Every network read goes through Terminal 7's bot (war-room-bot): it holds the CoinGecko key server-side, so no key ships in the APK.
// Prices and coin lists also come from Jupiter's public data API (no key).
import AsyncStorage from "@react-native-async-storage/async-storage";

export const BOT = process.env.EXPO_PUBLIC_T7_API || "https://api.terminal7.xyz";
export const DATAPI = "https://datapi.jup.ag";
// the bot ties a wallet sign-in to the site it was asked from; a native app sends no browser Origin, so it names terminal7.xyz itself
const ORIGIN = "https://terminal7.xyz";

const SESSION_KEY = "t7-session";
export type Session = { token: string; w: string; exp: number };

export async function getSession(): Promise<Session | null> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(SESSION_KEY)) || "null");
    return s && s.exp * 1000 > Date.now() ? s : null;
  } catch {
    return null;
  }
}
export const saveSession = (s: Session | null) => AsyncStorage.setItem(SESSION_KEY, JSON.stringify(s));

async function req(path: string, opt: { method?: string; body?: unknown; auth?: boolean } = {}) {
  const headers: Record<string, string> = { origin: ORIGIN, accept: "application/json" };
  if (opt.body) headers["content-type"] = "application/json";
  if (opt.auth) {
    const s = await getSession();
    if (!s) throw new Error("Sign in first");
    headers.authorization = "Bearer " + s.token;
  }
  const r = await fetch(BOT + path, { method: opt.method || "GET", headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Request failed (" + r.status + ")");
  return j;
}

// one-step Sign In With Solana: the bot hands out the fields, the wallet writes and signs the message
export type SiwsFields = { domain: string; statement: string; uri: string; nonce: string; issuedAt: string };
export const signInFields = (): Promise<{ nonce: string; siws: SiwsFields }> => req("/auth/nonce");
export async function finishSignIn(w: string, nonce: string, msg: string, sig: string): Promise<Session> {
  const s = await req("/auth/verify", { method: "POST", body: { w, nonce, msg, sig, wn: "Seeker app" } });
  const out = { token: s.token, w: s.w, exp: s.exp };
  await saveSession(out);
  return out;
}

// the paper trading account (war-room-bot src/sim.js): 100 SOL per signed-in wallet, nothing is ever sent on chain
export const paperMe = () => req("/sim/me", { auth: true });
export const paperTrade = (m: string, sol: number) => req("/sim/trade", { method: "POST", auth: true, body: { m, sol, side: "buy" } });

// coin lists: Jupiter's top lists by launchpad
export type Coin = {
  id: string; symbol: string; name: string; icon?: string; usdPrice?: number; mcap?: number; holderCount?: number;
  stats24h?: { priceChange?: number; buyVolume?: number; sellVolume?: number }; launchpad?: string;
};
export async function coins(lp: "stonkfun" | "all"): Promise<Coin[]> {
  const q = "sortBy=popularity&limit=50" + (lp === "stonkfun" ? "&launchpads=stonkfun" : "");
  const r = await fetch(DATAPI + "/v3/assets?" + q);
  const j = await r.json();
  return (Array.isArray(j) ? j : j.assets || j.data || []) as Coin[];
}
