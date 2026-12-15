// The four Long Tail tools (CoinGecko x Superteam Long Tail hackathon), each opening with its logo like terminal7.xyz's Long Tail
// pages: Launch survival, Swap X-Ray, Will it survive?, Scout + the Long Tail Bot. All on CoinGecko's on-chain data.
import { useQueries, useQuery } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { Ic, LT_TOOLS, LTK, LTLogo } from '@/components/icons'
import { Activity, Btn, CgCredit, Chips, Dim, Err, H, KV, Logo, Panel, Row, T, upDn } from '@/components/ui'
import { useSession } from '@/features/session'
import { assetsOf, coin, execution, findCoins, launches, ltBot, survival, trending } from '@/utils/api'
import { grade, KnownTraders, LifeLine, MiniGauge, Pop, Race, Radar, ScanBars, TailGauge } from '@/components/ltfun'
import { GeckoRun, Rest } from '@/components/motion'
import { ago, pct, usd } from '@/utils/fmt'

// back to the terminal (optionally on a coin), set by the terminal screen
export const LTNav = createContext<{ open: (m?: string) => void }>({ open: () => {} })

const inp = () =>
  ({
    color: C.ink,
    fontFamily: F.r,
    fontSize: 16,
    backgroundColor: C.inp,
    borderColor: C.ln2,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  }) as const

