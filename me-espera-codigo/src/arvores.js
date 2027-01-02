// Árvores em dois níveis. Perto: modelo com galhos, folhas, vento e luz atravessando a copa.
// Longe: uma "foto" da mesma árvore num retângulo que olha pra câmera (2 triângulos). São várias fotos em volta, e vale a do lado que se está vendo: a silhueta da troca é a mesma do modelo.
// NIVEL: até onde vai o modelo de longe da árvore e do arbusto (m), quantos cabem, fotos em meia volta (a outra meia é o espelho) e tamanho de cada uma
import * as THREE from "three";
import { k, rng } from "./geo.js";
import { GROSSA } from "./lotes.js";

export const PASSO_ARV = 5; // x, z, tamanho, sorteio, espécie
export const NIVEL = { leve: { arvore: 42, cabe: 46, arbusto: 24, cabeA: 40, fotos: 2, foto: [192, 128], cheia: 14 }, media: { arvore: 78, cabe: 170, arbusto: 42, cabeA: 110, fotos: 4, foto: [192, 192], cheia: 34 }, alta: { arvore: 105, cabe: 210, arbusto: 55, cabeA: 190, fotos: 4, foto: [256, 256], cheia: 42 } }; // cheia: distância em que as plantas do natureza.glb deixam o modelo completo
const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
// espécies do natureza.glb (bairros.js carrega): [forma, meia largura, altura, escala, quem faz as vezes dela enquanto não chega]. 15 em diante é arbusto; de 18 pra cima é planta pequena, que só existe de perto
export const NOVAS = { 10: ["arv_larga", 4.6, 8.1, .82, 0], 11: ["arv_frondosa", 4.4, 8.3, .83, 0], 12: ["arv_alta", 3.8, 11, .92, 3], 13: ["arv_rua", 3.1, 6.6, 1, 0], 14: ["arv_ipe", 3.2, 7.1, 1, 2], 15: ["arbusto_a", 1.05, 1.67, 1, 4], 16: ["arbusto_b", 1.36, 1.32, 1, 5], 17: ["arbusto_flor", 1.12, 1.98, 1, 7], 18: ["samambaia", 0, 0, 1.2, 6], 19: ["planta_a", 0, 0, 1, 6], 20: ["planta_b", 0, 0, 1.2, 6], 21: ["flor_a", 0, 0, 1, 7], 22: ["flor_b", 0, 0, 1, 7], 23: ["trevo", 0, 0, 1.2, 4] }, NL = 18;
const TONS = [[1.35, 1.6, 1.15], [1.2, 1.5, .85], [1.05, 1.45, .8], [1.5, 1.5, .8]];
// célula de cada textura no atlas: [u, v, largura, altura]
const CEL = { larga: [0, 0, .5, .5], miuda: [.5, 0, .5, .5], flor: [0, .5, .5, .5], palma: [.5, .5, .5, .25], casca: [.5, .75, .25, .25], folhao: [.75, .75, .25, .25] };

