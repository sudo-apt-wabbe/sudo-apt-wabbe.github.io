// Idade do asfalto (aE.z, feita no worker): -1 novo, 0 como sempre foi, 1 velho. As trincas saem de duas texturas que se repetem, com mip: de longe viram um tom só, sem cintilar.
// O lugar vem do mapa (Mercator), igual pros dois jogadores e contínuo na emenda dos pedaços. Todo passo de repetição divide VOLTA
import * as THREE from "three";
import { rng } from "./geo.js";
const VOLTA = 240;
export const ASF = { tJa: { value: null }, tTr: { value: null }, uMer: { value: new THREE.Vector3() } };
export const lugarAsf = (P, kk) => ASF.uMer.value.set((P.x % VOLTA + VOLTA) % VOLTA, (P.z % VOLTA + VOLTA) % VOLTA, 1 / kk);

// n x n que se repete. tJa (4 m): placas de couro de jacaré; tTr (10 m): trincas compridas. RGBA: trinca, inclinação x e z, tom da placa (tJa) ou mancha (tTr)
export function texAsfalto(leve) {
  const n = leve ? 256 : 512, r = rng(.37), sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  const ruido = (c, o) => { const s = new Float32Array(n * n); let am = 1, t = 0; for (; o--; c *= 2, am *= .55) { const g = Float32Array.from({ length: c * c }, r); t += am; for (let y = 0; y < n; y++) { const v = y * c / n, j = v | 0, b = sm(0, 1, v - j), l0 = j * c, l1 = (j + 1) % c * c; for (let x = 0; x < n; x++) { const u = x * c / n, i = u | 0, a = sm(0, 1, u - i), k = (i + 1) % c; s[y * n + x] += am * ((g[l0 + i] * (1 - a) + g[l0 + k] * a) * (1 - b) + (g[l1 + i] * (1 - a) + g[l1 + k] * a) * b); } } } for (let i = 0; i < s.length; i++) s[i] /= t; return s; };
  const pronta = (tr, tom) => { const d = new Uint8Array(n * n * 4), e = n - 1, at = (x, y) => tr[(y & e) * n + (x & e)]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4] = tr[i] * 255; d[i * 4 + 1] = 127.5 + 63 * (at(x + 1, y) * 2 + at(x + 1, y + 1) + at(x + 1, y - 1) - at(x - 1, y) * 2 - at(x - 1, y + 1) - at(x - 1, y - 1)) / 2; d[i * 4 + 2] = 127.5 + 63 * (at(x, y + 1) * 2 + at(x + 1, y + 1) + at(x - 1, y + 1) - at(x, y - 1) * 2 - at(x + 1, y - 1) - at(x - 1, y - 1)) / 2; d[i * 4 + 3] = tom[i] * 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = leve ? 2 : 8; t.needsUpdate = true; return t; };
  const px = n / 512, tr = new Float32Array(n * n), tom = new Float32Array(n * n);
  { const C = 26, w = n / C, sx = [], sy = [], st = []; for (let i = 0; i < C * C; i++) { sx.push((i % C + .1 + r() * .8) * w); sy.push(((i / C | 0) + .1 + r() * .8) * w); st.push(r()); }
    const wx = ruido(10, 3), wy = ruido(10, 3), lg = ruido(9, 2), V = new Float64Array(27); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, X = x + (wx[i] - .5) * w * 1.1, Y = y + (wy[i] - .5) * w * 1.1, a = Math.floor(X / w), b = Math.floor(Y / w); let d1 = 1e9, m = 0; for (let q = 0; q < 9; q++) { const ia = a + q % 3 - 1, ib = b + (q / 3 | 0) - 1, c = (ib % C + C) % C * C + (ia % C + C) % C, dx = sx[c] + Math.floor(ia / C) * n - X, dy = sy[c] + Math.floor(ib / C) * n - Y, d = dx * dx + dy * dy; V[q * 3] = dx; V[q * 3 + 1] = dy; V[q * 3 + 2] = c; if (d < d1) { d1 = d; m = q; } }
      let e = 1e9; const ax = V[m * 3], ay = V[m * 3 + 1]; for (let q = 0; q < 9; q++) if (q !== m) { const bx = V[q * 3] - ax, by = V[q * 3 + 1] - ay; e = Math.min(e, ((ax + V[q * 3]) * bx + (ay + V[q * 3 + 1]) * by) / 2 / Math.hypot(bx, by)); } const g = (.05 + 1.5 * Math.max(0, lg[i] - .4)) * px; tr[i] = (1 - sm(g, g + 1.35 * Math.max(px, .7), e)) * (.45 + .55 * sm(.3, .55, lg[i])); tom[i] = st[V[m * 3 + 2]]; } }
  const tJa = pronta(tr, tom), a = ruido(3, 5), b = ruido(3, 5), falha = ruido(5, 2), mancha = ruido(6, 6), e = n - 1;
  const linha = (f, i, x, y, c) => { const p = c / n, v = (X, Y) => f[(Y & e) * n + (X & e)] * .9, dx = v(x + 1, y) - v(x - 1, y) + 2 * p * (f === a ? 0 : 1), dy = v(x, y + 1) - v(x, y - 1) + 2 * p * (f === a ? 1 : 0), u = v(x, y) + (f === a ? y : x) * p + .5; return Math.abs(u - Math.floor(u) - .5) / (Math.hypot(dx, dy) / 2 + p * .5); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, f = falha[i], g = (.05 + .8 * mancha[i]) * px, s = 1.2 * Math.max(px, .7); tr[i] = Math.max((1 - sm(g, g + s, linha(a, i, x, y, 2))) * sm(.36, .5, f), (1 - sm(g, g + s, linha(b, i, x, y, 3))) * sm(.58, .47, f)); tom[i] = Math.min(1, Math.max(0, (mancha[i] - .5) * 2 + .5)); }
  ASF.tJa.value = tJa; ASF.tTr.value = pronta(tr, tom);
}

