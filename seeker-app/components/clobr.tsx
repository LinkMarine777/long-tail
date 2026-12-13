// CLOBr, as the token page's CLOBr ANALYTICS (the bot's hour-delayed copy of CLOBr's data): the score, support and resistance
// near the price and the walls, what the top 20 / 50 / 100 holders did, open limit orders, DCA orders, LP pools, the biggest
// holders with what each one is (pool, creator, team, sniper...).
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { C } from '@/constants/theme'
import { Split } from '@/components/tape'
import { Activity, Chip, Dim, Panel, Row, T } from '@/components/ui'
import { clobr, depth, holderLabels } from '@/utils/api'
import { ago, pct, px, short, usd } from '@/utils/fmt'

const OR = '#e86711'
const minsSince = (t: number) => Math.max(1, Math.round((Date.now() - t) / 60000))
const CLOBR = 'https://clobr.io/premium?ref=DF92VC53'
const HL: Record<string, [string, string]> = {
  creator: ['CREATOR', '#a78bfa'],
  team: ['TEAM', '#c084fc'],
  linked: ['LINKED', '#f472b6'],
  pool: ['POOL', '#64748b'],
  locked: ['LOCKED', '#94a3b8'],
  program: ['PROGRAM', '#7c8db5'],
  burned: ['BURNED', '#94a3b8'],
  exchange: ['EXCHANGE', '#fbbf24'],
  stonkfun: ['STONKFUN', '#8dc63f'],
}
const Title = ({ t, r }: { t: string; r?: string }) => (
  <Row style={{ justifyContent: 'space-between' }}>
    <T w="b" size={13} style={{ letterSpacing: 1 }}>
      {t}
    </T>
    {!!r && <Dim size={11.5}>{r}</Dim>}
  </Row>
)
const Tag = ({ t, c }: { t: string; c: string }) => (
  <View style={{ borderWidth: 1, borderColor: c, borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1 }}>
    <T w="b" size={9} c={c}>
      {t}
    </T>
  </View>
)

