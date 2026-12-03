// node test/unit.mjs : the pure parts, on fixed inputs
import { mergeTrades, fromTx, summarize, pickPool } from '../src/execq.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SOL = 'So11111111111111111111111111111111111111112', A = 'TokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', B = 'TokenBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';
// a route through two pools (SOL -> A -> B) is one swap SOL -> B
const m = mergeTrades([
  { attributes: { tx_hash: 'x1', block_timestamp: '2026-12-01T10:00:30Z', from_token_address: SOL, to_token_address: A, from_token_amount: '1', to_token_amount: '500' } },
  { attributes: { tx_hash: 'x1', block_timestamp: '2026-12-01T10:00:30Z', from_token_address: A, to_token_address: B, from_token_amount: '500', to_token_amount: '42' } }]);
ok(m.length === 1 && m[0].in.m === SOL && m[0].in.a === 1 && m[0].out.m === B && m[0].out.a === 42, 'multi-hop route merged into one swap');
// cost: 1 SOL at $100 in, 42 B at $2.30 out = $3.40 lost, 3.4% + a 0.00001 SOL fee
const R = { swaps: [{ sig: 'x1', t: 1796200000, in: { m: SOL, a: 1 }, out: { m: B, a: 42 }, pin: 100, pout: 2.3, fee: 0.00001, app: 'Jupiter' }], tok: { [SOL]: { s: 'SOL', liq: 5e7 }, [B]: { s: 'B', liq: 50000 } } };
summarize(R);
const s = R.swaps[0];
ok(Math.abs(s.vin - 100) < 1e-9 && Math.abs(s.vout - 96.6) < 1e-9, 'market values in / out');
ok(Math.abs(s.cost - (3.4 + 0.001)) < 1e-9 && Math.abs(s.pct - 3.401) < 1e-6, 'hidden cost = impact + fee, as % of value in');
ok(R.sum.byLiq.find(x => x.k === '$10K - $100K').n === 1, 'liquidity bucket = the shallower token\'s pool');
// a transaction read from the chain: the wallet spent 1.00203928 SOL incl. a new token account's rent and got 10 A
const w = 'WalletWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW';
const tx = { blockTime: 1796200000, transaction: { signatures: ['sig'], message: { accountKeys: [{ pubkey: w }, { pubkey: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4' }] } },
  meta: { err: null, fee: 10000, preBalances: [5e9, 0], postBalances: [5e9 - 1e9 - 2039280 - 10000, 0], preTokenBalances: [], postTokenBalances: [{ accountIndex: 2, mint: A, owner: w, uiTokenAmount: { uiAmountString: '10' } }] } };
const f = fromTx(tx, w);
ok(f.app === 'Jupiter' && Math.abs(f.fee - 0.00001) < 1e-12, 'fee and app from the transaction');
ok(f.swap && f.swap.in.m === SOL && Math.abs(f.swap.in.a - 1) < 1e-9 && f.swap.out.a === 10, 'swap from balance changes (rent and fee taken out)');
// gasless (Jupiter pays the fee): the wallet signs but isn't the fee payer -> its fee is 0, the swap still counts
const J = 'JUPgaslessPayerPPPPPPPPPPPPPPPPPPPPPPPPPPPP';
const gtx = { blockTime: 1796200000, transaction: { signatures: ['g'], message: { accountKeys: [{ pubkey: J, signer: true }, { pubkey: w, signer: true }, { pubkey: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4', signer: false }] } },
  meta: { err: null, fee: 10000, preBalances: [1e9, 5e9, 0], postBalances: [1e9 - 10000, 5e9 + 2e8, 0], preTokenBalances: [{ accountIndex: 3, mint: A, owner: w, uiTokenAmount: { uiAmountString: '10' } }], postTokenBalances: [{ accountIndex: 3, mint: A, owner: w, uiTokenAmount: { uiAmountString: '0' } }] } };
const g = fromTx(gtx, w);
ok(g.signer && g.gasless === 1 && g.fee === 0 && g.swap && g.swap.in.m === A && Math.abs(g.swap.out.a - 0.2) < 1e-9, 'gasless swap kept, no fee charged to the wallet');
// a trading bot's 1% fee: the pool took 1 SOL for 42 B, the wallet paid 1.01 SOL -> $1 extra, apart from the impact
const R2 = { swaps: [{ sig: 'x2', t: 1796200000, in: { m: SOL, a: 1.01 }, out: { m: B, a: 42 }, cg: { in: 1, out: 42 }, pin: 100, pout: 2.3, fee: 0.00001, chain: 1 }], tok: R.tok };
summarize(R2);
ok(Math.abs(R2.swaps[0].extra - 1) < 1e-9 && Math.abs(R2.swaps[0].impact - 3.4) < 1e-9 && Math.abs(R2.sum.cost - 4.401) < 1e-9, 'bot / app fees and tips counted apart from the impact');
// a mispriced busiest pool is passed over for the busiest one that agrees with the others (SanDisk's SNDK, 12-02)
const pp = (a, v, px) => ({ attributes: { address: a, volume_usd: { h24: String(v) }, reserve_in_usd: '50000', base_token_price_usd: String(px) }, relationships: { base_token: { data: { id: 'solana_' + A } } } });
ok(pickPool([pp('bad', 198000, 91.3), pp('good', 195000, 733.8), pp('g2', 98000, 733.8), pp('g3', 16000, 734)], A).a === 'good', 'busiest pool that agrees with the others');
// transfer tax: a 3% token sold (the pool pays for the 97 it received: 0.485 SOL) through a pool: 100 left the wallet, 97 reached the pool -> 3 tokens of tax
const ttx = { blockTime: 1796200000, transaction: { signatures: ['t'], message: { accountKeys: [{ pubkey: w, signer: true }, { pubkey: 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C', signer: false }] } },
  meta: { err: null, fee: 5000, preBalances: [1e9, 0], postBalances: [1e9 - 5000 + 5e8, 0],
    preTokenBalances: [{ accountIndex: 2, mint: A, owner: w, uiTokenAmount: { uiAmountString: '100' } }, { accountIndex: 3, mint: A, owner: 'pool', uiTokenAmount: { uiAmountString: '1000' } }],
    postTokenBalances: [{ accountIndex: 2, mint: A, owner: w, uiTokenAmount: { uiAmountString: '0' } }, { accountIndex: 3, mint: A, owner: 'pool', uiTokenAmount: { uiAmountString: '1097' } }] } };
const tf = fromTx(ttx, w);
ok(tf.swap && Math.abs(tf.swap.tax.in - 3) < 1e-9 && tf.swap.tax.out === 0, 'transfer tax read from the balances every account shows');
const R3 = { swaps: [{ sig: 't', t: 1796200000, in: { m: A, a: 100 }, out: { m: SOL, a: 0.485 }, tax: tf.swap.tax, pin: 1, pout: 200, fee: 0.000005 }], tok: { [A]: { s: 'A', liq: 50000 }, [SOL]: { s: 'SOL', liq: 5e7 } } };
summarize(R3);
ok(Math.abs(R3.swaps[0].tax - 3) < 1e-9 && Math.abs(R3.swaps[0].impact - 0) < 1e-9 && Math.abs(R3.sum.tax - 3) < 1e-9, 'tax counted apart from the price impact');
// the Long Tail Bot's gate: launches that started like this one must have lived past day 1 more often than their launchpad's average
{ const { gateOf } = await import('../src/ltbot.js'); const S = [];
  for (let i = 0; i < 40; i++) S.push({ lp: 'x', src: 'past', sig: { big: 0, dump: 0 }, o: { 1: i < 6 ? 1 : 0 } });
  for (let i = 0; i < 60; i++) S.push({ lp: 'x', src: 'past', sig: { big: 1, dump: 0 }, o: { 1: i < 2 ? 1 : 0 } });
  const a = gateOf(S, { lp: 'x', sig: { big: 0, dump: 0 } }), b = gateOf(S, { lp: 'x', sig: { big: 1, dump: 0 } }), c = gateOf(S, { lp: 'y', sig: { big: 0, dump: 0 } });
  ok(a.pass === 1 && a.own === 15 && a.base === 8 && b.pass === 0 && c.pass === 0, 'bot: buys only what beats its launchpad, never on too little history'); }
console.log(fails ? fails + ' failed' : 'all good'); process.exit(fails ? 1 : 0);