// ---------- texturas desenhadas no próprio navegador ----------
function atlas(N) {
  const c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d", { willReadFrequently: true }), r = rng(.37), M = N / 2;
  const folha = (x, y, a, l, w, h, s, b) => { g.save(); g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, `hsl(${h},${s}%,${b * 1.18}%)`); gr.addColorStop(.5, `hsl(${h},${s}%,${b}%)`); gr.addColorStop(1, `hsl(${h},${s}%,${b * .74}%)`); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .4, -w, l, 0); g.quadraticCurveTo(l * .4, w, 0, 0); g.fill(); g.strokeStyle = `hsla(${h - 8},${s}%,${b * 1.4}%,.5)`; g.lineWidth = Math.max(.6, w * .09); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore(); };
  // ramos saindo do centro, com contorno irregular; camadas de baixo mais escuras
  const ramo = (ox, oy, n, passo, cor, tam) => { for (let cam = 0; cam < 3; cam++) for (let i = 0; i < n; i++) { let a = i / n * 6.283 + r() * .7 + cam, x = ox + M / 2 + (r() - .5) * M * .12, y = oy + M / 2 + (r() - .5) * M * .12; const L = M * (.27 + r() * .16) * (1 - cam * .13), p = M * passo; g.strokeStyle = "#3f3222"; g.lineWidth = M * .007; for (let d = 0, j = 0; d < L; d += p, j++) { const nx = x + Math.cos(a) * p, ny = y + Math.sin(a) * p; if (!cam) { g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); } x = nx; y = ny; a += (r() - .5) * .3; for (const s of [-1, 1]) cor(x, y, a + s * (.75 + r() * .5), tam * M * (.8 + r() * .45), cam); } cor(x, y, a, tam * M, cam); } };
  ramo(0, 0, 11, .047, (x, y, a, l, q) => folha(x, y, a, l, l * .3, 88 + r() * 22, 40 + r() * 14, 17 + q * 6 + r() * 8), .1);
  ramo(M, 0, 15, .026, (x, y, a, l, q) => folha(x, y, a, l, l * .24, 80 + r() * 26, 36 + r() * 14, 18 + q * 6 + r() * 9), .058);
  ramo(0, M, 13, .04, (x, y, a, l, q) => { for (let i = 0; i < 3; i++) { const px = x + (r() - .5) * l, py = y + (r() - .5) * l, b = 66 + q * 8 + r() * 12; g.fillStyle = `hsl(48,12%,${b}%)`; g.beginPath(); for (let j = 0; j < 5; j++) { const t = j * 1.2566 + a; g.ellipse(px + Math.cos(t) * l * .17, py + Math.sin(t) * l * .17, l * .17, l * .12, t, 0, 6.3); } g.fill(); } }, .075);
  // folha de palmeira: haste e folíolos
  { const y0 = M + M * .25; g.strokeStyle = "#6f7a35"; g.lineWidth = M * .014; g.beginPath(); g.moveTo(M, y0); g.lineTo(M * 1.96, y0); g.stroke(); for (let i = 0; i < 74; i++) { const t = i / 74, l = M * .235 * Math.sin(Math.PI * Math.min(1, .16 + t * .86)) ** .6; for (const s of [-1, 1]) folha(M * (1.03 + t * .93), y0, s * (1.12 - t * .62 + (r() - .5) * .12), l * (.88 + r() * .16), M * .0125, 82 + r() * 14, 42, 21 + r() * 13); } }
  // casca do tronco
  { const y0 = M * 1.5, h = M * .5; g.fillStyle = "#6b5b49"; g.fillRect(M, y0, M / 2, h); for (let i = 0; i < 900; i++) { const x = M + r() * M * .49, y = y0 + r() * h, b = 18 + r() * 34; g.fillStyle = `hsla(${26 + r() * 12},18%,${b}%,.42)`; g.fillRect(x, y, M * .006 * (1 + r() * 2), Math.min(h * .3 * r() + 3, N - y)); } }
  // folha larga sozinha, com nervuras: planta tropical e lâmina de capim alto
  { const x0 = M * 1.505, y0 = M * 1.75; g.clearRect(M * 1.5, M * 1.5, M / 2, M / 2); folha(x0, y0, 0, M * .49, M * .42, 94, 46, 27); g.lineWidth = M * .004; g.strokeStyle = "hsla(80,45%,44%,.55)"; for (let i = 1; i < 11; i++) for (const s of [-1, 1]) { const t = i / 12, w = M * .42 * 2 * t * (1 - t) * .93; g.beginPath(); g.moveTo(x0 + M * .47 * t, y0); g.quadraticCurveTo(x0 + M * (.47 * t + .03), y0 + s * w * .6, x0 + M * (.47 * t + .05), y0 + s * w * .86); g.stroke(); } }
  // pinta o fundo transparente com a cor média da célula, senão a borda das folhas fica preta de longe
  const im = g.getImageData(0, 0, N, N), d = im.data, md = {}; const cq = (x, y) => (y >= M ? 2 : 0) + (x >= M ? 1 : 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; if (d[i + 3] > 200) { const m = md[cq(x, y)] ||= [0, 0, 0, 0]; m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; m[3]++; } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, a = d[i + 3]; if (a < 250) { const m = md[cq(x, y)], t = a / 255; for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * t + m[j] / m[3] * (1 - t); } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- modelos ----------
// aF: x = é folha (recebe a cor da instância), y = quanto balança, z = sombra própria da copa
class Copa {
  constructor() { this.p = []; this.n = []; this.uv = []; this.f = []; this.i = []; }
  v(p, n, u, v, cel, f) { const c = CEL[cel], m = .004; this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(c[0] + m + u * (c[2] - 2 * m), c[1] + m + v * (c[3] - 2 * m)); this.f.push(...f); return this.p.length / 3 - 1; }
  carta(o, tam, cel, r, centro, raio) { // um tufo de folhas
    const e = new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3), b = this.p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = new V3(x * tam, y * tam, 0).applyEuler(e).add(o), n = q.clone().sub(centro), d = Math.min(1.25, n.length() / raio), ao = Math.min(1, .3 + .5 * d * d + .25 * Math.max(0, n.y / raio)); n.normalize(); n.y = n.y * .8 + .3; n.normalize(); this.v(q, n, (x + 1) / 2, (y + 1) / 2, cel, [1, .4 + d * .6, ao]); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  galho(a, b, r0, r1, lados = 6, y = 0) { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A).normalize(), s = new V3().crossVectors(d, Math.abs(d.y) > .9 ? new V3(1, 0, 0) : UP).normalize(), t = new V3().crossVectors(d, s), o = this.p.length / 3; for (const [c, r, v] of [[A, r0, 0], [B, r1, 1]]) for (let i = 0; i <= lados; i++) { const w = i / lados * 6.2832, n = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); this.v(c.clone().addScaledVector(n, r), n, i / lados, v, "casca", [0, y * v, A.y < .1 && !v ? .5 : .85]); } for (let i = 0; i < lados; i++) { const q = o + i, w = q + lados + 1; this.i.push(q, q + 1, w, q + 1, w + 1, w); } }
  tufo(c, r, n, tam, cel, rd, centro, raio) { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + rd(), h = Math.sqrt(1 - y * y), f = r * (.62 + rd() * .38); this.carta(new V3(c[0] + Math.cos(a) * h * f, c[1] + y * f * .8, c[2] + Math.sin(a) * h * f), tam * (.85 + rd() * .3), cel, rd, centro, raio); } }
  // folha comprida que sai do pé e verga: dois retângulos emendados. rumo, subida, quanto verga, meia largura, cor da base
  lamina(o, a, el, len, verga, w, r, tom = 1) { const d = new V3(Math.cos(a), 0, Math.sin(a)), l = new V3(-d.z, 0, d.x), P = [o]; for (let j = 0; j < 2; j++) { P.push(P[j].clone().addScaledVector(d, Math.cos(el) * len / 2).add(new V3(0, Math.sin(el) * len / 2, 0))); el -= verga; } for (let j = 0; j < 2; j++) { const b = this.p.length / 3; for (const [i, s] of [[j, -1], [j, 1], [j + 1, 1], [j + 1, -1]]) this.v(P[i].clone().addScaledVector(l, s * w), new V3(d.x * .55 + l.x * s * .3, .8, d.z * .55 + l.z * s * .3).normalize(), i / 2, (s + 1) / 2, "folhao", [1, i * .5, (.42 + .3 * i) * tom]); this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
  fim() { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.uv, 2], ["aF", this.f, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g; }
}
function especies(leve) {
  const q = (n) => Math.max(3, Math.round(n * (leve ? .55 : 1))), t = (x) => x * (leve ? 1.28 : 1), L = [];
  { // 0: árvore de rua, copa larga e fechada (oiti, mangueira)
    const c = new Copa(), r = rng(.11), ce = new V3(0, 4.9, 0); c.galho([0, -.1, 0], [.08, 1.5, .04], .27, .19, 8); c.galho([.08, 1.5, .04], [.02, 2.6, .1], .19, .16, 7);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + r() * .5, R = 1.75 + r() * .45, p = [Math.cos(a) * R, 4.3 + r() * .8, Math.sin(a) * R]; c.galho([.02, 2.45 + r() * .2, .1], [p[0] * .55, 3.6 + r() * .2, p[2] * .55], .11, .07, 5, .1); c.galho([p[0] * .55, 3.65, p[2] * .55], p, .07, .025, 4, .3); c.tufo(p, 1.25, q(9), t(.95), "larga", r, ce, 3.1); } c.tufo([0, 5.9, 0], 1.45, q(12), t(1), "larga", r, ce, 3.1); L.push({ g: c.fim(), w: 3.9, h: 8.2 }); }
  { // 1: palmeira
    const c = new Copa(), r = rng(.23); let a = [0, -.1, 0]; for (let i = 1; i <= 5; i++) { const b = [.05 * i * i * .35, i * 1.72, .03 * i]; c.galho(a, b, .24 - i * .016 + (i === 1 ? .07 : 0), .21 - i * .016, 8, i * .03); a = b; }
    const N = leve ? 13 : 21, T = new V3(...a), S = leve ? 3 : 5; for (let i = 0; i < N; i++) { const h = i * 2.39996, el = 1.12 - 1.5 * (i / N), len = 3 + r() * .5, d = new V3(Math.cos(h), 0, Math.sin(h)), l = new V3(-d.z, 0, d.x), o = c.p.length / 3; let p = T.clone(), an = el; for (let j = 0; j <= S; j++) { const u = j / S, w = .62; for (const s of [-1, 1]) c.v(p.clone().addScaledVector(l, s * w).add(new V3(0, -Math.abs(s) * .16 * u, 0)), new V3(d.x * .5, .8, d.z * .5).normalize(), Math.max(0, u), (s + 1) / 2, "palma", [1, .3 + u, .5 + .5 * Math.min(1, u + (el > 0 ? .3 : 0))]); if (j < S) { const q0 = o + j * 2; c.i.push(q0, q0 + 1, q0 + 2, q0 + 1, q0 + 3, q0 + 2); } p.addScaledVector(d, Math.cos(an) * len / S).add(new V3(0, Math.sin(an) * len / S, 0)); an -= 1.55 / S; } } L.push({ g: c.fim(), w: 3.7, h: 12.2 }); }
  { // 2: ipê florido, copa aberta
    const c = new Copa(), r = rng(.31), ce = new V3(0, 5.1, 0); c.galho([0, -.1, 0], [-.1, 2.3, .05], .19, .13, 7);
    for (let i = 0; i < 7; i++) { const a = i * .9 + r() * .4, R = 1.2 + r() * 1, p = [Math.cos(a) * R, 4.3 + r() * 1.7, Math.sin(a) * R]; c.galho([-.1, 2.1 + r() * .3, .05], [p[0] * .6, 3.4 + r() * .3, p[2] * .6], .075, .045, 5, .1); c.galho([p[0] * .6, 3.5, p[2] * .6], p, .045, .015, 4, .3); c.tufo(p, .95, q(7), t(.76), "flor", r, ce, 2.5); } L.push({ g: c.fim(), w: 3.3, h: 7.4 }); }
  { // 3: árvore de mata, alta e irregular
    const c = new Copa(), r = rng(.43), ce = new V3(.2, 7.2, 0); c.galho([0, -.1, 0], [.15, 3.2, .1], .24, .17, 7); c.galho([.15, 3.2, .1], [-.1, 6, 0], .17, .1, 6, .1); c.galho([-.1, 6, 0], [.3, 8.6, .2], .1, .03, 5, .3);
    for (let i = 0; i < 8; i++) { const a = i * 2.4 + r() * .5, y = 4.7 + i * .55, R = (2.1 - i * .17) * (.8 + r() * .35), p = [Math.cos(a) * R, y + r() * .4, Math.sin(a) * R]; c.galho([0, y - .9, 0], p, .07, .02, 4, .25); c.tufo(p, 1.15, q(8), t(.98), "miuda", r, ce, 3.2); } c.tufo([.3, 9.2, .2], .95, q(6), t(.9), "miuda", r, ce, 3.2); L.push({ g: c.fim(), w: 3.8, h: 11 }); }
  // 4 a 8: arbustos, todos com o mesmo número de retângulos (NQ), porque de perto saem numa malha só
  const NQ = leve ? 30 : 60, T = leve ? 1.35 : 1, arb = (sem, w, h, f) => { const c = new Copa(), r = rng(sem); f(c, r, new V3(0, h * .3, 0)); c.i.length = Math.min(c.i.length, NQ * 6); L.push({ g: c.fim(), w, h }); };
  arb(.59, 1.15, 1.45, (c, r, ce) => c.tufo([0, .66, 0], .72, NQ, .36 * T, "miuda", r, ce, .95)); // 4 redondo
  arb(.67, 1.7, 1.2, (c, r, ce) => { for (let i = 0; i < 5; i++) { const a = i * 1.35 + r(), R = i ? .55 + r() * .4 : 0; c.tufo([Math.cos(a) * R, .32 + r() * .3, Math.sin(a) * R], .5, NQ / 5, .4 * T, i % 2 ? "larga" : "miuda", r, ce, 1.3); } }); // 5 espalhado
  arb(.71, 1.25, 1.75, (c, r) => { for (let i = 0; i < NQ / 2; i++) { const t = i / (NQ / 2), a = i * 2.39996 + r() * .4; c.lamina(new V3(Math.cos(a) * .1, .1 + .35 * (1 - t) * r(), Math.sin(a) * .1), a, 1.35 - t * .75, 1.55 - t * .5 + r() * .25, .75 + r() * .35, (.17 + r() * .06) * T, r, .75 + r() * .45); } }); // 6 folha larga
  arb(.79, 1.4, 1.85, (c, r, ce) => { const v = [[0, .85, 0], [.5, .6, .3], [-.45, .65, -.35], [.05, .6, -.55], [-.15, 1.15, .2]]; for (const p of v) c.tufo(p, .5, Math.floor(NQ * .13), .42 * T, "miuda", r, ce, 1.2); for (let i = 1; i < c.f.length; i += 3) c.f[i - 1] = .6; /* .6: folha que não leva a cor da flor */ for (const p of v) c.tufo([p[0] * 1.15, p[1] + .08, p[2] * 1.15], .6, Math.floor(NQ * .068), .15 * T, "flor", r, ce, 1); }); // 7 florido
  arb(.83, 1.3, 2.15, (c, r) => { for (let i = 0; i < NQ / 2; i++) { const a = i * 2.39996 + r(), R = Math.sqrt(r()) * .2; c.lamina(new V3(Math.cos(a) * R, 0, Math.sin(a) * R), a + (r() - .5), 1.5 - r() * .5, 1.35 + r() * .95, .35 + r() * .75, (.032 + r() * .014) * T, r, .8 + r() * .4); } }); // 8 capim colonião
  L.push(L[8]); // 9: capim seco, a mesma forma com outra cor
  return L;
}

