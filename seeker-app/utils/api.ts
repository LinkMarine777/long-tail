// Terminal 7's server. /survive/* = launches and their survival odds from CoinGecko's on-chain data (the Long Tail study);
// /sim/* = the paper trading account (100 SOL a wallet, never on chain), each fill graded against CoinGecko's price.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppConfig } from '@/constants/app-config'

const SESSION_KEY = 't7-session'
export type Session = { token: string; w: string; exp: number }

export async function getSession(): Promise<Session | null> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(SESSION_KEY)) || 'null')
    return s && s.exp * 1000 > Date.now() ? s : null
  } catch {
    return null
  }
}
export const saveSession = (s: Session | null) => AsyncStorage.setItem(SESSION_KEY, JSON.stringify(s))

// when the server last answered: the header's live dot is green while that's under 3 minutes ago (amber after), as on the site
let lastOk = 0
export const liveAge = () => (lastOk ? Date.now() - lastOk : Infinity)

export async function req<T = any>(
  path: string,
  opt: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { origin: AppConfig.origin, accept: 'application/json', 'x-t7-app': 'seeker' }
  if (opt.body) headers['content-type'] = 'application/json'
  const s = await getSession()
  if (opt.auth && !s) throw new Error('Connect your wallet first')
  if (s) headers.authorization = 'Bearer ' + s.token
  const r = await fetch(AppConfig.bot + path, {
    method: opt.method || 'GET',
    headers,
    body: opt.body ? JSON.stringify(opt.body) : undefined,
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')')
  lastOk = Date.now()
  return j as T
}

// one-step Sign In With Solana: the server hands out the fields, the wallet writes the message and signs it
export type SiwsFields = { domain: string; statement: string; uri: string; nonce: string; issuedAt: string }
export const signInFields = () => req<{ nonce: string; siws: SiwsFields }>('/auth/nonce')
export async function finishSignIn(w: string, nonce: string, msg: string, sig: string): Promise<Session> {
  const s = await req<any>('/auth/verify', { method: 'POST', body: { w, nonce, msg, sig, wn: 'Seeker app' } })
  const out = { token: s.token, w: s.w, exp: s.exp }
  await saveSession(out)
  return out
}

export type Odds = { k: number; d: number; p: number; n: number; basis: string; own: number }
export type Launch = {
  m: string
  s: string
  lp: string
  lpName: string
  at: number
  liq: number
  alive7?: { p: number; n: number; basis: string }
}
export type Coin = {
  m: string
  s: string
  n: string
  i?: string
  px?: number
  mc?: number
  lp?: string
  lpName?: string
  at?: number
  age?: number
  now?: { liq: number; vol: number; alive: boolean }
  odds?: Odds[]
  signs?: { k: string; t: string }[]
  rule?: { liq: number; vol: number }
}
export const launches = (lp: string) =>
  req<{ launches: Launch[] }>('/survive/launches?n=40' + (lp ? '&lp=' + lp : '')).then((r) => r.launches || [])
export const coin = (m: string) => req<Coin>('/survive/odds?m=' + m)
export const search = (q: string) =>
  req<{ r: { m: string; s: string; n: string; i?: string; liq?: number }[] }>(
    '/survive/search?q=' + encodeURIComponent(q),
  ).then((r) => r.r || [])

export type Pos = {
  id: number
  k: string
  m: string
  s: string
  i?: string
  at: number
  sol: number
  v: number | null
  pnl: number | null
  px: number
  now: number | null
  qty?: number
}
export type Fill = {
  id: number
  k: string
  m: string
  s: string
  side: number
  sol: number
  px: number
  mpx?: number
  cg?: number
  at: number
  why?: string
}
export type Paper = {
  sol: number
  start: number
  eq: number
  pnl: number
  pct: number
  solUsd: number
  pos: Pos[]
  tr: Fill[]
  xr: { n: number; cg: number | null; jup: number | null }
}
export const paperMe = () => req<Paper>('/sim/me', { auth: true })
// the signed-in wallet's .skr name and Seeker badge, decided on Terminal 7's server (never in the app)
export type SeekerInfo = {
  w: string
  skr: string | null
  primary: boolean
  sgt: boolean | null
  devices: number | null
}
export const seekerMe = () => req<SeekerInfo>('/me/seeker', { auth: true })
export const paperBuy = (m: string, sol: number) =>
  req<{ me: Paper }>('/sim/trade', { method: 'POST', auth: true, body: { m, sol, side: 'buy' } })
export const paperSell = (id: number, frac = 1) =>
  req<{ me: Paper }>('/sim/close', { method: 'POST', auth: true, body: { id, frac } })
export const paperReset = () => req<{ me: Paper }>('/sim/reset', { method: 'POST', auth: true })
export const board = () => req<any>('/sim/lb')

// ---------- the degen terminal (same calls as terminal7.xyz/degen) ----------
export const JD = 'https://datapi.jup.ag'
export type Asset = {
  id: string
  symbol: string
  name: string
  icon?: string
  usdPrice?: number
  mcap?: number
  fdv?: number
  liquidity?: number
  holderCount?: number
  organicScore?: number
  launchpad?: string
  createdAt?: string
  tags?: string[]
  stats5m?: St
  stats1h?: St
  stats6h?: St
  stats24h?: St
  twitter?: string
  website?: string
  telegram?: string
  dev?: string
  circSupply?: number
  totalSupply?: number
  isVerified?: boolean
  audit?: {
    mintAuthorityDisabled?: boolean
    freezeAuthorityDisabled?: boolean
    topHoldersPercentage?: number
    devBalancePercentage?: number
    devMints?: number
    botHoldersPercentage?: number
    bundlerStats?: { currentBundlerHoldersPercentage?: number }
    snipersPercentage?: number
    insidersPercentage?: number
    isSus?: boolean
  }
}
export type St = {
  priceChange?: number
  buyVolume?: number
  sellVolume?: number
  holderChange?: number
  numBuys?: number
  numSells?: number
  numTraders?: number
  numOrganicBuyers?: number
  numNetBuyers?: number
  buyOrganicVolume?: number
}
const jj = async <T = any>(u: string): Promise<T> => {
  const r = await fetch(u, { headers: { accept: 'application/json' } })
  if (!r.ok) throw new Error('Jupiter ' + r.status)
  return r.json()
}
export const vol24 = (a?: Asset) => (a?.stats24h?.buyVolume || 0) + (a?.stats24h?.sellVolume || 0)
export async function trending(lp: string): Promise<Asset[]> {
  const d = await jj<any>(JD + '/v3/assets?sortBy=popularity&limit=40' + (lp ? '&launchpads=' + lp : ''))
  return (d.assets || d || []) as Asset[]
}
export const MAJORS = [
  'So11111111111111111111111111111111111111112',
  'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij',
  '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs',
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
]
export async function majors(): Promise<Asset[]> {
  const [base, st] = await Promise.all([
    Promise.all(
      MAJORS.map((m) =>
        jj<Asset[]>(JD + '/v1/assets/search?query=' + m)
          .then((r) => r[0])
          .catch(() => null),
      ),
    ),
    jj<any>(JD + '/v3/assets?sortBy=volume24h&limit=14&tags=stocks')
      .then((d) => d.assets || [])
      .catch(() => []),
  ])
  return [...base.filter(Boolean), ...st] as Asset[]
}
// (0.4.8) the site's search rule (terminal/search.js): scams out (Jupiter's isSus; a freeze authority still on, unless verified or a stock
// token), unverified coins off StonkFun under $25K market cap or $10K in pools out; verified first, then market cap. An exact address stays.
// the raw search (the intro's scenes read it as they always have)
export const findCoinsRaw = (q: string) =>
  jj<Asset[]>(JD + '/v1/assets/search?query=' + encodeURIComponent(q)).then((r) => (r || []).slice(0, 20))
export const findCoins = (q: string) =>
  jj<Asset[]>(JD + '/v1/assets/search?query=' + encodeURIComponent(q)).then((r) =>
    (r || [])
      .filter((a) => {
        if (a.id === q.trim()) return true
        if (a.audit?.isSus) return false
        const stk = (a.tags || []).some((t) => /stock/.test(t))
        if (a.audit && a.audit.freezeAuthorityDisabled === false && !a.isVerified && !stk) return false
        if (!a.isVerified && a.launchpad !== 'stonkfun' && ((a.mcap || 0) < 25000 || (a.liquidity || 0) < 10000))
          return false
        return true
      })
      .sort((x, y) => +!!y.isVerified - +!!x.isVerified || (y.mcap || 0) - (x.mcap || 0))
      .slice(0, 20),
  )
export const asset = (m: string) =>
  jj<Asset[]>(JD + '/v1/assets/search?query=' + m).then((r) => (r || []).find((x) => x.id === m) || r[0] || null)
export type Candle = [number, number, number, number, number, number]
export const TF = {
  '1m': ['1_MINUTE', 120],
  '5m': ['5_MINUTE', 144],
  '15m': ['15_MINUTE', 144],
  '1h': ['1_HOUR', 168],
  '4h': ['4_HOUR', 120],
  '1D': ['1_DAY', 180],
} as const
// ALL = the coin's whole life on one chart: the smallest candle size that fits it in 300 candles
const IVS: [string, number][] = [
  ['1_MINUTE', 60],
  ['5_MINUTE', 300],
  ['15_MINUTE', 900],
  ['1_HOUR', 3600],
  ['4_HOUR', 14400],
  ['1_DAY', 86400],
  ['1_WEEK', 604800],
]
export const allIv = (createdAt?: string) => {
  const age = createdAt ? (Date.now() - Date.parse(createdAt)) / 1000 : 3e7
  return IVS.find(([, s]) => age / s <= 300) || IVS[IVS.length - 1]
}
export async function candles(
  m: string,
  tf: keyof typeof TF | 'ALL',
  type: 'price' | 'mcap' = 'price',
  createdAt?: string,
): Promise<Candle[]> {
  const [iv, n] = tf === 'ALL' ? [allIv(createdAt)[0], 300] : TF[tf]
  const d = await jj<any>(
    JD + '/v2/charts/' + m + '?interval=' + iv + '&to=' + Date.now() + '&candles=' + n + '&type=' + type + '&quote=usd',
  )
  return (d.candles || []).map((c: any) => [c.time, +c.open, +c.high, +c.low, +c.close, +(c.volume || 0)])
}
export type Tx = {
  type: string
  usdVolume?: number
  usdPrice?: number
  traderAddress?: string
  timestamp?: string
  txHash?: string
  isMev?: boolean
}
export const trades = (m: string) =>
  jj<any>(JD + '/v1/txs/' + m + '?dir=desc&limit=60').then((d) =>
    ((d.txs || []) as Tx[]).filter((t) => !t.isMev && (t.usdVolume || 0) > 0),
  )
export type Derivs = {
  f?: number
  f7?: number
  oi?: number
  oi24?: number
  nex?: number
  mark?: number
  px?: number
  ml?: number
  lq?: [number, number, number][]
  ex?: { n: string; f: number | null; oi: number | null }[]
  liq?: { below: number; above: number; top: [number, number, string, number][] }
  none?: number
  m?: string
  base?: string
  perp?: string
  k?: number
  stock?: boolean
  vol?: number
  jp?: { L: number; S: number; n: number }
}
export const derivs = (m: string) => req<Derivs>('/coin/' + m + '/derivs')

// paper account actions (war-room-bot src/sim.js)
export type Pos2 = Pos & {
  side?: number
  lev?: number
  liq?: number
  tp?: number | null
  sl?: number | null
  oside?: string
  lim?: number
  name?: string
  cash?: number
  buys?: number
  kids?: { s: string; sol: number; v: number | null }[]
}
export const simTrade = (b: {
  m: string
  sol: number
  side: 'buy' | 'long' | 'short'
  lev?: number
  tp?: number | null
  sl?: number | null
}) => req<{ me: Paper }>('/sim/trade', { method: 'POST', auth: true, body: b })
export const simOrder = (b: { m: string; sol: number; side: 'buy' | 'long' | 'short'; at: number; lev?: number }) =>
  req<{ me: Paper }>('/sim/order', { method: 'POST', auth: true, body: b })
// (12-15) a coin's paper leverage cap: perp coins keep 50x / 20x / 10x, a coin with no perp market up to 3x when it qualifies (the bot's levRule)
export const simLev = (m: string) =>
  req<{ max: number; perp: boolean; ok: boolean; why: string | null; rule?: { max: number } }>('/sim/lev?m=' + m)
export const simClose = (id: number, frac = 1) =>
  req<{ me: Paper }>('/sim/close', { method: 'POST', auth: true, body: { id, frac } })
export const simAdd = (id: number, sol: number, mode: 'size' | 'margin') =>
  req<{ me: Paper }>('/sim/add', { method: 'POST', auth: true, body: { id, sol, mode } })
export const simEdit = (id: number, tp: number | null, sl: number | null) =>
  req<{ me: Paper }>('/sim/edit', { method: 'POST', auth: true, body: { id, tp, sl } })
export const simBot = (sid: string, sol: number, per: number, max: number) =>
  req<{ me: Paper }>('/sim/bot', { method: 'POST', auth: true, body: { sid, sol, per, max } })
export type Strat = { id: string; rank: number; name: string; fam: string; pp: number; n: number; open: number }
export const strats = () => req<{ list: Strat[]; lt: { n: number; put: number; got: number } | null }>('/sim/strats')
export const ltBot = () => req<any>('/longtail/bot')
// a leveraged position's liquidation price, as the server works it out (Jupiter Perps: 0.2% maintenance + the 0.06% close fee)
export const liqPrice = (side: 1 | -1, entry: number, lev: number) => entry * (1 - side * (1 / lev - 0.0026))

// ---------- the brain (terminal7.xyz/brain): app sign-ins count as Trader for the hackathon (live feed, 100 asks a day) ----------
export type Finding = { k: 'bad' | 'warn' | 'ok' | 'info'; w: string; t: string }
export type Answer = {
  m?: string
  s?: string
  n?: string
  i?: string
  verdict?: string
  say?: string
  mc?: number
  findings?: Finding[]
  error?: string
  asks?: { used: number; max: number }
  h?: number
  age?: number
  liq?: number
  shape?: any
  v?: any
}
export const ask = (q: string) => req<Answer>('/brain/ask?q=' + encodeURIComponent(q))
export type BrainEv = { f: string; m: string; s: string; a: 's' | 'b' | 'x' | 'z'; i: string }
export async function brainFeed(): Promise<{ ev: BrainEv[]; live: boolean }> {
  const s = await getSession()
  if (s) {
    try {
      const d = await req<any>('/brain/live')
      return { ev: d.ev || [], live: true }
    } catch {}
  }
  const d = await req<any>('/brain')
  return { ev: d.ev || [], live: false }
}
export async function brainTop(win: '1h' | '4h' | '24h') {
  const s = await getSession()
  if (s) {
    try {
      return (await req<any>('/brain/live?top=' + win)).top || []
    } catch {}
  }
  return (await req<any>('/brain?top=24h')).top || []
}
// the brain's signal families (their colours are the skin's: constants/theme.ts famC)
export const FAM: Record<string, string> = {
  radar: 'Launch radar',
  holders: 'Holders',
  chart: 'Chart',
  scores: 'Scores',
  kols: 'Known traders',
  flow: 'Money flow',
  rising: 'Rising',
  combo: 'Combos',
}
export const survival = () => req<any>('/survival')
export const execution = (w: string) => req<any>('/execution/' + w)

// CLOBr (the bot's hour-delayed copy, as the token page's CLOBr ANALYTICS) and what each top holder is
export const clobr = (m: string) => req<any>('/clobr?mint=' + m + '&d=1')
export const holderLabels = (m: string) => req<any>('/coin/' + m + '/holders')
export const BOT_WS = 'wss://war-room-bot.linkmarine777.workers.dev'
export const depth = (m: string) =>
  req<{ price: number; score: string; levels: [number, number, number][] }>('/depth?mint=' + m + '&d=1')
export const realScore = (m: string) => req<any>('/coin/' + m + '/real')
export const tokenInfo = (m: string) => req<any>('/token/' + m)
export const coinNews = (m: string) => req<{ n: [number, string, string, string][] }>('/coin/' + m + '/news')
export const coinLend = (m: string) => req<any>('/coin/' + m + '/lend')
export const simLp = (b: { m: string; sol: number; range: number }) =>
  req<{ me: Paper }>('/sim/lp', { method: 'POST', auth: true, body: b })
export const simGrid = (b: { m: string; lo: number; hi: number; n: number; sol: number }) =>
  req<{ me: Paper }>('/sim/grid', { method: 'POST', auth: true, body: b })
export const assetsOf = (ms: string[]) =>
  ms.length
    ? jj<Asset[]>(JD + '/v1/assets/search?query=' + ms.slice(0, 50).join(',')).then((r) => r || [])
    : Promise.resolve([] as Asset[])
export const liqmap = (m: string) => req<any>('/coin/' + m + '/liqmap')
export const jupPerps = () => req<any>('/data/terminal/jupperps.json')
export const chartMarks = (m: string) =>
  req<any>('/chart/marks?m=' + m + '&since=' + Math.floor(Date.now() / 1000 - 7 * 86400))
