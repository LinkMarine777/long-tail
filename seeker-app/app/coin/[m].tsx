// One coin: price and market cap from CoinGecko, how launches like it lasted (the Launch Survival study), and a paper buy
// from the 100 SOL account. The buy fills at a real Jupiter quote (nothing is sent) and is graded against CoinGecko's price.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Linking, ScrollView, Text, View } from 'react-native'
import { C } from '@/constants/theme'
import { Btn, Card, CgCredit, Dim, Err, H, Logo, s } from '@/components/ui'
import { useSession } from '@/features/session'
import { coin, paperBuy } from '@/utils/api'
import { ago, px, short, usd } from '@/utils/fmt'

const dLabel = (d: number) => (d < 1 ? Math.round(d * 24) + 'h' : d + 'd')

export default function CoinScreen() {
  const { m } = useLocalSearchParams<{ m: string }>()
  const { session, signIn } = useSession()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['coin', m], queryFn: () => coin(m!), enabled: !!m, refetchInterval: 30000 })
  const [amt, setAmt] = useState(0.5)
  const buy = useMutation({
    mutationFn: async () => {
      if (!session) await signIn()
      return paperBuy(m!, amt)
    },
    onSuccess: (r) => {
      qc.setQueryData(['paper'], r.me)
      router.push('/wallet')
    },
  })
  const c = q.data
  const show = (c?.odds || []).filter((o) => [1, 3, 7, 14, 30].includes(o.d))
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Stack.Screen options={{ title: c ? '$' + c.s : '' }} />
      <Err e={q.error} />
      {!c ? (
        <Dim>{q.isLoading ? 'Loading…' : ''}</Dim>
      ) : (
        <>
          <View style={s.row}>
            <Logo uri={c.i} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontSize: 22, fontWeight: '800' }}>${c.s}</Text>
              <Dim numberOfLines={1}>
                {c.n}
                {c.lpName ? ' · ' + c.lpName : ''}
                {c.at ? ' · ' + ago(c.at) + ' old' : ''}
              </Dim>
            </View>
          </View>
          <Card>
            <Text style={{ color: C.ink, fontSize: 28, fontWeight: '800' }}>{px(c.px)}</Text>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Stat k="Market cap" v={usd(c.mc)} />
              <Stat k="Pool" v={usd(c.now?.liq)} />
              <Stat k="Volume 24h" v={usd(c.now?.vol)} />
            </View>
            <Dim>
              {c.now
                ? (c.now.alive ? 'Alive now: ' : 'Not alive now: ') +
                  'the study counts a coin alive with ' +
                  usd(c.rule?.liq) +
                  '+ in its pools and ' +
                  usd(c.rule?.vol) +
                  '+ traded in a day.'
                : ''}
            </Dim>
            <Dim style={{ fontSize: 11 }}>{short(c.m)}</Dim>
          </Card>

          {show.length > 0 && (
            <Card>
              <H>Will it survive?</H>
              <Dim>Of launches like this one, how many were still alive after:</Dim>
              {show.map((o) => (
                <View key={o.k} style={[s.row, { gap: 8 }]}>
                  <Text style={{ color: C.dim, width: 36 }}>{dLabel(o.d)}</Text>
                  <View style={{ flex: 1, height: 10, backgroundColor: C.line, borderRadius: 5, overflow: 'hidden' }}>
                    <View
                      style={{
                        width: Math.max(1, Math.min(100, o.p)) + '%',
                        height: 10,
                        backgroundColor: o.p >= 10 ? C.green : o.p >= 3 ? C.amber : C.red,
                      }}
                    />
                  </View>
                  <Text style={{ color: C.ink, width: 52, textAlign: 'right', fontWeight: '700' }}>
                    {o.p.toFixed(1)}%
                  </Text>
                </View>
              ))}
              <Dim style={{ fontSize: 11 }}>
                {show[0].own ? 'Matched on how it launched' : 'Average for its launchpad'} ·{' '}
                {show[0].n.toLocaleString()} launches · not advice
              </Dim>
            </Card>
          )}

          <Card>
            <H>Paper buy</H>
            <Dim>From your 100 SOL practice wallet. Filled at a real Jupiter quote, nothing is sent on chain.</Dim>
            <View style={[s.row, { flexWrap: 'wrap' }]}>
              {[0.1, 0.5, 1, 5].map((a) => (
                <Btn
                  key={a}
                  title={a + ' SOL'}
                  kind={amt === a ? 'pri' : 'sec'}
                  onPress={() => setAmt(a)}
                  style={{ paddingVertical: 8, minHeight: 38 }}
                />
              ))}
            </View>
            <Btn
              title={session ? 'Paper buy ' + amt + ' SOL of $' + c.s : 'Connect wallet to paper trade'}
              busy={buy.isPending}
              onPress={() => buy.mutate()}
            />
            <Err e={buy.error} />
          </Card>
          <Btn
            title="Open on terminal7.xyz"
            kind="sec"
            onPress={() => Linking.openURL('https://terminal7.xyz/token/' + c.m)}
          />
          <CgCredit />
        </>
      )}
    </ScrollView>
  )
}
function Stat({ k, v }: { k: string; v: string }) {
  return (
    <View>
      <Dim style={{ fontSize: 11 }}>{k}</Dim>
      <Text style={{ color: C.ink, fontWeight: '700' }}>{v}</Text>
    </View>
  )
}
