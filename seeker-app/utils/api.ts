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

export async function req<T = any>(
  path: string,
  opt: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { origin: AppConfig.origin, accept: 'application/json' }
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
export const paperBuy = (m: string, sol: number) =>
  req<{ me: Paper }>('/sim/trade', { method: 'POST', auth: true, body: { m, sol, side: 'buy' } })
export const paperSell = (id: number, frac = 1) =>
  req<{ me: Paper }>('/sim/close', { method: 'POST', auth: true, body: { id, frac } })
export const paperReset = () => req<{ me: Paper }>('/sim/reset', { method: 'POST', auth: true })
export const board = () => req<any>('/sim/lb')
