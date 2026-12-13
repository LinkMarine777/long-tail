// Long Tail: the four tools built for the CoinGecko x Superteam Long Tail hackathon, all on CoinGecko's on-chain data. Launch Survival (how
// long each launchpad's launches last), Swap X-Ray (what a wallet's swaps really cost), Will It Survive? (one coin's odds), Launch Scout + the
// Long Tail Bot (the new-launches feed and the bot that trades it on paper).
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { C } from '@/constants/theme'
import { Btn, Card, CgCredit, Dim, Err, H, Logo, s } from '@/components/ui'
import { useSession } from '@/features/session'
import { execution, findCoins, survival } from '@/utils/api'
import { pct, usd } from '@/utils/fmt'
import { Odds } from '../coin/[m]'

type T = 'surv' | 'xray' | 'odds' | 'scout'
const TABS: [T, string][] = [
  ['surv', 'Survival'],
  ['xray', 'Swap X-Ray'],
  ['odds', 'Will it survive?'],
  ['scout', 'Scout + bot'],
]

export default function LongTail() {
  const [t, setT] = useState<T>('surv')
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Dim>Built for the CoinGecko x Superteam Long Tail hackathon, on CoinGecko’s on-chain data.</Dim>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {TABS.map(([k, n]) => (
          <Pressable key={k} onPress={() => setT(k)} style={[s.chip, t === k && s.chipOn]}>
            <Text style={s.chipT}>{n}</Text>
          </Pressable>
        ))}
      </View>
      {t === 'surv' && <Survival />}
      {t === 'xray' && <XRay />}
      {t === 'odds' && <Survive />}
      {t === 'scout' && <Scout />}
      <CgCredit />
    </ScrollView>
  )
}