// ---------- materiais ----------
let NOITE;
// na troca, a imagem aparece inteira antes de o modelo começar a sumir: nunca sobra buraco pontilhado na copa
export const LOD = { value: 90 }, LODA = { value: 55 }, ALC = { value: 340 }, LUAR = "totalEmissiveRadiance+=diffuseColor.rgb*vec3(.2,.26,.36)*uNoite;", FAIXA = "9.";
export const PONTILHADO = "fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))";
// luz do sol atravessando a folha quando se olha contra ele
const ATRAVES = (f) => `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{vec3 sl=directionalLights[0].direction;float at=.16*max(dot(-normal,sl),0.)+.3*pow(max(dot(-geometryViewDir,sl),0.),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.1,.5)*directionalLights[0].color*at*${f};}
#endif`;
const NORMAL_FOLHA = "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;";

// formas: tabela com os vértices dos arbustos (3 linhas por forma: lugar, normal, desenho). A instância diz a forma, e uma malha só desenha todas
const LER = "uniform sampler2D tFo;vec3 qP,qN,qF;vec2 qU;void ler(int f){f*=3;vec4 a=texelFetch(tFo,ivec2(gl_VertexID,f),0),b=texelFetch(tFo,ivec2(gl_VertexID,f+1),0),c=texelFetch(tFo,ivec2(gl_VertexID,f+2),0);qP=a.xyz;qN=b.xyz;qU=c.xy;qF=vec3(a.w,b.w,c.z);}\n#define position qP\n#define normal qN\n#define uv qU\n#define aF qF\n";
function tabela(L) { const q = L.map((e) => e.g.attributes), M = Math.max(...q.map((a) => a.position.count)), d = new Float32Array(M * L.length * 12); q.forEach((a, f) => { for (let i = 0; i < a.position.count; i++) { d.set([a.position.getX(i), a.position.getY(i), a.position.getZ(i), a.aF.getX(i)], (f * 3 * M + i) * 4); d.set([a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i), a.aF.getY(i)], ((f * 3 + 1) * M + i) * 4); d.set([a.uv.getX(i), a.uv.getY(i), a.aF.getZ(i)], ((f * 3 + 2) * M + i) * 4); } }); const t = new THREE.DataTexture(d, M, L.length * 3, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }
function matPerto(tex, tempo, formas) {
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .78 });
  m.onBeforeCompile = (s) => { s.uniforms.uTempo = tempo; s.uniforms.uLod = formas ? LODA : LOD; s.uniforms.tFo = { value: formas };
    if (formas) s.uniforms.uNoite = NOITE; if (formas) s.vertexShader = s.vertexShader.replace("void main() {", "void main() {\nler(int(aCor.w+.5));");
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute " + (formas ? "vec4 aCor;" + LER : "vec3 aF,aCor;") + "varying vec3 vCorF;varying vec2 vFD;uniform float uTempo,uLod;")
      .replace("#include <begin_vertex>", `vec3 transformed=position;${formas ? "" : `if(aF.x<.5)transformed.xz*=mix(length(instanceMatrix[0].xyz)<${GROSSA}?.7:1.5,1.,smoothstep(1.3,3.,position.y));`}vec3 cen=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float ds=length(cen.xz);vCorF=${formas ? "(aF.x<.7?vec3(1.,1.15,.8):aCor.rgb)" : "mix(vec3(1.),aCor,aF.x)"}*aF.z;vFD=vec2(aF.x,ds);
        float fa=dot(instanceMatrix[3].xz,vec2(.13,.21)),am=aF.y*(.5+.5*sin(uTempo*.7+fa));transformed.x+=am*.07*sin(uTempo*1.6+fa+position.y*.4);transformed.z+=am*.05*sin(uTempo*1.3+fa*1.7);transformed+=aF.x*aF.y*.018*sin(uTempo*5.+position.yzx*7.+fa);
        if(ds>uLod)transformed=vec3(0.);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCorF;varying vec2 vFD;uniform float uLod;")
      .replace("#include <map_fragment>", `if(${PONTILHADO}<smoothstep(uLod-${FAIXA}*.5,uLod,vFD.y))discard;\n#include <map_fragment>\ndiffuseColor.rgb*=vCorF;diffuseColor.a=mix(1.,diffuseColor.a*(1.+min(vFD.y*.006,.5)),step(.5,vFD.x));`)
      .replace("#include <normal_fragment_begin>", NORMAL_FOLHA).replace("#include <lights_fragment_end>", ATRAVES("vFD.x")); if (formas) s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float uNoite;\nvoid main() {").replace("#include <emissivemap_fragment>", LUAR); };
  m.customProgramCacheKey = () => "arvPerto" + (formas ? "A" : ""); return m;
}
// a sombra lê a mesma tabela
function sombraArb(formas) { const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => { s.uniforms.tFo = { value: formas }; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aCor;" + LER).replace("void main() {", "void main() {\nler(int(aCor.w+.5));"); }; m.customProgramCacheKey = () => "somArb"; return m; }
function matLonge([tex, dad], n, vistas, larg) {
  const m = new THREE.MeshStandardMaterial({ alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .9 });
  m.onBeforeCompile = (s) => { s.uniforms.uFoto = { value: tex }; s.uniforms.uDado = { value: dad }; s.uniforms.uLarg = { value: larg }; s.uniforms.uLod = LOD; s.uniforms.uLodA = LODA; s.uniforms.uAlc = ALC; s.uniforms.uNoite = NOITE;
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec4 aCor;varying vec3 vCorF;varying vec4 vUD;varying vec4 vVi;uniform float uLod,uLodA,uAlc,uLarg[${n}];`)
      .replace("#include <beginnormal_vertex>", `vec3 cen=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 olho=normalize(cameraPosition.xz-cen.xz+vec2(1e-4));vec3 lado=vec3(olho.y,0.,-olho.x);vec3 objectNormal=normalize(lado*position.x*1.1+vec3(0.,position.y*1.3-.25,0.)+vec3(olho.x,0.,olho.y)*.55);`)
      .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal=(viewMatrix*vec4(objectNormal,0.)).xyz;")
      .replace("#include <begin_vertex>", `vec3 transformed=position;float ds=length(cen.xz);vCorF=aCor.rgb;float esp=floor(aCor.w),larg=instanceMatrix[0][0]*uLarg[int(esp)],vi=mod((fract(aCor.w)*6.2831853-atan(olho.x,olho.y))*${(vistas / Math.PI).toFixed(5)}+${vistas * 4}.,${vistas * 2}.);vVi=vec4(floor(vi),fract(vi),olho);bool ab=esp>14.5||esp>3.5&&esp<9.5;float lo=ab?uLodA:uLod,ta=ab?smoothstep(uAlc,uAlc*.75,ds):1.;vUD=vec4((esp+.5+position.x*.5)/${n}.,position.y,ds,lo);`)
      .replace("#include <project_vertex>", `vec3 wp=cen+(lado*position.x*larg+vec3(0.,position.y*instanceMatrix[1][1],0.))*ta;if(ds<lo-${FAIXA})wp=cen;vec4 mvPosition=viewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCorF;varying vec4 vUD;varying vec4 vVi;uniform sampler2D uFoto,uDado;uniform float uNoite;")
      .replace("#include <map_fragment>", `if(${PONTILHADO}>=smoothstep(vUD.w-${FAIXA},vUD.w-${FAIXA}*.5,vUD.z))discard;
/* entre dois lados as fotos se misturam pontilhadas; do outro lado da árvore é a mesma foto espelhada */ float lv=vVi.x+step(fract(${PONTILHADO}+.5),smoothstep(.4,.6,vVi.y));lv=mod(lv,${vistas * 2}.);float vira=lv>${vistas}.-.5?-1.:1.,ce=floor(vUD.x*${n}.)+.5;vec2 uf=vec2((ce+clamp((vUD.x*${n}.-ce)*vira,-.49,.49))/${n}.,(mod(lv,${vistas}.)+clamp(vUD.y,.01,.985))/${vistas}.),dx=vec2(dFdx(vUD.x),dFdx(vUD.y)/${vistas}.),dy=vec2(dFdy(vUD.x),dFdy(vUD.y)/${vistas}.);vec4 ft=textureGrad(uFoto,uf,dx,dy);vec3 fd=textureGrad(uDado,uf,dx,dy).rgb; /* giro da folha e quanto é folha */ fd.xy=fd.xy*2.-1.;vec3 cf=floor(vUD.x*${n}.)==7.?mix(vec3(1.,1.15,.8),vCorF,smoothstep(.76,.88,ft.b/max(ft.g,.01)))*1.:mix(vec3(1.),vCorF,fd.z); /* no florido, só a flor leva a cor */ diffuseColor=vec4(ft.rgb*ft.rgb*cf,ft.a);`)
      .replace("#include <normal_fragment_begin>", "vec3 copa=normalize(vNormal),normal=normalize((viewMatrix*vec4(vVi.w*fd.x*vira+vVi.z*sqrt(max(0.,1.-dot(fd.xy,fd.xy))),fd.y,-vVi.z*fd.x*vira+vVi.w*sqrt(max(0.,1.-dot(fd.xy,fd.xy))),0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;")
      /* a copa faz sombra nela mesma e no tronco, como o mapa de sombra faz no modelo */ .replace("#include <lights_fragment_end>", "#if NUM_DIR_LIGHTS > 0\nreflectedLight.directDiffuse*=mix(.22,smoothstep(-.3,.6,dot(copa,directionalLights[0].direction)),fd.z);\n#endif\n" + ATRAVES(".8")).replace("#include <emissivemap_fragment>", `if(vUD.x*${n}.>4.&&(vUD.x*${n}.<10.||vUD.x*${n}.>15.))${LUAR}`); };
  m.customProgramCacheKey = () => "arvLonge" + n; return m;
}
// fotografa cada espécie de vários lados, sem luz, pra usar de longe. larg: quanto a foto é mais larga que a medida da espécie (copa torta não sai cortada)
function fotografar(R, L, tex, { fotos: V, foto: [W, H] }, larg, rt, mn, md) {
  const n = L.length, mesa = new THREE.WebGLRenderTarget(W * n, H, { samples: 4 }); meia = new THREE.WebGLRenderTarget(W * n / 2, H / 2, { samples: 4 }); rt ||= [1, 2].map((d) => new THREE.WebGLRenderTarget(W * n / d, H * V / d, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, depthBuffer: false })); /* a cor e, na metade do tamanho, o giro das folhas (pra luz) */ rt.forEach((q) => R.initRenderTarget(q)); const cena = new THREE.Scene(), cam = new THREE.OrthographicCamera(-n / 2, n / 2, 1, 0, .1, 100); cam.position.z = 50;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tex } }, vertexShader: "attribute vec3 aF;varying vec2 v;varying vec3 f;void main(){v=uv;f=aF;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform sampler2D t;varying vec2 v;varying vec3 f;void main(){vec4 c=texture2D(t,v);if(f.x>.5&&c.a<.45)discard;gl_FragColor=vec4(sqrt(c.rgb*f.z),1.);}" }), d = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tex } }, vertexShader: "uniform mat4 uG;attribute vec3 aF;varying vec2 v;varying vec3 f;void main(){v=uv;f=vec3(normalize(mat3(uG)*normal).xy,aF.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform sampler2D t;varying vec2 v;varying vec3 f;void main(){if(f.z>.5&&texture2D(t,v).a<.45)discard;gl_FragColor=vec4(f.xy*.5+.5,f.z,1.);}" });
  const me = L.map((e, i) => { const me = new THREE.Mesh(e.g), p = e.g.attributes.position, w = e.gw || e.w; let r = 0; for (let j = 0; j < p.count; j++) r = Math.max(r, Math.hypot(p.getX(j), p.getZ(j))); larg[i] = Math.max(1, r * 1.02 / w); me.matrixAutoUpdate = false; me.frustumCulled = false; cena.add(me); return me; });
  const cor = R.getClearColor(new THREE.Color()).clone(), al = R.getClearAlpha(), O = new THREE.Vector2(), G = new THREE.Matrix4(); for (const q of [d, md]) if (q) q.uniforms.uG = { value: G };
  for (let v = 0; v < V; v++) { G.makeRotationY(v * Math.PI / V); me.forEach((q, i) => { const e = L[i]; q.matrix.makeScale(.5 / ((e.gw || e.w) * larg[i]), 1 / (e.gh || e.h), .1).multiply(G).setPosition(i - n / 2 + .5, 0, 0); });
    [[mesa, m, mn, .09, .13, .04], [meia, d, md, .5, .7, 1]].forEach(([alvo, a, b, ...c], j) => { me.forEach((q, i) => { q.material = L[i].novo ? b : a; }); R.setClearColor(new THREE.Color(...c), 0); R.setRenderTarget(alvo); R.clear(); R.render(cena, cam); R.setRenderTarget(null); R.copyTextureToTexture(alvo.texture, rt[j].texture, null, O.set(0, v * alvo.height)); }); }
  R.setClearColor(cor, al); for (const q of [mesa, meia, m, d]) q.dispose(); return rt;
}