// one of the four tools, drawn inside the terminal screen (the bottom bar and header stay; switching is instant)
export function LTView({ k }: { k: LTK }) {
  const t = LT_TOOLS.find((x) => x[0] === k) || LT_TOOLS[0]
  return (
    <View style={{ padding: 16, gap: 14 }}>
      <Row gap={14} style={{ paddingVertical: 4 }}>
        <View
          style={{
            width: 58,
            height: 58,
            borderRadius: 16,
            backgroundColor: C.pn,
            borderWidth: 1,
            borderColor: C.ln2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <LTLogo k={t[0]} size={38} />
        </View>
        <View style={{ flex: 1 }}>
          <T w="b" size={22}>
            {t[1]}
          </T>
          <Dim size={13.5}>{t[2]}</Dim>
          <T w="s" size={11.5} c={C.ac2} style={{ marginTop: 3, letterSpacing: 0.5 }}>
            DATA FROM COINGECKO
          </T>
        </View>
      </Row>
      {t[0] === 'survival' && <Survival />}
      {t[0] === 'swapx' && <XRay />}
      {t[0] === 'survive' && <Survive />}
      {t[0] === 'scoutbot' && <Scout />}
      <CgCredit />
      <Dim size={11.5} style={{ textAlign: 'center' }}>
        Beta: built live for the CoinGecko x Superteam Long Tail hackathon. Not advice.
      </Dim>
    </View>
  )
}

function Survival() {
  const q = useQuery({ queryKey: ['survival'], queryFn: survival, refetchInterval: 600000 })
  const [day, setDay] = useState<'1' | '7'>('7')
  const d = q.data
  const ck: number[] = d?.ck || []
  const at = (L: any, dd: number) => {
    const r = L?.k?.[String(ck.indexOf(dd))]
    return r && r[0] >= 20 ? (100 * r[1]) / r[0] : null
  }
  const COL = [C.art.gecko, '#ff8fa3', '#ffb84a', '#6fd0c0', '#5b86ff', '#c08bff', '#9aa6c4']
  const rows = (d?.lps || [])
    .filter((l: any) => l.live?.n >= 50 && at(l.live, +day) != null)
    .map((l: any) => ({ k: l.id, name: l.name, p: at(l.live, +day) as number, n: l.live.n }))
    .sort((x: any, y: any) => y.p - x.p)
    .slice(0, 7)
    .map((r: any, i: number) => ({ ...r, c: COL[i] }))
  return (
    <View style={{ gap: 14 }}>
      <Panel>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <H>The day {day} race</H>
            <Dim size={12.5}>Share of each launchpad’s launches still alive {day === '1' ? 'a day' : 'a week'} later</Dim>
          </View>
          <Chips
            items={[
              ['1', 'Day 1'],
              ['7', 'Day 7'],
            ]}
            on={day}
            set={setDay}
          />
        </Row>
        <Err e={q.error} />
        {q.isLoading && <Activity />}
        {!!rows.length && <Race key={day} rows={rows} />}
        {!!rows.length && (
          <Dim size={11.5}>
            {rows[0].name} leads: {rows[0].p.toFixed(1)}% of {rows[0].n.toLocaleString()} launches. Alive = {usd(d?.liqMin)}+ in its
            pools and {usd(d?.volMin)}+ traded a day.
          </Dim>
        )}
      </Panel>
      <Pressable onPress={() => Linking.openURL('https://terminal7.xyz/survival/')}>
        <Row gap={6} style={{ justifyContent: 'center' }}>
          <T size={13.5} c={C.ac2}>
            The full study, every checkpoint
          </T>
          <Ic n="out" size={14} c={C.ac2} />
        </Row>
      </Pressable>
    </View>
  )
}

function XRay() {
  const { session } = useSession()
  const [w, setW] = useState(session?.w || '')
  const [run, setRun] = useState<string | null>(null)
  const q = useQuery({
    queryKey: ['xray', run],
    queryFn: () => execution(run!),
    enabled: !!run,
    refetchInterval: (d) => (d.state.data?.status === 'done' || d.state.data?.status === 'error' ? false : 2500),
  })
  const d = q.data,
    S = d?.sum
  const working = !!run && !q.error && d?.status !== 'done' && d?.status !== 'error'
  const [who, setWho] = useState<string | null>(null)
  const g = grade(S?.pct)
  const go = (x: string, n?: string) => {
    setW(x)
    setWho(n || null)
    setRun(x)
  }
  return (
    <View style={{ gap: 14 }}>
      <Panel>
        <H>Known traders</H>
        <Dim size={12.5}>Tap one to see what their swaps really cost.</Dim>
        <KnownTraders on={run} onPick={go} />
      </Panel>
      {!!run && (
        <Panel>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T w="b" size={15} numberOfLines={1}>
                {who || run.slice(0, 4) + '…' + run.slice(-4)}
              </T>
              <Dim size={12}>Every swap vs the market the minute before (CoinGecko)</Dim>
            </View>
            {g && !working && (
              <Pop>
                <View style={{ width: 54, height: 54, borderRadius: 16, backgroundColor: C.pn2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: g[1] }}>
                  <T w="b" size={28} c={g[1]}>
                    {g[0]}
                  </T>
                </View>
              </Pop>
            )}
          </Row>
          <ScanBars cost={(d?.swaps || []).map((o: any) => (o.pct == null ? null : o.pct))} working={working} />
        </Panel>
      )}
      <Panel>
        <H>Check a wallet</H>
        <Dim size={13}>
          Every swap priced against the market the minute before it: price impact, fees, tips and the coin’s own
          transfer tax.
        </Dim>
        <TextInput
          value={w}
          onChangeText={setW}
          placeholder="Wallet address"
          placeholderTextColor={C.dim}
          autoCapitalize="none"
          autoCorrect={false}
          style={inp()}
        />
        <Btn
          title={working ? 'Reading its swaps…' : 'Check its swaps'}
          busy={working}
          onPress={() => w.trim() && go(w.trim())}
        />
        <Err e={q.error} />
        {working && d && (
          <Dim size={12.5}>
            {d.step ? 'Step: ' + d.step : 'Working…'} · {(d.swaps || []).length} swaps so far
          </Dim>
        )}
      </Panel>
      {S && (
        <Panel>
          <T w="b" size={19} style={{ lineHeight: 26 }}>
            {S.n} swaps cost {usd(S.cost)} beyond the market:{' '}
            <T w="b" size={19} c={S.pct > 1 ? C.am : C.gn}>
              {pct(S.pct, 2).replace('+', '')}
            </T>{' '}
            of {usd(S.traded)} traded
          </T>
          <KV k="Price impact + slippage" v={usd(S.impact)} />
          <KV k="Transfer tax" v={usd(S.tax)} />
          <KV k="App fees + tips" v={usd(S.extra)} />
          <KV k="Network fees" v={usd(S.fees)} />
          {S.worst && (
            <Dim size={12.5}>
              Worst swap: {usd(S.worst.cost)} ({pct(S.worst.pct, 1).replace('+', '')}) on {usd(S.worst.vin)}
            </Dim>
          )}
          {(S.byApp || []).slice(0, 6).map((x: any) => (
            <Row key={x.k} style={{ justifyContent: 'space-between' }}>
              <T size={13.5}>
                {x.k}{' '}
                <T size={12.5} c={C.dim}>
                  {x.n} swaps
                </T>
              </T>
              <T w="s" size={13.5} c={x.pct > 1 ? C.am : C.gn}>
                {pct(x.pct, 2).replace('+', '')}
              </T>
            </Row>
          ))}
          <Pressable onPress={() => Linking.openURL('https://terminal7.xyz/execution/#w=' + run)}>
            <Row gap={6}>
              <T size={13.5} c={C.ac2}>
                Every swap, one by one
              </T>
              <Ic n="out" size={14} c={C.ac2} />
            </Row>
          </Pressable>
        </Panel>
      )}
    </View>
  )
}

// the coin's next checkpoint it hasn't reached yet (a 5 hour old coin: day 1), else its last
const nextOdds = (c?: { age?: number; odds?: { d: number; p: number; n: number; basis: string }[] }) => {
  const o = c?.odds || []
  return o.find((x) => x.d > (c?.age || 0)) || o[o.length - 1]
}
const verdict = (p: number) =>
  p >= 30 ? ['LIKELY TO MAKE IT', C.gn] : p >= 10 ? ['COIN FLIP AT BEST', C.am] : ['LONG SHOT', C.rd]

const ageTxt = (d?: number | null) => (d == null ? '' : d < 1 ? Math.max(1, Math.round(d * 24)) + 'h old' : Math.round(d) + 'd old')
// the study follows launches for 30 days: a coin older than its last checkpoint has already outlived every one of them
// a checkpoint: under a day in hours (the 1-hour check is 1/24 of a day), else the day
const ckAt = (d: number) => (d < 1 ? 'at ' + Math.max(1, Math.round(d * 24)) + ' h' : 'on day ' + Math.round(d))
const STUDY_D = 30

function Survive() {
  const nav = useContext(LTNav)
  const [t, setT] = useState(''),
    [q, setQ] = useState(''),
    [m, setM] = useState<string | null>(null),
    [lp, setLp] = useState('stonkfun')
  useEffect(() => {
    const h = setTimeout(() => setQ(t.trim()), 350)
    return () => clearTimeout(h)
  }, [t])
  const r = useQuery({ queryKey: ['find', q], queryFn: () => findCoins(q), enabled: q.length >= 2 })
  const tr = useQuery({ queryKey: ['ltTrend', lp], queryFn: () => trending(lp), staleTime: 120000 })
  const top = (tr.data || []).slice(0, 8)
  const oq = useQueries({ queries: top.map((a) => ({ queryKey: ['coin', a.id], queryFn: () => coin(a.id), staleTime: 300000 })) })
  const pick = m || top[0]?.id || null
  const hq = useQuery({ queryKey: ['coin', pick], queryFn: () => coin(pick!), enabled: !!pick, staleTime: 300000 })
  const c = hq.data,
    o = nextOdds(c),
    v = o ? verdict(o.p) : null
  const signs: string[] = ((c?.signs as any) || []).map((x: any) => (typeof x === 'string' ? x : x.t)).slice(0, 3)
  return (
    <View style={{ gap: 14 }}>
      <TextInput
        value={t}
        onChangeText={setT}
        placeholder="Search a coin, $TICKER or address"
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
        style={inp()}
      />
      {q.length >= 2 && (
        <Panel>
          {(r.data || []).slice(0, 6).map((a) => (
            <Pressable
              key={a.id}
              onPress={() => {
                setM(a.id)
                setT('')
                setQ('')
              }}
            >
              <Row style={{ paddingVertical: 4 }}>
                <Logo uri={a.icon} size={28} fallback={a.symbol} />
                <T w="s" size={14.5} style={{ flex: 1 }} numberOfLines={1}>
                  ${a.symbol}{' '}
                  <T size={13} c={C.dim}>
                    {a.name}
                  </T>
                </T>
                <Dim size={12.5}>MC {usd(a.mcap)}</Dim>
              </Row>
            </Pressable>
          ))}
        </Panel>
      )}
      <Panel>
        {!c ? (
          <Activity />
        ) : (
          <View style={{ gap: 10 }}>
            <Row>
              <Logo uri={c.i} size={30} fallback={c.s} />
              <View style={{ flex: 1 }}>
                <T w="b" size={16}>
                  ${c.s}
                </T>
                <Dim size={12} numberOfLines={1}>
                  {c.lpName || 'Solana'}
                  {c.age != null ? ' · ' + ageTxt(c.age) : ''}
                  {c.mc ? ' · MC ' + usd(c.mc) : ''}
                </Dim>
              </View>
              <Btn title="Open" size="s" kind="sec" onPress={() => nav.open(c.m)} />
            </Row>
            {(c.age || 0) > STUDY_D && !(c.odds || []).some((x) => x.d > (c.age || 0)) ? (
              <View style={{ alignItems: 'center', gap: 8, paddingVertical: 6 }}>
                <Rest w={54} />
                <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: C.pn2, borderWidth: 1, borderColor: C.gn }}>
                  <T w="b" size={12} c={C.gn} style={{ letterSpacing: 0.6 }}>
                    MADE IT PAST DAY {STUDY_D}
                  </T>
                </View>
                <Dim size={12.5} style={{ textAlign: 'center' }}>
                  {Math.round(c.age || 0)} days old: past the {STUDY_D} days the study follows a launch, so it has already outlived the odds.
                </Dim>
              </View>
            ) : o ? (
              <>
                <TailGauge key={c.m} p={o.p} label={'still alive ' + ckAt(o.d)} />
                {v && (
                  <Pop delay={700} style={{ alignSelf: 'center' }}>
                    <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: C.pn2, borderWidth: 1, borderColor: v[1] }}>
                      <T w="b" size={12} c={v[1]} style={{ letterSpacing: 0.6 }}>
                        {v[0]}
                      </T>
                    </View>
                  </Pop>
                )}
                <Dim size={11.5} style={{ textAlign: 'center' }}>
                  From {o.n.toLocaleString()} launches like it ({o.basis})
                </Dim>
                {c.age != null && (c.odds || []).some((x) => x.d > (c.age || 0)) && (
                  <View style={{ gap: 2 }}>
                    <Dim size={11} w="s" style={{ letterSpacing: 0.6 }}>
                      THE ROAD AHEAD · STILL ALIVE AT EACH CHECK
                    </Dim>
                    <LifeLine age={c.age} odds={c.odds || []} />
                  </View>
                )}
              </>
            ) : (
              <Dim size={13}>Not enough launches like it to give odds yet.</Dim>
            )}
            {!!c.now && (
              <Row gap={8} style={{ flexWrap: 'wrap' }}>
                <Tag c={c.now.alive ? C.gn : C.rd} t={c.now.alive ? 'Alive now' : 'Not alive now'} />
                <Tag c={C.dim} t={'pool ' + usd(c.now.liq)} />
                <Tag c={C.dim} t={usd(c.now.vol) + ' traded 24h'} />
                {signs.map((x) => (
                  <Tag key={x} c={C.am} t={x} />
                ))}
              </Row>
            )}
          </View>
        )}
      </Panel>
      <Row style={{ justifyContent: 'space-between' }}>
        <H>Trending · will they survive?</H>
      </Row>
      <Chips
        items={[
          ['stonkfun', 'StonkFun'],
          ['', 'All'],
          ['pump.fun', 'pump.fun'],
          ['raydium-launchlab', 'LaunchLab'],
          ['bags.fun', 'Bags'],
        ]}
        on={lp}
        set={(x) => {
          setLp(x)
          setM(null)
        }}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {top.map((a, i) => {
          const cd = oq[i]?.data,
            oc = nextOdds(cd),
            age = cd?.age ?? null,
            past = cd && (age || 0) > STUDY_D && !(cd.odds || []).some((x) => x.d > (age || 0))
          return (
            <Pop key={a.id} delay={i * 60}>
              <Pressable
                onPress={() => setM(a.id)}
                style={({ pressed }) => ({
                  width: 108,
                  height: 158,
                  paddingVertical: 10,
                  paddingHorizontal: 8,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderRadius: 16,
                  backgroundColor: C.pn,
                  borderWidth: 2,
                  borderColor: pick === a.id ? C.art.gecko : C.ln,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                })}
              >
                <Row gap={6} style={{ alignSelf: 'stretch', justifyContent: 'center' }}>
                  <Logo uri={a.icon} size={22} fallback={a.symbol} />
                  <T w="b" size={13} numberOfLines={1} style={{ flexShrink: 1 }}>
                    ${a.symbol}
                  </T>
                </Row>
                <View style={{ height: 50, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
                  {oq[i]?.isLoading ? (
                    <GeckoRun gw={22} style={{ alignSelf: 'stretch', marginHorizontal: 6, marginVertical: 0 }} />
                  ) : past ? (
                    <View style={{ alignItems: 'center', gap: 2 }}>
                      <T w="b" size={15} c={C.gn}>
                        {STUDY_D}d+
                      </T>
                      <Dim size={10}>made it</Dim>
                    </View>
                  ) : oc ? (
                    <MiniGauge p={oc.p} />
                  ) : (
                    <Dim size={11}>no odds yet</Dim>
                  )}
                </View>
                <Dim size={10.5} numberOfLines={1}>
                  {past ? 'past the study' : oc ? 'alive ' + ckAt(oc.d) : ' '}
                </Dim>
                <Dim size={10.5} numberOfLines={1}>
                  {ageTxt(age)}
                </Dim>
              </Pressable>
            </Pop>
          )
        })}
      </ScrollView>
    </View>
  )
}

