// OVERVIEW, as the token page's: SUMMARY (at a glance: REAL / CLOBr / organic scores, safety, net flow, holders; TRADING by 5m /
// 1h / 6h / 24h with money in and out; HOLDERS by what they are; REWARDS for a coin that pays its holders; ABOUT; WILL IT SURVIVE?
// for a young coin) then the sub-tabs the coin has: DERIVATIVES, LEND, NEWS.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { C } from '@/constants/theme'
import { Lev, Odds } from '@/components/dock'
import { Split } from '@/components/tape'
import { Chip, Dim, KV, Panel, Row, T, upDn } from '@/components/ui'
import { Asset, clobr, coinLend, coinNews, Derivs, holderLabels, realScore, St, tokenInfo } from '@/utils/api'
import { ago, pct, px, short, usd } from '@/utils/fmt'

const daysSince = (t: string) => (Date.now() - Date.parse(t)) / 864e5
const Title = ({ t, r }: { t: string; r?: string }) => (
  <Row style={{ justifyContent: 'space-between' }}>
    <T w="b" size={13} style={{ letterSpacing: 1 }}>
      {t}
    </T>
    {!!r && <Dim size={11.5}>{r}</Dim>}
  </Row>
)
function Ring({ v, label, sub }: { v?: number | null; label: string; sub?: string }) {
  const r = 22,
    L = 2 * Math.PI * r,
    ok = v != null && isFinite(v)
  const col = !ok ? C.dim2 : v! >= 65 ? C.gn : v! >= 40 ? C.am : C.rd
  return (
    <View style={{ alignItems: 'center', gap: 3, flex: 1 }}>
      <View style={{ width: 54, height: 54 }}>
        <Svg width={54} height={54}>
          <Circle cx={27} cy={27} r={r} stroke={C.pn3} strokeWidth={4} fill="none" />
          {ok && (
            <Circle
              cx={27}
              cy={27}
              r={r}
              stroke={col}
              strokeWidth={4}
              fill="none"
              strokeDasharray={`${(L * Math.max(0, Math.min(100, v!))) / 100} ${L}`}
              strokeLinecap="round"
              transform="rotate(-90 27 27)"
            />
          )}
        </Svg>
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <T w="b" size={15}>
            {ok ? Math.round(v!) : '—'}
          </T>
        </View>
      </View>
      <T w="s" size={11} c={C.dim}>
        {label}
      </T>
      {!!sub && (
        <T w="b" size={10} c={col}>
          {sub}
        </T>
      )}
    </View>
  )
}
const Tile = ({ k, v, s, c }: { k: string; v: string; s?: string; c?: string }) => (
  <View style={{ flex: 1, backgroundColor: C.pn2, borderRadius: 10, padding: 10, gap: 2 }}>
    <Dim size={11}>{k}</Dim>
    <T w="b" size={15.5} c={c} numberOfLines={1}>
      {v}
    </T>
    {!!s && (
      <Dim size={11} numberOfLines={1}>
        {s}
      </Dim>
    )}
  </View>
)
const HLC: Record<string, [string, string]> = {
  creator: ['Creator', '#a78bfa'],
  team: ['Team', '#c084fc'],
  linked: ['Linked', '#f472b6'],
  people: ['Top 100 holders', '#8dc63f'],
  exchange: ['Exchange', '#fbbf24'],
  stonkfun: ['StonkFun', '#3ee08a'],
  pool: ['Pool', '#64748b'],
  locked: ['Locked', '#94a3b8'],
  program: ['Program', '#7c8db5'],
  burned: ['Burned', '#475569'],
}

