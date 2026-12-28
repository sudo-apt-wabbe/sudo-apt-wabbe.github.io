// Progresso da jornada, um por lado: quantos km cada corrida já rendeu. Aqui só ficam as contas e a gravação; a tela é de corrida.js.
export const META = 745, BASE = 37;
const GANHO = [1.25, 1.1, 1, .85, .85, .7], obj = (o) => o && typeof o === "object" && !Array.isArray(o) ? o : null;
export const rende = (lugar) => Math.round(BASE * GANHO[Math.min(lugar, 6) - 1]);
export function criarProgresso(guarda) {
  const andou = (p) => Math.min(META, Object.values(p.corridas).reduce((a, q) => a + q, 0));
  // estragado, ausente ou de outro tipo: começa do zero. Versão que este jogo não conhece: trava, pra nunca gravar por cima
  function le(lado) { const g = obj(guarda.le("jornada_" + lado, null)), p = { v: 1, lado, corridas: {}, livre: {}, metas: {}, lug: {} }; if (!g || g.v == null) return p; if (g.v !== 1) { p.trava = true; return p; } for (const [n, q] of Object.entries(obj(g.corridas) || {})) if (/^[1-9]\d?$/.test(n) && typeof q === "number" && q > 0) p.corridas[n] = Math.min(rende(1), Math.round(q)); for (const n in obj(g.metas) || {}) if (/^[1-9]\d?$/.test(n) && g.metas[n]) p.metas[n] = 1; const lu = obj(g.lug) || {}; for (const n in p.corridas) p.lug[n] = lu[n] >= 1 && lu[n] <= 6 ? Math.round(lu[n]) : Math.min(4, 1 + Math.max(0, GANHO.findIndex((_, i) => rende(i + 1) <= p.corridas[n]))); p.livre = obj(g.livre) || {}; return p; }
  // primeira vez vale o lugar inteiro; repetir só rende se o lugar for melhor que o guardado, e aí soma 25% da diferença
  function soma(lado, n, lugar, meta) { const p = le(lado), era = p.corridas[n] || 0, vale = rende(lugar), km = era ? Math.max(0, Math.round((vale - era) * .25)) : vale, selo = meta && !p.metas[n]; p.corridas[n] = era + km; p.lug[n] = Math.min(p.lug[n] || 9, lugar); if (meta) p.metas[n] = 1; if (!p.trava) guarda.poe("jornada_" + lado, p); return { km, selo, nova: !era, falta: META - andou(p), trava: p.trava }; }
  return { le, andou, soma };
}
