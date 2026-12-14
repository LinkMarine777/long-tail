// The tour's live numbers (owner 12-14: "the intro is for one correct data, solana price is not 180. And there is no token images"):
// every coin the tour shows is read when the tour opens, with its real logo, price and stats from Jupiter, SOL's leverage from the
// bot's /derivs. Anything that didn't answer shows a dash, never a made-up number.
import { useQuery } from '@tanstack/react-query'
import { createContext, useContext } from 'react'
import { View } from 'react-native'
import { Logo } from '@/components/ui'
import { Asset, assetsOf, candles, derivs, Derivs, findCoins, trending } from '@/utils/api'

export const SOLM = 'So11111111111111111111111111111111111111112'
export const JUPM = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
export type TData = { c: Record<string, Asset>; nv: Asset[]; list: Asset[]; sol?: Derivs; line: number[] }
export const TD = createContext<TData>({ c: {}, nv: [], list: [], line: [] })
export const useTD = () => useContext(TD)

const STONK = ['SI', 'STONK', 'ZCAT', 'ANT']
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
  return { c, nv, list: list.slice(0, 12), sol, line }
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
