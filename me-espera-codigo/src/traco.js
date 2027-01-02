// Traçado no chão e ajuda na curva. A linha segue a rota do GPS (ou a pista da corrida) pela mão certa, abre antes da esquina e não sobe na calçada.
// Cada ponto (um a cada 2 m) é calculado uma vez e fica parado no mundo: só as pontas e as cores mudam enquanto o carro anda.
import * as THREE from "three";
import { k } from "./geo.js";
const PASSO = 2, N = 124, LOTE = 16, BORDA = 24, FOLGA = 1.5, FREIA = 8, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), sobe = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// j: J, gps, mundo, U, ader (aceleração lateral que o pneu aguenta no asfalto) e corrida, que nasce depois
export function criarTraco(cena, j) {
  const { J, gps, mundo, U } = j, cru = new Map(), pts = new Map(), pos = new Float32Array(N * 6), dado = new Float32Array(N * 8), g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("aD", new THREE.BufferAttribute(dado, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix); // aD: lado, metros na rota, calor (0 segue, 1 freia), distância do carro
  // uma seta a cada 4 m; quando é pra frear nascem outras no meio, todas engrossam e a faixa fecha e alarga: dá pra ler sem ver a cor. De longe vira um tom só, senão cintila
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uA: { value: 0 }, uNoite: U.noite }, vertexShader: "attribute vec4 aD;varying vec4 v;void main(){v=aD;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec4 v;uniform float uA,uNoite;
float seta(float s,float e){float w=fwidth(s)+.02,f=abs(fract(s/4.)-.5)*4.;return mix(smoothstep(e+w,e-w,f),e*.85,smoothstep(.7,2.,w));}
void main(){float u=abs(v.x),h=clamp(v.z,0.,1.),s=v.y+u*.9,e=mix(.4,.58,h);float a=max(seta(s,e),seta(s+2.,e)*smoothstep(.3,.7,h));a=max(a,.5*smoothstep(.3,.8,h));a*=smoothstep(1.,1.-max(.12,fwidth(v.x)*1.5),u)*smoothstep(7.,13.,v.w)*smoothstep(240.,140.,v.w)*uA;
vec3 c=h<.5?mix(vec3(.05,.78,.56),vec3(1.,.66,.04),smoothstep(.1,.45,h)):mix(vec3(1.,.66,.04),vec3(.95,.07,.04),smoothstep(.55,.9,h));gl_FragColor=vec4(c*mix(1.,.5,uNoite),a*.8);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 6.4; m.visible = false; m.layers.set(1); cena.add(m); // pintado logo depois da rua: marca de pneu e sombra caem por cima
  let chave = null, naCorrida = false, s0 = 0, total = 0, liga = 0, erro = 0;
  const meio = (s) => { if (naCorrida) return j.corrida.em(s); const p = gps.em(s); return { x: p.x, z: p.z, h: Math.atan2(p.dx, -p.dz) }; };

  // ---------- pontos ----------
  // meio da rota no ponto i e onde fica a mão certa, em metros à direita dele. Em cruzamento o é null; so diz de que rua veio
  function ponto(i) { let p = cru.get(i); if (p) return p; const q = meio(clamp(i * PASSO, 0, total)), kk = k(q.z), cs = Math.cos(q.h), sn = Math.sin(q.h); p = { x: q.x, z: q.z, h: q.h, o: null, e: null }; let d = 12;
    for (const e of mundo.perto(q.x, q.z, 1)) { if (e.pri < 2) continue; for (let a = 1; a < e.pts.length; a++) { const A = e.pts[a - 1], B = e.pts[a], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz) || 1; if (Math.abs(dx * sn - dz * cs) < .85 * l) continue; const t = clamp(((q.x - A[0]) * dx + (q.z - A[1]) * dz) / (l * l), 0, 1), ex = (A[0] + dx * t - q.x) * kk, ez = (A[1] + dz * t - q.z) * kk, r = Math.hypot(ex, ez); if (r < d) { d = r; p.e = e; p.o = ex * cs + ez * sn + (e.one ? 0 : e.w * (e.faixas >= 4 ? .37 : .25)); p.a = p.o - (e.one ? 0 : e.w * (e.faixas >= 4 ? .37 : .25)) + e.w / 2 - 3.6; } } }
    cru.set(i, p); return p; }
  // calcula um lote: mão certa, abre pro meio antes de virar à direita, alisa e devolve pro asfalto o que saiu dele
  function lote(n) { const a = n * LOTE - BORDA, T = LOTE + BORDA * 2, P = [], ruas = new Set(); for (let i = 0; i < T; i++) { const p = ponto(a + i); if (p.e) ruas.add(p.e); else if (!mundo.pronto(p)) return false; P.push(p); } if (!ruas.size) return false; // mapa ainda chegando: espera, senão a linha ficaria torta pra sempre
    const vira = P.map((_, i) => dAng(P[Math.min(T - 1, i + 5)].h, P[Math.max(0, i - 5)].h)), o = P.map((p) => p.o); for (let i = 0; i < T; i++) if (o[i] == null) { let e = i - 1, d = i + 1; while (d < T && P[d].o == null) d++; const A = e >= 0 ? o[e] : null, B = d < T ? P[d].o : null; o[i] = A == null ? B ?? 1.7 : B == null ? A : A + (B - A) / (d - e); }
    const X = new Float64Array(T), Z = new Float64Array(T), k0 = k(P[BORDA].z), x0 = P[BORDA].x, z0 = P[BORDA].z; for (let i = 0; i < T; i++) { let t = 0; for (let q = -10; q <= 10; q++) { const v = vira[clamp(i + q, 0, T - 1)]; t = Math.max(t, sobe(.35, 1.1, v) * (1 - Math.abs(q) / 13)); } const p = P[i], l = p.a != null && p.a < o[i] ? o[i] + (p.a - o[i]) * Math.min(1, t * 1.4) : o[i]; X[i] = (p.x - x0) * k0 + Math.cos(p.h) * l; Z[i] = (p.z - z0) * k0 + Math.sin(p.h) * l; }
    const S = []; for (const e of ruas) for (let q = 1; q < e.pts.length; q++) { const A = e.pts[q - 1], B = e.pts[q], ax = (A[0] - x0) * k0, az = (A[1] - z0) * k0, dx = (B[0] - A[0]) * k0, dz = (B[1] - A[1]) * k0; if (Math.min(Math.abs(ax), Math.abs(ax + dx)) < 200 && Math.min(Math.abs(az), Math.abs(az + dz)) < 200) S.push([ax, az, dx, dz, dx * dx + dz * dz || 1, Math.max(.5, e.w / 2 - FOLGA)]); }
    const X1 = X.slice(), Z1 = Z.slice(), Xa = new Float64Array(T), Za = new Float64Array(T);
    for (let v = 0; v < 20; v++) { Xa.set(X); Za.set(Z); for (let i = 1; i < T - 1; i++) { X[i] += ((Xa[i - 1] + Xa[i + 1]) / 2 - Xa[i]) * .6 + (X1[i] - Xa[i]) * .03; Z[i] += ((Za[i - 1] + Za[i + 1]) / 2 - Za[i]) * .6 + (Z1[i] - Za[i]) * .03; if (v < 17) { let f = 1e9, px = 0, pz = 0; for (const s of S) { const t = clamp(((X[i] - s[0]) * s[2] + (Z[i] - s[1]) * s[3]) / s[4], 0, 1), ex = s[0] + s[2] * t - X[i], ez = s[1] + s[3] * t - Z[i], r = Math.hypot(ex, ez), q = r - s[5]; if (q < f) { f = q; px = ex / (r || 1); pz = ez / (r || 1); } } if (f > 0 && f < 6) { X[i] += px * f; Z[i] += pz * f; } } } }
    for (let i = BORDA; i < BORDA + LOTE; i++) { const ux = X[i + 2] - X[i - 2], uz = Z[i + 2] - Z[i - 2], h = Math.atan2(ux, -uz), c = dAng(Math.atan2(X[i + 3] - X[i], -(Z[i + 3] - Z[i])), Math.atan2(X[i] - X[i - 3], -(Z[i] - Z[i - 3]))) / Math.max(1, Math.hypot(X[i + 3] - X[i - 3], Z[i + 3] - Z[i - 3]) / 2); pts.set(a + i, { x: x0 + X[i] / k0, z: z0 + Z[i] / k0, h, c, q: null }); } return true; }

  // ---------- a cada quadro ----------
  function atualizar(dt, ver) { const c = j.corrida, ch = c.on ? c.pista : gps.p && gps.ver; naCorrida = c.on; if (!ch) { m.visible = false; liga = 0; chave = null; return; } if (ch !== chave) { chave = ch; cru.clear(); pts.clear(); liga = 0; }
    s0 = c.on ? c.sJ : gps.along; total = c.on ? c.pista.total : gps.total; const i0 = Math.floor(s0 / PASSO) - 2, fim = Math.min(i0 + N, Math.floor(total / PASSO)), kk = k(J.z);
    // no máximo um lote por quadro; sem rua carregada ali, tenta de novo daqui a pouco
    if ((erro -= dt) <= 0) for (let n = Math.floor(i0 / LOTE); n * LOTE < fim; n++) if (!pts.has(n * LOTE)) { if (!lote(n)) { erro = .5; for (let i = n * LOTE - BORDA; i < (n + 1) * LOTE + BORDA; i++) { const p = cru.get(i); if (p && !p.e) cru.delete(i); } } break; }
    // esquece o que ficou longe, sempre lote inteiro
    { const n = Math.floor(i0 / LOTE); for (const i of pts.keys()) if (i < (n - 1) * LOTE || i >= (n + 8) * LOTE) pts.delete(i); for (const i of cru.keys()) if (i < (n - 3) * LOTE || i >= (n + 10) * LOTE) cru.delete(i); }
    const longe = c.on ? c.falta > 0 && Math.abs(c.lJ) > 25 : gps.desvio > 40; liga = clamp(liga + (ver && !longe ? dt : -dt) * 2.5, 0, 1); if (!(m.visible = liga > 0)) return;
    // de trás pra frente: velocidade que ainda dá pra frear até a curva seguinte
    let vm = 99, n = 0; const v = Math.max(0, J.v), ad = j.ader() * .9; for (let i = fim; i >= i0; i--) { const p = pts.get(i); if (p) { vm = Math.min(Math.sqrt(vm * vm + 2 * FREIA * PASSO), Math.sqrt(ad / Math.max(Math.abs(p.c), 1e-3))); const q = sobe(-2, 5, v - vm); p.q = p.q == null ? q : p.q + (q - p.q) * (1 - Math.exp(-dt * 6)); } }
    // ponto que ainda não existe repete o vizinho, apagado, pra fita não esticar até ele
    let u = null; for (let i = i0; !u && i < fim; i++) u = pts.get(i); if (!(m.visible = !!u)) return;
    for (let i = i0; i < i0 + N; i++, n++) { const e = pts.get(i), p = u = e || u, a = n * 6, b = n * 8, x = (p.x - J.x) * kk, z = (p.z - J.z) * kk, w = .62 + .25 * (p.q || 0), cs = Math.cos(p.h) * w, sn = Math.sin(p.h) * w; pos[a] = x - cs; pos[a + 2] = z - sn; pos[a + 3] = x + cs; pos[a + 5] = z + sn; pos[a + 1] = pos[a + 4] = .01;
      dado[b] = -1; dado[b + 4] = 1; dado[b + 1] = dado[b + 5] = (i - i0 + (i0 & 1)) * PASSO; dado[b + 2] = dado[b + 6] = p.q || 0; dado[b + 3] = dado[b + 7] = e && i * PASSO > s0 ? Math.hypot(x, z) : 0; }
    g.attributes.position.needsUpdate = g.attributes.aD.needsUpdate = true; m.material.uniforms.uA.value = liga; }

  // ---------- ajuda ----------
  // quanto somar ao volante (-.25 a .25). s: o que o jogador pede; so ajuda quem já está virando pra curva, ou quem escorrega devagar pra fora da mão numa reta
  let desde = 9, calma = 0; function ajuda(s, dt) { desde += dt; calma -= dt; const v = J.v; if (v < 5 || J.mao || J.dr || J.fo > .1 || !pts.size) return 0;
    const i = Math.floor(s0 / PASSO), p = pts.get(i), Ld = 5 + v * .45, q = pts.get(i + Math.round(Ld / PASSO)), r = pts.get(i + Math.round(Ld * .5 / PASSO)); if (!p || !q || !r) return 0; const kk = k(J.z), l = ((J.x - p.x) * Math.cos(p.h) + (J.z - p.z) * Math.sin(p.h)) * kk, cur = Math.abs(r.c) > Math.abs(q.c) ? r.c : q.c, lado = Math.abs(cur) > .012 ? Math.sign(cur) : 0;
    if (s && Math.sign(s) !== lado) { calma = 1.5; return 0; } if (s) desde = 0; if (calma > 0 || Math.abs(l) > 3) return 0;
    const x = (q.x - J.x) * kk, z = (q.z - J.z) * kk, da = dAng(Math.atan2(x, -z), J.ang), pede = Math.atan(2 * Math.sin(da) / Math.max(4, Math.hypot(x, z)) * j.VEI[J.vei].L) / (J.mx || 1);
    if (lado) return desde < .7 && pede * lado > 0 ? lado * clamp(pede * lado - Math.abs(s), 0, .25) : 0;
    return Math.abs(l) > .5 && Math.abs(da) < .2 && Math.sin(dAng(J.ang, p.h)) * l > 0 ? clamp(pede, -.03, .03) : 0; }
  return { atualizar, ajuda, m, pts };
}
