// Sign in with the phone's wallet through Mobile Wallet Adapter (Seeker / Saga / any Android wallet, or the Fake Wallet on an
// emulator): one approval connects and signs Terminal 7's sign-in message (Sign In With Solana). Nothing is ever sent on chain.
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { Buffer } from 'buffer'
import { PublicKey } from '@solana/web3.js'
import { AppConfig } from '@/constants/app-config'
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

  // One approval (Sign In With Solana) where the wallet supports it; wallets that don't (older Saga wallets, some Seed Vault
  // builds: "Sign in result not retrieved", or a refused sign_in_payload) get the same message in two steps: connect, then sign.
  const signIn = useCallback(async () => {
    try {
      const { nonce, siws } = await signInFields()
      const r = await wallet.signIn(siws)
      const w = r.account.address.toBase58()
      const msg = Buffer.from(r.signedMessage).toString('utf8')
      const sig = Buffer.from(r.signature).toString('base64')
      const s = await finishSignIn(w, nonce, msg, sig)
      setSession(s)
      return s
    } catch (e: any) {
      if (/cancel|declin|reject|not installed|no wallet|ERROR_WALLET_NOT_FOUND/i.test(String(e?.message || e))) throw e
      const { nonce, siws } = await signInFields()
      let out = { w: '', msg: '', sig: new Uint8Array() }
      await wallet.connectAnd(async (mw: any) => {
        const a = await mw.authorize({ chain: 'solana:mainnet', identity: { name: AppConfig.name, uri: AppConfig.uri, icon: 'favicon.ico' } })
        const acct = a.accounts[0]
        const w = new PublicKey(Buffer.from(acct.address, 'base64')).toBase58()
        const msg = `${siws.domain} wants you to sign in with your Solana account:\n${w}\n\n${siws.statement}\n\nURI: ${siws.uri}\nNonce: ${siws.nonce}\nIssued At: ${siws.issuedAt}`
        const [signed] = await mw.signMessages({ addresses: [acct.address], payloads: [new Uint8Array(Buffer.from(msg, 'utf8'))] })
        out = { w, msg, sig: new Uint8Array(Buffer.from(signed).subarray(-64)) }
      })
      const s = await finishSignIn(out.w, nonce, out.msg, Buffer.from(out.sig).toString('base64'))
      setSession(s)
      return s
    }
  }, [wallet])

  const signOut = useCallback(async () => {
    await saveSession(null)
    setSession(null)
    await wallet.disconnect().catch(() => {})
  }, [wallet])

  return <SessionCtx.Provider value={{ session, ready, signIn, signOut }}>{children}</SessionCtx.Provider>
}
export const useSession = () => useContext(SessionCtx)
