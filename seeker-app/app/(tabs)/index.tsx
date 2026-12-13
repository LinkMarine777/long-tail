// New launches on Solana, read from CoinGecko's on-chain data (GeckoTerminal) by Terminal 7's Launch Survival study,
// each with the share of launches like it that were still alive a week later.
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { C } from '@/constants/theme'
import { CgCredit, Dim, Err, s } from '@/components/ui'
import { launches } from '@/utils/api'
import { ago, usd } from '@/utils/fmt'

const LPS = [
  ['', 'All'],
  ['stonkfun', 'StonkFun'],
  ['pump-fun', 'pump.fun'],
  ['letsbonk-fun', 'letsbonk'],
  ['raydium-launchlab', 'LaunchLab'],
  ['bags-fm', 'Bags'],
] as const

export default function Launches() {
  const [lp, setLp] = useState('')
  const q = useQuery({ queryKey: ['launches', lp], queryFn: () => launches(lp), refetchInterval: 30000 })
  return (
    <View style={s.screen}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12 }}>
          {LPS.map(([k, n]) => (
            <Pressable key={k} onPress={() => setLp(k)} style={[s.chip, lp === k && s.chipOn]}>
              <Text style={s.chipT}>{n}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <Err e={q.error} />
      <FlatList
        data={q.data || []}
        keyExtractor={(x) => x.m}
        refreshControl={
          <RefreshControl
            refreshing={q.isFetching}
            onRefresh={() => {
              void q.refetch()
            }}
            tintColor={C.dim}
          />
        }
        ListHeaderComponent={
          <Dim style={{ paddingHorizontal: 14, paddingBottom: 6 }}>
            Just launched. The % is how many launches like it were still alive after 7 days.
          </Dim>
        }
        ListEmptyComponent={
          q.isLoading ? (
            <Dim style={{ padding: 14 }}>Loading…</Dim>
          ) : (
            <Dim style={{ padding: 14 }}>No launches right now.</Dim>
          )
        }
        ListFooterComponent={<CgCredit />}
        renderItem={({ item: x }) => {
          const p = x.alive7 ? x.alive7.p : null
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/coin/[m]', params: { m: x.m } })}
              style={({ pressed }) => [
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 11,
                  paddingHorizontal: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>
                  ${x.s}
                </Text>
                <Dim>
                  {x.lpName} · {ago(x.at)} old · pool {usd(x.liq)}
                </Dim>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text
                  style={{
                    color: p == null ? C.dim : p >= 10 ? C.green : p >= 3 ? C.amber : C.red,
                    fontWeight: '800',
                    fontSize: 16,
                  }}
                >
                  {p == null ? '—' : p.toFixed(1) + '%'}
                </Text>
                <Dim style={{ fontSize: 11 }}>alive at 7d</Dim>
              </View>
            </Pressable>
          )
        }}
      />
    </View>
  )
}
