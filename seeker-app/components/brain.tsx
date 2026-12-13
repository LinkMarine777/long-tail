// ASK THE BRAIN: the same read as terminal7.xyz/brain (is the volume real, the holders and who they are, the launch, the chart's
// shape, leverage, revenue...), drawn as a verdict, the brain's words and each finding marked red flag / careful / good / note.
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { Halo, Rise } from '@/components/motion'
import { BrainMark } from '@/components/icons'
import { Btn, Dim, Err, Logo, Panel, Row, T } from '@/components/ui'
import { useSession } from '@/features/session'
import { Answer, ask } from '@/utils/api'
import { usd } from '@/utils/fmt'

const MK = () =>
  ({ bad: ['RED FLAG', C.rd], warn: ['CAREFUL', C.am], ok: ['GOOD', C.gn], info: ['NOTE', C.ac2] }) as Record<
    string,
    [string, string]
  >
const VC = (v?: string) =>
  !v
    ? C.ink
    : /PUMP|FAKE|FLAG|RISK|DEPEG|DUMP|MOVING/.test(v)
      ? C.rd
      : /CAREFUL|THIN|TOO SMALL|NO POOL|SELLERS|STAKED/.test(v)
        ? C.am
        : C.gn

export function BrainAnswer({ a }: { a: Answer }) {
  if (a.error) return <T c={C.am}>{a.error}</T>
  const order = { bad: 0, warn: 1, ok: 2, info: 3 } as const
  const F2 = [...(a.findings || [])].sort((x, y) => order[x.k] - order[y.k])
  const mk = MK()
  const n = (k: string) => F2.filter((f) => f.k === k).length
  return (
    <View style={{ gap: 10 }}>
      <Row>
        <Logo uri={a.i} size={38} fallback={a.s} />
        <View style={{ flex: 1 }}>
          <T w="b" size={15}>
            ${a.s}{' '}
            <T size={13} c={C.dim}>
              {a.n}
              {a.mc ? ' · MC ' + usd(a.mc) : ''}
            </T>
          </T>
          <T w="b" size={17} c={VC(a.verdict)} style={{ letterSpacing: 0.3 }}>
            {a.verdict}
          </T>
        </View>
      </Row>
      {!!a.say && (
        <T size={15} style={{ lineHeight: 22 }}>
          {a.say}
        </T>
      )}
      <Row gap={8}>
        {(['bad', 'warn', 'ok'] as const).map((k) => (
          <View
            key={k}
            style={{
              flex: 1,
              borderRadius: 10,
              backgroundColor: C.pn2,
              borderWidth: 1,
              borderColor: C.ln,
              padding: 8,
              alignItems: 'center',
            }}
          >
            <T w="b" size={18} c={mk[k][1]}>
              {n(k)}
            </T>
            <T w="s" size={10.5} c={C.dim}>
              {mk[k][0] === 'RED FLAG' ? 'RED FLAGS' : mk[k][0]}
            </T>
          </View>
        ))}
      </Row>
      {F2.map((f, i) => (
        <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: mk[f.k]?.[1] || C.dim, paddingLeft: 10, gap: 2 }}>
          <T w="b" size={10.5} c={mk[f.k]?.[1] || C.dim} style={{ letterSpacing: 0.5 }}>
            {(mk[f.k]?.[0] || f.k) + ' · ' + f.w.toUpperCase()}
          </T>
          <T size={14} style={{ lineHeight: 20 }}>
            {f.t}
          </T>
        </View>
      ))}
      {a.asks && <Dim size={11.5}>{a.asks.max - a.asks.used} asks left today</Dim>}
    </View>
  )
}

export function AskBrain({ q0 }: { q0?: string }) {
  const { session, signIn } = useSession()
  const [q, setQ] = useState('')
  const go = useMutation({
    mutationFn: async (x: string) => {
      if (!session) await signIn()
      return ask(x)
    },
  })
  const run = () => {
    const x = (q0 || q).trim()
    if (x) go.mutate(x)
  }
  return (
    <Halo on={go.isPending}>
      <Panel>
        <Row>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: C.ac,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BrainMark size={19} c={C.onAc} mono />
          </View>
          <View style={{ flex: 1 }}>
            <T w="b" size={13} style={{ letterSpacing: 0.5 }}>
              ASK THE BRAIN
            </T>
            <Dim size={12}>It reads the coin and tells you what’s going on</Dim>
          </View>
        </Row>
        {!q0 && (
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="$TICKER, name or address"
            placeholderTextColor={C.dim}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={run}
            style={{
              color: C.ink,
              fontFamily: F.r,
              fontSize: 16,
              backgroundColor: C.inp,
              borderColor: C.ln2,
              borderWidth: 1,
              borderRadius: 12,
              paddingHorizontal: 12,
              height: 46,
            }}
          />
        )}
        {!go.data && (
          <Btn
            title={
              !session ? 'Sign in free to ask' : go.isPending ? 'Reading the coin…' : q0 ? 'Ask about this coin' : 'Ask'
            }
            busy={go.isPending}
            onPress={run}
          />
        )}
        <Err e={go.error} />
        {go.data && (
          <Rise>
            <BrainAnswer a={go.data} />
          </Rise>
        )}
        {go.data && !q0 && <Btn title="Ask about another coin" kind="sec" size="s" onPress={() => go.reset()} />}
        <Dim size={11.5}>Its read is about the coin’s trades, holders, launch and chart. Not advice.</Dim>
      </Panel>
    </Halo>
  )
}