const cor = new THREE.Color();
export function tinta(esp, r) { // variação de cor por árvore
  if (esp > 9) return cor.setRGB(...(esp === 14 || esp > 16 ? [1.15, 1.1, 1.05] : TONS[Math.floor((r * 5.7) % 1 * 4)]));
  if (esp === 2) return r < .62 ? cor.setRGB(1.25, .78, .06) : r < .9 ? cor.setRGB(1, .36, .72) : cor.setRGB(1.05, 1, .95);
  if (esp === 7) { const c = [[1.2, .12, .5], [1.2, .1, .1], [1.3, .5, .08], [1.15, .4, .75], [.65, .2, 1], [1.25, 1.2, 1.1]][Math.floor(r * 6)]; return cor.setRGB(...c); } const q = (r * 5.7) % 1; if (esp === 9) return cor.setRGB(1.5 + q * .6, 1 + q * .35, .8 + q * .3); if (esp === 8) return cor.setRGB(1.15 + q * .65, 1.15 + q * .2, .75 + q * .2);
  if (esp === 6) return r < .16 ? cor.setRGB(1.5, .5, .75) : cor.setRGB(.75 + q * .5, 1.05 + q * .35, .8); if (esp > 3) return cor.setRGB(.8 + q * .75, .95 + q * .4, .7 + (r * 3.1 % 1) * .35);
  const s = (r * 7.3) % 1; return cor.setRGB(.95 + s * .5, 1.12 + s * .16, .8 + (r * 3.1 % 1) * .3);
}

