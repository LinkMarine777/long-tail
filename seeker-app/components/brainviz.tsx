// ASK THE BRAIN drawn, as terminal7.xyz's (terminal/viz.js read()): a gauge of what it found, then one card per topic with its
// picture (bought vs sold, the market cap's path, who holds the supply, revenue by month, leverage...) and the brain's worst line
// for it; every sentence is still there, a tap on a card opens them all.
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Path, Polyline, Stop } from 'react-native-svg'
import { C } from '@/constants/theme'
import { Rise } from '@/components/motion'
import { Dim, Logo, Row, T } from '@/components/ui'
import type { Answer, Finding } from '@/utils/api'
import { pct, usd } from '@/utils/fmt'

const MK = () =>
  ({ bad: ['RED FLAG', C.rd], warn: ['CAREFUL', C.am], ok: ['GOOD', C.gn], info: ['NOTE', C.dim] }) as Record<
    string,
    [string, string]
  >
const ORD = { bad: 0, warn: 1, ok: 2, info: 3 } as Record<string, number>
const TOPIC: Record<string, string> = {
  volume: 'Volume',
  shape: 'Chart',
  holders: 'Holders',
  creator: 'Creator',
  radar: 'Launch radar',
  launch: 'Launch',
  wallets: 'Wallets moving together',
  lending: 'Lending',
  leverage: 'Leverage',
  revenue: 'Revenue',
  payouts: 'Rewards',
  tokens: 'Token registry',
  news: 'News',
  macro: 'Calendar',
  peg: 'Vs the real asset',
  version: 'This version',
  versions: 'Every version',
  flow: 'Money in / out',
  move: 'Move',
  issuer: 'Who backs it',
  supply: 'Supply',
  earnings: 'Earnings',
  stock: 'The stock',
  analysts: 'Analysts',
}
export const VC = (v?: string) =>
  !v
    ? C.ink
    : /PUMP|FAKE|FLAG|RISK|DEPEG|DUMP|MOVING/.test(v)
      ? C.rd
      : /CAREFUL|THIN|TOO SMALL|NO POOL|SELLERS|STAKED/.test(v)
        ? C.am
        : C.gn
const n0 = (x: any) => (typeof x === 'number' && isFinite(x) ? x : null)
const first = (t: string) => {
  const m = t.match(/^.*?[.!?](\s|$)/)
  return (m ? m[0] : t).trim()
}

