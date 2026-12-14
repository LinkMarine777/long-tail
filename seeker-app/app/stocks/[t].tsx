// A stock or a crypto asset on Solana (terminal7.xyz/stocks/<t> and /assets/<k>, terminal/stock.js): every version of it in one
// page: the real price and market open / closed, the numbers across every version, then OVERVIEW · TRADES · EARNINGS · NEWS ·
// VERSIONS. BUY trades the deepest pool's version.
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Image, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { C } from '@/constants/theme'
import { Split } from '@/components/tape'
import { Page } from '@/components/page'
import { StockChart } from '@/components/stock-chart'
import { StockPaid, useOnceHolders } from '@/components/stock-paid'
import { Activity, Btn, Dim, Err, Logo, Panel, Row, T, upDn } from '@/components/ui'
import { stockPage, StockD, Ver, versionTrades } from '@/utils/api-asset'
import { ago, pct, px, usd } from '@/utils/fmt'
import { openCoin } from '@/utils/nav'

const usdT = (v?: number | null) => (v != null && v >= 1e12 ? '$' + (v / 1e12).toFixed(2) + 'T' : usd(v))
const LIVE = 1e4,
  THIN = 1e5
type Tab = 'ov' | 'trades' | 'fin' | 'news' | 'ver'
const dt = (d: string) => {
  try {
    return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return d
  }
}

export default function Stock() {
  const { t = '' } = useLocalSearchParams<{ t: string }>()
  const [tab, setTab] = useState<Tab>('ov')
  const q = useQuery({
    queryKey: ['stock', t.toLowerCase()],
    queryFn: () => stockPage(t),
    enabled: !!t,
    refetchInterval: 60000,
  })
  const D = q.data
  const lv = (D?.versions || []).filter((v) => v.liq >= LIVE && v.kind !== 'd').sort((a, b) => b.liq - a.liq)
  const deep = D ? D.versions.find((v) => v.m === D.deep) || lv[0] || D.versions[0] : undefined
  const once = useOnceHolders(lv.map((v) => v.m))
  const tr = useQuery({
    queryKey: ['stktr', t, lv.map((v) => v.m).join()],
    queryFn: () => versionTrades(lv),
    enabled: tab === 'trades' && lv.length > 0,
    refetchInterval: 15000,
  })
  const cry = !!D?.cry
  const F = D?.fin || {}
  const hasF = !cry && !!(F.next || F.last || (F.rq || []).length)
  const news: any[] = F.news || []
  const tabs: [Tab, string][] = [
    ['ov', 'Overview'],
    ['trades', 'Trades'],
    ...(hasF ? [['fin', 'Earnings'] as [Tab, string]] : []),
    ['news', 'News' + (news.length ? ' ' + news.length : '')],
    ['ver', 'Versions ' + (D?.versions.length || '')],
  ]
  return (
    <Page
      onRefresh={<RefreshControl refreshing={false} onRefresh={() => void q.refetch()} tintColor={C.dim} />}
    >
      <Err e={q.error} />
      {q.isLoading && <Activity />}
      {D && deep && (
        <>
          <Head D={D} deep={deep} lv={lv} once={once} />
          <StockChart vers={lv} refPx={D.ref} refName={D.cry ? D.sym : D.sym + ' stock'} />
          <Btn title={'Buy $' + D.sym} onPress={() => openCoin(deep.m, { buy: '1' })} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: 4 }}
          >
            {tabs.map(([k, n]) => (
              <Pressable
                key={k}
                onPress={() => setTab(k)}
                style={{
                  height: 36,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  justifyContent: 'center',
                  backgroundColor: tab === k ? C.ac : C.pn2,
                  borderWidth: 1,
                  borderColor: tab === k ? C.ac : C.ln2,
                }}
              >
                <T w="b" size={12.5} c={tab === k ? C.onAc : C.txt2}>
                  {n}
                </T>
              </Pressable>
            ))}
          </ScrollView>
          {tab === 'ov' && <Overview D={D} deep={deep} lv={lv} go={setTab} once={once} />}
          {tab === 'trades' && (
            <Panel>
              {tr.isLoading && <Activity />}
              {(tr.data || []).map((x, i) => (
                <Row key={i} style={{ paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: C.ln }}>
                  <T w="b" size={12} c={x.type === 'buy' ? C.gn : C.rd} style={{ width: 36 }}>
                    {x.type === 'buy' ? 'BUY' : 'SELL'}
                  </T>
                  <T w="s" size={13} c={x.type === 'buy' ? C.gn : C.rd} style={{ width: 72 }}>
                    {usd(x.usdVolume)}
                  </T>
                  <View style={{ flex: 1 }}>
                    <T size={12.5}>${x.s}</T>
                    <Dim size={11}>{x.iss}</Dim>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T size={12.5}>{px(x.usdPrice)}</T>
                    <Dim size={11}>{x.timestamp ? ago(Date.parse(x.timestamp) / 1000) : ''}</Dim>
                  </View>
                </Row>
              ))}
              {tr.data && !tr.data.length && <Dim>No trades read just now.</Dim>}
              <Dim size={11.5}>Every version’s latest trades, merged by time (Jupiter).</Dim>
            </Panel>
          )}
          {tab === 'fin' && <Earnings F={F} />}
          {tab === 'news' && (
            <Panel>
              {!news.length && <Dim>No headlines in the last 7 days.</Dim>}
              {news.map((n, i) => (
                <Pressable
                  key={i}
                  onPress={() => n[3] && Linking.openURL(n[3])}
                  style={{ paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: C.ln, gap: 3 }}
                >
                  <T w="s" size={14} style={{ lineHeight: 19 }}>
                    {n[1]}
                  </T>
                  <Dim size={11.5}>
                    {n[2] || ''} · {ago(n[0])} ago
                  </Dim>
                </Pressable>
              ))}
            </Panel>
          )}
          {tab === 'ver' && <Versions D={D} deep={deep} />}
        </>
      )}
    </Page>
  )
}

