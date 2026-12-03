// node test/unit.mjs : the pure parts, on fixed inputs
import { firstBlocks, alive, cohort } from '../src/survival.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SOL = 'So11111111111111111111111111111111111111112', A = 'TokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', B = 'TokenBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';
// first blocks: 3 wallets in blocks 0-5 bought $300 of the 15 min's $400; one of them sold 20 s later
const T = [[100, 0, 'a', 'buy', 100], [101, 1, 'b', 'buy', 100], [103, 2, 'c', 'buy', 100], [110, 20, 'a', 'sell', 90], [140, 300, 'd', 'buy', 100]]
  .map(([b, dt, wl, k, u]) => ({ attributes: { block_number: b, block_timestamp: new Date((1796200000 + dt) * 1000).toISOString(), tx_from_address: wl, kind: k, volume_in_usd: String(u) } }));
const fb = firstBlocks(T, 1796200000);
ok(fb.ok && fb.n === 3 && fb.sh === 75 && fb.d === 33, 'first blocks: wallets, share of buying, sold inside a minute');
ok(alive({ liq: 6000, vol: 1500 }) && !alive({ liq: 6000, vol: 500 }) && !alive({ liq: 100, vol: 9000 }) && alive({ liq: null, vol: 1200 }), 'alive rule (past cohorts: volume only)');
// each line follows the same launches: 60 followed to day 30 (5% alive), 200 younger ones only to day 2 (8%): the line is the 60 throughout
{ const A = []; for (let i = 0; i < 60; i++) { const o = {}; for (let k = 1; k < 10; k++) o[k] = i < 3 ? 1 : 0; A.push({ o }); }
  for (let i = 0; i < 200; i++) A.push({ o: { 1: i < 16 ? 1 : 0, 2: i < 16 ? 1 : 0 } });
  const c = cohort(A, 'past'); ok(c && c.K === 9 && c.n === 60 && c.k[1][1] === 3 && c.k[9][1] === 3, 'cohort: one set of launches from start to end'); }
console.log(fails ? fails + ' failed' : 'all good'); process.exit(fails ? 1 : 0);
