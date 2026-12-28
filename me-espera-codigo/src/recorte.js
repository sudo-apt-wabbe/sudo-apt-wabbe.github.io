// Recortes: portão, grade e alambrado são retângulos lisos, e o desenho vazado vem de uma imagem com transparência (mapa alfa). Tudo numa malha só em volta do jogador.
// A imagem tem 4 folhas de 256 x 256, feitas aqui mesmo: 0 grade com lança, 1 portão, 2 tela de alambrado, 3 chão e mata (alfa: folha caída, r: tom dela, g: sujeira, b: folhagem)
import * as THREE from "three";
import { k, hash, rng } from "./geo.js";

export const ALFA = { value: null }, PASSO_REC = 10; // x, z, cos, sen, altura do pé, altura, largura, folha, repetições, cor
const N = 256, CORES = [[.045, .047, .052], [.6, .58, .54], [.045, .13, .075], [.17, .075, .035], [.27, .28, .275], [.05, .11, .21]];

// em cima da imagem fica o pé do portão
function desenhos() {
  const r = rng(.53), folha = (f) => { const c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d", { willReadFrequently: true }); f(g); return g.getImageData(0, 0, N, N).data; };
  const barra = (g, x, y, w, h, deitada) => { const n = deitada ? h : w; for (let i = 0; i < n; i++) { const b = Math.round(255 * (.42 + .58 * Math.sin((i + .7) / (n + .4) * Math.PI) ** .8 * (i < n / 2 ? 1 : .8))); g.fillStyle = `rgb(${b},${b},${b})`; deitada ? g.fillRect(x, y + i, w, 1) : g.fillRect(x + i, y, 1, h); } };
  const ca = [
    folha((g) => { for (let i = 0; i < 16; i++) { const x = i * 16 + 6; barra(g, x, 3, 4, 228); g.fillStyle = "#d8d8d8"; g.beginPath(); g.moveTo(x - 3, 229); g.lineTo(x + 2, 252); g.lineTo(x + 7, 229); g.lineTo(x + 2, 221); g.fill(); if (i % 2) { g.strokeStyle = "#b4b4b4"; g.lineWidth = 2.6; g.beginPath(); g.arc(x + 10, 198, 5.4, 0, 7); g.stroke(); } } for (const y of [18, 186, 206]) barra(g, 0, y, N, 5, 1); }),
    folha((g) => { const im = g.createLinearGradient(0, 0, 0, 84); im.addColorStop(0, "#6a6a6a"); im.addColorStop(1, "#b0b0b0"); g.fillStyle = im; g.fillRect(4, 5, 248, 84); for (let i = 0; i < 12; i++) { g.fillStyle = "#565656"; g.fillRect(12 + i * 20.4, 12, 2, 70); g.fillStyle = "#dedede"; g.fillRect(14 + i * 20.4, 12, 2, 70); } for (let i = 0; i < 15; i++) barra(g, 14 + i * 16, 88, 5, 158); barra(g, 3, 84, 250, 9, 1); barra(g, 3, 166, 250, 6, 1); barra(g, 3, 242, 250, 10, 1); barra(g, 3, 4, 250, 8, 1); barra(g, 2, 4, 9, 248); barra(g, 245, 4, 9, 248); g.fillStyle = "#777"; g.fillRect(226, 108, 19, 26); g.fillStyle = "#eee"; g.fillRect(230, 120, 9, 3); }),
    folha((g) => { g.lineWidth = 1.7; for (let i = -16; i < 32; i++) for (const s of [-1, 1]) { g.strokeStyle = s > 0 ? "#e6e6e6" : "#a8a8a8"; g.beginPath(); g.moveTo(i * 16 + 8, 0); g.lineTo(i * 16 + 8 + s * N, N); g.stroke(); } for (const y of [1, 127, 252]) barra(g, 0, y, N, 2, 1); }),
    folha((g) => { for (let i = 0; i < 135; i++) { const x = r() * N, y = r() * N, a = r() * 6.3, l = 3.6 + r() * 3.6, w = l * (.34 + r() * .2), b = Math.round(30 + r() * 225); for (const p of [-N, 0, N]) for (const q of [-N, 0, N]) { if (x + p < -9 || y + q < -9 || x + p > N + 9 || y + q > N + 9) continue; g.save(); g.translate(x + p, y + q); g.rotate(a); g.fillStyle = `rgb(${b},${b},${b})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 2, l, 0); g.quadraticCurveTo(0, w * 2, -l, 0); g.fill(); g.fillRect(l - 1, -.6, 3, 1.2); g.restore(); } } }) ];
  // folhagem: muitas folhas, as de baixo escuras e as de cima claras. Emenda nas quatro bordas
  const mata = folha((g) => { g.fillStyle = "#101010"; g.fillRect(0, 0, N, N); const n = 1500; for (let i = 0; i < n; i++) { const t = i / n, x = r() * N, y = r() * N, a = r() * 6.3, l = 8 + r() * 9, w = l * .42, b = Math.round(255 * (.06 + t * .3 + r() * .58)); for (const p of [-N, 0, N]) for (const q of [-N, 0, N]) { if (x + p < -20 || y + q < -20 || x + p > N + 20 || y + q > N + 20) continue; g.save(); g.translate(x + p, y + q); g.rotate(a); g.fillStyle = `rgb(${b},${b},${b})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 2, l, 0); g.quadraticCurveTo(0, w * 2, -l, 0); g.fill(); g.restore(); } } });
  const vn = (x, y, m) => { const a = Math.floor(x), b = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b), h = (i, j) => hash((i % m + m) % m + m * 7, (j % m + m) % m); return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v; };
  // onde é vazio a cor vira a média do desenho: sem isso a borda sai com contorno
  const cheio = new Uint8Array(N * N * 4 * 4); ca.forEach((d, c) => { let m = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { m += d[i]; n++; } m /= n; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255, t = d[i] * a + m * (1 - a), o = c * N * N * 4 + i, p = i / 4, x = p % N, y = p / N | 0; cheio[o] = t; cheio[o + 1] = c < 3 ? t : 255 * (vn(x / 32, y / 32, 8) * .5 + vn(x / 12.8, y / 12.8, 20) * .3 + vn(x / 5.12, y / 5.12, 50) * .2); cheio[o + 2] = c < 3 ? t : mata[i]; cheio[o + 3] = d[i + 3]; } });
  return cheio;
}
// as versões menores são feitas aqui. guarda: a menor continua com a mesma área cheia da grande, senão o recorte some de longe (quem não tem borda suave precisa)
function alfa(R, guarda) {
  const ni = []; let d = desenhos(), n = N; const area = (d, o, m, e) => { let q = 0; for (let i = 0; i < m; i++) if (d[o + i * 4 + 3] * e > 127) q++; return q / m; }, cheia = [0, 1, 2, 3].map((c) => area(d, c * N * N * 4, N * N, 1));
  for (; ;) { ni.push({ data: d, width: n, height: n }); if (n === 1) break; const m = n / 2, s = new Uint8Array(m * m * 16); for (let c = 0; c < 4; c++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const o = (c * n * n + y * 2 * n + x * 2) * 4; for (let j = 0; j < 4; j++) s[(c * m * m + y * m + x) * 4 + j] = (d[o + j] + d[o + 4 + j] + d[o + n * 4 + j] + d[o + n * 4 + 4 + j]) / 4 + .5; } d = s; n = m; }
  if (guarda) for (const q of ni.slice(1)) for (let c = 0; c < 3; c++) { const m = q.width ** 2, o = c * m * 4; let a = 1, b = 8; for (let i = 0; i < 12; i++) { const e = (a + b) / 2; area(q.data, o, m, e) < cheia[c] ? a = e : b = e; } for (let i = 0; i < m; i++) q.data[o + i * 4 + 3] = Math.min(255, q.data[o + i * 4 + 3] * a); }
  const t = new THREE.CompressedArrayTexture(ni, N, N, 4, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}

const VERT = "\nattribute vec4 aR;varying vec3 vR;", UVR = "vR=vec3(uv*aR.yz,aR.x);", SORTE = "fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))";
export class Recortes {
  constructor(cena, R, qual, U) {
    const leve = qual === "leve"; ALFA.value ||= alfa(R, leve); this.R = leve ? 130 : 240; const cap = leve ? 350 : 900, raio = this.R.toFixed(1);
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, roughness: .62, alphaToCoverage: !leve });
    m.onBeforeCompile = (s) => { s.uniforms.tAlfa = ALFA; s.uniforms.uNoite = U.noite; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>" + VERT + "attribute vec3 aCor;varying vec4 vC;").replace("#include <begin_vertex>", "#include <begin_vertex>\n" + UVR + `vC=vec4(aCor,smoothstep(${raio},${raio}*.75,length((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz)));`);
      // de perto o recorte é nítido; quando a barra fica menor que o pixel vira a cobertura média, um véu que não cintila. De lado as barras se tapam e o véu fecha
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vR;varying vec4 vC;uniform sampler2DArray tAlfa;uniform float uNoite;").replace("#include <color_fragment>", `vec4 ft=texture(tAlfa,vR);float al=ft.a;` + (leve ? `if(al*vC.w<.5)discard;` : `float px=max(length(dFdx(vR.xy)),length(dFdy(vR.xy)))*${N}.,de=abs(dot(normalize(vNormal),normalize(vViewPosition)));al=mix(clamp((al-.5)/max(fwidth(al),.12)+.5,0.,1.),min(1.,al/max(de,.5)),smoothstep(.9,2.4,px))*vC.w;if(al<.06)discard;diffuseColor.a=al;`) + `diffuseColor.rgb=vC.rgb*(.35+.95*ft.r);`)
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(.05,.055,.06),vec3(.055,.075,.13),uNoite);"); }; m.customProgramCacheKey = () => "recorte";
    // a sombra também é vazada
    const so = new THREE.MeshDepthMaterial(); so.onBeforeCompile = (s) => { s.uniforms.tAlfa = ALFA; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>" + VERT).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + UVR + "if(length((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz)>110.)transformed*=0.;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vR;uniform sampler2DArray tAlfa;").replace("#include <map_fragment>", `if(texture(tAlfa,vR).a<(vR.z>1.5?.05+.9*${SORTE}:.36))discard;`); }; so.customProgramCacheKey = () => "somRecorte";
    const g = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(0, .5, 0); this.aR = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aC = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); g.setAttribute("aR", this.aR); g.setAttribute("aCor", this.aC);
    const me = this.me = new THREE.InstancedMesh(g, m, cap); me.customDepthMaterial = so; me.count = 0; me.frustumCulled = false; me.castShadow = me.receiveShadow = true; me.layers.set(1); cena.add(me); this.x = 1e12; this.z = 0;
  }
  // refaz a lista a cada 25 m andados
  atualizar(P, tiles, mudou) {
    const kk = k(P.z), me = this.me; if (mudou || Math.hypot(P.x - this.x, P.z - this.z) * kk > 25) { this.x = P.x; this.z = P.z; const R = this.R + 30, L = []; for (const t of tiles.values()) if (t.recs) { const s = kk / t.K, ox = (t.X0 - P.x) * kk, oz = (t.Z0 - P.z) * kk; if (ox > R || oz > R || ox + t.S * s < -R || oz + t.S * s < -R) continue; for (let i = 0, l = t.recs; i < l.length; i += PASSO_REC) { const x = ox + l[i] * s, z = oz + l[i + 1] * s, d = x * x + z * z; if (d < R * R) L.push([d, x, z, i, l]); } }
      const N = me.instanceMatrix.count, A = me.instanceMatrix.array; if (L.length > N) { L.sort((a, b) => a[0] - b[0]); L.length = N; }
      L.forEach(([, x, z, i, l], n) => { const c = l[i + 2], s = l[i + 3], w = l[i + 6], f = l[i + 7]; A.set([c, 0, s, 0, 0, l[i + 5], 0, 0, -s * w, 0, c * w, 0, x, l[i + 4], z, 1], n * 16); this.aR.setXYZW(n, f, l[i + 8], f === 2 ? l[i + 5] / 2 : 1, 0); this.aC.setXYZ(n, ...CORES[l[i + 9]]); });
      me.count = L.length; me.visible = L.length > 0; me.instanceMatrix.needsUpdate = this.aR.needsUpdate = this.aC.needsUpdate = true; }
    me.position.set((this.x - P.x) * kk, 0, (this.z - P.z) * kk);
  }
}
