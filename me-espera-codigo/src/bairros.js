// Desenha de perto os modelos 3D dos bairros: casas de cada classe e lanchonete (o worker diz o lugar, ver lotes.js), objetos de rua e plantas novas.
// Um BatchedMesh por arquivo: uma textura, um material e uma chamada, com modelos diferentes. Só entra o que está perto; de longe fica a caixa simples de sempre.
// Os arquivos vêm depois que o mapa já apareceu. Se algum falhar, fica tudo como era.
import * as THREE from "three";
import { pecasNovas } from "./pecas.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { k } from "./geo.js";
import { CASA, CHANFRO, GASTO, QUINA, quinas, semQuina, RELEVO, TOPO, VN, ligaTex } from "./texturas.js";
import { cai, olho } from "./corte.js";
import { LOD, LODA, NL, NOVAS, PONTILHADO } from "./arvores.js";
import { PECAS, N_CASAS, PASSO_MOD } from "./lotes.js";

// centro (x, z) e raio em que o modelo já aparece: dentro dele a placa de vídeo some com a caixa. Raio 0: só caixas
export const TROCA = { value: new THREE.Vector3() };
// entra nas paredes e nos telhados (mundo.js) e na sombra deles. aM: do vértice até o centro da casa, em cm; -32768 é prédio que não troca
export const SOME = (s) => { s.uniforms.uTroca = TROCA; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aM;uniform vec3 uTroca;").replace("#include <project_vertex>", "if(aM.x>-32000.&&distance((modelMatrix*vec4(position.x+aM.x*.01,0.,position.z+aM.y*.01,1.)).xz,uTroca.xy)<uTroca.z)transformed=vec3(0.);\n#include <project_vertex>"); };
export const SOMB_TROCA = new THREE.MeshDepthMaterial(); SOMB_TROCA.onBeforeCompile = SOME; SOMB_TROCA.customProgramCacheKey = () => "troca";

// abre um GLB: { mat, g: { nome: geometria } }, já em metros, pé em y = 0 e frente em +Z
async function abre(url) { const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url + "?v=" + VERSAO), g = {}; let mat; scene.traverse((o) => { if (o.isMesh) { g[o.name] = o.geometry; mat = o.material; } }); mat.map.anisotropy = 8; return { mat, g }; }

