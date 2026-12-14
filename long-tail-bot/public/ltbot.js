// The Long Tail Bot page (built from 2026-12-02): a shadow wallet that uses the four Long Tail tools together, beside a random twin.
// Nothing is ever sent: real Jupiter quotes, no wallet, no key. Data: the bot's GET /longtail/bot (war-room-bot src/longtail/ltbot.js).
// window.LTBot(el). Runs on terminal7.xyz (API = the Terminal 7 bot) and in the standalone repo (API = /api).
(() => {
  const API = window.LT_API || '/api', SITE = window.LT_SITE || '';   // SITE: terminal7.xyz's pages from the standalone repo
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const usd = n => n == null ? '–' : (n < 0 ? '-' : '') + '$' + Math.abs(n).toFixed(Math.abs(n) >= 100 ? 0 : 2);
  const pct = n => n == null ? '–' : (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  const cls = n => n == null ? '' : n > 0 ? 'up' : n < 0 ? 'dn' : '';
  const tk = s => '$' + String(s || '?').replace(/^\$+/, '').slice(0, 14);
  const ago = t => { const m = Math.max(1, Math.round((Date.now() / 1000 - t) / 60)); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const LP = { 'pump-fun': 'pump.fun', stonkfun: 'StonkFun', 'letsbonk-fun': 'letsbonk', 'bags-fm': 'Bags', 'raydium-launchlab': 'LaunchLab', 'boop-fun': 'boop', 'meteora-dbc': 'Meteora DBC' };
  const CSS = `
  .lb{max-width:1100px;margin:0 auto}
  .lb .steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0}
  .lb .steps a{display:block;background:var(--pn);border:1px solid var(--ln);border-radius:12px;padding:12px 14px;color:var(--ink);text-decoration:none}
  .lb .steps a:hover{border-color:var(--bl)}.lb .steps b{display:block;font-size:14px;margin-bottom:4px}.lb .steps span{color:var(--dim);font-size:13px;line-height:1.4;display:block}
  .lb .steps em{font-style:normal;color:var(--bl2);font-size:12px;font-weight:600;letter-spacing:.04em}
  .lb .vs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
  .lb .vs h2 small{color:var(--dim);font-weight:400;margin-left:6px}
  .lb .kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.lb .kv div{background:var(--pn2);border-radius:10px;padding:9px 10px}
  .lb .kv span{display:block;color:var(--dim);font-size:12px}.lb .kv b{font-size:18px;white-space:nowrap}
  .lb .note{margin-top:12px;color:var(--dim);font-size:13.5px;line-height:1.5}
  .lb .tabs{display:flex;gap:6px;margin-bottom:10px}.lb .tabs button{border:1px solid var(--ln);background:var(--pn2);color:var(--dim);border-radius:999px;padding:6px 14px;font:600 13px Geist,system-ui,sans-serif;cursor:pointer}
  .lb .tabs button.on{background:var(--bl);border-color:var(--bl);color:var(--on,#fff)}
  .lb td img{width:20px;height:20px;border-radius:50%;vertical-align:middle;margin-right:6px;object-fit:cover;background:var(--pn2)}
  .lb td small{display:block;color:var(--dim);font-size:12px}
  @media(max-width:860px){.lb .steps{grid-template-columns:repeat(2,minmax(0,1fr))}.lb .vs{grid-template-columns:minmax(0,1fr)}}
  @media(max-width:520px){.lb .kv{grid-template-columns:repeat(2,minmax(0,1fr))}.lb .hm{display:none}}`;

  window.LTBot = function (el) {
    el.classList.add('lt', 't7v');
    if (!document.getElementById('lbcss')) { const s = document.createElement('style'); s.id = 'lbcss'; s.textContent = CSS; document.head.appendChild(s); }
    let D = null, W = 'gate';
    el.innerHTML = `<div class="lb">
      <h1>The Long Tail Bot</h1>
      <p class="sub">A practice wallet that trades brand-new Solana launches using our four Long Tail tools together, next to a twin that picks launches at random. No money moves: every buy and sale is a real Jupiter quote, recorded as if it had been sent, and every fill is graded against CoinGecko's price at that moment. An open position is worth what a real sell quote for it would bring now.</p>
      <div class="steps">
        <a href="${SITE}/scout/"><em>1 · FIND</em><b>Launch Scout</b><span>New launches on six launchpads, 20 minutes to 3 hours old, with their first blocks read.</span></a>
        <a href="${SITE}/survive/"><em>2 · DECIDE</em><b>Will It Survive?</b><span>Buy only when launches that started the same way lived past day 1 more often than their launchpad's average.</span></a>
        <a href="${SITE}/survival/"><em>3 · PROVE</em><b>Launch Survival Study</b><span>The history the odds come from, and the day-1 check that sells a launch once it's dead.</span></a>
        <a href="${SITE}/execution/"><em>4 · GRADE</em><b>Execution Quality</b><span>What each fill cost against CoinGecko's price, buying and selling.</span></a>
      </div>
      <div id="lbO"><div class="pn dim">Loading…</div></div></div>`;
    const O = el.querySelector('#lbO');
    const side = (w, x) => `<div class="pn"><h2>${w === 'gate' ? 'Gated by the odds' : 'Random twin'}<small>${w === 'gate' ? 'buys only what passes' : 'same launches, picked by chance'}</small></h2>
      <div class="kv"><div><span>Return</span><b class="${cls(x.ret)}">${pct(x.ret)}</b></div><div><span>Profit / loss</span><b class="${cls(x.pnl)}">${usd(x.pnl)}</b></div>
      <div><span>Buys</span><b>${x.n}</b></div><div><span>Closed · won</span><b>${x.closed} · ${x.won}</b></div>
      <div><span>Buy cost vs CoinGecko</span><b>${pct(x.cb)}</b></div><div><span>Sale cost vs CoinGecko</span><b>${pct(x.cs)}</b></div></div>
      ${x.nr ? `<p class="note">${x.nr} ${x.nr === 1 ? 'fill' : 'fills'} left out of the cost averages: CoinGecko had no reliable price for the coin then (more than ${D.rules.gradeMax || 50}% from the fill).</p>` : ''}</div>`;
    const why = r => r.xat ? esc(r.why || '') : r.why ? esc(r.why) + ' · rest open' : 'open';
    const rows = x => x.trades.length ? `<div class="scroll"><table><tr><th class="l">Coin</th><th>Bought</th><th class="hm">Odds like it · launchpad</th><th>Buy cost</th><th>Now</th><th>Back so far</th><th class="l">Exit</th></tr>
      ${x.trades.map(r => `<tr><td class="l">${r.i ? `<img src="${esc(r.i)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : ''}<a href="${SITE}/token/${esc(r.m)}">${esc(tk(r.s))}</a><small>${esc(LP[r.lp] || r.lp || '')}</small></td>
        <td>${ago(r.at)}<small>${usd(r.usd)}</small></td><td class="hm">${r.own != null ? r.own.toFixed(1) + '% · ' + (r.base ?? 0).toFixed(1) + '%' : '–'}<small>${esc(r.basis || '')}</small></td>
        <td class="${cls(r.cb == null ? null : -r.cb)}">${r.nr && r.cb == null ? '–<small>no CoinGecko price</small>' : pct(r.cb)}</td><td class="${cls(r.x == null ? null : r.x - 1)}">${r.x != null ? r.x.toFixed(2) + 'x' : '–'}<small>best ${(r.peak || 1).toFixed(2)}x</small></td>
        <td>${usd(r.out)}<small>${Math.round(100 * (1 - r.lf))}% sold</small></td><td class="l">${why(r)}</td></tr>`).join('')}</table></div>` : '<div class="dim">No trades yet: it waits for launches that pass.</div>';
    const draw = () => {
      if (!D || D.error) { O.innerHTML = `<div class="pn dim">${esc(D?.error || 'Could not load the bot.')}</div>`; return; }
      const G = D.wallets.gate, R = D.wallets.rand, Rl = D.rules, c = G.closed + R.closed;
      O.innerHTML = `<div class="vs">${side('gate', G)}${side('rand', R)}</div>
        <p class="note">${c < 60 ? `Still proving itself: ${c} closed trades so far. The gate counts only if, after 30+ closed trades each, it beats its random twin in both the older and the newer half of the trades.` : G.ret != null && R.ret != null ? (G.ret > R.ret ? `The gate is ahead of its random twin by ${(G.ret - R.ret).toFixed(1)} points so far.` : `The gate is not beating its random twin so far (${(G.ret - R.ret).toFixed(1)} points).`) : ''}
        It has looked at ${(D.looked || 0).toLocaleString()} launches${D.since ? ' since ' + new Date(D.since * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}. Each buy is $${Rl.usd}, at most ${Rl.day} a day and ${Rl.open} open at once. Exits never change: half at 2x, the rest at -60%, when the study finds it dead at its day-1 check, or at day 7. A sale with no route counts as $0. Practice only, not advice.</p>
        <div class="pn" style="margin-top:12px"><div class="tabs"><button data-w="gate" class="${W === 'gate' ? 'on' : ''}">Gated trades</button><button data-w="rand" class="${W === 'rand' ? 'on' : ''}">Random twin's trades</button></div>${rows(D.wallets[W])}</div>
        <div class="pn" style="margin-top:12px"><h2>What the gate looked at last</h2><div class="scroll"><table><tr><th class="l">Coin</th><th class="l">Launchpad</th><th>Day 1 alive, like it</th><th>Its launchpad</th><th class="l">Decision</th></tr>
        ${(D.seen || []).map(s => `<tr><td class="l"><a href="${SITE}/survive/?m=${esc(s.m)}">${esc(s.s ? tk(s.s) : s.m.slice(0, 4) + '…')}</a></td><td class="l">${esc(LP[s.lp] || s.lp || '')}</td><td>${s.own != null ? s.own.toFixed(1) + '%' : '–'}</td><td>${s.base != null ? s.base.toFixed(1) + '%' : '–'}</td><td class="l ${s.d === 'bought' ? 'up' : 'dim'}">${esc(s.d || '')}</td></tr>`).join('')}</table></div></div>
        <div class="cg">Prices that grade each fill: data provided by <a href="https://www.coingecko.com/?utm_source=terminal7&utm_medium=referral" target="_blank" rel="noopener">CoinGecko</a>. Quotes: Jupiter. Practice only, no money moved, not advice.</div>`;
      O.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { W = b.dataset.w; draw(); });
    };
    const load = () => fetch(API + '/longtail/bot').then(r => r.json()).then(d => { D = d; draw(); }).catch(() => { D = { error: 'Could not reach the bot.' }; draw(); });
    load(); setInterval(() => { if (!document.hidden) load(); }, 60000);
  };
})();
