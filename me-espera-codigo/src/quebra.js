// O que é pequeno quebra: poste, árvore fina, hidrante, banco, placa, ponto de ônibus, cerca... Nada disso é parede: a batida daqui tira um pouco de velocidade e nunca para, roda ou desvia o carro.
// Fraca demais pra quebrar, o objeto balança (ou entorta) e o carro encosta macio. O que quebrou some do pedaço do mapa e volta quando ele recarrega.
import * as THREE from "three";
import { k } from "./geo.js";
import { RUA, T_RUA, GROSSA } from "./lotes.js";
import { PASSO_ARV, NOVAS, tinta as corArv } from "./arvores.js";

// massa (kg), energia pra quebrar (kJ), o que faz, material, meio tamanho de quem não está em RUA. A perda de velocidade sai da massa; a velocidade que quebra, da energia e do peso do carro
export const FRAGIL = {
  cone: [4, 0, "voa", "plastico"], cone_quebrado: [3, 0, "voa", "plastico"], caixote: [7, .05, "voa", "madeira"], cavalete_p: [12, .1, "voa", "madeira"], sacos: [14, .05, "voa", "plastico", .5, .5], cavalete_m: [18, .2, "voa", "metal"],
  lixeira: [20, .3, "voa", "plastico", .26, .26], placa: [28, 1, "dobra", "metal", .1, .1], placa_obras: [28, .5, "voa", "metal"], placa_100: [32, .5, "voa", "metal"], placa_desvio: [32, .5, "voa", "metal"], caixa_correio: [30, .8, "voa", "metal"], cerca: [35, .8, "lasca", "madeira"], arame: [40, 1.5, "arame", "madeira", 2, .07], cavalete_g: [45, 1, "voa", "metal"],
  banco: [55, 3, "lasca", "madeira"], trave: [60, 1.5, "voa", "metal"], pneus: [70, .6, "voa", "plastico"], mureta_plastica: [80, 1, "voa", "plastico"], banca: [90, 2.5, "lasca", "madeira"], orelhao: [95, 4, "tomba", "metal", .4, .4], hidrante: [110, 8, "jorra", "metal"], aviso: [150, 7, "tomba", "metal", 1.3, .1],
  arvore: [300, 18, "arvore", "madeira", .2, .2], poste_luz: [220, 16, "dobra", "metal"], ponto: [450, 24, "tomba", "vidro", .88, 2.28], poste: [1000, 36, "poste", "concreto", .17, .17], cacamba: [2200, 42, "arrasta", "metal", .93, 1.35],
};
const PERDA = .15, DE_OBJ = ["orelhao", "ponto", "lixeira", "sacos", "cacamba", null, "placa"]; RUA.forEach((r, i) => { DE_OBJ[T_RUA + i] = r[0]; });
export const perda = (kg, m) => Math.min(PERDA, .15 * Math.sqrt(kg / 1000 * 1.2 / m)), limite = (kJ, m) => Math.sqrt(2 * kJ / Math.max(m, .5)); // m: toneladas do carro; devolve m/s
const Y = new THREE.Vector3(0, 1, 0), E = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), M = new THREE.Matrix4(), ZERO = new Float32Array(16), cor = (...c) => new THREE.Color(...c), COR = { madeira: cor(.33, .2, .1), metal: cor(.45, .47, .5), plastico: cor(.5, .25, .1), vidro: cor(.55, .7, .75), concreto: cor(.52, .5, .47), folha: cor(.16, .24, .06), agua: cor(.74, .79, .84), po: cor(.52, .48, .43), fogo: cor(7, 5, 2.2) };
const acaso = (a) => (Math.random() - .5) * 2 * a;

