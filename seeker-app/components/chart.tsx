// The chart, drawn natively (react-native-svg) as the Degen terminal's: a price line with an area fading to nothing (or candles), volume
// along the bottom, the heatmap behind (LIQUIDATIONS = the bot's liquidation map, each hour a column of price bands; TRADED VOLUME = the
// volume traded at each price, fading as hours pass; LEVELS BY LEVERAGE = each standing liquidation level a crisp line coloured by its
// leverage), DEPTH from the right edge (the CLOBr order book and the leverage that would be liquidated there, Jupiter Perps' own
// positions included), the indicators (overlays and panes under the price) and T7's own: big trades, payouts, REAL calls, signals, the
// consolidation box, the auto pitchfan and the drop from the 48 h high.
import { memo, useState } from 'react'
import { LayoutChangeEvent, View } from 'react-native'
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg'
import { C, F } from '@/constants/theme'
import { T } from '@/components/ui'
import * as I from '@/components/ind'
import { Candle } from '@/utils/api'
import { px, usd } from '@/utils/fmt'

const tm = (t: number) => {
  const d = new Date(t * 1000)
  return (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + (d.getHours() < 12 ? ' AM' : ' PM')
}
const ts = (c: Candle) => (c[0] > 1e12 ? c[0] / 1000 : c[0])
const HD = '0123456789abcdefghijklmnopqrstuvwxyz'
const HLIQ = [
  [24, 40, 110],
  [58, 100, 238],
  [47, 200, 215],
  [57, 224, 122],
  [255, 210, 63],
]
const HVOL = [
  [30, 36, 110],
  [58, 100, 238],
  [124, 92, 255],
  [200, 140, 255],
  [246, 226, 255],
]
const fmtK = (v: number) => (v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : v.toFixed(0))
export const LEVC = ['124,92,255', '58,100,238', '47,200,215', '57,224,122', '255,176,32', '255,106,61']
const ramp = (R: number[][], t: number) => {
  t = Math.max(0, Math.min(1, t)) * (R.length - 1)
  const i = Math.min(R.length - 2, Math.floor(t)),
    f = t - i
  return R[i].map((v, j) => Math.round(v + (R[i + 1][j] - v) * f)).join(',')
}
export type LiqMap = {
  lo: number
  hi: number
  R: number
  t0: number
  step: number
  mx: number
  px?: number
  cols: string[]
  lv?: [number, number, number, number, number][]
  lev?: number[]
}
export type Marks = { big?: [number, number, number][]; pay?: [number, number][]; real?: [number][]; t7?: any[] }
export const PANE_H = 78

// T7's consolidation box: counted back from now while the closes stay within 35% of each other
function box(d: Candle[]) {
  let lo = Infinity,
    hi = -Infinity,
    i = d.length - 1
  for (; i >= 0; i--) {
    const nlo = Math.min(lo, d[i][4]),
      nhi = Math.max(hi, d[i][4])
    if (nhi / nlo > 1.35) break
    lo = nlo
    hi = nhi
  }
  const a = i + 1
  return d.length - a >= 12 ? { a, lo, hi, h: (ts(d[d.length - 1]) - ts(d[a])) / 3600 } : null
}
// T7's auto pitchfan: the last low-high-low (or high-low-high) swing points 12%+ apart
function pivots(d: Candle[]) {
  const P: [number, number, 1 | -1][] = []
  let dir = 0,
    ei = 0,
    ev = d[0][4]
  d.forEach((c, i) => {
    const v = c[4]
    if (dir >= 0 && v > ev) {
      ev = v
      ei = i
    }
    if (dir <= 0 && v < ev) {
      ev = v
      ei = i
    }
    if (dir >= 0 && v < ev / 1.12) {
      P.push([ei, ev, 1])
      dir = -1
      ev = v
      ei = i
    } else if (dir <= 0 && v > ev * 1.12) {
      P.push([ei, ev, -1])
      dir = 1
      ev = v
      ei = i
    }
  })
  return P.slice(-3)
}

export const PriceChart = memo(function PriceChart({
  data,
  height = 300,
  mode = 'line',
  heat = 'liq',
  ind = [],
  mc = false,
  k = 1,
  lm,
  depth,
  djp,
  depthOn = true,
  marks,
  t7 = [],
}: {
  data: Candle[]
  height?: number
  mode?: 'line' | 'candle'
  heat?: 'liq' | 'vol' | 'lev' | 'off'
  ind?: string[]
  mc?: boolean
  k?: number
  lm?: LiqMap | null
  depth?: [number, number, number][] | null
  djp?: [number, number, number, number][] | null
  depthOn?: boolean
  marks?: Marks | null
  t7?: string[]
}) {
  const [w, setW] = useState(0)
  const onL = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)
  const panes = I.IND.filter((x) => x.pane && ind.includes(x.k)).map((x) => x.k)
  const total = height + panes.length * PANE_H
  if (!data.length)
    return (
      <View onLayout={onL} style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <T c={C.dim}>No price history on this timeframe yet</T>
      </View>
    )
  const AX = 62,
    TB = 22,
    PW = Math.max(10, w - AX),
    H = height - TB,
    VH = Math.round(H * 0.2)
  let lo = Infinity,
    hi = -Infinity
  for (const c of data) {
    lo = Math.min(lo, mode === 'line' ? c[4] : c[3])
    hi = Math.max(hi, mode === 'line' ? c[4] : c[2])
  }
  const n = data.length,
    last = data[n - 1][4]
  const pad = (hi - lo) * 0.1 || hi * 0.01 || 1e-9
  lo -= pad
  hi += pad
  const y = (v: number) => 8 + (H - 16) * (1 - (v - lo) / (hi - lo))
  const cw = PW / n,
    X = (i: number) => i * cw + cw / 2
  const vmax = Math.max(...data.map((c) => c[5]), 1e-9)
  const step = (() => {
    const raw = (hi - lo) / 6,
      p = Math.pow(10, Math.floor(Math.log10(raw))),
      m = raw / p
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
  })()
  const ticks: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v)
  const line = data.map((c, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + y(c[4]).toFixed(1)).join(' ')
  const area = line + ` L${X(n - 1).toFixed(1)} ${H} L${X(0).toFixed(1)} ${H} Z`
  const ac = C.line
  const P = (vs: (number | null)[], yy: (v: number) => number = y) =>
    vs.map((v, i) => (v == null || !isFinite(v) ? '' : (i && vs[i - 1] != null ? 'L' : 'M') + X(i).toFixed(1) + ' ' + yy(v).toFixed(1))).join(' ')

  // ---- the heatmap
  const cells: { x: number; y: number; w: number; h: number; c: string; a: number }[] = []
  const bands: { x: number; y: number; r: number; c: string; a: number; tag?: string }[] = []
  let above = 0,
    below = 0
  if (heat === 'liq' && lm?.cols?.length) {
    const st = (lm.hi - lm.lo) / lm.R,
      rowPx = ((H - 16) * st * k) / (hi - lo),
      g = Math.max(1, Math.ceil(3 / Math.max(0.01, rowPx)))
    data.forEach((cd, i) => {
      const col = lm.cols[Math.min(lm.cols.length - 1, Math.floor((ts(cd) - lm.t0) / 3600))]
      if (!col || ts(cd) < lm.t0) return
      for (let r = 0; r < lm.R; r += g) {
        let q = 0
        for (let rr = r; rr < Math.min(lm.R, r + g); rr++) q = Math.max(q, HD.indexOf(col[rr]))
        if (q < 7) continue
        const v0 = (lm.lo + r * st) * k,
          v1 = (lm.lo + (r + g) * st) * k
        if (v1 < lo || v0 > hi) continue
        const t = q / 35
        cells.push({ x: X(i) - cw / 2, y: y(v1), w: cw + 0.6, h: Math.max(1, y(v0) - y(v1)), c: ramp(HLIQ, t), a: 0.05 + 0.75 * t * t })
      }
    })
  } else if (heat === 'vol') {
    const R = 60,
      st = (hi - lo) / R
    let prof = new Array(R).fill(0),
      hr = -1
    const cols: number[][] = []
    data.forEach((cd) => {
      const h1 = Math.floor(ts(cd) / 3600)
      if (h1 !== hr) {
        prof = prof.map((v) => v * 0.9)
        hr = h1
      }
      const r0 = Math.max(0, Math.floor((cd[3] - lo) / st)),
        r1 = Math.min(R - 1, Math.floor((cd[2] - lo) / st))
      if (r1 >= r0) for (let r = r0; r <= r1; r++) prof[r] += cd[5] / (r1 - r0 + 1)
      cols.push(prof.slice())
    })
    let mx = 1e-12
    cols.forEach((c) => c.forEach((v) => (mx = Math.max(mx, v))))
    cols.forEach((col, i) =>
      col.forEach((v, r) => {
        const t = Math.sqrt(v / mx)
        if (t < 0.2) return
        cells.push({ x: X(i) - cw / 2, y: y(lo + (r + 1) * st), w: cw + 0.6, h: Math.max(1, y(lo + r * st) - y(lo + (r + 1) * st)), c: ramp(HVOL, t), a: 0.05 + 0.75 * t * t })
      }),
    )
  } else if (heat === 'lev' && lm?.lv) {
    const mx = Math.max(1, ...lm.lv.map((l) => l[2]))
    const t0 = ts(data[0])
    // each standing level a crisp line from the hour it opened: thicker and brighter the more money sits there; the
    // chart's own price range is never stretched for them (levels out of view are summed in a tag above / below)
    const top = lm.lv.slice().sort((a, b) => b[2] - a[2]).slice(0, 8).map((l) => l[1])
    for (const [ti, p, u, , st] of lm.lv.slice().sort((a, b) => a[2] - b[2])) {
      const v = p * k,
        q = Math.sqrt(u / mx)
      if (v > hi) above += u
      if (v < lo) below += u
      if (q < 0.15 || v < lo || v > hi) continue
      const i0 = st <= t0 ? 0 : data.findIndex((c) => ts(c) >= st)
      if (i0 < 0) continue
      bands.push({
        x: i0 ? X(i0) : 0,
        y: y(v),
        r: 0.6 + 1.6 * q,
        c: LEVC[ti] || LEVC[0],
        a: 0.35 + 0.6 * q,
        tag: top.includes(p) ? (lm.lev?.[ti] ?? '') + 'x' : undefined,
      })
    }
  }

  // ---- depth: CLOBr's book + the leverage that would be liquidated (the map's newest hour) + Jupiter Perps' positions
  const dbars: { y: number; h: number; w: number; g: boolean }[] = []
  if (depthOn && (depth?.length || lm?.cols?.length || djp?.length)) {
    const rows = Math.max(12, Math.min(70, Math.floor(H / 7))),
      bh = H / rows,
      bins = Array.from({ length: rows }, () => [0, 0, 0, 0])
    const bi = (v: number) => {
      const yy = y(v)
      return yy < 0 || yy > H ? -1 : Math.min(rows - 1, Math.max(0, Math.floor((H - yy) / bh)))
    }
    ;(depth || []).forEach(([p, su, re]) => {
      const i = bi(p * k)
      if (i >= 0) {
        bins[i][0] += su
        bins[i][1] += re
      }
    })
    if (lm?.cols?.length) {
      const col = lm.cols[lm.cols.length - 1],
        st = (lm.hi - lm.lo) / lm.R
      for (let r = 0; r < lm.R; r++) {
        const q = HD.indexOf(col[r])
        if (q < 1) continue
        const i = bi((lm.lo + (r + 0.5) * st) * k)
        if (i >= 0) bins[i][2] += (q / 35) * (q / 35) * lm.mx
      }
    }
    ;(djp || []).forEach(([, , lp, u]) => {
      const i = bi(lp * k)
      if (i >= 0) bins[i][3] += u
    })
    let mx = 1e-9
    bins.forEach((b) => (mx = Math.max(mx, b[0] + b[1] + Math.max(b[2], b[3]))))
    const Y0 = y(last)
    bins.forEach(([su, re, es, jp], i) => {
      const v = su + re + Math.max(es, jp)
      if (!v || v < mx * 0.04) return
      const yy = H - (i + 1) * bh + 1
      dbars.push({ y: yy, h: Math.max(1, bh - 2), w: Math.max(2, (v / mx) * PW * 0.26), g: su + re ? su >= re : yy + bh / 2 > Y0 })
    })
  }

  // ---- overlays
  const lines: [string, string, number?, string?][] = []
  const cl = data.map((c) => c[4])
  if (ind.includes('ma')) lines.push([P(I.sma(cl, 20)), '#f472b6'])
  if (ind.includes('ema9')) lines.push([P(I.ema(cl, 9)), '#ffc23d'])
  if (ind.includes('ema21')) lines.push([P(I.ema(cl, 21)), '#a78bfa'])
  if (ind.includes('bb')) {
    const b = I.bb(data)
    lines.push([P(b.up), '#38bdf8'], [P(b.md), 'rgba(56,189,248,.5)', 1, '4 4'], [P(b.dn), '#38bdf8'])
  }
  if (ind.includes('vwap')) lines.push([P(I.vwap(data)), '#fb923c'])
  if (ind.includes('dc')) {
    const d = I.donchian(data)
    lines.push([P(d.up), '#2dd4bf'], [P(d.dn), '#2dd4bf'])
  }
  if (ind.includes('kc')) {
    const d = I.keltner(data)
    lines.push([P(d.up), '#c084fc'], [P(d.md), 'rgba(192,132,252,.5)', 1, '4 4'], [P(d.dn), '#c084fc'])
  }
  const ichi = ind.includes('ichi') ? I.ichimoku(data) : null
  if (ichi) lines.push([P(ichi.tk), '#60a5fa', 1.2], [P(ichi.kj), '#f87171', 1.2])
  const st = ind.includes('st') ? I.supertrend(data) : null
  const sarV = ind.includes('sar') ? I.sar(data) : null
  const piv = ind.includes('piv') ? I.pivots(data) : null

  // ---- T7's own
  const bx = t7.includes('box') ? box(data) : null
  const fan = t7.includes('fan') ? pivots(data) : []
  const fanLines: [number, number, number, number][] = []
  if (fan.length === 3) {
    // a pitchfork from the first point through the middle of the other two, with its two outer lines
    const [[ia, va], [ib, vb], [ic, vc]] = fan,
      mi = (ib + ic) / 2,
      mv = (vb + vc) / 2,
      sl = (mv - va) / Math.max(1, mi - ia),
      end = n - 1 + Math.round(n * 0.05)
    fanLines.push([X(ia), y(va), X(end), y(va + sl * (end - ia))])
    fanLines.push([X(ib), y(vb), X(end), y(vb + sl * (end - ib))])
    fanLines.push([X(ic), y(vc), X(end), y(vc + sl * (end - ic))])
  }
  const dd = t7.includes('dd')
    ? data.map((c, i) => {
        const t = ts(c)
        let h48 = c[2]
        for (let j = i; j >= 0 && t - ts(data[j]) <= 172800; j--) h48 = Math.max(h48, data[j][2])
        return c[4] / h48 - 1
      })
    : null
  const ddMin = dd ? Math.min(-0.25, ...dd) : -0.25
  const idx = (t: number) => {
    if (t < ts(data[0]) - 3600) return -1
    let a = 0,
      b = n - 1
    while (a < b) {
      const m = (a + b + 1) >> 1
      if (ts(data[m]) <= t) a = m
      else b = m - 1
    }
    return a
  }
  let bigMax = 1
  ;(marks?.big || []).forEach((b) => (bigMax = Math.max(bigMax, b[2])))

  // ---- panes under the price
  const paneOf = (k2: string, j: number) => {
    const top = height + j * PANE_H + 6,
      h2 = PANE_H - 14
    const ln: [string, string][] = []
    let lab = '',
      hist: { x: number; y: number; h: number; c: string }[] = [],
      guide: number[] = []
    let plo = 0,
      phi = 100
    const yy = (v: number) => top + h2 * (1 - (v - plo) / (phi - plo || 1))
    if (k2 === 'rsi') {
      lab = 'RSI 14'
      guide = [30, 70]
      ln.push([P(I.rsi(data), yy), '#a78bfa'])
    } else if (k2 === 'srsi') {
      const s = I.stochRsi(data)
      lab = 'STOCH RSI'
      guide = [20, 80]
      ln.push([P(s.k, yy), '#38bdf8'], [P(s.d, yy), '#fb923c'])
    } else if (k2 === 'kdj') {
      const s = I.kdj(data)
      const all = [...s.k, ...s.d, ...s.j].filter((v) => v != null) as number[]
      plo = Math.min(0, ...all)
      phi = Math.max(100, ...all)
      lab = 'STOCHASTIC (KDJ)'
      guide = [20, 80]
      ln.push([P(s.k, yy), '#38bdf8'], [P(s.d, yy), '#fb923c'], [P(s.j, yy), '#c084fc'])
    } else if (k2 === 'atr') {
      const a = I.atr(data)
      const all = a.filter((v) => v != null) as number[]
      plo = Math.min(...all)
      phi = Math.max(...all)
      lab = 'ATR 14'
      ln.push([P(a, yy), '#fbbf24'])
    } else if (k2 === 'macd') {
      const m = I.macd(data)
      let a = 1e-12
      ;[...m.m, ...m.sig, ...m.h].forEach((v) => v != null && (a = Math.max(a, Math.abs(v))))
      plo = -a
      phi = a
      lab = 'MACD 12 26 9'
      guide = [0]
      hist = m.h.map((v, i) => (v == null ? null : { x: X(i) - cw * 0.3, y: Math.min(yy(0), yy(v)), h: Math.abs(yy(v) - yy(0)), c: v >= 0 ? C.gn : C.rd })).filter(Boolean) as any
      ln.push([P(m.m, yy), '#38bdf8'], [P(m.sig, yy), '#fb923c'])
    }
    return (
      <G key={k2}>
        <Line x1={0} x2={w} y1={top - 6} y2={top - 6} stroke={C.ln} strokeWidth={1} />
        {guide.map((g) => (
          <Line key={g} x1={0} x2={PW} y1={yy(g)} y2={yy(g)} stroke={C.ln2} strokeDasharray="3 4" />
        ))}
        {hist.map((b, i) => (
          <Rect key={i} x={b.x} y={b.y} width={Math.max(1, cw * 0.6)} height={Math.max(0.5, b.h)} fill={b.c} opacity={0.6} />
        ))}
        {ln.map(([d, c], i) => (
          <Path key={i} d={d} stroke={c} strokeWidth={1.3} fill="none" />
        ))}
        <SvgText x={4} y={top + 9} fill={C.dim} fontSize={10} fontFamily={F.s}>
          {lab}
        </SvgText>
      </G>
    )
  }

  return (
    <View onLayout={onL} style={{ height: total }}>
      {w > 0 && (
        <Svg width={w} height={total}>
          <Defs>
            <LinearGradient id="ar" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={ac} stopOpacity={C.dark ? 0.42 : 0.28} />
              <Stop offset="1" stopColor={ac} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {ticks.map((t, i) => (
            <Line key={'g' + i} x1={0} x2={PW} y1={y(t)} y2={y(t)} stroke={C.ln2} strokeWidth={1} strokeDasharray="2 5" opacity={0.8} />
          ))}
          {cells.map((c, i) => (
            <Rect key={'h' + i} x={c.x} y={c.y} width={c.w} height={c.h} fill={`rgb(${c.c})`} opacity={c.a} />
          ))}
          {bands.map((b, i) => (
            <Rect key={'b' + i} x={b.x} y={b.y - b.r} width={PW - b.x} height={b.r * 2} fill={`rgb(${b.c})`} opacity={b.a} />
          ))}
          {bands.map((b, i) =>
            b.tag ? (
              <SvgText key={'bt' + i} x={PW - 4} y={b.y - b.r - 2} fontSize={9.5} fontFamily={F.s} fill={`rgb(${b.c})`} textAnchor="end">
                {b.tag}
              </SvgText>
            ) : null,
          )}
          {heat === 'lev' && above > 0 && (
            <SvgText x={6} y={14} fontSize={10} fontFamily={F.s} fill={C.dim}>
              {'↑ $' + fmtK(above) + ' more above'}
            </SvgText>
          )}
          {heat === 'lev' && below > 0 && (
            <SvgText x={6} y={H - VH - 8} fontSize={10} fontFamily={F.s} fill={C.dim}>
              {'↓ $' + fmtK(below) + ' more below'}
            </SvgText>
          )}
          {ichi &&
            data.map((_, i) => {
              const a = ichi.a[i],
                b = ichi.b[i]
              if (a == null || b == null) return null
              return <Rect key={'ic' + i} x={X(i) - cw / 2} y={y(Math.max(a, b))} width={cw + 0.4} height={Math.abs(y(a) - y(b))} fill={a >= b ? C.gn : C.rd} opacity={0.12} />
            })}
          {bx && (
            <G>
              <Rect
                x={X(bx.a) - cw / 2}
                y={y(bx.hi)}
                width={PW - X(bx.a) + cw / 2}
                height={Math.max(2, y(bx.lo) - y(bx.hi))}
                fill="rgba(74,122,255,.08)"
                stroke="rgba(74,122,255,.75)"
                strokeDasharray="5 4"
              />
              <Rect x={X(bx.a) - cw / 2} y={y(bx.hi) - 17} width={150} height={15} rx={4} fill="rgba(74,122,255,.3)" />
              <SvgText x={X(bx.a) - cw / 2 + 5} y={y(bx.hi) - 6} fill={C.ink} fontSize={10} fontFamily={F.s}>
                {'CONSOLIDATING ' + (bx.h >= 48 ? Math.round(bx.h / 24) + 'D' : Math.round(bx.h) + 'H') + ' · RANGE ' + Math.round((bx.hi / bx.lo - 1) * 100) + '%'}
              </SvgText>
            </G>
          )}
          {data.map((c, i) => {
            const vh = (c[5] / vmax) * VH
            return <Rect key={'v' + i} x={X(i) - Math.max(0.6, cw * 0.32)} y={H - vh} width={Math.max(1.2, cw * 0.64)} height={vh} fill={c[4] >= c[1] ? C.volUp : C.vol} />
          })}
          {dd && <Path d={P(dd, (v) => H - VH + (v / ddMin) * VH)} stroke="#fb923c" strokeWidth={1.2} fill="none" />}
          {mode === 'line' ? (
            <>
              <Path d={area} fill="url(#ar)" />
              <Path d={line} stroke={ac} strokeWidth={2} fill="none" strokeLinejoin="round" />
            </>
          ) : (
            data.map((c, i) => {
              const up = c[4] >= c[1],
                col = up ? C.gn : C.rd
              const top = y(Math.max(c[1], c[4])),
                bh = Math.max(1, Math.abs(y(c[1]) - y(c[4])))
              return (
                <G key={i}>
                  <Line x1={X(i)} x2={X(i)} y1={y(c[2])} y2={y(c[3])} stroke={col} strokeWidth={1} />
                  <Rect x={X(i) - Math.max(0.6, cw * 0.34)} y={top} width={Math.max(1.2, cw * 0.68)} height={bh} fill={col} />
                </G>
              )
            })
          )}
          {lines.map(([d, c, sw, da], i) => (
            <Path key={'i' + i} d={d} stroke={c} strokeWidth={sw || 1.4} fill="none" strokeDasharray={da} />
          ))}
          {fanLines.map(([x1, y1, x2, y2], i) => (
            <Line key={'f' + i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.dark ? '#ffffff' : '#1e2b5c'} strokeWidth={i ? 1 : 1.4} opacity={i ? 0.55 : 0.85} />
          ))}
          {st &&
            st.v.map((v, i) =>
              v == null || i === 0 || st.v[i - 1] == null ? null : (
                <Line key={'st' + i} x1={X(i - 1)} x2={X(i)} y1={y(st.v[i - 1]!)} y2={y(v)} stroke={st.dir[i] > 0 ? C.gn : C.rd} strokeWidth={1.6} />
              ),
            )}
          {sarV && sarV.map((v, i) => (v == null ? null : <Circle key={'s' + i} cx={X(i)} cy={y(v)} r={1.6} fill={v > data[i][4] ? C.rd : C.gn} />))}
          {piv &&
            (['R2', 'R1', 'P', 'S1', 'S2'] as const).map((kk) => {
              const v = piv[kk]
              if (v < lo || v > hi) return null
              return (
                <G key={kk}>
                  <Line x1={0} x2={PW} y1={y(v)} y2={y(v)} stroke={kk === 'P' ? '#fbbf24' : kk[0] === 'R' ? C.rd : C.gn} strokeDasharray="5 4" opacity={0.7} />
                  <SvgText x={4} y={y(v) - 3} fill={C.dim} fontSize={9.5} fontFamily={F.s}>
                    {kk}
                  </SvgText>
                </G>
              )
            })}
          {dbars.map((b, i) => (
            <G key={'d' + i}>
              <Rect x={PW - b.w} y={b.y} width={b.w} height={b.h} fill={b.g ? 'rgba(57,255,106,.16)' : 'rgba(255,51,85,.16)'} />
              <Rect x={PW - b.w} y={b.y} width={2} height={b.h} fill={b.g ? 'rgba(57,255,106,.75)' : 'rgba(255,51,85,.75)'} />
            </G>
          ))}
          {t7.includes('big') &&
            (marks?.big || []).map(([t, s, u], j) => {
              const i = idx(t)
              if (i < 0) return null
              const r = 3 + 9 * Math.sqrt(u / bigMax)
              return <Circle key={'bg' + j} cx={X(i)} cy={y(data[i][4])} r={r} fill={s > 0 ? 'rgba(62,224,138,.28)' : 'rgba(255,90,98,.28)'} stroke={s > 0 ? C.gn : C.rd} strokeWidth={1} />
            })}
          {t7.includes('pay') &&
            (marks?.pay || []).map(([t], j) => {
              const i = idx(t)
              if (i < 0) return null
              return (
                <G key={'py' + j}>
                  <Rect x={X(i) - 5} y={H - 13} width={10} height={8} rx={1.5} fill="#2dd4bf" />
                  <Rect x={X(i) - 0.7} y={H - 15} width={1.4} height={10} fill={C.bg} />
                </G>
              )
            })}
          {t7.includes('real') &&
            (marks?.real || []).map(([t], j) => {
              const i = idx(t)
              if (i < 0) return null
              return <Path key={'rl' + j} d={`M${X(i)} ${y(data[i][2]) - 18} l6 2 v5 c0 4 -3 6 -6 7 c-3 -1 -6 -3 -6 -7 v-5z`} fill={C.am} />
            })}
          {t7.includes('sig') &&
            (marks?.t7 || [])
              .filter((r: any[]) => !r[3])
              .map((r: any[], j: number) => {
                const i = idx(r[0])
                if (i < 0) return null
                const sell = r[2] === 'sx' || r[2] === 'x',
                  yy = sell ? y(data[i][2]) - 6 : y(data[i][3]) + 6
                return (
                  <Path
                    key={'sg' + j}
                    d={sell ? `M${X(i) - 4} ${yy - 6} l4 6 l4 -6` : `M${X(i) - 4} ${yy + 6} l4 -6 l4 6`}
                    stroke={sell ? C.rd : C.gn}
                    strokeWidth={1.8}
                    fill="none"
                  />
                )
              })}
          <Line x1={0} x2={PW} y1={y(last)} y2={y(last)} stroke={ac} strokeWidth={1.2} strokeDasharray="6 5" />
          <Rect x={PW} y={0} width={AX} height={H} fill={C.pn2} opacity={0.5} />
          {ticks.map((t, i) => (
            <SvgText key={'t' + i} x={PW + 6} y={y(t) + 4} fill={ac} fontSize={11} fontFamily={F.mono}>
              {mc ? usd(t) : px(t)}
            </SvgText>
          ))}
          <Rect x={PW + 2} y={y(last) - 10} width={AX - 4} height={20} rx={4} fill={ac} />
          <SvgText x={PW + 7} y={y(last) + 4} fill={C.onAc} fontSize={11} fontFamily={F.monoM}>
            {(mc ? usd(last) : px(last)).replace('$', '')}
          </SvgText>
          {[0.25, 0.75].map((f) => {
            const i = Math.min(n - 1, Math.floor(n * f))
            return (
              <SvgText key={f} x={X(i)} y={height - 6} fill={C.dim} fontSize={11} fontFamily={F.mono} textAnchor="middle">
                {tm(ts(data[i]))}
              </SvgText>
            )
          })}
          {panes.map(paneOf)}
        </Svg>
      )}
    </View>
  )
})

// a small 24 h line (the coin lists)
export function Spark({ v, w = 64, h = 24 }: { v: number[]; w?: number; h?: number }) {
  if (v.length < 2) return <View style={{ width: w, height: h }} />
  const lo = Math.min(...v),
    hi = Math.max(...v),
    col = v[v.length - 1] >= v[0] ? C.gn : C.rd
  const d = v
    .map((p, i) => (i ? 'L' : 'M') + ((i * w) / (v.length - 1)).toFixed(1) + ' ' + (h - 2 - ((p - lo) / (hi - lo || 1)) * (h - 4)).toFixed(1))
    .join(' ')
  return (
    <Svg width={w} height={h}>
      <Path d={d} stroke={col} strokeWidth={1.5} fill="none" />
    </Svg>
  )
}
