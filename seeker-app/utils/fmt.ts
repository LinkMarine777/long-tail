// one price style, as the site's (rowdata.js T7Px.fmt): 4 significant digits, small prices with the zeros counted
const SUB = '₀₁₂₃₄₅₆₇₈₉'
export function px(v?: number | null): string {
  if (v == null || !isFinite(v)) return '—'
  if (v >= 1000) return '$' + Math.round(v).toLocaleString('en-US')
  if (v >= 1) return '$' + v.toFixed(2)
  if (v >= 0.001) return '$' + v.toPrecision(4)
  const s = v.toFixed(20).slice(2),
    z = s.match(/^0*/)![0].length
  return (
    '$0.0' +
    String(z)
      .split('')
      .map((d) => SUB[+d])
      .join('') +
    s.slice(z, z + 4)
  )
}
export function usd(v?: number | null): string {
  if (v == null || !isFinite(v)) return '—'
  const a = Math.abs(v),
    sg = v < 0 ? '-' : ''
  if (a >= 1e9) return sg + '$' + (a / 1e9).toFixed(2) + 'B'
  if (a >= 1e6) return sg + '$' + (a / 1e6).toFixed(2) + 'M'
  if (a >= 1e3) return sg + '$' + (a / 1e3).toFixed(1) + 'K'
  return sg + '$' + a.toFixed(0)
}
export const sol = (v?: number | null, d = 3) => (v == null || !isFinite(v) ? '—' : v.toFixed(d) + ' SOL')
export const pct = (v?: number | null, d = 1) =>
  v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + v.toFixed(d) + '%'
export function ago(t?: number | null): string {
  if (!t) return ''
  const s = Date.now() / 1000 - t
  if (s < 3600) return Math.max(1, Math.round(s / 60)) + 'm'
  if (s < 86400) return Math.round(s / 3600) + 'h'
  return Math.round(s / 86400) + 'd'
}
export const short = (a: string) => a.slice(0, 4) + '…' + a.slice(-4)
