// The degen terminal for one coin, the same data as terminal7.xyz/degen: price, the chart, the order ticket (spot buy / sell,
// leveraged long / short, limit orders, take profit / stop loss) on the 100 SOL paper wallet, live trades, leverage and
// liquidations across the perp exchanges, and Will It Survive? (CoinGecko launch data). Nothing is ever sent on chain.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { C } from '@/constants/theme'
import { CandleChart } from '@/components/chart'
import { AskBrain } from '@/components/brain'
import { Btn, Card, CgCredit, Dim, Err, H, Logo, s } from '@/components/ui'
import { useSession } from '@/features/session'
import {
  asset,
  candles,
  coin,
  derivs,
  liqPrice,
  paperMe,
  Pos2,
  simClose,
  simOrder,
  simTrade,
  TF,
  trades,
} from '@/utils/api'
import { ago, pct, px, short, sol, usd } from '@/utils/fmt'

type Tab = 'trade' | 'brain' | 'tape' | 'lev' | 'odds'
const TABS: [Tab, string][] = [
  ['trade', 'Trade'],
  ['brain', 'Brain'],
  ['tape', 'Trades'],
  ['lev', 'Leverage'],
  ['odds', 'Survive?'],
]
const SOLM = 'So11111111111111111111111111111111111111112'

export default function Terminal() {
  const { m } = useLocalSearchParams<{ m: string }>()
  const [tf, setTf] = useState<keyof typeof TF>('15m')
  const [tab, setTab] = useState<Tab>('trade')
  const a = useQuery({ queryKey: ['asset', m], queryFn: () => asset(m!), enabled: !!m, refetchInterval: 15000 })
  const cs = useQuery({
    queryKey: ['candles', m, tf],
    queryFn: () => candles(m!, tf),
    enabled: !!m,
    refetchInterval: 20000,
  })
  const dv = useQuery({ queryKey: ['derivs', m], queryFn: () => derivs(m!), enabled: !!m, refetchInterval: 60000 })
  const A = a.data
  const perp = !!(dv.data && dv.data.oi)
  const chips: [string, number | undefined][] = [
    ['5m', A?.stats5m?.priceChange],
    ['1h', A?.stats1h?.priceChange],
    ['6h', A?.stats6h?.priceChange],
    ['24h', A?.stats24h?.priceChange],
  ]
  const marks = useMemo(
    () =>
      (dv.data?.liq?.top || [])
        .slice(0, 4)
        .map((t) => ({
          p: t[0],
          c: t[2] === 'l' ? C.red : C.green,
          t: (t[2] === 'l' ? 'longs ' : 'shorts ') + usd(t[1]),
        })),
    [dv.data],
  )
  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingBottom: 30 }}>
      <Stack.Screen options={{ title: A ? '$' + A.symbol : '' }} />
      <View style={[s.row, { padding: 14, paddingBottom: 6 }]}>
        <Logo uri={A?.icon} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontSize: 20, fontWeight: '800' }} numberOfLines={1}>
            ${A?.symbol || '…'} <Text style={{ color: C.dim, fontSize: 13, fontWeight: '400' }}>{A?.name}</Text>
          </Text>
          <Pressable onPress={() => Linking.openURL('https://solscan.io/token/' + m)}>
            <Dim>{m ? short(m) : ''}</Dim>
          </Pressable>
        </View>
        <Text style={{ color: C.ink, fontSize: 22, fontWeight: '800' }}>{px(A?.usdPrice)}</Text>
      </View>
      <View style={[s.row, { paddingHorizontal: 14, gap: 6 }]}>
        {chips.map(([k, v]) => (
          <View key={k} style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, backgroundColor: C.panel }}>
            <Text style={{ fontSize: 12, color: v == null ? C.dim : v >= 0 ? C.green : C.red }}>
              {k} {pct(v)}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, paddingTop: 8, rowGap: 6 }}>
        {[
          ['MC', usd(A?.mcap)],
          ['Vol 24h', usd((A?.stats24h?.buyVolume || 0) + (A?.stats24h?.sellVolume || 0))],
          ['Liquidity', usd(A?.liquidity)],
          ['Holders', A?.holderCount?.toLocaleString() || '—'],
          ...(perp
            ? [
                ['Open interest', usd(dv.data!.oi)],
                ['Funding / yr', pct((dv.data!.f || 0) * 24 * 365 * 100)],
              ]
            : [['Organic', A?.organicScore != null ? Math.round(A.organicScore) + '/100' : '—']]),
        ].map(([k, v]) => (
          <View key={k} style={{ width: '33.3%' }}>
            <Dim style={{ fontSize: 11 }}>{k}</Dim>
            <Text style={{ color: C.ink, fontWeight: '700' }}>{v}</Text>
          </View>
        ))}
      </View>

      <View style={[s.row, { paddingHorizontal: 12, paddingTop: 10, gap: 6 }]}>
        {(Object.keys(TF) as (keyof typeof TF)[]).map((k) => (
          <Pressable key={k} onPress={() => setTf(k)} style={[s.chip, { paddingVertical: 4 }, tf === k && s.chipOn]}>
            <Text style={s.chipT}>{k}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ paddingHorizontal: 8, paddingTop: 6 }}>
        <CandleChart data={cs.data || []} height={250} marks={marks} />
      </View>
      {marks.length > 0 && (
        <Dim style={{ paddingHorizontal: 14, fontSize: 11 }}>
          Dashed lines: the biggest clusters of leveraged positions that would be liquidated there (estimate).
        </Dim>
      )}
      <Dim style={{ paddingHorizontal: 14, fontSize: 11, paddingTop: 2 }}>Chart: Jupiter</Dim>

      <View style={{ flexDirection: 'row', margin: 12, backgroundColor: C.panel, borderRadius: 12, padding: 3 }}>
        {TABS.map(([k, n]) => (
          <Pressable
            key={k}
            onPress={() => setTab(k)}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 9,
              backgroundColor: tab === k ? C.blue : 'transparent',
              alignItems: 'center',
            }}
          >
            <Text style={{ color: tab === k ? '#fff' : C.dim, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
              {n}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ paddingHorizontal: 12 }}>
        {tab === 'trade' && m && <Ticket m={m} price={A?.usdPrice} sym={A?.symbol || ''} perp={perp || m === SOLM} />}
        {tab === 'brain' && m && <AskBrain q0={m} />}
        {tab === 'tape' && m && <Tape m={m} />}
        {tab === 'lev' && <Lev d={dv.data} loading={dv.isLoading} />}
        {tab === 'odds' && m && <Odds m={m} />}
      </View>
    </ScrollView>
  )
}