function Head({
  D,
  deep,
  lv,
  once,
}: {
  D: StockD & { cry: boolean }
  deep: Ver
  lv: Ver[]
  once?: { unique?: number; multi?: number }
}) {
  const q = D.fin?.q,
    ms = D.fin?.ms,
    cry = D.cry
  const ch = q && q.dp != null ? q.dp : D.refCh
  const heldT = lv.reduce((s, v) => s + v.held, 0),
    volT = lv.reduce((s, v) => s + v.vol, 0),
    buyT = lv.reduce((s, v) => s + v.buy, 0),
    sellT = lv.reduce((s, v) => s + v.sell, 0),
    holdT = D.versions.reduce((s, v) => s + v.h, 0)
  const gap = deep.px && D.ref ? (deep.px / D.ref - 1) * 100 : null
  const shut = ms && !ms.open
  const mc = D.mcapStock && D.mcapStock > 0 ? D.mcapStock : D.fin?.m?.mc > 0 ? D.fin.m.mc * 1e6 : 0
  const tiles: [string, string, string?, string?][] = []
  if (gap != null)
    tiles.push([
      cry ? 'deepest vs ' + D.sym : shut ? 'tokens · next open' : 'tokens vs stock',
      px(deep.px),
      pct(gap, 2),
      upDn(gap),
    ])
  if (cry) {
    if (D.cx?.h24)
      tiles.push([
        '24h range',
        [D.cx.l24, D.cx.h24].map((x: number) => (x >= 1000 ? usd(x) : px(x))).join(' – '),
        'Coinbase',
      ])
  } else if (mc > 0) tiles.push(['market cap', usdT(mc), 'the stock'])
  tiles.push(['24h volume', usd(volT), usd(buyT) + ' bought'])
  tiles.push(
    once?.unique
      ? ['holders', once.unique.toLocaleString('en-US'), 'each wallet once']
      : ['holders', holdT.toLocaleString('en-US'), 'summed'],
  )
  tiles.push(['held on Solana', usd(heldT), 'every version'])
  tiles.push(['deepest pool', usd(deep.liq), deep.iss])
  return (
    <Panel>
      <Row gap={12}>
        {D.logo ? (
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: D.logoLook === 'light' || !cry ? '#ffffff' : C.pn3,
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <Image
              source={{ uri: D.logo }}
              style={{ width: cry ? 44 : 34, height: cry ? 44 : 34 }}
              resizeMode="contain"
            />
          </View>
        ) : (
          <Logo uri={deep.i} size={44} fallback={D.sym} />
        )}
        <View style={{ flex: 1, gap: 3 }}>
          <T w="b" size={19}>
            {D.name}
          </T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <T w="b" size={13} c={C.txt2}>
              {D.sym}
            </T>
            <Tag t={cry ? 'CRYPTO' : 'STOCK'} />
            {ms && <Tag t={ms.open ? 'MARKET OPEN' : 'MARKET CLOSED'} c={ms.open ? C.gn : C.dim} />}
          </Row>
        </View>
      </Row>
      <Row gap={10} style={{ alignItems: 'flex-end' }}>
        <T w="b" size={28}>
          {px(D.ref)}
        </T>
        <T w="s" size={14} c={upDn(ch)} style={{ marginBottom: 4 }}>
          {pct(ch, 2)} {cry ? '24h' : 'today'}
        </T>
        {cry && (
          <Dim size={12} style={{ marginBottom: 5 }}>
            {D.refL || 'Coinbase'}
          </Dim>
        )}
      </Row>
      <Row style={{ flexWrap: 'wrap', alignItems: 'stretch' }} gap={8}>
        {tiles.map(([k, v, e, ec]) => (
          <View
            key={k}
            style={{
              flexBasis: '31%',
              flexGrow: 1,
              backgroundColor: C.pn2,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: C.ln,
              padding: 8,
              gap: 1,
            }}
          >
            <Dim size={10.5}>{k}</Dim>
            <T w="b" size={14}>
              {v}
            </T>
            {!!e && (
              <T size={10.5} c={ec || C.dim}>
                {e}
              </T>
            )}
          </View>
        ))}
      </Row>
      {volT > 0 && <Split b={buyT} s={sellT} />}
    </Panel>
  )
}

