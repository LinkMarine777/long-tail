// ASK THE BRAIN: the same read as terminal7.xyz/brain (is the volume real, the holders and who they are, the launch, the chart's
// shape, leverage, revenue...), drawn as a verdict, the brain's words and each finding marked red flag / careful / good / note.
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { Halo, Rise } from '@/components/motion'
import { BrainMark } from '@/components/icons'
import { Btn, Dim, Err, Panel, Row, T } from '@/components/ui'
import { BrainAnswer } from '@/components/brainviz'
import { useSession } from '@/features/session'
import { ask } from '@/utils/api'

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
              backgroundColor: C.pn3,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BrainMark size={22} />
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