function Field({ label, v, set, ph }: { label: string; v: string; set: (x: string) => void; ph?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Dim style={{ fontSize: 11 }}>{label}</Dim>
      <TextInput
        value={v}
        onChangeText={set}
        keyboardType="decimal-pad"
        placeholder={ph}
        placeholderTextColor={C.dim}
        style={{
          color: C.ink,
          backgroundColor: C.bg,
          borderColor: C.line,
          borderWidth: 1,
          borderRadius: 10,
          paddingHorizontal: 10,
          paddingVertical: 8,
          fontSize: 16,
        }}
      />
    </View>
  )
}

function Ticket({ m, price, sym, perp }: { m: string; price?: number; sym: string; perp: boolean }) {
  const { session, signIn } = useSession()
  const qc = useQueryClient()
  const me = useQuery({ queryKey: ['paper'], queryFn: paperMe, enabled: !!session, refetchInterval: 20000 })
  const [mode, setMode] = useState<'spot' | 'lev'>('spot')
  const [side, setSide] = useState<1 | -1>(1)
  const [amt, setAmt] = useState('0.5'),
    [lev, setLev] = useState(5),
    [lim, setLim] = useState(''),
    [tp, setTp] = useState(''),
    [sl, setSl] = useState('')
  const held = ((me.data?.pos || []) as Pos2[]).filter((p) => p.m === m && p.k === 'spot')
  const levPos = ((me.data?.pos || []) as Pos2[]).filter((p) => p.m === m && p.k === 'perp')
  const n = (x: string) => (x.trim() === '' ? null : Number(x))
  const go = useMutation({
    mutationFn: async () => {
      if (!session) await signIn()
      const sol = Number(amt),
        at = n(lim)
      if (!(sol > 0)) throw new Error('Enter an amount of SOL')
      const s2 = mode === 'spot' ? 'buy' : side > 0 ? 'long' : 'short'
      if (at) return simOrder({ m, sol, side: s2, at, lev: mode === 'lev' ? lev : undefined })
      return simTrade({ m, sol, side: s2, lev: mode === 'lev' ? lev : undefined, tp: n(tp), sl: n(sl) })
    },
    onSuccess: (r) => qc.setQueryData(['paper'], r.me),
  })
  const sell = useMutation({
    mutationFn: (x: [number, number]) => simClose(x[0], x[1]),
    onSuccess: (r) => qc.setQueryData(['paper'], r.me),
  })
  const liq = mode === 'lev' && price ? liqPrice(side, n(lim) || price, lev) : null
  const label = !session
    ? 'Connect wallet to trade'
    : n(lim)
      ? 'Place limit ' + (mode === 'spot' ? 'buy' : side > 0 ? 'long' : 'short')
      : mode === 'spot'
        ? 'Buy $' + sym
        : (side > 0 ? 'Long ' : 'Short ') + lev + 'x'
  return (
    <Card>
      <View style={[s.row, { gap: 6 }]}>
        {(['spot', 'lev'] as const).map((k) => (
          <Pressable
            key={k}
            onPress={() => setMode(k)}
            disabled={k === 'lev' && !perp}
            style={[s.chip, mode === k && s.chipOn, k === 'lev' && !perp && { opacity: 0.4 }]}
          >
            <Text style={s.chipT}>{k === 'spot' ? 'Spot' : 'Leverage'}</Text>
          </Pressable>
        ))}
        <Text style={{ color: C.dim, fontSize: 12, flex: 1, textAlign: 'right' }}>
          {session ? 'Free ' + sol(me.data?.sol) : 'Paper wallet: 100 SOL'}
        </Text>
      </View>
      {mode === 'lev' && (
        <>
          <View style={[s.row, { gap: 6 }]}>
            <Btn
              title="Long"
              kind={side > 0 ? 'pri' : 'sec'}
              onPress={() => setSide(1)}
              style={{ flex: 1, minHeight: 40, paddingVertical: 8, backgroundColor: side > 0 ? '#167a3a' : C.panel }}
            />
            <Btn
              title="Short"
              kind={side < 0 ? 'pri' : 'sec'}
              onPress={() => setSide(-1)}
              style={{ flex: 1, minHeight: 40, paddingVertical: 8, backgroundColor: side < 0 ? '#9a2232' : C.panel }}
            />
          </View>
          <View style={[s.row, { flexWrap: 'wrap', gap: 6 }]}>
            {[2, 3, 5, 10, 20, 50].map((x) => (
              <Pressable
                key={x}
                onPress={() => setLev(x)}
                style={[s.chip, { paddingVertical: 4 }, lev === x && s.chipOn]}
              >
                <Text style={s.chipT}>{x}x</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <View style={[s.row, { gap: 8 }]}>
        <Field label={mode === 'lev' ? 'Margin (SOL)' : 'Spend (SOL)'} v={amt} set={setAmt} />
        <Field label="Limit price (empty = market)" v={lim} set={setLim} ph={price ? px(price).replace('$', '') : ''} />
      </View>
      <View style={[s.row, { flexWrap: 'wrap', gap: 6 }]}>
        {['0.1', '0.5', '1', '5'].map((x) => (
          <Pressable key={x} onPress={() => setAmt(x)} style={[s.chip, { paddingVertical: 4 }, amt === x && s.chipOn]}>
            <Text style={s.chipT}>{x} SOL</Text>
          </Pressable>
        ))}
      </View>
      {!n(lim) && (
        <View style={[s.row, { gap: 8 }]}>
          <Field label="Take profit ($)" v={tp} set={setTp} />
          <Field label="Stop loss ($)" v={sl} set={setSl} />
        </View>
      )}
      {liq != null && (
        <Dim>
          Liquidated at about {px(liq)} ({lev}x, 0.06% fee each way)
        </Dim>
      )}
      <Btn title={label} busy={go.isPending} onPress={() => go.mutate()} />
      <Err e={go.error} />
      {go.isSuccess && <Text style={{ color: C.green }}>Done. It’s in your Portfolio tab.</Text>}

      {held.length > 0 && (
        <View style={{ gap: 6, marginTop: 6 }}>
          <H>You hold ${sym}</H>
          {held.map((p) => (
            <View key={p.id} style={{ gap: 6 }}>
              <Dim>
                {sol(p.sol)} in · worth {sol(p.v)} ·{' '}
                {p.pnl != null ? (p.pnl >= 0 ? '+' : '') + p.pnl.toFixed(3) + ' SOL' : ''}
              </Dim>
              <View style={[s.row, { gap: 6 }]}>
                {[
                  [0.25, 'Sell 25%'],
                  [0.5, '50%'],
                  [1, 'Sell all'],
                ].map(([f, t]) => (
                  <Btn
                    key={t as string}
                    title={t as string}
                    kind="sec"
                    busy={sell.isPending && sell.variables?.[0] === p.id && sell.variables?.[1] === f}
                    onPress={() => sell.mutate([p.id, f as number])}
                    style={{ flex: 1, minHeight: 38, paddingVertical: 6 }}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      )}
      {levPos.length > 0 && (
        <Dim>
          You have {levPos.length} leveraged position{levPos.length > 1 ? 's' : ''} here: manage them in Portfolio.
        </Dim>
      )}
      <Err e={sell.error} />
      <Dim style={{ fontSize: 11 }}>
        Spot fills are real Jupiter quotes with Terminal 7’s 0.5% fee and the network fee; each is graded against
        CoinGecko’s price. Practice only, not advice.
      </Dim>
    </Card>
  )
}

function Tape({ m }: { m: string }) {
  const t = useQuery({ queryKey: ['tape', m], queryFn: () => trades(m), refetchInterval: 5000 })
  return (
    <Card>
      <H>Latest trades</H>
      <Err e={t.error} />
      {(t.data || []).slice(0, 40).map((x, i) => {
        const buy = x.type === 'buy',
          big = (x.usdVolume || 0) >= 2500
        return (
          <View
            key={(x.txHash || '') + i}
            style={[
              s.row,
              {
                borderTopWidth: 1,
                borderTopColor: C.line,
                paddingTop: 5,
                borderLeftWidth: big ? 3 : 0,
                borderLeftColor: buy ? C.green : C.red,
                paddingLeft: big ? 6 : 0,
              },
            ]}
          >
            <Text style={{ color: buy ? C.green : C.red, width: 44, fontWeight: '700' }}>{buy ? 'Buy' : 'Sell'}</Text>
            <Text style={{ color: C.ink, flex: 1, fontWeight: big ? '800' : '400' }}>{usd(x.usdVolume)}</Text>
            <Text style={{ color: C.dim, width: 90 }}>{px(x.usdPrice)}</Text>
            <Text style={{ color: C.dim, width: 72, textAlign: 'right' }}>
              {x.traderAddress ? short(x.traderAddress) : ''}
            </Text>
          </View>
        )
      })}
      {!t.data?.length && <Dim>{t.isLoading ? 'Loading…' : 'No trades yet.'}</Dim>}
      <Dim style={{ fontSize: 11 }}>Trades: Jupiter · every pool · refreshed every 5 seconds</Dim>
    </Card>
  )
}

function Lev({ d, loading }: { d?: any; loading: boolean }) {
  if (loading) return <Dim>Loading…</Dim>
  if (!d || !d.oi)
    return (
      <Card>
        <H>No perp market</H>
        <Dim>No perp exchange lists this coin, so there’s no leverage to read. The paper terminal trades it spot.</Dim>
      </Card>
    )
  const lq = (d.lq || []).slice(-24),
    L = lq.reduce((a: number, x: number[]) => a + x[1], 0),
    S = lq.reduce((a: number, x: number[]) => a + x[2], 0)
  const fy = (d.f || 0) * 24 * 365 * 100
  return (
    <View style={{ gap: 10 }}>
      <Card>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <View>
            <Dim style={{ fontSize: 11 }}>Open interest</Dim>
            <Text style={{ color: C.ink, fontWeight: '800', fontSize: 18 }}>{usd(d.oi)}</Text>
            <Dim>
              {pct(d.oi24)} 24h · {d.nex} exchanges
            </Dim>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Dim style={{ fontSize: 11 }}>Funding a year</Dim>
            <Text style={{ color: fy >= 0 ? C.green : C.red, fontWeight: '800', fontSize: 18 }}>{pct(fy)}</Text>
            <Dim>{fy >= 0 ? 'longs pay shorts' : 'shorts pay longs'}</Dim>
          </View>
        </View>
      </Card>
      <Card>
        <H>Liquidated, last 24 h</H>
        <View
          style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: C.line }}
        >
          <View style={{ flex: L || 0.0001, backgroundColor: C.red }} />
          <View style={{ flex: S || 0.0001, backgroundColor: C.green }} />
        </View>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={{ color: C.red }}>Longs {usd(L)}</Text>
          <Text style={{ color: C.green }}>Shorts {usd(S)}</Text>
        </View>
      </Card>
      {d.liq && (
        <Card>
          <H>Who’s at risk</H>
          <Dim>
            Longs that would be liquidated below the price: {usd(d.liq.below)} · shorts above: {usd(d.liq.above)}{' '}
            (estimate)
          </Dim>
          {(d.liq.top || []).slice(0, 6).map((t: any[], i: number) => (
            <View key={i} style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={{ color: t[2] === 'l' ? C.red : C.green }}>
                {t[2] === 'l' ? 'Longs' : 'Shorts'} at {px(t[0])}
              </Text>
              <Text style={{ color: C.ink }}>{usd(t[1])}</Text>
            </View>
          ))}
        </Card>
      )}
      <Card>
        <H>By exchange</H>
        {(d.ex || []).slice(0, 12).map((e: any) => (
          <View key={e.n} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: C.ink, flex: 1 }}>{e.n}</Text>
            <Text style={{ color: C.dim, width: 90, textAlign: 'right' }}>
              {e.f != null ? pct(e.f * 24 * 365 * 100) : '—'}
            </Text>
            <Text style={{ color: C.ink, width: 80, textAlign: 'right' }}>{e.oi != null ? usd(e.oi) : '—'}</Text>
          </View>
        ))}
        <Dim style={{ fontSize: 11 }}>Funding a year · open interest. Public market data from each exchange.</Dim>
      </Card>
    </View>
  )
}

export function Odds({ m }: { m: string }) {
  const q = useQuery({ queryKey: ['coin', m], queryFn: () => coin(m) })
  const c = q.data
  const show = (c?.odds || []).filter((o) => [1, 3, 7, 14, 30].includes(o.d))
  return (
    <Card>
      <H>Will it survive?</H>
      <Err e={q.error} />
      {!c ? (
        <Dim>{q.isLoading ? 'Reading CoinGecko…' : ''}</Dim>
      ) : (
        <>
          <Dim>
            {c.now
              ? (c.now.alive ? 'Alive now' : 'Not alive now') +
                ': pool ' +
                usd(c.now.liq) +
                ', ' +
                usd(c.now.vol) +
                ' traded in 24 h (alive = ' +
                usd(c.rule?.liq) +
                '+ in pools and ' +
                usd(c.rule?.vol) +
                '+ a day).'
              : ''}
          </Dim>
          {show.length ? (
            <Dim>Of launches like this one, how many were still alive after:</Dim>
          ) : (
            <Dim>Not enough launches like it to give odds yet.</Dim>
          )}
          {show.map((o) => (
            <View key={o.k} style={[s.row, { gap: 8 }]}>
              <Text style={{ color: C.dim, width: 34 }}>{o.d}d</Text>
              <View style={{ flex: 1, height: 10, backgroundColor: C.line, borderRadius: 5, overflow: 'hidden' }}>
                <View
                  style={{
                    width: Math.max(1, Math.min(100, o.p)) + '%',
                    height: 10,
                    backgroundColor: o.p >= 10 ? C.green : o.p >= 3 ? C.amber : C.red,
                  }}
                />
              </View>
              <Text style={{ color: C.ink, width: 52, textAlign: 'right', fontWeight: '700' }}>{o.p.toFixed(1)}%</Text>
            </View>
          ))}
          {show.length > 0 && (
            <Dim style={{ fontSize: 11 }}>
              {show[0].own ? 'Matched on how it launched' : 'Average for its launchpad'} · {show[0].n.toLocaleString()}{' '}
              launches{c.at ? ' · launched ' + ago(c.at) + ' ago' : ''}
            </Dim>
          )}
          {(c.signs || []).map((g: any, i: number) => (
            <Text key={i} style={{ color: C.amber, fontSize: 13 }}>
              {typeof g === 'string' ? g : g.t}
            </Text>
          ))}
        </>
      )}
      <CgCredit />
    </Card>
  )
}
