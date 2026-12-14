// The Degen Emulator's look in React Native: Geist text, plain panels on the site's colours, the segmented tab track,
// chips, the blue button, bottom sheets. Colours come from C at render time (light / dark follow the phone).
import { ReactNode, useRef, useState } from 'react'
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { Ic } from '@/components/icons'
import { GeckoRun, Trot } from '@/components/motion'

type W = 'r' | 'm' | 's' | 'b'
export function T({
  w = 'r',
  size = 14,
  c,
  mono,
  style,
  children,
  ...p
}: TextProps & { w?: W; size?: number; c?: string; mono?: boolean; style?: TextStyle | TextStyle[] | any }) {
  const fam = mono ? (w === 'r' ? F.mono : F.monoM) : F[w]
  return (
    <Text {...p} style={[{ fontFamily: fam, fontSize: size, color: c || C.ink, includeFontPadding: false }, style]}>
      {children}
    </Text>
  )
}
export const Dim = (p: TextProps & { size?: number; style?: any; w?: W }) => <T c={C.dim} size={13} {...p} />

// the panel title: bold capitals, one size (the site's ".p h3 strong")
export const H = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
    <T w="b" size={13} style={{ letterSpacing: 0.5, textTransform: 'uppercase' }}>
      {children}
    </T>
    {right}
  </View>
)

export function Panel({ children, style, pad = 14 }: { children: ReactNode; style?: ViewStyle; pad?: number }) {
  return (
    <View
      style={[
        { backgroundColor: C.pn, borderColor: C.ln, borderWidth: 1, borderRadius: 14, padding: pad, gap: 10 },
        style,
      ]}
    >
      {children}
    </View>
  )
}

// the segmented track (POSITIONS · TRADES · OVERVIEW): one mode out of a few, the picked one a blue pill
export function Seg<K extends string>({
  items,
  on,
  set,
  caps = true,
  small,
}: {
  items: ([K, string] | [K, string | ((c: string) => ReactNode), number])[]
  on: K
  set: (k: K) => void
  caps?: boolean
  small?: boolean
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: C.pn2,
        borderColor: C.ln2,
        borderWidth: 1,
        borderRadius: 14,
        padding: 4,
        gap: 2,
      }}
    >
      {items.map(([k, n, fl]) => (
        <Pressable
          key={k}
          onPress={() => set(k)}
          accessibilityLabel={typeof n === 'string' ? undefined : k}
          style={{
            flex: fl ?? 1,
            height: small ? 30 : 38,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: on === k ? C.ac : 'transparent',
          }}
        >
          {typeof n === 'string' ? (
            <T
              w="b"
              size={small ? 11.5 : 12.5}
              c={on === k ? C.onAc : C.dim}
              numberOfLines={1}
              style={caps ? { letterSpacing: 0.6, textTransform: 'uppercase' } : undefined}
            >
              {n}
            </T>
          ) : (
            n(on === k ? C.onAc : C.dim)
          )}
        </Pressable>
      ))}
    </View>
  )
}

// chips: a pick out of many, in a row that scrolls sideways (never stretched: flexGrow 0)
export function Chips<K extends string>({
  items,
  on,
  set,
  pad = 0,
}: {
  items: [K, string, ReactNode?][]
  on: K
  set: (k: K) => void
  pad?: number
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: pad, alignItems: 'center' }}
    >
      {items.map(([k, n, ic]) => (
        <Chip key={k} on={on === k} onPress={() => set(k)} icon={ic}>
          {n}
        </Chip>
      ))}
    </ScrollView>
  )
}
export function Chip({
  on,
  onPress,
  children,
  icon,
  style,
}: {
  on?: boolean
  onPress?: () => void
  children: ReactNode
  icon?: ReactNode
  style?: ViewStyle
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        {
          height: 32,
          paddingHorizontal: 13,
          borderRadius: 999,
          borderWidth: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: on ? C.on : C.chipBg,
          borderColor: on ? C.ac : C.ln2,
        },
        style,
      ]}
    >
      {icon}
      <T w="s" size={12.5} c={on ? (C.dark ? C.ac2 : C.ac) : C.txt2}>
        {children}
      </T>
    </Pressable>
  )
}

export function Btn({
  title,
  onPress,
  kind = 'pri',
  busy,
  disabled,
  style,
  size = 'l',
}: {
  title: string
  onPress: () => void
  kind?: 'pri' | 'sec' | 'gn' | 'rd' | 'ghost'
  busy?: boolean
  disabled?: boolean
  style?: ViewStyle
  size?: 'l' | 's'
}) {
  const bg = {
    pri: C.ac,
    gn: C.dark ? '#13a46a' : C.gn,
    rd: C.dark ? '#d8344a' : C.rd,
    sec: C.pn2,
    ghost: 'transparent',
  }[kind]
  const fg = kind === 'sec' || kind === 'ghost' ? C.ink : kind === 'pri' ? C.onAc : '#fff'
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: size === 'l' ? 14 : 10,
          height: size === 'l' ? 52 : 36,
          paddingHorizontal: size === 'l' ? 18 : 12,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.45 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
          borderWidth: kind === 'sec' ? 1 : 0,
          borderColor: C.ln2,
          // the site's top light on filled buttons
          borderTopWidth: kind === 'pri' || kind === 'gn' || kind === 'rd' ? 1 : kind === 'sec' ? 1 : 0,
          borderTopColor: kind === 'sec' ? C.ln2 : 'rgba(255,255,255,0.22)',
        },
        style,
      ]}
    >
      {/* busy: the words stay (so it still says what it does), the gecko trots beside them */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {busy && <Trot w={size === 'l' ? 28 : 22} ms={260} c={kind === 'sec' || kind === 'ghost' ? undefined : fg} />}
        <T w="b" size={size === 'l' ? 16 : 13} c={fg}>
          {title}
        </T>
      </View>
    </Pressable>
  )
}

