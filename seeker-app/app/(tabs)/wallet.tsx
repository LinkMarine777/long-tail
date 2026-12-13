// The paper wallet: 100 SOL to practise with, the same account as terminal7.xyz/degen. Every fill shows how it compares with
// CoinGecko's price at that moment (Swap X-Ray's grade): what a real swap would have cost you over the market.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { C } from '@/constants/theme'
import { Btn, Card, CgCredit, Dim, Err, H, Logo, s } from '@/components/ui'
import { useSession } from '@/features/session'
import { paperMe, paperReset, paperSell } from '@/utils/api'
import { ago, pct, px, short, sol } from '@/utils/fmt'

export default function Wallet() {
  const { session, ready, signIn, signOut } = useSession()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['paper'], queryFn: paperMe, enabled: !!session, refetchInterval: 20000 })
  const conn = useMutation({ mutationFn: signIn, onSuccess: () => qc.invalidateQueries({ queryKey: ['paper'] }) })
  const sell = useMutation({
    mutationFn: (id: number) => paperSell(id),
    onSuccess: (r) => qc.setQueryData(['paper'], r.me),
  })
  const reset = useMutation({ mutationFn: paperReset, onSuccess: (r) => qc.setQueryData(['paper'], r.me) })

  if (!ready) return <View style={s.screen} />
  if (!session)
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.pad}>
        <Card>
          <H>Practise with 100 SOL</H>
          <Dim>
            Connect your wallet to get a paper wallet with 100 SOL. Buy any coin at real Jupiter prices; nothing is ever
            sent on chain and no funds move.
          </Dim>
          <Dim>Your wallet only signs a message to prove it’s yours.</Dim>
          <Btn title="Connect wallet" busy={conn.isPending} onPress={() => conn.mutate()} />
          <Err e={conn.error} />
        </Card>
      </ScrollView>
    )
  const d = q.data
  const fills = (d?.tr || []).filter((x) => x.k === 'spot')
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
        <Dim>Worth now</Dim>
        <Text style={{ color: C.ink, fontSize: 30, fontWeight: '800' }}>{sol(d?.eq)}</Text>
        <Text style={{ color: (d?.pnl || 0) >= 0 ? C.green : C.red, fontWeight: '700' }}>
          {d ? (d.pnl >= 0 ? '+' : '') + d.pnl.toFixed(3) + ' SOL (' + pct(d.pct) + ') since you started' : '—'}
        </Text>
        <Dim>
          Free: {sol(d?.sol)} · {short(session.w)}
        </Dim>
      </Card>

      <H>Holding</H>
      {!d?.pos.length ? (
        <Dim>Nothing yet. Pick a coin on Launches or Find and paper buy it.</Dim>
      ) : (
        d.pos
          .filter((p) => p.k === 'spot')
          .map((p) => (
            <Card key={p.id}>
              <Pressable style={s.row} onPress={() => router.push({ pathname: '/coin/[m]', params: { m: p.m } })}>
                <Logo uri={p.i} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.ink, fontWeight: '700' }}>${p.s}</Text>
                  <Dim>
                    in {sol(p.sol)} · bought at {px(p.px)} · now {px(p.now)}
                  </Dim>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: C.ink, fontWeight: '700' }}>{sol(p.v)}</Text>
                  <Text style={{ color: (p.pnl || 0) >= 0 ? C.green : C.red }}>
                    {p.pnl == null ? '' : (p.pnl >= 0 ? '+' : '') + p.pnl.toFixed(3)}
                  </Text>
                </View>
              </Pressable>
              <Btn
                title="Sell all"
                kind="sec"
                busy={sell.isPending && sell.variables === p.id}
                onPress={() => sell.mutate(p.id)}
              />
            </Card>
          ))
      )}
      <Err e={sell.error} />

      <H>Fills vs CoinGecko</H>
      <Card>
        <Dim>
          Each buy’s price against CoinGecko’s price at that moment: what a real swap would have cost over the market.
        </Dim>
        {d?.xr?.cg != null && (
          <Text style={{ color: d.xr.cg > 1 ? C.amber : C.green, fontWeight: '700' }}>
            Average {pct(d.xr.cg, 2)} over CoinGecko on {d.xr.n} buys
          </Text>
        )}
        {!fills.length ? (
          <Dim>No fills yet.</Dim>
        ) : (
          fills.slice(0, 15).map((f) => {
            const g = f.side === 1 && f.px && f.cg ? (f.px / f.cg - 1) * 100 : null
            return (
              <View key={f.id} style={[s.row, { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.ink }}>
                    {f.side === 1 ? 'Bought' : 'Sold'} ${f.s}
                  </Text>
                  <Dim>
                    {sol(f.sol)} at {px(f.px)} · {ago(f.at)} ago
                  </Dim>
                </View>
                <Text style={{ color: g == null ? C.dim : g > 1 ? C.amber : C.green, fontWeight: '700' }}>
                  {g == null ? '—' : pct(g, 2)}
                </Text>
              </View>
            )
          })
        )}
        <CgCredit what="Market prices: data provided by" />
      </Card>

      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Btn
          title="Start over"
          kind="bad"
          onPress={() =>
            Alert.alert(
              'Start over?',
              "Back to 100 SOL. This takes you out of this week's competition until the next week starts.",
              [{ text: 'Cancel' }, { text: 'Start over', style: 'destructive', onPress: () => reset.mutate() }],
            )
          }
        />
        <Btn title="Disconnect" kind="sec" onPress={() => signOut()} />
      </View>
      <Dim style={{ textAlign: 'center' }}>Practice only. Not advice.</Dim>
    </ScrollView>
  )
}
