// Markets: the degen terminal's coin lists. Trending (Jupiter, by launchpad), New launches (Launch Scout's feed: CoinGecko's
// on-chain data with each launch's survival odds), Majors & stocks. A coin opens its terminal.
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native'
import { C } from '@/constants/theme'
import { CoinRow } from '@/components/coinrow'
import { CgCredit, Dim, Err, s } from '@/components/ui'
import { UpdateBar } from '@/components/update'
import { findCoins, launches, majors, trending } from '@/utils/api'
import { ago, usd } from '@/utils/fmt'

const LISTS = [
  ['trend', 'Trending'],
  ['new', 'New launches'],
  ['maj', 'Majors & stocks'],
] as const
const LPS = [
  ['', 'All'],
  ['stonkfun', 'StonkFun'],
  ['pump.fun', 'pump.fun'],
  ['letsbonk.fun', 'letsbonk'],
  ['raydium-launchlab', 'LaunchLab'],
  ['bags.fm', 'Bags'],
] as const
const NLP: Record<string, string> = {
  '': '',
  stonkfun: 'stonkfun',
  'pump.fun': 'pump-fun',
  'letsbonk.fun': 'letsbonk-fun',
  'raydium-launchlab': 'raydium-launchlab',
  'bags.fm': 'bags-fm',
}

export function Chips<T extends string>({
  items,
  on,
  set,
}: {
  items: readonly (readonly [T, string])[]
  on: T
  set: (k: T) => void
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}
    >
      {items.map(([k, n]) => (
        <Pressable key={k} onPress={() => set(k)} style={[s.chip, on === k && s.chipOn]}>
          <Text style={s.chipT}>{n}</Text>
        </Pressable>
      ))}
    </ScrollView>
  )
}

export default function Markets() {
  const [list, setList] = useState<(typeof LISTS)[number][0]>('trend')
  const [lp, setLp] = useState<(typeof LPS)[number][0]>('stonkfun')
  const [t, setT] = useState(''),
    [q, setQ] = useState('')
  useEffect(() => {
    const h = setTimeout(() => setQ(t.trim()), 350)
    return () => clearTimeout(h)
  }, [t])
  const tr = useQuery({
    queryKey: ['trend', lp],
    queryFn: () => trending(lp),
    enabled: list === 'trend' && !q,
    refetchInterval: 30000,
  })
  const nw = useQuery({
    queryKey: ['launches', lp],
    queryFn: () => launches(NLP[lp]),
    enabled: list === 'new' && !q,
    refetchInterval: 30000,
  })
  const mj = useQuery({ queryKey: ['majors'], queryFn: majors, enabled: list === 'maj' && !q, refetchInterval: 60000 })
  const sr = useQuery({ queryKey: ['find', q], queryFn: () => findCoins(q), enabled: q.length >= 2 })
  const cur = q ? sr : list === 'trend' ? tr : list === 'new' ? nw : mj
  return (
    <View style={s.screen}>
      <UpdateBar />
      <TextInput
        value={t}
        onChangeText={setT}
        placeholder="Find any coin: name, $TICKER or address"
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
        style={{
          marginHorizontal: 12,
          marginTop: 10,
          color: C.ink,
          backgroundColor: C.panel,
          borderColor: C.line,
          borderWidth: 1,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 10,
          fontSize: 16,
        }}
      />
      {!q && <Chips items={LISTS} on={list} set={setList} />}
      {!q && list !== 'maj' && <Chips items={LPS} on={lp} set={setLp} />}
      <Err e={cur.error} />
      {list === 'new' && !q ? (
        <FlatList
          data={nw.data || []}
          keyExtractor={(x) => x.m}
          refreshControl={
            <RefreshControl
              refreshing={nw.isFetching}
              onRefresh={() => {
                void nw.refetch()
              }}
              tintColor={C.dim}
            />
          }
          ListHeaderComponent={
            <Dim style={{ paddingHorizontal: 14, paddingBottom: 4 }}>
              Launch Scout: just launched, with the share of launches like it still alive after 7 days.
            </Dim>
          }
          ListEmptyComponent={<Dim style={{ padding: 14 }}>{nw.isLoading ? 'Loading…' : 'No launches right now.'}</Dim>}
          ListFooterComponent={<CgCredit />}
          renderItem={({ item: x }) => {
            const p = x.alive7?.p
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/coin/[m]', params: { m: x.m } })}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 11,
                  paddingHorizontal: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                }}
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
      ) : (
        <FlatList
          data={(cur.data as any[]) || []}
          keyExtractor={(x) => x.id}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={cur.isFetching}
              onRefresh={() => {
                void cur.refetch()
              }}
              tintColor={C.dim}
            />
          }
          ListEmptyComponent={
            <Dim style={{ padding: 14 }}>
              {cur.isLoading ? 'Loading…' : q && q.length < 2 ? 'Keep typing…' : 'Nothing here.'}
            </Dim>
          }
          ListFooterComponent={
            <Dim style={{ textAlign: 'center', padding: 10, fontSize: 12 }}>Coin lists: Jupiter</Dim>
          }
          renderItem={({ item }) => <CoinRow a={item} />}
        />
      )}
    </View>
  )
}