// o mesmo giro do modelo de perto, em voltas
const giro = (e, r) => Math.min(.998, (e > 3 ? r * 97 / (Math.PI * 2) : r) % 1);
export class Arvores {
  constructor(cena, R, qual, tempo, noite) {
    const leve = qual === "leve"; NOITE = noite; const NV = this.nv = NIVEL[qual]; this.raio = NV.arvore; const cap = NV.cabe; LOD.value = this.raio;
    const tex = atlas(leve ? 512 : 1024); this.L = especies(leve); for (let i = 10; i < NL; i++) { const [, w, h, , o] = NOVAS[i]; this.L[i] = { g: this.L[o].g, w, h, gw: this.L[o].w, gh: this.L[o].h }; } const larg = new Array(NL).fill(1), foto = fotografar(R, this.L, tex, NV, larg); this.ml = matLonge(foto.map((q) => q.texture), NL, NV.fotos, larg); this.refoto = (m, d) => fotografar(R, this.L, tex, NV, larg, foto, m, d); const mp = matPerto(tex, tempo);
    this.g = new THREE.Group(); cena.add(this.g); this.cap = cap; this.raioA = NV.arbusto; this.capA = NV.cabeA; LODA.value = this.raioA; this.me = this.L.slice(0, 4).map((e) => { const m = new THREE.InstancedMesh(e.g, mp, cap); e.g.setAttribute("aCor", this.cor(cap, 3)); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = !leve; this.g.add(m); return m; });
    { const fo = tabela(this.L.slice(4, 10)), g = this.L[4].g.clone(); g.setAttribute("aCor", this.cor(this.capA, 4)); const m = this.arb = new THREE.InstancedMesh(g, matPerto(tex, tempo, fo), this.capA); m.customDepthMaterial = sombraArb(fo); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = !leve; this.g.add(m); }
    this.q = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0); this.x = 1e12; this.z = 0; { const n = leve ? 900 : 2200, g = this.q.clone(); g.setAttribute("aCor", this.cor(n, 4)); const m = this.arbL = new THREE.InstancedMesh(g, this.ml, n); m.count = 0; m.frustumCulled = false; m.layers.set(1); cena.add(m); this.ax = 1e12; this.az = 0; }
  }
  cor(n, s) { return new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); }
  // malha das árvores distantes de uma célula do mapa
  longe(arv, l) {
    if (!l.length) return null; const m = new Float32Array(l.length * 16), cor = new Float32Array(l.length * 4), M = new THREE.Matrix4();
    l.forEach((i, j) => { const [x, z, s, r, e] = arv.subarray(i, i + PASSO_ARV), E = this.L[e], t = tinta(e, r), y = s * (.85 + r * .4); M.makeScale(E.w * s, E.h * y, 1).setPosition(x, -.05, z).toArray(m, j * 16); cor.set([t.r, t.g, t.b, e + giro(e, r)], j * 4); }); return { m, cor };
  }
  longa(n) { const g = this.q.clone(); g.setAttribute("aCor", this.cor(n, 4)); return g;
  }
  // arbustos do pedaço a menos de R metros. Vêm do worker em ordem de x, então procura só na faixa certa
  emVolta(t, P, R, f) { const ox = (P.x - t.X0) * t.K, oz = (P.z - t.Z0) * t.K, a = t.arbs, R2 = R * R; if (ox < -R || oz < -R || ox > t.S + R || oz > t.S + R) return; let i = 0, j = a.length / 5; while (i < j) { const m = (i + j) >> 1; a[m * 5] < ox - R ? i = m + 1 : j = m; } for (i *= 5; i < a.length && a[i] < ox + R; i += 5) { const x = a[i] - ox, z = a[i + 1] - oz, d = x * x + z * z; if (d < R2) f(d, x, z, i, a); } }
  // arbustos distantes numa malha só, até uns 380 m; refaz a cada 35 m
  arbustos(P, kk, tiles, mudou) { const m = this.arbL; if (mudou || Math.hypot(P.x - this.ax, P.z - this.az) * kk > 35) { this.ax = P.x; this.az = P.z; const R = 380, l = [], A = m.instanceMatrix.array, c = m.geometry.attributes.aCor, N = m.instanceMatrix.count; for (const t of tiles.values()) if (t.arbs) this.emVolta(t, P, R, (d, x, z, i, a) => { if (a[i + 4] < NL && (a[i + 4] < 8 || a[i + 2] > .5 || d < 2e4)) /* tufo pequeno não aparece de longe */ l.push([d, x, z, i, a]); }); if (l.length > N) { l.sort((a, b) => a[0] - b[0]); l.length = N; }
      l.forEach(([, x, z, i, a], j) => { const s = a[i + 2], r = a[i + 3], e = a[i + 4], E = this.L[e], t = tinta(e, r); j *= 16; A.fill(0, j, j + 16); A[j] = A[j + 10] = E.w * s; A[j + 5] = E.h * s * (.85 + r * .4); A[j + 12] = x; A[j + 13] = -.05; A[j + 14] = z; A[j + 15] = 1; c.setXYZW(j / 16, t.r, t.g, t.b, e + giro(e, r)); }); this.alc = l.length < N ? R : Math.sqrt(l[N - 1][0]); m.count = l.length; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = c.needsUpdate = true; } ALC.value = this.alc - 36; m.position.set((this.ax - P.x) * kk, 0, (this.az - P.z) * kk); }
  // refaz a lista das árvores detalhadas quando o jogador anda alguns metros
  atualizar(P, tiles, mudou) {
    const kk = k(P.z); this.arbustos(P, kk, tiles, mudou); if (mudou || Math.hypot(P.x - this.x, P.z - this.z) * kk > 7) {
      this.x = P.x; this.z = P.z; const R = this.raio + 8, RA = (this.raioA + 8) ** 2, l = [], la = []; /* dos mais de 10 mil arbustos do pedaço, só entram os do quadrado em volta */ for (const t of tiles.values()) if (t.arv) { const ox = (P.x - t.X0) * t.K, oz = (P.z - t.Z0) * t.K; if (ox < -R || oz < -R || ox > t.S + R || oz > t.S + R) continue; const a = t.arv; for (let i = 0; i < a.length; i += PASSO_ARV) { const x = a[i] - ox, z = a[i + 1] - oz, d = x * x + z * z; if (d < R * R) l.push([d, x, z, a[i + 2], a[i + 3], a[i + 4]]); } }
      for (const t of tiles.values()) if (t.arbs) this.emVolta(t, P, this.raioA + 8, (d, x, z, i, a) => la.push([d, x, z, a[i + 2], a[i + 3], a[i + 4]]));
      let D = this.raio; if (l.length > this.cap) { l.sort((a, b) => a[0] - b[0]); D = Math.max(14, Math.min(D, Math.sqrt(l[this.cap][0]) - 8)); l.length = this.cap; } LOD.value = D; let DA = this.raioA; if (la.length > this.capA) { la.sort((a, b) => a[0] - b[0]); DA = Math.max(12, Math.min(DA, Math.sqrt(la[this.capA][0]) - 8)); la.length = this.capA; } LODA.value = DA;
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new V3(), S = new V3(); for (const m of this.me) m.count = 0; const { nat } = this; if (nat) nat.n = 0;
      const nova = (x, z, s, r, e) => { const [n, , , f] = NOVAS[e], q = s * f, a = nat.ids[n + "_0"]; nat.poe(x, z, r * 97, a, e < 15 ? nat.ids[n + "_1"] : a, q, q * (.85 + r * .4), q, tinta(e, r), e < 15 ? r * .24 + (s < GROSSA ? 0 : .25) : .5 + r * .49, -.05); };
      for (let [, x, z, s, r, e] of l) { if (e > 9) { if (nat) { nova(x, z, s, r, e); continue; } e = NOVAS[e][4]; } const m = this.me[e], i = m.count++, t = tinta(e, r); m.setMatrixAt(i, M.compose(V.set(x, -.05, z), Q.setFromAxisAngle(UP, r * 6.28), S.set(s, s * (.85 + r * .4), s))); m.geometry.attributes.aCor.setXYZ(i, t.r, t.g, t.b); }
      const ar = this.arb, ac = ar.geometry.attributes.aCor; let i = 0; for (let [, x, z, s, r, e] of la) { if (e > 9) { if (nat) { nova(x, z, s, r, e); continue; } e = NOVAS[e][4]; } const t = tinta(e, r); ar.setMatrixAt(i, M.compose(V.set(x, -.05, z), Q.setFromAxisAngle(UP, r * 97), S.set(s, s * (.85 + r * .4), s))); ac.setXYZW(i++, t.r, t.g, t.b, e - 4); } ar.count = i; if (nat) { nat.fixos = nat.n; nat.fim(); } ar.visible = ar.count > 0; ar.instanceMatrix.needsUpdate = ac.needsUpdate = true;
      for (const m of this.me) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aCor.needsUpdate = true; } }
    this.g.position.set((this.x - P.x) * kk, 0, (this.z - P.z) * kk);
  }
}
