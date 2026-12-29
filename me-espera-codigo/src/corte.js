// Corte pela câmera para as malhas de muitas cópias (postes, moitas, árvores, trânsito): a placa só recebe as que aparecem em cada passada.
// As de perto ficam no começo da lista: a tela desenha até um número, a sombra até outro. Nada é criado por quadro, e a lista só vai de novo pra placa quando muda.
import * as THREE from "three";

const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere(), LUZ = { d: new THREE.Vector3(0, 1, 0), tudo: true, molhado: null };
const planos = (cam, mundo, p) => { _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(mundo), cam.coordinateSystem, cam.reversedDepth); for (let i = 0; i < 6; i++) { const { normal: n, constant: c } = _f.planes[i]; p[i * 4] = n.x; p[i * 4 + 1] = n.y; p[i * 4 + 2] = n.z; p[i * 4 + 3] = c; } return p; };
const dentro = (p, x, y, z, r) => { for (let i = 0; i < 24; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false; return true; };
// a sombra cai em algum lugar que a câmera vê? É a peça arrastada na direção da luz até o chão, com folga pra borda macia. lado -1: a câmera espelhada do asfalto molhado
const arrasta = (p, x, y, z, r, lado) => { const L = LUZ.d, t = (y + r) / Math.max(L.y, .02); r += 2.5; for (let i = 0; i < 24; i += 4) { const a = p[i] * x + p[i + 1] * y * lado + p[i + 2] * z + p[i + 3]; if (Math.max(a, a - t * (p[i] * L.x + p[i + 1] * L.y * lado + p[i + 2] * L.z)) < -r) return false; } return true; };
export const cai = (p, x, y, z, r) => LUZ.tudo || arrasta(p, x, y, z, r, 1) || LUZ.molhado.value > 0 && arrasta(p, x, y, z, r, -1);
const _c = new Float64Array(24); export const olho = (cam, mundo) => planos(cam, mundo, _c); // os planos da câmera no lugar da malha, pra usar com cai()

const T = new Float64Array(24), S = new Float64Array(24); let ORD = [new Uint16Array(64), new Uint16Array(64), new Uint16Array(64)];
export class Corte {
  constructor(cena, sol, molhado, frota) {
    this.l = []; this.esp = 0; this.liga = true; LUZ.molhado = molhado; const antes = cena.onBeforeRender;
    cena.onBeforeRender = (R, c, cam) => { antes(R, c, cam); const passa = R.shadowMap.autoUpdate, so = passa && sol.shadow.autoUpdate /* desligada nas opções */; if (so) { sol.shadow.updateMatrices(sol); LUZ.d.subVectors(sol.position, sol.target.position).normalize(); if (this.esp) this.esp--; } else if (!passa && cam.layers.mask & 1) this.esp = 3; /* o retrovisor usa a mesma sombra: com ele ligado ficam todas */ LUZ.tudo = !this.liga || this.esp > 0 || !!this.raios && this.raios.value.r > .001; /* com sol baixo, os raios no ar (bruma.js) leem o mapa de sombra inteiro: também ficam todas */
      const s = so ? sol.shadow.camera : null; for (const m of this.l) if (m.visible && m.parent.visible) this.corta(m, cam, s); for (const n in frota) for (const m of frota[n].me) if (m.visible) this.corta(m, cam, s); };
  }
  poe(...l) { this.l.push(...l); }
  corta(m, cam, som) {
    if (!m.layers.test(cam.layers)) return; if (!m.castShadow) som = null; planos(cam, m.matrixWorld, T); if (som) planos(som, m.matrixWorld, S);
    const e = m.corte ||= { v: -1, a: null, n: 0, t: 0, s: 0, g: null, u: null, X: null, o: null }, b = m.frustumCulled && m.boundingSphere, a = m.instanceMatrix; if (b) { const { x, y, z } = b.center, r = b.radius + 1; if (!dentro(T, x, y, z, r) && !(som && dentro(S, x, y, z, r))) return; }
    if (e.v !== a.version || e.g !== m.geometry || e.a !== a) this.guarda(m, e); const { X, n } = e; if (!n) return; if (ORD[0].length < n) ORD = ORD.map(() => new Uint16Array(n * 2)); const [J, A, B] = ORD, es = cam.layers.mask === 4 && m.espelha !== undefined ? m.espelha : n; let j = 0, p = 0, q = 0;
    // J: na tela e na sombra; A: só na tela; B: só na sombra
    for (let i = 0; i < n; i++) { const o = i * 4, x = X[o], y = X[o + 1], z = X[o + 2], r = X[o + 3], t = i < es && (!this.liga || dentro(T, x, y, z, r)), s = som && (!this.liga || dentro(S, x, y, z, r) && cai(T, x, y, z, r)); if (t) s ? J[j++] = i : A[p++] = i; else if (s) B[q++] = i; }
    const [C, D, c, d] = p < q ? [A, B, p, q] : [B, A, q, p]; for (let i = 0; i < c; i++) J[j + i] = C[i]; e.t = j + (p < q ? p : p + q); e.s = j + (p < q ? p + q : q); j += c; const tot = j + d; for (let i = 0; i < d; i++) J[j + i] = D[i];
    const u = e.u; let igual = e.k === tot; for (let i = 0; igual && i < tot; i++) igual = u[i] === J[i]; if (igual) return; e.k = tot; u.set(J.subarray(0, tot));
    for (const [at, de] of e.o) { const w = at.itemSize, ar = at.array; for (let i = 0; i < tot; i++) { const o = u[i] * w; for (let k = 0; k < w; k++) ar[i * w + k] = de[o + k]; } at.clearUpdateRanges(); at.addUpdateRange(0, tot * w); at.needsUpdate = true; } e.v = a.version;
  }
  // a lista mudou (o jogador andou, o trânsito mexeu): guarda a cópia inteira, com o centro e o raio de cada uma
  guarda(m, e) {
    const a = m.instanceMatrix, g = m.geometry; if (!e.o || e.a !== a) { e.a = a; e.v = -1; e.o = [a, m.instanceColor, ...Object.values(g.attributes).filter((q) => q.isInstancedBufferAttribute)].filter(Boolean).map((q) => [q, new q.array.constructor(q.array.length)]); e.X = new Float32Array(a.count * 4); e.u = new Uint16Array(a.count); m.onBeforeRender = () => { m.count = e.t; }; m.onBeforeShadow = () => { m.count = e.s; }; }
    if (e.v !== a.version) { e.n = m.count; for (const [q, de] of e.o) { const f = e.n * q.itemSize, ar = q.array; if (f > 400) de.set(ar.subarray(0, f)); else for (let i = 0; i < f; i++) de[i] = ar[i]; } } e.v = a.version; e.g = g; e.k = -1; if (!g.boundingSphere) g.computeBoundingSphere(); const { center: c, radius } = g.boundingSphere, M = e.o[0][1], X = e.X;
    for (let i = 0; i < e.n; i++) { const o = i * 16, x = c.x, y = c.y, z = c.z, w = i * 4; X[w] = M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]; X[w + 1] = M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]; X[w + 2] = M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]; X[w + 3] = radius * Math.sqrt(Math.max(M[o] ** 2 + M[o + 1] ** 2 + M[o + 2] ** 2, M[o + 4] ** 2 + M[o + 5] ** 2 + M[o + 6] ** 2, M[o + 8] ** 2 + M[o + 9] ** 2 + M[o + 10] ** 2)) + .4; /* vento e roda virada */ }
  }
}
