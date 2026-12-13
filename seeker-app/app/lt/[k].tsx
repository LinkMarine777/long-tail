// The four Long Tail tools (CoinGecko x Superteam Long Tail hackathon), each opening with its logo like terminal7.xyz's Long Tail
// pages: Launch survival, Swap X-Ray, Will it survive?, Scout + the Long Tail Bot. All on CoinGecko's on-chain data.
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Linking, Pressable, TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { Odds } from '@/components/dock'
import { Ic, LT_TOOLS, LTK, LTLogo } from '@/components/icons'
import { Page } from '@/components/page'
import { Activity, Btn, CgCredit, Chips, Dim, Err, H, KV, Logo, Panel, Row, T, upDn } from '@/components/ui'
import { useSession } from '@/features/session'
import { execution, findCoins, launches, ltBot, survival } from '@/utils/api'
import { ago, pct, usd } from '@/utils/fmt'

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

export default function LongTail() {
  const { k } = useLocalSearchParams<{ k: LTK }>()
  const t = LT_TOOLS.find((x) => x[0] === k) || LT_TOOLS[0]
  return (
    <Page>
      {/* the four tools, the page's own lit (the site's Long Tail header row) */}
      <Row gap={8}>
        {LT_TOOLS.map(([kk, n]) => (
          <Pressable
            key={kk}
            accessibilityLabel={n}
            onPress={() => router.replace(('/lt/' + kk) as any)}
            style={{
              flex: 1,
              height: 46,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: kk === t[0] ? C.on : C.pn,
              borderWidth: 1,
              borderColor: kk === t[0] ? C.ac : C.ln,
            }}
          >
            <LTLogo k={kk} size={26} />
          </Pressable>
        ))}
      </Row>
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
          <T w="s" size={11.5} c={C.dark ? '#8dc63f' : '#4d7a12'} style={{ marginTop: 3, letterSpacing: 0.5 }}>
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
    </Page>
  )
}

function Survival() {
  const q = useQuery({ queryKey: ['survival'], queryFn: survival, refetchInterval: 600000 })
  const d = q.data
  const ck: number[] = d?.ck || []
  const at = (L: any, day: number) => {
    const r = L?.k?.[String(ck.indexOf(day))]
    return r && r[0] >= 20 ? (100 * r[1]) / r[0] : null
  }
  const rows = (d?.lps || [])
    .filter((l: any) => l.live?.n >= 50)
    .sort((a: any, b: any) => (at(b.live, 1) ?? -1) - (at(a.live, 1) ?? -1))
  return (
    <Panel>
      <H>Still alive after 1 day and 7 days</H>
      <Dim size={13}>
        Every launch we followed, per launchpad. Alive = {usd(d?.liqMin)}+ in its pools and {usd(d?.volMin)}+ traded a
        day.
      </Dim>
      <Err e={q.error} />
      {q.isLoading && <Activity />}
      {rows.map((l: any) => (
        <View key={l.id} style={{ gap: 5, borderTopWidth: 1, borderTopColor: C.ln, paddingTop: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T w="b" size={14.5}>
              {l.name}
            </T>
            <Dim size={12}>{l.live.n.toLocaleString()} launches</Dim>
          </Row>
          {(
            [
              ['1 day', at(l.live, 1)],
              ['7 days', at(l.live, 7)],
            ] as [string, number | null][]
          ).map(([kk, v]) => (
            <Row key={kk} gap={8}>
              <T size={12} c={C.dim} style={{ width: 48 }}>
                {kk}
              </T>
              <View style={{ flex: 1, height: 9, borderRadius: 5, backgroundColor: C.pn3, overflow: 'hidden' }}>
                <View
                  style={{
                    width: ((v == null ? 0 : Math.max(1, Math.min(100, v * 3))) + '%') as any,
                    height: 9,
                    backgroundColor: v == null ? C.pn3 : v >= 10 ? C.gn : v >= 3 ? C.am : C.rd,
                  }}
                />
              </View>
              <T w="s" size={12.5} style={{ width: 52, textAlign: 'right' }}>
                {v == null ? '—' : v.toFixed(1) + '%'}
              </T>
            </Row>
          ))}
        </View>
      ))}
      <Dim size={11.5}>
        Bars drawn at 3x (most launches are gone within a day). The full study: terminal7.xyz/survival
      </Dim>
    </Panel>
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
  return (
    <View style={{ gap: 14 }}>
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
          onPress={() => w.trim() && setRun(w.trim())}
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

function Survive() {
  const [t, setT] = useState(''),
    [q, setQ] = useState(''),
    [m, setM] = useState<string | null>(null)
  useEffect(() => {
    const h = setTimeout(() => setQ(t.trim()), 350)
    return () => clearTimeout(h)
  }, [t])
  const r = useQuery({ queryKey: ['find', q], queryFn: () => findCoins(q), enabled: q.length >= 2 && !m })
  return (
    <View style={{ gap: 14 }}>
      <Panel>
        <H>Pick a coin</H>
        <TextInput
          value={t}
          onChangeText={(x) => {
            setT(x)
            setM(null)
          }}
          placeholder="$TICKER, name or address"
          placeholderTextColor={C.dim}
          autoCapitalize="none"
          autoCorrect={false}
          style={inp()}
        />
        {!m &&
          (r.data || []).slice(0, 6).map((a) => (
            <Pressable key={a.id} onPress={() => setM(a.id)}>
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
      {m && <Odds m={m} />}
    </View>
  )
}

function Scout() {
  const [lp, setLp] = useState('')
  const nl = useQuery({ queryKey: ['launches', lp], queryFn: () => launches(lp), refetchInterval: 60000 })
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
        <Btn title="Run it on my paper wallet" onPress={() => router.navigate('/')} />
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
        {(nl.data || []).slice(0, 25).map((x) => (
          <Pressable key={x.m} onPress={() => router.navigate({ pathname: '/', params: { m: x.m } })}>
            <Row style={{ borderTopWidth: 1, borderTopColor: C.ln, paddingTop: 9 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T w="b" size={14.5} numberOfLines={1}>
                  ${x.s}
                </T>
                <Dim size={12} numberOfLines={1}>
                  {x.lpName} · {ago(x.at)} ago · pool {usd(x.liq)}
                </Dim>
              </View>
              {x.alive7 && (
                <View style={{ alignItems: 'flex-end' }}>
                  <T w="b" size={14} c={x.alive7.p >= 10 ? C.gn : x.alive7.p >= 3 ? C.am : C.rd}>
                    {x.alive7.p.toFixed(1)}%
                  </T>
                  <Dim size={11}>alive at 7 days</Dim>
                </View>
              )}
            </Row>
          </Pressable>
        ))}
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
