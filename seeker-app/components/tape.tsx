// TRADES, as the Degen terminal's: TRADES (buying vs selling over the last minute, then every trade: on-chain from Jupiter and,
// for coins with perps, the exchanges' trades and liquidations, a liquidation its own LONG LIQ / SHORT LIQ row) | LIQUIDATIONS &
// FLOW (liquidations 24 h, open interest by exchange, who's at risk, buying vs selling, the live liquidation feed).
import { useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { C } from '@/constants/theme'
import { Live, TRow } from '@/components/live'
import { Chip, Dim, Panel, Row, T, upDn } from '@/components/ui'
import { Asset, Derivs } from '@/utils/api'
import { pct, px, usd } from '@/utils/fmt'

const qn = (n: number) => {
  n = Math.abs(n || 0)
  return n >= 1e9
    ? (n / 1e9).toFixed(2) + 'B'
    : n >= 1e6
      ? (n / 1e6).toFixed(2) + 'M'
      : n >= 1e4
        ? (n / 1e3).toFixed(1) + 'K'
        : n >= 100
          ? Math.round(n).toLocaleString('en-US')
          : n >= 1
            ? n.toFixed(2)
            : n > 0
              ? n.toPrecision(3)
              : '0'
}
const tAgo = (t: number) => {
  const s = Math.max(0, Date.now() / 1000 - t)
  return s < 60 ? Math.floor(s) + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'
}
const recent = (rows: TRow[], s: number) => rows.filter((r) => Date.now() / 1000 - r.ts < s)
const hm = (t: number) => {
  const d = new Date(t * 1000)
  return String(d.getUTCHours()).padStart(2, '0') + ':00 UTC'
}
const Bolt = ({ c }: { c: string }) => (
  <Svg width={10} height={10} viewBox="0 0 24 24">
    <Path d="M13 2L4 14h7l-1 8 9-12h-7z" fill={c} />
  </Svg>
)
// one bar split green (buys) / red (sells)
export function Split({ b, s, lb, ls, h = 7 }: { b: number; s: number; lb?: string; ls?: string; h?: number }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', height: h, borderRadius: h / 2, overflow: 'hidden', backgroundColor: C.pn3, gap: 2 }}>
        <View style={{ flex: b || 0.0001, backgroundColor: C.gn }} />
        <View style={{ flex: s || 0.0001, backgroundColor: C.rd }} />
      </View>
      {(lb || ls) && (
        <Row style={{ justifyContent: 'space-between' }}>
          <T w="s" size={12.5} c={C.gn}>
            {lb}
          </T>
          <T w="s" size={12.5} c={C.rd}>
            {ls}
          </T>
        </Row>
      )}
    </View>
  )
}

