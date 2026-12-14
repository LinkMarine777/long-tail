// The chart, drawn natively (react-native-svg) as the Degen terminal's: a price line with an area fading to nothing (or candles), volume
// along the bottom, the heatmap behind (LIQUIDATIONS = the bot's liquidation map, each hour a column of price bands; TRADED VOLUME = the
// volume traded at each price, fading as hours pass; LEVELS BY LEVERAGE = each standing liquidation level a crisp line coloured by its
// leverage), DEPTH from the right edge (the CLOBr order book and the leverage that would be liquidated there, Jupiter Perps' own
// positions included), the indicators (overlays and panes under the price) and T7's own: big trades, payouts, REAL calls, signals, the
// consolidation box, the auto pitchfan and the drop from the 48 h high.
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Sharing from 'expo-sharing'
import { memo, useEffect, useRef, useState } from 'react'
import { LayoutChangeEvent, PanResponder, Pressable, ScrollView, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg'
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

// drawings: each point = [candle time (s), price], so they stay put through zooms, timeframes and Price / MC; kept per coin
export type DK = 'trend' | 'ray' | 'hl' | 'vl' | 'fib' | 'rect' | 'meas' | 'long' | 'short'
export type Draw = { k: DK; p: [number, number][] }
const TOOLS: [DK, string, number][] = [
  ['trend', 'Trend line', 2],
  ['ray', 'Ray', 2],
  ['hl', 'Horizontal', 1],
  ['vl', 'Vertical', 1],
  ['fib', 'Fib', 2],
  ['rect', 'Rectangle', 2],
  ['meas', 'Measure', 2],
  ['long', 'Long', 2],
  ['short', 'Short', 2],
]
const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
const dist = (t: any[]) => (t.length > 1 ? Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) : 1)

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

