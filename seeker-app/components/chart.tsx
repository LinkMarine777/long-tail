// A candle chart with volume, drawn natively (react-native-svg) from Jupiter's candles.
import { useState } from 'react'
import { LayoutChangeEvent, Text, View } from 'react-native'
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg'
import { C } from '@/constants/theme'
import { Candle } from '@/utils/api'
import { px } from '@/utils/fmt'

export function CandleChart({
  data,
  height = 240,
  marks,
}: {
  data: Candle[]
  height?: number
  marks?: { p: number; c: string; t: string }[]
}) {
  const [w, setW] = useState(0)
  const onL = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)
  if (!data.length)
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.dim }}>No candles yet</Text>
      </View>
    )
  const R = 62,
    VH = Math.round(height * 0.18),
    H = height - VH - 6,
    cw = Math.max(1, (w - R) / data.length)
  let lo = Math.min(...data.map((c) => c[3])),
    hi = Math.max(...data.map((c) => c[2]))
  for (const m of marks || []) {
    if (m.p > lo * 0.7 && m.p < hi * 1.3) {
      lo = Math.min(lo, m.p)
      hi = Math.max(hi, m.p)
    }
  }
  if (hi <= lo) hi = lo * 1.01 + 1e-12
  const y = (v: number) => 4 + (H - 8) * (1 - (v - lo) / (hi - lo))
  const vmax = Math.max(...data.map((c) => c[5]), 1e-9)
  const last = data[data.length - 1][4]
  const ticks = [hi, (hi + lo) / 2, lo]
  return (
    <View onLayout={onL} style={{ height }}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {ticks.map((t, i) => (
            <Line key={'g' + i} x1={0} x2={w - R} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={1} />
          ))}
          {ticks.map((t, i) => (
            <SvgText key={'t' + i} x={w - R + 4} y={y(t) + 4} fill={C.dim} fontSize={10}>
              {px(t)}
            </SvgText>
          ))}
          {data.map((c, i) => {
            const up = c[4] >= c[1],
              col = up ? C.green : C.red,
              x = i * cw + cw / 2
            const top = y(Math.max(c[1], c[4])),
              bh = Math.max(1, Math.abs(y(c[1]) - y(c[4])))
            const vh = (c[5] / vmax) * VH
            return (
              <G key={i}>
                <Line x1={x} x2={x} y1={y(c[2])} y2={y(c[3])} stroke={col} strokeWidth={1} />
                <Rect x={x - Math.max(0.5, cw * 0.35)} y={top} width={Math.max(1, cw * 0.7)} height={bh} fill={col} />
                <Rect
                  x={x - Math.max(0.5, cw * 0.35)}
                  y={height - vh}
                  width={Math.max(1, cw * 0.7)}
                  height={vh}
                  fill={col}
                  opacity={0.35}
                />
              </G>
            )
          })}
          {(marks || [])
            .filter((m) => m.p >= lo && m.p <= hi)
            .map((m, i) => (
              <G key={'m' + i}>
                <Line x1={0} x2={w - R} y1={y(m.p)} y2={y(m.p)} stroke={m.c} strokeWidth={1} strokeDasharray="4 4" />
                <SvgText x={4} y={y(m.p) - 3} fill={m.c} fontSize={10}>
                  {m.t}
                </SvgText>
              </G>
            ))}
          <Rect x={w - R} y={y(last) - 8} width={R} height={16} rx={3} fill={C.blue} />
          <SvgText x={w - R + 4} y={y(last) + 4} fill="#fff" fontSize={10} fontWeight="bold">
            {px(last)}
          </SvgText>
        </Svg>
      )}
    </View>
  )
}

export function Spark({ v, w = 70, h = 24 }: { v: number[]; w?: number; h?: number }) {
  if (v.length < 2) return <View style={{ width: w, height: h }} />
  const lo = Math.min(...v),
    hi = Math.max(...v) || lo + 1,
    col = v[v.length - 1] >= v[0] ? C.green : C.red
  return (
    <Svg width={w} height={h}>
      {v.slice(1).map((p, i) => (
        <Line
          key={i}
          x1={(i * w) / (v.length - 1)}
          x2={((i + 1) * w) / (v.length - 1)}
          y1={h - ((v[i] - lo) / (hi - lo || 1)) * h}
          y2={h - ((p - lo) / (hi - lo || 1)) * h}
          stroke={col}
          strokeWidth={1.5}
        />
      ))}
    </Svg>
  )
}
