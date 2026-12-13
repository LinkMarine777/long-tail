// The site's loading motion, as terminal7.xyz's: THE LIGHT (halo.js's colours running along a line while something loads), rows that
// rise in one after another when a list arrives (coinlist.js's cascade), and a glow round a panel while it works (the brain reading).
// Off when the phone asks for reduced motion.
import { ReactNode, useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, View, ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { C } from '@/constants/theme'

export const LIGHT = ['#4a7aff', '#6a72ff', '#9a6bff', '#ff8fa3', '#ffb84a']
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

// a soft glow round a panel while it works, with the light along its top
export function Halo({ on, children, r = 16 }: { on: boolean; children: ReactNode; r?: number }) {
  const [p] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!on || still) return
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(p, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(p, { toValue: 0, duration: 700, useNativeDriver: true }),
      ]),
    )
    a.start()
    return () => a.stop()
  }, [on, p])
  return (
    <View>
      {on && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            inset: -3,
            borderRadius: r + 3,
            borderWidth: 2,
            borderColor: '#9a6bff',
            opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.8] }),
          }}
        />
      )}
      {children}
      {on && <Light h={2} style={{ position: 'absolute', left: 10, right: 10, top: 0 }} />}
    </View>
  )
}
