// Que casa vai em cada terreno, no worker: casas de favela, casas comuns, casas de alto padrão e a lanchonete, conforme a renda do lugar (renda.js) e o tamanho do terreno.
// Cada casa sai de dois jeitos: a caixa simples de sempre, do tamanho exato do modelo (é ela que bate, que aparece no mapinha e que se vê de longe), e uma linha em `mods`, que bairros.js troca pelo modelo de perto.
// Só depende do lugar no mapa: sai igual nos dois aparelhos.
import { classeXZ } from "./renda.js";
import { hash } from "./geo.js";

// nome na casas.glb, largura, fundo, altura da caixa, desenho da parede (parede() no worker), telhado de telha, pode espelhar, cores da pintura
export const PECAS = [
  ["sobrado_verde", 5.12, 4.45, 8.2, 1, 0, 1, ["#7fa36a", "#c9a45c", "#6f93a8", "#b98a7a"]],
  ["sobrado_tijolo", 5.92, 9.85, 5.6, 0, 0, 1, ["#e8e2d2", "#d9c08a", "#b9cbd0", "#d8a58e"]],
  ["laje_tijolo", 6.06, 8.26, 7.8, 0, 0, 1, ["#ece6d8", "#cfd9c4", "#e0c39a", "#c7d3de"]],
  ["sobrado_cimento", 5.27, 5.82, 7, 1, 0, 1, ["#cfcfca", "#d8c7a8", "#b7c4c9"]],
  ["favela_laje", 5.37, 7.25, 7.6, 1, 0, 1, ["#8fb2cf", "#d7c48e", "#c98f78", "#9dbb95", "#d6d2c6"]],
  ["puxadinho", 6.25, 7.62, 6.2, 1, 0, 0, ["#d8cfb8", "#c9d6cc", "#e0b79a", "#b7c8d6"]],
  ["casa_garagem", 11.04, 6.58, 5.6, 0, 0, 1, ["#8db39a", "#d9b872", "#c98a6a", "#8fa9c0", "#e4dccb"]],
  ["casa_terrea", 9.22, 11.5, 2.9, 0, 1, 1, ["#e8c98f", "#b8d0b4", "#e6b39a", "#b9cede", "#ede6d6", "#d9a7a0"]],
  ["casa_moderna", 13.65, 14.8, 6.1, 0, 0, 1, ["#f1eee6", "#e2ddd0", "#d2d4d2", "#e8dcc8"]],
  ["predio", 14, 13.45, 16.4, 2, 0, 1, ["#e9e4d8", "#d8cbb4", "#c4cbd0", "#e3d3c0", "#b9c4b4"]],
  ["casa_nobre", 35.55, 34.5, 5.5, 0, 0, 1, ["#efece4", "#e3ddd0", "#d9dcdc"]],
  ["condominio_portao", 24.04, 4.68, 2.9, 3, 0, 1, ["#ddd5c6", "#cfc7b8", "#c9b79c", "#d6d9d6"]],
  ["condominio_muro", 12.04, 1.23, 2.9, 3, 0, 0, ["#ddd5c6", "#cfc7b8", "#c9b79c", "#d6d9d6"]],
  ["escadaria", 3.24, 7.68, 2.4, 3, 0, 1, ["#8fb2cf", "#d7c48e", "#c98f78", "#9dbb95"]],
  ["caixa_dagua", 2.1, 2.1, 2.9, 3, 0, 0, ["#ffffff"]],
  ["lanchonete", 23.62, 30.43, 4.6, 1, 0, 0, ["#ffffff"]],
  ["totem", 6.32, 1, 0, 3, 0, 0, ["#ffffff"]],
];
// objetos de rua novos (rua.glb), na ordem dos tipos em `obj` a partir do 10: nome, meia largura, meio fundo, voa ao bater
export const RUA = [["cone", .29, .29, 1], ["cone_quebrado", .28, .28, 1], ["cavalete_p", .36, .25, 1], ["cavalete_m", 1, .47, 1], ["cavalete_g", 2.08, .49, 2], ["mureta_concreto", 1.02, .23, 0], ["mureta_plastica", .67, .23, 2], ["hidrante", .3, .3, 2], ["banco", .85, .32, 2], ["placa_obras", .5, .3, 2], ["placa_100", .65, .3, 2], ["placa_desvio", .7, .3, 2], ["pneus", .65, .43, 2], ["poste_luz", .2, .2, 2], ["rampa", 1.3, 2.3, 0], ["caixa_correio", .3, .25, 1], ["trave", 1.85, .45, 1], ["cerca", 1.15, .12, 1], ["caixote", .6, .25, 1], ["banca", 1.15, .75, 1]], T_RUA = 10;
// daqui pra cima a árvore é grossa e para o carro; abaixo, quebra (quebra.js). O tronco é desenhado bem mais grosso ou mais fino conforme o lado do limite (arvores.js)
export const GROSSA = 1.15;
export const RAMPA = { L: 4.6, H: .75, W: 2.6 }, T_RAMPA = T_RUA + RUA.findIndex((r) => r[0] === "rampa"); // comprimento, altura da boca e largura
const [VERDE, TIJOLO, LAJE, CIMENTO, FAVELA, PUXA, GARAGEM, TERREA, MODERNA, PREDIO, NOBRE, PORTAO, MURO, ESCADA, CAIXA, LANCHE, TOTEM] = PECAS.map((_, i) => i);
export const N_CASAS = LANCHE, PASSO_MOD = 9; // x, z, giro, peça, escala x (negativa: espelhada), y, z, cor, sorteio
// o que combina com cada lugar e o quanto destoa (soma no erro de tamanho). 0 baixa, 1 média-baixa, 2 alta; R: na roça, onde renda baixa é casa simples, nunca favela
const FAV = [[VERDE, 0], [TIJOLO, 0], [LAJE, 0], [CIMENTO, 0], [FAVELA, 0], [PUXA, 0]], LISTA = { 0: [...FAV, [GARAGEM, .9], [TERREA, 1.1]], 1: [[GARAGEM, 0], [TERREA, .05], [FAVELA, .45], [PUXA, .4], [CIMENTO, .7], [PREDIO, .8]], 2: [[MODERNA, 0], [PREDIO, .22], [NOBRE, 0], [GARAGEM, .5], [TERREA, .5]], "0R": [[TERREA, 0], [GARAGEM, .6]], "1R": [[TERREA, 0], [GARAGEM, .25]], "2R": [[MODERNA, 0], [TERREA, .25], [NOBRE, 0], [GARAGEM, .4]] };
// peso no sorteio dos lotes que o mapa não tem
const SORTE = { 0: [[VERDE, 1], [TIJOLO, .8], [LAJE, 1], [CIMENTO, .8], [FAVELA, 1.2], [PUXA, 1.1], [ESCADA, .2], [CAIXA, .1]], 1: [[GARAGEM, 1.1], [TERREA, 1.2], [FAVELA, .28], [PUXA, .3], [CIMENTO, .12]], 2: [[MODERNA, 1.2], [PREDIO, .4], [TERREA, .16], [GARAGEM, .2]], "0R": [[TERREA, 1]], "1R": [[TERREA, 1], [GARAGEM, .5]], "2R": [[MODERNA, 1], [TERREA, .5]] };