// a cor da peça e o sorteio dela (alfa) vêm separados da cor do vértice, que é a sombra própria do modelo
const COR = THREE.ShaderChunk.color_vertex.replace(/vColor \*= getBatchingColor\( getIndirectIndex\( gl_DrawID \) \);/, "vTinta=getBatchingColor(getIndirectIndex(gl_DrawID));");
// alfa do desenho: .6 + .4 x máscara de pintura, ou recorte (_dados.z = 1). O que acende: _dados.x é o número da janela, .y se acende (a parte acesa segue a hora, como nas casas do mapa: U.acesas; acima de .996 é letreiro, a noite toda), .w alerta que pisca
let LEVE = false;
function matCasa(m, U, folha = true, canto = folha && !LEVE) {
  m.alphaTest = .5; m.transparent = false; m.onBeforeCompile = (s) => { s.uniforms.uNoite = U.noite; s.uniforms.uAcesas = U.acesas; s.uniforms.uMolhado = U.molhado; s.uniforms.uTempo = U.tempo; ligaTex(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 _dados;varying vec4 vTinta,vDados;varying float vAlt;varying vec3 vLoc,vNl;" + (canto ? "attribute vec4 _q;varying vec3 vQ;" : "")).replace("#include <color_vertex>", "vTinta=vec4(1.);\n" + COR + "\nvDados=_dados;if(_dados.x<.996)vDados.x=fract(_dados.x+vTinta.a*37.7);").replace("#include <project_vertex>", "vAlt=(batchingMatrix*vec4(transformed,1.)).y;vLoc=transformed*vec3(length(batchingMatrix[0].xyz),length(batchingMatrix[1].xyz),length(batchingMatrix[2].xyz));vNl=normal;" + (canto ? "vQ=_q.xyz*16.;" : "") + "\n#include <project_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vTinta,vDados;varying float vAlt;varying vec3 vLoc,vNl;uniform float uNoite,uMolhado,uTempo,uAcesas;\n" + VN + TOPO(LEVE) + (canto ? "varying vec3 vQ;" + QUINA : "")).replace("#include <map_fragment>", "vec4 tx=texture2D(map,vMapUv);diffuseColor.rgb*=tx.rgb*mix(vec3(1.),vTinta.rgb,clamp((tx.a-.6)/.4,0.,1.)*(1.-vDados.z));diffuseColor.a=tx.a;" + (folha ? CASA : "")).replace("#include <normal_fragment_maps>", folha && !LEVE ? RELEVO + (canto ? CHANFRO.casa + GASTO : "") : "").replace("#include <roughnessmap_fragment>", "float roughnessFactor=" + (folha ? "aspT" : "roughness") + ";\nroughnessFactor*=1.-.4*uMolhado;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=texture2D(emissiveMap,vEmissiveMapUv).rgb*vDados.y*mix(uNoite*(vDados.x>.996?1.05:1.7*smoothstep(.02,0.,vDados.x-uAcesas)),2.5*step(.5,fract(uTempo*.9+vTinta.a)),step(.5,vDados.w))+diffuseColor.rgb*vec3(1.,.6,.28)*uNoite*(.24*exp(-vAlt*.2)+.012);"); }; m.customProgramCacheKey = () => "bairro" + folha; return m;
}

// planta: _dados.x é quanto balança, .y é folha (leva a cor da peça e deixa a luz passar), .z a fase do galho. Sorteio acima de .5 é arbusto. Some pontilhada onde a foto de longe já entrou (arvores.js)
function matPlanta(m, U) {
  m.alphaTest = .5; m.transparent = false; m.side = THREE.DoubleSide; m.onBeforeCompile = (s) => { s.uniforms.uNoite = U.noite; s.uniforms.uTempo = U.tempo; s.uniforms.uLod = LOD; s.uniforms.uLodA = LODA;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 _dados;varying vec4 vTinta;varying vec3 vFolha;uniform float uTempo,uLod,uLodA;").replace("#include <color_vertex>", "vTinta=vec4(1.);\n" + COR)
      .replace("#include <begin_vertex>", "vec3 transformed=position;if(_dados.y<.5&&vTinta.a<.5)transformed.xz*=mix(vTinta.a<.25?.7:1.5,1.,smoothstep(1.3,3.,position.y));{float f=_dados.z*6.28+vTinta.a*63.;transformed.x+=_dados.x*(.12*sin(uTempo*1.3+f)+.04*sin(uTempo*4.1+f*3.));transformed.z+=_dados.x*.08*cos(uTempo*1.1+f);vFolha=vec3(_dados.y,length((modelMatrix*batchingMatrix[3]).xz),vTinta.a<.5?uLod:uLodA);if(vFolha.y>vFolha.z)transformed=vec3(0.);}");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vTinta;varying vec3 vFolha;uniform float uNoite;").replace("#include <map_fragment>", `if(${PONTILHADO}<smoothstep(vFolha.z-4.5,vFolha.z,vFolha.y))discard;\n#include <map_fragment>\ndiffuseColor.rgb*=mix(vec3(1.),vTinta.rgb,vFolha.x);diffuseColor.a*=1.+min(vFolha.y*.006,.4);`)
      .replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);if(vFolha.x<.5&&!gl_FrontFacing)normal=-normal;vec3 nonPerturbedNormal=normal;float faceDirection=1.;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\nreflectedLight.directDiffuse+=vFolha.x*.35*pow(max(0.,dot(-directionalLights[0].direction,normalize(vViewPosition))*.5+.5),3.)*directionalLights[0].color*diffuseColor.rgb*vec3(1.1,1.2,.5)/PI;\n#endif")
      .replace("#include <emissivemap_fragment>", "if(vTinta.a>.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.2,.26,.36)*uNoite;"); }; m.customProgramCacheKey = () => "planta"; return m;
}
const matFoto = (m, giro) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { t: { value: m.map } }, vertexShader: "uniform mat4 uG;attribute vec4 _dados;varying vec2 v;varying vec3 c;void main(){v=uv;c=" + (giro ? "vec3(normalize(mat3(uG)*normal).xy*.5+.5,_dados.y)" : "color.rgb") + ";gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform sampler2D t;varying vec2 v;varying vec3 c;void main(){vec4 q=texture2D(t,v);if(q.a<.5)discard;gl_FragColor=vec4(" + (giro ? "c" : "sqrt(q.rgb*c)") + ",1.);}" });