const Tag = ({ t, c }: { t: string; c?: string }) => (
  <View style={{ borderRadius: 5, paddingHorizontal: 6, height: 19, justifyContent: 'center', backgroundColor: C.pn3 }}>
    <T w="b" size={10} c={c || C.txt2}>
      {t}
    </T>
  </View>
)
const R = ({ k, v, e, ec, vc, n }: { k: string; v: string; e?: string; ec?: string; vc?: string; n?: string }) => (
  <Row style={{ paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.ln, alignItems: 'flex-start' }}>
    <Dim size={12.5} style={{ width: 120 }}>
      {k}
    </Dim>
    <View style={{ flex: 1, alignItems: 'flex-end' }}>
      <T w="s" size={13.5} c={vc}>
        {v}
      </T>
      {!!(e || n) && (
        <T size={11.5} c={ec || C.dim} style={{ textAlign: 'right' }}>
          {e}
          {!!n && (
            <T size={11.5} c={C.dim}>
              {(e ? ' ' : '') + n}
            </T>
          )}
        </T>
      )}
    </View>
  </Row>
)
function Range({ k, lo, hi, c }: { k: string; lo: number; hi: number; c: number }) {
  if (!(lo > 0 && hi > lo && c > 0)) return null
  const at = Math.max(0, Math.min(100, ((c - lo) / (hi - lo)) * 100))
  return (
    <View style={{ paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.ln, gap: 5 }}>
      <Dim size={12.5}>{k}</Dim>
      <Row gap={8}>
        <T size={12}>{px(lo)}</T>
        <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.pn3 }}>
          <View
            style={{
              position: 'absolute',
              left: (at + '%') as any,
              top: -3,
              width: 4,
              height: 12,
              marginLeft: -2,
              borderRadius: 2,
              backgroundColor: C.ac,
            }}
          />
        </View>
        <T size={12}>{px(hi)}</T>
      </Row>
    </View>
  )
}

