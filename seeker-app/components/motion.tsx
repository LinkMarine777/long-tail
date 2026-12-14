// The site's loading motion, as terminal7.xyz's: THE LIGHT (halo.js's colours running along a line while something loads), rows that
// rise in one after another when a list arrives (coinlist.js's cascade), and a glow round a panel while it works (the brain reading).
// Off when the phone asks for reduced motion.
import { ReactNode, useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, View, ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { C } from '@/constants/theme'
import { Gecko } from '@/components/icons'

const ARect = Animated.createAnimatedComponent(Rect)

// the light's colours come from the skin (C.art.light: the gecko skin's greens running into its yellow tail; T7's blue -> amber)
let still = false
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (still = v))
  .catch(() => {})

// a light running along a line, over and over
export function Light({ h = 2, style }: { h?: number; style?: ViewStyle }) {
  const [w, setW] = useState(0)
  const [x] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still || !w) return
    const a = Animated.loop(Animated.timing(x, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }))
    a.start()
    return () => a.stop()
  }, [w, x])
  const seg = Math.max(60, w * 0.45)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: h, overflow: 'hidden', borderRadius: h, backgroundColor: C.pn3 }, style]}>
      {w > 0 && (
        <Animated.View style={{ width: seg, height: h, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-seg, w] }) }] }}>
          <Svg width={seg} height={h}>
            <Defs>
              <LinearGradient id="lt" x1="0" y1="0" x2="1" y2="0">
                {[
                  <Stop key="z" offset="0" stopColor={C.art.light[0]} stopOpacity={0} />,
                  ...C.art.light.map((c, i) => <Stop key={c} offset={String(0.15 + (i / (C.art.light.length - 1)) * 0.8)} stopColor={c} />),
                ]}
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={seg} height={h} fill="url(#lt)" />
          </Svg>
        </Animated.View>
      )}
    </View>
  )
}

// the gecko's two steps, swapped fast while it runs (diagonal legs together); w = its length
export function Trot({ w = 26, ms = 220 }: { w?: number; ms?: number }) {
  const [s] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still) return
    const a = Animated.loop(Animated.timing(s, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }))
    a.start()
    return () => a.stop()
  }, [s, ms])
  const A = s.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [1, 1, 0, 0] })
  const B = s.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0, 0, 1, 1] })
  return (
    <View style={{ width: w, height: w / 2 }}>
      <Animated.View style={{ position: 'absolute', opacity: A }}>
        <Gecko w={w} pose="a" />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', opacity: B }}>
        <Gecko w={w} pose="b" />
      </Animated.View>
    </View>
  )
}

// the loader: the small gecko scurrying along a line, the light trailing behind it, then back the other way
export function GeckoRun({ style, gw = 26 }: { style?: ViewStyle; gw?: number }) {
  const [w, setW] = useState(0)
  const [t] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still || !w) return
    const a = Animated.loop(Animated.timing(t, { toValue: 1, duration: 3300, easing: Easing.linear, useNativeDriver: true }))
    a.start()
    return () => a.stop()
  }, [w, t])
  const run = Math.max(0, w - gw)
  const seg = Math.max(50, w * 0.4)
  // there (0 -> 0.45), a short stop, back (0.5 -> 0.95), a short stop; eased in and out each way
  const ins: number[] = [],
    xs: number[] = []
  const N = 12
  for (let i = 0; i <= N; i++) {
    const k = i / N,
      e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
    ins.push(0.45 * k)
    xs.push(run * e)
  }
  for (let i = 0; i <= N; i++) {
    const k = i / N,
      e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
    ins.push(0.5 + 0.45 * k)
    xs.push(run * (1 - e))
  }
  ins.push(1)
  xs.push(0)
  const gx = t.interpolate({ inputRange: ins, outputRange: xs })
  // it faces the way it runs (turning in each stop)
  const dir = t.interpolate({ inputRange: [0, 0.47, 0.4701, 0.97, 0.9701, 1], outputRange: [1, 1, -1, -1, 1, 1] })
  const off = t.interpolate({ inputRange: [0, 0.47, 0.4701, 0.97, 0.9701, 1], outputRange: [-seg, -seg, 0, 0, -seg, -seg] })
  // the light shows while it runs, fading in the stops
  const lit = t.interpolate({ inputRange: [0, 0.05, 0.42, 0.5, 0.55, 0.92, 1], outputRange: [0.2, 1, 1, 0.2, 1, 1, 0.2] })
  return (
    <View
      accessibilityLabel="Loading"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[{ height: gw / 2 + 6, justifyContent: 'flex-end', marginVertical: 18, marginHorizontal: 30 }, style]}
    >
      <View style={{ height: 2, borderRadius: 2, backgroundColor: C.pn3, overflow: 'hidden' }}>
        {w > 0 && !still && (
          <Animated.View
            style={{
              position: 'absolute',
              width: seg,
              height: 2,
              opacity: lit,
              transform: [{ translateX: Animated.add(Animated.add(gx, gw / 2), off) }, { scaleX: dir }],
            }}
          >
            <Svg width={seg} height={2}>
              <Defs>
                <LinearGradient id="gr" x1="0" y1="0" x2="1" y2="0">
                  {[
                    <Stop key="z" offset="0" stopColor={C.art.light[0]} stopOpacity={0} />,
                    ...C.art.light.map((c, i) => <Stop key={c} offset={String(0.15 + (i / (C.art.light.length - 1)) * 0.85)} stopColor={c} />),
                  ]}
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={seg} height={2} fill="url(#gr)" />
            </Svg>
          </Animated.View>
        )}
      </View>
      {w > 0 && (
        <Animated.View style={{ position: 'absolute', left: 0, bottom: 3, transform: [{ translateX: still ? run / 2 : gx }, { scaleX: still ? 1 : dir }] }}>
          <Trot w={gw} />
        </Animated.View>
      )}
    </View>
  )
}

