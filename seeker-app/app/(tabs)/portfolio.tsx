// Portfolio: the 100 SOL paper wallet (the same account as terminal7.xyz/degen). Every open position with its controls:
// spot (sell 25 / 50 / all, TP / SL), leveraged (close part, add margin or size, TP / SL), limit orders (cancel), bots (stop),
// grid / LP (close); closed trades; every buy graded against CoinGecko's price (Swap X-Ray on paper).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native'
import { C } from '@/constants/theme'
import { Btn, Card, CgCredit, Dim, Err, H, Logo, s } from '@/components/ui'
import { UpdateBar } from '@/components/update'
import { useSession } from '@/features/session'
import { paperMe, paperReset, Pos2, simAdd, simClose, simEdit } from '@/utils/api'
import { ago, pct, px, short, sol } from '@/utils/fmt'

export function Connect() {
  const { signIn } = useSession()
  const qc = useQueryClient()
  const conn = useMutation({ mutationFn: signIn, onSuccess: () => qc.invalidateQueries() })
  return (
    <Card>
      <H>Practise with 100 SOL</H>
      <Dim>
        Connect your wallet to get a paper wallet with 100 SOL: buy, sell, go long or short with leverage, place limit
        orders, run trading bots. Real prices, nothing is ever sent on chain and no funds move.
      </Dim>
      <Dim>Your wallet only signs a message to prove it’s yours.</Dim>
      <Btn title="Connect wallet" busy={conn.isPending} onPress={() => conn.mutate()} />
      <Err e={conn.error} />
    </Card>
  )
}

const KIND: Record<string, string> = {
  spot: 'Spot',
  perp: 'Leverage',
  order: 'Limit order',
  bot: 'Bot',
  grid: 'Grid',
  lp: 'Liquidity',
}