type Sub = 'sum' | 'der' | 'lend' | 'news'
export function OverviewTab({ m, a, d }: { m: string; a?: Asset | null; d?: Derivs | null }) {
  const [sub, setSub] = useState<Sub>('sum')
  const news = useQuery({ queryKey: ['news', m], queryFn: () => coinNews(m), staleTime: 600000 })
  const lend = useQuery({ queryKey: ['lend', m], queryFn: () => coinLend(m), staleTime: 600000 })
  const L = lend.data && !lend.data.error && (lend.data.rows?.length || lend.data.p2p?.length) ? lend.data : null
  const subs: [Sub, string][] = [
    ['sum', 'SUMMARY'],
    ...(d?.oi ? ([['der', 'DERIVATIVES']] as [Sub, string][]) : []),
    ...(L ? ([['lend', 'LEND']] as [Sub, string][]) : []),
    ...(news.data?.n?.length ? ([['news', 'NEWS']] as [Sub, string][]) : []),
  ]
  return (
    <View style={{ gap: 12 }}>
      {subs.length > 1 && (
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {subs.map(([k, l]) => (
            <Chip key={k} on={sub === k} onPress={() => setSub(k)}>
              {l}
            </Chip>
          ))}
        </Row>
      )}
      {sub === 'sum' && <Summary m={m} a={a} d={d} />}
      {sub === 'der' && <Lev d={d || undefined} />}
      {sub === 'lend' && L && <Lend L={L} sym={a?.symbol || ''} />}
      {sub === 'news' && (
        <Panel>
          <Title t="NEWS" r="14 days" />
          {(news.data?.n || []).map(([t, title, src, link], i) => (
            <Pressable
              key={i}
              onPress={() => Linking.openURL(link)}
              style={{ paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: C.ln, gap: 3 }}
            >
              <T size={13.5}>{title}</T>
              <Dim size={11.5}>
                {src} · {ago(t)} ago
              </Dim>
            </Pressable>
          ))}
        </Panel>
      )}
    </View>
  )
}

