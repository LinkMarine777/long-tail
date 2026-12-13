// The panel under the chart (Degen Emulator's dock): POSITIONS (open / bots / history / each fill vs CoinGecko), TRADES (the coin's
// live trades), OVERVIEW (leverage and liquidations, Will it survive?, the coin's numbers) and BRAIN (a plain-words read of the coin).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { AskBrain } from '@/components/brain'
import { Activity, Btn, CgCredit, Chip, Dim, Err, H, KV, Logo, Panel, Row, T, upDn } from '@/components/ui'
import { useSession } from '@/features/session'
import { Asset, coin, Derivs, paperMe, paperReset, Pos2, simAdd, simClose, simEdit, trades } from '@/utils/api'
import { ago, pct, px, short, sol, usd } from '@/utils/fmt'

const KIND: Record<string, string> = {
  spot: 'Spot',
  perp: 'Leverage',
  order: 'Limit order',
  bot: 'Bot',
  grid: 'Grid',
  lp: 'Liquidity',
}

// ---------------- POSITIONS ----------------
export function Positions({ openCoin }: { openCoin: (m: string) => void }) {
  const { session, signIn, signOut } = useSession()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['paper'], queryFn: paperMe, enabled: !!session, refetchInterval: 15000 })
  const [sub, setSub] = useState<'open' | 'bots' | 'hist' | 'cg'>('open')
  const conn = useMutation({ mutationFn: signIn, onSuccess: () => qc.invalidateQueries() })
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
  if (!session)
    return (
      <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, gap: 8 }}>
        <T w="b" size={16}>
          Your paper wallet starts with 100 SOL.
        </T>
        <Dim size={14} style={{ textAlign: 'center', lineHeight: 20 }}>
          Trade any coin by hand, with leverage, or let a bot trade for you. Nothing real is sent: your wallet only
          signs a message to prove it’s yours.
        </Dim>
        <Btn
          title="Sign in free"
          size="s"
          busy={conn.isPending}
          onPress={() => conn.mutate()}
          style={{ marginTop: 6, paddingHorizontal: 22 }}
        />
        <Err e={conn.error} />
      </View>
    )
  const d = q.data as any
  const all: Pos2[] = d?.pos || []
  const pos = all.filter((p) => (sub === 'bots' ? p.k === 'bot' : p.k !== 'bot'))
  const busy = close.isPending || add.isPending || edit.isPending
  const n = (x: string) => (x.trim() === '' ? null : Number(x))
  const fills = (d?.tr || []).filter((x: any) => x.k === 'spot' && x.side === 1 && x.px && x.cg)
  const inp = {
    flex: 1,
    color: C.ink,
    fontFamily: F.m,
    fontSize: 15,
    backgroundColor: C.inp,
    borderColor: C.ln2,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  } as const
  return (
    <View style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Dim size={12}>Worth now</Dim>
          <T w="b" size={22}>
            {sol(d?.eq, 3)}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T w="b" size={15} c={upDn(d?.pnl)}>
            {d ? (d.pnl >= 0 ? '+' : '') + d.pnl.toFixed(3) + ' SOL' : '—'}
          </T>
          <Dim size={12}>
            {pct(d?.pct)} · free {sol(d?.sol, 2)}
          </Dim>
        </View>
      </Row>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {(
          [
            ['open', 'OPEN'],
            ['bots', 'BOTS'],
            ['hist', 'HISTORY'],
            ['cg', 'VS COINGECKO'],
          ] as const
        ).map(([k, t]) => (
          <Chip key={k} on={sub === k} onPress={() => setSub(k)}>
            {t}
          </Chip>
        ))}
      </Row>
      <Err e={q.error || close.error || add.error || edit.error} />
      {sub === 'open' || sub === 'bots' ? (
        <>
          {!pos.length && (
            <Dim style={{ paddingVertical: 10 }}>
              {sub === 'bots'
                ? 'No bot running. Tap BUY, then Bots, to start one.'
                : 'Nothing open. Tap BUY to make a trade.'}
            </Dim>
          )}
          {pos.map((p) => {
            const isP = p.k === 'perp'
            return (
              <View key={p.id} style={{ borderTopWidth: 1, borderTopColor: C.ln, paddingTop: 10, gap: 8 }}>
                <Pressable onPress={() => p.m && p.k !== 'bot' && openCoin(p.m)}>
                  <Row>
                    <Logo uri={p.i} size={32} fallback={p.s} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T w="b" size={14.5} numberOfLines={1}>
                        {p.k === 'bot' ? p.name || p.s : '$' + p.s}{' '}
                        <T size={12.5} c={isP ? (p.side! > 0 ? C.gn : C.rd) : C.dim}>
                          {KIND[p.k] || p.k}
                          {isP ? ' · ' + (p.side! > 0 ? 'long ' : 'short ') + p.lev + 'x' : ''}
                          {p.k === 'order' ? ' · ' + p.oside + ' at ' + px(p.lim) : ''}
                        </T>
                      </T>
                      <Dim size={12} numberOfLines={1}>
                        in {sol(p.sol)}
                        {p.px && p.k !== 'order' && p.k !== 'bot' ? ' · entry ' + px(p.px) + ' · now ' + px(p.now) : ''}
                        {isP && p.liq ? ' · liq ' + px(p.liq) : ''}
                        {p.tp ? ' · TP ' + px(p.tp) : ''}
                        {p.sl ? ' · SL ' + px(p.sl) : ''}
                      </Dim>
                      {p.k === 'bot' && !!p.kids?.length && (
                        <Dim size={12} numberOfLines={1}>
                          Holding {p.kids.map((k) => '$' + k.s).join(', ')}
                        </Dim>
                      )}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T w="s" size={14}>
                        {sol(p.v)}
                      </T>
                      {p.k !== 'order' && p.pnl != null && (
                        <T w="s" size={12.5} c={upDn(p.pnl)}>
                          {(p.pnl >= 0 ? '+' : '') + p.pnl.toFixed(3)}
                        </T>
                      )}
                    </View>
                  </Row>
                </Pressable>
                <Row gap={6} style={{ flexWrap: 'wrap' }}>
                  {(p.k === 'spot' || isP) &&
                    (
                      [
                        [0.25, '25%'],
                        [0.5, '50%'],
                        [1, p.k === 'spot' ? 'Sell all' : 'Close'],
                      ] as [number, string][]
                    ).map(([f, t]) => (
                      <Btn
                        key={t}
                        title={t}
                        kind="sec"
                        size="s"
                        disabled={busy}
                        onPress={() => close.mutate([p.id, f])}
                      />
                    ))}
                  {(p.k === 'order' || p.k === 'bot' || p.k === 'grid' || p.k === 'lp') && (
                    <Btn
                      title={p.k === 'order' ? 'Cancel' : p.k === 'bot' ? 'Stop bot' : 'Close'}
                      kind="sec"
                      size="s"
                      disabled={busy}
                      onPress={() => close.mutate([p.id, 1])}
                    />
                  )}
                  {(p.k === 'spot' || isP) && (
                    <Btn
                      title={open === p.id ? 'Done' : isP ? 'Add / TP-SL' : 'TP / SL'}
                      kind="sec"
                      size="s"
                      onPress={() => {
                        setOpen(open === p.id ? null : p.id)
                        setTp(p.tp ? String(p.tp) : '')
                        setSl(p.sl ? String(p.sl) : '')
                      }}
                    />
                  )}
                </Row>
                {open === p.id && (
                  <View style={{ gap: 8 }}>
                    <Row gap={8}>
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
                      <Btn title="Save" size="s" disabled={busy} onPress={() => edit.mutate([p.id, n(tp), n(sl)])} />
                    </Row>
                    {isP && (
                      <Row gap={8}>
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
                          size="s"
                          disabled={busy}
                          onPress={() => add.mutate([p.id, Number(more), 'size'])}
                        />
                        <Btn
                          title="Add margin"
                          kind="sec"
                          size="s"
                          disabled={busy}
                          onPress={() => add.mutate([p.id, Number(more), 'margin'])}
                        />
                      </Row>
                    )}
                  </View>
                )}
              </View>
            )
          })}
        </>
      ) : sub === 'hist' ? (
        !(d?.hist || []).length ? (
          <Dim>No closed trades yet.</Dim>
        ) : (
          (d.hist || []).slice(0, 30).map((h: any) => {
            const r = h.rp ?? (h.out != null ? h.out - h.sol : null)
            return (
              <Row
                key={h.id}
                style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.ln, paddingTop: 8 }}
              >
                <T size={14} style={{ flex: 1 }} numberOfLines={1}>
                  {h.k === 'bot' ? h.s : '$' + h.s}{' '}
                  <T size={12.5} c={C.dim}>
                    {KIND[h.k] || h.k} · {ago(h.xat)} ago
                  </T>
                </T>
                <T w="s" size={14} c={r == null ? C.dim : upDn(r)}>
                  {r == null ? h.why || '' : (r >= 0 ? '+' : '') + r.toFixed(3) + ' SOL'}
                </T>
              </Row>
            )
          })
        )
      ) : (
        <View style={{ gap: 8 }}>
          <Dim size={13}>
            Each paper buy’s price against CoinGecko’s price at that moment: what a real swap would have cost you over
            the market.
          </Dim>
          {d?.xr?.cg != null && (
            <T w="b" c={d.xr.cg > 1 ? C.am : C.gn}>
              Average {pct(d.xr.cg, 2)} over CoinGecko on {d.xr.n} buys
            </T>
          )}
          {!fills.length && <Dim>No graded buys yet.</Dim>}
          {fills.slice(0, 15).map((f: any) => {
            const g = (f.px / f.cg - 1) * 100
            return (
              <Row key={f.id} style={{ borderTopWidth: 1, borderTopColor: C.ln, paddingTop: 8 }}>
                <View style={{ flex: 1 }}>
                  <T size={14}>Bought ${f.s}</T>
                  <Dim size={12}>
                    {sol(f.sol)} at {px(f.px)} · {ago(f.at)} ago
                  </Dim>
                </View>
                <T w="b" size={14} c={g > 1 ? C.am : C.gn}>
                  {pct(g, 2)}
                </T>
              </Row>
            )
          })}
          <CgCredit what="Market prices: data provided by" />
        </View>
      )}
      <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
        <Pressable
          onPress={() =>
            Alert.alert(
              'Start over?',
              'Back to 100 SOL. This takes you out of this week’s competition until the next week starts.',
              [{ text: 'Cancel' }, { text: 'Start over', style: 'destructive', onPress: () => reset.mutate() }],
            )
          }
        >
          <T size={13} c={C.rd}>
            Start over
          </T>
        </Pressable>
        <Pressable onPress={() => router.push('/ranks' as any)}>
          <T size={13} c={C.ac2}>
            Weekly competition ›
          </T>
        </Pressable>
        <Pressable onPress={() => signOut()}>
          <T size={13} c={C.dim}>
            {short(session.w)} · Disconnect
          </T>
        </Pressable>
      </Row>
    </View>
  )
}

