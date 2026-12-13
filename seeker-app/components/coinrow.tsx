import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { C } from '@/constants/theme'
import { Logo } from '@/components/ui'
import { Asset } from '@/utils/api'
import { pct, px, usd } from '@/utils/fmt'

export function CoinRow({ a, sub }: { a: Asset; sub?: string }) {
  const ch = a.stats24h?.priceChange
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/coin/[m]', params: { m: a.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderBottomWidth: 1,
        borderBottomColor: C.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Logo uri={a.icon} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.ink, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>
          ${a.symbol}
        </Text>
        <Text style={{ color: C.dim, fontSize: 12 }} numberOfLines={1}>
          {sub ?? a.name} · MC {usd(a.mcap)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ color: C.ink, fontWeight: '700' }}>{px(a.usdPrice)}</Text>
        <Text style={{ color: ch == null ? C.dim : ch >= 0 ? C.green : C.red, fontSize: 12 }}>{pct(ch)}</Text>
      </View>
    </Pressable>
  )
}