function Summary({ m, a, d }: { m: string; a?: Asset | null; d?: Derivs | null }) {
  const [w, setW] = useState<'5m' | '1h' | '6h' | '24h'>('24h')
  const real = useQuery({ queryKey: ['real', m], queryFn: () => realScore(m), staleTime: 300000 })
  const cl = useQuery({ queryKey: ['clobr', m], queryFn: () => clobr(m), staleTime: 600000 })
  const hl = useQuery({ queryKey: ['hl', m], queryFn: () => holderLabels(m), staleTime: 600000 })
  const tk = useQuery({ queryKey: ['tok', m], queryFn: () => tokenInfo(m), staleTime: 120000 })
  const S: Record<string, St | undefined> = { '5m': a?.stats5m, '1h': a?.stats1h, '6h': a?.stats6h, '24h': a?.stats24h }
  const s = S[w] || {}
  const au = a?.audit || {}
  const checks: [string, boolean | null][] = [
    ['Mint off', au.mintAuthorityDisabled ?? null],
    ['Freeze off', au.freezeAuthorityDisabled ?? null],
    ['Top 10 under 30%', au.topHoldersPercentage != null ? au.topHoldersPercentage < 30 : null],
    ['Dev under 5%', au.devBalancePercentage != null ? au.devBalancePercentage < 5 : null],
    ['Bots under 20%', au.botHoldersPercentage != null ? au.botHoldersPercentage < 20 : null],
  ]
  const known = checks.filter((c) => c[1] != null)
  const okN = known.filter((c) => c[1]).length
  const net24 = (a?.stats24h?.buyVolume || 0) - (a?.stats24h?.sellVolume || 0)
  const R = real.data && real.data.score != null ? real.data : null
  const clS = cl.data?.mint === m ? cl.data?.score?.score : null
  const rw = tk.data?.rewards?.isRewardLaunch ? tk.data.rewards : null
  const age = a?.createdAt ? daysSince(a.createdAt) : null
  const G = hl.data?.G
  const seg = G
    ? Object.keys(HLC)
        .filter((k) => G[k] >= 0.1)
        .map((k) => [HLC[k][0], G[k], HLC[k][1]] as [string, number, string])
    : []
  if (G) {
    const rest = Math.max(0, 100 - seg.reduce((t, x) => t + x[1], 0))
    if (rest > 0.1) seg.push(['Everyone else', rest, '#14b8a6'])
  }
  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <Title t="AT A GLANCE" />
        <Row gap={4}>
          <Ring v={R?.score} label="REAL" sub={R?.vd} />
          <Ring v={clS} label="CLOBr" />
          <Ring v={a?.organicScore} label="Organic" />
        </Row>
        <Row gap={8}>
          <Tile
            k="Safety"
            v={known.length ? okN + ' of ' + known.length : '—'}
            s="checks look fine"
            c={known.length ? (okN === known.length ? C.gn : C.am) : undefined}
          />
          <Tile k="Net flow 24h" v={usd(net24)} c={upDn(net24)} s={net24 >= 0 ? 'more bought' : 'more sold'} />
          <Tile
            k="Holders"
            v={a?.holderCount?.toLocaleString() || '—'}
            s={a?.stats24h?.holderChange != null ? pct(a.stats24h.holderChange) + ' 24h' : ''}
          />
        </Row>
        {known.length > 0 && (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {known.map(([k, ok]) => (
              <View
                key={k}
                style={{
                  borderRadius: 6,
                  paddingHorizontal: 7,
                  paddingVertical: 3,
                  backgroundColor: ok ? 'rgba(62,224,138,.12)' : 'rgba(255,194,61,.14)',
                }}
              >
                <T w="s" size={11} c={ok ? C.gn : C.am}>
                  {k}
                </T>
              </View>
            ))}
          </Row>
        )}
      </Panel>

      <Panel>
        <Title t="TRADING" />
        <Row gap={6}>
          {(['5m', '1h', '6h', '24h'] as const).map((k) => (
            <Chip key={k} on={w === k} onPress={() => setW(k)}>
              {k}
            </Chip>
          ))}
        </Row>
        <Row gap={8}>
          <Tile k={w + ' txns'} v={((s.numBuys || 0) + (s.numSells || 0)).toLocaleString()} />
          <Tile k={w + ' vol'} v={usd((s.buyVolume || 0) + (s.sellVolume || 0))} />
          <Tile
            k="Net buy"
            v={usd((s.buyVolume || 0) - (s.sellVolume || 0))}
            c={upDn((s.buyVolume || 0) - (s.sellVolume || 0))}
          />
        </Row>
        <Split
          b={s.buyVolume || 0}
          s={s.sellVolume || 0}
          lb={'Buys ' + usd(s.buyVolume)}
          ls={'Sells ' + usd(s.sellVolume)}
        />
        <KV k="Traders" v={s.numTraders?.toLocaleString() || '—'} />
        <KV k="Organic buyers" v={s.numOrganicBuyers?.toLocaleString() || '—'} />
        <KV k="Price" v={pct(s.priceChange, 2)} vc={upDn(s.priceChange)} />
        <Dim size={11}>MONEY IN, MONEY OUT</Dim>
        {(['5m', '1h', '6h', '24h'] as const).map((k) => {
          const x = S[k] || {},
            n = (x.buyVolume || 0) - (x.sellVolume || 0)
          const mx = Math.max(
            1,
            ...(['5m', '1h', '6h', '24h'] as const).map((q) =>
              Math.abs((S[q]?.buyVolume || 0) - (S[q]?.sellVolume || 0)),
            ),
          )
          return (
            <Row key={k} gap={8}>
              <Dim size={11.5} style={{ width: 28 }}>
                {k}
              </Dim>
              <View style={{ flex: 1, height: 8, flexDirection: 'row' }}>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  {n < 0 && (
                    <View
                      style={{
                        width: ((Math.abs(n) / mx) * 100 + '%') as any,
                        height: 8,
                        backgroundColor: C.rd,
                        borderRadius: 2,
                      }}
                    />
                  )}
                </View>
                <View style={{ width: 1, backgroundColor: C.ln2 }} />
                <View style={{ flex: 1 }}>
                  {n > 0 && (
                    <View
                      style={{
                        width: ((n / mx) * 100 + '%') as any,
                        height: 8,
                        backgroundColor: C.gn,
                        borderRadius: 2,
                      }}
                    />
                  )}
                </View>
              </View>
              <T w="s" size={12} c={upDn(n)} style={{ width: 66, textAlign: 'right' }}>
                {usd(n)}
              </T>
            </Row>
          )
        })}
      </Panel>

      <Panel>
        <Title t="HOLDERS" r={a?.holderCount ? a.holderCount.toLocaleString() + ' holders' : ''} />
        {seg.length > 0 && (
          <>
            <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 }}>
              {seg.map((g) => (
                <View key={g[0]} style={{ flex: g[1], backgroundColor: g[2] }} />
              ))}
            </View>
            <Row gap={10} style={{ flexWrap: 'wrap' }}>
              {seg.map((g) => (
                <Row key={g[0]} gap={4}>
                  <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: g[2] }} />
                  <Dim size={11.5}>
                    {g[0]} {g[1].toFixed(1)}%
                  </Dim>
                </Row>
              ))}
            </Row>
          </>
        )}
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {[
            ['Free to sell', hl.data?.sell],
            ['Top 10 people', hl.data?.t10p],
            ['Top 10', au.topHoldersPercentage],
            ['Dev', au.devBalancePercentage],
            ['Bots', au.botHoldersPercentage],
            ['Snipers', hl.data?.tg?.sniper],
            ['Insiders', hl.data?.tg?.insider],
            ['Bundlers', hl.data?.tg?.bundler ?? au.bundlerStats?.currentBundlerHoldersPercentage],
          ]
            .filter((x) => x[1] != null)
            .map(([k, v]) => (
              <View
                key={k as string}
                style={{ backgroundColor: C.pn2, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 }}
              >
                <Dim size={10.5}>{k as string}</Dim>
                <T w="b" size={13}>
                  {(+(v as number)).toFixed(1)}%
                </T>
              </View>
            ))}
        </Row>
        <Dim size={11}>Who the top 100 holders are: Terminal 7’s labels. Shares: Jupiter.</Dim>
      </Panel>

      {rw && (
        <Panel>
          <Title t="REWARDS" r={'paid in $' + (rw.quoteSymbol || '')} />
          <Row gap={8}>
            <Tile
              k="Paid to holders"
              v={usd(rw.distributedUsd)}
              s={(rw.payoutCount || 0).toLocaleString() + ' payouts'}
              c={C.gn}
            />
            <Tile
              k="Holders earning"
              v={(rw.holderCount || 0).toLocaleString()}
              s={'hold ' + usd(rw.minHoldingUsd) + '+'}
            />
            <Tile
              k="Transfer tax"
              v={((rw.transferTaxBps || tk.data?.transferTaxBps || 0) / 100).toFixed(1) + '%'}
              s="to holders"
            />
          </Row>
          {rw.minDistributionUsd > 0 && (
            <View style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Dim size={12}>Next payout</Dim>
                <T w="s" size={12.5}>
                  {usd(rw.pendingUsd)} of {usd(rw.minDistributionUsd)}
                </T>
              </Row>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: C.pn3, overflow: 'hidden' }}>
                <View
                  style={{
                    width: (Math.min(100, ((rw.pendingUsd || 0) / rw.minDistributionUsd) * 100) + '%') as any,
                    height: 8,
                    backgroundColor: C.ac,
                  }}
                />
              </View>
            </View>
          )}
          {!!rw.lastPayoutAt && <KV k="Last payout" v={ago(Date.parse(rw.lastPayoutAt) / 1000) + ' ago'} />}
          <Dim size={11}>Holder payouts: StonkFun.</Dim>
        </Panel>
      )}

      {age != null && age < 30 && <Odds m={m} />}

      <Panel>
        <Title t="ABOUT" />
        {!!a?.dev && (
          <KV
            k="Creator"
            v={
              <Pressable onPress={() => Linking.openURL('https://solscan.io/account/' + a.dev)}>
                <T size={13} c={C.ac2}>
                  {short(a.dev)} ↗
                  {au.devMints ? '  · ' + (au.devMints >= 1000 ? 'a launch tool' : au.devMints + ' coins made') : ''}
                </T>
              </Pressable>
            }
          />
        )}
        <KV k="Launchpad" v={a?.launchpad || '—'} />
        <KV k="Created" v={a?.createdAt ? ago(Date.parse(a.createdAt) / 1000) + ' ago' : '—'} />
        <KV
          k="Supply"
          v={
            a?.circSupply
              ? usd(a.circSupply).replace('$', '') + (a.totalSupply ? ' of ' + usd(a.totalSupply).replace('$', '') : '')
              : '—'
          }
        />
        <KV k="Fully diluted" v={usd(a?.fdv)} />
        {d?.oi ? <KV k="Perp market" v={(d.perp || d.base || '') + ' · ' + (d.nex || 0) + ' exchanges'} /> : null}
        <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 2 }}>
          {[
            ['X', a?.twitter],
            ['Website', a?.website],
            ['Telegram', a?.telegram],
            ['Solscan', 'https://solscan.io/token/' + m],
          ]
            .filter((x) => x[1] && /^https:\/\//.test(x[1] as string))
            .map(([k, u]) => (
              <Pressable
                key={k as string}
                onPress={() => Linking.openURL(u as string)}
                style={{
                  borderWidth: 1,
                  borderColor: C.ln2,
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                }}
              >
                <T w="s" size={12.5} c={C.ac2}>
                  {k as string} ↗
                </T>
              </Pressable>
            ))}
        </Row>
        <Dim size={11}>Price {px(a?.usdPrice)} · coin data: Jupiter, every pool.</Dim>
      </Panel>
    </View>
  )
}

