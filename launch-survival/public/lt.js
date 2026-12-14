// Long Tail pages (built from 2026-12-01): LTSurvival(el) and LTExecution(el). The same file runs on terminal7.xyz (API on the
// Terminal 7 bot) and in the standalone repo (API on /api). Data: CoinGecko, through the server (the key never reaches the page).
(() => {
  const API = window.LT_API || '/api';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = (el, v) => getComputedStyle(el).getPropertyValue(v).trim();
  const usd = (n, d) => n == null ? '–' : (n < 0 ? '-' : '') + '$' + (Math.abs(n) >= 1e6 ? (Math.abs(n) / 1e6).toFixed(2) + 'M' : Math.abs(n) >= 1e4 ? Math.round(Math.abs(n) / 1e3) + 'K' : Math.abs(n) >= 1000 ? Math.round(Math.abs(n)).toLocaleString('en-US') : Math.abs(n).toFixed(d ?? (Math.abs(n) < 10 ? 2 : 0)));
  const pc = (a, b) => b ? Math.round(1000 * a / b) / 10 : null;
  const ago = t => { const s = Date.now() / 1000 - t; return s < 3600 ? Math.max(1, Math.round(s / 60)) + 'm' : s < 86400 ? Math.round(s / 3600) + 'h' : Math.round(s / 86400) + 'd'; };
  const tk = s => '$' + esc(String(s || '?').replace(/^\$/, '').slice(0, 14));
  const CG = '<div class="cg">Data provided by <a href="https://www.coingecko.com/?utm_source=terminal7&utm_medium=referral" target="_blank" rel="noopener">CoinGecko</a>';
  const COL = { 'pump-fun': '--pk', stonkfun: '--gn', 'letsbonk-fun': '--am', 'bags-fm': '--vi', 'raydium-launchlab': '--tl', 'boop-fun': '--rd', 'meteora-dbc': '--ink' };
  const CKL = d => d < 1 ? '1 h' : d + ' d';
  const MINN = 20;   // a share needs 20+ launches to be shown

  // ---------------- Launch Survival ----------------
  window.LTSurvival = async function (el) {
    el.classList.add('lt', 't7v');   // t7v: the site look (clean.js) leaves these pages' colours alone
    el.innerHTML = '<div class="pn msg ld">Reading the launches…</div>';
    let D, mode = 'live', bk = 7;
    try { D = await (await fetch(API + '/survival')).json(); } catch (e) { el.innerHTML = '<div class="pn msg">The survival data could not be read. Try again in a minute.</div>'; return; }
    if (D.error) { el.innerHTML = `<div class="pn msg">${esc(D.error)}</div>`; return; }
    const CK = D.ck, kOf = d => CK.findIndex(x => Math.abs(x - d) < 1e-6);
    // open on the tab that has more to show: the past launches until enough live ones are a day old
    if (D.lps.some(x => x.past.n) && !D.lps.some(x => x.live.k[1] && x.live.k[1][0] >= MINN)) mode = 'past';
    const share = (x, k) => { const v = x[mode].k[k]; return v && v[0] >= MINN ? { n: v[0], a: v[1], p: pc(v[1], v[0]) } : null; };
    // the chart: each line follows the same launches from start to end (the bot's cohort), so a line can't rise just because its later points came from other launches
    const cshare = (x, k) => { const c = x[mode].c, v = c && c.k[k]; return v ? { n: v[0], a: v[1], p: pc(v[1], v[0]) } : null; };
    const draw = () => {
      const L = D.lps.filter(x => x[mode].n).sort((a, b) => b[mode].n - a[mode].n);
      // the headline: the furthest checkpoint with enough launches on 2+ launchpads
      let hk = -1; for (let k = CK.length - 1; k >= 0 && hk < 0; k--) if (L.filter(x => share(x, k)).length >= 2) hk = k;
      let head = 'Launch Survival Study';
      if (hk >= 0) { const S = L.map(x => [x, share(x, hk)]).filter(y => y[1]).sort((a, b) => a[1].p - b[1].p), lo = S[0], hi = S[S.length - 1];
        head = `${lo[1].p}% of ${esc(lo[0].name)} launches were still alive ${CKL(CK[hk])} later. ${esc(hi[0].name)}: ${hi[1].p}%.`; }
      const tot = k => { let n = 0, a = 0; for (const x of L) { const v = x[mode].k[k]; if (v) { n += v[0]; a += v[1]; } } return n >= MINN ? pc(a, n) + '%' : '–'; };
      const nAll = L.reduce((s, x) => s + x[mode].n, 0), hour = D.lps.reduce((s, x) => s + (x.hour || 0), 0);
      const lastK = (() => { for (let k = CK.length - 1; k >= 0; k--) if (L.some(x => x[mode].k[k])) return k; return 0; })();
      const today = D.use?.days?.[0];
      el.innerHTML = `
        <div class="pn">
          <div class="tb"><button data-m="live" class="${mode === 'live' ? 'on' : ''}">Followed live</button><button data-m="past" class="${mode === 'past' ? 'on' : ''}" ${D.lps.some(x => x.past.n) ? '' : 'disabled title="Needs the CoinGecko key"'}>Past cohorts (volume only)</button></div>
          <h1>${head}</h1>
          <p class="sub">${mode === 'live'
            ? `Every launch on each Solana launchpad, followed from its first pool. Alive = its pools hold $${D.liqMin.toLocaleString()}+ and it traded $${D.volMin.toLocaleString()}+ in the 24 h before each check. pump.fun is a sample of its newest launches every 10 minutes. StonkFun, letsbonk, Bags, LaunchLab, boop and Meteora DBC (the bonding curve Believe, Jupiter Studio and others share) are every launch CoinGecko lists, read every 10 minutes; 13 smaller launchpads (Moonit, Moonshot, Heaven, Daos.fun, Virtuals and more) are read together once an hour.`
            : `Launches from Sep 1 to Nov 30, one launch hour a day per launchpad (the hour rotates, so every time of day is sampled). No liquidity history exists, so these are judged by volume alone: alive = it traded $${D.volMin.toLocaleString()}+ that day.`}</p>
          <div class="kpis">
            <div class="kpi"><span>Launches followed</span><b>${nAll.toLocaleString()}</b> <i>${L.length} launchpads</i></div>
            ${[0, 1, 5].map(k => `<div class="kpi"><span>Alive at ${CKL(CK[k])}</span><b>${tot(k)}</b> <i>all launchpads</i></div>`).join('')}
            ${mode === 'live' ? `<div class="kpi"><span>Launched in the last hour</span><b>${hour}</b> <i>followed</i></div>` : ''}
          </div>
        </div>
        <div class="g2">
          <div class="pn"><h2>Still alive, by time since launch</h2><div class="fig" id="ltF"></div><div class="lg">${L.filter(x => x[mode].c).map(x => `<span><i style="background:var(${COL[x.id] || '--dim'})"></i>${esc(x.name)} <span class="dim">${x[mode].c.n}</span></span>`).join('')}</div>
            <div class="cap">Each line follows the same launches from start to end (the number beside each name): the longest stretch ${MINN}+ of them have lived through so far. The lines grow longer as launches age. The table counts every launch old enough at each point, so its numbers can differ from the line's.</div></div>
          <div class="pn"><h2>By launchpad</h2><div class="scroll"><table><tr><th class="l">Launchpad</th><th>Launches</th>${[0, 1, 5, 9].map(k => `<th>${CKL(CK[k])}</th>`).join('')}</tr>
            ${L.map(x => `<tr><td class="l"><span style="color:var(${COL[x.id] || '--dim'})">●</span> ${esc(x.name)}</td><td>${x[mode].n.toLocaleString()}</td>${[0, 1, 5, 9].map(k => { const s = share(x, k), v = x[mode].k[k];
              return `<td title="${v ? v[1] + ' of ' + v[0] : mode === 'past' && k === 0 ? 'daily data: no 1 h reading' : 'none old enough yet'}">${s ? s.p + '%' : v ? `<span class="dim">${v[0]}</span>` : '<span class="dim">–</span>'}</td>`; }).join('')}</tr>`).join('')}</table></div>
            <div class="cap">A grey number = how many launches are checked so far, not yet ${MINN}. – = none old enough yet${mode === 'past' ? ' (past launches have daily data only: no 1 h reading)' : ''}.</div></div>
        </div>
        ${mode === 'live' || D.splitPast ? `<div class="g2">
          <div class="pn"><h2>What the first blocks said: alive at <select id="ltB"><option value="1"${bk === 1 ? ' selected' : ''}>day 1</option><option value="7"${bk === 7 ? ' selected' : ''}>day 7</option></select></h2><div id="ltS"></div>
            <div class="lg"><span><i style="background:var(--gn);height:10px;width:10px;border-radius:50%"></i>without the sign</span><span><i style="background:var(--rd);height:10px;width:10px;border-radius:50%"></i>with the sign</span></div>
            <div class="cap">First blocks read from CoinGecko's trades of each launch's first pool (its first 15 minutes). Terminal 7 reads = our own on-chain block 0 reads, joined where we have them. Token registry = the Solana Foundation's token registry (tokens.xyz), read an hour after launch. A sign with under ${MINN} launches on either side is left out.${mode === 'past' ? ' Past launches: alive = traded $1,000+ that day (no liquidity history); each sign is also checked on the older and newer half of the launches.' : ''}</div></div>
          <div class="pn"><h2>Newest launches followed</h2><div class="scroll"><table><tr><th class="l">Coin</th><th class="l">Launchpad</th><th>Age</th><th>Liquidity</th><th class="hm">Blocks 0-5</th></tr>
            ${D.newest.map(r => `<tr><td class="l"><a href="https://www.geckoterminal.com/solana/pools/${esc(r.pool)}" target="_blank" rel="noopener">${tk(r.s)}</a></td><td class="l">${esc((D.lps.find(x => x.id === r.lp) || {}).name || r.lp)}</td><td>${ago(r.at)}</td><td>${usd(r.liq)}</td>
              <td class="hm">${r.b0 ? `${r.b0.n} wallets, ${r.b0.sh}%` : '<span class="dim">reading</span>'}</td></tr>`).join('')}</table></div></div>
        </div>` : ''}
        ${CG} (megafilter, token liquidity, pool trades${mode === 'past' ? ', token OHLCV' : ''}) and the Solana chain. ${D.src === 'pro' ? 'CoinGecko API, Analyst plan.' : 'Keyless mode (CoinGecko\'s public GeckoTerminal API): newest pools only, no past cohorts.'}
          ${D.tick ? ` Last run ${ago(D.tick.at / 1000)} ago, ${D.tick.added || 0} new launches.` : ''}${today ? ` ${today.n.toLocaleString()} calls today (cap ${D.use.cap.toLocaleString()}).` : ''}</div>`;
      el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { if (!b.disabled) { mode = b.dataset.m; draw(); } });
      const sel = el.querySelector('#ltB'); if (sel) sel.onchange = () => { bk = +sel.value; split(); };
      chart(L, Math.max(1, ...L.map(x => x[mode].c ? x[mode].c.K : 0))); split();
    };
    const split = () => { const box = el.querySelector('#ltS'); if (!box) return;
      const ok = v => v && v.yes[0] >= MINN && v.no[0] >= MINN, dif = v => pc(v.yes[1], v.yes[0]) - pc(v.no[1], v.no[0]);
      // past cohorts: the older and newer half must point the same way, or the sign is marked as not holding up
      const R = (mode === 'past' ? D.splitPast || [] : D.split).map(s => { const v = s['d' + bk]; if (!ok(v)) return { l: s.label, wait: v ? v.yes[0] + ' with / ' + v.no[0] + ' without' : '0' };
        const h = s.h ? s.h.map(x => x['d' + bk]) : null, hold = !h ? null : h.every(ok) ? (Math.sign(dif(h[0])) === Math.sign(dif(h[1])) ? 1 : 0) : null;
        return { l: s.label + (hold === 0 ? ' (the two halves disagree)' : hold === 1 ? ' (both halves agree)' : ''), y: pc(v.yes[1], v.yes[0]), n: pc(v.no[1], v.no[0]), ny: v.yes[0], nn: v.no[0] }; });
      const mx = Math.max(10, ...R.filter(r => !r.wait).flatMap(r => [r.y, r.n])) * 1.1;
      box.innerHTML = R.map(r => r.wait ? `<div class="row"><span>${esc(r.l)}</span><span class="dim" style="font-size:13px">waiting for ${MINN}+ each side (${esc(r.wait)})</span><b class="dim">–</b></div>`
        : `<div class="row"><span>${esc(r.l)}<br><span class="dim" style="font-size:12px">${r.ny} with, ${r.nn} without</span></span><div class="bar"><s style="left:${Math.min(r.y, r.n) / mx * 100}%;width:${Math.abs(r.y - r.n) / mx * 100}%;background:var(--ln)"></s><i class="dot" style="left:${r.n / mx * 100}%;background:var(--gn)" title="${r.n}%"></i><i class="dot" style="left:${r.y / mx * 100}%;background:var(--rd)" title="${r.y}%"></i></div><b class="${r.y < r.n ? 'dn' : 'up'}">${r.y - r.n > 0 ? '+' : ''}${Math.round((r.y - r.n) * 10) / 10} pts</b></div>`).join(''); };
    const chart = (L, lastK) => { const box = el.querySelector('#ltF'); if (!box) return;
      const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); box.appendChild(sv);
      const go = () => { const W = box.clientWidth, H = box.clientHeight, m = { l: 42, r: W < 520 ? 14 : 110, t: 10, b: 28 };
        const xmax = Math.max(1, CK[lastK]), xs = mode === 'past' ? 1 : 1 / 24, x = d => m.l + 12 + (W - m.l - m.r - 12) * (Math.sqrt(d) - Math.sqrt(xs)) / ((Math.sqrt(xmax) - Math.sqrt(xs)) || 1), ys0 = (() => { let t = 0; for (const p of L) CK.forEach((d, k) => { const sh = cshare(p, k); if (sh) t = Math.max(t, sh.p); }); return t; })(),   // the scale fits the data: survival is mostly under 15%
          top = [10, 20, 30, 50, 75, 100].find(v => v >= ys0 * 1.15) || 100, y = v => m.t + (H - m.t - m.b) * (1 - v / top);
        let s = ''; for (const v of [0, .25, .5, .75, 1].map(f => Math.round(f * top * 10) / 10)) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${css(el, '--ln')}"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`;
        const d0 = mode === 'past' ? 1 : 1 / 24;   // the first checkpoint measured (past launches: daily data)
        for (const d of [1 / 24, 1, 3, 7, 14, 30].filter(d => d >= d0 && d <= xmax && (W >= 520 || [1 / 24, 1, 7, 30].includes(d)))) s += `<text x="${x(d)}" y="${H - 8}" text-anchor="middle">${CKL(d)}</text>`;
        const ys = [];
        for (const p of L) { const pts = []; CK.forEach((d, k) => { const sh = cshare(p, k); if (sh) pts.push([d, sh.p]); }); if (!pts.length) continue;
          const c = css(el, COL[p.id] || '--dim');
          s += `<path d="${pts.map((q, i) => (i ? 'L' : 'M') + x(q[0]).toFixed(1) + ' ' + y(q[1]).toFixed(1)).join('')}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
          s += pts.map(q => `<circle cx="${x(q[0])}" cy="${y(q[1])}" r="3" fill="${c}"><title>${esc(p.name)}: ${q[1]}% at ${CKL(q[0])} (the same ${p[mode].c.n} launches)</title></circle>`).join('');
          const lq = pts[pts.length - 1]; let yy = y(lq[1]); while (ys.some(v => Math.abs(v - yy) < 15)) yy -= 15; ys.push(yy);
          if (W >= 520) s += `<text x="${x(lq[0]) + 8}" y="${yy + 4}" style="fill:${c}">${esc(p.name)} ${lq[1]}%</text>`; }
        sv.innerHTML = s; };
      new ResizeObserver(go).observe(box); };
    draw();
  };

  // ---------------- Execution Quality ----------------
  window.LTExecution = function (el) {
    el.classList.add('lt', 't7v');   // t7v: the site look (clean.js) leaves these pages' colours alone
    el.innerHTML = `<div class="wal"><input id="ltW" placeholder="Solana wallet address" spellcheck="false" aria-label="Solana wallet address">
      <button class="btn" id="ltC">Connect wallet</button><button class="btn s" id="ltG">Check this wallet</button>${window.LT_SAMPLE ? '<button class="btn s" id="ltX">Try a sample wallet</button>' : ''}</div><div id="ltO"></div>`;
    const inp = el.querySelector('#ltW'), out = el.querySelector('#ltO');
    let run = 0;
    const start = w => { w = (w || '').trim(); if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w)) { out.innerHTML = '<div class="pn msg">That isn\'t a Solana address.</div>'; return; }
      inp.value = w; try { history.replaceState(null, '', '#w=' + w); } catch (e) {}
      const me = ++run; poll(w, me, 0); };
    const poll = async (w, me, tries) => { if (me !== run) return; let R;
      try { const res = await fetch(API + '/execution/' + w); R = res.status === 429 ? { status: 'working', step: 'wait', wait: 1, done: 0, total: 0 } : await res.json(); } catch (e) { R = { status: 'error', error: 'could not reach the server' }; }
      if (me !== run) return;
      if (R.status === 'done') return report(R);
      if (R.status === 'error') { out.innerHTML = `<div class="pn msg">${esc(R.error || 'Something failed.')} <button class="btn s" id="ltR">Try again</button></div>`; out.querySelector('#ltR').onclick = () => start(w); return; }
      const lab = { list: 'Finding the wallet\'s swaps', tx: 'Reading each swap\'s fee on Solana', tok: 'Finding each token\'s deepest pool', px: 'Pricing each swap at the minute before it' }[R.step] || 'Working';
      out.innerHTML = `<div class="pn msg">${R.wait ? 'Waiting a minute for CoinGecko\'s rate limit. ' : ''}${lab}… ${R.total ? `${R.done} of ${R.total}` : ''}<div class="prog"><i style="width:${R.total ? Math.round(100 * R.done / R.total) : 8}%"></i></div></div>`;
      setTimeout(() => poll(w, me, tries + 1), R.wait ? 6000 : 2500); };
    const report = R => { const S = R.sum || {};
      if (!R.swaps.length) { out.innerHTML = `<div class="pn msg">No swaps found for this wallet in the last ${R.src === 'pro' ? 90 : 30} days.</div>`; return; }
      const days = S.from ? Math.max(1, Math.round((S.to - S.from) / 86400)) : 0;
      out.innerHTML = `
        <div class="pn"><h1>${S.priced ? `These ${S.priced} swaps cost ${usd(S.cost)} beyond the market price: ${S.pct != null ? S.pct.toFixed(2) : '–'}% of what was traded.` : 'No swap could be priced.'}</h1>
          <p class="sub">Each swap's fill compared with both tokens' price the minute before it, from each token's deepest pool. Network fees and what the wallet actually paid and received are read from each transaction on Solana, so a trading bot's fee or a tip counts. ${days ? `Last ${days} day${days > 1 ? 's' : ''}.` : ''} A coin's own transfer tax (StonkFun coins' tax that pays their holders, and other taxed tokens) is shown on its own line.</p>
          <div class="kpis">
            <div class="kpi"><span>Traded</span><b>${usd(S.traded)}</b> <i>${S.priced} swaps priced</i></div>
            <div class="kpi"><span>Hidden cost</span><b>${usd(S.cost)}</b> <i>${S.pct != null ? S.pct.toFixed(2) + '%' : ''}</i></div>
            <div class="kpi"><span>Price impact + slippage</span><b>${usd(S.impact)}</b> <i>${pc(S.impact, S.traded) ?? ''}%</i></div>
            ${S.tax ? `<div class="kpi"><span>Transfer tax</span><b>${usd(S.tax, S.tax < 1 ? 3 : undefined)}</b> <i>${S.traded ? (100 * S.tax / S.traded).toFixed(2) + '%' : ''} · the coins' own tax, e.g. StonkFun's holder rewards</i></div>` : ''}
            ${S.extra || R.src === 'pro' ? `<div class="kpi"><span>App fees + tips</span><b>${usd(S.extra || 0, (S.extra || 0) < 1 ? 3 : undefined)}</b> <i>${S.traded ? (100 * (S.extra || 0) / S.traded).toFixed(2) + '%' : ''}</i></div>` : ''}
            <div class="kpi"><span>Network + priority fees</span><b>${usd(S.fees, S.fees < 1 ? 3 : undefined)}</b> <i>${S.traded ? (100 * S.fees / S.traded).toFixed(3) : ''}%</i></div>
            ${S.worst ? `<div class="kpi"><span>Worst swap</span><b class="dn">${usd(-S.worst.cost)}</b> <i>${S.worst.pct?.toFixed(1)}% on ${usd(S.worst.vin)}</i></div>` : ''}
          </div></div>
        <div class="g2">
          <div class="pn"><h2>From the market price to what was received</h2><div class="fig" id="ltWF"></div>
            <div class="formula">hidden cost = amount in × price in − amount out × price out + network fee &nbsp;(transfer tax = a token's own fee on every transfer, such as a StonkFun coin's tax that pays its holders; app fees + tips = what the wallet paid beyond the pool's own fill) &nbsp;(prices: the minute before the swap)</div></div>
          <div class="pn"><h2>Cost by pool size</h2>${rows(S.byLiq, 'swaps into the shallower of the two tokens\' deepest pools')}</div>
        </div>
        <div class="g2">
          <div class="pn"><h2>Every swap</h2><div class="scroll"><table id="ltT"></table></div><button class="btn s" id="ltM" style="margin-top:10px" hidden>Show all ${R.swaps.length}</button>
            <div class="cap">Thin = the shallower token's deepest pool held under $10K. A fill more than 50% off the market is flagged CHECK and left out of the totals (usually a token CoinGecko can't price at that minute). Gasless = the app paid the network fee. Limit-order and DCA fills are made by the app's keeper, not your wallet, so they aren't in this list.${R.src === 'pro' ? '' : ' Keyless mode: app fees and tips are inside the price impact (CoinGecko\'s trade rows, which tell them apart, need the key).'}</div></div>
          <div class="pn"><h2>By app</h2>${rows(S.byApp, 'average hidden cost per swap, as % of its size')}</div>
        </div>
        ${CG} (wallet trades, token pools, pool minute OHLCV) and the Solana chain (each swap's transaction). ${R.src === 'pro' ? 'CoinGecko API, Analyst plan.' : 'Keyless mode: the latest 25 swaps, read from the chain, priced with CoinGecko\'s public GeckoTerminal API.'} Built ${ago(R.at)} ago.</div>`;
      let all = false; const tb = out.querySelector('#ltT'), more = out.querySelector('#ltM');
      const fillT = () => { const L = all ? R.swaps : R.swaps.slice(0, 25); more.hidden = all || R.swaps.length <= 25;
        tb.innerHTML = '<tr><th class="l">When</th><th class="l">Swap</th><th>Size</th><th>Vs market</th><th class="hm">Fee</th><th>Cost</th></tr>' + L.map(o => {
          const rg = o.rg ? [o.rg.in, o.rg.out].filter(Boolean).map(x => x.a ? ` <span class="tag r" title="Solana token registry (tokens.xyz)">${esc(x.a)}</span>` : x.imp ? ' <span class="tag a" title="Solana token registry (tokens.xyz): shares a name or ticker with another coin">name shared</span>' : '').join('') : '';
          const fl = (o.gl ? ' <span class="tag g">gasless</span>' : '') + (o.tax > 0.005 && o.vin ? ` <span class="tag a" title="the token's own transfer tax, ${usd(o.tax, 3)}">tax ${(100 * o.tax / o.vin).toFixed(1)}%</span>` : '') + rg + (o.flag === 'thin' ? ' <span class="tag a">thin</span>' : o.flag === 'bad' ? ' <span class="tag r">5%+ worse</span>' : o.flag === 'check' ? ' <span class="tag">CHECK</span>' : o.flag === 'noprice' ? ' <span class="tag">no price</span>' : '');
          const vs = o.pct == null ? '–' : (o.pct <= 0 ? '+' : '-') + Math.abs(o.pct).toFixed(2) + '%';
          return `<tr><td class="l">${new Date(o.t * 1000).toISOString().slice(5, 16).replace('T', ' ')}</td><td class="l"><a href="https://solscan.io/tx/${esc(o.sig)}" target="_blank" rel="noopener">${tk(o.in.s)} → ${tk(o.out.s)}</a> <span class="dim">${esc(o.app)}</span>${fl}</td>
            <td>${usd(o.vin)}</td><td class="${o.pct == null ? '' : o.pct > 0 ? 'dn' : 'up'}">${vs}</td><td class="hm">${o.feeU != null ? usd(o.feeU, 3) : '–'}</td><td class="${o.cost > 0 ? 'dn' : 'up'}">${o.cost == null ? '–' : usd(-o.cost)}</td></tr>`; }).join(''); };
      more.onclick = () => { all = true; fillT(); }; fillT();
      waterfall(out.querySelector('#ltWF'), S); };
    const rows = (G, cap) => { const mx = Math.max(0.5, ...G.map(g => g.pct || 0));
      return G.map(g => `<div class="row"><span>${esc(g.k)}<br><span class="dim" style="font-size:12px">${g.n} swaps${g.vin ? ', ' + usd(g.vin) : ''}</span></span><div class="bar"><s style="left:0;width:${g.pct > 0 ? g.pct / mx * 100 : 0}%;background:var(--rd)"></s></div><b>${g.pct == null ? '–' : g.pct.toFixed(2) + '%'}</b></div>`).join('') + `<div class="cap">${esc(cap)}</div>`; };
    const waterfall = (box, S) => { const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); box.appendChild(sv);
      const X = S.extra || 0, T = S.tax || 0, W0 = [['Market value given', S.traded, 's'], ['Price impact + slippage', -S.impact, 'd'], ...(T ? [['Transfer tax', -T, 'd']] : []), ...(X ? [['App fees + tips', -X, 'd']] : []), ['Network + priority', -S.fees, 'd'], ['Kept after costs', S.traded - S.impact - T - X - S.fees, 's']];
      const go = () => { const W = box.clientWidth, H = box.clientHeight, m = { l: 8, r: 8, t: 30, b: 34 };
        const vals = [S.traded, S.traded - S.impact, S.traded - S.impact - T, S.traded - S.impact - T - X, S.traded - S.impact - T - X - S.fees], lo = Math.max(0, Math.min(...vals) - (S.traded - Math.min(...vals)) * 1.5), hi = Math.max(...vals);
        const y = v => m.t + (H - m.t - m.b) * (1 - (v - lo) / ((hi - lo) || 1)), bw = (W - m.l - m.r) / W0.length; let s = '', run = 0;
        W0.forEach((w, i) => { const x0 = m.l + i * bw + bw * .2, ww = bw * .6; let a, b, c;
          if (w[2] === 's') { a = y(w[1]); b = y(lo); c = css(el, '--bl'); run = w[1]; } else { a = y(run); b = y(run + w[1]); c = css(el, w[1] > 0 ? '--gn' : '--rd'); run += w[1]; }
          s += `<rect x="${x0}" y="${Math.min(a, b)}" width="${ww}" height="${Math.max(2, Math.abs(b - a))}" rx="3" fill="${c}"/>`;
          s += `<text x="${x0 + ww / 2}" y="${Math.min(a, b) - 8}" text-anchor="middle" style="fill:${css(el, '--ink')};font-weight:600">${usd(w[1], Math.abs(w[1]) < 1 ? 3 : undefined)}</text>`;
          const lab = W < 640 ? w[0].split(' ')[0] : w[0]; s += `<text x="${x0 + ww / 2}" y="${H - 12}" text-anchor="middle">${esc(lab)}</text>`; });
        if (lo > 0) s += `<text x="${W - m.r}" y="14" text-anchor="end">axis starts at ${usd(lo)}</text>`;
        sv.innerHTML = s; };
      new ResizeObserver(go).observe(box); };
    el.querySelector('#ltG').onclick = () => start(inp.value);
    inp.onkeydown = e => { if (e.key === 'Enter') start(inp.value); };
    const x = el.querySelector('#ltX'); if (x) x.onclick = () => start(window.LT_SAMPLE);
    el.querySelector('#ltC').onclick = async () => {
      try { const w = window.LTWallet ? await window.LTWallet() : await (async () => {
          const p = window.phantom?.solana || window.solflare || window.backpack || window.solana; if (!p) throw new Error('No Solana wallet found in this browser. Paste an address instead.');
          const r = await p.connect(); return (r?.publicKey || p.publicKey).toString(); })();
        if (w) start(w); }
      catch (e) { out.innerHTML = `<div class="pn msg">${esc(e.message || 'The wallet did not connect.')}</div>`; } };
    const h = (location.hash.match(/w=([1-9A-HJ-NP-Za-km-z]{32,44})/) || [])[1]; if (h) start(h);
  };
})();