function Overview({
  D,
  deep,
  lv,
  go,
  once,
}: {
  D: StockD & { cry: boolean }
  deep: Ver
  lv: Ver[]
  go: (t: Tab) => void
  once?: { unique?: number; multi?: number }
}) {
  const F = D.fin || {},
    q = F.q,
    m = F.m || {},
    r = F.r,
    nx = F.next,
    ls = F.last,
    ms = F.ms,
    X = D.cx || {}
  const cry = D.cry
  const ch = q && q.dp != null ? q.dp : D.refCh
  const gap = deep.px && D.ref ? (deep.px / D.ref - 1) * 100 : null
  const volT = lv.reduce((a, v) => a + v.vol, 0),
    buyT = lv.reduce((a, v) => a + v.buy, 0),
    sellT = lv.reduce((a, v) => a + v.sell, 0),
    heldT = lv.reduce((a, v) => a + v.held, 0),
    holdT = D.versions.reduce((a, v) => a + v.h, 0)
  const an = r?.now ? { b: r.now[0] + r.now[1], h: r.now[2], s: r.now[3] + r.now[4] } : null
  const at = an ? an.b + an.h + an.s : 0
  return (
    <>
      <Panel>
        <T w="b" size={13} style={{ letterSpacing: 0.5 }}>
          {cry ? D.name.toUpperCase() : 'THE STOCK'}
        </T>
        <R
          k="Price"
          v={px(D.ref)}
          e={pct(ch, 2)}
          n={cry ? 'in 24h · Coinbase' : 'today' + (ms ? ' · market ' + (ms.open ? 'open' : 'closed') : '')}
          ec={upDn(ch)}
        />
        {!cry && q && <Range k="Today's range" lo={q.l} hi={q.h} c={q.c} />}
        {cry && <Range k="24h range" lo={X.l24} hi={X.h24} c={D.ref} />}
        {cry ? (
          <Range k="52-week range" lo={X.l52} hi={X.h52} c={D.ref} />
        ) : (
          <Range k="52-week range" lo={m.lo} hi={m.hi} c={D.ref} />
        )}
        {cry ? (
          <>
            {X.ch7 != null && <R k="7 days" v={pct(X.ch7)} vc={upDn(X.ch7)} />}
            {X.ch30 != null && <R k="30 days" v={pct(X.ch30)} vc={upDn(X.ch30)} />}
            {X.ch365 != null && <R k="1 year" v={pct(X.ch365)} vc={upDn(X.ch365)} />}
            {X.v24 > 0 && <R k="24h volume" v={usd(X.v24)} e="on Coinbase" />}
          </>
        ) : (
          <>
            {m.mc > 0 && <R k="Market cap" v={usdT(m.mc * 1e6)} />}
            {m.pe > 0 && <R k="P/E" v={m.pe.toFixed(1)} />}
            {m.r52 != null && <R k="1 year" v={pct(m.r52)} vc={upDn(m.r52)} />}
            {m.rgq != null && <R k="Revenue growth" v={pct(m.rgq)} vc={upDn(m.rgq)} e="latest quarter, year on year" />}
            {m.nm != null && <R k="Profit margin" v={m.nm.toFixed(1) + '%'} />}
            {m.beta > 0 && <R k="Beta" v={m.beta.toFixed(2)} />}
            {an && at > 0 && (
              <View style={{ paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.ln, gap: 5 }}>
                <Dim size={12.5}>Analysts · {at}</Dim>
                <View style={{ flexDirection: 'row', height: 7, borderRadius: 4, overflow: 'hidden', gap: 2 }}>
                  <View style={{ flex: an.b || 0.001, backgroundColor: C.gn }} />
                  <View style={{ flex: an.h || 0.001, backgroundColor: C.am }} />
                  <View style={{ flex: an.s || 0.001, backgroundColor: C.rd }} />
                </View>
                <T size={12} c={C.txt2}>
                  {an.b} buy · {an.h} hold · {an.s} sell
                </T>
              </View>
            )}
            {nx?.d && (
              <R
                k="Next earnings"
                v={dt(nx.d) + (nx.h === 'amc' ? ', after the close' : nx.h === 'bmo' ? ', before the open' : '')}
                e={nx.eps != null ? 'expected EPS $' + nx.eps.toFixed(2) : undefined}
              />
            )}
            {ls && ls.a != null && ls.e != null && (
              <R
                k="Last quarter"
                v={'EPS $' + ls.a.toFixed(2)}
                e={(ls.a >= ls.e ? 'beat' : 'missed') + ' $' + ls.e.toFixed(2)}
                ec={ls.a >= ls.e ? C.gn : C.rd}
              />
            )}
          </>
        )}
      </Panel>
      <Panel>
        <T w="b" size={13} style={{ letterSpacing: 0.5 }}>
          ON SOLANA
        </T>
        {gap != null && (
          <R
            k={cry ? 'Deepest vs ' + D.sym : ms && !ms.open ? 'Tokens · next open' : 'Tokens vs stock'}
            v={px(deep.px)}
            e={pct(gap, 2)}
            n={
              cry
                ? 'the deepest version against Coinbase'
                : ms && !ms.open
                  ? 'where the tokens price the next open'
                  : 'the deepest version against the stock'
            }
            ec={upDn(gap)}
          />
        )}
        <View style={{ paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.ln, gap: 5 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Dim size={12.5}>24h volume · every version</Dim>
            <T w="s" size={13.5}>
              {usd(volT)}
            </T>
          </Row>
          <Split b={buyT} s={sellT} lb={usd(buyT) + ' bought'} ls={usd(sellT) + ' sold'} />
        </View>
        <R
          k="Holders"
          v={(once?.unique || holdT).toLocaleString('en-US')}
          e={
            once?.unique
              ? 'each wallet once' + (once.multi ? ' · ' + once.multi.toLocaleString('en-US') + ' hold 2+' : '')
              : 'summed'
          }
        />
        <R k={cry ? 'On Solana' : 'Held on Solana'} v={usd(heldT)} e={cry ? 'every live version' : 'every version'} />
        <R k="Deepest pool" v={usd(deep.liq)} e={deep.iss} />
      </Panel>
      <StockPaid vers={D.versions.filter((v) => v.kind !== 'd').map((v) => ({ m: v.m, s: v.s, p: v.px }))} />
      {(F.news || []).length > 0 && (
        <Panel>
          <T w="b" size={13} style={{ letterSpacing: 0.5 }}>
            LATEST NEWS
          </T>
          {(F.news as any[]).slice(0, 3).map((n, i) => (
            <Pressable
              key={i}
              onPress={() => n[3] && Linking.openURL(n[3])}
              style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.ln, gap: 3 }}
            >
              <T w="s" size={13.5}>
                {n[1]}
              </T>
              <Dim size={11.5}>
                {n[2] || ''} · {ago(n[0])} ago
              </Dim>
            </Pressable>
          ))}
          <Pressable onPress={() => go('news')} style={{ paddingVertical: 6 }}>
            <T w="s" size={12.5} c={C.ac2}>
              All news
            </T>
          </Pressable>
        </Panel>
      )}
    </>
  )
}

