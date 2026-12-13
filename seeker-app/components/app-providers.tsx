import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PropsWithChildren } from 'react'
import { MobileWalletProvider } from '@wallet-ui/react-native-web3js'
import { AppConfig } from '@/constants/app-config'
import { SessionProvider } from '@/features/session'

const identity = { name: AppConfig.name, uri: AppConfig.uri, icon: 'favicon.ico' }
const queryClient = new QueryClient()

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <MobileWalletProvider chain="solana:mainnet" endpoint={AppConfig.rpc} identity={identity}>
        <SessionProvider>{children}</SessionProvider>
      </MobileWalletProvider>
    </QueryClientProvider>
  )
}