const _m = new THREE.Matrix4(), _f = new THREE.Frustum();
// BatchedMesh com a escolha do que desenhar feita aqui: corte pela câmera de cada passada, e o modelo de longe também na sombra e no espelho do asfalto
class Lote extends THREE.BatchedMesh {
  constructor(geos, mat, cap, perto) {
    const L = Object.entries(geos); let v = 0, i = 0; for (const [, g] of L) { v += g.attributes.position.count; i += g.index.count; } super(cap, v, i, mat); this.ids = {}; for (const [n, g] of L) this.ids[n] = this.addGeometry(g);
    this._initColorsTexture(); this.lim = perto; this.cap = cap; this.n = 0; this.P = new Float32Array(cap * 5); this.A = new Int32Array(cap * 2); this.frustumCulled = false; this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 300); this.castShadow = this.receiveShadow = true; this.layers.enable(2); this.visible = false; this.raios = this._geometryInfo.map((_, j) => { const s = this.getBoundingSphereAt(j, new THREE.Sphere()); return [s.center.y, s.radius + Math.hypot(s.center.x, s.center.z)]; }); }
  poe(x, z, h, a, b, ex, ey, ez, cor, r, y = 0) { const c = Math.cos(h), s = Math.sin(h); return this.poeM([c * ex, 0, s * ex, 0, 0, ey, 0, 0, -s * ez, 0, c * ez, 0, x, y, z, 1], a, b, cor, r, ey, Math.max(ex, ey, ez)); }
  poeM(M, a, b, cor, r, ey = 1, m = 1) { if (this.n >= this.cap) return false; const i = this.n++, [cy, ra] = this.raios[a], x = M[12], z = M[14]; this._matricesTexture.image.data.set(M, i * 16); this._colorsTexture.image.data.set([cor.r, cor.g, cor.b, r], i * 4); this.P.set([x, M[13] + cy * ey, z, ra * m, Math.hypot(x, z)], i * 5); this.A[i * 2] = a; this.A[i * 2 + 1] = b; return true; }
  fim() { this._matricesTexture.needsUpdate = this._colorsTexture.needsUpdate = true; this.visible = this.n > 0; }
  onBeforeShadow(R, o, c, cs) { this.escolhe(cs, this.simples ? 0 : this.lim * .5, 1e9, olho(c, this.matrixWorld)); }
  onBeforeRender(R, cena, cam) { const e = cam.layers.mask === 4; this.escolhe(cam, e ? this.lim * .4 : this.lim, e ? 110 : 1e9); }
  escolhe(cam, lim, max, ve) { _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(this.matrixWorld), cam.coordinateSystem, cam.reversedDepth); const pl = _f.planes, { P, A } = this, st = this._multiDrawStarts, co = this._multiDrawCounts, id = this._indirectTexture.image.data, by = this.geometry.index.array.BYTES_PER_ELEMENT; let n = 0; for (let i = 0; i < this.n; i++) { const j = i * 5, d = P[j + 4]; if (d > max) continue; const x = P[j], y = P[j + 1], z = P[j + 2], r = -P[j + 3]; let ok = true; for (let q = 0; q < 6 && ok; q++) { const p = pl[q], v = p.normal; ok = v.x * x + v.y * y + v.z * z + p.constant >= r; } if (!ok || ve && !cai(ve, x, y, z, -r)) continue; const g = this._geometryInfo[A[i * 2 + (d > lim ? 1 : 0)]]; st[n] = g.start * by; co[n] = g.count; id[n++] = i; } this._indirectTexture.needsUpdate = true; this._multiDrawCount = n; this._multiDrawBytesPerElement = by; }
}

// deixa todas as geometrias com os mesmos campos (o BatchedMesh pede) e faz a versão espelhada
const padrao = (g) => { const n = g.attributes.position.count, o = new THREE.BufferGeometry(), c = (nome, T, s, norm, f) => { const a = g.attributes[nome], v = new T(n * s); if (a) for (let i = 0; i < n; i++) for (let j = 0; j < Math.min(s, a.itemSize); j++) v[i * s + j] = f(a.getComponent(i, j)); o.setAttribute(nome, new THREE.BufferAttribute(v, s, norm)); }; c("position", Float32Array, 3, false, (v) => v); c("normal", Int8Array, 4, true, (v) => Math.round(v * 127)); c("uv", Uint16Array, 2, true, (v) => Math.round(v * 65535)); c("color", Uint8Array, 4, true, (v) => Math.round(v * 255)); c("_dados", Uint8Array, 4, true, (v) => Math.round(v * 255)); o.setIndex(new THREE.BufferAttribute(new Uint16Array(g.index.array), 1)); return o; };
const espelho = (g) => { const o = g.clone(), p = o.attributes.position.array, n = o.attributes.normal.array, i = o.index.array; for (let j = 0; j < p.length; j += 3) p[j] = -p[j]; for (let j = 0; j < n.length; j += 4) n[j] = -n[j]; for (let j = 0; j < i.length; j += 3) { const t = i[j]; i[j] = i[j + 1]; i[j + 1] = t; } return o; };

