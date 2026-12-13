// The chart, drawn natively (react-native-svg) the way the Degen Emulator's chart looks: a price line with an area fading to nothing
// (or candles), volume bars along the bottom, the leverage that would be liquidated at each price as bars from the right edge
// (red above the price, green below), a dashed line at the price with its tag, the price scale on the right in mono.
import { memo, useState } from 'react'
import { LayoutChangeEvent, View } from 'react-native'
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg'
import { C, F } from '@/constants/theme'
import { T } from '@/components/ui'
import { Candle } from '@/utils/api'
import { px, usd } from '@/utils/fmt'

const tm = (t: number) => {
  const d = new Date(t * 1000)
  return (d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + (d.getHours() < 12 ? ' AM' : ' PM')
}

export const PriceChart = memo(function PriceChart({
  data,
  height = 300,
  mode = 'line',
  liq,
  heat = 'liq',
  ind = [],
  mc = false,
}: {
  data: Candle[]
  height?: number
  mode?: 'line' | 'candle'
  liq?: [number, number, string, number][]
  heat?: 'liq' | 'vol' | 'off'
  ind?: string[]
  mc?: boolean
}) {
  const [w, setW] = useState(0)
  const onL = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)
  if (!data.length)
    return (
      <View onLayout={onL} style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <T c={C.dim}>No price history on this timeframe yet</T>
      </View>
    )
  const AX = 62, // price scale
    TB = 22, // time labels
    PW = Math.max(10, w - AX),
    VH = Math.round((height - TB) * 0.2),
    H = height - TB
  let lo = Infinity,
    hi = -Infinity
  for (const c of data) {
    lo = Math.min(lo, mode === 'line' ? c[4] : c[3])
    hi = Math.max(hi, mode === 'line' ? c[4] : c[2])
  }
  // widen to the liquidation levels within 5% of the price, as the Degen chart does
  const lastC = data[data.length - 1][4]
  for (const l of heat === 'liq' ? liq || [] : [])
    if (Math.abs(l[0] / lastC - 1) < 0.05) {
      lo = Math.min(lo, l[0])
      hi = Math.max(hi, l[0])
    }
  const pad = (hi - lo) * 0.12 || hi * 0.01 || 1e-9
  lo -= pad
  hi += pad
  const y = (v: number) => 8 + (H - 16) * (1 - (v - lo) / (hi - lo))
  const n = data.length,
    cw = PW / n,
    X = (i: number) => i * cw + cw / 2
  const vmax = Math.max(...data.map((c) => c[5]), 1e-9)
  const last = data[n - 1][4]
  // price scale: 6 round steps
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
  // liquidation levels: bars from the price scale's edge, longest = 34% of the plot
  const lv = heat === 'liq' ? (liq || []).filter((l) => l[0] > lo && l[0] < hi) : []
  const lmax = Math.max(...lv.map((l) => l[1]), 1)
  const ac = C.line
  // indicators (as the chart's fx menu): EMA 9 / 21, Bollinger bands 20 / 2
  const cl = data.map((c) => c[4])
  const ema = (k: number) => {
    const a = 2 / (k + 1),
      o: number[] = []
    cl.forEach((v, i) => o.push(i ? v * a + o[i - 1] * (1 - a) : v))
    return o
  }
  const pathOf = (vs: (number | null)[]) =>
    vs
      .map((v, i) => (v == null ? '' : (i && vs[i - 1] != null ? 'L' : 'M') + X(i).toFixed(1) + ' ' + y(v).toFixed(1)))
      .join(' ')
  const lines: [string, string][] = []
  if (ind.includes('ema9')) lines.push([pathOf(ema(9)), '#ffc23d'])
  if (ind.includes('ema21')) lines.push([pathOf(ema(21)), '#a78bfa'])
  if (ind.includes('bb')) {
    const up: (number | null)[] = [],
      dn: (number | null)[] = [],
      md: (number | null)[] = []
    cl.forEach((_, i) => {
      if (i < 19) {
        up.push(null)
        dn.push(null)
        md.push(null)
        return
      }
      const w2 = cl.slice(i - 19, i + 1),
        m = w2.reduce((t, x) => t + x, 0) / 20,
        sd = Math.sqrt(w2.reduce((t, x) => t + (x - m) ** 2, 0) / 20)
      up.push(m + 2 * sd)
      dn.push(m - 2 * sd)
      md.push(m)
    })
    lines.push([pathOf(up), '#38bdf8'], [pathOf(md), 'rgba(56,189,248,.5)'], [pathOf(dn), '#38bdf8'])
  }
  // traded volume as heat: each candle's volume spread over its high-low range
  const dens = data.map((c) => c[5] / Math.max(1e-12, c[2] - c[3]))
  const dmax = Math.max(...dens, 1e-12)
  return (
    <View onLayout={onL} style={{ height }}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id="ar" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={ac} stopOpacity={C.dark ? 0.42 : 0.28} />
              <Stop offset="1" stopColor={ac} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {ticks.map((t, i) => (
            <Line
              key={'g' + i}
              x1={0}
              x2={PW}
              y1={y(t)}
              y2={y(t)}
              stroke={C.ln2}
              strokeWidth={1}
              strokeDasharray="2 5"
              opacity={0.8}
            />
          ))}
          {/* volume along the bottom: up candles blue, down grey */}
          {data.map((c, i) => {
            const vh = (c[5] / vmax) * VH
            return (
              <Rect
                key={'v' + i}
                x={X(i) - Math.max(0.6, cw * 0.32)}
                y={H - vh}
                width={Math.max(1.2, cw * 0.64)}
                height={vh}
                fill={c[4] >= c[1] ? C.volUp : C.vol}
              />
            )
          })}
          {heat === 'vol' &&
            data.map((c, i) => (
              <Rect
                key={'h' + i}
                x={X(i) - cw / 2}
                y={y(c[2])}
                width={cw + 0.5}
                height={Math.max(1, y(c[3]) - y(c[2]))}
                fill="#9a6bff"
                opacity={0.08 + 0.55 * Math.sqrt(dens[i] / dmax)}
              />
            ))}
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
                  <Rect
                    x={X(i) - Math.max(0.6, cw * 0.34)}
                    y={top}
                    width={Math.max(1.2, cw * 0.68)}
                    height={bh}
                    fill={col}
                  />
                </G>
              )
            })
          )}
          {lines.map(([d, c], i) => (
            <Path key={'i' + i} d={d} stroke={c} strokeWidth={1.4} fill="none" />
          ))}
          {lv.map((l, i) => {
            const len = (l[1] / lmax) * PW * 0.34,
              col = l[0] > last ? C.rd : C.gn
            return (
              <G key={'l' + i}>
                <Rect x={PW - len} y={y(l[0]) - 3} width={len} height={6} fill={col} opacity={0.32} />
                <Rect x={PW - 3} y={y(l[0]) - 3} width={3} height={6} fill={col} />
              </G>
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
              <SvgText
                key={f}
                x={X(i)}
                y={height - 6}
                fill={C.dim}
                fontSize={11}
                fontFamily={F.mono}
                textAnchor="middle"
              >
                {tm(data[i][0] > 1e12 ? data[i][0] / 1000 : data[i][0])}
              </SvgText>
            )
          })}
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
    .map(
      (p, i) =>
        (i ? 'L' : 'M') +
        ((i * w) / (v.length - 1)).toFixed(1) +
        ' ' +
        (h - 2 - ((p - lo) / (hi - lo || 1)) * (h - 4)).toFixed(1),
    )
    .join(' ')
  return (
    <Svg width={w} height={h}>
      <Path d={d} stroke={col} strokeWidth={1.5} fill="none" />
    </Svg>
  )
}