// a cor que a parede de longe sorteia (pred, em mundo.js), pra escolher uma parecida com a pintura do modelo
const fr = (v) => v - Math.floor(v), h21 = (x, y) => { x = fr(x * .1031); y = fr(y * .103); const d = x * (y + 33.33) + y * (x + 33.33); x += d; y += d; return fr((x + y) * x); };
const TONS = [[.17, .72, .68, .6], [.3, .72, .55, .32], [.42, .42, .56, .6], [.53, .66, .42, .33], [.64, .5, .6, .46], [.78, .76, .75, .72], [.88, .6, .42, .47], [1, .5, .47, .43]], tom = (v) => TONS.findIndex((t) => v < t[0]), ALVO = PECAS.map((p) => p[7].map((c) => { const q = [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2); let b = 0, m = 1e9; TONS.forEach((t, i) => { const d = Math.hypot(t[1] - q[0], t[2] - q[1], t[3] - q[2]); if (d < m) { m = d; b = i; } }); return b; }));
const semente = (id, cor, r) => { const a = ALVO[id][cor]; let s = r; for (let i = 0; i < 40; i++) { if (tom(h21(s * 91, 3)) === a) return s; s = fr(s + .6180339); } return s; };

const den = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const lad = (u, v, a) => (a[0] - u[0]) * (v[1] - u[1]) - (a[1] - u[1]) * (v[0] - u[0]) > 0;
const cruza = (A, B) => { if (den(A, B[0][0], B[0][1]) || den(B, A[0][0], A[0][1])) return true; for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length]; for (let j = 0; j < B.length; j++) { const u = B[j], v = B[(j + 1) % B.length]; if (lad(p, q, u) !== lad(p, q, v) && lad(u, v, p) !== lad(u, v, q)) return true; } } return false; };
// menor retângulo em volta do contorno: [centro x, z, direção, lado nela, outro lado]
const obb = (P) => { let b = null; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .5) continue; const x = (c[0] - a[0]) / l, z = (c[1] - a[1]) / l; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const q of P) { const u = q[0] * x + q[1] * z, v = q[1] * x - q[0] * z; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const A = (u1 - u0) * (v1 - v0); if (!b || A < b.A) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; b = { A, x: u * x - v * z, z: u * z + v * x, dx: x, dz: z, a: u1 - u0, b: v1 - v0 }; } } return b; };

