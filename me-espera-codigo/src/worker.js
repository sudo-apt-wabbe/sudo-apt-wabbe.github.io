// Transforma um pedaço real do mapa (vector tile do OpenStreetMap) em ruas, prédios, postes e semáforos.
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import earcut from "earcut";
import { TS, k, tileW, hash, rng, CLASSES } from "./geo.js";

onmessage = ({ data }) => {
  try { const r = montar(data); postMessage(r, r.transfer); }
  catch (e) { postMessage({ id: data.id, erro: String(e && e.stack || e) }); }
};

class Malha { // acumula vértices com atributos
  constructor(n) { this.p = []; this.a = Array.from({ length: n }, () => []); this.i = []; }
  get n() { return this.p.length / 3; }
}

function montar({ id, x, y, buf, sinais, leve, reg: [seca] }) {
  const vt = new VectorTile(new PbfReader(new Uint8Array(buf)));
  const X0 = tileW(x), Z0 = tileW(y), K = k(Z0 + TS / 2), S = TS * K, rand = rng(hash(x, y)), rd = rng(hash(y, x));
  const lay = (n) => vt.layers[n], ext = (lay("transportation") || { extent: 4096 }).extent, esc = S / ext;
  const each = (n, f) => { const l = lay(n); if (l) for (let i = 0; i < l.length; i++) f(l.feature(i)); };

  // ---------- 1. ruas ----------
  const linhas = [];
  each("transportation", (f) => {
    if (f.type !== 2) return; const p = f.properties, c = CLASSES[p.class]; if (!c) return;
    if (p.brunnel === "tunnel" && p.class === "service") return;
    if (p.access === "no" || p.service === "parking_aisle") return;
    const one = +p.oneway || 0;
    for (const l of f.loadGeometry()) {
      let pts = l.map((q) => [q.x * esc, q.y * esc]); if (one === -1) pts.reverse();
      for (const c2 of recortar(pts, S)) if (comp(c2) > .4)
        linhas.push({ pts: c2, cls: p.class, one: one ? 1 : 0, nivel: p.brunnel === "bridge" ? 1 : p.brunnel === "tunnel" ? -1 : 0, ramp: +p.ramp || 0, terra: p.surface === "unpaved" || p.class === "track" });
    }
  });
  // cruzamentos: corta as linhas onde elas se tocam
  const C = 40, grade = new Map(), segs = [];
  linhas.forEach((l, li) => { l.cortes = []; l.ac = [0]; for (let i = 1; i < l.pts.length; i++) {
    const a = l.pts[i - 1], b = l.pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); l.ac.push(l.ac[i - 1] + d); if (d < .01) continue;
    const s = { li, i, a, b, d }; const n = segs.push(s) - 1;
    for (let gx = Math.floor((Math.min(a[0], b[0]) - 1) / C); gx <= Math.floor((Math.max(a[0], b[0]) + 1) / C); gx++)
      for (let gy = Math.floor((Math.min(a[1], b[1]) - 1) / C); gy <= Math.floor((Math.max(a[1], b[1]) + 1) / C); gy++) {
        const key = gx * 100003 + gy; let g = grade.get(key); if (!g) grade.set(key, g = []); g.push(n); }
  } });
  const visto = new Set();
  for (const g of grade.values()) for (let m = 0; m < g.length; m++) for (let n = m + 1; n < g.length; n++) {
    const A = segs[g[m]], B = segs[g[n]]; if (A.li === B.li) continue;
    const key = g[m] < g[n] ? g[m] * 1e6 + g[n] : g[n] * 1e6 + g[m]; if (visto.has(key)) continue; visto.add(key);
    const la = linhas[A.li], lb = linhas[B.li]; let tocou = false;
    for (const [q, S1, T, l1, l2] of [[A.a, A, B, la, lb], [A.b, A, B, la, lb], [B.a, B, A, lb, la], [B.b, B, A, lb, la]]) {
      const ponta = q === l1.pts[0] || q === l1.pts[l1.pts.length - 1]; if (la.nivel !== lb.nivel && !ponta) continue;
      const t = ((q[0] - T.a[0]) * (T.b[0] - T.a[0]) + (q[1] - T.a[1]) * (T.b[1] - T.a[1])) / (T.d * T.d); if (t < -.02 || t > 1.02) continue;
      const px = T.a[0] + t * (T.b[0] - T.a[0]), py = T.a[1] + t * (T.b[1] - T.a[1]); if (Math.hypot(px - q[0], py - q[1]) > 1.1) continue;
      tocou = true; l2.cortes.push([l2.ac[T.i - 1] + Math.min(1, Math.max(0, t)) * T.d, q]);
      l1.cortes.push([l1.ac[S1.i - (q === S1.a ? 1 : 0)], q]);
    }
    if (tocou || la.nivel !== lb.nivel) continue;
    const r1x = A.b[0] - A.a[0], r1y = A.b[1] - A.a[1], r2x = B.b[0] - B.a[0], r2y = B.b[1] - B.a[1], den = r1x * r2y - r1y * r2x; if (Math.abs(den) < 1e-9) continue;
    const t = ((B.a[0] - A.a[0]) * r2y - (B.a[1] - A.a[1]) * r2x) / den, u = ((B.a[0] - A.a[0]) * r1y - (B.a[1] - A.a[1]) * r1x) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) continue; const q = [A.a[0] + t * r1x, A.a[1] + t * r1y];
    la.cortes.push([la.ac[A.i - 1] + t * A.d, q]); lb.cortes.push([lb.ac[B.i - 1] + u * B.d, q]);
  }
  // nós e trechos
  const nos = [], ng = new Map(), E = [];
  const no = (q) => { const cx = Math.round(q[0] / 1.5), cy = Math.round(q[1] / 1.5);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const i of ng.get((cx + a) * 100003 + cy + b) || []) if (Math.hypot(nos[i].x - q[0], nos[i].z - q[1]) < 1.3) return i;
    const i = nos.push({ x: q[0], z: q[1], e: [], r: 0 }) - 1, key = cx * 100003 + cy; ng.has(key) ? ng.get(key).push(i) : ng.set(key, [i]); return i; };
  const duplicado = new Set();
  for (const l of linhas) {
    const L = l.ac[l.ac.length - 1]; l.cortes.push([0, l.pts[0]], [L, l.pts[l.pts.length - 1]]); l.cortes.sort((a, b) => a[0] - b[0]);
    let ant = l.cortes[0];
    for (const c of l.cortes) { if (c[0] - ant[0] < .6) continue;
      const pts = [ant[1]]; for (let i = 0; i < l.pts.length; i++) if (l.ac[i] > ant[0] + .05 && l.ac[i] < c[0] - .05) pts.push(l.pts[i]); pts.push(c[1]);
      const a = no(ant[1]), b = no(c[1]); ant = c; if (a === b) continue;
      pts[0] = [nos[a].x, nos[a].z]; pts[pts.length - 1] = [nos[b].x, nos[b].z]; for (let i = pts.length - 2; i > 0; i--) if (Math.hypot(pts[i][0] - pts[i + 1][0], pts[i][1] - pts[i + 1][1]) < .3 || Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]) < .3) pts.splice(i, 1);
      const len = comp(pts), dk = Math.min(a, b) + "_" + Math.max(a, b) + "_" + Math.round(len / 3); if (duplicado.has(dk)) continue; duplicado.add(dk);
      const cl = CLASSES[l.cls], w = (l.one ? cl[1] : cl[0]) * (l.ramp ? .72 : 1);
      const e = { a, b, pts, len, cls: l.cls, one: l.one, w, lim: l.ramp ? 50 : cl[2], pri: cl[3], ramp: l.ramp, terra: l.terra, nivel: l.nivel, faixas: l.terra || cl[3] < 3 ? 1 : l.one ? Math.max(1, Math.round(w / 3.4)) : w >= 12 ? 4 : 2, nome: "" };
      const i = E.push(e) - 1; nos[a].e.push(i); nos[b].e.push(i); }
  }
  // nomes
  const nomes = []; each("transportation_name", (f) => { if (f.type !== 2) return; const p = f.properties, nm = p.name || p.ref; if (!nm) return;
    for (const l of f.loadGeometry()) for (let i = 1; i < l.length; i++) nomes.push([l[i - 1].x * esc, l[i - 1].y * esc, l[i].x * esc, l[i].y * esc, p.name ? (p.ref ? p.ref.split(";")[0] + " " : "") + p.name : nm]); });
  const ngN = new Map(); nomes.forEach((s, i) => { for (let gx = Math.floor((Math.min(s[0], s[2]) - 4) / 60); gx <= Math.floor((Math.max(s[0], s[2]) + 4) / 60); gx++) for (let gy = Math.floor((Math.min(s[1], s[3]) - 4) / 60); gy <= Math.floor((Math.max(s[1], s[3]) + 4) / 60); gy++) { const key = gx * 100003 + gy; ngN.has(key) ? ngN.get(key).push(i) : ngN.set(key, [i]); } });
  for (const e of E) { const m = ponto(e.pts, e.len / 2); let best = 4.5;
    for (const i of ngN.get(Math.floor(m.x / 60) * 100003 + Math.floor(m.z / 60)) || []) { const s = nomes[i], d = distSeg(m.x, m.z, s); if (d < best) { const an = Math.atan2(s[3] - s[1], s[2] - s[0]) - Math.atan2(m.dz, m.dx); if (Math.abs(Math.cos(an)) > .8) { best = d; e.nome = s[4]; } } } }

  // ---------- 2. zona urbana ----------
  const U = 10, dens = new Float32Array(U * U), cel = (x, z) => Math.min(U - 1, Math.max(0, Math.floor(z / S * U))) * U + Math.min(U - 1, Math.max(0, Math.floor(x / S * U)));
  for (const e of E) if (e.pri >= 3 && e.pri <= 6) for (let s = 5; s < e.len; s += 10) { const p = ponto(e.pts, s); dens[cel(p.x, p.z)] += 10; }
  const urb = (x, z) => dens[cel(x, z)] > 420;

  // ---------- 3. semáforos ----------
  for (const n of nos) if (n.e.length >= 3) n.r = Math.min(14, Math.max(...n.e.map((i) => E[i].w)) / 2 + .8);
  const rumo = (e, n) => { const p = e.a === n ? ponto(e.pts, Math.min(8, e.len)) : ponto(e.pts, Math.max(0, e.len - 8)), o = nos[n]; return Math.atan2(p.z - o.z, p.x - o.x); };
  const cand = [];
  nos.forEach((n, i) => { const m = n.e.filter((j) => E[j].pri >= 4 && E[j].pri <= 7 && !E[j].ramp && !E[j].nivel); if (m.length < 3 || !m.some((j) => E[j].pri >= 5)) return;
    const base = rumo(E[m.reduce((a, b) => E[b].pri > E[a].pri ? b : a)], i); if (!m.some((j) => Math.abs(Math.sin(rumo(E[j], i) - base)) > .6)) return; cand.push([i, base]); });
  let tl = [];
  if (sinais && sinais.length) { // posições reais do OSM
    const us = new Set(); for (const [sx, sz] of sinais) { const px = (sx - X0) * K, pz = (sz - Z0) * K; let b = -1, bd = 32; nos.forEach((n, i) => { if (n.e.length < 3) return; const d = Math.hypot(n.x - px, n.z - pz); if (d < bd) { bd = d; b = i; } });
      if (b >= 0 && !us.has(b)) { us.add(b); tl.push([b, rumo(E[nos[b].e.reduce((a, c) => E[c].pri > E[a].pri ? c : a)], b)]); } }
  } else { for (const c of cand) { const n = nos[c[0]]; const perto = tl.find((t) => Math.hypot(nos[t[0]].x - n.x, nos[t[0]].z - n.z) < 90); if (!perto || Math.hypot(nos[perto[0]].x - n.x, nos[perto[0]].z - n.z) < 36) tl.push(c); } }
  const grupos = [];
  for (const [i, base] of tl) { const n = nos[i]; let g = grupos.find((g) => Math.hypot(g.x - n.x, g.z - n.z) < 40); if (!g) grupos.push(g = { x: n.x, z: n.z, base, off: hash(Math.round((X0 + n.x / K) / 60), Math.round((Z0 + n.z / K) / 60)) * 30 }); n.sinal = { base: g.base, off: g.off }; }

  // ---------- 4. malha das ruas ----------
  const rua = new Malha(3), calc = new Malha(2), mur = new Malha(1), postes = [], arv = [], fios = [], placas = [], obj = [], mato = [];
  // espécies: 0 copa larga, 1 palmeira, 2 ipê, 3 mata, 4 arbusto (ver arvores.js)
  const planta = (x, z, s, r, esp) => arv.push(x, z, s, r, esp), mata = () => { const r = rd(), m = (a, b) => r < a + (b - a) * seca; return m(.6, .08) ? 3 : m(.78, .28) ? 0 : m(.87, .32) ? 1 : m(.92, .4) ? 2 : 4; }, daRua = (e) => { const b = hash(Math.round(e.len * 7), e.cls.length * 31 + Math.round(e.w * 10)), r = rd(); return b < .3 && r < .6 ? 1 : b > .8 && r < .4 ? 2 : r < .84 ? 0 : r < .94 ? 3 : 2; };
  const fita = (M, pts, h, y, at) => { const n0 = M.n; let ac = 0; for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let d1x = p[0] - a[0], d1z = p[1] - a[1], d2x = b[0] - p[0], d2z = b[1] - p[1]; const l1 = Math.hypot(d1x, d1z), l2 = Math.hypot(d2x, d2z); if (i) ac += l1;
      if (l1 > .001) { d1x /= l1; d1z /= l1; } else if (l2 > .001) { d1x = d2x / l2; d1z = d2z / l2; } else { d1x = 1; d1z = 0; } if (l2 > .001) { d2x /= l2; d2z /= l2; } else { d2x = d1x; d2z = d1z; }
      let nx = -(d1z + d2z), nz = d1x + d2x; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; const mi = Math.min(1.8, 1 / Math.max(.4, nx * -d1z + nz * d1x)) * h;
      M.p.push(p[0] - nx * mi, y, p[1] - nz * mi, p[0] + nx * mi, y, p[1] + nz * mi); at(M, ac, -h); at(M, ac, h);
      if (i) { const q = n0 + i * 2; M.i.push(q - 2, q - 1, q, q, q - 1, q + 1); } } };
  const disco = (M, n, r, at) => { const c = M.n; M.p.push(n.x, 0, n.z); at(M); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; M.p.push(n.x + Math.cos(a) * r, 0, n.z + Math.sin(a) * r); at(M); M.i.push(c, c + 1 + (i + 1) % 14, c + 1 + i); } };
  const liso = (M) => { M.a[0].push(0, 0); M.a[1].push(99, 0, 0, 0); M.a[2].push(0, 0); };
  const ordem = E.map((_, i) => i).sort((a, b) => E[a].pri - E[b].pri);
  for (const i of ordem) { const e = E[i], m = ponto(e.pts, e.len / 2); e.urb = urb(m.x, m.z) && e.pri >= 3 && e.pri <= 6 && !e.nivel; e.via = e.pri >= 7 && !e.ramp; e.cid = urb(m.x, m.z) && e.pri === 7 && !e.nivel;
    if (e.urb) fita(calc, e.pts, e.w / 2 + 2.3, 0, (M, s, u) => { M.a[0].push(u, s); M.a[1].push(e.w / 2, nos[e.a].r); }); }
  for (const n of nos) if (n.e.length > 1 && n.e.some((i) => E[i].urb)) disco(calc, n, Math.max(...n.e.map((i) => E[i].w)) / 2 + 2.2, (M) => { M.a[0].push(1, 1); M.a[1].push(99, 0); });
  for (const n of nos) if (n.e.length > 1) disco(rua, n, Math.max(...n.e.map((i) => E[i].w)) / 2 - .02, liso);
  for (const i of ordem) { const e = E[i], ra = nos[e.a].r, rb = nos[e.b].r, tipo = e.terra ? 5 : e.pri < 3 ? 0 : e.one ? (e.pri >= 7 ? 4 : 3) : e.faixas >= 4 ? 2 : 1;
    const fx = (nos[e.a].sinal && e.len > 24 ? 1 : 0) + (nos[e.b].sinal && e.len > 24 ? 2 : 0);
    fita(rua, e.pts, e.w / 2, 0, (M, s, u) => { M.a[0].push(u, s); M.a[1].push(e.w / 2, tipo + (e.urb ? 10 : 0), ra, rb); M.a[2].push(e.len, fx); }); }

  // ---------- 5. ocupação e prédios ----------
  const G = 3, N = Math.ceil(S / G), oc = new Uint8Array(N * N), marca = (x, z, v) => { const a = Math.floor(x / G), b = Math.floor(z / G); if (a >= 0 && b >= 0 && a < N && b < N && oc[b * N + a] < v) oc[b * N + a] = v; }, livre = (x, z) => { const a = Math.floor(x / G), b = Math.floor(z / G); return a >= 0 && b >= 0 && a < N && b < N && !oc[b * N + a]; };
  for (const e of E) { const h = e.w / 2 + (e.urb ? 1.9 : 1.2); for (let s = 0; s <= e.len; s += 2) { const p = ponto(e.pts, s); for (let u = -h; u <= h; u += 1.5) marca(p.x - p.dz * u, p.z + p.dx * u, 1); } }
  const agua = new Malha(0), verde = new Malha(1);
  const poli = (f, cb) => { const aneis = f.loadGeometry().map((r) => r.map((q) => [q.x * esc, q.y * esc])); let at = null; const out = []; for (const r of aneis) { const ar = area(r); if (Math.abs(ar) < 1) continue; if (ar > 0) { if (at) out.push(at); at = [r]; } else if (at) at.push(r); } if (at) out.push(at); out.forEach(cb); };
  const chao = (M, P, at) => { const fl = [], ho = []; P.forEach((r, i) => { if (i) ho.push(fl.length / 2); r.forEach((q) => fl.push(q[0], q[1])); }); const t = earcut(fl, ho), b = M.n; for (let i = 0; i < fl.length; i += 2) { M.p.push(fl[i], 0, fl[i + 1]); at && at(M); } for (let i = 0; i < t.length; i += 3) M.i.push(b + t[i], b + t[i + 2], b + t[i + 1]); };
  const varre = (P, v, m = marca) => { const r = P[0]; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of r) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); } for (let z = Math.max(0, c); z <= Math.min(S, d); z += G) for (let x = Math.max(0, a); x <= Math.min(S, b); x += G) if (dentro(P, x, z)) m(x, z, v); };
  // rios, córregos e valas são só uma linha no mapa: viram uma fita com barranco (a rua é pintada por cima, então a ponte continua inteira)
  each("waterway", (f) => { const p = f.properties, h = { river: 5, canal: 3, stream: 1.3, drain: .8, ditch: .6 }[p.class]; if (f.type !== 2 || !h || p.brunnel === "tunnel") return; for (const l of f.loadGeometry()) for (const c of recortar(l.map((q) => [q.x * esc, q.y * esc]), S)) { const L = comp(c); if (L < 1) continue; if (!leve) fita(verde, c, h + 1 + h * .3, 0, (M) => M.a[0].push(3)); fita(agua, c, h, 0, () => { }); for (let s = 0; s <= L; s += 2) { const q = ponto(c, s); for (let u = -h - 1; u <= h + 1; u += 1.5) marca(q.x - q.dz * u, q.z + q.dx * u, 2); } } });
  // bairro industrial: galpão no lugar de casa
  const uso = new Uint8Array(N * N), ind = (x, z) => uso[Math.floor(z / G) * N + Math.floor(x / G)] === 1; each("landuse", (f) => { if (f.type === 3 && f.properties.class === "industrial") poli(f, (P) => varre(P, 1, (x, z) => { uso[Math.floor(z / G) * N + Math.floor(x / G)] = 1; })); });
  each("landcover", (f) => { if (f.type !== 3) return; const c = f.properties.class, t = c === "wood" ? 1 : c === "grass" ? .55 : c === "sand" ? 2 : c === "wetland" ? 3 : c === "rock" ? 4 : c === "farmland" ? 1.3 : -1; if (t < 0) return; poli(f, (P) => { chao(verde, P, (M) => M.a[0].push(t)); if (t === 1) for (let i = 0, n = Math.min(260, Math.abs(area(P[0])) / 260); i < n && arv.length < 6500; i++) { const q = amostra(P, rand); if (q && livre(q[0], q[1])) planta(q[0], q[1], .8 + rand() * .8, rand(), mata()); } }); });
  each("water", (f) => { if (f.type === 3) poli(f, (P) => { chao(agua, P); varre(P, 2); }); });

  const CH = 4, pred = Array.from({ length: CH * CH }, () => new Malha(3)), tel = Array.from({ length: CH * CH }, () => new Malha(1)), par = [];
  const ck = (x, z) => Math.min(CH - 1, Math.max(0, Math.floor(z / S * CH))) * CH + Math.min(CH - 1, Math.max(0, Math.floor(x / S * CH)));
  const parede = (M, a, b, y0, y1, seed, tipo) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .15) return; const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, q = M.n;
    M.p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]); M.a[0].push(0, y0, L, y0, L, y1, 0, y1); for (let i = 0; i < 4; i++) { M.a[1].push(seed, tipo, y1, L); M.a[2].push(nx, 0, nz); } M.i.push(q, q + 2, q + 1, q, q + 3, q + 2); par.push(a[0], a[1], b[0], b[1]); };
  // telhado inclinado sobre 4 cantos: duas águas com oitão na cor da parede, ou quatro águas. cor: 1 telha de barro, -1 zinco
  const telhado = (g, c, h, sub, sd, tipo, cor, quatro) => { const [c0, c1, c2, c3] = c, W = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]), D = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]), a = [(c1[0] - c0[0]) / W, (c1[1] - c0[1]) / W], b = [(c2[0] - c1[0]) / D, (c2[1] - c1[1]) / D], o = cor > 0 ? .5 : .25, ye = h - o * sub * 2 / W, y1 = h + sub, r = quatro ? Math.min(W, D) * .48 : -o, P = (q, u, v, y) => [q[0] + a[0] * u + b[0] * v, y, q[1] + a[1] * u + b[1] * v], m0 = [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2], m1 = [(c2[0] + c3[0]) / 2, (c2[1] + c3[1]) / 2];
    const t = tel[g], n = t.n; for (const q of [P(c0, -o, -o, ye), P(c1, o, -o, ye), P(c2, o, o, ye), P(c3, -o, o, ye), P(m0, 0, r, y1), P(m1, 0, -r, y1)]) { t.p.push(...q); t.a[0].push(sd, cor); } t.i.push(n + 1, n + 2, n + 5, n + 1, n + 5, n + 4, n + 3, n, n + 4, n + 3, n + 4, n + 5); if (quatro) { t.i.push(n, n + 1, n + 4, n + 2, n + 3, n + 5); return; }
    const M = pred[g]; for (const [p, q, m, s] of [[c0, c1, m0, -1], [c2, c3, m1, 1]]) { const k = M.n; M.p.push(p[0], h, p[1], q[0], h, q[1], m[0], y1, m[1]); M.a[0].push(0, h, W, h, W / 2, y1); for (let i = 0; i < 3; i++) { M.a[1].push(sd, tipo, h, W); M.a[2].push(b[0] * s, 0, b[1] * s); } M.i.push(k, k + 2, k + 1); } };
  const gira = (c) => [c[1], c[2], c[3], c[0]], comprido = (c) => Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) > Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]) ? gira(c) : c;
  const postos = [], fuel = []; each("poi", (f) => { if (f.type === 1 && f.properties.class === "fuel") for (const [q] of f.loadGeometry()) if (q.x > 0 && q.y > 0 && q.x < ext && q.y < ext) fuel.push([q.x * esc, q.y * esc]); });
  const casas = [], casa = (h, r) => { if (leve) return; casas.push(r.length, h); for (const q of r) casas.push(X0 + q[0] / K, Z0 + q[1] / K); }; let nPred = 0; const lim = leve ? 1500 : 4200;
  each("building", (f) => { if (f.type !== 3) return; const p = f.properties; if (p.hide_3d) return; poli(f, (P) => { const ar = Math.abs(area(P[0])), c = P[0][0]; let cx = 0, cz = 0; P[0].forEach((q) => { cx += q[0]; cz += q[1]; }); cx /= P[0].length; cz /= P[0].length;
      if (ar < 8 || cx < 0 || cz < 0 || cx >= S || cz >= S) return; if (ar < 1200 && fuel.some((q) => dentro(P, q[0], q[1]))) return; if (++nPred > lim * 2) return; const gal = ar > 220 && ind(cx, cz);
      const seed = hash(Math.round(X0 + c[0]), Math.round(Z0 + c[1])); let h = +p.render_height || 5, y0 = +p.render_min_height || 0; if (Math.abs(h - 5) < .01) h = gal ? 5.5 + seed * 3 : ar > 700 ? 7 + seed * 3 : 3.1 * (1 + Math.floor(seed * seed * 3.2)) + .5;
      const tipo = h > 13 ? 2 : gal || ar > 900 && seed < .4 ? 3 : ar > 700 ? 1 : seed > .72 ? 1 : 0, g = ck(cx, cz); varre(P, 3); marca(cx, cz, 3);
      for (const r of P) { const s = area(r) > 0 ? 1 : 1; for (let i = 0; i < r.length - 1; i++) s > 0 ? parede(pred[g], r[i + 1], r[i], y0, h, seed, tipo) : 0; }
      casa(h, P[0].slice(0, -1));
      if (!leve && P.length === 1 && P[0].length === 5 && (tipo === 3 ? ar < 6000 : ar < 260 && h < 8 && seed * 7 % 1 < .62)) { const q = comprido(P[0].slice(0, 4).reverse()), W = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); if (W > 3) return telhado(g, q, h, W * (tipo === 3 ? .09 : .2), seed, tipo, tipo === 3 ? -1 : 1, tipo !== 3 && seed * 13 % 1 < .4); }
      const t = tel[g], b0 = t.n; const fl = [], ho = []; P.forEach((r, i) => { if (i) ho.push(fl.length / 2); r.forEach((q) => fl.push(q[0], q[1])); }); const tr = earcut(fl, ho); for (let i = 0; i < fl.length; i += 2) { t.p.push(fl[i], h - (h > 6 ? .5 : 0), fl[i + 1]); t.a[0].push(seed, ar < 260 && h < 8 && seed < .5 ? 1 : 0); } for (let i = 0; i < tr.length; i += 3) t.i.push(b0 + tr[i], b0 + tr[i + 2], b0 + tr[i + 1]); }); });
  const reais = nPred; let extra = 0;
  // Postos de gasolina que existem de verdade: ficam de frente pra rua maior mais perto, só onde cabem. Nada que bate (pilar, bomba, loja, totem) cai em cima de rua nenhuma, nem das de serviço
  const naPista = (x, z, f, min) => { const a = Math.floor(x / C), b = Math.floor(z / C); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const n of grade.get((a + i) * 100003 + b + j) || []) { const g = segs[n], l = linhas[g.li], cl = CLASSES[l.cls]; if (cl[3] >= min && distSeg(x, z, [g.a[0], g.a[1], g.b[0], g.b[1]]) < (l.one ? cl[1] : cl[0]) / 2 + f) return true; } return false; };
  const noPosto = (x, z) => { for (let i = 0; i < postos.length; i += 3) { const c = Math.cos(postos[i + 2]), s = Math.sin(postos[i + 2]), a = (x - postos[i]) * c + (z - postos[i + 1]) * s, b = (z - postos[i + 1]) * c - (x - postos[i]) * s; if (Math.abs(b) < 13 && a > -12 && a < 9.5) return true; } return false; };
  for (const [fx, fz] of fuel) { let m = null; for (let i = 0; i < postos.length; i += 3) if (Math.hypot(postos[i] - fx, postos[i + 1] - fz) < 45) m = 1; if (m) continue; for (const e of E) { if (e.pri < 3 || e.nivel || e.ramp || e.terra) continue; let ac = 0; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), t = Math.min(1, Math.max(0, ((fx - a[0]) * dx + (fz - a[1]) * dz) / (l * l || 1))), d = Math.hypot(a[0] + dx * t - fx, a[1] + dz * t - fz) - e.w / 2; if (d < (m ? m.d : 60)) m = { d, e, s: ac + l * t, l: dx * (fz - a[1]) - dz * (fx - a[0]) > 0 ? 1 : -1 }; ac += l; } } if (!m) continue;
    const { e } = m; acha: for (const l of [m.l, -m.l]) for (const ds of [0, 5, -5, 10, -10, 16, -16, 24, -24, 34, -34]) { const s = m.s + ds; if (s < 0 || s > e.len) continue; const p = ponto(e.pts, s), o = (e.w / 2 + 11.5) * l, x = p.x - p.dz * o, z = p.z + p.dx * o, h = Math.atan2(p.dx * l, -p.dz * l), c = Math.cos(h), sn = Math.sin(h), at = (a, b) => [x + a * c - b * sn, z + a * sn + b * c];
      let ok = true; for (let a = -8.4; a < 10 && ok; a += 2.9) for (let b = -12; b < 13 && ok; b += 3) { const q = at(a, b); if (q[0] < 1 || q[1] < 1 || q[0] > S - 1 || q[1] > S - 1 || oc[Math.floor(q[1] / G) * N + Math.floor(q[0] / G)] > 1 || naPista(q[0], q[1], .6, 3)) ok = false; }
      const pil = [[-4.1, -4.6], [-4.1, 4.6], [1.1, -4.6], [1.1, 4.6], [-8.4, 10.8]], bom = [[-4.1, -1.7], [-4.1, 1.7], [1.1, -1.7], [1.1, 1.7]], lj = [[4.6, 5], [4.6, -5], [8.6, -5], [8.6, 5]]; if (!ok || [...pil, ...bom, ...lj, [4.6, 0], [8.6, 0]].some((q) => naPista(...at(...q), 1.4, 0))) continue;
      postos.push(x, z, h); for (let a = -9; a <= 9; a += 1.5) for (let b = -12; b <= 12; b += 1.5) marca(...at(a, b), 3); for (let i = arv.length - 5; i >= 0; i -= 5) if (noPosto(arv[i], arv[i + 1])) arv.splice(i, 5);
      for (const q of pil) { const w = at(...q); par.push(...w, ...w); } for (const [a, b] of bom) par.push(...at(a, b - .3), ...at(a, b + .3));
      const sd = hash(Math.round(fx), Math.round(fz)), r = lj.map((q) => at(...q)), g = ck(x, z); for (let i = 0; i < 4; i++) parede(pred[g], r[i], r[(i + 1) % 4], 0, 3.5, sd, 1); casa(3.5, r); { const t = tel[g], n = t.n; for (const q of r) { t.p.push(q[0], 3.2, q[1]); t.a[0].push(sd, 0); } t.i.push(n, n + 2, n + 1, n, n + 3, n + 2); }
      const n = calc.n; for (const [a, b] of [[-11.8, -12], [9, -12], [9, 12], [-11.8, 12]]) { const q = at(a, b); calc.p.push(q[0], 0, q[1]); calc.a[0].push(a + 1.5, b); calc.a[1].push(0, -5); } calc.i.push(n, n + 2, n + 1, n, n + 3, n + 2); break acha; } }
  // Onde o OSM não tem prédio desenhado, completa os lotes ao longo da rua
  for (const e of E) { if (!e.urb && !e.cid || e.len < 14 || extra > lim) continue; const av = e.cid || e.pri >= 6; for (const lado of [-1, 1]) { let s = nos[e.a].r + 2; while (s < e.len - nos[e.b].r - 7 && extra < lim) {
      const ml = ponto(e.pts, Math.min(e.len, s + 8)), gi = ind(ml.x - ml.dz * lado * (e.w / 2 + 12), ml.z + ml.dx * lado * (e.w / 2 + 12)), gr = av && rand() < .55 || gi, f = gr ? 14 + rand() * 12 : 7 + rand() * 6, d = gr ? 13 + rand() * 7 : 9 + rand() * 6, rec = e.w / 2 + 2.5 + (e.cid ? 7.5 : 0) + (e.pri > 4 ? 0 : rand() * 2.2), p = ponto(e.pts, s + f / 2), rx = -p.dz * lado, rz = p.dx * lado; s += f + (rand() < .2 ? 3 : .25);
      const at = (u, v) => [p.x + p.dx * u + rx * (rec + v), p.z + p.dz * u + rz * (rec + v)]; let ok = rand() > .05; for (let u = -1; u <= 1 && ok; u++) for (let v = 0; v <= 3 && ok; v++) { const q = at(u * f / 2 * .92, .8 + v / 3 * (d - 1)); if (!livre(q[0], q[1])) ok = false; } if (!ok) continue; extra++;
      const seed = rand(), an = gi ? 2 : gr ? 5 + Math.floor(rand() * rand() * 13) : seed < .5 ? 1 : seed < .86 ? 2 : seed < .96 || e.pri < 4 ? 3 : 5 + Math.floor(rand() * 6), h = an * 3 + .4, tipo = gi ? 3 : an > 4 ? 2 : e.pri >= 4 && rand() < .75 || rand() < .1 ? 1 : 0, c = [at(-f / 2, 0), at(f / 2, 0), at(f / 2, d), at(-f / 2, d)]; if (lado > 0) c.reverse(); casa(h, c); const g = ck(p.x, p.z), sd = rand();
      for (let i = 0; i < 4; i++) parede(pred[g], c[i], c[(i + 1) % 4], 0, h, sd, tipo);
      for (let u = -f / 2; u <= f / 2; u += 1.5) for (let v = 0; v <= d; v += 1.5) { const q = at(u, v); marca(q[0], q[1], 3); }
      const t = tel[g], b = t.n; if (gi) telhado(g, comprido(c), h, Math.min(f, d) * .09, sd, 3, -1); else if (an < 3 && seed * 7 % 1 < .62) { const v = sd * 11 % 1; telhado(g, v < .45 ? c : gira(c), h, (v < .45 ? f : d) * .2, sd, tipo, 1, v > .72); }
      else { for (const q of c) { t.p.push(q[0], h - .45, q[1]); t.a[0].push(sd, 0); } t.i.push(b, b + 2, b + 1, b, b + 3, b + 2); if (sd > .6 && an < 5) { const q = at(f * .2, d * .6); postes.push(q[0], q[1], h, 9); } } } } }

  // muretas e placas de curva nas vias expressas; canteiro à esquerda nas avenidas de mão única
  const outra = (x, z, ei) => { for (const n of grade.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) { const g = segs[n], l = linhas[g.li], cl = CLASSES[l.cls], w = (l.one ? cl[1] : cl[0]) * (l.ramp ? .72 : 1); if (distSeg(x, z, [g.a[0], g.a[1], g.b[0], g.b[1]]) < w / 2 + .35) return true; } return false; };
  for (const e of E) { if (e.nivel < 0 || e.terra || e.ramp || !(e.pri >= 7 || e.pri === 6 && e.one)) continue; const ra = nos[e.a].r + (nos[e.a].r ? 4 : 0), rb = nos[e.b].r + (nos[e.b].r ? 4 : 0);
    for (const l of e.pri >= 7 ? [-1, 1] : [-1]) { let ant = null, cab = 0; for (let s = ra; s <= e.len - rb + .01; s = s + 4 > e.len - rb && s < e.len - rb - .5 ? e.len - rb : s + 4) { const p = ponto(e.pts, s), o = (e.w / 2 + .62) * l, x = p.x - p.dz * o, z = p.z + p.dx * o; if (outra(x, z) || noPosto(x, z)) { ant = null; continue; }
        const nx = -p.dz * l, nz = p.dx * l, perfil = [[-.3, 0], [-.24, .22], [-.11, .42], [-.08, .86], [.08, .86], [.11, .42], [.24, .22], [.3, 0]].map(([a, h]) => [x + nx * a, h, z + nz * a]);
        if (ant) { for (let i = 0; i < 7; i++) { const q = mur.n; for (const v of [ant.f[i], ant.f[i + 1], perfil[i + 1], perfil[i]]) mur.p.push(v[0], v[1], v[2]); const h0 = perfil[i][1], h1 = perfil[i + 1][1]; mur.a[0].push(ant.s, h0, ant.s, h1, s, h1, s, h0); mur.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } par.push(ant.x - nx * .3, ant.z - nz * .3, x - nx * .3, z - nz * .3); }
        ant = { x, z, s, f: perfil };
        const p2 = ponto(e.pts, Math.min(e.len, s + 22)), g = Math.atan2(p.dx * p2.dz - p.dz * p2.dx, p.dx * p2.dx + p.dz * p2.dz); if (Math.abs(g) > .1 && Math.sign(g) === -l && s - cab > 11.9) { cab = s; placas.push(x, z, Math.atan2(p.dx, -p.dz), g > 0 ? 1 : -1); } } } }

  // ---------- 6. postes, fios, árvores ----------
  const ocupa = (e, l, s, r) => (e.oc ||= []).push([l, s - r, s + r]), vago = (e, l, s, r) => !(e.oc || []).some((o) => o[0] === l && s + r > o[1] && s - r < o[2]);
  for (const e of E) { if (!(e.cid || e.pri === 6 && !e.nivel)) continue; for (const l of [-1, 1]) for (let s = nos[e.a].r + 6; s < e.len - nos[e.b].r - 4; s += 17 + rand() * 16) { const p = ponto(e.pts, s), o = (e.w / 2 + (e.cid ? 4 : 1.7)) * l, x = p.x - p.dz * o, z = p.z + p.dx * o; if (!outra(x, z) && !(oc[Math.floor(z / G) * N + Math.floor(x / G)] > 1)) planta(x, z, .8 + rand() * .5, rand(), daRua(e)); } }
  for (const e of E) { if (e.nivel || e.pri < 3) continue; if (e.urb) { let ant = null; for (let s = nos[e.a].r + 5; s < e.len - 3; s += 32) { const p = ponto(e.pts, s), o = e.w / 2 + .55, x = p.x - p.dz * o, z = p.z + p.dx * o; if (nos[e.b].r && e.len - s < nos[e.b].r + 1) break; if (oc[Math.floor(z / G) * N + Math.floor(x / G)] === 3) { ant = null; continue; } postes.push(x, z, Math.atan2(p.dz, -p.dx) + Math.PI, 0); ocupa(e, 1, s, .5); if (rd() < .22) obj.push(x, z, Math.atan2(p.dz, -p.dx) + Math.PI, 5, 0); if (ant && Math.hypot(ant[0] - x, ant[1] - z) < 45) fios.push(ant[0], ant[1], x, z); ant = [x, z];
        if (rand() < .3) { const q = [p.x + p.dz * (o + .5) + p.dx * 9, p.z - p.dx * (o + .5) + p.dz * 9]; { const s2 = .5 + rand() * .35, r2 = rand(); if (!(oc[Math.floor(q[1] / G) * N + Math.floor(q[0] / G)] === 3)) { planta(q[0], q[1], s2, r2, rd() < .7 ? 0 : 2); ocupa(e, 1, s + 9, 1.2); } } } } }
    else for (let s = 4; s < e.len; s += e.pri > 5 ? 9 : 14) { const p = ponto(e.pts, s); for (const l of [-1, 1]) { if (arv.length > 6500 || rand() < .35) continue; const o = e.w / 2 + 5 + rand() ** 2 * 80, x = p.x - p.dz * o * l, z = p.z + p.dx * o * l; if (livre(x, z)) planta(x, z, .6 + rand() * 1.1, rand(), mata()); } } }

  // ---------- 7. detalhes da rua: meio-fio, carros estacionados, placas, objetos na calçada, capim ----------
  const meio = Array.from({ length: CH * CH }, () => new Malha(1)), beira = (e, l, s, o) => { const p = ponto(e.pts, s), u = (e.w / 2 + o) * l; return { x: p.x - p.dz * u, z: p.z + p.dx * u, h: Math.atan2(p.dx * l, -p.dz * l), dx: p.dx, dz: p.dz }; }, predio = (x, z) => oc[Math.floor(z / G) * N + Math.floor(x / G)] === 3;
  const poeObj = (e, l, s, o, tipo, r, v = 0) => { if (s < nos[e.a].r + 3 || s > e.len - nos[e.b].r - 3 || !vago(e, l, s, r)) return false; const q = beira(e, l, s, o); if (predio(q.x, q.z) || outra(q.x, q.z) || noPosto(q.x, q.z)) return false; ocupa(e, l, s, r); obj.push(q.x, q.z, q.h, tipo, v); return true; };
  let nCar = 0; const LIMS = [30, 40, 50, 60, 90, 110];
  for (const e of E) { if (e.nivel || e.terra || e.ramp) continue; const ra = nos[e.a].r, rb = nos[e.b].r;
    if (e.pri >= 4 && e.len > 90) for (const l of e.one ? [1] : [1, -1]) { const v = LIMS.indexOf(LIMS.reduce((a, b) => Math.abs(b - e.lim) < Math.abs(a - e.lim) ? b : a)); if (rd() < .6) poeObj(e, l, l > 0 ? ra + 16 : e.len - rb - 16, e.pri >= 7 ? 1.35 : .4, 6, .5, 1 + v); }
    if (!e.urb) continue;
    // PARE onde a rua menor encontra uma maior sem semáforo
    if (e.pri === 3 && e.len > 25) for (const l of e.one ? [1] : [1, -1]) { const n = nos[l > 0 ? e.b : e.a]; if (!n.sinal && n.e.length > 2 && n.e.some((i) => E[i].pri >= 4)) poeObj(e, l, l > 0 ? e.len - rb - 3.2 : ra + 3.2, .4, 6, .5, 0); }
    for (const l of [-1, 1]) {
      if (e.pri >= 4 && e.len > 80) { if (rd() < .45) poeObj(e, l, ra + 12 + rd() * (e.len - ra - rb - 24), 1.45, 1, 2.8); if (rd() < .35) poeObj(e, l, ra + 6 + rd() * (e.len - ra - rb - 12), 1.1, 0, .7); }
      for (let s = ra + 7 + rd() * 25; s < e.len - rb - 5; s += 34 + rd() * 50) { const r = rd(); poeObj(e, l, s, .55, r < .5 ? 2 : r < .93 ? 3 : 4, r < .93 ? .8 : 2.2); }
      if (e.w >= 6.8 && e.pri < 7) for (let s = ra + 9; s < e.len - rb - 9 && nCar < 700; s += 5.6) { if (rd() > (e.pri === 6 ? .08 : e.pri > 3 ? .2 : .26) || !vago(e, l, s, 2.5)) continue; const q = beira(e, l, s, .42); if (outra(q.x - q.dz * l * .4, q.z + q.dx * l * .4) || noPosto(q.x, q.z) || predio(q.x, q.z) || predio(q.x - q.dz * l, q.z + q.dx * l)) continue; nCar++; ocupa(e, l, s, 2.5); obj.push(q.x, q.z, q.h + (rd() - .5) * .07, 7, rd());
        const c = [[-2.1, -.8], [2.1, -.8], [2.1, .8], [-2.1, .8]].map(([a, b]) => [q.x + q.dx * a - q.dz * b, q.z + q.dz * a + q.dx * b]); for (let i = 0; i < 4; i++) par.push(...c[i], ...c[(i + 1) % 4]); }
      // meio-fio com relevo: face pra rua e topo que desce até a calçada
      let ant = null; const caiado = hash(Math.round(e.len * 13), Math.round(e.pts[0][0])) < .42 ? 1 : 0; for (let s = ra + .6, fim = e.len - rb - .6, i = 0; s <= fim + .01 && fim > 3; s = s < fim - .5 && s + 7 > fim ? fim : s + 7) { const t = beira(e, l, s, .55); if (outra(t.x, t.z) || noPosto(t.x, t.z)) { ant = null; continue; } const f = [[0, 0], [.03, .13], [.6, 0]].map(([o, y]) => { const q = beira(e, l, s, o); return [q.x, y, q.z]; }), M = meio[ck(t.x, t.z)]; if (ant) for (i = 0; i < 2; i++) { const q = M.n; for (const v of [ant.f[i], ant.f[i + 1], f[i + 1], f[i]]) M.p.push(...v); M.a[0].push(ant.s, i, caiado, ant.s, i + 1, caiado, s, i + 1, caiado, s, i, caiado); M.i.push(q, q + 1, q + 2, q, q + 2, q + 3); } ant = { f, s }; } } }
  if (!leve) for (const e of E) { if (e.urb || e.nivel || e.pri < 3) continue; const p0 = e.cid ? .3 : .9; for (const l of [-1, 1]) for (let s = 1; s < e.len && mato.length < 90000; s += 1.1) { if (rd() > p0) continue; const q = beira(e, l, s + rd(), (e.pri >= 7 ? 1.3 : .5) + rd() ** 2 * 7); if (livre(q.x, q.z)) mato.push(q.x, q.z, .28 + rd() ** 2 * .6, rd()); } }

  // placas de beira de estrada (lanche, borracharia, avisos), depois da mureta e fora de qualquer rua. Sorteio por hash: não mexe no resto do mapa. O nível leve não tem
  const avisos = []; if (!leve) for (const e of E) { if (e.nivel || e.terra || e.ramp || e.urb || e.pri < 5) continue; for (const l of e.one ? [1] : [1, -1]) for (let s = hash(Math.round(e.pts[0][0] * 9) + l, Math.round(e.pts[0][1] * 9)) * 420; s < e.len - nos[e.b].r - 12; s += 420) { if (s < nos[e.a].r + 12) continue; const q = beira(e, l, s, 4.4), c = Math.cos(q.h), n = Math.sin(q.h); if ([-1.5, 0, 1.5].some((a) => { const x = q.x + a * c, z = q.z + a * n; return x < 0 || z < 0 || x > S || z > S || oc[Math.floor(z / G) * N + Math.floor(x / G)] > 1 || naPista(x, z, 1, 0) || noPosto(x, z); })) continue; let ok = true; for (let i = 0; i < arv.length && ok; i += 5) ok = Math.hypot(arv[i] - q.x, arv[i + 1] - q.z) > 3.5; if (!ok) continue; avisos.push(q.x, q.z, q.h); for (const a of [-1.2, 1.2]) par.push(q.x + a * c, q.z + a * n, q.x + a * c, q.z + a * n); } }

  // postes e troncos são um ponto na lista de paredes; os que caem em cima de outra rua ficam só no desenho
  for (let i = 0; i < postes.length; i += 4) if (postes[i + 3] !== 9 && !outra(postes[i], postes[i + 1])) par.push(postes[i], postes[i + 1], postes[i], postes[i + 1]);
  for (let i = 0; i < arv.length; i += 5) if (arv[i + 4] !== 4 && !outra(arv[i], arv[i + 1])) par.push(arv[i], arv[i + 1], arv[i], arv[i + 1]);
  // fundo do ponto de ônibus e caçamba de entulho
  for (let i = 0; i < obj.length; i += 5) { const [x, z, h, t] = obj.slice(i, i + 4), c = t === 1 ? [[.55, -1.7], [.55, 1.7]] : t === 4 ? [[-.8, -1.6], [.8, -1.6], [.8, 1.6], [-.8, 1.6]] : null; if (!c) continue; const q = c.map(([a, b]) => [x + a * Math.cos(h) - b * Math.sin(h), z + a * Math.sin(h) + b * Math.cos(h)]); for (let n = 0; n < (t === 1 ? 1 : 4); n++) par.push(...q[n], ...q[(n + 1) % q.length]); }
  // grade de colisão das paredes
  const CG = 32, CN = Math.ceil(S / CG) + 1, lst = new Map(); for (let i = 0; i < par.length; i += 4) for (let a = Math.floor((Math.min(par[i], par[i + 2]) - 2) / CG); a <= Math.floor((Math.max(par[i], par[i + 2]) + 2) / CG); a++) for (let b = Math.floor((Math.min(par[i + 1], par[i + 3]) - 2) / CG); b <= Math.floor((Math.max(par[i + 1], par[i + 3]) + 2) / CG); b++) { const key = b * CN + a; lst.has(key) ? lst.get(key).push(i) : lst.set(key, [i]); }
  const lugares = []; each("place", (f) => { const g = f.loadGeometry()[0][0]; lugares.push({ x: X0 + g.x * esc / K, z: Z0 + g.y * esc / K, cls: f.properties.class, nome: f.properties.name }); });

  const tr = []; const F = (a) => { const r = new Float32Array(a); tr.push(r.buffer); return r; }, I = (a) => { const r = new Uint32Array(a); tr.push(r.buffer); return r; };
  const sai = (M) => ({ p: F(M.p), i: I(M.i), a: M.a.map(F) });
  return { id, x, y, K, S, rua: sai(rua), calc: sai(calc), mur: sai(mur), placas: F(placas), agua: sai(agua), verde: sai(verde), pred: pred.map(sai), tel: tel.map(sai), par: F(par), CN, colis: lst, postes: F(postes), arv: F(arv), obj: F(obj), mato: F(mato), meio: meio.map(sai), fios: F(fios), postos: F(postos), avisos: F(avisos), lugares, casas: new Float64Array(casas), reais, extra,
    nos: nos.map((n) => ({ x: X0 + n.x / K, z: Z0 + n.z / K, r: n.r, sinal: n.sinal, borda: n.x < .5 || n.z < .5 || n.x > S - .5 || n.z > S - .5 })),
    E: E.map((e) => ({ a: e.a, b: e.b, len: e.len, cls: e.cls, one: e.one, w: e.w, lim: e.lim, pri: e.pri, faixas: e.faixas, nome: e.nome, urb: e.urb, terra: e.terra, nivel: e.nivel, pts: e.pts.map((q) => [X0 + q[0] / K, Z0 + q[1] / K]) })), transfer: tr };
}
const comp = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
function ponto(p, s) { for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1], d = Math.hypot(dx, dz) || 1e-6; if (s <= d || i === p.length - 1) { const t = Math.min(1, s / d); return { x: p[i - 1][0] + dx * t, z: p[i - 1][1] + dz * t, dx: dx / d, dz: dz / d }; } s -= d; } }
const distSeg = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z); };
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] * r[i][1] - r[i][0] * r[j][1]); return s / 2; };
const dentro = (P, x, z) => { let c = false; for (const r of P) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function amostra(P, rand) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of P[0]) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); } for (let i = 0; i < 6; i++) { const x = a + rand() * (b - a), z = c + rand() * (d - c); if (dentro(P, x, z)) return [x, z]; } }
function recortar(pts, S) { const out = []; let at = null; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0; let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, x0], [dx, S - x0], [-dy, y0], [dy, S - y0]]) { if (p === 0) { if (q < 0) ok = false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
    if (!ok || t0 >= t1) { if (at) out.push(at); at = null; continue; }
    const a = [x0 + t0 * dx, y0 + t0 * dy], b = [x0 + t1 * dx, y0 + t1 * dy]; if (!at) at = [a]; at.push(b); if (t1 < 1) { out.push(at); at = null; } }
  if (at) out.push(at); return out; }