export function Logo({ uri, size = 34, fallback }: { uri?: string; size?: number; fallback?: string }) {
  // a picture that won't load (a dead IPFS link) falls back to the ticker's first letters
  const [bad, setBad] = useState('')
  return uri && bad !== uri ? (
    <Image source={{ uri }} onError={() => setBad(uri)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.pn3 }} />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: C.pn3,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {!!fallback && (
        <T w="b" size={size * 0.38} c={C.dim}>
          {fallback.slice(0, 2).toUpperCase()}
        </T>
      )}
    </View>
  )
}

// the CoinGecko credit (its attribution guide's own wording), next to every piece of CoinGecko data
export function CgCredit({ what = 'Data provided by' }: { what?: string }) {
  return (
    <Pressable onPress={() => Linking.openURL(AppConfig.cg)} accessibilityRole="link" style={{ paddingVertical: 6 }}>
      <T size={12} c={C.dim} style={{ textAlign: 'center' }}>
        {what}{' '}
        <T w="b" size={12} c={C.dark ? '#8dc63f' : '#4d7a12'}>
          CoinGecko
        </T>
      </T>
    </Pressable>
  )
}
export function PoweredJup() {
  return (
    <Pressable
      onPress={() => Linking.openURL('https://jup.ag')}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 }}
    >
      <Image source={require('../assets/images/jup.png')} style={{ width: 16, height: 16 }} />
      <T size={13} c={C.dim}>
        Powered by{' '}
        <T w="s" size={13} c={C.txt2}>
          Jupiter
        </T>
      </T>
    </Pressable>
  )
}
export function Err({ e }: { e: unknown }) {
  if (!e) return null
  return (
    <T size={13} c={C.rd} style={{ marginVertical: 4 }}>
      {e instanceof Error ? e.message : String(e)}
    </T>
  )
}
export const Row = ({ children, style, gap = 10 }: { children: ReactNode; style?: ViewStyle; gap?: number }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
)
// a label / value line (the swap's cost rows)
export const KV = ({ k, v, vc }: { k: string; v: ReactNode; vc?: string }) => (
  <Row style={{ justifyContent: 'space-between' }}>
    <T size={13.5} c={C.dim}>
      {k}
    </T>
    {typeof v === 'string' ? (
      <T w="s" size={13.5} c={vc}>
        {v}
      </T>
    ) : (
      v
    )}
  </Row>
)

// a sheet from the bottom (the site's Buy / Sell sheet and coin list on phones)
export function Sheet({
  open,
  close,
  title,
  sub,
  children,
  full,
}: {
  open: boolean
  close: () => void
  title: ReactNode
  sub?: string
  children: ReactNode
  full?: boolean
}) {
  const ins = useSafeAreaInsets()
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: full ? 0 : 1, height: full ? ins.top + 8 : undefined }} onPress={close} />
        <View
          style={{
            backgroundColor: C.pn,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            borderWidth: 1,
            borderColor: C.ln2,
            maxHeight: full ? undefined : '92%',
            flex: full ? 1 : undefined,
            paddingBottom: ins.bottom,
          }}
        >
          <Row
            style={{
              paddingHorizontal: 18,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: C.ln,
              justifyContent: 'space-between',
            }}
          >
            <Row gap={10} style={{ flex: 1 }}>
              {typeof title === 'string' ? (
                <T w="b" size={15} style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>
                  {title}
                </T>
              ) : (
                title
              )}
              {!!sub && (
                <T size={12.5} c={C.dim} numberOfLines={1} style={{ flex: 1, textAlign: 'right' }}>
                  {sub}
                </T>
              )}
            </Row>
            <Pressable onPress={close} hitSlop={12} style={{ marginLeft: 12 }}>
              <Ic n="x" size={20} c={C.txt2} />
            </Pressable>
          </Row>
          {children}
        </View>
      </View>
    </Modal>
  )
}

export const upDn = (v?: number | null) => (v == null ? C.dim : v >= 0 ? C.gn : C.rd)
export function Activity() {
  return <GeckoRun />
}

// a slider (the Degen terminal's leverage / grid-levels range input): drag or tap the track
export function Slider({ min, max, v, set, color }: { min: number; max: number; v: number; set: (n: number) => void; color?: string }) {
  const [w, setW] = useState(1)
  const ref = useRef<any>(null)
  const x0 = useRef(0)
  const at = (px: number) => set(Math.max(min, Math.min(max, Math.round(min + ((px - x0.current) / w) * (max - min)))))
  const f = (v - min) / Math.max(1, max - min)
  return (
    <View
      ref={ref}
      onLayout={(e) => setW(Math.max(1, e.nativeEvent.layout.width))}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const px = e.nativeEvent.pageX
        ref.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number) => {
          x0.current = pageX
          at(px)
        })
      }}
      onResponderMove={(e) => at(e.nativeEvent.pageX)}
      style={{ height: 34, justifyContent: 'center' }}
    >
      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.pn3 }}>
        <View style={{ width: (f * 100 + '%') as any, height: 6, borderRadius: 3, backgroundColor: color || C.ac }} />
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: Math.max(0, f * w - 11),
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: C.ink,
          borderWidth: 3,
          borderColor: color || C.ac,
        }}
      />
    </View>
  )
}