function Survival() {
  const q = useQuery({ queryKey: ['survival'], queryFn: survival, refetchInterval: 600000 })
  const d = q.data
  const ck: number[] = d?.ck || []
  const at = (L: any, day: number) => {
    const i = ck.indexOf(day)
    const r = L?.k?.[String(i)]
    return r && r[0] >= 20 ? (100 * r[1]) / r[0] : null
  }
  const rows = (d?.lps || [])
    .filter((l: any) => l.live?.n >= 50)
    .sort((a: any, b: any) => (at(b.live, 1) ?? -1) - (at(a.live, 1) ?? -1))
  return (
    <Card>
      <H>Launch Survival</H>
      <Dim>
        Of every launch we followed, how many were still alive (pool {usd(d?.liqMin)}+ and {usd(d?.volMin)}+ traded a
        day) after 1 day and 7 days.
      </Dim>
      <Err e={q.error} />
      {rows.map((l: any) => {
        const a1 = at(l.live, 1),
          a7 = at(l.live, 7)
        return (
          <View key={l.id} style={{ gap: 3, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={{ color: C.ink, fontWeight: '700' }}>{l.name}</Text>
              <Dim>{l.live.n.toLocaleString()} launches</Dim>
            </View>
            {[
              ['1 day', a1],
              ['7 days', a7],
            ].map(([k, v]: any) => (
              <View key={k} style={[s.row, { gap: 8 }]}>
                <Text style={{ color: C.dim, width: 50, fontSize: 12 }}>{k}</Text>
                <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden' }}>
                  <View
                    style={{
                      width: (v == null ? 0 : Math.max(1, Math.min(100, v * 3))) + '%',
                      height: 8,
                      backgroundColor: v == null ? C.line : v >= 10 ? C.green : v >= 3 ? C.amber : C.red,
                    }}
                  />
                </View>
                <Text style={{ color: C.ink, width: 52, textAlign: 'right', fontSize: 12 }}>
                  {v == null ? '—' : v.toFixed(1) + '%'}
                </Text>
              </View>
            ))}
          </View>
        )
      })}
      {!rows.length && <Dim>{q.isLoading ? 'Loading the study…' : ''}</Dim>}
      <Dim style={{ fontSize: 11 }}>
        Bars drawn at 3x scale (most launches die within a day). Full study: terminal7.xyz/survival
      </Dim>
    </Card>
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
    refetchInterval: (d) => (d.state.data?.status === 'done' ? false : 2500),
  })
  const d = q.data,
    S = d?.sum
  return (
    <Card>
      <H>Swap X-Ray</H>
      <Dim>
        What a wallet’s swaps really cost: each one priced against the market the minute before it, with price impact,
        fees, tips and the coin’s own transfer tax.
      </Dim>
      <TextInput
        value={w}
        onChangeText={setW}
        placeholder="Wallet address"
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
        style={{
          color: C.ink,
          backgroundColor: C.bg,
          borderColor: C.line,
          borderWidth: 1,
          borderRadius: 10,
          paddingHorizontal: 10,
          paddingVertical: 9,
          fontSize: 15,
        }}
      />
      <Btn
        title={run && d?.status !== 'done' ? 'Reading swaps…' : 'Check its swaps'}
        busy={!!run && d?.status !== 'done' && !q.error}
        onPress={() => setRun(w.trim())}
      />
      <Err e={q.error} />
      {run && d && d.status !== 'done' && (
        <Dim>
          {d.step ? 'Step: ' + d.step : 'Working…'} · {(d.swaps || []).length} swaps so far
        </Dim>
      )}
      {S && (
        <View style={{ gap: 6 }}>
          <Text style={{ color: C.ink, fontSize: 18, fontWeight: '800' }}>
            {S.n} swaps cost {usd(S.cost)} beyond the market: {pct(S.pct, 2).replace('+', '')} of {usd(S.traded)} traded
          </Text>
          {[
            ['Price impact + slippage', S.impact],
            ['Transfer tax', S.tax],
            ['App fees + tips', S.extra],
            ['Network fees', S.fees],
          ].map(([k, v]: any) => (
            <View key={k} style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={{ color: C.dim }}>{k}</Text>
              <Text style={{ color: C.ink }}>{usd(v)}</Text>
            </View>
          ))}
          {S.worst && (
            <Dim>
              Worst swap: {usd(S.worst.cost)} ({pct(S.worst.pct, 1).replace('+', '')}) on {usd(S.worst.vin)}
            </Dim>
          )}
          {(S.byApp || []).slice(0, 5).map((x: any) => (
            <View key={x.k} style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={{ color: C.ink }}>
                {x.k} <Text style={{ color: C.dim }}>{x.n} swaps</Text>
              </Text>
              <Text style={{ color: x.pct > 1 ? C.amber : C.green }}>{pct(x.pct, 2).replace('+', '')}</Text>
            </View>
          ))}
          <Pressable onPress={() => Linking.openURL('https://terminal7.xyz/execution/#w=' + run)}>
            <Text style={{ color: C.blue2 }}>Every swap, one by one: terminal7.xyz/execution</Text>
          </Pressable>
        </View>
      )}
    </Card>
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
    <View style={{ gap: 10 }}>
      <Card>
        <H>Will it survive?</H>
        <Dim>Pick a coin: out of the launches that started like it, how many were still alive days later.</Dim>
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
          style={{
            color: C.ink,
            backgroundColor: C.bg,
            borderColor: C.line,
            borderWidth: 1,
            borderRadius: 10,
            paddingHorizontal: 10,
            paddingVertical: 9,
            fontSize: 16,
          }}
        />
        {!m &&
          (r.data || []).slice(0, 6).map((a) => (
            <Pressable key={a.id} onPress={() => setM(a.id)} style={[s.row, { paddingVertical: 4 }]}>
              <Logo uri={a.icon} size={26} />
              <Text style={{ color: C.ink, flex: 1 }}>
                ${a.symbol} <Text style={{ color: C.dim }}>{a.name}</Text>
              </Text>
              <Dim>MC {usd(a.mcap)}</Dim>
            </Pressable>
          ))}
      </Card>
      {m && <Odds m={m} />}
    </View>
  )
}

function Scout() {
  return (
    <View style={{ gap: 10 }}>
      <Card>
        <H>Launch Scout</H>
        <Dim>
          Every new launch on Solana as it happens, from CoinGecko’s on-chain data, each with its survival odds. It’s
          the New launches list in Markets, and an MCP server any AI agent can use:
        </Dim>
        <Text selectable style={{ color: C.blue2, fontSize: 13 }}>
          https://api.terminal7.xyz/scout/mcp
        </Text>
        <Btn title="Open New launches" kind="sec" onPress={() => router.push('/')} />
      </Card>
      <Card>
        <H>The Long Tail Bot</H>
        <Dim>
          Buys only the launches the odds favour, beside a twin that buys at random, every fill graded against
          CoinGecko. Run it on your paper wallet.
        </Dim>
        <Btn title="Open Bots" kind="sec" onPress={() => router.push('/bots')} />
      </Card>
    </View>
  )
}
