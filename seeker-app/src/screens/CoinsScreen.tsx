import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Coin, coins } from "../api";
import { C, pct, px, usd } from "../ui";

const TABS: { k: "stonkfun" | "all"; label: string }[] = [
  { k: "stonkfun", label: "StonkFun" },
  { k: "all", label: "All Solana" },
];

export function CoinsScreen({ onPick }: { onPick?: (c: Coin) => void }) {
  const [lp, setLp] = useState<"stonkfun" | "all">("stonkfun");
  const [list, setList] = useState<Coin[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    setErr("");
    try { setList(await coins(lp)); } catch (e: any) { setErr(e.message || "Couldn't load coins"); }
    setBusy(false);
  }, [lp]);
  useEffect(() => { load(); }, [load]);

  return (
    <View style={s.wrap}>
      <View style={s.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.k} onPress={() => setLp(t.k)} style={[s.tab, lp === t.k && s.tabOn]}>
            <Text style={[s.tabT, lp === t.k && s.tabTOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {err ? <Text style={s.err}>{err}</Text> : null}
      <FlatList
        data={list}
        keyExtractor={(c) => c.id}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={C.blue} />}
        renderItem={({ item: c, index }) => {
          const ch = c.stats24h?.priceChange;
          return (
            <Pressable style={s.row} onPress={() => onPick?.(c)}>
              <Text style={s.rank}>{index + 1}</Text>
              {c.icon ? <Image source={{ uri: c.icon }} style={s.logo} /> : <View style={[s.logo, s.logoNone]} />}
              <View style={{ flex: 1 }}>
                <Text style={s.sym} numberOfLines={1}>${c.symbol}</Text>
                <Text style={s.sub} numberOfLines={1}>MC {usd(c.mcap)} · {c.holderCount?.toLocaleString("en-US") ?? "—"} holders</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={s.px}>{px(c.usdPrice)}</Text>
                <Text style={[s.ch, { color: ch == null ? C.dim : ch >= 0 ? C.green : C.red }]}>{pct(ch)}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg },
  tabs: { flexDirection: "row", gap: 8, padding: 12 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: C.line },
  tabOn: { backgroundColor: C.blue, borderColor: C.blue },
  tabT: { color: C.dim, fontWeight: "600" },
  tabTOn: { color: "#fff" },
  err: { color: C.red, paddingHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  rank: { color: C.dim, width: 22, fontSize: 12 },
  logo: { width: 32, height: 32, borderRadius: 16 },
  logoNone: { backgroundColor: C.line },
  sym: { color: C.text, fontWeight: "700", fontSize: 15 },
  sub: { color: C.dim, fontSize: 12, marginTop: 2 },
  px: { color: C.text, fontWeight: "600" },
  ch: { fontSize: 12, marginTop: 2, fontWeight: "600" },
});
