// ASK THE BRAIN: the same read as terminal7.xyz/brain (volume real or not, holders and who they are, the launch, the chart's shape, leverage,
// revenue...), drawn as a verdict, the brain's words and each finding marked red flag / careful / good / note.
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Text, TextInput, View } from 'react-native'
import { C } from '@/constants/theme'
import { Btn, Card, Dim, Err, H, Logo, s } from '@/components/ui'
import { useSession } from '@/features/session'
import { Answer, ask } from '@/utils/api'
import { usd } from '@/utils/fmt'

const MK: Record<string, [string, string]> = {
  bad: ['Red flag', C.red],
  warn: ['Careful', C.amber],
  ok: ['Good', C.green],
  info: ['Note', C.blue2],
}
const VC = (v?: string) =>
  !v
    ? C.ink
    : /PUMP|FAKE|FLAG|RISK|DEPEG|DUMP/.test(v)
      ? C.red
      : /CAREFUL|THIN|TOO SMALL|MOVING|NO POOL|SELLERS/.test(v)
        ? C.amber
        : C.green

export function BrainAnswer({ a }: { a: Answer }) {
  if (a.error) return <Text style={{ color: C.amber }}>{a.error}</Text>
  const order = { bad: 0, warn: 1, ok: 2, info: 3 } as const
  const F = [...(a.findings || [])].sort((x, y) => order[x.k] - order[y.k])
  return (
    <View style={{ gap: 8 }}>
      <View style={s.row}>
        <Logo uri={a.i} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontWeight: '800' }}>
            ${a.s}{' '}
            <Text style={{ color: C.dim, fontWeight: '400' }}>
              {a.n}
              {a.mc ? ' · MC ' + usd(a.mc) : ''}
            </Text>
          </Text>
          <Text style={{ color: VC(a.verdict), fontWeight: '900', fontSize: 16 }}>{a.verdict}</Text>
        </View>
      </View>
      {!!a.say && <Text style={{ color: C.ink, fontSize: 15, lineHeight: 21 }}>{a.say}</Text>}
      {F.map((f, i) => (
        <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: MK[f.k]?.[1] || C.dim, paddingLeft: 8 }}>
          <Text style={{ color: MK[f.k]?.[1] || C.dim, fontSize: 11, fontWeight: '800' }}>
            {(MK[f.k]?.[0] || f.k).toUpperCase()} · {f.w.toUpperCase()}
          </Text>
          <Text style={{ color: C.ink, fontSize: 14 }}>{f.t}</Text>
        </View>
      ))}
      {a.asks && <Dim style={{ fontSize: 11 }}>{a.asks.max - a.asks.used} asks left today</Dim>}
    </View>
  )
}

export function AskBrain({ q0, auto }: { q0?: string; auto?: boolean }) {
  const { session, signIn } = useSession()
  const [q, setQ] = useState(q0 || '')
  const go = useMutation({
    mutationFn: async (x: string) => {
      if (!session) await signIn()
      return ask(x)
    },
  })
  useEffect(() => {
    if (auto && q0 && session) go.mutate(q0)
  }, [auto, q0, session]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card>
      <H>Ask the brain</H>
      {!q0 && (
        <View style={[s.row, { gap: 8 }]}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="$TICKER, name or address"
            placeholderTextColor={C.dim}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={() => q.trim() && go.mutate(q.trim())}
            style={{
              flex: 1,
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
        </View>
      )}
      <Btn
        title={
          !session ? 'Connect wallet to ask' : go.isPending ? 'Reading the coin…' : q0 ? 'Ask about this coin' : 'Ask'
        }
        busy={go.isPending}
        onPress={() => (q0 || q).trim() && go.mutate((q0 || q).trim())}
      />
      <Err e={go.error} />
      {go.data && <BrainAnswer a={go.data} />}
      <Dim style={{ fontSize: 11 }}>
        It reads the coin’s trades, holders, launch, chart and more, and tells you what it sees. Not advice.
      </Dim>
    </Card>
  )
}