// o: as ferramentas do worker (paredes, telhado, grade de ocupação, distância do asfalto)
export function criarLotes(o) {
  const { X0, Z0, K, S, G, N, oc, marca, asfalto, faixas, C, parede, telhado, pred, tel, casa, ck, cidade, noPosto, E } = o, mods = [], grupos = [], jardins = [], lanches = [], reg = new Map(), Q = 24;
  const hx = (x, z, n = 0) => hash(Math.round((X0 + x / K) * 3) + n * 7919, Math.round((Z0 + z / K) * 3) + n * 104729);
  const ret = (x, z, h, w, d) => { const c = Math.cos(h), s = Math.sin(h); return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + (a * c - b * s) / 2, z + (a * s + b * c) / 2]); };
  // contornos já postos, pra nenhuma casa entrar na outra
  const registra = (q, m) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of q) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } const e = { q, m, a, b, c, d }; for (let i = Math.floor(a / Q); i <= b / Q; i++) for (let j = Math.floor(c / Q); j <= d / Q; j++) { const key = i * 100003 + j, l = reg.get(key); l ? l.push(e) : reg.set(key, [e]); } };
  const perto = (q, f) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of q) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } for (let i = Math.floor(a / Q); i <= b / Q; i++) for (let j = Math.floor(c / Q); j <= d / Q; j++) for (const e of reg.get(i * 100003 + j) || []) if (e.a < b && e.b > a && e.c < d && e.d > c && f(e)) return true; return false; };
  const bate = (q) => perto(q, (e) => e.m && cruza(q, e.q)); // encosta em casa trocável
  const tem = (q) => perto(q, (e) => cruza(q, e.q)); // encosta em qualquer coisa registrada
  const naAgua = (q) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const u = i / 2, v = j / 2, x = (q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[3][0] * (1 - u) + q[2][0] * u) * v, z = (q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[3][1] * (1 - u) + q[2][1] * u) * v, a = Math.floor(x / G), b = Math.floor(z / G); if (a >= 0 && b >= 0 && a < N && b < N && oc[b * N + a] === 2 || noPosto(x, z)) return true; } return false; };
  // calçada tem 2,3 m; ruela de serviço e terra só pedem um palmo
  const naRua = (q) => asfalto(q, 2.6, 3, .8), dentroP = (q) => q.every((p) => p[0] > .3 && p[1] > .3 && p[0] < S - .3 && p[1] < S - .3);
  const cabe = (x, z, h, w, d) => { const q = ret(x, z, h, w, d); return dentroP(q) && !perto(ret(x, z, h, w - .12, d - .12), (e) => cruza(q, e.q)) && !naAgua(q) && !naRua(q); };
  // rua mais perto: distância, direção até ela, rumo dela
  const frente = (x, z, min = 2, alc = 2) => { let m = null; const a = Math.floor(x / C), b = Math.floor(z / C); for (let i = -alc; i <= alc; i++) for (let j = -alc; j <= alc; j++) for (const g of faixas.get((a + i) * 100003 + b + j) || []) { if (g[5] < min || g[4] < .1) continue; const dx = g[2] - g[0], dz = g[3] - g[1], t = Math.min(1, Math.max(0, ((x - g[0]) * dx + (z - g[1]) * dz) / (dx * dx + dz * dz || 1))), px = g[0] + dx * t - x, pz = g[1] + dz * t - z, d = Math.hypot(px, pz), l = Math.hypot(dx, dz) || 1; if (!m || d - g[4] < m.d) m = { d: d - g[4], x: px / (d || 1), z: pz / (d || 1), dx: dx / l, dz: dz / l, pri: g[5] }; } return m; };
  const giro = (x, z) => Math.atan2(-x, z); // giro que vira a frente do modelo (+Z) pra direção dada
  // fim de rua (sem saída ou em T): onde acaba e pra que lado ia. Quem chega olha direto pra casa que está ali na frente
  const nos = new Map(), fins = []; for (const e of E) for (const n of [e.a, e.b]) { const p = n === e.a ? e.pts : [...e.pts].reverse(), l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) || 1, q = { e, x: p[0][0], z: p[0][1], dx: (p[0][0] - p[1][0]) / l, dz: (p[0][1] - p[1][1]) / l }; nos.has(n) ? nos.get(n).push(q) : nos.set(n, [q]); }
  for (const l of nos.values()) for (const q of l) if (q.e.pri > 2 && !q.e.nivel && !l.some((v) => v !== q && v.dx * q.dx + v.dz * q.dz < -.8)) fins.push(q);
  const chega = (x, z) => { let m = null, d = 45; for (const q of fins) { const a = x - q.x, b = z - q.z, f = a * q.dx + b * q.dz; if (f > 2 && f < d && Math.abs(b * q.dx - a * q.dz) < 7) { m = q; d = f; } } return m; };
  const poe = (id, x, z, h, ex, ey, ez, r) => {
    const [, w0, d0, a0, tipo, telha, vira, cores] = PECAS[id], w = w0 * ex, d = d0 * ez, q = ret(x, z, h, w, d), g = ck(x, z), M = pred[g], T = tel[g], a = M.n, b = T.n; let cor = Math.floor(r * 97 % 1 * cores.length), esp = vira && r * 31 % 1 < .5 ? -1 : 1, H = a0 * ey;
    // vizinha igual: troca a cor ou espelha
    if (id < PORTAO) { const v = new Set(); perto(ret(x, z, h, w + 6, d + 6), (e) => { if (e.m && e.m.id === id) v.add(e.m.cor * e.m.esp + e.m.esp * .5); }); for (let i = 0; i < cores.length * 2 && v.has(cor * esp + esp * .5); i++) { if (vira) esp = -esp; if (!vira || i % 2) cor = (cor + 1) % cores.length; } }
    const sd = semente(id, cor, r); if (id === LANCHE) H = 4.4; if (H) for (let i = 0; i < 4; i++) parede(M, q[i], q[(i + 1) % 4], 0, H, sd, tipo); else o.par.push(...q[0], ...q[1], ...q[2], ...q[3]);
    if (H) { casa(H, q); if (telha) telhado(g, w > d ? [q[1], q[2], q[3], q[0]] : q, H, Math.min(w, d) * .17, sd, tipo, 1, 0); else if (tipo !== 3) { for (const p of q) { T.p.push(p[0], H - .3, p[1]); T.a[0].push(sd, 0); } T.i.push(b, b + 2, b + 1, b, b + 3, b + 2); } }
    grupos.push(g, a, M.n, b, T.n, x, z); mods.push(x, z, h, id, ex * esp, ey, ez, cor, r); registra(q, { id, cor, esp }); const c = Math.cos(h), s = Math.sin(h); for (let u = -w / 2; u <= w / 2 + .7; u += 1.5) for (let v = -d / 2; v <= d / 2 + .7; v += 1.5) { const i = Math.min(u, w / 2), j = Math.min(v, d / 2); marca(x + i * c - j * s, z + i * s + j * c, 3); } };
  const lugar = (x, z) => { const cl = classeXZ(X0 + x / K, Z0 + z / K); return cl < 0 ? null : cidade(x, z) > .3 ? cl : cl + "R"; };

  // prédio desenhado no mapa: o modelo entra se o contorno for quase um retângulo e a escala não entortar a casa. Contorno comprido vira casas geminadas, em fila e em fundos
  const predio = (P, ar, cx, cz, alt) => {
    if (P.length > 1 || ar < 16 || ar > 1700) return false; const L = lugar(cx, cz); if (L === null) return false; const B = obb(P[0].slice(0, -1)); if (!B || ar < B.A * .82) return false;
    const f = frente(B.x, B.z) || { x: B.dx, z: B.dz, d: 99, pri: 0 }, e = Math.sqrt(ar / B.A), pa = f.x * B.dx + f.z * B.dz, pb = f.z * B.dx - f.x * B.dz, la = Math.abs(pa) > Math.abs(pb), fx = la ? B.dx * Math.sign(pa) : -B.dz * Math.sign(pb), fz = la ? B.dz * Math.sign(pa) : B.dx * Math.sign(pb), w = (la ? B.b : B.a) * e, d = (la ? B.a : B.b) * e, h = giro(fx, fz), r = hx(B.x, B.z); let m = null;
    LISTA[L].forEach(([id, pena], i) => { const p = PECAS[id], n = Math.min(4, Math.max(1, Math.round(w / p[1] / (id < GARAGEM ? 1 : 1.03)))), t = Math.min(id < GARAGEM ? 4 : 3, Math.max(1, Math.round(d / p[2]))); if (id >= MODERNA && n * t > 2 || id === NOBRE && (n * t > 1 || f.pri > 5 || r > .7)) return; const ex = w / n / p[1], ez = d / t / p[2]; if (ex < .78 || ex > 1.3 || ez < .74 || ez > 1.34) return; const ey = alt ? alt / p[3] : 1; if (ey < .62 || ey > 1.55) return; const c = Math.abs(Math.log(ex)) + Math.abs(Math.log(ez)) + Math.abs(Math.log(ey)) * .5 + pena * .6 + (r * (i + 3) * 17 % 1) * .38; if (!m || c < m.c) m = { c, id, n, t, ex, ez, ey: Math.min(1.3, Math.max(.8, ey)) }; });
    if (!m) return false; const { id, n, t } = m, vao = id > PUXA && id < MODERNA ? .97 : .995, ux = Math.cos(h), uz = Math.sin(h), L1 = []; for (let i = 0; i < n; i++) for (let j = 0; j < t; j++) { const u = ((i + .5) / n - .5) * w, v = ((j + .5) / t - .5) * d; let x = B.x + ux * u - uz * v, z = B.z + uz * u + ux * v, ez = m.ez * vao; const ww = PECAS[id][1] * m.ex * vao, dd = PECAS[id][2]; let q = ret(x, z, h, ww, dd * ez), ok = !naRua(q);
      if (!ok && j === t - 1) for (const c of [.6, 1.2, 2]) { /* a frente pega na calçada: recua */ const k = c / 2; if ((dd * ez - c) / dd < .7) break; q = ret(x - fx * k, z - fz * k, h, ww, dd * ez - c); if (!naRua(q)) { x -= fx * k; z -= fz * k; ez -= c / dd; ok = true; break; } } if (ok && !bate(ret(x, z, h, ww - .12, dd * ez - .12))) L1.push([x, z, m.ex * vao, ez]); }
    if (!L1.length) return false; for (const [x, z, ex, ez] of L1) { const q = hx(x, z, 1); poe(id, x, z, h, ex, m.ey * (.96 + q * .09), ez, q); if (id >= GARAGEM) jardins.push(x, z, h, PECAS[id][1] * ex, PECAS[id][2] * ez, L === 2 ? 2 : 1, q); } return true; };

  // lotes ao longo da rua, onde o mapa não tem prédio. Devolve até onde andou, ou 0 se o lugar fica como sempre foi (sem renda, bairro industrial, parte do comércio das avenidas)
  let ult = -1; const lote = (e, lado, s, em, av) => {
    const m = em(Math.min(e.len, s + 4)), of = e.w / 2 + 2.6 + (e.cid ? 7.5 : 0) + (e.cond === lado ? 5.6 : 0), rx = -m.dz * lado, rz = m.dx * lado, mx = m.x + rx * (of + 3), mz = m.z + rz * (of + 3); const L = lugar(mx, mz); if (L === null) return 0; const a = Math.floor(mx / G), b = Math.floor(mz / G); if (a < 0 || b < 0 || a >= N || b >= N) return s + 4; const v0 = oc[b * N + a]; if (v0 === 2 || v0 === 3) return s + 3.5;
    const r = hx(m.x, m.z, 3 + lado); if (av && (L === 1 && r < .3 || L === 2 && r < .25)) return 0;
    for (let t = 0; t < 3; t++) { const q = hx(m.x, m.z, 9 + t * 3 + lado), l = SORTE[L]; let p = 0, soma = 0, id = l[0][0]; for (const c of l) soma += c[0] === ult ? c[1] * .15 : c[1]; p = q * soma; for (const c of l) { p -= c[0] === ult ? c[1] * .15 : c[1]; if (p <= 0) { id = c[0]; break; } } if (t === 2 && L !== 0) id = L === 2 ? GARAGEM : TERREA; if (id === PREDIO && e.cond) id = MODERNA;
      const sm = q * 41 % 1, ex = .95 + sm * .12, ez = .95 + (q * 67 % 1) * .12, w = PECAS[id][1] * ex, d = PECAS[id][2] * ez, c = em(s + w / 2); if (s + w > e.fim) continue; const rec = of + (L === 0 ? (sm < .75 ? sm * .5 : 1.2) : L === 2 ? .3 + sm * 2 : .1 + sm * 1.6), nx = -c.dz * lado, nz = c.dx * lado, x = c.x + nx * (rec + d / 2), z = c.z + nz * (rec + d / 2), h = giro(-nx, -nz); if (!cabe(x, z, h, w, d)) continue;
      poe(id, x, z, h, ex, .94 + (q * 23 % 1) * .13, ez, q); o.conta(id < GARAGEM ? .6 : .9); if (id !== ESCADA && id !== CAIXA) ult = id; if (L !== 0) jardins.push(x, z, h, w, d, L === 2 ? 2 : 1, q);
      // favela não tem quintal: atrás da casa vem outra
      if (L === 0 && id !== ESCADA && id !== CAIXA) { const g = hx(x, z, 21); if (g < .55) { const k = Math.floor(g * 53 % 1 * 6), ax = .94 + (g * 7 % 1) * .13, D = PECAS[k][2], y = rec + d + .15 + (g * 11 % 1) * .6; if (cabe(c.x + nx * (y + D / 2), c.z + nz * (y + D / 2), h, PECAS[k][1] * ax, D)) { poe(k, c.x + nx * (y + D / 2), c.z + nz * (y + D / 2), h, ax, .95 + (g * 19 % 1) * .2, 1, g); o.conta(.35); } } }
      const g = q * 83 % 1; return s + w + (L === 0 ? (g < .8 ? .06 + g * .3 : 1.5 + g) : L === 2 ? 1.6 + g * 3 : g < .5 ? .3 + g : 1 + g * 2); }
    return s + 3.5; };

  // rua reta em bairro alto: às vezes é condomínio, muro e portaria na calçada e as casas lá dentro
  const condominio = (e, lado, em, ini) => { if (e.pri > 4 || e.fim - ini < 62 || e.cid || Math.hypot(e.pts[0][0] - e.pts[e.pts.length - 1][0], e.pts[0][1] - e.pts[e.pts.length - 1][1]) < e.len * .997) return; const m = em(e.len / 2), of = e.w / 2 + 2.6, nx = -m.dz * lado, nz = m.dx * lado, h = giro(-nx, -nz); if (lugar(m.x + nx * (of + 12), m.z + nz * (of + 12)) !== 2 || hx(m.x, m.z, 5) > .3) return;
    const n = Math.floor((e.fim - ini - 24.1) / 24.08), por = (s, id) => { const [, w, d] = PECAS[id], c = em(s), t = of + .15 + (id === PORTAO ? 2.34 : .62), x = c.x + nx * t, z = c.z + nz * t; if (!cabe(x, z, h, w - .1, d)) return 0; poe(id, x, z, h, 1, 1, 1, hx(m.x, m.z, 6)); return 1; }, meio = (ini + e.fim) / 2; if (!por(meio, PORTAO)) return; e.cond = lado; for (const l of [-1, 1]) for (let i = 0; i < n; i++) if (!por(meio + l * (12.02 + 6.02 + i * 12.04), MURO)) break; };

  // casa solta (miolo do bairro, beira de estrada). h aponta pra longe da rua
  const solta = (x, z, h, r) => { const L = lugar(x, z); if (L === null) return false; const f = chega(x, z), g0 = h + Math.PI / 2, g = f ? giro(-f.dx, -f.dz) : g0, c = Math.cos(g), s = Math.sin(g);
    if (L === 0) { for (let i = 0; i < 4; i++) { const q = hx(x, z, 31 + i), id = Math.floor(q * 6), u = (i % 2 ? 3.2 : -3.2), v = i > 1 ? 4.6 : -4.6, a = x + u * c - v * s, b = z + u * s + v * c; if (q * 71 % 1 < .85 && cabe(a, b, g, PECAS[id][1], PECAS[id][2])) poe(id, a, b, g, 1, .93 + (q * 13 % 1) * .2, 1, q); } return true; }
    const l = SORTE[L].filter(([id]) => id !== PREDIO); let soma = 0; for (const q of l) soma += q[1]; let p = r * 7.7 % 1 * soma, id = l[0][0]; for (const q of l) { p -= q[1]; if (p <= 0) { id = q[0]; break; } } for (const [k, y] of [[id, g], [id, g0], [TERREA, g], [TERREA, g0]]) if (cabe(x, z, y, PECAS[k][1], PECAS[k][2])) { poe(k, x, z, y, 1, 1, 1, r); jardins.push(x, z, y, PECAS[k][1], PECAS[k][2], L === 2 ? 2 : 1, r); break; } return true; };

  // lanchonete de verdade no mapa: prédio no lugar do que estiver ali, de frente pra rua; se não couber (praça de alimentação de shopping, centro apertado), só o totem na beira da rua
  const lanchonete = (fx, fz, poligs) => { if (lanches.some((l) => Math.hypot(l.fx - fx, l.fz - fz) < 60)) return; const f = frente(fx, fz, 3, 5); if (!f || f.d > 190) return; const h = giro(f.x, f.z), dono = poligs.find((p) => den(p.q, fx, fz)), l = { fx, fz, q: null, t: null }, W = PECAS[LANCHE][1], D = PECAS[LANCHE][2], ux = Math.cos(h), uz = Math.sin(h);
    if (!dono || dono.ar < 1500) busca: for (const e of [1, .92, .84, .76]) for (const u of [0, 4, -4, 8, -8, 13, -13, 19, -19]) for (const v of [0, 1.5, 4, 8]) { /* da beira da calçada pra trás */ const t = f.d - 2.9 - v - D * e / 2, x = fx + f.x * t + ux * u, z = fz + f.z * t + uz * u; if (Math.abs(t) > 38) continue; const q = ret(x, z, h, W * e, D * e); if (!dentroP(q) || naAgua(q) || naRua(q)) continue; if (poligs.some((p) => p !== dono && cruza(q, p.q) && !(p.ar < 350 && Math.hypot(p.x - fx, p.z - fz) < 22))) continue; l.q = q; poe(LANCHE, x, z, h, e, e, e, hx(fx, fz)); const F = f.d; l.patio = ret(fx + f.x * (F - 1.4 - (D * e + v + 4.5) / 2) + ux * u, fz + f.z * (F - 1.4 - (D * e + v + 4.5) / 2) + uz * u, h, W * e + 7, D * e + v + 5); registra(l.patio); break busca; }
    const bt = (x, z, g) => { const q = ret(x, z, g, 6.4, 1.1); return dentroP(q) && !naAgua(q) && !naRua(q) && !poligs.some((p) => p !== (l.q ? dono : null) && cruza(q, p.q)) && !(l.q && cruza(q, l.q)) ? q : null; };
    achaT: for (const v of [3, 4.5, 6.5, 9]) for (const u of [16, -16, 19, -19, 12, -12, 8, -8, 24, -24, 30, -30, 0, 38, -38]) for (const g of [h + Math.PI / 2, h]) { const lado = g === h ? 0 : 3.2, x = fx + f.x * (f.d - v - lado) + ux * u, z = fz + f.z * (f.d - v - lado) + uz * u, q = bt(x, z, g); if (q) { l.t = [x, z]; l.bt = q; poe(TOTEM, x, z, g, 1, 1, 1, 0); break achaT; } }
    if (l.q || l.t) lanches.push(l); };
  const tapa = (r) => lanches.some((l) => l.q && (den(r, l.fx, l.fz) || cruza(l.q, r)) || l.t && cruza(l.bt, r) && !den(r, l.fx, l.fz));
  // em cima de alguma casa (com f de folga)? árvore e arbusto que já estavam ali saem
  const emCasa = (x, z, f = 0) => (reg.get(Math.floor(x / Q) * 100003 + Math.floor(z / Q)) || []).some((e) => e.m && x > e.a - f && x < e.b + f && z > e.c - f && z < e.d + f && (den(e.q, x, z) || f && e.q.some((p, i) => { const q = e.q[(i + 1) % 4], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z) < f; })));
  const naLanche = (x, z) => lanches.some((l) => l.patio && den(l.patio, x, z));
  // centro de cada casa trocável, visto de cada ponta dela, em centímetros: a placa de vídeo some com a caixa inteira de uma vez onde o modelo aparece
  const centros = () => { const f = (M) => new Int16Array(M.n * 2).fill(-32768), P = pred.map(f), T = tel.map(f); for (let i = 0; i < grupos.length; i += 7) { const [g, a, b, c, d, x, z] = grupos.slice(i, i + 7); for (const [A, M, j, n] of [[P[g], pred[g], a, b], [T[g], tel[g], c, d]]) for (let v = j; v < n; v++) { A[v * 2] = Math.round((x - M.p[v * 3]) * 100); A[v * 2 + 1] = Math.round((z - M.p[v * 3 + 2]) * 100); } } return [P, T]; };
  return { mods, jardins, lanches, registra, predio, lote, condominio, solta, lanchonete, tapa, emCasa, bate, tem, naLanche, centros, lugar, cabe };
}
