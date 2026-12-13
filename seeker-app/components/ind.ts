// The chart's indicators (the Degen chart's fx list): overlays on the price and panes under it. Each returns one value per candle
// (null where there isn't enough history yet). c = [time, open, high, low, close, volume].
import { Candle } from '@/utils/api'

type N = (number | null)[]
export const IND: { k: string; t: string; pane?: boolean }[] = [
  { k: 'ma', t: 'MA 20' },
  { k: 'ema9', t: 'EMA 9' },
  { k: 'ema21', t: 'EMA 21' },
  { k: 'bb', t: 'Bollinger 20' },
  { k: 'vwap', t: 'VWAP' },
  { k: 'ichi', t: 'Ichimoku' },
  { k: 'sar', t: 'Parabolic SAR' },
  { k: 'st', t: 'Supertrend' },
  { k: 'dc', t: 'Donchian 20' },
  { k: 'kc', t: 'Keltner 20' },
  { k: 'piv', t: 'Pivot points' },
  { k: 'rsi', t: 'RSI 14', pane: true },
  { k: 'macd', t: 'MACD', pane: true },
  { k: 'srsi', t: 'Stoch RSI', pane: true },
  { k: 'kdj', t: 'Stochastic', pane: true },
  { k: 'atr', t: 'ATR 14', pane: true },
]
export const sma = (v: number[], k: number): N => v.map((_, i) => (i < k - 1 ? null : v.slice(i - k + 1, i + 1).reduce((t, x) => t + x, 0) / k))
export function ema(v: number[], k: number): N {
  const a = 2 / (k + 1),
    o: N = []
  let p: number | null = null
  v.forEach((x) => {
    p = p == null ? x : x * a + p * (1 - a)
    o.push(p)
  })
  return o
}
const rma = (v: number[], k: number): N => {
  const o: N = []
  let p: number | null = null
  v.forEach((x, i) => {
    if (i < k - 1) return o.push(null)
    p = p == null ? v.slice(0, k).reduce((t, y) => t + y, 0) / k : (p * (k - 1) + x) / k
    o.push(p)
  })
  return o
}
export const trs = (c: Candle[]) => c.map((k, i) => (i ? Math.max(k[2] - k[3], Math.abs(k[2] - c[i - 1][4]), Math.abs(k[3] - c[i - 1][4])) : k[2] - k[3]))
export const atr = (c: Candle[], k = 14) => rma(trs(c), k)
export function bb(c: Candle[], k = 20, m = 2) {
  const cl = c.map((x) => x[4]),
    md = sma(cl, k)
  const sd = cl.map((_, i) => (i < k - 1 ? null : Math.sqrt(cl.slice(i - k + 1, i + 1).reduce((t, x) => t + (x - md[i]!) ** 2, 0) / k)))
  return { up: md.map((x, i) => (x == null ? null : x + m * sd[i]!)), md, dn: md.map((x, i) => (x == null ? null : x - m * sd[i]!)) }
}
export function vwap(c: Candle[]): N {
  let d = -1,
    pv = 0,
    vv = 0
  return c.map((k) => {
    const t = k[0] > 1e12 ? k[0] / 1000 : k[0],
      day = Math.floor(t / 86400)
    if (day !== d) {
      d = day
      pv = 0
      vv = 0
    }
    pv += ((k[2] + k[3] + k[4]) / 3) * k[5]
    vv += k[5]
    return vv ? pv / vv : k[4]
  })
}
const hh = (c: Candle[], i: number, k: number) => Math.max(...c.slice(Math.max(0, i - k + 1), i + 1).map((x) => x[2]))
const ll = (c: Candle[], i: number, k: number) => Math.min(...c.slice(Math.max(0, i - k + 1), i + 1).map((x) => x[3]))
export function ichimoku(c: Candle[]) {
  const mid = (i: number, k: number) => (i < k - 1 ? null : (hh(c, i, k) + ll(c, i, k)) / 2)
  const tk = c.map((_, i) => mid(i, 9)),
    kj = c.map((_, i) => mid(i, 26))
  // spans are plotted 26 candles ahead: here shifted back into the visible candles
  const a: N = c.map((_, i) => {
      const j = i - 26
      return j < 0 || tk[j] == null || kj[j] == null ? null : (tk[j]! + kj[j]!) / 2
    }),
    b: N = c.map((_, i) => (i - 26 < 0 ? null : mid(i - 26, 52)))
  return { tk, kj, a, b }
}
export function sar(c: Candle[], st = 0.02, mx = 0.2): N {
  if (c.length < 3) return c.map(() => null)
  let up = c[1][4] >= c[0][4],
    af = st,
    ep = up ? c[0][2] : c[0][3],
    s = up ? c[0][3] : c[0][2]
  const o: N = [null]
  for (let i = 1; i < c.length; i++) {
    s = s + af * (ep - s)
    if (up) {
      s = Math.min(s, c[i - 1][3], i > 1 ? c[i - 2][3] : c[i - 1][3])
      if (c[i][3] < s) {
        up = false
        s = ep
        ep = c[i][3]
        af = st
      } else if (c[i][2] > ep) {
        ep = c[i][2]
        af = Math.min(mx, af + st)
      }
    } else {
      s = Math.max(s, c[i - 1][2], i > 1 ? c[i - 2][2] : c[i - 1][2])
      if (c[i][2] > s) {
        up = true
        s = ep
        ep = c[i][2]
        af = st
      } else if (c[i][3] < ep) {
        ep = c[i][3]
        af = Math.min(mx, af + st)
      }
    }
    o.push(s)
  }
  return o
}
export function supertrend(c: Candle[], k = 10, m = 3) {
  const a = atr(c, k),
    v: N = [],
    dir: number[] = []
  let fu = 0,
    fl = 0,
    d = 1
  c.forEach((x, i) => {
    if (a[i] == null) {
      v.push(null)
      dir.push(1)
      return
    }
    const hl = (x[2] + x[3]) / 2,
      bu = hl + m * a[i]!,
      bl = hl - m * a[i]!
    const pc = i ? c[i - 1][4] : x[4]
    fu = !fu || bu < fu || pc > fu ? bu : fu
    fl = !fl || bl > fl || pc < fl ? bl : fl
    if (d === 1 && x[4] < fl) d = -1
    else if (d === -1 && x[4] > fu) d = 1
    v.push(d === 1 ? fl : fu)
    dir.push(d)
  })
  return { v, dir }
}
export const donchian = (c: Candle[], k = 20) => ({
  up: c.map((_, i) => (i < k - 1 ? null : hh(c, i, k))),
  dn: c.map((_, i) => (i < k - 1 ? null : ll(c, i, k))),
})
export function keltner(c: Candle[], k = 20, m = 2) {
  const md = ema(
      c.map((x) => x[4]),
      k,
    ),
    a = atr(c, 10)
  return {
    up: md.map((x, i) => (x == null || a[i] == null ? null : x + m * a[i]!)),
    md,
    dn: md.map((x, i) => (x == null || a[i] == null ? null : x - m * a[i]!)),
  }
}
// classic daily pivots from the previous UTC day
export function pivots(c: Candle[]) {
  const t = (k: Candle) => Math.floor((k[0] > 1e12 ? k[0] / 1000 : k[0]) / 86400)
  const last = t(c[c.length - 1]),
    prev = c.filter((k) => t(k) === last - 1)
  if (!prev.length) return null
  const H = Math.max(...prev.map((k) => k[2])),
    L = Math.min(...prev.map((k) => k[3])),
    C = prev[prev.length - 1][4],
    P = (H + L + C) / 3
  return { P, R1: 2 * P - L, S1: 2 * P - H, R2: P + (H - L), S2: P - (H - L) }
}
export function rsi(c: Candle[], k = 14): N {
  const g: number[] = [],
    l: number[] = []
  c.forEach((x, i) => {
    const d = i ? x[4] - c[i - 1][4] : 0
    g.push(Math.max(0, d))
    l.push(Math.max(0, -d))
  })
  const ag = rma(g, k),
    al = rma(l, k)
  return ag.map((x, i) => (x == null || al[i] == null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + x / al[i]!)))
}
export function macd(c: Candle[]) {
  const cl = c.map((x) => x[4]),
    a = ema(cl, 12),
    b = ema(cl, 26)
  const m = a.map((x, i) => (x == null || b[i] == null || i < 25 ? null : x - b[i]!))
  const sig: N = []
  let p: number | null = null
  m.forEach((x) => {
    if (x == null) return sig.push(null)
    p = p == null ? x : x * (2 / 10) + p * (1 - 2 / 10)
    sig.push(p)
  })
  return { m, sig, h: m.map((x, i) => (x == null || sig[i] == null ? null : x - sig[i]!)) }
}
export function stochRsi(c: Candle[]) {
  const r = rsi(c, 14)
  const k = r.map((x, i) => {
    if (x == null || i < 27) return null
    const w = r.slice(i - 13, i + 1).filter((y) => y != null) as number[]
    const lo = Math.min(...w),
      hi = Math.max(...w)
    return hi === lo ? 50 : ((x - lo) / (hi - lo)) * 100
  })
  const ks = k.map((_, i) => (i < 2 || k[i] == null || k[i - 1] == null || k[i - 2] == null ? null : (k[i]! + k[i - 1]! + k[i - 2]!) / 3))
  const d = ks.map((_, i) => (i < 2 || ks[i] == null || ks[i - 1] == null || ks[i - 2] == null ? null : (ks[i]! + ks[i - 1]! + ks[i - 2]!) / 3))
  return { k: ks, d }
}
export function kdj(c: Candle[], n = 9) {
  let K = 50,
    D = 50
  const k: N = [],
    d: N = [],
    j: N = []
  c.forEach((x, i) => {
    if (i < n - 1) {
      k.push(null)
      d.push(null)
      j.push(null)
      return
    }
    const lo = ll(c, i, n),
      hi = hh(c, i, n),
      rsv = hi === lo ? 50 : ((x[4] - lo) / (hi - lo)) * 100
    K = (2 / 3) * K + rsv / 3
    D = (2 / 3) * D + K / 3
    k.push(K)
    d.push(D)
    j.push(3 * K - 2 * D)
  })
  return { k, d, j }
}
