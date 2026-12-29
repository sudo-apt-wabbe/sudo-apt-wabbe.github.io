// Postes, lâmpadas, caixas d'água, árvores distantes e a sombra embaixo delas: cada coisa é uma malha só pra todos os pedaços do mapa, em vez de uma por célula.
// A lista é montada quando uma célula entra ou sai de vista (a cada ~100 m andados), nunca por quadro; o corte pela câmera (corte.js) escolhe entre as que têm muitos triângulos.
import * as THREE from "three";
import { k } from "./geo.js";

export class Juntas {
  constructor(cena, tipos, leve) {
    // tipos: nome -> [geometria, material, quantas cabem de saída, { camada, espelha, sombra, ordem }]
    this.t = {}; this.g = new THREE.Group(); cena.add(this.g); this.leve = leve; this.x = this.z = 0; this.kk = 1; this.id = 0; this.h = -1;
    for (const n in tipos) { const [ge, mat, cap, o] = tipos[n], m = new THREE.InstancedMesh(ge, mat, cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = !!o.recebe; m.castShadow = !!o.sombra; if (o.camada) m.layers.set(o.camada); if (o.espelha && !leve) m.layers.enable(2); if (o.ordem) m.renderOrder = o.ordem; this.g.add(m); this.t[n] = m;
      if (!o.corta) m.onBeforeRender = (R, c, cam) => { m.count = cam.layers.mask === 4 ? m.espelha : m.total; }; } // o asfalto molhado só espelha as células de perto, que vêm primeiro
  }
  // muda: [célula, ...] com f = 1 à vista, 2 no espelho do asfalto, 4 perto (poste completo). c.m[nome] = matrizes no pedaço, c.cor = cor das árvores
  monta(P, tiles) {
    this.x = P.x; this.z = P.z; const kk = this.kk = k(P.z), { t: T } = this; for (const n in T) T[n].n = 0;
    for (const t of tiles.values()) if (t.cel) for (const c of t.cel) if (c.f & 1) for (const q in c.m) T[this.nome(q, c)].n += c.m[q].length / 16;
    for (const q in T) { const m = T[q], a = m.instanceMatrix, c = m.geometry.attributes.aCor; if (m.n > a.count) { const n = Math.ceil(m.n * 1.4); m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); if (c) m.geometry.setAttribute("aCor", new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); } m.total = 0; }
    for (const es of [2, 0]) { for (const t of tiles.values()) if (t.cel) { const s = kk / t.K, ox = (t.X0 - P.x) * kk, oz = (t.Z0 - P.z) * kk; for (const c of t.cel) if (c.f & 1 && (c.f & 2) === es) for (const q in c.m) { const m = T[this.nome(q, c)], A = m.instanceMatrix.array, D = c.m[q]; let o = m.total * 16; if (q === "arv") m.geometry.attributes.aCor.array.set(c.cor, m.total * 4); m.total += D.length / 16;
      for (let i = 0; i < D.length; i += 16, o += 16) { A.set(D.subarray(i, i + 16), o); for (let j = 0; j < 12; j += 4) { A[o + j] *= s; A[o + j + 2] *= s; } A[o + 12] = D[i + 12] * s + ox; A[o + 14] = D[i + 14] * s + oz; } } } if (es) for (const q in T) T[q].espelha = T[q].total; }
    for (const q in T) { const m = T[q]; m.count = m.total; m.visible = m.total > 0; for (const a of [m.instanceMatrix, m.geometry.attributes.aCor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, m.total * a.itemSize); a.needsUpdate = true; } }
  }
  nome(q, c) { return q === "poste" && !(c.f & 4) && !this.leve ? "posteL" : q; }
  // quem saiu ou entrou de vista desde a última vez? h junta tudo num número
  olha(P, tiles, d) {
    const kk = k(P.z); let h = 7; for (const t of tiles.values()) if (t.cel) for (const c of t.cel) { const x = Math.abs(c.x - P.x) * kk, z = Math.abs(c.z - P.z) * kk, r = Math.hypot(x, z); c.f = (r < d + 320 ? 1 : 0) | (Math.max(x, z) < 360 ? 2 : 0) | (r < 340 ? 4 : 0); if (c.f) h = Math.imul(h, 31) + (c.id ||= ++this.id) * 8 + c.f | 0; } if (h !== this.h) { this.h = h; this.monta(P, tiles); }
  }
  anda(P) { const kk = k(P.z), s = kk / this.kk; this.g.position.set((this.x - P.x) * kk, 0, (this.z - P.z) * kk); this.g.scale.set(s, 1, s); }
}
