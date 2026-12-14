// The wallet button's sheet: signed out, one tap connects and signs in through the phone's wallet (Mobile Wallet Adapter,
// Seeker Connect); signed in, the wallet's address, the paper wallet's worth and P&L, positions, and sign out.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { View } from 'react-native'
import { C } from '@/constants/theme'
import { Btn, Dim, Err, Row, Sheet, T, upDn } from '@/components/ui'
import { useSession } from '@/features/session'
import { paperMe, seekerMe } from '@/utils/api'
import { pct } from '@/utils/fmt'

export function WalletSheet({ open, close, onPositions }: { open: boolean; close: () => void; onPositions: () => void }) {
  const { session, signIn, signOut } = useSession()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['paper'], queryFn: paperMe, enabled: !!session && open, refetchInterval: 15000 })
  const sk = useQuery({ queryKey: ['seeker', session?.w], queryFn: seekerMe, enabled: !!session && open, staleTime: 3600000 })
  const conn = useMutation({ mutationFn: signIn, onSuccess: () => qc.invalidateQueries() })
  const d = q.data
  const w = session?.w || ''
  return (
    <Sheet open={open} close={close} title="Wallet">
      <View style={{ padding: 18, gap: 14 }}>
        {!session ? (
          <>
            <T w="b" size={17}>
              Connect your wallet
            </T>
            <Dim size={14} style={{ lineHeight: 20 }}>
              Your phone’s wallet signs one message to prove it’s yours. Nothing is sent and no funds move. You get a paper
              wallet with 100 SOL to trade any coin.
            </Dim>
            <Btn title="Connect wallet" busy={conn.isPending} onPress={() => conn.mutate()} />
            <Err e={conn.error} />
          </>
        ) : (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Row gap={8}>
                  <Dim size={12}>CONNECTED</Dim>
                  {sk.data?.sgt && (
                    <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: C.ac }}>
                      <T w="b" size={10.5} c={C.onAc} style={{ letterSpacing: 0.6 }}>
                        SEEKER
                      </T>
                    </View>
                  )}
                </Row>
                {sk.data?.skr ? (
                  <T w="b" size={17} numberOfLines={1}>
                    {sk.data.skr}
                  </T>
                ) : null}
                <T w={sk.data?.skr ? 'm' : 'b'} size={sk.data?.skr ? 13 : 16} c={sk.data?.skr ? C.txt2 : undefined} mono>
                  {w.slice(0, 6)}…{w.slice(-6)}
                </T>
              </View>
              <Btn title="Copy" kind="sec" size="s" onPress={() => void Clipboard.setStringAsync(w)} />
            </Row>
            <View style={{ padding: 14, borderRadius: 16, backgroundColor: C.pn2, gap: 4 }}>
              <Dim size={12}>PAPER WALLET</Dim>
              <T w="b" size={26}>
                {d ? d.eq.toFixed(2) + ' SOL' : '…'}
              </T>
              {d && (
                <T w="s" size={14} c={upDn(d.pnl)}>
                  {(d.pnl >= 0 ? '+' : '') + d.pnl.toFixed(2)} SOL ({pct(d.pct)}) · {d.pos.length} open
                </T>
              )}
            </View>
            <Btn
              title="Open positions"
              onPress={() => {
                close()
                onPositions()
              }}
            />
            <Btn
              title="Sign out"
              kind="ghost"
              onPress={() => {
                void signOut()
                close()
              }}
            />
          </>
        )}
      </View>
    </Sheet>
  )
}