// pedaços do desenho de MAT.rua (mundo.js). nv, ve: quanto é novo e quanto é velho; cr: trinca; bu: buraco; mz, ml: mancha de uns 10 m e de uns 40 cm
export const VELHO = {
  topo: "varying vec2 vM;uniform sampler2D tJa,tTr;\n",
  vert: (s) => s.replace("#include <common>", "#include <common>\nvarying vec2 vM;uniform vec3 uMer;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvM=(modelMatrix*vec4(position,1.)).xz*uMer.z+uMer.xy;"),
  // vale pra rua e pro miolo dos cruzamentos
  base: `float nv=clamp(-vaE.z,0.,1.),ve=clamp(vaE.z,0.,1.),asfal=step(tp,4.5),cr,bu=0.;vec4 tj=texture2D(tJa,vM*.25),tt=texture2D(tTr,vM*.1);float mz=texture2D(tTr,vM/60.).a,ml=texture2D(tTr,vM*.4).a;
    as=mix(as,vec3(dot(as,vec3(.333))*.35+.036),nv*.75);as=mix(as,vec3(.128,.124,.116)*(.55+.55*man+.35*mz),ve*.6);
    {float ja=smoothstep(.0,.13,mz*.6+tt.a*.4-mix(mix(.68,1.1,nv),.425,pow(ve,.75)))*asfal,tl=smoothstep(.0,.18,mz-mix(mix(.6,1.1,nv),.05,pow(ve,.75)))*mix(.6,1.,ve)*asfal;cr=max(tj.r*ja,tt.r*tl);as*=1.+(tj.a-.5)*.42*ja*ve;as*=1.-.16*ja*ve;
    #ifndef LEVE
    relevo+=((tj.gb-.5)*ja+(tt.gb-.5)*tl)*1.5;
    #endif
    float bz=smoothstep(.45,.95,ve);if(bz>.0){vec2 c=mod(floor(vM/8.),30.)+.5;float h=h21(c),h2=h21(c+17.3);vec2 d=(fract(vM/8.)-.5)*8.-(vec2(h2,h21(c+41.7))-.5)*5.6;float l=length(d*vec2(1.,.8+.5*h)),R=(.24+.42*h2)*(.3+1.4*mix(ml,tj.a,.18))*bz,w=.05+fw;bu=smoothstep(R+w*.4,R-w*.6,l)*step(h,.42)*asfal*smoothstep(.45,.15,fw);
      float bo=smoothstep(R+.28,R,l)*step(h,.42)*asfal*bz;as*=1.-.3*bo;as=mix(as,mix(vec3(.022,.02,.018),vec3(.062,.052,.042)*(.45+1.1*vn(q*21.)),smoothstep(R*.98,R*.55,l)),bu);cr*=1.-bu;
      #ifndef LEVE
      relevo-=d/max(l,.05)*smoothstep(.13,.0,abs(l-R))*step(h,.42)*asfal*bz*.75*smoothstep(.1,.02,fw);
      #endif
    }}`,
  // asfalto comido na beira, com a terra aparecendo
  beira: `{float eb=smoothstep(.02+fw,-.02-fw,bd2-.36*urb-(ml*.5+tt.a*.4+mz*.4-.62)*1.3)*ve*asfal;as=mix(as,vec3(.15,.122,.09)*(.5+.9*gn(q,13.,fw)),eb*.8);ds*=1.-eb;cr*=1.-eb;}`,
  // tinta: descasca em pontos e some em trechos
  tinta: `ds*=mix(mix(.55+.45*smoothstep(.25,.6,vn(q*3.)+.25),1.,nv),smoothstep(-.05,.4,texture2D(tTr,vM*1.2).a*.55+ml*.35+mz*.7-.72)*.6+.06,min(1.,ve*1.7))*(1.-.85*cr)*(1.-bu);cor=mix(cor*(1.+.05*nv),vec3(.5,.47,.4),.35*ve);`,
  // no fim de tudo: a trinca escurece até a tinta, e no molhado a água fica nela e no buraco
  fim: `as*=1.-.8*cr;brilho*=1.-.8*cr;{float ag=max(bu,cr*.3)*smoothstep(.05,.4,uMolhado);relevo*=1.-ag;asp=mix(asp,.1,ag);as=mix(as,as*.6,ag);
    #ifndef LEVE
    if(uEsp.x>.5&&tp<4.5){filme*=1.-.65*cr*(1.-poca);poca=max(poca,ag);}
    #endif
    }`,
};
