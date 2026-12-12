// Will It Survive? (built from 2026-12-02): paste or search a Solana coin, get one answer: of the coins launched like it, how many were
// still alive N days later. Phone first. Data: CoinGecko through the server (API + '/survive/*'), the Launch Survival Study's launches.
// window.LTSurvive(el). Runs on terminal7.xyz (API = the Terminal 7 bot) and in the standalone repo (API = /api).
(() => {
  const API = window.LT_API || '/api';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const usd = n => n == null ? '–' : '$' + (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n.toFixed(0));
  const tk = s => '$' + String(s || '?').replace(/^\$+/, '').slice(0, 16);
  const ageL = a => a == null ? 'unknown age' : a < 1 / 24 ? Math.max(1, Math.round(a * 1440)) + ' min old' : a < 1 ? Math.round(a * 24) + ' hours old' : a < 60 ? a.toFixed(1) + ' days old' : Math.round(a) + ' days old';
  const dayL = d => d < 1 ? '1 hour' : d === 1 ? 'day 1' : 'day ' + d;
  const ago = t => { const m = Math.max(1, Math.round((Date.now() / 1000 - t) / 60)); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const css = (el, v) => getComputedStyle(el).getPropertyValue(v).trim();
  const CSS = `
  .sv{max-width:720px;margin:0 auto}
  .sv .ask{display:flex;gap:8px;margin:6px 0 4px}.sv .ask input{flex:1;font:16px Geist,system-ui,sans-serif;padding:13px 14px;border-radius:12px;border:1px solid var(--ln);background:var(--pn);color:var(--ink)}
  .sv .sug{background:var(--pn);border:1px solid var(--ln);border-radius:12px;margin-top:4px;overflow:hidden}.sv .sug button{display:flex;gap:10px;align-items:center;width:100%;text-align:left;padding:10px 12px;border:0;background:none;color:var(--ink);font:14px Geist,system-ui,sans-serif;cursor:pointer;border-bottom:1px solid var(--ln)}
  .sv .sug button:last-child{border-bottom:0}.sv .sug img,.sv .hd img{width:28px;height:28px;border-radius:50%;object-fit:cover;background:var(--pn2)}
  .sv .big{text-align:center;padding:26px 16px 22px}.sv .big .n{font-size:clamp(52px,14vw,88px);font-weight:800;letter-spacing:-.04em;line-height:1}
  .sv .big .t{font-size:clamp(18px,4.6vw,24px);font-weight:600;margin-top:10px;line-height:1.3}.sv .big .b{color:var(--dim);font-size:13.5px;margin-top:10px}
  .sv .hd{display:flex;gap:10px;align-items:center;justify-content:center;margin-bottom:10px;color:var(--dim);font-size:14px}.sv .hd img{width:34px;height:34px}
  .sv .hd b{color:var(--ink);font-size:17px}
  .sv .facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}.sv .facts div{background:var(--pn2);border-radius:10px;padding:9px 10px}
  .sv .facts span{display:block;color:var(--dim);font-size:12px}.sv .facts b{font-size:16px}
  .sv ul{margin:8px 0 0;padding-left:18px;color:var(--ink)}.sv li{margin:3px 0}
  .sv .act{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:14px}
  .sv .curve{position:relative;height:200px}.sv .curve svg{position:absolute;inset:0;width:100%;height:100%}
  .sv .nl button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;width:100%;text-align:left;padding:9px 2px;border:0;border-bottom:1px solid var(--ln);background:none;color:var(--ink);font:14px Geist,system-ui,sans-serif;cursor:pointer}
  .sv .nl small{color:var(--dim);font-size:12.5px}.sv .nl em{font-style:normal;font-weight:700;text-align:right}
  @media(max-width:560px){.sv .facts{grid-template-columns:repeat(2,minmax(0,1fr))}}`;

  window.LTSurvive = function (el) {
    el.classList.add('lt', 't7v');
    if (!document.getElementById('svcss')) { const s = document.createElement('style'); s.id = 'svcss'; s.textContent = CSS; document.head.appendChild(s); }
    el.innerHTML = `<div class="sv">
      <h1>Will it survive?</h1>
      <p class="sub">Paste a Solana coin's address or type its name. You get how many coins launched like it were still alive days later, from every launch we've followed on CoinGecko.</p>
      <form class="ask" id="svF"><input id="svQ" placeholder="Coin address, ticker or name" autocomplete="off" enterkeyhint="search"><button class="btn">Check</button></form>
      <div class="sug" id="svS" hidden></div>
      <div id="svO"></div>
      <div class="pn" style="margin-top:12px"><h2>Just launched</h2><div class="nl" id="svN"><div class="dim">Loading…</div></div></div>
      <div class="cg">Data provided by <a href="https://www.coingecko.com/?utm_source=terminal7&utm_medium=referral" target="_blank" rel="noopener">CoinGecko</a>. History of similar launches, not a prediction, not advice.</div>
    </div>`;
    const q = el.querySelector('#svQ'), sug = el.querySelector('#svS'), out = el.querySelector('#svO');
    let timer = 0, seq = 0;
    const pick = m => { sug.hidden = true; q.value = ''; check(m); };
    q.addEventListener('input', () => { clearTimeout(timer); const v = q.value.trim(); if (v.length < 2 || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) { sug.hidden = true; return; }
      timer = setTimeout(async () => { const my = ++seq; let r; try { r = (await (await fetch(API + '/survive/search?q=' + encodeURIComponent(v))).json()).r || []; } catch (e) { r = []; }
        if (my !== seq) return; sug.hidden = !r.length;
        sug.innerHTML = r.map(x => `<button type="button" data-m="${esc(x.m)}">${x.i ? `<img src="${esc(x.i)}" alt="">` : ''}<span><b>${esc(tk(x.s))}</b> ${esc(x.n || '')}<br><small class="dim">${usd(x.liq)} in pools · ${esc(x.m.slice(0, 4) + '…' + x.m.slice(-4))}</small></span></button>`).join('');
      }, 300); });
    sug.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) pick(b.dataset.m); });
    el.querySelector('#svF').addEventListener('submit', async e => { e.preventDefault(); const v = q.value.trim(); if (!v) return;
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v)) return pick(v);
      const b = sug.querySelector('[data-m]'); if (b) return pick(b.dataset.m);
      try { const r = (await (await fetch(API + '/survive/search?q=' + encodeURIComponent(v))).json()).r || []; if (r[0]) pick(r[0].m); else out.innerHTML = '<div class="pn msg">No Solana coin found by that name.</div>'; } catch (e2) {} });

    async function check(m) {
      out.innerHTML = '<div class="pn msg">Checking…<div class="prog"><i style="width:30%"></i></div></div>';
      try { history.replaceState(null, '', location.pathname + '?m=' + encodeURIComponent(m)); } catch (e) {}
      let o; try { o = await (await fetch(API + '/survive/odds?m=' + encodeURIComponent(m))).json(); } catch (e) { out.innerHTML = '<div class="pn msg">Couldn\'t check right now. Try again in a minute.</div>'; return; }
      if (o.error) { out.innerHTML = `<div class="pn msg">${esc(o.error)}</div>`; return; }
      // the headline day: 7 if it can be told, else the nearest of 1 / 30 / any
      const H = o.odds.find(x => x.d === 7) || o.odds.find(x => x.d === 1) || o.odds.find(x => x.d === 30) || o.odds[0];
      let big, line, cls = '';
      if (H) { const dead = Math.round((100 - H.p) / 10); big = `${dead} in 10`; line = `coins like ${esc(tk(o.s))} ${o.now.alive ? 'were' : 'stayed'} dead by ${dayL(H.d)}`; cls = dead >= 7 ? 'dn' : dead <= 3 ? 'up' : '';
        if (!o.now.alive) line = `coins like ${esc(tk(o.s))} were still dead at ${dayL(H.d)}`; }
      else if (o.age >= 30) { big = o.now.alive ? 'Survived' : 'Gone'; line = o.now.alive ? `${esc(tk(o.s))} is past 30 days and still alive` : `${esc(tk(o.s))} is past 30 days and not alive by our rule`; cls = o.now.alive ? 'up' : 'dn'; }
      else { big = o.now.alive ? 'Alive' : 'Not alive'; line = `not enough launches like ${esc(tk(o.s))} followed yet to give odds`; }
      const signs = o.signs.length ? `<ul>${o.signs.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : o.b0 ? '<div class="dim" style="margin-top:6px">A clean start: no bundled or dumped first blocks.</div>' : '<div class="dim" style="margin-top:6px">No read of its first blocks.</div>';
      out.innerHTML = `<div class="pn"><div class="hd">${o.i ? `<img src="${esc(o.i)}" alt="">` : ''}<span><b>${esc(tk(o.s))}</b> ${esc(o.n || '')}<br>${esc(o.lpName || 'unknown launchpad')} · ${ageL(o.age)}</span></div>
        <div class="big"><div class="n ${cls}">${big}</div><div class="t">${line}</div>
          ${H ? `<div class="b">Based on ${H.n.toLocaleString()} launches matched by ${esc(H.basis)}. Alive = $${o.rule.liq.toLocaleString()}+ in its pools and $${o.rule.vol.toLocaleString()}+ traded in 24 h.</div>
          <div class="b${H.own ? '' : ' dn'}">${H.own ? `Matched on how ${esc(tk(o.s))} itself launched (its first blocks), not only its launchpad.` : o.b0 ? 'This is a general average: not enough launches that started like this one have been followed yet, so how it launched is not in these odds.' : 'This is its launchpad\'s average: its own first blocks could not be read, so how it launched is not in these odds.'}</div>` : ''}</div>
        <div class="facts"><div><span>Now</span><b class="${o.now.alive ? 'up' : 'dn'}">${o.now.alive ? 'Alive' : 'Not alive'}</b></div><div><span>In its pools</span><b>${usd(o.now.liq)}</b></div><div><span>Traded 24 h</span><b>${usd(o.now.vol)}</b></div><div><span>Market cap</span><b>${usd(o.mc)}</b></div></div>
        ${o.odds.length > 1 ? `<h2 style="margin-top:16px">Still alive, of launches like it</h2><div class="curve" id="svC"></div>` : ''}
        <h2 style="margin-top:14px">Its first blocks</h2>${signs}
        <div class="act"><button class="btn" id="svX">Share on X</button><button class="btn s" id="svI">Save image</button><button class="btn s" id="svL">Copy link</button></div></div>`;
      if (o.odds.length > 1) curve(out.querySelector('#svC'), o.odds);
      const url = location.origin + location.pathname + '?m=' + encodeURIComponent(m);
      const text = H ? `${big} coins like ${tk(o.s)} ${o.now.alive ? 'were dead' : 'stayed dead'} by ${dayL(H.d)} (${H.n} launches like it, CoinGecko data). Will it survive?` : `${tk(o.s)}: will it survive?`;
      out.querySelector('#svX').onclick = () => window.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url), '_blank', 'noopener');
      out.querySelector('#svL').onclick = async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied'; } catch (x) {} };
      out.querySelector('#svI').onclick = () => card(o, big, line.replace(/<[^>]+>/g, ''), H);
    }

    function curve(box, odds) {
      const W = box.clientWidth || 600, Ht = box.clientHeight || 200, m = { l: 36, r: 12, t: 14, b: 26 }, ds = odds.map(x => x.d), x0 = Math.sqrt(ds[0]), x1 = Math.sqrt(ds[ds.length - 1]);
      const X = d => m.l + (W - m.l - m.r) * (x1 > x0 ? (Math.sqrt(d) - x0) / (x1 - x0) : 0.5), Y = p => m.t + (Ht - m.t - m.b) * (1 - p / 100);
      const ink = css(box, '--bl2') || '#7f9bff', dim = css(box, '--dim') || '#8592b3', ln = css(box, '--ln') || '#1f2a44';
      let s = [0, 50, 100].map(p => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(p)}" y2="${Y(p)}" stroke="${ln}"/><text x="${m.l - 6}" y="${Y(p) + 4}" text-anchor="end">${p}%</text>`).join('');
      s += `<path d="${odds.map((x, i) => (i ? 'L' : 'M') + X(x.d) + ' ' + Y(x.p)).join(' ')}" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`;
      s += odds.map(x => `<circle cx="${X(x.d)}" cy="${Y(x.p)}" r="4" fill="${ink}"/><text x="${X(x.d)}" y="${Ht - 6}" text-anchor="middle" style="fill:${dim}">${x.d < 1 ? '1h' : x.d + 'd'}</text>`).join('');
      box.innerHTML = `<svg viewBox="0 0 ${W} ${Ht}">${s}</svg>`;
    }

    // the share image, drawn in the page (1200 x 630, dark)
    async function card(o, big, line, H) {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const g = c.getContext('2d');
      g.fillStyle = '#080c18'; g.fillRect(0, 0, 1200, 630); g.fillStyle = '#0e1424'; g.beginPath(); g.roundRect(40, 40, 1120, 550, 28); g.fill();
      g.fillStyle = '#8592b3'; g.font = '600 30px Geist, system-ui, sans-serif'; g.fillText('WILL IT SURVIVE?', 90, 112);
      g.fillStyle = '#e8ecf6'; g.font = '700 44px Geist, system-ui, sans-serif'; g.fillText(tk(o.s) + (o.lpName ? '  ·  ' + o.lpName : ''), 90, 178);
      const dead = H ? Math.round((100 - H.p) / 10) : null;
      g.fillStyle = dead == null ? '#e8ecf6' : dead >= 7 ? '#ef4655' : dead <= 3 ? '#22c55e' : '#ffb020'; g.font = '800 150px Geist, system-ui, sans-serif'; g.fillText(big, 86, 352);
      g.fillStyle = '#e8ecf6'; g.font = '600 40px Geist, system-ui, sans-serif'; g.fillText(line.slice(0, 56), 90, 420);
      g.fillStyle = '#8592b3'; g.font = '500 26px Geist, system-ui, sans-serif';
      if (H) g.fillText(`${H.n.toLocaleString()} launches like it · alive = $5K+ in pools and $1K+ traded`, 90, 478);
      g.fillText('Data provided by CoinGecko · terminal7.xyz', 90, 548);
      const blob = await new Promise(r => c.toBlob(r, 'image/png')), name = 'will-it-survive-' + String(o.s || 'coin').replace(/[^\w]/g, '') + '.png';
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) {} }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }

    // just launched: tap one to check it
    (async () => { const box = el.querySelector('#svN'); let L = [];
      try { L = (await (await fetch(API + '/survive/launches?n=8')).json()).launches || []; } catch (e) {}
      box.innerHTML = L.length ? L.map(x => `<button data-m="${esc(x.m)}"><span><b>${esc(tk(x.s))}</b> <small>${esc(x.lpName)} · ${ago(x.at)}</small></span>
        <em class="${x.alive7 ? (x.alive7.p < 30 ? 'dn' : x.alive7.p > 60 ? 'up' : '') : 'dim'}">${x.alive7 ? x.alive7.p + '% alive at 7 d' : '–'}</em></button>`).join('') : '<div class="dim">No launches followed yet.</div>';
      box.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { check(b.dataset.m); window.scrollTo({ top: 0, behavior: 'smooth' }); } }); })();

    const m0 = new URLSearchParams(location.search).get('m'); if (m0) check(m0);
  };
})();