// the chart's touch handling: drag sideways to scroll back, pinch to zoom, hold for the crosshair, double-tap to reset,
// and taps place drawing points while a tool is picked (G.c = the current view, kept by the chart after each render)
function makePR(G0: { current: any }, setCross: (c: null | { x: number; y: number }) => void) {
  return PanResponder.create({
  onStartShouldSetPanResponder: () => true,
  onMoveShouldSetPanResponder: () => true,
  onPanResponderTerminationRequest: () => {
  const g = G0.current
  return !(g.mode === 'pinch' || g.mode === 'cross' || g.mode === 'pan' || g.c?.tool)
  },
  onPanResponderGrant: (e) => {
  const g = G0.current,
    t = e.nativeEvent.touches
  g.t0 = Date.now()
  g.x0 = e.nativeEvent.locationX
  g.y0 = e.nativeEvent.locationY
  g.v0 = { vis: g.c.vis, off: g.c.off }
  g.mode = t.length > 1 ? 'pinch' : 'idle'
  g.d0 = dist(t as any)
  clearTimeout(g.lp)
  if (!g.c.tool && t.length < 2)
    g.lp = setTimeout(() => {
      if (g.mode === 'idle') {
        g.mode = 'cross'
        setCross({ x: g.x0, y: g.y0 })
      }
    }, 320)
  },
  onPanResponderMove: (e, s2) => {
  const g = G0.current,
    t = e.nativeEvent.touches
  if (t.length > 1) {
    clearTimeout(g.lp)
    if (g.mode !== 'pinch') {
      g.mode = 'pinch'
      g.d0 = dist(t as any)
      g.v0 = { vis: g.c.vis, off: g.c.off }
    }
    const n2 = Math.round(g.v0.vis / (dist(t as any) / g.d0))
    if (n2 !== g.c.vis) g.c.setView({ n: n2, off: g.v0.off })
    return
  }
  if (g.c.tool) return
  if (g.mode === 'cross') {
    setCross({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY })
    return
  }
  if (g.mode === 'idle' && Math.abs(s2.dx) > 6 && Math.abs(s2.dx) > Math.abs(s2.dy)) {
    clearTimeout(g.lp)
    g.mode = 'pan'
  } else if (g.mode === 'idle' && Math.abs(s2.dy) > 8) {
    clearTimeout(g.lp)
    g.mode = 'scroll'
  }
  if (g.mode === 'pan') {
    const o2 = Math.round(g.v0.off + s2.dx / g.c.cw)
    if (o2 !== g.c.off) g.c.setView({ n: g.v0.vis, off: o2 })
  }
  },
  onPanResponderRelease: (_, s2) => {
  const g = G0.current
  clearTimeout(g.lp)
  const tap = Math.abs(s2.dx) < 8 && Math.abs(s2.dy) < 8 && Date.now() - g.t0 < 350
  if (g.c.tool && tap) g.c.place(g.x0, g.y0)
  else if (tap && g.mode === 'idle') {
    if (Date.now() - g.lastTap < 320) {
      g.lastTap = 0
      g.c.setView({ n: null, off: 0 })
    } else g.lastTap = Date.now()
  }
  if (g.mode === 'cross') setCross(null)
  g.mode = 'idle'
  },
  onPanResponderTerminate: () => {
  const g = G0.current
  clearTimeout(g.lp)
  if (g.mode === 'cross') setCross(null)
  g.mode = 'idle'
  },
  })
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
  id = '',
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
  id?: string
}) {
  const [w, setW] = useState(0)
  const onL = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)
  // the view: how many candles show and how far back from the newest (pinch / drag / double-tap to reset)
  const [view0, setView0] = useState<{ n: number | null; off: number; key?: string }>({ n: null, off: 0 })
  const [sc, setSc] = useState({ log: false, pct: false, inv: false })
  const [cross, setCross] = useState<null | { x: number; y: number }>(null)
  const [tools, setTools] = useState(false)
  const [tool, setTool] = useState<DK | null>(null)
  const [pend, setPend] = useState<[number, number] | null>(null)
  const [dr, setDr] = useState<{ id: string; l: Draw[] }>({ id: '', l: [] })
  const draws = dr.id === id ? dr.l : []
  const [hide, setHide] = useState(false)
  const [snap, setSnap] = useState(false)
  const shot = useRef<any>(null)
  const G0 = useRef<any>({ mode: 'idle', lastTap: 0 })
  const step0 = data.length > 1 ? ts(data[1]) - ts(data[0]) : 0
  const vkey = id + ':' + step0
  const view = view0.key === vkey ? view0 : { n: null, off: 0 }
  const setView = (v: { n: number | null; off: number }) => setView0({ ...v, key: vkey })
  useEffect(() => {
    if (!id) return
    AsyncStorage.getItem('t7draw:' + id)
      .then((v) => setDr({ id, l: JSON.parse(v || '[]') }))
      .catch(() => {})
  }, [id])
  const saveDraws = (d: Draw[]) => {
    setDr({ id, l: d })
    if (id) void AsyncStorage.setItem('t7draw:' + id, JSON.stringify(d)).catch(() => {})
  }
  // eslint-disable-next-line react-hooks/refs -- the handlers read the ref only when a touch comes in
  const [pr] = useState(() => makePR(G0, setCross))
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
  const n = data.length,
    last = data[n - 1][4]
  // the candles in view
  const vis = Math.max(Math.min(n, 12), Math.min(n, view.n ?? n)),
    off = Math.max(0, Math.min(n - vis, view.off)),
    a = n - off - vis,
    b = n - off
  const inV = (i: number) => i >= a && i < b
  let lo = Infinity,
    hi = -Infinity
  for (let i = a; i < b; i++) {
    const c = data[i]
    lo = Math.min(lo, mode === 'line' ? c[4] : c[3])
    hi = Math.max(hi, mode === 'line' ? c[4] : c[2])
  }
  if (sc.log) {
    lo = Math.max(lo, 1e-18) * 0.93
    hi = hi * 1.07
  } else {
    const pad = (hi - lo) * 0.1 || hi * 0.01 || 1e-9
    lo -= pad
    hi += pad
  }
  const Lg = (v: number) => (sc.log ? Math.log(Math.max(v, 1e-18)) : v)
  const lL = Lg(lo),
    hL = Lg(hi)
  const y = (v: number) => {
    const f = (Lg(v) - lL) / (hL - lL || 1)
    return 8 + (H - 16) * (sc.inv ? f : 1 - f)
  }
  const yv = (py: number) => {
    let f = (py - 8) / (H - 16)
    if (!sc.inv) f = 1 - f
    const l = lL + f * (hL - lL)
    return sc.log ? Math.exp(l) : l
  }
  const cw = PW / vis,
    X = (i: number) => (i - a) * cw + cw / 2
  let vmax = 1e-9
  for (let i = a; i < b; i++) vmax = Math.max(vmax, data[i][5])
  const ticks: number[] = []
  if (sc.log) {
    for (let j = 1; j <= 5; j++) {
      const v = Math.exp(lL + ((hL - lL) * j) / 6),
        p = Math.pow(10, Math.floor(Math.log10(v)) - 1)
      ticks.push(Math.round(v / p) * p)
    }
  } else {
    const raw = (hi - lo) / 6,
      p = Math.pow(10, Math.floor(Math.log10(raw))),
      m = raw / p,
      step = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v)
  }
  const base = data[a][4]
  const lab = (v: number) => (sc.pct ? ((v / base - 1) * 100).toFixed(Math.abs(v / base - 1) < 0.1 ? 1 : 0) + '%' : mc ? usd(v) : px(v))
  const i0 = Math.max(0, a - 1),
    i1 = Math.min(n, b + 1)
  let line = ''
  for (let i = i0; i < i1; i++) line += (i > i0 ? 'L' : 'M') + X(i).toFixed(1) + ' ' + y(data[i][4]).toFixed(1)
  const area = line + ` L${X(i1 - 1).toFixed(1)} ${H} L${X(i0).toFixed(1)} ${H} Z`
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
      if (!inV(i)) return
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
        if (!inV(i)) return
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
      if (i0 < 0 || i0 >= b) continue
      bands.push({
        x: Math.max(0, i0 ? X(i0) : 0),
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

  // ---- drawings, the crosshair, the buttons on the chart
  const xt = (t: number) => {
    const i = idx(t)
    return i < 0 ? -9999 : X(i)
  }
  const fx = (v: number) => lab(v)
  const tag = (x: number, yy: number, txt: string, c: string, anchor: 'start' | 'end' = 'start') => (
    <SvgText x={x} y={yy} fill={c} fontSize={10} fontFamily={F.s} textAnchor={anchor}>
      {txt}
    </SvgText>
  )
  const drawOne = (d: Draw, j: number) => {
    const c = C.dark ? '#f4f7f0' : '#1b2a14'
    const [p1, p2] = d.p
    const x1 = xt(p1[0]),
      y1 = y(p1[1] * k)
    if (d.k === 'hl')
      return (
        <G key={'dr' + j}>
          <Line x1={0} x2={PW} y1={y1} y2={y1} stroke={C.ac2} strokeWidth={1.4} />
          {tag(PW - 4, y1 - 3, fx(p1[1] * k), C.ac2, 'end')}
        </G>
      )
    if (d.k === 'vl') return <Line key={'dr' + j} x1={x1} x2={x1} y1={0} y2={H} stroke={C.ac2} strokeWidth={1.4} />
    if (!p2) return null
    const x2 = xt(p2[0]),
      y2 = y(p2[1] * k),
      v1 = p1[1] * k,
      v2 = p2[1] * k
    if (d.k === 'trend') return <Line key={'dr' + j} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={1.6} />
    if (d.k === 'ray') {
      const sl = (y2 - y1) / (x2 - x1 || 1),
        xe = x2 >= x1 ? PW : 0
      return <Line key={'dr' + j} x1={x1} y1={y1} x2={xe} y2={y1 + sl * (xe - x1)} stroke={c} strokeWidth={1.6} />
    }
    if (d.k === 'rect')
      return <Rect key={'dr' + j} x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} fill="rgba(124,92,255,.14)" stroke="#a78bfa" strokeWidth={1.2} />
    if (d.k === 'fib')
      return (
        <G key={'dr' + j}>
          {FIB.map((f) => {
            const v = v2 + (v1 - v2) * f,
              yy = y(v)
            return (
              <G key={f}>
                <Line x1={Math.min(x1, x2)} x2={PW} y1={yy} y2={yy} stroke={f === 0.618 || f === 0.5 ? C.am : C.dim} strokeWidth={1} />
                {tag(Math.min(x1, x2) + 3, yy - 3, f + ' · ' + fx(v), f === 0.618 || f === 0.5 ? C.am : C.dim)}
              </G>
            )
          })}
        </G>
      )
    if (d.k === 'meas') {
      const ch = (v2 / v1 - 1) * 100,
        bars = Math.abs(idx(p2[0]) - idx(p1[0]))
      return (
        <G key={'dr' + j}>
          <Rect x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} fill={ch >= 0 ? 'rgba(62,224,138,.14)' : 'rgba(255,90,98,.14)'} />
          <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ch >= 0 ? C.gn : C.rd} strokeWidth={1.4} />
          {tag((x1 + x2) / 2, Math.min(y1, y2) - 4, (ch >= 0 ? '+' : '') + ch.toFixed(2) + '% · ' + bars + ' bars', ch >= 0 ? C.gn : C.rd, 'start')}
        </G>
      )
    }
    // long / short: entry, target; the stop at half the target's distance on the other side (2 : 1)
    const st = v1 - (v2 - v1) / 2,
      ys = y(st),
      xr = Math.min(PW, Math.max(x1, x2) + 60),
      xl = Math.min(x1, x2)
    const tp = (v2 / v1 - 1) * 100,
      sl = (st / v1 - 1) * 100
    return (
      <G key={'dr' + j}>
        <Rect x={xl} y={Math.min(y1, y2)} width={xr - xl} height={Math.abs(y2 - y1)} fill="rgba(62,224,138,.16)" />
        <Rect x={xl} y={Math.min(y1, ys)} width={xr - xl} height={Math.abs(ys - y1)} fill="rgba(255,90,98,.16)" />
        <Line x1={xl} x2={xr} y1={y1} y2={y1} stroke={C.ink} strokeWidth={1.2} />
        {tag(xl + 3, y2 + (y2 < y1 ? 12 : -4), 'Target ' + (tp >= 0 ? '+' : '') + tp.toFixed(1) + '%', C.gn)}
        {tag(xl + 3, ys + (ys < y1 ? 12 : -4), 'Stop ' + (sl >= 0 ? '+' : '') + sl.toFixed(1) + '% · R:R 2', C.rd)}
      </G>
    )
  }
  const crossOf = ({ x: cx, y: cy }: { x: number; y: number }) => {
    const i = Math.max(a, Math.min(b - 1, Math.round(a + (cx - cw / 2) / cw))),
      c = data[i],
      xx = X(i),
      v = yv(cy)
    return (
      <G>
        <Line x1={xx} x2={xx} y1={0} y2={H} stroke={C.dim} strokeDasharray="3 3" />
        <Line x1={0} x2={PW} y1={cy} y2={cy} stroke={C.dim} strokeDasharray="3 3" />
        <Rect x={PW + 2} y={cy - 10} width={AX - 4} height={20} rx={4} fill={C.ink} />
        <SvgText x={PW + 7} y={cy + 4} fill={C.bg} fontSize={11} fontFamily={F.monoM}>
          {lab(v).replace('$', '')}
        </SvgText>
        <Rect x={0} y={0} width={PW} height={20} fill={C.pn} opacity={0.92} />
        <SvgText x={6} y={14} fill={C.txt2} fontSize={10.5} fontFamily={F.mono}>
          {'O ' + fx(c[1] * (mc ? 1 : 1)) + '  H ' + fx(c[2]) + '  L ' + fx(c[3]) + '  C ' + fx(c[4]) + '  V ' + fmtK(c[5]) + '  ' + tm(ts(c))}
        </SvgText>
      </G>
    )
  }
  // a tap places the next point of the picked tool
  const place = (x: number, yy: number) => {
    if (!tool) return
    const i = Math.max(a, Math.min(b - 1, Math.round(a + (x - cw / 2) / cw))),
      pt: [number, number] = [ts(data[i]), yv(yy) / (k || 1)]
    const need = TOOLS.find((t2) => t2[0] === tool)?.[2] || 2
    if (need === 1) {
      saveDraws([...draws, { k: tool, p: [pt] }])
      setTool(null)
    } else if (!pend) setPend(pt)
    else {
      saveDraws([...draws, { k: tool, p: [pend, pt] }])
      setPend(null)
      setTool(null)
    }
  }
  // eslint-disable-next-line react-hooks/refs -- the current view for the touch handlers
  G0.current.c = { vis, off, cw, tool, place, setView }
  const zoomed = view.n != null || view.off > 0
  const share = async () => {
    try {
      setSnap(true)
      await new Promise((r) => setTimeout(r, 120))
      const uri = await captureRef(shot, { format: 'png', quality: 1, result: 'tmpfile' })
      setSnap(false)
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share this chart' })
    } catch {
      setSnap(false)
    }
  }
  const btn = (child: any, on: () => void, act?: boolean, lbl?: string) => (
    <Pressable
      onPress={on}
      hitSlop={6}
      accessibilityLabel={lbl}
      style={{
        minWidth: 30,
        height: 28,
        paddingHorizontal: 7,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: act ? C.on : C.glass,
        borderWidth: 1,
        borderColor: act ? C.ac : C.ln2,
      }}
    >
      {typeof child === 'string' ? (
        <T w="s" size={11.5} c={act ? C.ac2 : C.txt2}>
          {child}
        </T>
      ) : (
        child
      )}
    </Pressable>
  )
  const ico = (d: string) => (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path d={d} stroke={C.txt2} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
  const need = tool ? TOOLS.find((t2) => t2[0] === tool)?.[2] || 2 : 0
  const overlay = (
    <>
      <View style={{ position: 'absolute', left: 6, top: cross ? 24 : 6, flexDirection: 'row', gap: 5 }}>
        {btn(ico('M4 20l4-1 11-11-3-3L5 16zM14 6l3 3'), () => {
          setTools(!tools)
          setTool(null)
          setPend(null)
        }, tools, 'Drawing tools')}
        {/* eslint-disable-next-line react-hooks/refs -- the picture is taken on the tap, not during render */}
        {btn(ico('M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z'), () => void share(), false, 'Share a picture of the chart')}
        {zoomed && btn(ico('M4 12a8 8 0 108-8M4 4v5h5'), () => setView({ n: null, off: 0 }), false, 'Reset the view')}
      </View>
      {tools && (
        <View style={{ position: 'absolute', left: 6, right: 6, top: 40 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
            {TOOLS.map(([t2, nm]) =>
              btn(nm, () => {
                setTool(tool === t2 ? null : t2)
                setPend(null)
              }, tool === t2, nm),
            )}
            {btn('Undo', () => saveDraws(draws.slice(0, -1)), false, 'Undo the last drawing')}
            {btn('Clear', () => saveDraws([]), false, 'Clear every drawing')}
            {btn(hide ? 'Show' : 'Hide', () => setHide(!hide), hide, 'Hide drawings')}
          </ScrollView>
          {tool && (
            <T size={11.5} c={C.ac2} style={{ marginTop: 4 }}>
              {need === 1 ? 'Tap the chart to place it' : pend ? 'Now tap the second point' : 'Tap the first point'}
            </T>
          )}
        </View>
      )}
      <View style={{ position: 'absolute', right: AX + 6, top: H - 34, flexDirection: 'row', gap: 4, opacity: 0.92 }}>
        {btn('Auto', () => setSc({ log: false, pct: false, inv: false }), !sc.log && !sc.pct && !sc.inv, 'Auto scale')}
        {btn('Log', () => setSc({ ...sc, log: !sc.log }), sc.log, 'Logarithmic scale')}
        {btn('%', () => setSc({ ...sc, pct: !sc.pct }), sc.pct, 'Percent scale')}
        {btn('Inv', () => setSc({ ...sc, inv: !sc.inv }), sc.inv, 'Invert the scale')}
      </View>
    </>
  )

  return (
    <View ref={shot} collapsable={false} onLayout={onL} style={{ height: total, backgroundColor: C.pn }}>
      {w > 0 && (
        <Svg width={w} height={total}>
          <Defs>
            <LinearGradient id="ar" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={ac} stopOpacity={C.dark ? 0.42 : 0.28} />
              <Stop offset="1" stopColor={ac} stopOpacity={0} />
            </LinearGradient>
            <ClipPath id="pc">
              <Rect x={0} y={0} width={PW} height={H} />
            </ClipPath>
            <ClipPath id="pp">
              <Rect x={0} y={height} width={PW} height={panes.length * PANE_H + 2} />
            </ClipPath>
          </Defs>
          <G clipPath="url(#pc)">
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
              const ia = ichi.a[i],
                ib = ichi.b[i]
              if (ia == null || ib == null || !inV(i)) return null
              return <Rect key={'ic' + i} x={X(i) - cw / 2} y={y(Math.max(ia, ib))} width={cw + 0.4} height={Math.abs(y(ia) - y(ib))} fill={ia >= ib ? C.gn : C.rd} opacity={0.12} />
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
            if (!inV(i)) return null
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
              if (!inV(i)) return null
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
              if (i < 0 || !inV(i)) return null
              const r = 3 + 9 * Math.sqrt(u / bigMax)
              return <Circle key={'bg' + j} cx={X(i)} cy={y(data[i][4])} r={r} fill={s > 0 ? 'rgba(62,224,138,.28)' : 'rgba(255,90,98,.28)'} stroke={s > 0 ? C.gn : C.rd} strokeWidth={1} />
            })}
          {t7.includes('pay') &&
            (marks?.pay || []).map(([t], j) => {
              const i = idx(t)
              if (i < 0 || !inV(i)) return null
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
              if (i < 0 || !inV(i)) return null
              return <Path key={'rl' + j} d={`M${X(i)} ${y(data[i][2]) - 18} l6 2 v5 c0 4 -3 6 -6 7 c-3 -1 -6 -3 -6 -7 v-5z`} fill={C.am} />
            })}
          {t7.includes('sig') &&
            (marks?.t7 || [])
              .filter((r: any[]) => !r[3])
              .map((r: any[], j: number) => {
                const i = idx(r[0])
                if (i < 0 || !inV(i)) return null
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
          {!hide && draws.map(drawOne)}
          {pend && tool && <Circle cx={xt(pend[0])} cy={y(pend[1] * k)} r={4} fill={C.ac} />}
          </G>
          <Rect x={PW} y={0} width={AX} height={H} fill={C.pn2} opacity={0.5} />
          {ticks.map((t, i) => (
            <SvgText key={'t' + i} x={PW + 6} y={y(t) + 4} fill={ac} fontSize={11} fontFamily={F.mono}>
              {lab(t)}
            </SvgText>
          ))}
          <Rect x={PW + 2} y={y(last) - 10} width={AX - 4} height={20} rx={4} fill={ac} />
          <SvgText x={PW + 7} y={y(last) + 4} fill={C.onAc} fontSize={11} fontFamily={F.monoM}>
            {lab(last).replace('$', '')}
          </SvgText>
          {[0.25, 0.75].map((f) => {
            const i = Math.min(b - 1, a + Math.floor(vis * f))
            return (
              <SvgText key={f} x={X(i)} y={height - 6} fill={C.dim} fontSize={11} fontFamily={F.mono} textAnchor="middle">
                {tm(ts(data[i]))}
              </SvgText>
            )
          })}
          <G clipPath="url(#pp)">{panes.map(paneOf)}</G>
          {cross && crossOf(cross)}
        </Svg>
      )}
      {w > 0 && !snap && (
        <>
          <View {...pr.panHandlers} style={{ position: 'absolute', left: 0, top: 0, width: PW, height: H }} />
          {overlay}
        </>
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
