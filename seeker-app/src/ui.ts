// Terminal 7's colours (the site's dark look) and number formats
export const C = {
  bg: "#0a0f1e", panel: "#0e1424", line: "#1d2742", text: "#e8ecf7", dim: "#7a87ab",
  blue: "#3a64ee", green: "#22c55e", red: "#ef4655", amber: "#ffb84a",
};

// one price format, as the site's (4 significant digits, tiny prices with the zeros counted)
export function px(v?: number | null): string {
  if (v == null || !isFinite(v)) return "—";
  if (v >= 1000) return "$" + Math.round(v).toLocaleString("en-US");
  if (v >= 1) return "$" + v.toFixed(2);
  if (v >= 0.001) return "$" + v.toPrecision(4).replace(/0+$/, "");
  const z = Math.floor(-Math.log10(v)) - 1, d = Math.round(v * 10 ** (z + 4));
  const sub = String(z).split("").map((c) => "₀₁₂₃₄₅₆₇₈₉"[+c]).join("");
  return "$0.0" + sub + String(d).replace(/0+$/, "");
}
export function usd(v?: number | null): string {
  if (v == null || !isFinite(v)) return "—";
  const a = Math.abs(v), s = v < 0 ? "-$" : "$";
  if (a >= 1e9) return s + (a / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return s + (a / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return s + (a / 1e3).toFixed(1) + "K";
  return s + a.toFixed(0);
}
export const pct = (v?: number | null) => (v == null || !isFinite(v) ? "—" : (v >= 0 ? "+" : "") + v.toFixed(2) + "%");
export const short = (w: string) => w.slice(0, 4) + "…" + w.slice(-4);
