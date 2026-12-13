// The Long Tail tools' pictures: the gecko (our own, components/icons.tsx GeckoParts) doing each tool's job.
// TailGauge = an odds dial drawn as a tapering tail with the gecko at its tip; Radar = new launches popping up round the
// gecko; Race = launchpads racing to their share still alive; ScanBars = a beam grading a wallet's swaps one by one.
// Moves are short (under a second) and run once; the radar sweep and a working scan are the only loops.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Image, Pressable, ScrollView, View } from 'react-native'
import Svg, { Circle, G, Path } from 'react-native-svg'
import { C } from '@/constants/theme'
import { GeckoParts } from '@/components/icons'
import { Dim, T } from '@/components/ui'
import { req } from '@/utils/api'
import { usd } from '@/utils/fmt'

export const GK = '#4bcc00',
  YL = '#f9d84a'
export const oddsCol = (p: number) => (p >= 30 ? C.gn : p >= 10 ? C.am : C.rd)

let still = false
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (still = v))
  .catch(() => {})

// a number that eases to its target (ease-out cubic), redrawn each frame on the JS thread
export function useTween(to: number, ms = 800, delay = 0) {
  const [v, setV] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    let raf = 0,
      t0 = 0
    const a = from.current
    const f = (now: number) => {
      if (still) {
        from.current = to
        setV(to)
        return
      }
      if (!t0) t0 = now + delay
      const k = Math.max(0, Math.min(1, (now - t0) / ms)),
        e = 1 - (1 - k) ** 3
      const x = a + (to - a) * e
      from.current = x
      setV(x)
      if (k < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to, ms, delay])
  return v
}

const gecko = (x: number, y: number, deg: number, s: number) => (
  <G transform={`translate(${x} ${y}) rotate(${deg}) scale(${s}) translate(-22 -10)`}>
    <GeckoParts />
  </G>
)

