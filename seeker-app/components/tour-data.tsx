// The tour's live numbers (owner 12-14: "the intro is for one correct data, solana price is not 180. And there is no token images"):
// every coin the tour shows is read when the tour opens, with its real logo, price and stats from Jupiter, SOL's leverage from the
// bot's /derivs. Anything that didn't answer shows a dash, never a made-up number.
import { useQuery } from '@tanstack/react-query'
import { createContext, useContext } from 'react'
import { View } from 'react-native'
import { Logo } from '@/components/ui'
import { Asset, assetsOf, candles, derivs, Derivs, findCoinsRaw as findCoins, req, trending } from '@/utils/api'

export const SOLM = 'So11111111111111111111111111111111111111112'
export const JUPM = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
// mx: the header step's coin ($MASK) from the bot's board: its pair [symbol, price, 24h change] and what it paid holders in 24 h
export type TData = { c: Record<string, Asset>; nv: Asset[]; list: Asset[]; sol?: Derivs; line: number[]; mline?: number[]; mx?: { q?: [string, number, number?]; paid24?: number } }
export const TD = createContext<TData>({ c: {}, nv: [], list: [], line: [] })
export const useTD = () => useContext(TD)

const STONK = ['SI', 'STONK', 'ZCAT', 'ANT', 'MASK']
async function load(): Promise<TData> {
  const [majors, list, nvda, sol, cs] = await Promise.all([
    assetsOf([SOLM, JUPM]).catch(() => [] as Asset[]),
    trending('stonkfun').catch(() => [] as Asset[]),
    findCoins('nvda').catch(() => [] as Asset[]),
    derivs(SOLM).catch(() => undefined),
    candles(SOLM, '15m').catch(() => []),
  ])
  const c: Record<string, Asset> = {}
  for (const a of majors) c[a.symbol.toUpperCase()] = a
  for (const a of list) if (STONK.includes(a.symbol.toUpperCase()) && !c[a.symbol.toUpperCase()]) c[a.symbol.toUpperCase()] = a
  // the StonkFun coins not trending today: their own search, StonkFun's launch first, else the biggest by that ticker
  await Promise.all(
    STONK.filter((s) => !c[s]).map(async (s) => {
      const r = (await findCoins(s).catch(() => [] as Asset[])).filter((a) => a.symbol.toUpperCase() === s)
      const a = r.find((x) => x.launchpad === 'stonkfun') || r.sort((x, y) => (y.mcap || 0) - (x.mcap || 0))[0]
      if (a) c[s] = a
    }),
  )
  // Nvidia's verified stock tokens (the search step's every-version row)
  const nv = nvda.filter((a) => (a as any).stockData?.underlyingSymbol === 'NVDA' && a.isVerified).slice(0, 3)
  for (const a of nv) c[a.symbol.toUpperCase()] = c[a.symbol.toUpperCase()] || a
  // SOL's last 24 hours, 15-minute closes (the read step's chart)
  const line = cs.slice(-96).map((k) => k[4]).filter((x) => x > 0)
  // the header step: $MASK's last 24 hours, its pair and its payouts from the bot's board
  const mask = c.MASK
  const [mc, bd] = await Promise.all([
    mask ? candles(mask.id, '15m').catch(() => []) : Promise.resolve([]),
    req<any>('/data/terminal/board-t7.json').catch(() => null),
  ])
  const mline = mc.slice(-96).map((k) => k[4]).filter((x) => x > 0)
  let mx: TData['mx']
  const b = mask && bd && bd.tokens && bd.tokens[mask.id]
  if (b) {
    mx = { paid24: typeof b.paid24 === 'number' ? b.paid24 : undefined }
    if (b.quoteMint) {
      const p = await req<any>('/jup/price/v3?ids=' + b.quoteMint).catch(() => null)
      const v = p && p[b.quoteMint]
      if (v && v.usdPrice) mx.q = [b.quote || '?', v.usdPrice, v.priceChange24h]
    }
  }
  return { c, nv, list: list.slice(0, 12), sol, line, mline, mx }
}
export function useTourData(on: boolean): TData {
  const q = useQuery({ queryKey: ['tour-data'], queryFn: load, enabled: on, staleTime: 120000 })
  return q.data || { c: {}, nv: [], list: [], line: [] }
}
// a coin's real logo; until it's read, a plain disc in its colour
export function Pic({ a, c = '#5ec8f2', d = 26 }: { a?: Asset; c?: string; d?: number }) {
  if (a?.icon) return <Logo uri={a.icon} size={d} fallback={a.symbol} />
  return <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: c, opacity: 0.9 }} />
}