export function ClobrTab({ m, sym, price }: { m: string; sym: string; price?: number }) {
  const q = useQuery({ queryKey: ['clobr', m], queryFn: () => clobr(m), refetchInterval: 600000 })
  const dp = useQuery({ queryKey: ['depth', m], queryFn: () => depth(m), refetchInterval: 600000 })
  const hl = useQuery({ queryKey: ['hl', m], queryFn: () => holderLabels(m), staleTime: 600000 })
  const [win, setWin] = useState<'1d' | '7d' | '30d'>('7d')
  const CL = q.data && !q.data.error && q.data.mint === m ? q.data : null
  const D = dp.data && dp.data.levels?.length ? dp.data : null
  if (q.isLoading) return <Activity />
  const sc = CL?.score?.score
  const p = D?.price || price || 0
  const band = (f: number) => {
    let s = 0,
      r = 0
    ;(D?.levels || []).forEach(([x, a, b]) => {
      if (x >= p * (1 - f) && x <= p * (1 + f)) {
        s += a || 0
        r += b || 0
      }
    })
    return [s, r]
  }
  const [s10, r10] = band(0.1),
    [s25, r25] = band(0.25)
  const walls = D
    ? [
        ...D.levels
          .filter((l) => l[0] < p && l[0] >= p * 0.7 && l[1] > 0)
          .map((l) => ({ b: true, price: l[0], u: l[1] }))
          .sort((a, b) => b.u - a.u)
          .slice(0, 3),
        ...D.levels
          .filter((l) => l[0] > p && l[0] <= p * 1.3 && l[2] > 0)
          .map((l) => ({ b: false, price: l[0], u: l[2] }))
          .sort((a, b) => b.u - a.u)
          .slice(0, 3),
      ].sort((a, b) => b.price - a.price)
    : []
  const W = CL?.whales && !CL.whales.none ? CL.whales : null
  const lim = CL?.limits?.orders || []
  const dca = (CL?.dca?.orders || []) as any[]
  const pools = (CL?.dlmm?.pools || []) as any[]
  const wl = (W?.wallets || []) as any[]
  const f = (side: string, k: string) => dca.filter((o) => o.side === side && o.active).reduce((t, o) => t + (o[k] || 0), 0)
  const B = lim.filter((o: any) => o.side === 'B'),
    S = lim.filter((o: any) => o.side === 'S')
  const sb = B.reduce((t: number, o: any) => t + (o.usd || 0), 0),
    ss = S.reduce((t: number, o: any) => t + (o.usd || 0), 0)
  const age = CL?.fetchedAt ? minsSince(CL.fetchedAt) : null
  return (
    <View style={{ gap: 12 }}>
      <Panel style={{ borderColor: OR }}>
        <T w="b" size={18} c={OR}>
          CLOBr ANALYTICS
        </T>
        <Dim size={12.5}>${sym} liquidity, whale and order-flow data from CLOBr</Dim>
        <T size={12} c={C.am}>
          Delayed{age ? ' · updated ' + (age < 60 ? age + 'm' : Math.round(age / 60) + 'h') + ' ago' : ''} · real time with CLOBr Pro · free
          7-day trial
        </T>
        {sc != null && (
          <Row gap={12} style={{ marginTop: 4 }}>
            <View
              style={{
                width: 58,
                height: 58,
                borderRadius: 29,
                borderWidth: 3,
                borderColor: sc >= 60 ? C.gn : sc >= 40 ? C.am : C.rd,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T w="b" size={19}>
                {Math.round(sc)}
              </T>
            </View>
            <View style={{ flex: 1 }}>
              <Dim size={11.5}>CLOBr score</Dim>
              <T size={13.5}>{CL.score.msg}</T>
            </View>
          </Row>
        )}
        <Pressable
          onPress={() => Linking.openURL(CLOBR)}
          style={{ alignSelf: 'flex-start', borderWidth: 1, borderColor: OR, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, marginTop: 4 }}
        >
          <T w="b" size={12} c={OR}>
            VIEW MORE ON CLOBr ›
          </T>
        </Pressable>
      </Panel>

      {D && (
        <Panel>
          <Title t="LIQUIDITY" r={'price ' + px(p)} />
          <Split b={s10} s={r10} lb={'Support within 10% ' + usd(s10)} ls={'Resistance ' + usd(r10)} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Dim size={12}>Within 25%</Dim>
            <T size={12.5}>
              <T size={12.5} c={C.gn}>
                {usd(s25)}
              </T>
              {' / '}
              <T size={12.5} c={C.rd}>
                {usd(r25)}
              </T>
            </T>
          </Row>
          {walls.length > 0 && <Dim size={11}>WALLS · heaviest liquidity within 30%</Dim>}
          {walls.map((w, i) => (
            <Row key={i} style={{ justifyContent: 'space-between' }}>
              <T w="b" size={12} c={w.b ? C.gn : C.rd} style={{ width: 70 }}>
                {w.b ? 'SUPPORT' : 'RESIST'}
              </T>
              <T mono size={12} style={{ flex: 1 }}>
                {px(w.price)}
              </T>
              <Dim size={12} style={{ width: 60, textAlign: 'right' }}>
                {pct((w.price / p - 1) * 100)}
              </Dim>
              <T w="s" size={12.5} style={{ width: 70, textAlign: 'right' }}>
                {usd(w.u)}
              </T>
            </Row>
          ))}
        </Panel>
      )}

      {W?.summary && (
        <Panel>
          <Title t="WHALES" r={W.at ? 'as of ' + ago(Date.parse(W.at) / 1000) + ' ago' : ''} />
          <Row gap={6}>
            {(['1d', '7d', '30d'] as const).map((k) => (
              <Chip key={k} on={win === k} onPress={() => setWin(k)}>
                {k.toUpperCase()}
              </Chip>
            ))}
          </Row>
          <Row gap={8}>
            {['top20', 'top50', 'top100'].map((t) => {
              const n = +t.slice(3),
                acc = W.summary.accumulating?.[t]?.[win],
                neu = W.summary.new_wallets?.[t]?.[win],
                net = W.summary.net_flow?.[t]?.[win]?.net
              return (
                <View key={t} style={{ flex: 1, backgroundColor: C.pn2, borderRadius: 10, padding: 9, gap: 4 }}>
                  <Dim size={11}>Top {n}</Dim>
                  <T w="b" size={17}>
                    {acc ?? '—'}
                    <Dim size={11}>/{n} adding</Dim>
                  </T>
                  <View style={{ height: 4, borderRadius: 2, backgroundColor: C.pn3 }}>
                    <View style={{ width: (Math.min(100, ((acc || 0) / n) * 100) + '%') as any, height: 4, borderRadius: 2, backgroundColor: C.gn }} />
                  </View>
                  <Dim size={11}>{neu ? '+' + neu + ' new' : 'no new wallets'}</Dim>
                  {net != null && (
                    <T size={11.5} c={net >= 0 ? C.gn : C.rd} numberOfLines={1}>
                      {net >= 0 ? '+' : '-'}
                      {usd(Math.abs(net)).replace('$', '')} {sym}
                    </T>
                  )}
                </View>
              )
            })}
          </Row>
          {(() => {
            const sp = ((W.spark || []) as any[]).slice(-({ '1d': 1, '7d': 7, '30d': 30 } as const)[win])
            const mx = Math.max(1, ...sp.map((d) => Math.abs(d.net || 0)))
            return sp.length > 1 ? (
              <View>
                <Row gap={2} style={{ height: 44, alignItems: 'center' }}>
                  {sp.map((d, i) => {
                    const h = (Math.abs(d.net || 0) / mx) * 20
                    return (
                      <View key={i} style={{ flex: 1, height: 44, justifyContent: 'center' }}>
                        <View
                          style={{
                            height: Math.max(1, h),
                            backgroundColor: d.net >= 0 ? C.gn : C.rd,
                            marginTop: d.net >= 0 ? -h : h,
                          }}
                        />
                      </View>
                    )
                  })}
                </Row>
                <Dim size={11}>Top 100, net bought / sold per day</Dim>
              </View>
            ) : null
          })()}
        </Panel>
      )}

      {lim.length > 0 && (
        <Panel>
          <Title t="LIMIT ORDERS" r={(CL.limits.count || lim.length) + ' open'} />
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Dim size={11}>Waiting to buy</Dim>
              <T w="b" size={18} c={C.gn}>
                {usd(sb)} <Dim size={11.5}>· {B.length} orders</Dim>
              </T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Dim size={11}>Waiting to sell</Dim>
              <T w="b" size={18} c={C.rd}>
                {usd(ss)} <Dim size={11.5}>· {S.length}</Dim>
              </T>
            </View>
          </Row>
          <Split b={sb} s={ss} />
          <Dim size={11}>Closest to the price</Dim>
          {lim
            .slice()
            .sort((a: any, b: any) => Math.abs(a.away ?? 9) - Math.abs(b.away ?? 9))
            .slice(0, 8)
            .map((o: any, i: number) => (
              <Row key={i} style={{ justifyContent: 'space-between' }}>
                <T w="b" size={12} c={o.side === 'B' ? C.gn : C.rd} style={{ width: 40 }}>
                  {o.side === 'B' ? 'BUY' : 'SELL'}
                </T>
                <T mono size={12} style={{ flex: 1 }}>
                  {px(o.price)}
                </T>
                <Dim size={12} style={{ width: 60, textAlign: 'right' }}>
                  {o.away == null ? '—' : pct(o.away * 100)}
                </Dim>
                <T w="s" size={12.5} style={{ width: 66, textAlign: 'right' }}>
                  {usd(o.usd)}
                </T>
              </Row>
            ))}
        </Panel>
      )}

      {dca.length > 0 && (
        <Panel>
          <Title t="DCA ORDERS" r={(CL.dca.count || dca.length) + ' active'} />
          {(() => {
            const b24 = f('B', 'h24'),
              s24 = f('S', 'h24'),
              net = b24 - s24
            return (
              <>
                <T w="b" size={16} c={net >= 0 ? C.gn : C.rd}>
                  {net >= 0 ? 'NET BUY ' : 'NET SELL '}
                  {usd(Math.abs(net))} <Dim size={11.5}>scheduled for the next 24 h</Dim>
                </T>
                <Split b={b24} s={s24} lb={'buys ' + usd(b24)} ls={'sells ' + usd(s24)} />
                <Dim size={11.5}>
                  Next hour: {usd(f('B', 'h1'))} buys · {usd(f('S', 'h1'))} sells
                </Dim>
              </>
            )
          })()}
        </Panel>
      )}

      {pools.length > 0 && (
        <Panel>
          <Title t="LP POOLS" r="Meteora DLMM · last 1h" />
          {pools.map((pl) => (
            <View key={pl.id} style={{ gap: 4, paddingVertical: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T w="s" size={13.5}>
                  {pl.pair}
                </T>
                <Dim size={11.5}>
                  bin {pl.bin ?? '?'} · fee {pl.fee ?? '?'}%
                </Dim>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                {[
                  ['TVL', usd(pl.tvl)],
                  ['1h volume', usd(pl.vol1h)],
                  ['1h fees', usd(pl.fees1h)],
                  ['1h yield', pl.yield == null ? '—' : (pl.yield * 100).toFixed(2) + '%'],
                ].map(([k, v]) => (
                  <View key={k}>
                    <Dim size={10.5}>{k}</Dim>
                    <T size={12.5}>{v}</T>
                  </View>
                ))}
              </Row>
            </View>
          ))}
        </Panel>
      )}

      {wl.length > 0 && (
        <Panel>
          <Title t="BIGGEST HOLDERS" r="7 days" />
          {hl.data?.G && (
            <Dim size={12}>
              Free to sell {(+hl.data.sell).toFixed(1)}% · top 10 people {(+hl.data.t10p).toFixed(1)}%
            </Dim>
          )}
          {wl.map((x) => {
            const r = hl.data?.w?.[x.owner],
              g = r?.[0],
              tags: string[] = r?.[1] || [],
              nm = r?.[2]
            return (
              <Row key={x.owner} gap={8} style={{ paddingVertical: 3 }}>
                <Dim size={11.5} style={{ width: 20 }}>
                  {x.rank}
                </Dim>
                <View style={{ flex: 1, gap: 3 }}>
                  <Pressable onPress={() => Linking.openURL('https://solscan.io/account/' + x.owner)}>
                    <T size={12.5} c={C.ac2} numberOfLines={1}>
                      {nm && g === 'people' ? nm : short(x.owner)}
                    </T>
                  </Pressable>
                  <Row gap={4} style={{ flexWrap: 'wrap' }}>
                    {g && HL[g] && <Tag t={HL[g][0]} c={HL[g][1]} />}
                    {tags
                      .filter((t) => t !== 'known' && t !== 'dev')
                      .map((t) => (
                        <Tag key={t} t={t === 'lp' ? 'LP' : t.toUpperCase()} c={/sniper|insider|bundl|block/.test(t) ? C.am : C.dim} />
                      ))}
                  </Row>
                </View>
                <T w="s" size={12.5}>
                  {usd(x.balance).replace('$', '')}
                </T>
                <T size={12} c={x.d7 == null || x.d7 === 0 ? C.dim : x.d7 > 0 ? C.gn : C.rd} style={{ width: 54, textAlign: 'right' }}>
                  {x.d7 == null ? '—' : x.d7 === 0 ? 'same' : pct(x.d7)}
                </T>
              </Row>
            )
          })}
        </Panel>
      )}
      {!CL && !D && <Dim style={{ padding: 8 }}>Nothing on CLOBr for ${sym} right now. It shows up here as soon as there is.</Dim>}
      <Dim size={11.5}>Data: CLOBr (hour-delayed copy). Holder labels: Terminal 7.</Dim>
    </View>
  )
}
