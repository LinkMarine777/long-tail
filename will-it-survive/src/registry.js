// The Solana Foundation's token registry (tokens.xyz), optional: with TOKENS_API_KEY set, both pages note the coins it flags
// (under a caution / compromised / blocked notice, or sharing a name or ticker with a known coin). Server-side only.
// POST /v2/judge, 40 mints a call. Returns {mint: {v, a, w} | null}. Without a key: null (the pages leave the registry out).
export function registry(env) {
  const key = String(env.TOKENS_API_KEY || '').trim(); if (!key) return null;
  return async mints => {
    const out = {}, M = [...new Set(mints)];
    for (let i = 0; i < M.length; i += 40) {
      const part = M.slice(i, i + 40);
      const r = await fetch('https://api.tokens.xyz/v2/judge', { method: 'POST', headers: { 'x-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({ candidates: part.map(mint => ({ mint })), includeSuppressed: true, limit: 40 }), signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error('tokens.xyz ' + r.status);
      const j = await r.json(), rec = x => ({ v: x.verified === true ? 1 : 0, a: x.advisory?.status ? String(x.advisory.status).toLowerCase() : null,
        w: [...(x.warnings || []), ...(x.suppressedBy || [])].map(v => String(typeof v === 'object' ? (v.code || v.type || v.reason || '') : v)) });
      for (const x of [...(j.results || []), ...(j.suppressed || [])]) if (x?.mint) out[x.mint] = rec(x);
      for (const m of part) if (!(m in out)) out[m] = null;
    }
    return out;
  };
}