// ---------------- TRADES ----------------
export function Tape({ m, sym }: { m: string; sym: string }) {
  const t = useQuery({ queryKey: ['tape', m], queryFn: () => trades(m), refetchInterval: 5000 })
  const rows = (t.data || []).slice(0, 50)
  const big = (u?: number) => (u || 0) >= 2500
  return (
    <View>
      <Row style={{ paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.ln }}>
        {['Age', 'Side', 'USD', sym, 'Price', 'Who'].map((h, i) => (
          <T
            key={h}
            size={11}
            c={C.dim}
            style={[{ flex: [0.7, 1.1, 1.1, 1.2, 1.2, 1][i] }, i >= 2 && { textAlign: 'right' }]}
          >
            {h.toUpperCase()}
          </T>
        ))}
      </Row>
      {rows.map((x, i) => {
        const buy = x.type === 'buy',
          col = buy ? C.gn : C.rd,
          qty = x.usdVolume && x.usdPrice ? x.usdVolume / x.usdPrice : null
        return (
          <Row
            key={(x.txHash || '') + i}
            gap={0}
            style={{
              paddingVertical: 7,
              borderBottomWidth: 1,
              borderBottomColor: C.ln,
              borderLeftWidth: big(x.usdVolume) ? 3 : 0,
              borderLeftColor: col,
              paddingLeft: big(x.usdVolume) ? 5 : 0,
              backgroundColor: buy
                ? `rgba(46,229,157,${Math.min(0.14, (x.usdVolume || 0) / 40000)})`
                : `rgba(255,77,94,${Math.min(0.14, (x.usdVolume || 0) / 40000)})`,
            }}
          >
            <T mono size={11.5} c={C.dim} style={{ flex: 0.7 }}>
              {x.timestamp ? ago(Date.parse(x.timestamp) / 1000) : ''}
            </T>
            <T w="b" size={12} c={col} style={{ flex: 1.1 }}>
              {big(x.usdVolume) ? 'BIG ' : ''}
              {buy ? 'BUY' : 'SELL'}
            </T>
            <T w="s" size={12.5} c={col} style={{ flex: 1.1, textAlign: 'right' }}>
              {(x.usdVolume || 0) < 1 ? '<$1' : usd(x.usdVolume)}
            </T>
            <T mono size={11.5} c={C.txt2} style={{ flex: 1.2, textAlign: 'right' }} numberOfLines={1}>
              {qty == null
                ? ''
                : qty >= 1e6
                  ? (qty / 1e6).toFixed(2) + 'M'
                  : qty >= 1e3
                    ? (qty / 1e3).toFixed(1) + 'K'
                    : qty.toPrecision(3)}
            </T>
            <T mono size={11.5} c={C.txt2} style={{ flex: 1.2, textAlign: 'right' }} numberOfLines={1}>
              {px(x.usdPrice)}
            </T>
            <T mono size={11} c={C.dim} style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>
              {x.traderAddress ? x.traderAddress.slice(0, 4) : ''}
            </T>
          </Row>
        )
      })}
      {!rows.length && (t.isLoading ? <Activity /> : <Dim style={{ padding: 12 }}>No trades yet.</Dim>)}
      <Dim size={11.5} style={{ paddingTop: 8 }}>
        Every trade on every pool, from Jupiter, refreshed every 5 seconds. Big = $2,500+.
      </Dim>
    </View>
  )
}

