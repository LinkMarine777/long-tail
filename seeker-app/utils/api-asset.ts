// The stock / asset page (T7 terminal/stock.js; copied from the full T7 app, t7-app utils/api-more.ts): every version of one
// asset on Solana, read from war-room-bot /stock/<T> or /asset/<K>.
import { JD, req, Tx } from '@/utils/api'

// ---------- the stock / asset page (stock.js) ----------
export type Ver = {
  m: string
  s: string
  n: string
  i?: string
  iss: string
  kind?: string
  back?: string
  px: number
  liq: number
  vol: number
  buy: number
  sell: number
  h: number
  held: number
  ch?: number
  q?: number | null
}
export type StockD = {
  logo?: string
  kind?: string
  sym: string
  name: string
  full?: string
  ref: number
  refCh?: number
  refL?: string
  mcapStock?: number
  deep: string
  versions: Ver[]
  pre?: any[]
  cx?: any
  logoLook?: string
  fin?: any
}
export const CRYPTO = ['btc', 'eth', 'link', 'sol', 'zec', 'xrp', 'uni', 'avax', 'wld', 'aleph']
export async function stockPage(t: string): Promise<StockD & { cry: boolean }> {
  const k = t.toUpperCase()
  const cry = CRYPTO.includes(t.toLowerCase())
  try {
    const d = await req<StockD>((cry ? '/asset/' : '/stock/') + encodeURIComponent(k))
    return { ...d, cry }
  } catch (e) {
    if (cry) throw e
    const d = await req<StockD>('/asset/' + encodeURIComponent(k))
    return { ...d, cry: true }
  }
}
export type VTx = Tx & { s: string; iss: string; m: string }
// every live version's latest trades merged by time (the stock page's TRADES tab)
export async function versionTrades(vs: Ver[]): Promise<VTx[]> {
  const L = await Promise.all(
    vs.map((v) =>
      fetch(JD + '/v1/txs/' + v.m + '?dir=desc&limit=30', { headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : { txs: [] }))
        .then((d: any) =>
          ((d.txs || []) as Tx[])
            .filter((t) => !t.isMev && (t.usdVolume || 0) >= 1)
            .map((t) => ({ ...t, s: v.s, iss: v.iss, m: v.m })),
        )
        .catch(() => [] as VTx[]),
    ),
  )
  return L.flat()
    .sort((a, b) => Date.parse(b.timestamp || '') - Date.parse(a.timestamp || ''))
    .slice(0, 60)
}
