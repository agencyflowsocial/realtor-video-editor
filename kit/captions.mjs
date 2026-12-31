// Groups words into short, even caption lines: 3 to 5 words, similar width, not ending on a weak word like "the".
const WEAK = new Set(['of', 'the', 'to', 'a', 'an', 'if', 'and', 'or', 'in', 'i', 'but', 'so', 'for', 'with', 'my', 'your', 'at', 'on']);
export const norm = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}$%]/gu, '');
const width = ws => ws.reduce((n, w) => n + w.text.replace(/[.,;:]+$/, '').length + 1, -1);

// the best way to split one sentence into lines
function split(ws, { max, chars }) {
  const best = [{ cost: 0, from: -1 }];
  for (let j = 1; j <= ws.length; j++) {
    best[j] = { cost: Infinity };
    for (let i = Math.max(0, j - max); i < j; i++) {
      const g = ws.slice(i, j), wide = width(g); if (wide > chars && g.length > 1) continue;
      const last = g.at(-1), end = j === ws.length;
      const cost = best[i].cost + 1 + (g.length === 1 ? 5 : g.length === 2 ? 1.5 : 0) + (!end && WEAK.has(norm(last.text)) ? 4 : 0) - (!end && /,$/.test(last.text) ? 1 : 0) + ((chars - wide) / chars) ** 2;
      if (cost < best[j].cost) best[j] = { cost, from: i };
    }
  }
  const out = []; for (let j = ws.length; j > 0; j = best[j].from) out.unshift(ws.slice(best[j].from, j));
  return out;
}
export function group(words, { max = 5, chars = 22, duration = Infinity } = {}) {
  const sentences = [[]];
  words.forEach((w, i) => { sentences.at(-1).push(w); const n = words[i + 1]; if (n && (/[.?!]$/.test(w.text) || n.start - w.end > 0.6)) sentences.push([]); });
  const groups = sentences.filter(s => s.length).flatMap(s => split(s, { max, chars }));
  return groups.map((g, i) => { const n = groups[i + 1], last = g.at(-1).end; return { words: g, start: g[0].start, end: Math.min(n && n[0].start - last < 0.5 ? n[0].start : last + 0.35, duration) }; });
}
