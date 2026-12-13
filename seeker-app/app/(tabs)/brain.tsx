// The brain: ask about any coin, Top Signals (the coins most of T7's signal families agree on) and the signals firing now. Signed in
// through this app = live (Trader during the hackathon); else the public feed.
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { C } from '@/constants/theme'
import { AskBrain } from '@/components/brain'
import { Card, Dim, H, s } from '@/components/ui'
import { brainFeed, brainTop, FAM } from '@/utils/api'

const KIND: Record<string, [string, string]> = {
  s: ['signal', C.blue2],
  b: ['paper buy', C.green],
  x: ['paper sell', C.red],
  z: ['sell signal', C.amber],
}
const open = (m: string) => router.push({ pathname: '/coin/[m]', params: { m } })

export default function Brain() {
  const [win, setWin] = useState<'1h' | '4h' | '24h'>('24h')
  const top = useQuery({ queryKey: ['btop', win], queryFn: () => brainTop(win), refetchInterval: 60000 })
  const feed = useQuery({ queryKey: ['bfeed'], queryFn: brainFeed, refetchInterval: 20000 })
  const ev = [...(feed.data?.ev || [])].reverse().slice(0, 30)
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.pad}
      refreshControl={
        <RefreshControl
          refreshing={top.isFetching || feed.isFetching}
          onRefresh={() => {
            void top.refetch()
            void feed.refetch()
          }}
          tintColor={C.dim}
        />
      }
    >
      <AskBrain />
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <H>Top signals</H>
        <View style={[s.row, { gap: 6 }]}>
          {(['1h', '4h', '24h'] as const).map((k) => (
            <Pressable
              key={k}
              onPress={() => setWin(k)}
              style={[s.chip, { paddingVertical: 4 }, win === k && s.chipOn]}
            >
              <Text style={s.chipT}>{k.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Card>
        {(top.data || []).slice(0, 10).map((x: any, i: number) => (
          <Pressable
            key={x.m}
            onPress={() => open(x.m)}
            style={[s.row, { borderTopWidth: i ? 1 : 0, borderTopColor: C.line, paddingTop: i ? 8 : 0 }]}
          >
            <Text style={{ color: C.dim, width: 22, fontWeight: '800' }}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: '700' }}>${x.s}</Text>
              <View style={[s.row, { gap: 4, flexWrap: 'wrap', marginTop: 3 }]}>
                {(x.f || []).map((f: string) => (
                  <View
                    key={f}
                    style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: FAM[f]?.[1] || C.dim }}
                  />
                ))}
              </View>
            </View>
            <Dim>{x.n ? x.n + ' signals' : (x.f || []).length + ' families'}</Dim>
          </Pressable>
        ))}
        {!top.data?.length && <Dim>{top.isLoading ? 'Loading…' : 'Nothing yet.'}</Dim>}
        <View style={[s.row, { flexWrap: 'wrap', gap: 10 }]}>
          {Object.entries(FAM).map(([k, [n, c]]) => (
            <Text key={k} style={{ color: c, fontSize: 11 }}>
              ● {n}
            </Text>
          ))}
        </View>
      </Card>
      <H>Firing now{feed.data?.live ? ' · live' : ''}</H>
      <Card>
        {ev.map((e) => (
          <Pressable key={e.i} onPress={() => open(e.m)} style={[s.row, { gap: 8 }]}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: FAM[e.f]?.[1] || C.dim }} />
            <Text style={{ color: C.ink, fontWeight: '700', width: 90 }} numberOfLines={1}>
              ${e.s}
            </Text>
            <Text style={{ color: C.dim, flex: 1 }} numberOfLines={1}>
              {FAM[e.f]?.[0] || e.f}
            </Text>
            <Text style={{ color: KIND[e.a]?.[1] || C.dim, fontSize: 12 }}>{KIND[e.a]?.[0] || ''}</Text>
          </Pressable>
        ))}
        {!ev.length && <Dim>{feed.isLoading ? 'Loading…' : 'Quiet right now.'}</Dim>}
        <Dim style={{ fontSize: 11 }}>
          Signals from Terminal 7’s bot as it reads every coin; paper buys and sells are its practice trades. The Bots
          tab runs its top strategies on your paper wallet.
        </Dim>
      </Card>
    </ScrollView>
  )
}
