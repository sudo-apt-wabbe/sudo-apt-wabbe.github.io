// Árvores em dois níveis. Perto: modelo com galhos, folhas, vento e luz atravessando a copa.
// Longe: uma "foto" da mesma árvore num retângulo que olha pra câmera (2 triângulos).
import * as THREE from "three";
import { k, rng } from "./geo.js";

export const PASSO_ARV = 5; // x, z, tamanho, sorteio, espécie
const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
// célula de cada textura no atlas: [u, v, largura, altura]
const CEL = { larga: [0, 0, .5, .5], miuda: [.5, 0, .5, .5], flor: [0, .5, .5, .5], palma: [.5, .5, .5, .25], casca: [.5, .75, .5, .25] };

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
  { const y0 = M * 1.5, h = M * .5; g.fillStyle = "#6b5b49"; g.fillRect(M, y0, M, h); for (let i = 0; i < 900; i++) { const x = M + r() * M, y = y0 + r() * h, b = 18 + r() * 34; g.fillStyle = `hsla(${26 + r() * 12},18%,${b}%,.42)`; g.fillRect(x, y, M * .006 * (1 + r() * 2), Math.min(h * .3 * r() + 3, N - y)); } }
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
  { // 4: arbusto
    const c = new Copa(), r = rng(.59), ce = new V3(0, .5, 0); for (const p of [[0, .75, 0], [.75, .5, .3], [-.6, .5, -.4], [.1, .45, -.75]]) c.tufo(p, .6, q(6), t(.6), r() < .5 ? "miuda" : "larga", r, ce, 1.3); L.push({ g: c.fim(), w: 2, h: 2.1 }); }
  return L;
}

// ---------- materiais ----------
// na troca, a imagem aparece inteira antes de o modelo começar a sumir: nunca sobra buraco pontilhado na copa
const LOD = { value: 90 }, FAIXA = "9.", PONTILHADO = "fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))";
// luz do sol atravessando a folha quando se olha contra ele
const ATRAVES = (f) => `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{vec3 sl=directionalLights[0].direction;float at=.16*max(dot(-normal,sl),0.)+.3*pow(max(dot(-geometryViewDir,sl),0.),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.1,.5)*directionalLights[0].color*at*${f};}
#endif`;
const NORMAL_FOLHA = "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;";

