import { ReactNode } from 'react'
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'

// The CoinGecko credit (its attribution guide's own wording), shown next to every piece of CoinGecko data
export function CgCredit({ what = 'Data provided by' }: { what?: string }) {
  return (
    <Pressable onPress={() => Linking.openURL(AppConfig.cg)} accessibilityRole="link">
      <Text style={s.credit}>
        {what} <Text style={{ color: C.green, fontWeight: '700' }}>CoinGecko</Text>
      </Text>
    </Pressable>
  )
}
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>
}
export function H({ children }: { children: ReactNode }) {
  return <Text style={s.h}>{children}</Text>
}
export function Dim({ children, style, numberOfLines }: { children: ReactNode; style?: any; numberOfLines?: number }) {
  return (
    <Text style={[s.dim, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  )
}
export function Btn({
  title,
  onPress,
  kind = 'pri',
  busy,
  disabled,
  style,
}: {
  title: string
  onPress: () => void
  kind?: 'pri' | 'sec' | 'bad'
  busy?: boolean
  disabled?: boolean
  style?: ViewStyle
}) {
  const bg = kind === 'pri' ? C.blue : kind === 'bad' ? '#3a1520' : C.panel
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
        kind === 'sec' && s.btnSec,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={C.ink} />
      ) : (
        <Text style={[s.btnT, kind === 'bad' && { color: C.red }]}>{title}</Text>
      )}
    </Pressable>
  )
}
export function Logo({ uri, size = 34 }: { uri?: string; size?: number }) {
  return uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.line }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.line }} />
  )
}
export function Err({ e }: { e: unknown }) {
  if (!e) return null
  return <Text style={{ color: C.red, marginVertical: 6 }}>{e instanceof Error ? e.message : String(e)}</Text>
}
export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 14, gap: 12 },
  card: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  h: { color: C.ink, fontSize: 17, fontWeight: '700' },
  t: { color: C.ink, fontSize: 15 },
  dim: { color: C.dim, fontSize: 13 },
  credit: { color: C.dim, fontSize: 12, textAlign: 'center', paddingVertical: 8 },
  btn: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
  },
  btnSec: { borderWidth: 1, borderColor: C.line },
  btnT: { color: '#fff', fontWeight: '700', fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.panel,
  },
  chipOn: { backgroundColor: C.blue, borderColor: C.blue },
  chipT: { color: C.ink, fontSize: 13, fontWeight: '600' },
})
