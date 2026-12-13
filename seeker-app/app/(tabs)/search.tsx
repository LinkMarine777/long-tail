import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { C } from '@/constants/theme'
import { CgCredit, Dim, Err, Logo, s } from '@/components/ui'
import { search } from '@/utils/api'
import { usd } from '@/utils/fmt'

export default function Search() {
  const [t, setT] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const h = setTimeout(() => setQ(t.trim()), 350)
    return () => clearTimeout(h)
  }, [t])
  const r = useQuery({ queryKey: ['search', q], queryFn: () => search(q), enabled: q.length >= 2 })
  return (
    <View style={s.screen}>
      <TextInput
        value={t}
        onChangeText={setT}
        placeholder="Coin name, $TICKER or address"
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
        style={{
          margin: 12,
          color: C.ink,
          backgroundColor: C.panel,
          borderColor: C.line,
          borderWidth: 1,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 12,
          fontSize: 16,
        }}
      />
      <Err e={r.error} />
      <FlatList
        data={q.length >= 2 ? r.data || [] : []}
        keyExtractor={(x) => x.m}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Dim style={{ padding: 14 }}>
            {q.length < 2 ? 'Search any coin on Solana.' : r.isLoading ? 'Searching…' : 'Nothing found.'}
          </Dim>
        }
        ListFooterComponent={q.length >= 2 ? <CgCredit /> : undefined}
        renderItem={({ item: x }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/coin/[m]', params: { m: x.m } })}
            style={[
              s.row,
              { paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: C.line },
            ]}
          >
            <Logo uri={x.i} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: '700' }} numberOfLines={1}>
                ${x.s}
              </Text>
              <Dim numberOfLines={1}>{x.n}</Dim>
            </View>
            <Dim>pool {usd(x.liq)}</Dim>
          </Pressable>
        )}
      />
    </View>
  )
}