export class Quebra {
  constructor(mundo, GEO, cena) {
    this.mundo = mundo; this.l = []; this.caindo = []; this.jatos = []; this.fios = []; this.ult = -9; this.emp = 0; this.t = 0; this.tinha = true; this.g = new THREE.Group(); cena.add(this.g); const { arvores } = mundo, N = 6;
    const nova = (g, m, recebe) => { const i = new THREE.InstancedMesh(g, m, N); i.count = 1; i.setMatrixAt(0, M.makeTranslation(0, -60, 0)); /* estreia debaixo do chão, na carga; o primeiro passo apaga */ i.frustumCulled = false; i.castShadow = true; i.receiveShadow = recebe; /* igual ao objeto de pé: outro valor pediria outro programa de desenho, com engasgo na hora da batida */ this.g.add(i); return i; };
    this.me = { poste: nova(GEO.poste, GEO.mp, false), aviso: nova(GEO.aviso, GEO.mv, true) }; arvores.me.forEach((m, e) => { const g = new THREE.BufferGeometry(); g.setIndex(m.geometry.index); for (const n in m.geometry.attributes) g.setAttribute(n, m.geometry.attributes[n]); g.setAttribute("aCor", arvores.cor(N, 3)); this.me[e] = nova(g, m.material, m.receiveShadow); });
  }
  // tudo que quebra a menos de D metros. Chamado por cenario.js quando ele refaz as listas dele (a cada 6 m)
  junta(P, tiles, kk, D) {
    const l = this.l = [], D2 = D * D, rua = this.mundo.cenario.rua, poe = (t, tipo, x, z, h, o, i, e, a, b) => { const d = x * x + z * z; if (d < D2) { const F = FRAGIL[tipo]; l.push({ tl: t, tipo, F, x: P.x + x / kk, z: P.z + z / kk, h, o, i, e, a: a ?? F[4], b: b ?? F[5], kg: F[0], kJ: F[1], d }); } };
    for (const t of tiles.values()) if (t.obj) { const ox = (P.x - t.X0) * t.K, oz = (P.z - t.Z0) * t.K; if (ox < -D || oz < -D || ox > t.S + D || oz > t.S + D) continue; const { postes: p, arv: a, obj: o, avisos: v, cercas: c } = t;
      for (let i = 0; i < p.length; i += 4) if (p[i + 3] !== 9) poe(t, "poste", p[i] - ox, p[i + 1] - oz, p[i + 2], p, i);
      for (let i = 0; i < a.length; i += PASSO_ARV) { const s = a[i + 2]; if (s > 0 && s < GROSSA && a[i + 4] !== 4) { const x = a[i] - ox, z = a[i + 1] - oz; if (x * x + z * z > D2) continue; poe(t, "arvore", x, z, a[i + 3] * 6.28, a, i, a[i + 4], .2 * s, .2 * s); const q = l[l.length - 1]; q.s = s; q.kg *= s * s; q.kJ *= s * s; } }
      for (let i = 0; i < o.length; i += 5) { const y = o[i + 3], n = y < 0 ? null : DE_OBJ[y]; if (!n || !FRAGIL[n] || y >= T_RUA && !rua) continue; const r = RUA[y - T_RUA]; poe(t, n, o[i] - ox, o[i + 1] - oz, o[i + 2], o, i, y, r && r[1], r && r[2]); }
      for (let i = 0; i < v.length; i += 4) if (v[i + 3]) poe(t, "aviso", v[i] - ox, v[i + 1] - oz, v[i + 2], v, i);
      for (let i = 0; i < c.length; i += 4) { const dx = c[i + 2] - c[i], dz = c[i + 3] - c[i + 1]; if (dx || dz) poe(t, "arame", c[i] + dx / 2 - ox, c[i + 1] + dz / 2 - oz, Math.atan2(dz, dx), c, i, 0, Math.hypot(dx, dz) / 2); } }
    return l;
  }
  // retângulo do carro (cx, cz, rumo, meio comprimento, meia largura) contra o do objeto: null ou quanto entrou na frente (f) e do lado (l), com sinal
  toque(q, cx, cz, fx, fz, L, W, kk) {
    const dx = (q.x - cx) * kk, dz = (q.z - cz) * kk; if (dx * dx + dz * dz > (L + q.a + q.b + W) ** 2) return null; const f = dx * fx + dz * fz, l = -dx * fz + dz * fx, c = Math.cos(q.h), s = Math.sin(q.h), A = Math.abs(c * fx + s * fz), B = Math.abs(-s * fx + c * fz), F = L + q.a * A + q.b * B - Math.abs(f), D = W + q.a * B + q.b * A - Math.abs(l); if (F <= 0 || D <= 0) return null;
    if (Math.abs(dx * c + dz * s) > q.a + L * A + W * B || Math.abs(-dx * s + dz * c) > q.b + L * B + W * A) return null; return { f: F * Math.sign(f), l: D * Math.sign(l || 1), lado: Math.sign(l) || 1 };
  }
  // o carro do jogador. j: o que jogo.js empresta (bater, som). Devolve true se está encostado em algo que não quebrou
  toca(J, C, kk, dt, j) {
    this.t += dt; let preso = false; const v = Math.abs(J.v), y = J.y || 0; if (v > .05) { const fx = Math.sin(J.h), fz = -Math.cos(J.h), ax = Math.sin(J.ang), az = -Math.cos(J.ang), s = Math.sign(J.v), L = (C.L > 2 ? 2.15 : 1.05), W = C.larg / 2, an = J.v * dt / kk;
      for (let n = 0; n < this.l.length; n++) { const q = this.l[n]; if (y > (q.tipo === "poste" || q.tipo === "arvore" ? 2.5 : .9)) continue; const t = this.toque(q, J.x + ax * an, J.z + az * an, fx, fz, L, W, kk); if (!t) continue;
        const dx = (q.x - J.x) * kk, dz = (q.z - J.z) * kk, indo = (dx * ax + dz * az) * s > 0, fr = Math.abs(t.f) < Math.abs(t.l) + .25, bate = indo ? fr ? v : v * Math.max(.25, Math.abs(ax * fz - az * fx)) : 0, lim = limite(q.kJ, C.m);
        const cede = this.emp > .7 && this.eq === q.i + q.tipo; /* empurrado com o pé no acelerador, acaba caindo: ninguém fica preso num poste */ if (bate > lim || q.kJ < .4 && v > .8 || cede) { this.emp = 0; const p = perda(q.kg, C.m), dv = v * p; J.v *= 1 - p; this.l.splice(n--, 1); this.parte(q, ax * s, az * s, v, J); som(j.som, q.F[3], Math.min(1, .25 + v / 40) * Math.min(1, .35 + q.kg / 300)); j.bater(Math.min(13, dv * 2.4 + v * .05), "leve", { x: ax * s, z: az * s }, q.kg < 50 ? .15 : Math.min(1, .4 + q.kg / 900)); continue; }
        // fraca: de raspão o carro escorrega pro lado; de frente para macio, sem tranco
        if (!indo && !fr) { J.x += -fz * -t.l / kk; J.z += fx * -t.l / kk; continue; } if (!indo) continue; preso = true; if (J.gas > .3 || J.freio > .3 && J.v < 0) { if (this.eq !== q.i + q.tipo) { this.eq = q.i + q.tipo; this.emp = 0; } this.emp += dt; }
        if (Math.abs(t.l) < W * .7) { const e = -Math.sign(t.l) * Math.min(Math.abs(t.l), v * dt * .8 + .01); J.x += -fz * e / kk; J.z += fx * e / kk; }
        if (bate > 1.2 && this.t - this.ult > .6) { this.ult = this.t; this.balanca(q, ax * s, az * s, bate / lim, J); som(j.som, q.F[3], .2 + .3 * bate / lim); j.bater(bate * .35, "leve", { x: ax * s, z: az * s }, .3); }
        J.v -= J.v * Math.min(1, dt * 15); const d = Math.abs(t.f) - .28; if (d > 0 && fr) { J.x -= fx * Math.sign(t.f) * d / kk; J.z -= fz * Math.sign(t.f) * d / kk; } } }
    return preso;
  }
  // rival ou carro desgovernado: quebra e segue, sem perder nada
  outros(l, tam, kk, J) { for (const c of l) { if (!(c.dist < 60) || c.v < 6) continue; const T = tam(c), h = c.bat > 0 ? c.ba : c.h, fx = Math.sin(h), fz = -Math.cos(h); for (let n = 0; n < this.l.length; n++) if (this.toque(this.l[n], c.x, c.z, fx, fz, T.L / 2, T.W / 2, kk)) { const q = this.l.splice(n--, 1)[0]; this.parte(q, fx, fz, c.v, J); } } }
  // ---------- quebra ----------
  parte(q, dx, dz, v, J) {
    const c = this.mundo.cenario, ef = c.ef, kk = k(J.z), X = (q.x - J.x) * kk, Z = (q.z - J.z) * kk, [kg, , faz, mat] = q.F, vx = dx * v, vz = dz * v, { o, i, tl } = q;
    // o lado de fora da rua: é pra lá que tudo cai
    const via = J.via; let fx = dx, fz = dz; if (via) { const a = (q.x - via.x) * kk, b = (q.z - via.z) * kk, d = Math.hypot(a, b); if (d > .5 && d < 40) { fx = dx * .6 + a / d; fz = dz * .6 + b / d; const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n; } }
    const lasca = (tipo, n, y, cor, tam, vida = 1, e = 3) => ef.rajada(tipo, n, X, y, Z, vx * .4, 2, vz * .4, vida, tam, 1, cor, e);
    if (mat !== "plastico") ef.rajada("poeira", kg > 200 ? 26 : 10, X, .3, Z, vx * .3, .6, vz * .3, .9, .3, .22, COR.po, 2); const peca = (t, n, tam, y) => { for (let j = 0; j < n; j++) { const u = .35 + Math.random() * .4; c.solta({ x: q.x + acaso(.4) / kk, z: q.z + acaso(.4) / kk, h: Math.random() * 6, t, v: 0 }, vx * u + fx * 2 + acaso(2), vz * u + fz * 2 + acaso(2), 1.5 + Math.random() * 2.5, { y: y * Math.random(), S: tam(j), d: 3.5 }); } };
    if (faz === "arvore") { this.arvore(q, fx, fz, v); lasca("folha", 40, 3 * q.s, COR.folha, .06, 2.2, 3.5); lasca("caco", 24, .4, COR.madeira, .05); this.toco(tl, o[i], o[i + 1], 80); return; }
    if (faz === "poste") { this.poste(q, fx, fz, v); lasca("caco", 32, .5, COR.concreto, .06); ef.rajada("faisca", 40, X, 6.5, Z, vx * .1, 1, vz * .1, 1.1, .008, 1, COR.fogo, 3); peca(61, 3, () => [.6, .5, .6], .5); this.toco(tl, o[i], o[i + 1], 81); return; }
    if (faz === "arame") { this.arame(q); lasca("caco", 20, .6, COR.madeira, .05); peca(60, 3, (j) => j ? [.7, 1, 1] : [1, 1, 1.3], .9); this.conta("arame"); return; }
    if (tl && q.tipo === "aviso") { const m = tl.av; if (m) { m.setMatrixAt(i / 4, M.fromArray(ZERO)); m.instanceMatrix.needsUpdate = true; } this.cai("aviso", q, fx, fz, v, 1.4, 3, o[i + 3]); o[i + 3] = 0; c.sujo = true; lasca("caco", 16, .6, COR.metal, .05); this.conta("aviso"); return; }
    // objetos da calçada: quem desenha é cenario.js, aqui só se diz como se mexem
    const s = { x: q.x, z: q.z, h: q.h, t: o[i + 3], v: o[i + 4], o, i }; o[i + 3] = -1; c.sujo = true;
    if (faz === "voa" || faz === "jorra") { const f = Math.min(1, 26 / Math.max(1, v)) * (kg > 50 ? .55 : .9) * (.85 + Math.random() * .3); c.solta(s, vx * f + fx * 2, vz * f + fz * 2, 1.2 + Math.min(3.6, v * .12) * (kg > 50 ? .6 : 1)); if (mat === "plastico" && kg > 15) lasca("caco", 10, .5, COR.plastico, .05); if (faz === "jorra") { this.jatos.push({ x: q.x, z: q.z, t: 0, n: this.nj = (this.nj || 0) + 1, s: 0 }); if (this.jatos.length > 3) this.jatos.shift(); } return; }
    if (faz === "lasca") { this.conta(q.tipo); lasca("caco", 36, .5, COR.madeira, .055); peca(60, q.tipo === "banca" ? 8 : 6, (j) => [.6 + j % 3 * .3, 1, .8 + j % 2 * .5], .8); peca(61, 2, () => [.3, .5, .9], .3); return; }
    if (faz === "arrasta") { const V0 = Math.min(9, v * .35); c.solta(s, 0, 0, 0, { d: 60, vx: (dx * .5 + fx) * V0, vz: (dz * .5 + fz) * V0, p: (a, dt, kk) => { const w = Math.hypot(a.vx, a.vz), f = Math.max(0, w - 8 * dt) / (w || 1); a.vx *= f; a.vz *= f; a.x += a.vx * dt / kk; a.z += a.vz * dt / kk; a.s.h += w * .05 * dt; const m = w > .1 && this.mundo.colidir(a, 1.3); if (m) { const e = a.vx * m.x + a.vz * m.z; a.x += m.x * (1.3 - m.d) / kk; a.z += m.z * (1.3 - m.d) / kk; if (e < 0) { a.vx -= m.x * e; a.vz -= m.z * e; } } /* só volta a ser obstáculo depois que o carro saiu de perto */ if (w < .1 && !(this.J && Math.hypot(a.x - this.J.x, a.z - this.J.z) * kk < 5)) { o[i] += (a.x - s.x) * tl.K; o[i + 1] += (a.z - s.z) * tl.K; o[i + 2] = a.s.h; o[i + 3] = s.t; a.t = 99; c.sujo = true; } } }); ef.rajada("faisca", 24, X, .15, Z, vx * .4, 1, vz * .4, .6, .006, 1, COR.fogo, 2.5); return; }
    // tomba inteiro pelo pé; o de metal fica dobrado, sem deitar de todo
    const fim = faz === "dobra" ? 1.28 : 1.5; c.solta(s, 0, 0, 0, { d: 5.5, e: [fz, -fx], g: .06, p: this.queda(Math.min(4, .8 + v * .12), q.tipo === "ponto" ? 2.6 : 2.2, fim) }); if (mat === "vidro") { lasca("caco", 60, 1.4, COR.vidro, .035, 1.2, 4); peca(60, 2, () => [1, 1, 1], 1); } else lasca("caco", 10, .5, COR.metal, .04);
  }
  // pêndulo de ponta-cabeça: acelera até o chão e quica um pouco
  queda(w, alt, fim) { let bateu = 0; return (a, dt) => { if (bateu > 2) return; w += 14.7 / alt * Math.sin(Math.min(1.5, a.g)) * dt; a.g += w * dt; if (a.g > fim) { a.g = fim; w *= -.22; bateu++; if (bateu === 1) this.baque(a, alt); if (w > -.15) bateu = 3; } }; }
  baque(a, alt) { const { J } = this, c = this.mundo.cenario; if (!J) return; const kk = k(J.z), X = (a.x - J.x) * kk, Z = (a.z - J.z) * kk, d = Math.hypot(X, Z); if (d > 80) return; if (alt > 2.4) for (const u of [.35, .9]) c.ef.rajada("poeira", 14, X - a.e[1] * alt * u, .2, Z + a.e[0] * alt * u, 0, .6, 0, 1, .35, .2, COR.po, 2); som(this.som, alt > 3 ? "tombo" : "metal", Math.min(.7, alt / 8) * Math.max(0, 1 - d / 80)); }
  cai(qual, q, fx, fz, v, fim, alt, s, r = 0) { if (this.caindo.length > 5) this.caindo.shift(); this.caindo.push({ qual, x: q.x, z: q.z, h: q.h, s, r, sy: s, y: 0, t: 0, g: .04, e: [fz, -fx], p: this.queda(Math.min(2.2, .3 + v * 8e-2 / Math.sqrt(alt)), alt, fim), q }); }
  arvore(q, fx, fz, v) { const { arv } = q.tl, i = q.i, r = arv[i + 3], A = this.mundo.arvores, s = q.s; this.some(q, ["arv", "disco"]); arv[i + 2] = 0; A.x = 1e12; this.cai(q.e, q, fx, fz, v, 1.42, 4.5 * s, s, r); this.caindo.at(-1).sy = s * (.85 + r * .4); this.conta("arvore"); }
  // as matrizes do que é desenhado em juntas.js: zera a dele no pedaço e refaz a lista
  some(q, nomes) { const { tl, o, i } = q, x = Math.fround(o[i]), z = Math.fround(o[i + 1]); for (const c of tl.cel) for (const n of nomes) { const m = c.m[n]; if (!m) continue; for (let j = 0; j < m.length; j += 16) if (m[j + 12] === x && m[j + 14] === z) { m.fill(0, j, j + 12); m[j + 13] = -50; } } this.mundo.juntas.h = -2; }
  poste(q, fx, fz, v) {
    const { tl, o, i } = q, x = o[i], z = o[i + 1]; this.some(q, ["poste"]); o[i + 3] = 9; this.mundo.cenario.sujo = true; this.cai("poste", q, fx, fz, v, 1.5, 6.5, 1); this.conta("poste");
    for (let j = 0, b = tl.obj; j < b.length; j += 5) if (b[j + 3] === 5 && b[j] === x && b[j + 1] === z) b[j + 3] = -1; const f = tl.fios; for (let j = 0; j < f.length; j += 4) { const a = f[j] === x && f[j + 1] === z, b = f[j + 2] === x && f[j + 3] === z; if (!a && !b) continue; tl.solto ||= new Map(); const e = tl.solto.get(j) || { a: 0, b: 0 }; if (a) e.a = .01; if (b) e.b = .01; tl.solto.set(j, e); this.fios.push({ tl, j, e, lado: a ? "a" : "b" }); }
  }
  // fio de poste caído: a ponta solta desce até o chão
  fio(dt) { this.fios = this.fios.filter((w) => { const { tl, j, e } = w; if (!tl.fi || !tl.fi.attributes.position.array) return false; e[w.lado] = Math.min(1, e[w.lado] + dt * (.5 + e[w.lado] * 2.5)); const at = tl.fi.attributes.position, A = at.array, f = tl.fios, a = f[j], b = f[j + 1], c = f[j + 2], d = f[j + 3]; let n = tl.arame.length / 4 * 18 + j / 4 * 72; const n0 = n; for (const [h, sag] of [[8.15, .5], [7.9, .7], [6.7, 1]]) for (let q = 0; q < 4; q++) for (const u of [q / 4, (q + 1) / 4]) { const s = Math.max(e.a * (1 - u), e.b * u, e.a && e.b ? Math.min(e.a, e.b) : 0); A[n++] = a + (c - a) * u; A[n++] = Math.max(.04, h * (1 - s) ** .8 - (sag * 4 + h * .5 * Math.max(e.a, e.b)) * u * (1 - u)); A[n++] = b + (d - b) * u; } at.addUpdateRange(n0, 72); at.needsUpdate = true; return e[w.lado] < 1; }); }
  arame(q) {
    const { tl, o, i } = q, [a, b, c, d] = o.subarray(i, i + 4), [mi, n0, qt, ci, j0] = tl.cerM.subarray(i / 4 * 5, i / 4 * 5 + 5); o.fill(0, i, i + 4); const some = (at, n, k) => { at.array ||= new Float32Array(at.count * 3); /* a cópia da memória já foi solta: só o trecho que muda importa */ for (let j = n; j < n + k; j++) { at.array[j * 3] = a; at.array[j * 3 + 1] = -5; at.array[j * 3 + 2] = b; } at.addUpdateRange(n * 3, k * 3); at.needsUpdate = true; };
    // mourão e ripas, no lugar em que o worker pôs (cerM); no nível leve o mourão é uma caixa de caixas
    if (qt && tl.vida[mi]) some(tl.vida[mi].geometry.attributes.position, n0, qt); const cx = ci >= 0 && tl.cxs[ci]; if (cx) { const D = cx.geometry.attributes.aX.data; if (D.array) { D.array[j0 + 1] = -9; D.addUpdateRange(j0, 10); D.needsUpdate = true; } }
    const r = tl.arame; for (let j = 0; j < r.length; j += 4) if (r[j] === a && r[j + 1] === b && r[j + 2] === c && r[j + 3] === d) some(tl.fi.attributes.position, j / 4 * 6, 6); const e = tl.recs; for (let j = 0; j < e.length; j += 10) if (e[j + 7] === 2 && Math.hypot(e[j] - (a + c) / 2, e[j + 1] - (b + d) / 2) < .05) { e[j + 5] = e[j + 6] = 0; this.mundo.recortes.x = 1e12; }
  }
  // o pé que sobra no chão ocupa um dos lugares vagos no fim da lista de objetos do pedaço (mundo.js deixa 40)
  toco(tl, x, z, t) { const n = tl.tocos = (tl.tocos || 0) + 1, o = tl.obj; o.set([x, z, Math.random() * 6, t, 0], o.length - 5 * (1 + (n - 1) % 40)); this.mundo.cenario.sujo = true; }
  // o primeiro desenho de cada coisa custa caro: partículas de todo tipo debaixo do chão enquanto a tela de carga está na frente
  estreia(R, cam) { const { ef } = this.mundo.cenario; for (const t of ["poeira", "agua", "folha", "caco", "faisca", "gota"]) ef.rajada(t, 8, 0, -60, 0, 0, 0, 0, 2, .1, .5, COR.po, 0); if (ef.rt) ef.aquece(R, cam); }
  conta(n) { (this.novos ||= []).push(n); }
  // ---------- não quebrou ----------
  balanca(q, dx, dz, f, J) {
    const c = this.mundo.cenario, kk = k(J.z), X = (q.x - J.x) * kk, Z = (q.z - J.z) * kk, { o, i, tl } = q; if (q.tipo === "arvore") { c.ef.rajada("folha", 12 + 20 * f, X, 3 * q.s, Z, 0, .3, 0, 2, .06, 1, COR.folha, 1.5); return; } if (q.tipo === "arame") return;
    // o poste entorta um pouco a cada pancada, até uns 9 graus
    if (q.tipo === "poste") { const a = tl.torto ||= new Map(), n = Math.min(.16, (a.get(i) || 0) + .05 * f); a.set(i, n); const x = o[i], z = o[i + 1]; M.compose(V.set(x, 0, z), Q.setFromAxisAngle(E.set(dz, 0, -dx), n).multiply(R.setFromAxisAngle(Y, -o[i + 2])), S.set(1, 1, 1)); for (const e of tl.cel) { const m = e.m.poste; if (m) for (let j = 0; j < m.length; j += 16) if (m[j + 12] === x && m[j + 14] === z) M.toArray(m, j); } this.mundo.juntas.h = -2; return; }
    if (q.tipo === "aviso") return; const s = { x: q.x, z: q.z, h: q.h, t: o[i + 3], v: o[i + 4], o, i }, A = .05 + .16 * f; o[i + 3] = -1; c.sujo = true; c.solta(s, 0, 0, 0, { d: 60, man: true, e: [dz, -dx], p: (a) => { a.g = A * Math.sin(a.t * 17) * Math.exp(-a.t * 4); if (a.t > .9) { s.o[i + 3] = s.t; a.t = 99; c.sujo = true; } } });
  }
  // ---------- um passo: o que está caindo, a água e os fios ----------
  passo(dt, J, kk) {
    this.J = J; const c = this.mundo.cenario, { ef } = c; if (this.fios.length) this.fio(dt);
    if (this.jatos.length) this.jatos = this.jatos.filter((a) => { a.t += dt; const X = (a.x - J.x) * kk, Z = (a.z - J.z) * kk, d = Math.hypot(X, Z), f = Math.min(1, (14 - a.t) / 3); if (d < 90) { ef.emite("jato" + a.n, "agua", X, .2, Z, .3, 8.5 * f, .2, 42, dt, 1.3, .22, .42, COR.agua, .7); ef.emite("gota" + a.n, "gota", X, .3, Z, .2, 9 * f, 0, 110, dt, 1.5, .012, .9, COR.agua, 1.3); if (this.som && (a.s -= dt) < 0) { a.s = .28; if (this.som.a) this.som.ruido(2600, 1500, .5, .09 * f * Math.max(0, 1 - d / 60)); } } return a.t < 14; });
    const me = this.me, nat = this.mundo.arvores.nat, A = this.mundo.arvores; if (!this.caindo.length) { if (this.tinha) { this.tinha = false; for (const n in me) me[n].visible = false; if (nat) { nat.n = nat.fixos; nat.fim(); } } return; } this.tinha = true; for (const n in me) me[n].count = 0; if (nat) nat.n = nat.fixos ?? nat.n;
    for (const o of this.caindo) { o.t += dt; o.p(o, dt); const some = Math.max(0, o.t - 5.5), y = -some * some * 1.2, x = (o.x - J.x) * kk, z = (o.z - J.z) * kk, novo = typeof o.qual === "number" && o.qual > 9, s = o.s, arv = typeof o.qual === "number", f = novo && nat ? NOVAS[o.qual][3] : 1;
      const e = arv && o.qual > 9 && !nat ? NOVAS[o.qual][4] : o.qual; M.compose(V.set(x, (arv ? .3 : .1) * Math.min(1, o.g) + y, z), Q.setFromAxisAngle(E.set(o.e[0], 0, o.e[1]), o.g).multiply(R.setFromAxisAngle(Y, arv ? novo && nat ? -o.r * 97 : o.r * 6.28 : -o.h)), S.set(s * f, o.sy * f, s * f));
      if (novo && nat) { const n = NOVAS[o.qual][0]; M.elements[12] = (o.x - A.x) * kk; M.elements[14] = (o.z - A.z) * kk; if (A.x < 1e11) nat.poeM(M.elements, nat.ids[n + "_0"], nat.ids[n + "_1"], corArv(o.qual, o.r), o.r * .24, 1, 1); continue; }
      const m = me[e]; if (m.count > 5) continue; if (arv) { const t = corArv(e, o.r); m.geometry.attributes.aCor.setXYZ(m.count, t.r, t.g, t.b); m.geometry.attributes.aCor.needsUpdate = true; } m.setMatrixAt(m.count++, M); m.instanceMatrix.needsUpdate = true; }
    if (nat) nat.fim(); for (const n in me) me[n].visible = me[n].count > 0; this.caindo = this.caindo.filter((o) => o.t < 8);
  }
}

// som de cada material, com os timbres que já existem em som.js
function som(s, mat, v) {
  if (!s || !s.a || v < .02) return; const r = .9 + Math.random() * .2;
  if (mat === "metal") { s.nota(520 * r, 300, .28, v * .4); s.nota(905 * r, 610, .2, v * .22); s.ruido(3000, 900, .12, v * .5); } else if (mat === "madeira") { for (let i = 0; i < 2; i++) s.ruido(2400 * r, 500, .07 + i * .07, v * .6); s.nota(210 * r, 90, .09, v * .6); } else if (mat === "concreto") { s.ruido(1300, 160, .32, v * .8); s.nota(105 * r, 42, .22, v * .8); s.ruido(3600, 1200, .1, v * .35); }
  else if (mat === "vidro") { for (let i = 0; i < 4; i++) s.bip((2300 + Math.random() * 2600), .12, "triangle", v * .08, i * .03); s.ruido(5200, 2400, .3, v * .5); } else if (mat === "tombo") { s.nota(78 * r, 34, .3, v); s.ruido(700, 130, .35, v * .8); } else { s.ruido(1700 * r, 600, .12, v * .5); s.nota(300 * r, 150, .1, v * .35); }
}