// the gauge: an arc split by how many red flags / careful / good / notes it found, the verdict under it
function Gauge({ F, verdict }: { F: Finding[]; verdict?: string }) {
  const mk = MK()
  const ks = ['bad', 'warn', 'ok', 'info']
  const cnt = ks.map((k) => F.filter((f) => f.k === k).length)
  const tot = Math.max(1, cnt.reduce((a, b) => a + b, 0))
  const R = 70,
    cx = 90,
    cy = 84,
    gap = 0.035
  let a0 = Math.PI
  const arcs = cnt.map((c, i) => {
    const span = (c / tot) * Math.PI
    const s = a0 + (c ? gap / 2 : 0),
      e = a0 + span - (c ? gap / 2 : 0)
    a0 += span
    if (!c || e <= s) return null
    const p = (a: number) => [cx + R * Math.cos(a), cy + R * Math.sin(a)]
    const [x0, y0] = p(s),
      [x1, y1] = p(e)
    return <Path key={i} d={`M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}`} stroke={mk[ks[i]][1]} strokeWidth={12} strokeLinecap="round" fill="none" />
  })
  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={180} height={96}>
        <Path d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}`} stroke={C.pn3} strokeWidth={12} fill="none" strokeLinecap="round" />
        {arcs}
      </Svg>
      <View style={{ position: 'absolute', top: 44, alignItems: 'center' }}>
        <T w="b" size={24}>
          {F.length}
        </T>
        <T size={10.5} c={C.dim}>
          CHECKS
        </T>
      </View>
      <T w="b" size={17} c={VC(verdict)} style={{ marginTop: 6, letterSpacing: 0.3, textAlign: 'center' }}>
        {verdict}
      </T>
      <Row gap={14} style={{ marginTop: 8 }}>
        {ks.map((k, i) => (
          <Row key={k} gap={5}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: mk[k][1] }} />
            <T w="s" size={12} c={C.dim}>
              {cnt[i]} {k === 'bad' ? 'red flag' + (cnt[i] === 1 ? '' : 's') : k === 'warn' ? 'careful' : k === 'ok' ? 'good' : 'note' + (cnt[i] === 1 ? '' : 's')}
            </T>
          </Row>
        ))}
      </Row>
    </View>
  )
}

// a bar split in two, its sides labelled
function Split({ a, b, la, lb, ca, cb }: { a: number; b: number; la: string; lb: string; ca: string; cb: string }) {
  const t = a + b || 1
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: C.pn3 }}>
        <View style={{ flex: a / t, backgroundColor: ca }} />
        <View style={{ width: 2 }} />
        <View style={{ flex: b / t, backgroundColor: cb }} />
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <T w="s" size={12} c={ca}>
          {la}
        </T>
        <T w="s" size={12} c={cb}>
          {lb}
        </T>
      </Row>
    </View>
  )
}
const Chip = ({ k, v, c }: { k: string; v: string; c?: string }) => (
  <View style={{ backgroundColor: C.pn3, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 }}>
    <T size={10.5} c={C.dim}>
      {k}
    </T>
    <T w="b" size={13} c={c || C.ink}>
      {v}
    </T>
  </View>
)
const Chips = ({ l }: { l: ([string, string | null, string?] | null)[] }) => {
  const ok = l.filter((x): x is [string, string, string?] => !!x && x[1] != null)
  return ok.length ? (
    <Row gap={6} style={{ flexWrap: 'wrap' }}>
      {ok.map(([k, v, c]) => (
        <Chip key={k} k={k} v={v} c={c} />
      ))}
    </Row>
  ) : null
}
// a line of [t, value] points with a fade under it and its high / low marked
function Spark({ p, h = 62 }: { p: [number, number][]; h?: number }) {
  const [w, setW] = useState(0)
  const ys = p.map((x) => x[1])
  const lo = Math.min(...ys),
    hi = Math.max(...ys),
    r = hi - lo || 1
  const up = ys[ys.length - 1] >= ys[0]
  const col = up ? C.gn : C.rd
  const X = (i: number) => (i / (p.length - 1)) * w,
    Y = (v: number) => 6 + (1 - (v - lo) / r) * (h - 12)
  const pts = p.map((x, i) => `${X(i)},${Y(x[1])}`).join(' ')
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h }}>
      {w > 0 && (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id="bvs" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={col} stopOpacity={0.32} />
              <Stop offset="1" stopColor={col} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={`M0 ${h}L${pts.replace(/ /g, 'L')}L${w} ${h}Z`} fill="url(#bvs)" />
          <Polyline points={pts} stroke={col} strokeWidth={2} fill="none" strokeLinejoin="round" />
          <Circle cx={X(ys.indexOf(hi))} cy={Y(hi)} r={3} fill={C.ink} />
          <Circle cx={X(ys.indexOf(lo))} cy={Y(lo)} r={3} fill={C.dim} />
          <Circle cx={w - 3} cy={Y(ys[ys.length - 1])} r={3.5} fill={col} />
        </Svg>
      )}
    </View>
  )
}
// columns with their values, the last one (this month) lighter
function Bars({ l }: { l: [string, number][] }) {
  const mx = Math.max(...l.map((x) => x[1]), 1)
  return (
    <Row gap={6} style={{ alignItems: 'flex-end', height: 86 }}>
      {l.map(([k, v], i) => (
        <View key={k} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
          <T size={9.5} c={C.dim} numberOfLines={1}>
            {usd(v)}
          </T>
          <View
            style={{
              width: '78%',
              height: Math.max(3, (v / mx) * 50),
              borderRadius: 4,
              backgroundColor: i === l.length - 1 ? C.ac2 : C.ac,
              opacity: i === l.length - 1 ? 0.55 : 1,
            }}
          />
          <T size={10} c={C.dim}>
            {k}
          </T>
        </View>
      ))}
    </Row>
  )
}
// who holds the supply: one bar by group, a legend of the ones there
const GCOL: Record<string, [string, string]> = {
  creator: ['Creator', '#ff5a62'],
  team: ['Team', '#ff8a5a'],
  linked: ['Linked', '#ffc23d'],
  pool: ['Pools', '#22d3ee'],
  locked: ['Locked', '#6aa7ff'],
  program: ['Programs', '#a78bfa'],
  exchange: ['Exchanges', '#f472b6'],
  stonkfun: ['StonkFun', '#8dc63f'],
  burned: ['Burned', '#5b7663'],
  people: ['Top holders', '#3ee08a'],
}
function Supply({ G }: { G: Record<string, number> }) {
  const l = Object.entries(GCOL)
    .map(([k, [n, c]]) => [n, n0(G[k]) || 0, c] as [string, number, string])
    .filter((x) => x[1] > 0.2)
  const used = l.reduce((s, x) => s + x[1], 0)
  const rest = Math.max(0, 100 - used)
  return (
    <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: C.pn3 }}>
        {l.map(([n, v, c]) => (
          <View key={n} style={{ flex: v, backgroundColor: c, borderRightWidth: 1.5, borderRightColor: C.pn }} />
        ))}
        <View style={{ flex: rest }} />
      </View>
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        {l.map(([n, v, c]) => (
          <Row key={n} gap={4}>
            <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c }} />
            <T size={11.5} c={C.txt2}>
              {n} {v.toFixed(1)}%
            </T>
          </Row>
        ))}
        {rest > 0.5 && (
          <Row gap={4}>
            <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: C.pn3 }} />
            <T size={11.5} c={C.dim}>
              Everyone else {rest.toFixed(1)}%
            </T>
          </Row>
        )}
      </Row>
    </View>
  )
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
// the picture for one topic, from the numbers the brain already gives (v); null when it has none for it
function Pic({ w, a }: { w: string; a: Answer }) {
  const v: any = a.v || {}
  if (w === 'volume' && n0(v.buy) != null && n0(v.sell) != null)
    return (
      <View style={{ gap: 8 }}>
        <Split a={v.buy} b={v.sell} la={'Bought ' + usd(v.buy)} lb={'Sold ' + usd(v.sell)} ca={C.gn} cb={C.rd} />
        <Chips
          l={[
            ['Wallets traded', n0(v.wt) != null ? v.wt.toLocaleString() : null],
            ['Real buyers', n0(v.ob) != null ? v.ob.toLocaleString() : null],
            ['Traded vs market cap', n0(v.turn) != null ? v.turn + 'x' : null, v.turn >= 5 ? C.rd : undefined],
          ]}
        />
      </View>
    )
  if (w === 'shape' && Array.isArray(v.p) && v.p.length > 2) {
    const sh: any = a.shape || {}
    return (
      <View style={{ gap: 6 }}>
        <Spark p={v.p} />
        <Chips
          l={[
            ['Start', sh.start ? usd(sh.start) : null],
            ['High', sh.top ? usd(sh.top) : null],
            ['Low', sh.low ? usd(sh.low) : null],
            ['Now', sh.now ? usd(sh.now) : null],
          ]}
        />
      </View>
    )
  }
  if (w === 'holders') {
    const G = v.hl?.G
    return (
      <View style={{ gap: 8 }}>
        {G && <Supply G={G} />}
        <Chips
          l={[
            ['Holders', a.h ? a.h.toLocaleString() : null],
            ['1 h', n0(v.hc1) != null ? pct(v.hc1) : null, v.hc1 < 0 ? C.rd : undefined],
            ['24 h', n0(v.hc24) != null ? pct(v.hc24) : null, v.hc24 < 0 ? C.rd : undefined],
            ['Top 10', n0(v.top) != null ? v.top + '%' : null, v.top >= 50 ? C.am : undefined],
            ['Bots', n0(v.bots) != null ? v.bots + '%' : null, v.bots >= 10 ? C.am : undefined],
          ]}
        />
      </View>
    )
  }
  if (w === 'creator')
    return (
      <Chips
        l={[
          ['Coins it launched', n0(v.dn) != null ? v.dn.toLocaleString() : null, v.dn >= 50 && v.dn < 1000 ? C.am : undefined],
          ['Can still mint', v.mint != null ? (v.mint ? 'Yes' : 'No') : null, v.mint ? C.rd : C.gn],
          ['Can freeze', v.frz != null ? (v.frz ? 'Yes' : 'No') : null, v.frz ? C.rd : C.gn],
        ]}
      />
    )
  if (w === 'launch' || w === 'wallets') {
    const bs = Array.isArray(v.bs) ? v.bs : null
    return (
      <Chips
        l={[
          ['First 2 s bought', v.lb?.p != null ? v.lb.p + '%' : null, v.lb?.p >= 20 ? C.rd : undefined],
          ['Bundlers at peak', bs ? bs[0] + '%' : null],
          ['Bundlers now', bs ? bs[1] + '%' : null, bs && bs[1] >= 10 ? C.am : undefined],
        ]}
      />
    )
  }
  if (w === 'revenue' && Array.isArray(v.rv?.mo) && v.rv.mo.length) {
    const l: [string, number][] = v.rv.mo.slice(-6).map((m: [string, number]) => [MON[+m[0].slice(5, 7) - 1] || m[0], m[1]])
    return (
      <View style={{ gap: 8 }}>
        <Bars l={l} />
        <Chips
          l={[
            ['30 days', v.rv.d30 ? usd(v.rv.d30) : null],
            ['This month, at its pace', v.rv.pace ? usd(v.rv.pace) : null],
            ['Kept of fees', n0(v.rv.kept) != null ? v.rv.kept + '%' : null],
          ]}
        />
      </View>
    )
  }
  if (w === 'leverage' && v.lv)
    return (
      <Chips
        l={[
          ['Funding a year', n0(v.lv.fy) != null ? pct(v.lv.fy) : null, Math.abs(v.lv.fy) >= 30 ? C.am : undefined],
          ['Open interest', v.lv.oi ? usd(v.lv.oi) : null],
          ['OI 24 h', n0(v.lv.oi24) != null ? pct(v.lv.oi24) : null],
        ]}
      />
    )
  if (w === 'radar' && n0(v.sc) != null) return <Chips l={[['Radar score', String(v.sc)]]} />
  if (w === 'payouts' && v.pv)
    return (
      <Chips
        l={[
          ['A day, last 7', v.pv.d7 ? usd(v.pv.d7) : null, C.gn],
          ['30 days', v.pv.d30 ? usd(v.pv.d30) : null],
          ['All time', v.pv.all ? usd(v.pv.all) : null],
        ]}
      />
    )
  return null
}

function Card({ w, F, a, i }: { w: string; F: Finding[]; a: Answer; i: number }) {
  const [open, setOpen] = useState(false)
  const mk = MK()
  const k = F[0].k
  const c = mk[k]?.[1] || C.dim
  return (
    <Rise i={i}>
      <Pressable
        onPress={() => setOpen(!open)}
        style={{ backgroundColor: C.pn2, borderRadius: 14, borderWidth: 1, borderColor: C.ln, padding: 12, gap: 9, borderLeftWidth: 3, borderLeftColor: c }}
      >
        <Row style={{ justifyContent: 'space-between' }}>
          <T w="b" size={13} style={{ letterSpacing: 0.4 }}>
            {(TOPIC[w] || w).toUpperCase()}
          </T>
          <View style={{ backgroundColor: c + '26', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
            <T w="b" size={10.5} c={c}>
              {mk[k]?.[0] || k}
            </T>
          </View>
        </Row>
        <Pic w={w} a={a} />
        {open ? (
          F.map((f, j) => (
            <Row key={j} gap={8} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, marginTop: 6, backgroundColor: mk[f.k]?.[1] || C.dim }} />
              <T size={13.5} c={C.txt2} style={{ flex: 1, lineHeight: 19 }}>
                {f.t}
              </T>
            </Row>
          ))
        ) : (
          <T size={13.5} c={C.txt2} style={{ lineHeight: 19 }} numberOfLines={2}>
            {first(F[0].t)}
          </T>
        )}
        <Dim size={11}>{open ? 'Show less' : F.length > 1 ? 'Read all ' + F.length : 'Read more'}</Dim>
      </Pressable>
    </Rise>
  )
}

export function BrainAnswer({ a }: { a: Answer }) {
  if (a.error) return <T c={C.am}>{a.error}</T>
  const F2 = [...(a.findings || [])].sort((x, y) => ORD[x.k] - ORD[y.k])
  // one card per topic, the worst first
  const by: Record<string, Finding[]> = {}
  for (const f of F2) (by[f.w] = by[f.w] || []).push(f)
  const topics = Object.keys(by)
  return (
    <View style={{ gap: 12 }}>
      <Row>
        <Logo uri={a.i} size={38} fallback={a.s} />
        <View style={{ flex: 1 }}>
          <T w="b" size={16}>
            ${a.s}
          </T>
          <Dim size={12.5} numberOfLines={1}>
            {a.n}
            {a.mc ? ' · MC ' + usd(a.mc) : ''}
          </Dim>
        </View>
      </Row>
      <Gauge F={F2} verdict={a.verdict} />
      {!!a.say && (
        <T size={15} style={{ lineHeight: 22, textAlign: 'center' }}>
          {a.say}
        </T>
      )}
      {topics.map((w, i) => (
        <Card key={w} w={w} F={by[w]} a={a} i={i} />
      ))}
      {a.asks && <Dim size={11.5}>{a.asks.max - a.asks.used} asks left today</Dim>}
    </View>
  )
}
