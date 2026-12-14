// The loading screen, 1.4 s, picking up from the phone's launch screen (the T7 letters alone, the same size and place): the gecko (our own drawing, not CoinGecko's mascot) darts in from a random edge on a new
// curve every launch, its tail streaming behind it (0.7 s); it stops on the T7 mark, its tail becoming the dash (0.25 s);
// then the mark glides up into the header's place (0.45 s) as the app shows through. Every move runs on the native
// driver (transforms and opacity only), so it stays smooth while the app loads behind it. A tap skips it; reduce
// motion shows the mark and fades.
import { useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gecko, T7Mark } from '@/components/icons'

const BG = '#060d09',
  MH = 54, // the mark's height in the middle of the screen
  MW = MH * (70 / 42),
  HH = 25, // the header's mark (components/header.tsx)
  GW = 58,
  GH = GW / 2,
  N = 32, // points sampled along the curve
  DOTS = 30, // tail pieces streaming behind the gecko (close enough to read as one tapering line)
  LAG = 0.011

export function Splash({ onDone }: { onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions()
  const ins = useSafeAreaInsets()
  const [run] = useState(() => new Animated.Value(0))
  const [step] = useState(() => new Animated.Value(0))
  const [land] = useState(() => new Animated.Value(0))
  const [fly] = useState(() => new Animated.Value(0))

  // the mark sits in the middle; the gecko lands where the mark's own gecko sits (its tail is the dash under the 7)
  const mx = W / 2 - MW / 2,
    my = H / 2 - MH / 2
  const k = MH / 42
  const end = [mx + (43 + 0.64 * 20) * k, my + (29.6 + 0.64 * 10) * k] // the centre of the mark's own gecko
  const gs = (0.64 * 40 * k) / GW // the runner shrinks to that gecko's size as it lands
  const [rnd] = useState(() => [Math.random(), Math.random(), Math.random(), Math.random()])
  const path = useMemo(() => {
    const r = rnd[0],
      side = Math.floor(rnd[1] * 4)
    const P0 = [
      [-40, H * (0.15 + 0.7 * r)],
      [W + 40, H * (0.15 + 0.7 * r)],
      [W * (0.1 + 0.8 * r), -40],
      [W * (0.1 + 0.8 * r), H + 40],
    ][side]
    const P3 = end
    // the last stretch comes in level from the left, so the trailing tail lies along the dash as it arrives
    const P2 = [P3[0] - W * 0.32, P3[1]]
    const P1 = [W * (0.2 + 0.6 * rnd[2]), H * (0.2 + 0.6 * rnd[3])]
    const bz = (t: number, i: number) =>
      (1 - t) ** 3 * P0[i] + 3 * (1 - t) ** 2 * t * P1[i] + 3 * (1 - t) * t * t * P2[i] + t ** 3 * P3[i]
    const ts = Array.from({ length: N + 1 }, (_, i) => i / N)
    const xs = ts.map((t) => bz(t, 0)),
      ys = ts.map((t) => bz(t, 1))
    let prev = 0
    const rs = ts.map((t) => {
      const a = (Math.atan2(bz(Math.min(1, t + 0.01), 1) - bz(t, 1), bz(Math.min(1, t + 0.01), 0) - bz(t, 0)) * 180) / Math.PI
      let d = a - prev
      while (d > 180) d -= 360
      while (d < -180) d += 360
      prev = t === 0 ? a : prev + d
      return prev
    })
    rs[N] = 0
    return { ts, xs, ys, rs: rs.map((v) => v + 'deg') }
    // a new curve each launch only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let live = true
    const legs = Animated.loop(Animated.timing(step, { toValue: 1, duration: 120, easing: Easing.linear, useNativeDriver: true }))
    const out = () =>
      Animated.sequence([
        Animated.timing(land, { toValue: 1, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(fly, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start(() => live && onDone())
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live) return
      if (still) {
        run.setValue(1)
        land.setValue(1)
        return Animated.timing(fly, { toValue: 1, duration: 300, useNativeDriver: true }).start(() => live && onDone())
      }
      legs.start()
      Animated.timing(run, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
        legs.stop()
        if (live) out()
      })
    })
    return () => {
      live = false
      legs.stop()
    }
    // one run per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const at = (lag: number, arr: any[]) =>
    run.interpolate({ inputRange: path.ts.map((t) => t + lag), outputRange: arr, extrapolate: 'clamp' })
  // the glide into the header: the mark's centre moves to the header mark's centre and shrinks to its size
  const hx = 12 + 24 + 10 + (HH * (70 / 42)) / 2,
    hy = ins.top + 29
  const dx = fly.interpolate({ inputRange: [0, 1], outputRange: [0, hx - W / 2] })
  const dy = fly.interpolate({ inputRange: [0, 1], outputRange: [0, hy - H / 2] })
  const sc = fly.interpolate({ inputRange: [0, 1], outputRange: [1, HH / MH] })
  const pop = land.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.06, 1] })
  const bg = fly.interpolate({ inputRange: [0, 0.15, 1], outputRange: [1, 1, 0] })
  // the flying mark hands over to the header's own mark as it arrives, so there is never a double
  const markOp = fly.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] })
  const runner = land.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0] })
  const a = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] })
  const b = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] })

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 100 }]} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BG, opacity: bg }]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onDone} accessibilityLabel="Skip">
        {/* the tail streaming behind: pieces that follow the same curve a little later, thin and yellow at the tip */}
        {Array.from({ length: DOTS }, (_, i) => {
          const f = 1 - i / DOTS,
            s = 2 + 5 * f
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: s,
                height: s,
                borderRadius: s / 2,
                left: -s / 2,
                top: -s / 2,
                backgroundColor: f > 0.5 ? '#4bcc00' : '#f9d84a',
                opacity: Animated.multiply(runner, 0.25 + 0.75 * f),
                transform: [
                  { translateX: at((i + 1) * LAG, path.xs.map((x) => x - 9 * (1 - f))) },
                  { translateY: at((i + 1) * LAG, path.ys) },
                ],
              }}
            />
          )
        })}
        <Animated.View
          style={{
            position: 'absolute',
            left: mx,
            top: my,
            width: MW,
            height: MH,
            opacity: markOp,
            transform: [{ translateX: dx }, { translateY: dy }, { scale: Animated.multiply(sc, pop) }],
          }}
        >
          {/* the letters are on screen from the first frame: the phone's launch screen shows them at this size and place */}
          <T7Mark h={MH} gecko={false} />
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: land }]}>
            <T7Mark h={MH} />
          </Animated.View>
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            left: -GW / 2,
            top: -GH / 2,
            width: GW,
            height: GH,
            opacity: runner,
            transform: [
              { translateX: at(0, path.xs) },
              { translateY: at(0, path.ys) },
              { rotate: at(0, path.rs) },
              { scale: run.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, gs] }) },
            ],
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: a }]}>
            <Gecko w={GW} pose="a" />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: b }]}>
            <Gecko w={GW} pose="b" />
          </Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  )
}