export default function Portfolio() {
  const { session, ready, signOut } = useSession()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['paper'], queryFn: paperMe, enabled: !!session, refetchInterval: 15000 })
  const set = (r: any) => qc.setQueryData(['paper'], r.me)
  const close = useMutation({ mutationFn: (x: [number, number]) => simClose(x[0], x[1]), onSuccess: set })
  const add = useMutation({
    mutationFn: (x: [number, number, 'size' | 'margin']) => simAdd(x[0], x[1], x[2]),
    onSuccess: set,
  })
  const edit = useMutation({
    mutationFn: (x: [number, number | null, number | null]) => simEdit(x[0], x[1], x[2]),
    onSuccess: set,
  })
  const reset = useMutation({ mutationFn: paperReset, onSuccess: set })
  const [open, setOpen] = useState<number | null>(null)
  const [tp, setTp] = useState(''),
    [sl, setSl] = useState(''),
    [more, setMore] = useState('0.5')
  if (!ready) return <View style={s.screen} />
  if (!session)
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.pad}>
        <UpdateBar />
        <Connect />
      </ScrollView>
    )
  const d = q.data as any
  const pos: Pos2[] = d?.pos || []
  const fills = (d?.tr || []).filter((x: any) => x.k === 'spot' && x.side === 1 && x.px && x.cg)
  const busy = close.isPending || add.isPending || edit.isPending
  const n = (x: string) => (x.trim() === '' ? null : Number(x))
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
      <UpdateBar />
      <Err e={q.error} />
      <Card>
        <Dim>Worth now</Dim>
        <Text style={{ color: C.ink, fontSize: 30, fontWeight: '800' }}>{sol(d?.eq)}</Text>
        <Text style={{ color: (d?.pnl || 0) >= 0 ? C.green : C.red, fontWeight: '700' }}>
          {d ? (d.pnl >= 0 ? '+' : '') + d.pnl.toFixed(3) + ' SOL (' + pct(d.pct) + ') since you started' : '—'}
        </Text>
        <Dim>
          Free {sol(d?.sol)} · {pos.length} open · {short(session.w)}
        </Dim>
      </Card>

      <H>Open</H>
      {!pos.length && <Dim>Nothing open. Open a coin from Markets to trade it, or start a bot.</Dim>}
      {pos.map((p) => {
        const up = (p.pnl || 0) >= 0,
          isP = p.k === 'perp'
        return (
          <Card key={p.id}>
            <Pressable style={s.row} onPress={() => p.m && router.push({ pathname: '/coin/[m]', params: { m: p.m } })}>
              <Logo uri={p.i} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontWeight: '700' }} numberOfLines={1}>
                  {p.k === 'bot' ? p.name || p.s : '$' + p.s}{' '}
                  <Text style={{ color: C.dim, fontWeight: '400' }}>
                    {KIND[p.k] || p.k}
                    {isP ? ' · ' + (p.side! > 0 ? 'long ' : 'short ') + p.lev + 'x' : ''}
                    {p.k === 'order' ? ' · ' + p.oside + ' at ' + px(p.lim) : ''}
                  </Text>
                </Text>
                <Dim>
                  in {sol(p.sol)}
                  {p.px && p.k !== 'order' && p.k !== 'bot' ? ' · entry ' + px(p.px) + ' · now ' + px(p.now) : ''}
                  {isP && p.liq ? ' · liq ' + px(p.liq) : ''}
                </Dim>
                {p.tp || p.sl ? (
                  <Dim>
                    {p.tp ? 'TP ' + px(p.tp) + '  ' : ''}
                    {p.sl ? 'SL ' + px(p.sl) : ''}
                  </Dim>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: C.ink, fontWeight: '700' }}>{sol(p.v)}</Text>
                {p.k !== 'order' && (
                  <Text style={{ color: up ? C.green : C.red }}>
                    {p.pnl == null ? '' : (up ? '+' : '') + p.pnl.toFixed(3)}
                  </Text>
                )}
              </View>
            </Pressable>
            {p.k === 'bot' && p.kids?.length ? (
              <Dim>
                Holding {p.kids.map((k) => '$' + k.s).join(', ')} · cash {sol(p.cash)}
              </Dim>
            ) : null}
            <View style={[s.row, { gap: 6, flexWrap: 'wrap' }]}>
              {(p.k === 'spot' || isP) &&
                [
                  [0.25, '25%'],
                  [0.5, '50%'],
                  [1, p.k === 'spot' ? 'Sell all' : 'Close'],
                ].map(([f, t]) => (
                  <Btn
                    key={t as string}
                    title={t as string}
                    kind="sec"
                    disabled={busy}
                    onPress={() => close.mutate([p.id, f as number])}
                    style={{ minHeight: 36, paddingVertical: 6 }}
                  />
                ))}
              {(p.k === 'order' || p.k === 'bot' || p.k === 'grid' || p.k === 'lp') && (
                <Btn
                  title={p.k === 'order' ? 'Cancel' : p.k === 'bot' ? 'Stop bot' : 'Close'}
                  kind="sec"
                  disabled={busy}
                  onPress={() => close.mutate([p.id, 1])}
                  style={{ minHeight: 36, paddingVertical: 6 }}
                />
              )}
              {(p.k === 'spot' || isP) && (
                <Btn
                  title={open === p.id ? 'Done' : isP ? 'Add / TP-SL' : 'TP / SL'}
                  kind="sec"
                  onPress={() => {
                    setOpen(open === p.id ? null : p.id)
                    setTp(p.tp ? String(p.tp) : '')
                    setSl(p.sl ? String(p.sl) : '')
                  }}
                  style={{ minHeight: 36, paddingVertical: 6 }}
                />
              )}
            </View>
            {open === p.id && (
              <View style={{ gap: 8 }}>
                <View style={[s.row, { gap: 8 }]}>
                  <TextInput
                    value={tp}
                    onChangeText={setTp}
                    placeholder="Take profit $"
                    placeholderTextColor={C.dim}
                    keyboardType="decimal-pad"
                    style={inp}
                  />
                  <TextInput
                    value={sl}
                    onChangeText={setSl}
                    placeholder="Stop loss $"
                    placeholderTextColor={C.dim}
                    keyboardType="decimal-pad"
                    style={inp}
                  />
                  <Btn
                    title="Save"
                    disabled={busy}
                    onPress={() => edit.mutate([p.id, n(tp), n(sl)])}
                    style={{ minHeight: 40, paddingVertical: 6 }}
                  />
                </View>
                {isP && (
                  <View style={[s.row, { gap: 8 }]}>
                    <TextInput
                      value={more}
                      onChangeText={setMore}
                      placeholder="SOL"
                      placeholderTextColor={C.dim}
                      keyboardType="decimal-pad"
                      style={inp}
                    />
                    <Btn
                      title="Add size"
                      kind="sec"
                      disabled={busy}
                      onPress={() => add.mutate([p.id, Number(more), 'size'])}
                      style={{ minHeight: 40, paddingVertical: 6 }}
                    />
                    <Btn
                      title="Add margin"
                      kind="sec"
                      disabled={busy}
                      onPress={() => add.mutate([p.id, Number(more), 'margin'])}
                      style={{ minHeight: 40, paddingVertical: 6 }}
                    />
                  </View>
                )}
              </View>
            )}
          </Card>
        )
      })}
      <Err e={close.error || add.error || edit.error} />

      <H>Closed</H>
      {!(d?.hist || []).length ? (
        <Dim>No closed trades yet.</Dim>
      ) : (
        <Card>
          {(d.hist || []).slice(0, 20).map((h: any) => {
            const r = h.rp ?? (h.out != null ? h.out - h.sol : null)
            return (
              <View key={h.id} style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={{ color: C.ink, flex: 1 }} numberOfLines={1}>
                  {h.k === 'bot' ? h.s : '$' + h.s}{' '}
                  <Text style={{ color: C.dim }}>
                    {KIND[h.k] || h.k} · {ago(h.xat)} ago
                  </Text>
                </Text>
                <Text style={{ color: r == null ? C.dim : r >= 0 ? C.green : C.red, fontWeight: '700' }}>
                  {r == null ? h.why || '' : (r >= 0 ? '+' : '') + r.toFixed(3) + ' SOL'}
                </Text>
              </View>
            )
          })}
        </Card>
      )}

      <H>Fills vs CoinGecko</H>
      <Card>
        <Dim>
          Each paper buy’s price against CoinGecko’s price at that moment: what a real swap would have cost over the
          market.
        </Dim>
        {d?.xr?.cg != null && (
          <Text style={{ color: d.xr.cg > 1 ? C.amber : C.green, fontWeight: '700' }}>
            Average {pct(d.xr.cg, 2)} over CoinGecko on {d.xr.n} buys
          </Text>
        )}
        {!fills.length ? (
          <Dim>No graded buys yet.</Dim>
        ) : (
          fills.slice(0, 12).map((f: any) => {
            const g = (f.px / f.cg - 1) * 100
            return (
              <View key={f.id} style={[s.row, { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.ink }}>Bought ${f.s}</Text>
                  <Dim>
                    {sol(f.sol)} at {px(f.px)} · {ago(f.at)} ago
                  </Dim>
                </View>
                <Text style={{ color: g > 1 ? C.amber : C.green, fontWeight: '700' }}>{pct(g, 2)}</Text>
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
              'Back to 100 SOL. This takes you out of this week’s competition until the next week starts.',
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
const inp = {
  flex: 1,
  color: C.ink,
  backgroundColor: C.bg,
  borderColor: C.line,
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 10,
  paddingVertical: 8,
  fontSize: 16,
} as const