// ---------------- OVERVIEW ----------------
export function OverviewOld({ m, a, d }: { m: string; a?: Asset | null; d?: Derivs }) {
  return (
    <View style={{ gap: 12 }}>
      <Lev d={d} />
      <Odds m={m} />
      <Panel>
        <H>The coin</H>
        <KV k="Market cap" v={usd(a?.mcap)} />
        <KV k="Fully diluted" v={usd(a?.fdv)} />
        <KV k="Liquidity" v={usd(a?.liquidity)} />
        <KV
          k="Holders"
          v={
            (a?.holderCount?.toLocaleString() || '—') +
            (a?.stats24h?.holderChange != null ? '  ' + pct(a.stats24h.holderChange) : '')
          }
        />
        <KV k="Bought / sold 24 h" v={usd(a?.stats24h?.buyVolume) + ' / ' + usd(a?.stats24h?.sellVolume)} />
        <KV k="Organic score" v={a?.organicScore != null ? Math.round(a.organicScore) + ' / 100' : '—'} />
        <KV k="Launchpad" v={a?.launchpad || '—'} />
        <Dim size={11.5}>Coin data: Jupiter (every pool).</Dim>
      </Panel>
    </View>
  )
}
export function Lev({ d }: { d?: Derivs }) {
  if (!d) return null
  if (!d.oi)
    return (
      <Panel>
        <H>Leverage</H>
        <Dim>No perp exchange lists this coin, so there’s no open interest, funding or liquidations to read.</Dim>
      </Panel>
    )
  const lq = (d.lq || []).slice(-24),
    L = lq.reduce((s, x) => s + x[1], 0),
    S = lq.reduce((s, x) => s + x[2], 0)
  const fy = (d.f || 0) * 24 * 365 * 100
  return (
    <Panel>
      <H>Leverage</H>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Dim size={12}>Open interest</Dim>
          <T w="b" size={19}>
            {usd(d.oi)}
          </T>
          <Dim size={12}>
            {pct(d.oi24)} 24h · {d.nex} exchanges
          </Dim>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Dim size={12}>Funding a year</Dim>
          <T w="b" size={19} c={upDn(fy)}>
            {pct(fy)}
          </T>
          <Dim size={12}>{fy >= 0 ? 'longs pay shorts' : 'shorts pay longs'}</Dim>
        </View>
      </Row>
      <Dim size={12.5}>Liquidated, last 24 h</Dim>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: C.pn3 }}>
        <View style={{ flex: L || 0.0001, backgroundColor: C.rd }} />
        <View style={{ flex: S || 0.0001, backgroundColor: C.gn }} />
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <T w="s" size={13} c={C.rd}>
          Longs {usd(L)}
        </T>
        <T w="s" size={13} c={C.gn}>
          Shorts {usd(S)}
        </T>
      </Row>
      {d.liq && (
        <>
          <Dim size={12.5}>
            Who’s at risk: longs below the price {usd(d.liq.below)} · shorts above {usd(d.liq.above)} (estimate)
          </Dim>
          {(d.liq.top || []).slice(0, 5).map((t, i) => (
            <KV
              key={i}
              k={(t[2] === 'l' ? 'Longs at ' : 'Shorts at ') + px(t[0])}
              v={usd(t[1])}
              vc={t[2] === 'l' ? C.rd : C.gn}
            />
          ))}
        </>
      )}
      {(d.ex || []).slice(0, 8).map((e) => (
        <Row key={e.n} style={{ justifyContent: 'space-between' }}>
          <T size={13} style={{ flex: 1 }}>
            {e.n}
          </T>
          <T mono size={12} c={C.dim} style={{ width: 80, textAlign: 'right' }}>
            {e.f != null ? pct(e.f * 24 * 365 * 100) : '—'}
          </T>
          <T mono size={12} style={{ width: 78, textAlign: 'right' }}>
            {e.oi != null ? usd(e.oi) : '—'}
          </T>
        </Row>
      ))}
      <Dim size={11.5}>By exchange: funding a year · open interest. Public market data from each exchange.</Dim>
    </Panel>
  )
}
export function Odds({ m }: { m: string }) {
  const q = useQuery({ queryKey: ['coin', m], queryFn: () => coin(m) })
  const c = q.data
  const show = (c?.odds || []).filter((o) => [1, 3, 7, 14, 30].includes(o.d))
  return (
    <Panel>
      <H>Will it survive?</H>
      <Err e={q.error} />
      {!c ? (
        q.isLoading ? (
          <Activity />
        ) : null
      ) : (
        <>
          {!!c.now && (
            <T size={13.5} c={c.now.alive ? C.gn : C.am}>
              {c.now.alive ? 'Alive now' : 'Not alive now'}
              <T size={13} c={C.dim}>
                {' '}
                · pool {usd(c.now.liq)}, {usd(c.now.vol)} traded in 24 h
              </T>
            </T>
          )}
          <Dim size={13}>
            {show.length
              ? 'Of launches like this one, still alive after:'
              : 'Not enough launches like it to give odds yet.'}
          </Dim>
          {show.map((o) => (
            <Row key={o.k} gap={8}>
              <T mono size={12} c={C.dim} style={{ width: 30 }}>
                {o.d}d
              </T>
              <View style={{ flex: 1, height: 10, backgroundColor: C.pn3, borderRadius: 5, overflow: 'hidden' }}>
                <View
                  style={{
                    width: (Math.max(1, Math.min(100, o.p)) + '%') as any,
                    height: 10,
                    backgroundColor: o.p >= 10 ? C.gn : o.p >= 3 ? C.am : C.rd,
                  }}
                />
              </View>
              <T w="b" size={13} style={{ width: 52, textAlign: 'right' }}>
                {o.p.toFixed(1)}%
              </T>
            </Row>
          ))}
          {show.length > 0 && (
            <Dim size={11.5}>
              {show[0].own ? 'Matched on how it launched' : 'Average for its launchpad'} · {show[0].n.toLocaleString()}{' '}
              launches
              {c.at ? ' · launched ' + ago(c.at) + ' ago' : ''}
            </Dim>
          )}
          {(c.signs || []).map((g: any, i: number) => (
            <T key={i} size={13} c={C.am}>
              {typeof g === 'string' ? g : g.t}
            </T>
          ))}
        </>
      )}
      <CgCredit />
    </Panel>
  )
}

// ---------------- BRAIN ----------------
export const BrainTab = ({ m }: { m: string }) => <AskBrain q0={m} />