function Rows({ rows, sym }: { rows: TRow[]; sym: string }) {
  const big = rows.reduce((m, r) => (r.liq ? m : Math.max(m, r.u)), 1)
  return (
    <View>
      <Row gap={0} style={{ paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.ln }}>
        {['Time', 'Side', 'USD', sym, 'Who / where'].map((h, i) => (
          <T
            key={h}
            w="s"
            size={10.5}
            c={C.dim}
            numberOfLines={1}
            style={[{ flex: [0.55, 1.35, 1, 0.95, 1.15][i] }, i >= 2 && { textAlign: 'right' }]}
          >
            {h.toUpperCase()}
          </T>
        ))}
      </Row>
      {rows.slice(0, 80).map((r) => {
        const isBig = !r.liq && r.u >= 2500 && r.u / big > 0.6
        const col = r.liq ? (r.liq === 'l' ? C.rd : C.gn) : r.buy ? C.gn : C.rd
        const a = r.liq
          ? 0.12 + 0.22 * Math.min(1, Math.sqrt(r.u / 250000))
          : 0.02 + 0.2 * Math.min(1, Math.max(0, Math.log10(r.u / 50) / 3.3))
        const tint = r.liq ? `rgba(255,194,61,${a.toFixed(3)})` : r.buy ? `rgba(62,224,138,${a.toFixed(3)})` : `rgba(255,90,98,${a.toFixed(3)})`
        return (
          <Pressable
            key={r.k}
            disabled={!r.tx}
            onPress={() => r.tx && Linking.openURL('https://solscan.io/tx/' + r.tx)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 6,
              borderBottomWidth: 1,
              borderBottomColor: C.ln,
              backgroundColor: tint,
              borderLeftWidth: isBig || r.liq ? 3 : 0,
              borderLeftColor: r.liq ? C.am : col,
              paddingLeft: isBig || r.liq ? 5 : 0,
            }}
          >
            <T mono size={11} c={C.dim} style={{ flex: 0.55 }}>
              {tAgo(r.ts)}
            </T>
            <View style={{ flex: 1.35, flexDirection: 'row', alignItems: 'center' }}>
              {r.liq ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 3,
                    backgroundColor: col,
                    borderRadius: 5,
                    paddingHorizontal: 5,
                    paddingVertical: 1.5,
                  }}
                >
                  <Bolt c="#08130a" />
                  <T w="b" size={9.5} c="#08130a">
                    {r.liq === 'l' ? 'LONG LIQ' : 'SHORT LIQ'}
                  </T>
                </View>
              ) : (
                <T w="b" size={11.5} c={col}>
                  {r.buy ? 'BUY' : 'SELL'}
                  {isBig ? (
                    <T w="b" size={9} c={C.am}>
                      {' '}
                      BIG
                    </T>
                  ) : null}
                </T>
              )}
            </View>
            <T
              w="b"
              size={r.liq ? 12 + 2 * Math.min(1, Math.sqrt(r.u / 250000)) : 12}
              c={r.liq ? C.am : col}
              style={{ flex: 1, textAlign: 'right' }}
              numberOfLines={1}
            >
              {r.u < 1 ? '<$1' : usd(r.u)}
            </T>
            <T mono size={11} c={C.txt2} style={{ flex: 0.95, textAlign: 'right' }} numberOfLines={1}>
              {qn(r.q)}
            </T>
            <T mono size={10.5} c={C.dim} style={{ flex: 1.15, textAlign: 'right' }} numberOfLines={1}>
              {r.who}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
}

export function TradesTab({ L, d, a, sym }: { L: Live; d?: Derivs | null; a?: Asset | null; sym: string }) {
  const [v, setV] = useState<'tr' | 'lq'>('tr')
  const perp = !!d?.oi
  return (
    <View style={{ gap: 12 }}>
      <Row gap={8}>
        <Chip on={v === 'tr'} onPress={() => setV('tr')}>
          TRADES
        </Chip>
        <Chip on={v === 'lq'} onPress={() => setV('lq')}>
          {perp ? 'LIQUIDATIONS & FLOW' : 'FLOW'}
        </Chip>
      </Row>
      {v === 'tr' ? (
        <>
          <View style={{ gap: 2 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T w="s" size={12.5}>
                Buying vs selling
              </T>
              <Dim size={11.5}>last minute, live</Dim>
            </Row>
            <Split b={L.win.b} s={L.win.s} lb={usd(L.win.b)} ls={usd(L.win.s)} />
          </View>
          {L.rows.length ? <Rows rows={L.rows} sym={sym} /> : <Dim style={{ padding: 12 }}>Waiting for trades…</Dim>}
          <Dim size={11.5}>
            On-chain trades: Jupiter, every pool.
            {L.venues.length ? ' Perps live from ' + L.venues.join(', ') + ' (public feeds).' : ''} Tap a Solana trade for Solscan.
          </Dim>
        </>
      ) : (
        <Flow L={L} d={d} a={a} />
      )}
    </View>
  )
}

const KMIN: [number, string][] = [
  [0, 'Any size'],
  [10000, '$10K+'],
  [100000, '$100K+'],
  [1000000, '$1M+'],
]
function Flow({ L, d, a }: { L: Live; d?: Derivs | null; a?: Asset | null }) {
  const [kmin, setKmin] = useState(0)
  const h1 = a?.stats1h,
    h24 = a?.stats24h
  const flow = (
    <Panel>
      <T w="b" size={13} style={{ letterSpacing: 1 }}>
        BUYING VS SELLING
      </T>
      {[
        ['Last minute, live', L.win.b, L.win.s],
        ['Last hour', h1?.buyVolume || 0, h1?.sellVolume || 0],
        ['24 hours', h24?.buyVolume || 0, h24?.sellVolume || 0],
      ].map(([k, b, s]) => (
        <View key={k as string} style={{ gap: 3 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Dim size={12}>{k as string}</Dim>
            <T w="s" size={12.5} c={upDn((b as number) - (s as number))}>
              {(b as number) - (s as number) >= 0 ? 'net buy ' : 'net sell '}
              {usd(Math.abs((b as number) - (s as number)))}
            </T>
          </Row>
          <Split b={b as number} s={s as number} lb={usd(b as number)} ls={usd(s as number)} h={6} />
        </View>
      ))}
    </Panel>
  )
  if (!d?.oi)
    return (
      <View style={{ gap: 12 }}>
        {flow}
        <Panel>
          <T w="b" size={13} style={{ letterSpacing: 1 }}>
            BIGGEST TRADES · 15 MIN
          </T>
          {recent(L.rows, 900)
            .sort((x, y) => y.u - x.u)
            .slice(0, 6)
            .map((r) => (
              <Row key={r.k} style={{ justifyContent: 'space-between' }}>
                <T w="s" size={13} c={r.buy ? C.gn : C.rd}>
                  {r.buy ? 'BUY' : 'SELL'} {usd(r.u)}
                </T>
                <Dim size={12}>
                  {r.who} · {tAgo(r.ts)} ago
                </Dim>
              </Row>
            ))}
          <Dim size={11.5}>No perp exchange lists this coin: no open interest or liquidations to read.</Dim>
        </Panel>
      </View>
    )
  const lq = (d.lq || []).slice(-24),
    Lg = lq.reduce((s, x) => s + x[1], 0),
    Sh = lq.reduce((s, x) => s + x[2], 0)
  const busy = lq.reduce((m, x) => (x[1] + x[2] > m[1] + m[2] ? x : m), [0, 0, 0] as [number, number, number])
  const fy = (d.f || 0) * 24 * 365 * 100
  const exs = (d.ex || []).filter((e) => e.oi).sort((x, y) => (y.oi || 0) - (x.oi || 0))
  const mx = Math.max(1, ...exs.map((e) => e.oi || 0))
  const kf = L.kf.filter((r) => r.u >= kmin)
  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <Row style={{ justifyContent: 'space-between' }}>
          <T w="b" size={13} style={{ letterSpacing: 1 }}>
            LIQUIDATIONS
          </T>
          <Dim size={11.5}>24h · {d.nex || exs.length} exchanges</Dim>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Dim size={11.5}>Longs closed out</Dim>
            <T w="b" size={22}>
              {usd(Lg)}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Dim size={11.5}>Shorts closed out</Dim>
            <T w="b" size={22}>
              {usd(Sh)}
            </T>
          </View>
        </Row>
        <View style={{ flexDirection: 'row', height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: C.pn3, gap: 2 }}>
          <View style={{ flex: Lg || 0.0001, backgroundColor: C.rd }} />
          <View style={{ flex: Sh || 0.0001, backgroundColor: C.gn }} />
        </View>
        <Row style={{ justifyContent: 'space-between' }}>
          <Dim size={12}>While you’ve been here</Dim>
          <T w="s" size={12.5}>
            <T w="s" size={12.5} c={C.rd}>
              {usd(L.ses.l)}
            </T>
            {' / '}
            <T w="s" size={12.5} c={C.gn}>
              {usd(L.ses.s)}
            </T>
          </T>
        </Row>
        {busy[0] > 0 && (
          <Row style={{ justifyContent: 'space-between' }}>
            <Dim size={12}>Busiest hour</Dim>
            <T w="s" size={12.5}>
              {usd(busy[1] + busy[2])} · {hm(busy[0])}
            </T>
          </Row>
        )}
      </Panel>
      <Panel>
        <Row style={{ justifyContent: 'space-between' }}>
          <T w="b" size={13} style={{ letterSpacing: 1 }}>
            OPEN INTEREST
          </T>
          <Dim size={11.5}>every exchange we read</Dim>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Dim size={11.5}>Open</Dim>
            <T w="b" size={22}>
              {usd(d.oi)}
            </T>
            <T size={12} c={upDn(d.oi24)}>
              {pct(d.oi24, 2)} 24h
            </T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Dim size={11.5}>Funding a year</Dim>
            <T w="b" size={22} c={upDn(fy)}>
              {pct(fy)}
            </T>
            <Dim size={12}>{fy >= 0 ? 'longs pay shorts' : 'shorts pay longs'}</Dim>
          </View>
        </Row>
        {exs.slice(0, 10).map((e) => (
          <Row key={e.n} gap={8}>
            <T size={12.5} style={{ width: 92 }} numberOfLines={1}>
              {e.n}
            </T>
            <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.pn3, overflow: 'hidden' }}>
              <View style={{ width: (((e.oi || 0) / mx) * 100 + '%') as any, height: 6, backgroundColor: C.ac }} />
            </View>
            <T mono size={11.5} style={{ width: 70, textAlign: 'right' }}>
              {usd(e.oi)}
            </T>
            <T mono size={11} c={upDn(e.f)} style={{ width: 44, textAlign: 'right' }}>
              {e.f != null ? (e.f * 24 * 365 * 100).toFixed(0) + '%' : '—'}
            </T>
          </Row>
        ))}
        <Dim size={11.5}>Open interest · funding a year, each exchange’s public market data.</Dim>
      </Panel>
      {d.liq && (
        <Panel>
          <T w="b" size={13} style={{ letterSpacing: 1 }}>
            WHO’S AT RISK
          </T>
          <Split b={d.liq.above} s={d.liq.below} lb={'Shorts above ' + usd(d.liq.above)} ls={'Longs below ' + usd(d.liq.below)} />
          {(d.liq.top || []).slice(0, 6).map((t, i) => (
            <Row key={i} style={{ justifyContent: 'space-between' }}>
              <T size={13} c={t[2] === 'l' ? C.rd : C.gn}>
                {t[2] === 'l' ? 'Longs' : 'Shorts'} at {px(t[0])}
              </T>
              <T w="s" size={13}>
                {usd(t[1])}
              </T>
            </Row>
          ))}
          <Dim size={11.5}>
            Closest liquidation levels (estimate from open interest
            {d.jp ? '; Jupiter Perps’ ' + d.jp.n.toLocaleString() + ' positions read from the chain' : ''}).
          </Dim>
        </Panel>
      )}
      {flow}
      <Panel>
        <T w="b" size={13} style={{ letterSpacing: 1 }}>
          LIVE LIQUIDATIONS
        </T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {KMIN.map(([v, l]) => (
            <Chip key={v} on={kmin === v} onPress={() => setKmin(v)}>
              {l}
            </Chip>
          ))}
        </Row>
        {kf.slice(0, 40).map((r) => (
          <Row key={r.k} gap={8} style={{ paddingVertical: 3 }}>
            <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: r.liq === 'l' ? C.rd : C.gn }} />
            <T w="b" size={12.5} c={r.liq === 'l' ? C.rd : C.gn} style={{ width: 48 }}>
              {r.liq === 'l' ? 'LONG' : 'SHORT'}
            </T>
            <T w="b" size={13.5} style={{ width: 72 }}>
              {usd(r.u)}
            </T>
            <Dim size={11.5} style={{ flex: 1 }} numberOfLines={1}>
              {r.who} · at {px(r.p)}
            </Dim>
            <Dim size={11.5}>{tAgo(r.ts)}</Dim>
          </Row>
        ))}
        {!kf.length && (
          <Dim size={12.5}>
            {d.stock
              ? 'Stock perps have no public liquidation feed. The hourly totals above come from the exchanges.'
              : (d.k || 1) !== 1
                ? 'This coin trades as a 1000x contract: its liquidations show in the hourly totals above.'
                : 'Watching the exchanges for liquidations. They show here the moment one happens.'}
          </Dim>
        )}
      </Panel>
    </View>
  )
}
