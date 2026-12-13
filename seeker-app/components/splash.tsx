// The loading screen (Long Tail edition): the T7 button in the middle, a small gecko (our own drawing, not CoinGecko's
// mascot) runs out from behind it, once round the screen and back in, and becomes the logo's dash. A tap skips it;
// with reduce motion on it only shows the logo.
import { useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gecko, T7Mark } from '@/components/icons'
import { F } from '@/constants/theme'

const BG = '#070a14',
  BTN = 132,
  GW = 76,
  GH = GW / 2

export function Splash({ onDone }: { onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions()
  const ins = useSafeAreaInsets()
  const [run] = useState(() => new Animated.Value(0))
  const [step] = useState(() => new Animated.Value(0))
  const [dash] = useState(() => new Animated.Value(0))
  const [pop] = useState(() => new Animated.Value(1))
  const [fade] = useState(() => new Animated.Value(1))

  // the lap: out of the button to the right, up, left along the top, down, along the bottom, up, back in
  const path = useMemo(() => {
    const m = GW / 2 + 6,
      cx = W / 2,
      cy = H / 2,
      t = ins.top + m,
      b = H - ins.bottom - m
    const pts = [
      [cx, cy],
      [W - m, cy],
      [W - m, t],
      [m, t],
      [m, b],
      [W - m, b],
      [W - m, cy],
      [cx, cy],
    ]
    const d = [0]
    for (let i = 1; i < pts.length; i++)
      d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    const L = d[d.length - 1],
      p = d.map((v) => v / L)
    const ang = [0, -90, -180, -270, -360, -450, -540]
    const ri = [0],
      ro = ['0deg']
    const dl = 0.012
    for (let k = 1; k < pts.length - 1; k++) {
      ri.push(p[k] - dl, p[k] + dl)
      ro.push(ang[k - 1] + 'deg', ang[k] + 'deg')
    }
    ri.push(1)
    ro.push(ang[ang.length - 1] + 'deg')
    return {
      p,
      x: pts.map((q) => q[0] - GW / 2),
      y: pts.map((q) => q[1] - GH / 2),
      ri,
      ro,
      ms: Math.min(3400, Math.max(2200, L / 1.15)),
    }
  }, [W, H, ins.top, ins.bottom])

  useEffect(() => {
    let live = true
    const finish = () =>
      Animated.sequence([
        Animated.parallel([
          Animated.timing(dash, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(pop, { toValue: 1.1, duration: 160, useNativeDriver: true }),
            Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }),
          ]),
        ]),
        Animated.delay(380),
        Animated.timing(fade, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]).start(() => live && onDone())
    const legs = Animated.loop(
      Animated.timing(step, { toValue: 1, duration: 150, easing: Easing.linear, useNativeDriver: true }),
    )
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live) return
      if (still) {
        run.setValue(1)
        return finish()
      }
      legs.start()
      Animated.timing(run, {
        toValue: 1,
        duration: path.ms,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        legs.stop()
        if (live) finish()
      })
    })
    return () => {
      live = false
      legs.stop()
    }
    // one run per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tx = run.interpolate({ inputRange: path.p, outputRange: path.x })
  const ty = run.interpolate({ inputRange: path.p, outputRange: path.y })
  const rot = run.interpolate({ inputRange: path.ri, outputRange: path.ro })
  const vis = run.interpolate({ inputRange: [0, 0.97, 0.99, 1], outputRange: [1, 1, 0, 0] })
  const a = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] })
  const b = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] })

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BG, opacity: fade, zIndex: 100 }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onDone} accessibilityLabel="Skip">
        <Animated.View
          style={{
            position: 'absolute',
            width: GW,
            height: GH,
            opacity: vis,
            transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }],
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: a }]}>
            <Gecko w={GW} pose="a" />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: b }]}>
            <Gecko w={GW} pose="b" />
          </Animated.View>
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            left: W / 2 - BTN / 2,
            top: H / 2 - BTN / 2,
            width: BTN,
            height: BTN,
            borderRadius: BTN / 2,
            backgroundColor: '#0e1424',
            borderWidth: 2,
            borderColor: 'rgba(141,198,63,.55)',
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pop }],
          }}
        >
          <View style={{ marginLeft: 6 }}>
            <T7Mark h={48} gecko={false} />
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: dash }]}>
              <T7Mark h={48} />
            </Animated.View>
          </View>
        </Animated.View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: H / 2 + BTN / 2 + 22, alignItems: 'center' }}>
          <Text style={{ color: '#8dc63f', fontFamily: F.b, fontSize: 12, letterSpacing: 2.4 }}>LONG TAIL EDITION</Text>
        </View>
      </Pressable>
    </Animated.View>
  )
}
