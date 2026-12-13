// The weekly paper trading competition (the same as terminal7.xyz): % gained in SOL this week, 5+ trades to place.
import { useQuery } from '@tanstack/react-query'
import { RefreshControl, View } from 'react-native'
import { C } from '@/constants/theme'
import { Ic } from '@/components/icons'
import { Page } from '@/components/page'
import { Activity, Dim, Err, H, Panel, Row, T, upDn } from '@/components/ui'
import { board } from '@/utils/api'
import { pct, short } from '@/utils/fmt'

export default function Ranks() {
  const q = useQuery({ queryKey: ['board'], queryFn: board, refetchInterval: 60000 })
  const d = q.data
  const left = d ? Math.max(0, d.e - d.at) : 0
  const medal = ['#ffc93c', '#c9d2e3', '#e0995e']
  return (
    <Page onRefresh={<RefreshControl refreshing={q.isFetching} onRefresh={() => void q.refetch()} tintColor={C.dim} />}>
      <Panel>
        <Row>
          <Ic n="trophy" size={26} c={C.am} />
          <View style={{ flex: 1 }}>
            <H>Paper trading competition</H>
            <Dim size={12.5}>
              {d
                ? 'Ends in ' +
                  Math.floor(left / 86400) +
                  'd ' +
                  Math.floor((left % 86400) / 3600) +
                  'h · ' +
                  d.n +
                  ' traders'
                : ''}
            </Dim>
          </View>
        </Row>
        <Dim size={13.5}>
          Each week starts at 100 SOL. Most % gained wins {d ? d.prize.join(' / ') : '30 / 14 / 7'} days of Terminal 7’s
          Trader plan. {d?.min || 5}+ trades to place; a reset sits you out until next week.
        </Dim>
      </Panel>
      <Err e={q.error} />
      {q.isLoading && <Activity />}
      <Panel pad={6}>
        {d && (d.rows || []).length === 0 && <Dim style={{ padding: 10 }}>No one has placed yet this week.</Dim>}
        {(d?.rows || []).map((r: any, i: number) => (
          <Row
            key={r.w}
            style={{ paddingVertical: 11, paddingHorizontal: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.ln }}
          >
            <T w="b" size={15} c={i < 3 ? medal[i] : C.dim} style={{ width: 30 }}>
              {r.rank ?? '–'}
            </T>
            <T mono size={13.5} style={{ flex: 1 }}>
              {short(r.w)}
            </T>
            <Dim size={12.5}>{r.n} trades</Dim>
            <T w="b" size={14.5} c={upDn(r.pct)} style={{ width: 74, textAlign: 'right' }}>
              {pct(r.pct)}
            </T>
          </Row>
        ))}
      </Panel>
      {d?.me && (
        <Dim style={{ textAlign: 'center' }}>
          You: {pct(d.me.pct)} · {d.me.n} trades{d.me.rank ? ' · #' + d.me.rank : ''}
        </Dim>
      )}
    </Page>
  )
}
