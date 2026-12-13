// The weekly paper trading competition (the same as terminal7.xyz): % gained in SOL this week, 5+ trades to place.
import { useQuery } from '@tanstack/react-query'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { C } from '@/constants/theme'
import { Card, Dim, Err, H, s } from '@/components/ui'
import { board } from '@/utils/api'
import { pct, short } from '@/utils/fmt'

export default function Board() {
  const q = useQuery({ queryKey: ['board'], queryFn: board, refetchInterval: 60000 })
  const d = q.data
  const left = d ? Math.max(0, d.e - d.at) : 0
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.pad}
      refreshControl={
        <RefreshControl
          refreshing={q.isFetching}
          onRefresh={() => {
            void q.refetch()
          }}
          tintColor={C.dim}
        />
      }
    >
      <Err e={q.error} />
      <Card>
        <H>Paper trading competition</H>
        <Dim>
          Each week starts at 100 SOL. Most % gained wins. Prizes: {d ? d.prize.join(' / ') : '30 / 14 / 7'} days of
          Terminal 7’s Trader plan. {d?.min || 5}+ trades to place.
        </Dim>
        {d && (
          <Dim>
            Ends in {Math.floor(left / 86400)}d {Math.floor((left % 86400) / 3600)}h · {d.n} traders
          </Dim>
        )}
      </Card>
      {d && (d.rows || []).length === 0 && <Dim>No one has placed yet this week.</Dim>}
      {(d?.rows || []).map((r: any, i: number) => (
        <View key={r.w} style={[s.row, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }]}>
          <Text style={{ color: i < 3 ? C.amber : C.dim, width: 32, fontWeight: '800' }}>{r.rank ?? '–'}</Text>
          <Text style={{ color: C.ink, flex: 1 }}>{short(r.w)}</Text>
          <Dim>{r.n} trades</Dim>
          <Text style={{ color: r.pct >= 0 ? C.green : C.red, fontWeight: '700', width: 70, textAlign: 'right' }}>
            {pct(r.pct)}
          </Text>
        </View>
      ))}
      {d?.me && (
        <Dim>
          You: {pct(d.me.pct)} · {d.me.n} trades{d.me.rank ? ' · #' + d.me.rank : ''}
        </Dim>
      )}
    </ScrollView>
  )
}
