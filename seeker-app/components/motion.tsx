// The site's loading motion, as terminal7.xyz's: THE LIGHT (halo.js's colours running along a line while something loads), rows that
// rise in one after another when a list arrives (coinlist.js's cascade), and a glow round a panel while it works (the brain reading).
// Off when the phone asks for reduced motion.
import { ReactNode, useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, View, ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { C } from '@/constants/theme'

const ARect = Animated.createAnimatedComponent(Rect)

// the Long Tail edition's light: CoinGecko's greens running into the gecko's yellow tail (terminal7.xyz's own is blue -> amber)
export const LIGHT = ['#1f7a3a', '#3fae2a', '#8dc63f', '#c5f15c', '#f9d84a']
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
                  <Stop key="z" offset="0" stopColor={LIGHT[0]} stopOpacity={0} />,
                  ...LIGHT.map((c, i) => <Stop key={c} offset={String(0.15 + (i / (LIGHT.length - 1)) * 0.8)} stopColor={c} />),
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

// one light running round a panel's outline while it works (terminal7.xyz's halo.js: a bright head with a fading tail)
const PIECES = 14
export function Halo({ on, children, r = 16 }: { on: boolean; children: ReactNode; r?: number }) {
  const [sz, setSz] = useState<[number, number]>([0, 0])
  const [o] = useState(() => new Animated.Value(0))
  const [w, h] = sz
  const per = w && h ? 2 * (w + h - 4 * r) + 2 * Math.PI * r : 0
  useEffect(() => {
    if (!on || still || !per) return
    o.setValue(0)
    const a = Animated.loop(Animated.timing(o, { toValue: -per, duration: 2200, easing: Easing.linear, useNativeDriver: false }))
    a.start()
    return () => a.stop()
  }, [on, o, per])
  const head = per * 0.06,
    tail = per * 0.3
  return (
    <View onLayout={(e) => setSz([e.nativeEvent.layout.width, e.nativeEvent.layout.height])}>
      {children}
      {on && per > 0 && (
        <Svg pointerEvents="none" width={w + 4} height={h + 4} style={{ position: 'absolute', left: -2, top: -2 }}>
          <Rect x={1} y={1} width={w + 2} height={h + 2} rx={r + 1} fill="none" stroke={C.ln2} strokeWidth={1} />
          {Array.from({ length: PIECES }, (_, i) => {
            // piece 0 is the far end of the tail, the last the head
            const f = (i + 1) / PIECES,
              len = i === PIECES - 1 ? head : tail / PIECES + 2
            const start = tail * (1 - f)
            return (
              <ARect
                key={i}
                x={1}
                y={1}
                width={w + 2}
                height={h + 2}
                rx={r + 1}
                fill="none"
                stroke={LIGHT[Math.min(LIGHT.length - 1, Math.floor(f * LIGHT.length))]}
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
    </View>
  )
}