function Lend({ L, sym }: { L: any; sym: string }) {
  const rows = ((L.rows || []) as any[]).slice().sort((x, y) => (y.s || 0) - (x.s || 0))
  return (
    <View style={{ gap: 12 }}>
      {rows.length > 0 && (
        <Panel>
          <Title t={'LEND $' + sym} r={rows.length + (rows.length === 1 ? ' market' : ' markets')} />
          <Row gap={8}>
            <Tile
              k="Lend it"
              v={L.lend ? (L.lend.sa || 0).toFixed(2) + '%' : '—'}
              s={L.lend ? L.lend.pn : ''}
              c={C.gn}
            />
            <Tile k="Borrow it" v={L.bor ? (L.bor.ba || 0).toFixed(2) + '%' : '—'} s={L.bor ? L.bor.pn : ''} />
            <Tile k="Supplied" v={usd(L.tot?.s)} s={L.tot?.u != null ? L.tot.u + '% used' : ''} />
          </Row>
          {rows.slice(0, 8).map((r, i) => (
            <Row key={i} style={{ justifyContent: 'space-between', paddingVertical: 3 }}>
              <View style={{ flex: 1 }}>
                <T size={13}>{r.pn}</T>
                <Dim size={11} numberOfLines={1}>
                  {r.mk}
                </Dim>
              </View>
              <T w="s" size={12.5} c={C.gn} style={{ width: 58, textAlign: 'right' }}>
                {r.sa != null ? r.sa.toFixed(2) + '%' : '—'}
              </T>
              <T size={12.5} style={{ width: 58, textAlign: 'right' }}>
                {r.ba != null ? r.ba.toFixed(2) + '%' : '—'}
              </T>
              <T size={12} c={C.dim} style={{ width: 62, textAlign: 'right' }}>
                {usd(r.s)}
              </T>
            </Row>
          ))}
          <Dim size={11}>
            Lend APY · borrow APY · supplied. Data: DefiLlama (Kamino, Jupiter Lend, Save...)
            {L.p2p?.length ? ', Lendr' : ''}.
          </Dim>
        </Panel>
      )}
      {((L.p2p || []) as any[]).map((q, i) => (
        // (0.4.8) Lendr's peer-to-peer USDC offers against the coin (the site's lend.js p2pHtml): by term, a flat rate, no price liquidation
        <Panel key={'p' + i}>
          <Title t={'BORROW USDC AGAINST $' + sym} r={q.pn} />
          <Row gap={8}>
            <Tile k="USDC offered" v={usd(q.o)} s={(q.n || 0) + ' offers'} c={C.gn} />
            <Tile k="Lent out" v={usd(q.b)} s={(q.f || 0) + ' loans'} />
          </Row>
          {((q.t || []) as any[]).map((t) => (
            <Row key={t.d} style={{ justifyContent: 'space-between', paddingVertical: 3 }}>
              <T size={13} style={{ width: 60 }}>
                {t.d} days
              </T>
              <T w="s" size={12.5} style={{ flex: 1, textAlign: 'right' }}>
                {t.usd ? usd(t.usd) : '—'}
              </T>
              <T size={12.5} c={C.dim} style={{ width: 92, textAlign: 'right' }}>
                {t.ltv != null ? 'up to ' + Math.round(t.ltv * 100) + '%' : ''}
              </T>
              <T size={12.5} c={C.gn} style={{ width: 58, textAlign: 'right' }}>
                {t.r != null ? t.r + '%' : ''}
              </T>
            </Row>
          ))}
          <Dim size={11}>
            Term · USDC there · most lent as a share of the coin's price · flat rate. Peer to peer: no price
            liquidation.
          </Dim>
        </Panel>
      ))}
    </View>
  )
}
