import React, { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { getSession, paperMe, Session } from "../api";
import { signIn, signOut } from "../wallet";
import { C, short } from "../ui";

export function WalletScreen() {
  const [sess, setSess] = useState<Session | null>(null);
  const [me, setMe] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const s = await getSession();
    setSess(s);
    if (!s) return;
    setBusy(true);
    try { setMe(await paperMe()); setErr(""); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const doSignIn = async () => {
    setErr("");
    setBusy(true);
    try { await signIn(); await load(); } catch (e: any) { setErr(e.message || "Sign-in failed"); }
    setBusy(false);
  };

  if (!sess)
    return (
      <View style={[s.wrap, s.center]}>
        <Text style={s.h1}>Your paper wallet</Text>
        <Text style={s.p}>Sign in with your wallet to get 100 SOL of paper money. It only proves you own the wallet: nothing is sent and it costs nothing.</Text>
        <Pressable style={s.btn} onPress={doSignIn} disabled={busy}>
          <Text style={s.btnT}>{busy ? "Waiting for your wallet…" : "Sign in with wallet"}</Text>
        </Pressable>
        {err ? <Text style={s.err}>{err}</Text> : null}
      </View>
    );

  const up = (me?.pnl ?? 0) >= 0;
  return (
    <ScrollView style={s.wrap} contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={C.blue} />}>
      <Text style={s.dim}>{short(sess.w)} · paper money</Text>
      <Text style={s.big}>{me ? me.eq.toFixed(3) : "…"} SOL</Text>
      {me ? <Text style={[s.pnl, { color: up ? C.green : C.red }]}>{(up ? "+" : "") + me.pnl.toFixed(3)} SOL ({me.pct}%) since you started</Text> : null}
      <View style={s.card}>
        <Text style={s.cardH}>Open positions</Text>
        {me?.pos?.length ? me.pos.map((p: any) => (
          <View key={p.id} style={s.posRow}>
            <Text style={s.posT}>{p.s ? "$" + p.s : p.name || p.k}</Text>
            <Text style={s.dim}>{p.k} · {p.sol.toFixed(3)} SOL in</Text>
            <Text style={{ color: (p.pnl ?? 0) >= 0 ? C.green : C.red }}>{p.pnl == null ? "—" : (p.pnl >= 0 ? "+" : "") + p.pnl.toFixed(3)}</Text>
          </View>
        )) : <Text style={s.dim}>None yet. Pick a coin on the Coins tab.</Text>}
      </View>
      {err ? <Text style={s.err}>{err}</Text> : null}
      <Pressable onPress={async () => { await signOut(); setSess(null); setMe(null); }}>
        <Text style={[s.dim, { marginTop: 24, textAlign: "center" }]}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  h1: { color: C.text, fontSize: 22, fontWeight: "700", marginBottom: 10 },
  p: { color: C.dim, textAlign: "center", marginBottom: 20, lineHeight: 20 },
  btn: { backgroundColor: C.blue, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 12 },
  btnT: { color: "#fff", fontWeight: "700", fontSize: 15 },
  err: { color: C.red, marginTop: 14, textAlign: "center" },
  dim: { color: C.dim, fontSize: 13 },
  big: { color: C.text, fontSize: 34, fontWeight: "700", marginTop: 6 },
  pnl: { fontSize: 14, fontWeight: "600", marginTop: 4 },
  card: { backgroundColor: C.panel, borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 14, marginTop: 20 },
  cardH: { color: C.text, fontWeight: "700", marginBottom: 10 },
  posRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8, gap: 8 },
  posT: { color: C.text, fontWeight: "700", width: 90 },
});
