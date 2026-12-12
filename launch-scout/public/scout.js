// Launch Scout's page (built from 2026-12-02): how to plug the MCP server into an AI agent, and each tool tried live from the browser.
// window.LTScout(el). MCP endpoint = window.LT_MCP (terminal7.xyz: the bot's /scout/mcp; standalone repo: /mcp).
(() => {
  const MCP = window.LT_MCP || (location.origin + '/mcp');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CSS = `.sc{max-width:960px;margin:0 auto}.sc pre{background:var(--pn2);border:1px solid var(--ln);border-radius:10px;padding:12px 14px;overflow-x:auto;font:13px ui-monospace,Menlo,monospace;white-space:pre}
  .sc .tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.sc .tool{background:var(--pn2);border:1px solid var(--ln);border-radius:12px;padding:12px 14px}
  .sc .tool b{font:600 14px ui-monospace,Menlo,monospace}.sc .tool p{margin:6px 0 0;color:var(--dim);font-size:13.5px}
  .sc .try{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.sc .try select,.sc .try input{font:15px Geist,system-ui,sans-serif;padding:10px 12px;border-radius:10px;border:1px solid var(--ln);background:var(--pn);color:var(--ink)}
  .sc .try input{flex:1 1 260px}.sc .ans{white-space:pre-wrap;background:var(--pn2);border-radius:10px;padding:12px 14px;font-size:14px;min-height:48px}
  @media(max-width:700px){.sc .tools{grid-template-columns:minmax(0,1fr)}}`;
  const rpc = async (method, params, id = 1) => { const r = await fetch(MCP, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) }); return r.json(); };

  window.LTScout = async function (el) {
    el.classList.add('lt', 't7v');
    if (!document.getElementById('sccss')) { const s = document.createElement('style'); s.id = 'sccss'; s.textContent = CSS; document.head.appendChild(s); }
    el.innerHTML = `<div class="sc">
      <h1>Launch Scout</h1>
      <p class="sub">An MCP server that gives any AI agent (Claude, Cursor, an agent you build) live Solana launch data from CoinGecko: what just launched, how coins like one survive, how each launchpad's launches do, and what a wallet's swaps really cost. No key, no sign-up.</p>
      <div class="pn"><h2>Plug it in</h2>
        <p class="dim" style="margin:0 0 8px">Server URL (streamable HTTP):</p><pre>${esc(MCP)}</pre>
        <p class="dim" style="margin:12px 0 8px">Claude Code:</p><pre>claude mcp add --transport http launch-scout ${esc(MCP)}</pre>
        <p class="dim" style="margin:12px 0 8px">Claude Desktop, Cursor or any client that takes a JSON config:</p><pre>{ "mcpServers": { "launch-scout": { "type": "http", "url": "${esc(MCP)}" } } }</pre>
        <p class="dim" style="margin:12px 0 8px">The Claude API's MCP connector (an agent in a few lines; the full script is in the repo):</p><pre>mcp_servers: [{ type: "url", url: "${esc(MCP)}", name: "launch-scout" }],
tools: [{ type: "mcp_toolset", mcp_server_name: "launch-scout" }]</pre></div>
      <div class="pn" style="margin-top:12px"><h2>Tools</h2><div class="tools" id="scT"><div class="dim">Reading the server…</div></div></div>
      <div class="pn" style="margin-top:12px"><h2>Try a tool</h2>
        <form class="try" id="scF"><select id="scN"></select><input id="scA" placeholder="mint / wallet / launchpad (optional)"><button class="btn">Run</button></form>
        <div class="ans" id="scO">Pick a tool and run it. This is the same answer an agent gets.</div></div>
      <div class="cg">Data provided by <a href="https://www.coingecko.com/?utm_source=terminal7&utm_medium=referral" target="_blank" rel="noopener">CoinGecko</a>. Odds are history, not a prediction, not advice.</div>
    </div>`;
    const T = el.querySelector('#scT'), N = el.querySelector('#scN'), A = el.querySelector('#scA'), O = el.querySelector('#scO');
    let tools = [];
    try { await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'scout-page', version: '1' } });
      tools = (await rpc('tools/list', {}, 2)).result?.tools || []; } catch (e) {}
    T.innerHTML = tools.length ? tools.map(t => `<div class="tool"><b>${esc(t.name)}</b><p>${esc(t.description)}</p></div>`).join('') : '<div class="dim">The server didn\'t answer. Try again in a minute.</div>';
    N.innerHTML = tools.map(t => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join('');
    const hint = { survival_odds: 'coin mint address', swap_cost: 'wallet address', new_launches: 'launchpad, e.g. pump-fun (optional)', launchpad_survival: '(nothing needed)' };
    const setHint = () => { A.placeholder = hint[N.value] || ''; A.disabled = N.value === 'launchpad_survival'; };
    N.onchange = setHint; setHint();
    el.querySelector('#scF').addEventListener('submit', async e => { e.preventDefault();
      const name = N.value, v = A.value.trim(), args = name === 'survival_odds' ? { mint: v } : name === 'swap_cost' ? { wallet: v } : name === 'new_launches' ? (v ? { launchpad: v, limit: 10 } : { limit: 10 }) : {};
      O.textContent = 'Running ' + name + '…';
      for (let i = 0; i < 6; i++) {   // swap_cost answers "working" while a new wallet's report is built: ask again
        let r; try { r = await rpc('tools/call', { name, arguments: args }, 3 + i); } catch (x) { O.textContent = 'The server didn\'t answer.'; return; }
        const t = r.result?.content?.[0]?.text || r.error?.message || '(no answer)'; O.textContent = t;
        if (!(name === 'swap_cost' && r.result?.structuredContent?.status === 'working')) break;
        await new Promise(res => setTimeout(res, 8000));
      } });
  };
})();
