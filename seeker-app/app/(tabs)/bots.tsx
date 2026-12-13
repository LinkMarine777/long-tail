// Bots: run a paper trading bot from your 100 SOL. The Long Tail Bot (buys only launches the survival odds favour) or one of
// Terminal 7's top 25 paper strategies (named by family; the rules stay private). The same bots as terminal7.xyz/degen.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native'
import { C } from '@/constants/theme'
import { Btn, Card, CgCredit, Dim, Err, H, s } from '@/components/ui'
import { useSession } from '@/features/session'
import { ltBot, simBot, strats } from '@/utils/api'
import { pct, usd } from '@/utils/fmt'
import { Connect } from './portfolio'

export default function Bots() {
  const { session } = useSession()
  const qc = useQueryClient()
  const st = useQuery({ queryKey: ['strats'], queryFn: strats, refetchInterval: 300000 })
  const lt = useQuery({ queryKey: ['ltbot'], queryFn: ltBot, refetchInterval: 120000 })
  const [pick, setPick] = useState<string | null>(null)
  const [bud, setBud] = useState('10'),
    [per, setPer] = useState('1'),
    [max, setMax] = useState('5')
  const go = useMutation({
    mutationFn: () => simBot(pick!, Number(bud), Number(per), Number(max)),
    onSuccess: (r) => {
      qc.setQueryData(['paper'], r.me)
      setPick(null)
      router.push('/portfolio')
    },
  })
  const g = lt.data?.wallets?.gate,
    rd = lt.data?.wallets?.rand
  const form = (id: string) =>
    pick === id && (
      <View style={{ gap: 8 }}>
        {!session ? (
          <Connect />
        ) : (
          <>
            <View style={[s.row, { gap: 8 }]}>
              {[
                ['Budget SOL', bud, setBud],
                ['SOL a trade', per, setPer],
                ['Open at once', max, setMax],
              ].map(([l, v, f]: any) => (
                <View key={l} style={{ flex: 1 }}>
                  <Dim style={{ fontSize: 11 }}>{l}</Dim>
                  <TextInput
                    value={v}
                    onChangeText={f}
                    keyboardType="decimal-pad"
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
              ))}
            </View>
            <Btn title="Start this bot" busy={go.isPending} onPress={() => go.mutate()} />
            <Err e={go.error} />
          </>
        )}
      </View>
    )
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.pad}
      refreshControl={
        <RefreshControl
          refreshing={st.isFetching}
          onRefresh={() => {
            void st.refetch()
            void lt.refetch()
          }}
          tintColor={C.dim}
        />
      }
    >
      <Card>
        <H>Long Tail Bot</H>
        <Dim>
          Buys only new launches whose survival odds beat their launchpad’s (Launch Scout finds them, Will It Survive?
          scores them), sells dead ones at the study’s day-1 check. Beside it, a twin that buys at random.
        </Dim>
        {g && (
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <View>
              <Dim style={{ fontSize: 11 }}>Odds-gated</Dim>
              <Text style={{ color: g.ret >= 0 ? C.green : C.red, fontWeight: '800', fontSize: 18 }}>{pct(g.ret)}</Text>
              <Dim>
                {g.n} buys · {g.won} won
              </Dim>
            </View>
            {rd && (
              <View style={{ alignItems: 'flex-end' }}>
                <Dim style={{ fontSize: 11 }}>Random twin</Dim>
                <Text style={{ color: rd.ret >= 0 ? C.green : C.red, fontWeight: '800', fontSize: 18 }}>
                  {pct(rd.ret)}
                </Text>
                <Dim>
                  {rd.n} buys · {rd.won} won
                </Dim>
              </View>
            )}
          </View>
        )}
        {g && (
          <Dim style={{ fontSize: 11 }}>
            Fills graded against CoinGecko: buys {pct(g.cb)} , sells {pct(g.cs)} on average. Early days: it needs 30+
            closed trades each before the gate can be judged.
          </Dim>
        )}
        <Btn
          title={pick === 'lt' ? 'Close' : 'Run it on my paper wallet'}
          kind={pick === 'lt' ? 'sec' : 'pri'}
          onPress={() => setPick(pick === 'lt' ? null : 'lt')}
        />
        {form('lt')}
        <CgCredit what="Launch data and fill grades: data provided by" />
      </Card>

      <H>Terminal 7’s top paper strategies</H>
      <Dim>Ranked by return on Terminal 7’s paper trader (closed + open). Copy one onto your paper wallet.</Dim>
      <Err e={st.error} />
      {(st.data?.list || []).map((x) => (
        <Card key={x.id}>
          <Pressable onPress={() => setPick(pick === x.id ? null : x.id)} style={s.row}>
            <Text style={{ color: C.dim, width: 26, fontWeight: '800' }}>{x.rank}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: '700' }}>{x.name}</Text>
              <Dim>
                {x.n} trades · {x.open} open now
              </Dim>
            </View>
            <Text style={{ color: x.pp >= 0 ? C.green : C.red, fontWeight: '800' }}>{pct(x.pp)}</Text>
          </Pressable>
          {form(x.id)}
        </Card>
      ))}
      {st.data?.lt && (
        <Dim style={{ fontSize: 11 }}>
          Everyone’s Long Tail bots: {st.data.lt.n} buys, {usd(st.data.lt.put)} in, {usd(st.data.lt.got)} back so far.
        </Dim>
      )}
      <Dim style={{ textAlign: 'center' }}>Paper money only. Not advice.</Dim>
    </ScrollView>
  )
}
