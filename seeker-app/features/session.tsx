// Sign in with the phone's wallet through Mobile Wallet Adapter (Seeker / Saga / any Android wallet, or the Fake Wallet on an
// emulator): one approval connects and signs Terminal 7's sign-in message (Sign In With Solana). Nothing is ever sent on chain.
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { Buffer } from 'buffer'
import { finishSignIn, getSession, saveSession, Session, signInFields } from '@/utils/api'

type Ctx = { session: Session | null; ready: boolean; signIn: () => Promise<Session>; signOut: () => Promise<void> }
const SessionCtx = createContext<Ctx>({
  session: null,
  ready: false,
  signIn: async () => {
    throw new Error('no provider')
  },
  signOut: async () => {},
})

export function SessionProvider({ children }: PropsWithChildren) {
  const wallet = useMobileWallet()
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    getSession().then((s) => {
      setSession(s)
      setReady(true)
    })
  }, [])

  const signIn = useCallback(async () => {
    const { nonce, siws } = await signInFields()
    const r = await wallet.signIn(siws)
    const w = r.account.address.toBase58()
    const msg = Buffer.from(r.signedMessage).toString('utf8')
    const sig = Buffer.from(r.signature).toString('base64')
    const s = await finishSignIn(w, nonce, msg, sig)
    setSession(s)
    return s
  }, [wallet])

  const signOut = useCallback(async () => {
    await saveSession(null)
    setSession(null)
    await wallet.disconnect().catch(() => {})
  }, [wallet])

  return <SessionCtx.Provider value={{ session, ready, signIn, signOut }}>{children}</SessionCtx.Provider>
}
export const useSession = () => useContext(SessionCtx)