function Tag({ t, c }: { t: string; c: string }) {
  return (
    <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: C.pn2 }}>
      <T size={11.5} w="s" c={c} numberOfLines={1}>
        {t}
      </T>
    </View>
  )
}

function Scout() {
  const nav = useContext(LTNav)
  const [lp, setLp] = useState('')
  const nl = useQuery({ queryKey: ['launches', lp], queryFn: () => launches(lp), refetchInterval: 60000 })
  const ms = (nl.data || []).slice(0, 25).map((x) => x.m)
  const js = useQuery({ queryKey: ['scoutAssets', ms.join(',')], queryFn: () => assetsOf(ms), enabled: ms.length > 0, staleTime: 60000 })
  const J = new Map((js.data || []).map((a) => [a.id, a]))
  const lt = useQuery({ queryKey: ['ltbot'], queryFn: ltBot, refetchInterval: 120000 })
  const g = lt.data?.wallets?.gate,
    rd = lt.data?.wallets?.rand
  return (
    <View style={{ gap: 14 }}>
      <Panel>
        <H>The Long Tail Bot</H>
        <Dim size={13}>
          Scout finds the launches, Will it survive? scores them; the bot buys only those whose odds beat their
          launchpad’s, beside a twin that buys at random. Every fill graded against CoinGecko.
        </Dim>
        {g && (
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Dim size={11.5}>ODDS-GATED</Dim>
              <T w="b" size={21} c={upDn(g.ret)}>
                {pct(g.ret)}
              </T>
              <Dim size={12}>
                {g.n} buys · {g.won} won
              </Dim>
            </View>
            {rd && (
              <View style={{ alignItems: 'flex-end' }}>
                <Dim size={11.5}>RANDOM TWIN</Dim>
                <T w="b" size={21} c={upDn(rd.ret)}>
                  {pct(rd.ret)}
                </T>
                <Dim size={12}>
                  {rd.n} buys · {rd.won} won
                </Dim>
              </View>
            )}
          </Row>
        )}
        {!!g?.trades?.[0] && (
          <Pop delay={300}>
            <Pressable onPress={() => nav.open(g.trades[0].m)}>
              <Row style={{ padding: 10, borderRadius: 14, backgroundColor: C.pn2, borderWidth: 1, borderColor: C.ln2 }}>
                <Logo uri={g.trades[0].i} size={30} fallback={g.trades[0].s} />
                <View style={{ flex: 1 }}>
                  <Dim size={11}>LATEST BUY · {ago(g.trades[0].at)} ago</Dim>
                  <T w="b" size={14}>
                    ${g.trades[0].s} · odds {g.trades[0].own ?? '–'}% vs {g.trades[0].base ?? '–'}%
                  </T>
                </View>
                {g.trades[0].x != null && (
                  <T w="b" size={14} c={g.trades[0].x >= 1 ? C.gn : C.rd}>
                    {g.trades[0].x.toFixed(2)}x
                  </T>
                )}
              </Row>
            </Pressable>
          </Pop>
        )}
        <Btn title="Run it on my paper wallet" onPress={() => nav.open()} />
        <Dim size={11.5}>In the terminal: BUY · Bots · Long Tail Bot.</Dim>
      </Panel>
      <Panel>
        <H>Launch Scout</H>
        <Dim size={13}>
          Every new launch as it happens, with the share of launches like it still alive a week later.
        </Dim>
        <Chips
          items={[
            ['', 'All'],
            ['stonkfun', 'StonkFun'],
            ['pump-fun', 'pump.fun'],
            ['letsbonk-fun', 'letsbonk'],
            ['raydium-launchlab', 'LaunchLab'],
            ['bags-fm', 'Bags'],
          ]}
          on={lp}
          set={setLp}
        />
        {nl.isLoading && <Activity />}
        {!!nl.data?.length && (
          <Radar key={lp} blips={nl.data.slice(0, 6).map((x) => ({ m: x.m, s: x.s, p: x.alive7?.p ?? null, i: J.get(x.m)?.icon }))} onPick={(mm) => nav.open(mm)} />
        )}
        {(nl.data || []).slice(0, 25).map((x) => {
          const j = J.get(x.m),
            p7 = x.alive7?.p
          return (
            <Pressable key={x.m} onPress={() => nav.open(x.m)}>
              <Row style={{ borderTopWidth: 1, borderTopColor: C.ln, paddingTop: 9 }}>
                <Logo uri={j?.icon} size={32} fallback={x.s} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T w="b" size={14.5} numberOfLines={1}>
                    ${x.s}
                  </T>
                  <Dim size={12} numberOfLines={1}>
                    {x.lpName} · {ago(x.at)} ago{j?.holderCount ? ' · ' + j.holderCount.toLocaleString() + ' holders' : ''}
                  </Dim>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <Dim size={12}>{j?.mcap ? 'MC ' + usd(j.mcap) : 'pool ' + usd(x.liq)}</Dim>
                  {p7 != null && (
                    <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: C.pn2 }}>
                      <T w="b" size={10.5} c={p7 >= 10 ? C.gn : p7 >= 3 ? C.am : C.rd}>
                        {p7 > 0 && p7 < 1 ? '<1' : p7.toFixed(0)}% last a week
                      </T>
                    </View>
                  )}
                </View>
              </Row>
            </Pressable>
          )
        })}
      </Panel>
      <Panel>
        <H>For AI agents</H>
        <Dim size={13}>Launch Scout is also an MCP server any agent can use:</Dim>
        <T selectable mono size={12.5} c={C.ac2}>
          https://api.terminal7.xyz/scout/mcp
        </T>
      </Panel>
    </View>
  )
}