function Earnings({ F }: { F: any }) {
  const nx = F.next,
    ls = F.last,
    rq: any[] = F.rq || [],
    rx: any[] = F.rx || []
  return (
    <Panel>
      {nx?.d && (
        <R
          k="Next report"
          v={dt(nx.d) + (nx.h === 'amc' ? ', after the close' : nx.h === 'bmo' ? ', before the open' : '')}
          e={[nx.eps != null ? 'expected EPS $' + nx.eps.toFixed(2) : '', nx.rev ? 'revenue ' + usd(nx.rev) : '']
            .filter(Boolean)
            .join(' · ')}
        />
      )}
      {ls && ls.a != null && (
        <R
          k={'Last quarter · Q' + ls.q + ' ' + ls.y}
          v={'EPS $' + ls.a.toFixed(2)}
          e={
            ls.e != null
              ? (ls.a >= ls.e ? 'beat' : 'missed') +
                ' $' +
                ls.e.toFixed(2) +
                (ls.sp != null ? ' (' + pct(ls.sp) + ')' : '')
              : undefined
          }
          ec={ls.e != null ? (ls.a >= ls.e ? C.gn : C.rd) : undefined}
        />
      )}
      {rq.length > 0 && (
        <>
          <Dim size={12} style={{ marginTop: 6 }}>
            REVENUE BY QUARTER
          </Dim>
          {rq.map((x, i) => (
            <R
              key={i}
              k={'Q' + x[1] + ' ' + x[2]}
              v={x[3] != null ? usd(x[3]) : x[4] != null ? usd(x[4]) + ' est.' : '—'}
              e={
                x[5] != null
                  ? 'EPS $' + x[5].toFixed(2) + (x[6] != null ? ' vs $' + x[6].toFixed(2) : '')
                  : x[6] != null
                    ? 'expected EPS $' + x[6].toFixed(2)
                    : undefined
              }
            />
          ))}
        </>
      )}
      {rx.length > 0 && <R k="Moves after reports" v={rx.map((x) => pct(x[1])).join(' · ')} />}
      <Dim size={11.5}>From Finnhub.</Dim>
    </Panel>
  )
}

