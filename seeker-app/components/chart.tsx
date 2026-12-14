// The chart, drawn natively (react-native-svg) as the Degen terminal's: a price line with an area fading to nothing (or candles), volume
// along the bottom, the heatmap behind (LIQUIDATIONS = the bot's liquidation map, each hour a column of price bands; TRADED VOLUME = the
// volume traded at each price, fading as hours pass; LEVELS BY LEVERAGE = each standing liquidation level a crisp line coloured by its
// leverage), DEPTH from the right edge (the CLOBr order book and the leverage that would be liquidated there, Jupiter Perps' own
// positions included), the indicators (overlays and panes under the price) and T7's own: big trades, payouts, REAL calls, signals, the
// consolidation box, the auto pitchfan and the drop from the 48 h high.
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Sharing from 'expo-sharing'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { LayoutChangeEvent, Modal, PanResponder, Pressable, ScrollView, TextInput, View } from 'react-native'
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

// drawings (as the site's chart, terminal/lab.html DRAW: the same tools in TradingView's order, a column on the chart's left
// that folds behind a tab in the bottom-left corner). Each point = [candle time (s), price], so they stay put through zooms,
// timeframes and Price / MC; kept per coin. n = taps (0 = a path: taps until Done)
export type DK =
  | 'segment' | 'ray' | 'hl' | 'hray' | 'vl' | 'chan' | 'pchan' | 'fib' | 'fan' | 'rect' | 'path' | 'long' | 'short' | 'text' | 'meas'