// the odds dial: a semicircle, filled to p% by a tail that tapers from a thin yellow tip to a thick green body
export function TailGauge({ p, size = 230, label }: { p: number; size?: number; label?: string }) {
  const f = useTween(Math.max(0, Math.min(100, p)) / 100, 900)
  const cx = size / 2,
    cy = size * 0.55,
    R = size * 0.4
  const pt = (q: number) => {
    const a = Math.PI * (1 - q)
    return [cx + R * Math.cos(a), cy - R * Math.sin(a)]
  }
  const segs = 28,
    n = Math.max(1, Math.round(segs * f))
  const tip = pt(f),
    a = Math.PI * (1 - f)
  const head = (Math.atan2(Math.cos(a), Math.sin(a)) * 180) / Math.PI
  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={size * 0.66}>
        <Path
          d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}`}
          stroke={C.pn3}
          strokeWidth={size * 0.065}
          strokeLinecap="round"
          fill="none"
        />
        {f > 0.004 &&
          Array.from({ length: n }, (_, i) => {
            const s0 = pt((f * i) / n),
              s1 = pt((f * (i + 1)) / n),
              w = 2.5 + (size * 0.06 * (i + 1)) / n
            return (
              <Path
                key={i}
                d={`M${s0[0]} ${s0[1]}L${s1[0]} ${s1[1]}`}
                stroke={i < n * 0.3 ? YL : GK}
                strokeWidth={w}
                strokeLinecap="round"
              />
            )
          })}
        {gecko(tip[0], tip[1], head, size / 150)}
      </Svg>
      <View style={{ position: 'absolute', top: size * 0.27, alignItems: 'center' }}>
        <T w="b" size={size * 0.17} c={C.ink}>
          {Math.round(f * 100)}%
        </T>
        {!!label && (
          <Dim size={11.5} style={{ marginTop: -2 }}>
            {label}
          </Dim>
        )}
      </View>
    </View>
  )
}

// a small dial for a card
export function MiniGauge({ p, size = 64 }: { p: number; size?: number }) {
  const f = useTween(Math.max(0, Math.min(100, p)) / 100, 700)
  const cx = size / 2,
    cy = size * 0.6,
    R = size * 0.4
  const e = [cx + R * Math.cos(Math.PI * (1 - f)), cy - R * Math.sin(Math.PI * (1 - f))]
  return (
    <View style={{ alignItems: 'center', height: size * 0.68 }}>
      <Svg width={size} height={size * 0.68}>
        <Path d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}`} stroke={C.pn3} strokeWidth={6} strokeLinecap="round" fill="none" />
        {f > 0.01 && (
          <Path
            d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${e[0]} ${e[1]}`}
            stroke={oddsCol(p)}
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
      <T w="b" size={13} style={{ position: 'absolute', top: size * 0.3 }}>
        {Math.round(f * 100)}%
      </T>
    </View>
  )
}

// the radar: a sweep turning round the gecko, each new launch popping up as a chip coloured by its odds
export type Blip = { m: string; s: string; p: number | null }
export function Radar({ blips, size = 300, onPick }: { blips: Blip[]; size?: number; onPick: (m: string) => void }) {
  const [spin] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still) return
    const l = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 3200, easing: Easing.linear, useNativeDriver: true }))
    l.start()
    return () => l.stop()
  }, [spin])
  const H = size * 0.72,
    cx = size / 2,
    cy = H / 2,
    R = H * 0.46
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })
  // spots spread round the rings (a fixed pattern, so a chip never jumps when the list refreshes)
  const spots = [
    [0.55, -2.3],
    [0.82, -0.6],
    [0.7, 0.9],
    [0.45, 2.5],
    [0.88, 2.0],
    [0.78, -1.5],
  ]
  return (
    <View style={{ width: size, height: H, alignSelf: 'center' }}>
      <Svg width={size} height={H} style={{ position: 'absolute' }}>
        {[0.36, 0.68, 1].map((r) => (
          <Circle key={r} cx={cx} cy={cy} r={R * r} stroke={C.ln2} fill="none" />
        ))}
      </Svg>
      <Animated.View style={{ position: 'absolute', left: cx - R, top: cy - R, width: R * 2, height: R * 2, transform: [{ rotate: rot }] }}>
        <Svg width={R * 2} height={R * 2}>
          <Path d={`M${R} ${R}L${R * 2} ${R}A${R} ${R} 0 0 0 ${R + R * 0.87} ${R - R * 0.5}Z`} fill={GK} opacity={0.16} />
          <Path d={`M${R} ${R}C${R * 1.35} ${R} ${R * 1.6} ${R * 1.06} ${R * 1.8} ${R * 1.1}S${R * 1.98} ${R * 1.06} ${R * 2} ${R}`} stroke={YL} strokeWidth={3} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
      <Svg width={size} height={H} style={{ position: 'absolute' }} pointerEvents="none">
        {gecko(cx, cy, -90, 1.35)}
      </Svg>
      {blips.slice(0, spots.length).map((b, i) => {
        const [r, a] = spots[i]
        return (
          <Pop key={b.m} delay={i * 180} style={{ position: 'absolute', left: cx + Math.cos(a) * R * r - 34, top: cy + Math.sin(a) * R * r - 13 }}>
            <Pressable
              onPress={() => onPick(b.m)}
              style={{
                width: 68,
                height: 26,
                borderRadius: 13,
                backgroundColor: C.pn2,
                borderWidth: 1.5,
                borderColor: b.p == null ? C.ln2 : oddsCol(b.p),
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T w="b" size={11} numberOfLines={1}>
                ${b.s.slice(0, 7)}
              </T>
            </Pressable>
          </Pop>
        )
      })}
    </View>
  )
}

// pops a child in: a small spring from 0.6 with a fade, once
export function Pop({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: any }) {
  const [v] = useState(() => new Animated.Value(still ? 1 : 0))
  useEffect(() => {
    if (still) return
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true })]).start()
  }, [v, delay])
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
      {children}
    </Animated.View>
  )
}

// the race: each launchpad's lane, the gecko running to its share still alive; the leader marked
export function Race({ rows }: { rows: { k: string; name: string; p: number; c: string }[] }) {
  const k = useTween(rows.length ? 1 : 0, 1000)
  const [w, setW] = useState(0)
  const mx = Math.max(1, ...rows.map((r) => r.p))
  return (
    <View style={{ gap: 12 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {rows.map((r, i) => {
        const lane = Math.max(0, w - 136),
          x = (lane * k * r.p) / mx
        return (
          <View key={r.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T w="s" size={12.5} style={{ width: 74 }} numberOfLines={1}>
              {r.name}
            </T>
            <View style={{ width: lane, height: 18 }}>
              <View style={{ position: 'absolute', left: 0, right: 0, top: 4, height: 10, borderRadius: 5, backgroundColor: C.pn3 }} />
              <View style={{ position: 'absolute', left: 0, width: x, top: 4, height: 10, borderRadius: 5, backgroundColor: r.c }} />
              <Svg width={36} height={18} style={{ position: 'absolute', left: Math.max(0, x - 22), top: 0 }}>
                {gecko(20, 9, 0, 0.62)}
              </Svg>
            </View>
            <T w="b" size={13} c={i ? C.ink : GK} style={{ width: 46, textAlign: 'right' }}>
              {(r.p * k).toFixed(1)}%
            </T>
          </View>
        )
      })}
    </View>
  )
}

// the scan: one bar a swap (its cost against the market the minute before), a beam crossing them; while the report
// is still being read the beam keeps sweeping, then it passes once and every bar it crosses takes its colour
export function ScanBars({ cost, working }: { cost: (number | null)[]; working: boolean }) {
  const [w, setW] = useState(0)
  const pass = useTween(working ? 0 : 1, working ? 1 : 1400)
  const [loop] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!working || still) return
    const l = Animated.loop(Animated.timing(loop, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }))
    l.start()
    return () => l.stop()
  }, [working, loop])
  const H = 96,
    list = cost.slice(-36),
    n = Math.max(list.length, 12),
    bw = w ? w / n : 0
  const beamX = working ? loop.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, w - 3)] }) : pass * Math.max(0, w - 3)
  return (
    <View style={{ height: H + 22 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: H, height: 1, backgroundColor: C.ln2 }} />
      {list.map((c, i) => {
        const h = c == null ? 6 : Math.min(H - 8, 8 + Math.abs(c) * 26),
          lit = !working && i / n < pass
        const col = c == null ? C.pn3 : c > 2 ? C.rd : c > 0.8 ? C.am : C.gn
        return (
          <View
            key={i}
            style={{ position: 'absolute', left: i * bw + 2, width: Math.max(2, bw - 4), top: H - h, height: h, borderRadius: 3, backgroundColor: lit ? col : C.pn3 }}
          />
        )
      })}
      <Animated.View style={{ position: 'absolute', top: 0, height: H, width: 3, backgroundColor: GK, transform: [{ translateX: beamX as any }] }}>
        <View style={{ position: 'absolute', right: 3, width: 16, top: 0, bottom: 0, backgroundColor: GK, opacity: 0.14 }} />
        <Svg width={30} height={20} style={{ position: 'absolute', left: -14, top: -16 }}>
          {gecko(15, 10, 90, 0.7)}
        </Svg>
      </Animated.View>
      <Dim size={11} style={{ position: 'absolute', top: H + 6 }}>
        {working ? 'Reading its swaps…' : 'Oldest to newest · green under 0.8%, amber to 2%, red over'}
      </Dim>
    </View>
  )
}

export const grade = (pct: number | null | undefined) =>
  pct == null ? null : pct < 0.5 ? ['A', C.gn] : pct < 1 ? ['B', C.gn] : pct < 2 ? ['C', C.am] : pct < 4 ? ['D', C.am] : ['F', C.rd]

// known traders (KOLs and named wallets, from the bot's leaderboard), as cards to tap
type Known = [string, string, string | null, number | null, number | null]
export function KnownTraders({ on, onPick }: { on?: string | null; onPick: (w: string, name: string) => void }) {
  const q = useQuery({
    queryKey: ['known'],
    queryFn: () => req<{ k: Known[] }>('/leaderboard?part=known').then((r) => r.k || []),
    staleTime: 600000,
  })
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 8 }}>
      {(q.data || []).slice(0, 24).map(([w, n, x, pnl], i) => (
        <Pop key={w} delay={Math.min(i, 6) * 60}>
          <Pressable
            onPress={() => onPick(w, n)}
            style={({ pressed }) => ({
              width: 112,
              padding: 10,
              gap: 6,
              borderRadius: 16,
              backgroundColor: C.pn,
              borderWidth: on === w ? 2 : 1,
              borderColor: on === w ? GK : C.ln2,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            <Face x={x} n={n} />
            <T w="b" size={13} numberOfLines={1}>
              {n}
            </T>
            {pnl != null && (
              <Dim size={11} numberOfLines={1}>
                P&L <T size={11} w="s" c={pnl >= 0 ? C.gn : C.rd}>{(pnl >= 0 ? '+' : '-') + usd(Math.abs(pnl))}</T>
              </Dim>
            )}
          </Pressable>
        </Pop>
      ))}
    </ScrollView>
  )
}

function Face({ x, n }: { x: string | null; n: string }) {
  const [bad, setBad] = useState(false)
  const hue = [...n].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360
  return (
    <View
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        overflow: 'hidden',
        backgroundColor: `hsl(${hue} 45% 32%)`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {x && !bad ? (
        <Image source={{ uri: 'https://unavatar.io/x/' + encodeURIComponent(x) }} style={{ width: 38, height: 38 }} onError={() => setBad(true)} />
      ) : (
        <T w="b" size={16}>
          {n.slice(0, 1).toUpperCase()}
        </T>
      )}
    </View>
  )
}
