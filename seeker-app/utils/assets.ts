// One asset, every version (the site's terminal/rowdata.js T7AssetGroups): a search folds a company's stock tokens (xStocks,
// Backpack, Ondo...) and the wrapped / bridged versions of BTC, ETH, LINK... into one row that opens /stocks/<key>, which
// reads war-room-bot /stock/<T> or /asset/<K> (every version, the real price, earnings or news).
import { Asset } from '@/utils/api'
import { CRYPTO } from '@/utils/api-asset'

export type Grp = { k: string; name: string; n: number; cry: boolean; icon?: string }
// names people type for the crypto assets
const CN: Record<string, string> = {
  bitcoin: 'btc', btc: 'btc', ethereum: 'eth', ether: 'eth', eth: 'eth', chainlink: 'link', solana: 'sol',
  zcash: 'zec', ripple: 'xrp', xrp: 'xrp', uniswap: 'uni', avalanche: 'avax', worldcoin: 'wld', aleph: 'aleph',
}
const CNAME: Record<string, string> = {
  btc: 'Bitcoin', eth: 'Ether', link: 'Chainlink', sol: 'Solana', zec: 'Zcash', xrp: 'XRP', uni: 'Uniswap', avax: 'Avalanche',
  wld: 'Worldcoin', aleph: 'Aleph',
}
// a wrapped / bridged version: its ticker less the wrapper's prefix is the asset (cbBTC, WBTC, WETH, wXRP...)
export function cryptoOf(sym?: string): string | null {
  const s = (sym || '').toLowerCase()
  if (CRYPTO.includes(s) && s !== 'sol') return s
  for (const p of ['cb', 'so', 'wh', 'w', 'x', 'u']) if (s.startsWith(p) && CRYPTO.includes(s.slice(p.length)) && s.slice(p.length) !== 'sol') return s.slice(p.length)
  return null
}
// the stock a token tracks (NVDAx, NVDAon, Backpack's NVDA -> NVDA)
export const stockOf = (a: Asset): string | null => ((a as any)?.stockData?.underlyingSymbol || null)

export function assetGroups(q: string, found: Asset[]): Grp[] {
  const out: Grp[] = []
  const st: Record<string, Asset[]> = {}
  for (const a of found) {
    const s = stockOf(a)
    if (s && a.isVerified) (st[s.toUpperCase()] ||= []).push(a)
  }
  for (const [k, v] of Object.entries(st)) {
    const nm = String((v[0] as any).stockData?.name || v[0].name || k).replace(/\s*(xStock|tokenized|\(.*\)).*$/i, '')
    out.push({ k, name: nm, n: v.length, cry: false, icon: v[0].icon })
  }
  const w = q.trim().toLowerCase().replace(/^\$/, '')
  const c = CN[w] || cryptoOf(w) || found.map((a) => cryptoOf(a.symbol)).find(Boolean) || null
  if (c) out.unshift({ k: c, name: CNAME[c] || c.toUpperCase(), n: found.filter((a) => cryptoOf(a.symbol) === c).length, cry: true, icon: found.find((a) => cryptoOf(a.symbol) === c)?.icon })
  return out.slice(0, 3)
}