export type Draw = { k: DK; p: [number, number][]; c?: string; t?: string; lv?: number[] }
const TOOLS: [DK, string, number][] = [
  ['segment', 'Trend line', 2],
  ['ray', 'Ray', 2],
  ['hl', 'Horizontal line', 1],
  ['hray', 'Horizontal ray', 1],
  ['vl', 'Vertical line', 1],
  ['chan', 'Parallel channel', 3],
  ['pchan', 'Price channel', 3],
  ['fib', 'Fib retracement', 2],
  ['fan', 'Pitchfan', 3],
  ['rect', 'Rectangle', 2],
  ['path', 'Path', 0],
  ['long', 'Long position: entry, target, stop', 3],
  ['short', 'Short position: entry, target, stop', 3],
  ['text', 'Text', 1],
  ['meas', 'Measure: % move and time', 2],
]
const DCOL = ['#4a7aff', '#8dc63f', '#ffc23d', '#ff5a62', '#c084fc', '#2dd4bf', '#f4f7f0']
// the tools' icons, the site's (24 px, stroke 1.7)
const TI: Record<string, string> = {
  segment: 'M6 18L18 6|c5,19|c19,5',
  ray: 'M6 18L21 3|c5,19',
  hl: 'M2 12h20|c12,12',
  hray: 'M7 12h15|c5,12',
  vl: 'M12 2v20|c12,12',
  chan: 'M3 14L14 3M10 21L21 10',
  pchan: 'M3 17L17 5M7 21L21 9|dM5 19L19 7',
  fib: 'M3 4h18M3 9h18M3 13h18M3 20h18|dM6 20L18 4',
  fan: 'M4 20L21 4M4 20L21 11M4 20L13 3|c4,20',
  rect: 'M4 6h16v12H4z',
  path: 'M3 19l5-7 5 4 7-10M16 6h4v4',
  long: 'M4 4h16v8H4zM4 12h16v8H4zM12 10V5M9.5 7.5L12 5l2.5 2.5',
  short: 'M4 12h16v8H4zM4 4h16v8H4zM12 14v5M9.5 16.5L12 19l2.5-2.5',
  text: 'M5 6V4h14v2M12 4v16M9 20h6',
  meas: 'M3.5 16.6L16.6 3.5l3.9 3.9L7.4 20.5zM6.9 13.2l1.7 1.7M9.4 10.7l1.2 1.2M11.9 8.2l1.7 1.7M14.4 5.7l1.2 1.2',
  hide: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z|c12,12,2.6',
  clr: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  fibset: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12|c16,6,2|c10,12,2|c18,18,2',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4',
  unlock: 'M5 11h14v10H5zM8 11V7a4 4 0 017.6-1.8',
}
function TIcon({ k, c, size = 18 }: { k: string; c: string; size?: number }) {
  const parts = (TI[k] || '').split('|')
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {parts.map((q, i) =>
        q[0] === 'c' ? (
          <Circle key={i} cx={+q.slice(1).split(',')[0]} cy={+q.split(',')[1]} r={+(q.split(',')[2] || 1.8)} stroke={c} strokeWidth={1.7} fill="none" />
        ) : (
          <Path key={i} d={q[0] === 'd' ? q.slice(1) : q} stroke={c} strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={q[0] === 'd' ? '2 2.5' : undefined} />
        ),
      )}
    </Svg>
  )
}
const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
const FIBSETS: [string, string][] = [
  ['Standard', '0, 0.236, 0.382, 0.5, 0.618, 0.786, 1'],
  ['Quarters', '0, 0.25, 0.5, 0.75, 1'],
  ['Thirds', '0, 0.333, 0.667, 1'],
  ['+ extensions', '0, 0.382, 0.5, 0.618, 1, 1.272, 1.618'],
]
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
  return !(g.mode === 'pinch' || g.mode === 'cross' || g.mode === 'pan' || g.mode === 'move' || g.c?.tool)
  },
  onPanResponderGrant: (e) => {
  const g = G0.current,
    t = e.nativeEvent.touches
  g.t0 = Date.now()
  g.x0 = e.nativeEvent.locationX
  g.y0 = e.nativeEvent.locationY
  g.v0 = { vis: g.c.vis, off: g.c.off }
  g.mode = t.length > 1 ? 'pinch' : 'idle'
  g.c.touch?.()
  g.d0 = dist(t as any)
  clearTimeout(g.lp)
  if (!g.c.tool && t.length < 2 && g.c.grab?.(g.x0, g.y0)) {
    g.mode = 'move'
    return
  }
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
      // the candle under the middle of the two fingers stays under them while the view zooms
      g.mx = Math.max(0, Math.min(g.c.pw, ((t[0] as any).locationX + (t[1] as any).locationX) / 2))
    }
    const n2 = Math.max(12, Math.min(g.c.n, Math.round(g.v0.vis / (dist(t as any) / g.d0))))
    if (n2 !== g.c.vis) {
      const f = g.mx / g.c.pw,
        ic = g.c.n - g.v0.off - g.v0.vis + f * g.v0.vis
      g.c.setView({ n: n2, off: Math.round(g.c.n - (ic - f * n2) - n2) })
    }
    return
  }
  if (g.c.tool) return
  if (g.mode === 'move') {
    g.c.drag(s2.dx, s2.dy)
    return
  }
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
  if (g.mode === 'move') {
    g.c.drop(tap)
    g.mode = 'idle'
    return
  }
  if (g.c.tool && tap) g.c.place(g.x0, g.y0)
  else if (tap && g.mode === 'idle' && g.c.pick(g.x0, g.y0)) g.lastTap = 0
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
  snapRef,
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
  snapRef?: { current: null | (() => void) }
}) {
  const [w, setW] = useState(0)
  const onL = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)
  // the view: how many candles show and how far back from the newest (pinch / drag / double-tap to reset)
  const [view0, setView0] = useState<{ n: number | null; off: number; key?: string }>({ n: null, off: 0 })
  const [sc, setSc] = useState({ log: false, pct: false, inv: false })
  const [cross, setCross] = useState<null | { x: number; y: number }>(null)
  const [tools, setTools] = useState(false)
  const [tool, setTool] = useState<DK | null>(null)
  const [pend, setPend] = useState<[number, number][]>([])
  const [dcol, setDcol] = useState(DCOL[0])
  const [zb, setZb] = useState(false)
  const [smenu, setSmenu] = useState(false)
  const [cdOn, setCdOn] = useState(false)
  const [txt, setTxt] = useState<null | [number, number]>(null)
  const [txtV, setTxtV] = useState('')
  const zt = useRef<any>(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!cdOn) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [cdOn])
  const [dr, setDr] = useState<{ id: string; l: Draw[] }>({ id: '', l: [] })
  const draws = dr.id === id ? dr.l : []
  const [hide, setHide] = useState(false)
  // (as the site) lock: drawings can't be picked, moved or deleted while it's on; fib levels: your own, for new fibs or the
  // picked one. Both kept on the phone
  const [sel, setSel] = useState<number | null>(null)
  const [lock, setLock] = useState(false)
  const [fibLv, setFibLv] = useState<number[]>(FIB)
  const [fibOpen, setFibOpen] = useState(false)
  const [fibTxt, setFibTxt] = useState('')
  const mv = useRef<[number, number][] | null>(null)
  useEffect(() => {
    AsyncStorage.multiGet(['t7drawLock', 't7fibLv'])
      .then(([l, f]) => {
        if (l[1] === '1') setLock(true)
        const v = f[1] ? f[1].split(',').filter((q) => q.trim()).map(Number).filter(isFinite) : []
        if (v.length > 1) setFibLv(v)
      })
      .catch(() => {})
  }, [])
  const [snap, setSnap] = useState(false)
  const shot = useRef<any>(null)
  const G0 = useRef<any>({ mode: 'idle', lastTap: 0 })
  // the candle size (the typical gap: a live feed's first gaps shift as old candles drop off, and the view must not reset then)
  const step0 = useMemo(() => {
    const d: number[] = []
    for (let i = Math.max(1, data.length - 40); i < data.length; i++) d.push(ts(data[i]) - ts(data[i - 1]))
    d.sort((x, y) => x - y)
    return d.length ? d[d.length >> 1] : 0
  }, [data])
  // keyed by the nearest standard candle size, so a thin coin's missing candles never change it
  const vkey = id + ':' + [1, 60, 300, 900, 3600, 14400, 86400, 604800].reduce((b, x) => (Math.abs(Math.log(x / (step0 || 1))) < Math.abs(Math.log(b / (step0 || 1))) ? x : b), 1)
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
    DW = tools ? 38 : 0,
    PW = Math.max(10, w - DW - AX),
    H = height - TB,
    VH = Math.round(H * 0.2)
  const n = data.length,
    last = data[n - 1][4]
  // the candles in view
  // the view: how many candle slots across and how far back from the latest; the latest candle can be pulled off the right
  // edge (empty space ahead, up to 40% of the view) and the first view leaves a little room there
  const vis = Math.max(Math.min(n, 12), Math.min(n, view.n ?? Math.min(n, 120))),
    offMin = -Math.floor(vis * 0.4),
    off = Math.max(offMin, Math.min(n - vis, view.n == null && view.off === 0 ? -Math.max(2, Math.round(vis * 0.06)) : view.off)),
    a = n - off - vis,
    b = Math.min(n, n - off)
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
  const tag = (x: number, yy: number, txt2: string, bg: string) => (
    <G>
      <Rect x={x} y={yy - 8} width={txt2.length * 6 + 10} height={16} rx={3} fill={bg} />
      <SvgText x={x + 5} y={yy + 4} fill="#fff" fontSize={10.5} fontFamily={F.s}>
        {txt2}
      </SvgText>
    </G>
  )
  // a line's price at another candle (channels)
  const along = (q1: [number, number], q2: [number, number], t: number) => {
    const i1 = idx(q1[0]),
      i2 = idx(q2[0]),
      it = idx(t)
    return q1[1] + ((q2[1] - q1[1]) * (it - i1)) / (i2 - i1 || 1)
  }
  const drawOne = (d: Draw, j: number) => {
    const col = d.c || DCOL[0]
    const P2 = d.p.map(([t, v]) => [xt(t), y(v * k)] as [number, number])
    const [p1, p2, p3] = d.p
    const [x1, y1] = P2[0]
    const ln = (xa: number, ya: number, xb: number, yb: number, key: string, da?: string) => (
      <Line key={key} x1={xa} y1={ya} x2={xb} y2={yb} stroke={col} strokeWidth={1.5} strokeDasharray={da} />
    )
    if (d.k === 'hl') return <G key={'dr' + j}>{ln(0, y1, PW, y1, 'a')}</G>
    if (d.k === 'hray') return <G key={'dr' + j}>{ln(x1, y1, PW, y1, 'a')}</G>
    if (d.k === 'vl') return <G key={'dr' + j}>{ln(x1, 0, x1, H, 'a')}</G>
    if (d.k === 'text')
      return (
        <G key={'dr' + j}>
          <Rect x={x1} y={y1 - 20} width={(d.t || '').length * 7 + 12} height={20} rx={4} fill={col} opacity={0.85} />
          <SvgText x={x1 + 6} y={y1 - 6} fill="#fff" fontSize={12} fontFamily={F.s}>
            {d.t}
          </SvgText>
        </G>
      )
    if (d.k === 'path')
      return <Path key={'dr' + j} d={P2.map(([x, yy], i) => (i ? 'L' : 'M') + x + ' ' + yy).join(' ')} stroke={col} strokeWidth={1.5} fill="none" />
    if (!p2) return null
    const [x2, y2] = P2[1]
    if (d.k === 'segment') return <G key={'dr' + j}>{ln(x1, y1, x2, y2, 'a')}</G>
    if (d.k === 'ray') {
      const sl = (y2 - y1) / (x2 - x1 || 1),
        xe = x2 >= x1 ? PW : 0
      return <G key={'dr' + j}>{ln(x1, y1, xe, y1 + sl * (xe - x1), 'a')}</G>
    }
    if (d.k === 'rect')
      return <Rect key={'dr' + j} x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} fill={col + '22'} stroke={col} strokeWidth={1} />
    if (d.k === 'fib')
      return (
        <G key={'dr' + j}>
          {(d.lv || FIB).map((f) => {
            const v = (p2[1] + (p1[1] - p2[1]) * f) * k,
              yy = y(v)
            return (
              <G key={f}>
                <Line x1={Math.min(x1, x2)} x2={PW} y1={yy} y2={yy} stroke={col} strokeWidth={1} opacity={f === 0.5 || f === 0.618 ? 1 : 0.6} />
                <SvgText x={Math.min(x1, x2) + 3} y={yy - 3} fill={col} fontSize={10} fontFamily={F.s}>
                  {f + ' (' + fx(v) + ')'}
                </SvgText>
              </G>
            )
          })}
        </G>
      )
    if (d.k === 'meas') {
      const ch = (p2[1] / p1[1] - 1) * 100,
        bars = Math.abs(idx(p2[0]) - idx(p1[0])),
        c2 = ch >= 0 ? C.gn : C.rd
      return (
        <G key={'dr' + j}>
          <Rect x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} fill={ch >= 0 ? 'rgba(62,224,138,.14)' : 'rgba(255,90,98,.14)'} />
          <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c2} strokeWidth={1.4} />
          {tag(Math.min(x1, x2), Math.min(y1, y2) - 12, (ch >= 0 ? '+' : '') + ch.toFixed(2) + '% · ' + bars + ' bars', ch >= 0 ? '#1f9d4c' : '#c42a42')}
        </G>
      )
    }
    if (d.k === 'long' || d.k === 'short') {
      // as the site: entry, target, stop; % from the entry (a short's falling target is a gain), R:R once the stop is in
      const lg = d.k === 'long',
        e = p1[1],
        pc = (v: number) => ((v - e) / e) * 100 * (lg ? 1 : -1),
        f2 = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%',
        xr = Math.max(x2, P2[2]?.[0] ?? x2, x1 + 60),
        y3 = P2[2]?.[1]
      return (
        <G key={'dr' + j}>
          <Rect x={x1} y={Math.min(y1, y2)} width={xr - x1} height={Math.abs(y2 - y1)} fill="rgba(57,255,106,.16)" />
          {y3 != null && <Rect x={x1} y={Math.min(y1, y3)} width={xr - x1} height={Math.abs(y3 - y1)} fill="rgba(255,51,85,.16)" />}
          <Line x1={x1} x2={xr} y1={y1} y2={y1} stroke={C.txt2} strokeWidth={1} />
          {tag(x1 + 4, y2, 'Target ' + f2(pc(p2[1])), '#1f9d4c')}
          {p3 && y3 != null && tag(x1 + 4, y3, 'Stop ' + f2(pc(p3[1])), '#c42a42')}
          {tag(x1 + 4, y1, (lg ? 'Long' : 'Short') + (p3 ? ' · R:R ' + (Math.abs(pc(p2[1])) / Math.max(1e-9, Math.abs(pc(p3[1])))).toFixed(2) : ''), C.dark ? '#22382b' : '#5d7458')}
        </G>
      )
    }
    if (!p3) return <G key={'dr' + j}>{ln(x1, y1, x2, y2, 'a')}</G>
    const [x3, y3] = P2[2]
    if (d.k === 'fan') {
      // the pitchfan: from the first point through the middle of the other two, with a line through each
      const mx = (x2 + x3) / 2,
        my = (y2 + y3) / 2,
        sl = (my - y1) / (mx - x1 || 1)
      return (
        <G key={'dr' + j}>
          {ln(x1, y1, PW, y1 + sl * (PW - x1), 'a')}
          {ln(x2, y2, PW, y2 + sl * (PW - x2), 'b')}
          {ln(x3, y3, PW, y3 + sl * (PW - x3), 'c')}
          {ln(x2, y2, x3, y3, 'd', '3 3')}
        </G>
      )
    }
    // parallel / price channel: the line through the first two, the same line through the third (+ the middle dashed)
    const off2 = p3[1] - along(p1, p2, p3[0]),
      ya = y((p1[1] + off2) * k),
      yb = y((p2[1] + off2) * k)
    return (
      <G key={'dr' + j}>
        <Path d={`M${x1} ${y1} L${x2} ${y2} L${x2} ${yb} L${x1} ${ya} Z`} fill={col + '18'} />
        {ln(x1, y1, x2, y2, 'a')}
        {ln(x1, ya, x2, yb, 'b')}
        {d.k === 'pchan' && ln(x1, (y1 + ya) / 2, x2, (y2 + yb) / 2, 'c', '4 4')}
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
    const need = TOOLS.find((t2) => t2[0] === tool)?.[2] ?? 2
    if (tool === 'text') {
      setTxt(pt)
      return
    }
    const pts = [...pend, pt]
    if (need && pts.length >= need) {
      saveDraws([...draws, { k: tool, p: pts, c: dcol, ...(tool === 'fib' ? { lv: fibLv } : {}) }])
      setPend([])
      setTool(null)
    } else setPend(pts)
  }
  const touch = () => {
    setZb(true)
    clearTimeout(zt.current)
    zt.current = setTimeout(() => setZb(false), 3000)
  }
  // a drawing under the finger: its line for the lines, its box for the rest (18 px of slack)
  const hitOf = (d: Draw, x: number, yy: number) => {
    const P2 = d.p.map(([t, v]) => [xt(t), y(v * k)] as [number, number])
    const S = 18
    if (d.k === 'hl') return Math.abs(yy - P2[0][1]) < S
    if (d.k === 'hray') return Math.abs(yy - P2[0][1]) < S && x > P2[0][0] - S
    if (d.k === 'vl') return Math.abs(x - P2[0][0]) < S
    let x0 = Math.min(...P2.map((q) => q[0])),
      x1 = Math.max(...P2.map((q) => q[0])),
      y0 = Math.min(...P2.map((q) => q[1])),
      y1 = Math.max(...P2.map((q) => q[1]))
    if (d.k === 'fib' || d.k === 'ray' || d.k === 'fan') x1 = PW
    if (d.k === 'long' || d.k === 'short') x1 = Math.max(x1, x0 + 60)
    if (d.k === 'text') {
      x1 = x0 + (d.t || '').length * 7 + 12
      y0 -= 20
    }
    return x > x0 - S && x < x1 + S && yy > y0 - S && yy < y1 + S
  }
  const hitIdx = (x: number, yy: number) => {
    for (let i = draws.length - 1; i >= 0; i--) if (hitOf(draws[i], x, yy)) return i
    return -1
  }
  const pick = (x: number, yy: number) => {
    if (lock || hide) return false
    const i = hitIdx(x, yy)
    if (i >= 0) {
      setSel(i)
      return true
    }
    if (sel != null) {
      setSel(null)
      return true
    }
    return false
  }
  const grab = (x: number, yy: number) => {
    if (lock || hide || sel == null || !draws[sel] || !hitOf(draws[sel], x, yy)) return false
    mv.current = draws[sel].p.map((q) => [q[0], q[1]] as [number, number])
    return true
  }
  const drag = (dx: number, dy: number) => {
    if (sel == null || !mv.current) return
    const dc = Math.round(dx / cw)
    const p3 = mv.current.map(([t, v]) => {
      const i = Math.max(0, Math.min(n - 1, idx(t) + dc))
      return [ts(data[i]), yv(y(v * k) + dy) / (k || 1)] as [number, number]
    })
    setDr({ id, l: draws.map((d, i) => (i === sel ? { ...d, p: p3 } : d)) })
  }
  const drop = () => {
    mv.current = null
    saveDraws(draws)
  }
  // eslint-disable-next-line react-hooks/refs -- the current view for the touch handlers
  G0.current.c = { vis, off, cw, n, pw: PW, tool, place, setView, touch, pick, grab, drag, drop }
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
  // the toolbar's camera button (app/index.tsx) takes the picture through this
  // eslint-disable-next-line react-hooks/refs -- set for the button's tap, never read while drawing
  if (snapRef) snapRef.current = share
  const sq = (child: any, on: () => void, act: boolean, lbl: string, key?: string) => (
    <Pressable
      key={key || lbl}
      onPress={on}
      accessibilityLabel={lbl}
      style={{ width: 30, height: 30, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: act ? C.on : 'transparent' }}
    >
      {child}
    </Pressable>
  )
  const zb2 = (d: string, on: () => void, lbl: string) => (
    <Pressable
      key={lbl}
      onPress={() => {
        on()
        touch()
      }}
      accessibilityLabel={lbl}
      style={{ width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glass, borderWidth: 1, borderColor: C.ln2 }}
    >
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Path d={d} stroke={C.txt2} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  )
  const tl = tool ? TOOLS.find((t2) => t2[0] === tool) : null
  const ck = (on: boolean) => (on ? '✓  ' : '    ')
  const overlay = (
    <>
      {/* the drawing tools: a column on the chart's left, as the site's */}
      {tools && (
        <ScrollView style={{ position: 'absolute', left: 0, top: 0, width: 38, height: H, backgroundColor: C.pn2 }} contentContainerStyle={{ alignItems: 'center', gap: 2, paddingVertical: 4 }}>
          {TOOLS.map(([t2, nm]) => [
            sq(<TIcon k={t2} c={tool === t2 ? C.ac2 : C.txt2} />, () => {
              setTool(tool === t2 ? null : t2)
              setPend([])
              setSel(null)
              if (tool !== t2) setTools(false) // out of the way while placing it
            }, tool === t2, nm, t2),
            t2 === 'fib'
              ? sq(<TIcon k="fibset" c={C.txt2} />, () => {
                  const sf = sel != null && draws[sel]?.k === 'fib' ? draws[sel] : null
                  setFibTxt((sf?.lv || fibLv).join(', '))
                  setFibOpen(true)
                }, false, 'Fib levels: your own (e.g. 0.25, 0.5, 0.75)', 'fibset')
              : null,
          ])}
          <View style={{ height: 1, width: 24, backgroundColor: C.ln2, marginVertical: 3 }} />
          {sq(
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: dcol }} />,
            () => {
              // as the site: the picked drawing's colour, else new ones'
              const c2 = DCOL[(DCOL.indexOf(sel != null && draws[sel]?.c ? draws[sel].c! : dcol) + 1) % DCOL.length]
              if (sel != null && draws[sel]) saveDraws(draws.map((d, i) => (i === sel ? { ...d, c: c2 } : d)))
              else setDcol(c2)
            },
            false,
            sel != null ? 'Colour of the picked drawing' : 'Colour for new drawings',
          )}
          {sq(<TIcon k={lock ? 'lock' : 'unlock'} c={lock ? C.ac2 : C.txt2} />, () => {
            setLock(!lock)
            setSel(null)
            void AsyncStorage.setItem('t7drawLock', lock ? '0' : '1').catch(() => {})
          }, lock, lock ? 'Drawings locked (tap to unlock)' : 'Lock drawings')}
          {sq(<TIcon k="undo" c={C.txt2} />, () => {
            saveDraws(draws.slice(0, -1))
            setSel(null)
          }, false, 'Undo the last drawing')}
          {sq(<TIcon k="hide" c={hide ? C.ac2 : C.txt2} />, () => setHide(!hide), hide, hide ? 'Show drawings' : 'Hide drawings')}
          {sq(<TIcon k="clr" c={C.txt2} />, () => {
            saveDraws([])
            setSel(null)
          }, false, 'Remove every drawing')}
        </ScrollView>
      )}
      {/* the picked drawing: drag it to move it; Delete (and Fib levels for a fib) */}
      {sel != null && draws[sel] && !tl && (
        <View style={{ position: 'absolute', left: DW + 6, top: cross ? 24 : 6, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: C.glass, borderWidth: 1, borderColor: C.ln2 }}>
            <T size={11.5} c={C.ac2}>
              {(TOOLS.find((t2) => t2[0] === draws[sel].k)?.[1] || '').split(':')[0] + ': drag to move'}
            </T>
          </View>
          {draws[sel].k === 'fib' && (
            <Pressable
              onPress={() => {
                setFibTxt((draws[sel].lv || fibLv).join(', '))
                setFibOpen(true)
              }}
              style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, backgroundColor: C.glass, borderWidth: 1, borderColor: C.ln2 }}
            >
              <T w="s" size={11.5} c={C.txt2}>
                Levels
              </T>
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              saveDraws(draws.filter((_, i) => i !== sel))
              setSel(null)
            }}
            style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, backgroundColor: C.rd }}
          >
            <T w="s" size={11.5} c="#fff">
              Delete
            </T>
          </Pressable>
        </View>
      )}
      {/* the fib levels: type your own or pick a set; the picked fib changes, else new fibs use them */}
      <Modal visible={fibOpen} transparent animationType="fade" onRequestClose={() => setFibOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.5)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: C.pn, borderRadius: 14, borderWidth: 1, borderColor: C.ln2, padding: 16, gap: 12 }}>
            <T w="b" size={13} c={C.dim} style={{ letterSpacing: 1 }}>
              {'FIB LEVELS' + (sel != null && draws[sel]?.k === 'fib' ? ' · THE PICKED FIB' : '')}
            </T>
            <TextInput
              value={fibTxt}
              onChangeText={setFibTxt}
              keyboardType="numbers-and-punctuation"
              autoFocus
              style={{ color: C.ink, borderWidth: 1, borderColor: C.ln2, borderRadius: 10, padding: 10, fontFamily: F.mono, fontSize: 14, backgroundColor: C.inp }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {FIBSETS.map(([nm, v]) => (
                <Pressable key={nm} onPress={() => setFibTxt(v)} style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, borderWidth: 1, borderColor: C.ln2 }}>
                  <T size={12} c={C.txt2}>
                    {nm}
                  </T>
                </Pressable>
              ))}
            </View>
            <T size={11.5} c={C.dim}>
              Numbers between commas: 1 is where you start the fib, 0 where you end it.
            </T>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 16 }}>
              <Pressable onPress={() => setFibOpen(false)} hitSlop={8}>
                <T size={14} c={C.dim}>
                  Cancel
                </T>
              </Pressable>
              <Pressable
                onPress={() => {
                  const L = [...new Set(fibTxt.split(/[,\s]+/).map(Number).filter((v) => fibTxt.trim() && isFinite(v) && Math.abs(v) <= 10))].sort((p, q) => p - q)
                  if (!L.length) return
                  if (sel != null && draws[sel]?.k === 'fib') saveDraws(draws.map((d, i) => (i === sel ? { ...d, lv: L } : d)))
                  else {
                    setFibLv(L)
                    void AsyncStorage.setItem('t7fibLv', L.join(',')).catch(() => {})
                  }
                  setFibOpen(false)
                }}
                hitSlop={8}
              >
                <T w="s" size={14} c={C.ac2}>
                  Save
                </T>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      {/* the folded column's tab, in the chart's bottom-left corner */}
      <Pressable
        onPress={() => setTools(!tools)}
        accessibilityLabel={tools ? 'Hide the drawing tools' : 'Show the drawing tools'}
        hitSlop={8}
        style={{
          position: 'absolute',
          left: DW,
          top: height - 26,
          width: 24,
          height: 24,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderLeftWidth: 0,
          borderColor: C.ln2,
          borderTopRightRadius: 6,
          borderBottomRightRadius: 6,
          backgroundColor: tools ? C.pn2 : C.pn3,
        }}
      >
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path d={tools ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} stroke={C.txt2} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {/* placing a drawing: what to tap next (a path ends with Done) */}
      {tl && (
        <View style={{ position: 'absolute', left: DW + 6, top: cross ? 24 : 6, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: C.glass, borderWidth: 1, borderColor: C.ln2 }}>
            <T size={11.5} c={C.ac2}>
              {tl[1].split(':')[0] + ': ' + (tl[2] === 1 ? 'tap the chart' : tl[2] === 0 ? 'tap each point' : 'point ' + (pend.length + 1) + ' of ' + tl[2])}
            </T>
          </View>
          {tl[2] === 0 && pend.length > 1 && (
            <Pressable
              onPress={() => {
                saveDraws([...draws, { k: 'path', p: pend, c: dcol }])
                setPend([])
                setTool(null)
              }}
              style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: C.ac }}
            >
              <T w="s" size={11.5} c={C.onAc}>
                Done
              </T>
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              setTool(null)
              setPend([])
            }}
            hitSlop={8}
            accessibilityLabel="Cancel"
          >
            <T size={12} c={C.dim}>
              Cancel
            </T>
          </Pressable>
        </View>
      )}
      {/* the zoom buttons: shown for 3 s after a touch (pinch and drag zoom too), reset among them */}
      {zb && !tl && (
        <View style={{ position: 'absolute', left: DW, width: PW, top: H - 44, flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
          {zb2('M5 12h14', () => { const n2 = Math.min(n, Math.round(vis * 1.4)); setView({ n: n2, off: Math.round(off - (n2 - vis) / 2) }) }, 'Zoom out')}
          {zb2('M12 5v14M5 12h14', () => { const n2 = Math.max(12, Math.round(vis / 1.4)); setView({ n: n2, off: Math.round(off + (vis - n2) / 2) }) }, 'Zoom in')}
          {zb2('M15 6l-6 6 6 6', () => setView({ n: vis, off: off + Math.max(1, Math.round(vis / 4)) }), 'Scroll back')}
          {zb2('M9 6l6 6-6 6', () => setView({ n: vis, off: off - Math.max(1, Math.round(vis / 4)) }), 'Scroll forward')}
          {zb2('M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5', () => setView({ n: null, off: 0 }), 'Reset the view')}
        </View>
      )}
      {/* the price scale: long-press it for its menu, double-tap it to fit again */}
      <Pressable
        onLongPress={() => setSmenu(true)}
        onPress={() => {
          const g = G0.current
          if (Date.now() - (g.axTap || 0) < 320) setSc({ ...sc, log: false, pct: false })
          g.axTap = Date.now()
        }}
        delayLongPress={350}
        accessibilityLabel="Price scale: hold for its menu"
        style={{ position: 'absolute', left: DW + PW, top: 0, width: AX, height: H }}
      />
      {smenu && (
        <View style={{ position: 'absolute', right: 6, top: 30, width: 236, borderRadius: 10, backgroundColor: C.pn, borderWidth: 1, borderColor: C.ln2, paddingVertical: 4 }}>
          {(
            [
              ['auto', 'Auto (fits data to screen)', !sc.log && !sc.pct],
              ['sep1', '', false],
              ['normal', 'Regular', !sc.log && !sc.pct],
              ['pct', 'Percent', sc.pct],
              ['log', 'Logarithmic', sc.log],
              ['sep2', '', false],
              ['inv', 'Invert scale', sc.inv],
              ['cd', 'Countdown to bar close', cdOn],
            ] as [string, string, boolean][]
          ).map(([kk, l, on]) =>
            kk.startsWith('sep') ? (
              <View key={kk} style={{ height: 1, backgroundColor: C.ln, marginVertical: 3 }} />
            ) : (
              <Pressable
                key={kk}
                onPress={() => {
                  if (kk === 'auto' || kk === 'normal') setSc({ ...sc, log: false, pct: false })
                  else if (kk === 'pct') setSc({ ...sc, pct: !sc.pct, log: false })
                  else if (kk === 'log') setSc({ ...sc, log: !sc.log, pct: false })
                  else if (kk === 'inv') setSc({ ...sc, inv: !sc.inv })
                  else if (kk === 'cd') setCdOn(!cdOn)
                  setSmenu(false)
                }}
                style={({ pressed }) => ({ paddingHorizontal: 12, paddingVertical: 9, backgroundColor: pressed ? C.pn3 : 'transparent' })}
              >
                <T size={13.5} c={on ? C.ink : C.txt2}>
                  {ck(on) + l}
                </T>
              </Pressable>
            ),
          )}
        </View>
      )}
      {/* Text: what the label says, asked once its place is tapped */}
      <Modal visible={!!txt} transparent animationType="fade" onRequestClose={() => setTxt(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.5)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: C.pn, borderRadius: 14, borderWidth: 1, borderColor: C.ln2, padding: 16, gap: 12 }}>
            <T w="b" size={15}>
              Text for the label
            </T>
            <TextInput
              value={txtV}
              onChangeText={setTxtV}
              maxLength={80}
              autoFocus
              placeholderTextColor={C.dim}
              placeholder="Your note"
              style={{ color: C.ink, borderWidth: 1, borderColor: C.ln2, borderRadius: 10, padding: 10, fontFamily: F.r, fontSize: 15, backgroundColor: C.inp }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 16 }}>
              <Pressable onPress={() => setTxt(null)} hitSlop={8}>
                <T size={14} c={C.dim}>
                  Cancel
                </T>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (txt && txtV.trim()) saveDraws([...draws, { k: 'text', p: [txt], c: dcol, t: txtV.trim() }])
                  setTxt(null)
                  setTxtV('')
                  setTool(null)
                }}
                hitSlop={8}
              >
                <T w="s" size={14} c={C.ac2}>
                  Place it
                </T>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      {smenu && <Pressable onPress={() => setSmenu(false)} style={{ position: 'absolute', left: 0, top: 0, width: DW + PW - 240, height: H }} />}
    </>
  )

  return (
    <View ref={shot} collapsable={false} onLayout={onL} style={{ height: total, backgroundColor: C.pn }}>
      {w > 0 && (
        <Svg width={w - DW} height={total} style={{ marginLeft: DW }}>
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
          {!hide && sel != null && draws[sel] && draws[sel].p.map(([t, v], i) => <Circle key={'sh' + i} cx={xt(t)} cy={y(v * k)} r={5} fill={C.bg} stroke={draws[sel].c || DCOL[0]} strokeWidth={2} />)}
          {tool && pend.map(([t, v], i) => <Circle key={'pp' + i} cx={xt(t)} cy={y(v * k)} r={4} fill={dcol} />)}
          {tool === 'path' && pend.length > 1 && <Path d={pend.map(([t, v], i) => (i ? 'L' : 'M') + xt(t) + ' ' + y(v * k)).join(' ')} stroke={dcol} strokeWidth={1.5} fill="none" />}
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
          {cdOn && now > 0 && step0 > 0 && step0 <= 604800 && (() => {
            let left = ts(data[n - 1]) + step0 - now / 1000
            if (left <= 0 || left > step0) left = step0 - ((now / 1000) % step0)
            const sx = Math.floor(left),
              dd2 = Math.floor(sx / 86400),
              hh = Math.floor((sx % 86400) / 3600),
              mm = Math.floor((sx % 3600) / 60),
              ss = sx % 60,
              p2 = (q: number) => String(q).padStart(2, '0')
            return (
              <SvgText x={PW + 7} y={y(last) + 20} fill={C.dim} fontSize={10} fontFamily={F.mono}>
                {dd2 ? dd2 + 'd ' + p2(hh) + 'h' : hh ? hh + ':' + p2(mm) + ':' + p2(ss) : p2(mm) + ':' + p2(ss)}
              </SvgText>
            )
          })()}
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
          <View {...pr.panHandlers} style={{ position: 'absolute', left: DW, top: 0, width: PW, height: H }} />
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