function matPerto(tex, tempo) {
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .78 });
  m.onBeforeCompile = (s) => { s.uniforms.uTempo = tempo; s.uniforms.uLod = LOD;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aF,aCor;varying vec3 vCorF;varying vec2 vFD;uniform float uTempo,uLod;")
      .replace("#include <begin_vertex>", `vec3 transformed=position;vec3 cen=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float ds=length(cen.xz);vCorF=mix(vec3(1.),aCor,aF.x)*aF.z;vFD=vec2(aF.x,ds);
        float fa=dot(instanceMatrix[3].xz,vec2(.13,.21)),am=aF.y*(.5+.5*sin(uTempo*.7+fa));transformed.x+=am*.07*sin(uTempo*1.6+fa+position.y*.4);transformed.z+=am*.05*sin(uTempo*1.3+fa*1.7);transformed+=aF.x*aF.y*.018*sin(uTempo*5.+position.yzx*7.+fa);
        if(ds>uLod)transformed=vec3(0.);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCorF;varying vec2 vFD;uniform float uLod;")
      .replace("#include <map_fragment>", `if(${PONTILHADO}<smoothstep(uLod-${FAIXA}*.5,uLod,vFD.y))discard;\n#include <map_fragment>\ndiffuseColor.rgb*=vCorF;diffuseColor.a=mix(1.,diffuseColor.a*(1.+min(vFD.y*.006,.5)),step(.5,vFD.x));`)
      .replace("#include <normal_fragment_begin>", NORMAL_FOLHA).replace("#include <lights_fragment_end>", ATRAVES("vFD.x")); };
  m.customProgramCacheKey = () => "arvPerto"; return m;
}
function matLonge(tex, n) {
  const m = new THREE.MeshStandardMaterial({ alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .9 });
  m.onBeforeCompile = (s) => { s.uniforms.uFoto = { value: tex }; s.uniforms.uLod = LOD;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aCor;varying vec3 vCorF;varying vec3 vUD;uniform float uLod;")
      .replace("#include <beginnormal_vertex>", `vec3 cen=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 olho=normalize(cameraPosition.xz-cen.xz+vec2(1e-4));vec3 lado=vec3(olho.y,0.,-olho.x);vec3 objectNormal=normalize(lado*position.x*1.1+vec3(0.,position.y*1.3-.25,0.)+vec3(olho.x,0.,olho.y)*.55);`)
      .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal=(viewMatrix*vec4(objectNormal,0.)).xyz;")
      .replace("#include <begin_vertex>", `vec3 transformed=position;float ds=length(cen.xz);vCorF=aCor.rgb;float esp=floor(aCor.w),vira=fract(aCor.w)>.25?-1.:1.;vUD=vec3((esp+.5+position.x*.5*vira)/${n}.,position.y,ds);`)
      .replace("#include <project_vertex>", `vec3 wp=cen+lado*position.x*instanceMatrix[0][0]+vec3(0.,position.y*instanceMatrix[1][1],0.);if(ds<uLod-${FAIXA})wp=cen;vec4 mvPosition=viewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCorF;varying vec3 vUD;uniform sampler2D uFoto;uniform float uLod;")
      .replace("#include <map_fragment>", `if(${PONTILHADO}>=smoothstep(uLod-${FAIXA},uLod-${FAIXA}*.5,vUD.z))discard;vec4 ft=texture2D(uFoto,vUD.xy);diffuseColor=vec4(ft.rgb*ft.rgb*vCorF,ft.a);`)
      .replace("#include <normal_fragment_begin>", NORMAL_FOLHA).replace("#include <lights_fragment_end>", ATRAVES(".8")); };
  m.customProgramCacheKey = () => "arvLonge" + n; return m;
}
// fotografa cada espécie de lado, sem luz, pra usar de longe
function fotografar(R, L, tex, N) {
  const n = L.length, rt = new THREE.WebGLRenderTarget(N * n, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }), cena = new THREE.Scene(), cam = new THREE.OrthographicCamera(-n / 2, n / 2, 1, 0, .1, 100); cam.position.z = 50;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tex } }, vertexShader: "attribute vec3 aF;varying vec2 v;varying vec3 f;void main(){v=uv;f=aF;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform sampler2D t;varying vec2 v;varying vec3 f;void main(){vec4 c=texture2D(t,v);if(f.x>.5&&c.a<.45)discard;gl_FragColor=vec4(sqrt(c.rgb*f.z),1.);}" });
  L.forEach((e, i) => { const me = new THREE.Mesh(e.g, m); me.position.x = i - n / 2 + .5; me.scale.set(.5 / e.w, 1 / e.h, .1); cena.add(me); });
  const cor = R.getClearColor(new THREE.Color()).clone(), al = R.getClearAlpha(); R.setClearColor(new THREE.Color(.09, .13, .04), 0); R.setRenderTarget(rt); R.clear(); R.render(cena, cam); R.setRenderTarget(null); R.setClearColor(cor, al); m.dispose(); return rt.texture;
}

const cor = new THREE.Color();
function tinta(esp, r) { // variação de cor por árvore
  if (esp === 2) return r < .62 ? cor.setRGB(1.25, .78, .06) : r < .9 ? cor.setRGB(1, .36, .72) : cor.setRGB(1.05, 1, .95);
  const s = (r * 7.3) % 1; return cor.setRGB(.95 + s * .5, 1.12 + s * .16, .8 + (r * 3.1 % 1) * .3);
}

export class Arvores {
  constructor(cena, R, qual, tempo) {
    const leve = qual === "leve"; this.raio = leve ? 36 : qual === "media" ? 60 : 88; const cap = leve ? 40 : 130; LOD.value = this.raio;
    const tex = atlas(leve ? 512 : 1024); this.L = especies(leve); this.foto = fotografar(R, this.L, tex, leve ? 128 : 256); this.ml = matLonge(this.foto, this.L.length); const mp = matPerto(tex, tempo);
    this.g = new THREE.Group(); cena.add(this.g); this.cap = cap; this.me = this.L.map((e) => { const m = new THREE.InstancedMesh(e.g, mp, cap); e.g.setAttribute("aCor", this.cor(cap, 3)); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = !leve; this.g.add(m); return m; });
    this.q = new THREE.PlaneGeometry(2, 1).translate(0, .5, 0); this.x = 1e12; this.z = 0;
  }
  cor(n, s) { return new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); }
  // malha das árvores distantes de uma célula do mapa
  longe(arv, l) {
    if (!l.length) return null; const g = this.q.clone(); const c = this.cor(l.length, 4); g.setAttribute("aCor", c); const m = new THREE.InstancedMesh(g, this.ml, l.length), M = new THREE.Matrix4();
    l.forEach((i, j) => { const [x, z, s, r, e] = arv.subarray(i, i + PASSO_ARV), E = this.L[e], t = tinta(e, r), y = s * (.85 + r * .4); m.setMatrixAt(j, M.makeScale(E.w * s, E.h * y, 1).setPosition(x, -.05, z)); c.setXYZW(j, t.r, t.g, t.b, e + (r * 5 % 1 > .5 ? .5 : 0)); }); m.computeBoundingSphere(); m.boundingSphere.radius += 14; return m;
  }
  // refaz a lista das árvores detalhadas quando o jogador anda alguns metros
  atualizar(P, tiles, mudou) {
    const kk = k(P.z); if (mudou || Math.hypot(P.x - this.x, P.z - this.z) * kk > 7) {
      this.x = P.x; this.z = P.z; const R = this.raio + 8, l = []; for (const t of tiles.values()) if (t.arv) { const ox = (P.x - t.X0) * t.K, oz = (P.z - t.Z0) * t.K; if (ox < -R || oz < -R || ox > t.S + R || oz > t.S + R) continue; const a = t.arv; for (let i = 0; i < a.length; i += PASSO_ARV) { const x = a[i] - ox, z = a[i + 1] - oz, d = x * x + z * z; if (d < R * R) l.push([d, x, z, a[i + 2], a[i + 3], a[i + 4]]); } }
      let D = this.raio; if (l.length > this.cap) { l.sort((a, b) => a[0] - b[0]); D = Math.max(14, Math.min(D, Math.sqrt(l[this.cap][0]) - 8)); l.length = this.cap; } LOD.value = D;
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new V3(), S = new V3(); for (const m of this.me) m.count = 0;
      for (const [, x, z, s, r, e] of l) { const m = this.me[e], i = m.count++, t = tinta(e, r); m.setMatrixAt(i, M.compose(V.set(x, -.05, z), Q.setFromAxisAngle(UP, r * 6.28), S.set(s, s * (.85 + r * .4), s))); m.geometry.attributes.aCor.setXYZ(i, t.r, t.g, t.b); }
      for (const m of this.me) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aCor.needsUpdate = true; } }
    this.g.position.set((this.x - P.x) * kk, 0, (this.z - P.z) * kk);
  }
}