function Versions({ D, deep }: { D: StockD & { cry: boolean }; deep: Ver }) {
  const tag = (v: Ver): [string, string] =>
    v.kind === 'd'
      ? ['DEPEGGED', C.rd]
      : v.kind === 's'
        ? ['STAKED', C.am]
        : v.liq < LIVE
          ? v.q != null
            ? ['BY QUOTE', C.am]
            : ['NO POOL', C.rd]
          : v.m === deep.m
            ? ['DEEPEST POOL', C.gn]
            : v.liq < THIN
              ? ['THIN', C.am]
              : ['', C.dim]
  return (
    <Panel>
      {D.versions.map((v, i) => {
        const tg = tag(v),
          d = D.ref && v.px ? (v.px / D.ref - 1) * 100 : null
        return (
          <Pressable
            key={v.m}
            onPress={() => openCoin(v.m)}
            style={{ paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: C.ln, gap: 5 }}
          >
            <Row>
              <Logo uri={v.i} size={30} fallback={v.s} />
              <View style={{ flex: 1 }}>
                <T w="b" size={14}>
                  ${v.s}
                </T>
                <Dim size={11.5}>{v.iss}</Dim>
              </View>
              {!!tg[0] && (
                <T w="b" size={10.5} c={tg[1]}>
                  {tg[0]}
                </T>
              )}
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Dim size={11.5}>price {px(v.px)}</Dim>
              <T size={11.5} c={upDn(d)}>
                {pct(d, 2)}
              </T>
              <Dim size={11.5}>
                pool {v.liq < LIVE ? (v.q != null ? 'quote ~' + v.q.toFixed(1) + '%' : 'none') : usd(v.liq)}
              </Dim>
              <Dim size={11.5}>vol {usd(v.vol)}</Dim>
              <Dim size={11.5}>{v.h.toLocaleString('en-US')} holders</Dim>
            </Row>
          </Pressable>
        )
      })}
    </Panel>
  )
}