// a row that rises in, i-th of its list
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: ViewStyle }) {
  const [v] = useState(() => new Animated.Value(still ? 1 : 0))
  useEffect(() => {
    if (still) return
    Animated.timing(v, { toValue: 1, duration: 360, delay: Math.min(i, 12) * 45, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true }).start()
  }, [i, v])
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  )
}

// one light running round a panel's outline while it works (terminal7.xyz's halo.js: a bright head with a fading tail),
// with the small gecko running at its head
const PIECES = 14
// a point on a rounded rectangle's outline at distance d from the top edge's start, clockwise, and the way it heads
function rr(d: number, x0: number, y0: number, W: number, H: number, R: number): [number, number, number] {
  const a = W - 2 * R,
    b = H - 2 * R,
    q = (Math.PI * R) / 2
  const seg = [a, q, b, q, a, q, b, q]
  let i = 0
  while (i < 7 && d > seg[i]) d -= seg[i++]
  const arc = (cx: number, cy: number, a0: number) => {
    const t = a0 + d / R
    return [cx + R * Math.cos(t), cy + R * Math.sin(t), ((t + Math.PI / 2) * 180) / Math.PI] as [number, number, number]
  }
  switch (i) {
    case 0: return [x0 + R + d, y0, 0]
    case 1: return arc(x0 + W - R, y0 + R, -Math.PI / 2)
    case 2: return [x0 + W, y0 + R + d, 90]
    case 3: return arc(x0 + W - R, y0 + H - R, 0)
    case 4: return [x0 + W - R - d, y0 + H, 180]
    case 5: return arc(x0 + R, y0 + H - R, Math.PI / 2)
    case 6: return [x0, y0 + H - R - d, 270]
    default: return arc(x0 + R, y0 + R, Math.PI)
  }
}
export function Halo({ on, children, r = 16 }: { on: boolean; children: ReactNode; r?: number }) {
  const [sz, setSz] = useState<[number, number]>([0, 0])
  const [o] = useState(() => new Animated.Value(0))
  const [w, h] = sz
  const per = w && h ? 2 * (w + h - 4 * r) + 2 * Math.PI * r : 0
  useEffect(() => {
    if (!on || still || !per) return
    o.setValue(0)
    const a = Animated.loop(Animated.timing(o, { toValue: -per, duration: 3200, easing: Easing.linear, useNativeDriver: false }))
    a.start()
    return () => a.stop()
  }, [on, o, per])
  const head = per * 0.05,
    tail = per * 0.28
  // the gecko rides just ahead of the light's head; its place sampled round the outline (split where it wraps)
  const gk = useMemo(() => {
    if (!per) return null
    const lead = tail + head + 4
    const ins: number[] = [],
      xs: number[] = [],
      ys: number[] = [],
      rs: number[] = []
    const wrap = (per - lead) / per
    const pts = Array.from({ length: 121 }, (_, i) => i / 120)
    pts.push(wrap - 1e-5, wrap)
    pts.sort((p1, p2) => p1 - p2)
    let last = -1
    for (const g of pts) {
      if (g <= last || g < 0 || g > 1) continue
      last = g
      let d = g * per + lead
      if (d >= per) d -= per
      const [x, y, deg] = rr(d, 1, 1, w + 2, h + 2, r + 1)
      ins.push(g)
      xs.push(x - 2)
      ys.push(y - 2)
      rs.push(deg)
    }
    const k = Animated.multiply(o, -1 / per)
    return {
      x: k.interpolate({ inputRange: ins, outputRange: xs }),
      y: k.interpolate({ inputRange: ins, outputRange: ys }),
      r: k.interpolate({ inputRange: ins, outputRange: rs.map((v) => v + 'deg') }),
    }
  }, [per, w, h, r, o, tail, head])
  return (
    <View onLayout={(e) => setSz([e.nativeEvent.layout.width, e.nativeEvent.layout.height])}>
      {children}
      {on && per > 0 && (
        <Svg pointerEvents="none" width={w + 4} height={h + 4} style={{ position: 'absolute', left: -2, top: -2 }}>
          <Rect x={1} y={1} width={w + 2} height={h + 2} rx={r + 1} fill="none" stroke={C.ln2} strokeWidth={1} />
          {Array.from({ length: PIECES }, (_, i) => {
            // piece 0 is the far end of the tail, the last the head (in front, the way it runs)
            const f = (i + 1) / PIECES,
              len = i === PIECES - 1 ? head : tail / PIECES + 2
            const start = i === PIECES - 1 ? tail : tail * f - tail / PIECES
            return (
              <ARect
                key={i}
                x={1}
                y={1}
                width={w + 2}
                height={h + 2}
                rx={r + 1}
                fill="none"
                stroke={C.art.light[Math.min(C.art.light.length - 1, Math.floor(f * C.art.light.length))]}
                strokeOpacity={0.15 + 0.85 * f * f}
                strokeWidth={i === PIECES - 1 ? 2.5 : 2}
                strokeLinecap="round"
                strokeDasharray={[len, per - len]}
                strokeDashoffset={Animated.add(o, -start) as any}
              />
            )
          })}
        </Svg>
      )}
      {on && per > 0 && !still && gk && (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: -11, top: -5.5, transform: [{ translateX: gk.x }, { translateY: gk.y }, { rotate: gk.r }] }}
        >
          <Trot w={22} />
        </Animated.View>
      )}
    </View>
  )
}