export class Bairros {
  constructor(cena, R, qual, U, cenario, arvores) { this.cenario = cenario; this.arvores = arvores; const leve = this.leve = LEVE = qual === "leve", media = qual === "media"; this.cena = cena; this.R = R; this.U = U; this.r1 = leve ? 60 : media ? 70 : 90; this.r2 = leve ? 130 : media ? 200 : 260; this.capC = leve ? 420 : media ? 1000 : 1700; this.g = new THREE.Group(); cena.add(this.g); this.x = 1e12; this.z = 0; this.raio = 0; this.cores = PECAS.map((p) => p[7].map((c) => new THREE.Color(c))); }
  // prepara o desenho antes de entrar em cena: sem isso a primeira aparição travava o jogo
  async entra(geos, mat, cap, perto, onde = this.g) { const o = new Lote(geos, mat, cap, perto); for (const t of [mat.map, mat.emissiveMap]) if (t) this.R.initTexture(t); if (this.aquecer) await this.aquecer(o); onde.add(o); return o; }
  async carrega() { if (this.foi) return; this.foi = true; const { U } = this;
    try { const [a, b] = await Promise.all([abre("modelos/casas.glb"), abre("modelos/lanchonete.glb")]), G = {}, L = {}; PECAS.forEach(([n, , , , , , vira], i) => { for (const l of [0, 1]) { const g = this.leve ? padrao((i < N_CASAS ? a : b).g[n + "_" + l]) : (l ? semQuina : quinas)(padrao((i < N_CASAS ? a : b).g[n + "_" + l])); (i < N_CASAS ? G : L)[i + "_" + l] = g; if (vira) G[i + "e" + l] = espelho(g); } });
      const casas = await this.entra(G, matCasa(a.mat, U), this.capC, this.r1); this.lanche = await this.entra(L, matCasa(b.mat, U), 12, this.r1 * 1.4); this.casas = casas; casas.simples = this.leve; /* na leve a sombra sai do modelo de longe */ this.sujo = true; } catch (e) { console.warn("casas dos bairros", e.message); }
    const tudo = ({ g }) => { const G = {}; for (const n in g) G[n] = padrao(g[n]); return G; };
    try { const r = await abre("modelos/rua.glb"), o = await this.entra({ ...tudo(r), ...tudo({ g: pecasNovas() }) }, matCasa(r.mat, U, false), this.leve ? 90 : 220, 1e9, this.cenario.g); o.layers.disable(2); this.cenario.rua = o; this.cenario.sujo = true; } catch (e) { console.warn("objetos de rua", e.message); }
    try { const r = await abre("modelos/natureza.glb"), G = tudo(r), A = this.arvores, o = await this.entra(G, matPlanta(r.mat, U), A.cap + A.capA, A.nv.cheia, A.g); o.receiveShadow = !this.leve; o.layers.disable(2); for (let i = 10; i < NL; i++) { const [n, w, h, f] = NOVAS[i]; Object.assign(A.L[i], { g: G[n + "_0"], gw: w / f, gh: h / f, novo: true }); } A.refoto(matFoto(r.mat), matFoto(r.mat, true)); A.nat = o; A.x = 1e12; } catch (e) { console.warn("plantas novas", e.message); }
    this.pronto = true; }
  atualizar(P, tiles, mudou) {
    const kk = k(P.z); if (!this.foi && mudou && [...tiles.values()].some((t) => t.g)) setTimeout(() => this.carrega(), 1500);
    if (this.casas && (mudou || this.sujo || Math.hypot(P.x - this.x, P.z - this.z) * kk > 8)) { this.sujo = false; this.x = P.x; this.z = P.z; const l = [], R = this.r2 + 1;
      for (const t of tiles.values()) if (t.mods) { const s = kk / t.K, ox = (P.x - t.X0) * t.K, oz = (P.z - t.Z0) * t.K; if (ox < -R || oz < -R || ox > t.S + R || oz > t.S + R) continue; for (let i = 0, m = t.mods; i < m.length; i += PASSO_MOD) { const x = m[i] - ox, z = m[i + 1] - oz; if (x > R || z > R || x < -R || z < -R) continue; const d = x * x + z * z; if (d < R * R) l.push([d, x * s, z * s, m, i]); } }
      l.sort((a, b) => a[0] - b[0]); const { casas, lanche } = this; casas.n = lanche.n = 0; let raio = this.r2;
      for (const [d, x, z, m, i] of l) { const id = m[i + 3], ex = m[i + 4], n = id + (ex < 0 ? "e" : "_"), o = id < N_CASAS ? casas : lanche; if (!o.poe(x, z, m[i + 2], o.ids[n + 0], o.ids[n + 1], Math.abs(ex), m[i + 5], m[i + 6], this.cores[id][m[i + 7]], m[i + 8] % 1 + (id < 6 || id === 13 || id === 14 ? 0 : id < 8 ? 2 : 4))) { raio = Math.sqrt(d) - .5; break; } }
      casas.fim(); lanche.fim(); this.raio = raio; }
    this.g.position.set((this.x - P.x) * kk, 0, (this.z - P.z) * kk); TROCA.value.set(this.g.position.x, this.g.position.z, this.raio);
  }
}
