// Luz que vem do lugar: a sonda junta o céu daquela hora com o que está em volta do carro (casas, mata, chão, postes) e vira luz difusa e reflexo.
// Tudo num shader só, sem desenhar a cena de novo; o contorno em volta sai do mapa. A imagem é refeita em pedaços, um por quadro, e só troca quando fica pronta: nada trava.
import * as THREE from "three";
import { k } from "./geo.js";
import { casasPerto } from "./mundo.js";

const N = 32, lim = (v, a, b) => Math.min(b, Math.max(a, v));
// casas acesas ao longo da noite: [hora, fração]
const ACESAS = [[0, .22], [1.5, .1], [4, .05], [5.5, .2], [6.5, .3], [17.5, .3], [19, .6], [21, .6], [22.5, .42], [24, .22]];
export const acesas = (h) => { let i = 1; while (i < ACESAS.length - 1 && h > ACESAS[i][0]) i++; const [a, b] = ACESAS[i - 1], [c, d] = ACESAS[i]; return b + (d - b) * lim((h - a) / (c - a), 0, 1); };

// v: rumo; ceu: a cor do céu ali. tV: tangente da altura das casas (r) e da mata (g) em cada rumo
const VOLTA = `uniform sampler2D tV;uniform vec3 uSolV,uChaoV;uniform float uLamp,uAcesas;
vec3 volta(vec3 v,vec3 ceu){float a=atan(v.x,-v.z)/6.283185,q=length(v.xz),tg=v.y/max(q,1e-3);vec3 fr=vec3(v.x,0.,v.z)/max(q,1e-3),am=mix(hor,zen,.45)*.62,c=mix(ceu,dot(ceu,vec3(.3,.5,.2))*vec3(1.12,1.,.98),noite*.75);vec4 s=texture2D(tV,vec2(a,.5))*2.55;
 float lz=max(dot(-fr,sol),0.),cf=a*46.,ce=floor(cf),r=h(vec2(ce,3.7)),f=fract(cf),mt=s.g*(.72+.5*n(vec2(a*70.,2.))),ch=s.r*(.72+.5*r),e=.02+.02*abs(tg);
 vec3 mata=vec3(.045,.075,.022)*(am*1.1+uSolV*(lz*.7+.12))*(.7+.6*n(vec2(a*160.,tg*22.)));c=mix(c,mata,smoothstep(mt+e,mt-e,tg)*step(.03,mt));
 vec3 pa=mix(vec3(.52,.44,.33),vec3(.5,.5,.48),step(.45,r));pa=mix(pa,vec3(.42,.2,.12),step(.78,r));vec3 casa=pa*(am*.9+uSolV*lz);float ja=step(.3,f)*step(f,.7)*step(.35,fract(tg/max(ch,.05)*2.))*step(fract(tg/max(ch,.05)*2.),.8);casa*=1.-.6*ja;casa+=noite*(pa*vec3(1.,.6,.28)*.05*uLamp+ja*step(fract(r*17.),uAcesas)*vec3(1.,.72,.4)*.5);c=mix(c,casa,smoothstep(ch+e,ch-e,tg)*step(.03,ch));
 if(v.y<0.){float d=q/-v.y;vec3 g=mix(vec3(.11,.11,.112),uChaoV,smoothstep(4.,9.,d));g*=(am+uSolV*max(sol.y,0.))*mix(.45,1.,smoothstep(.6,2.2,d));g+=noite*vec3(.05,.033,.017)*uLamp;c=mix(c,g,smoothstep(0.,.03,-v.y));}
 // lâmpadas de poste: oito pontos quentes no alto
 if(uLamp>.01&&noite>.05){float u=(a+.04)*8.,i=floor(u);vec2 o=vec2((fract(u)-.5)*.785,atan(tg)-.42-.16*mod(i,2.));c+=vec3(1.,.62,.3)*24.*noite*uLamp*exp(-dot(o,o)*900.);}
 return c;}`;

export class Sonda {
  // ceu: a malha do céu (o shader dela é reaproveitado, sem o disco do sol: a luz direta já conta ele)
  constructor(R, cena, ceu, sol, U, leve, alta) {
    this.R = R; this.cena = cena; this.sol = sol; this.U = U; this.min = alta ? 350 : leve ? 1500 : 700; const p = this.p = new THREE.PMREMGenerator(R); p._setSize(256); this.alvos = [p._allocateTarget(), p._allocateTarget()]; this.i = 0; this.et = -1; this.suja = false; this.ult = -1e9; this.t = 0;
    this.d = new Uint8Array(N * 4); this.cur = new Float32Array(N * 2); this.alvo = new Float32Array(N * 2); this.tV = new THREE.DataTexture(this.d, N, 1); this.tV.wrapS = THREE.RepeatWrapping; this.tV.magFilter = this.tV.minFilter = THREE.LinearFilter; this.tV.needsUpdate = true; this.lamp = 1; this.chao = new THREE.Color(.2, .19, .15);
    const troca = (s, a, b) => { if (!s.includes(a)) throw new Error("céu mudou: " + a.slice(0, 40)); return s.replace(a, b); }; let f = ceu.material.fragmentShader;
    f = troca(f, "di*9.+", ""); f = troca(f, "if(v.y<=0.)c=mix(hor*vec3(.6),vec3(.13,.14,.09)*(1.-noite*.92),smoothstep(0.,-.12,v.y));gl_FragColor=vec4(c,-di*(1.-nub));", "gl_FragColor=vec4(min(volta(v,c),vec3(24.)),1.);"); f = troca(f, "void main(){", VOLTA + "\nvoid main(){");
    this.u = { ...ceu.material.uniforms, tV: { value: this.tV }, uSolV: { value: new THREE.Color() }, uChaoV: { value: new THREE.Color(.2, .19, .15) }, uLamp: { value: 1 }, uAcesas: U.acesas };
    this.m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, uniforms: this.u, vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: f });
    R.domElement.addEventListener("webglcontextrestored", () => { this.et = -1; this.suja = true; });
  }
  pede() { this.suja = true; }
  luz() { this.u.uSolV.value.copy(this.sol.color).multiplyScalar(this.sol.intensity / Math.PI); }
  // de uma vez só: na carga
  tudo() { const { R, p } = this, g = p._cubeMapGenerator, f = p._getSourceTarget(false), tm = R.toneMapping; this.luz(); this.suja = false; this.et = -1; R.toneMapping = 0; g.render(f, 0, this.m); p._applyPMREM(this.alvos[this.i]); R.toneMapping = tm; this.cena.environment = this.alvos[this.i].texture; this.ult = performance.now(); }
  faces(alvo, lod, m, a, b) { const { R } = this, g = this.p._cubeMapGenerator, q = alvo.width >> lod, rt = R.getRenderTarget(), mip = alvo.texture.generateMipmaps; g._boxMesh.material = m; alvo.viewport.set(0, 0, q, q); for (let i = a; i < b; i++) { alvo.texture.generateMipmaps = mip && i === 5; R.setRenderTarget(alvo, i, lod); R.render(g._boxMesh, g._cubeCamera.children[i]); } alvo.texture.generateMipmaps = mip; alvo.viewport.set(0, 0, alvo.width, alvo.height); R.setRenderTarget(rt); }
  // um pedaço por quadro: céu e entorno, depois cada grau de aspereza; no fim troca a imagem inteira
  passo() {
    if (this.et < 0) { if (!this.suja || performance.now() - this.ult < this.min) return; this.suja = false; this.et = 0; this.ult = performance.now(); }
    const { R, p } = this, a = this.alvos[1 - this.i], f = p._sourceTarget, tm = R.toneMapping, mx = a.texture.mipmaps.length - 1, e = this.et++; R.toneMapping = 0;
    if (!e) { this.luz(); this.faces(f, 0, this.m, 0, 6); } else { const [lod, i, j] = [[0, 0, 3], [0, 3, 6], [1, 0, 2], [1, 2, 4], [1, 4, 6]][e - 1] || [e - 4, 0, 6], ro = THREE.PMREMGenerator.lodToRoughness(lod, mx), q = lod > mx - 3 ? p._integrationMaterial : p._ggxMaterial, u = q.uniforms;
      u.envMap.value = f.texture; u.roughness.value = ro; if (u.lodBias) u.lodBias.value = ro > 0 ? Math.log2(256) + .5 * Math.log2(6 / (256 * ro ** 4)) + .5 : 0; this.faces(a, lod, q, i, j);
      if (lod === mx) { this.i = 1 - this.i; this.cena.environment = a.texture; this.et = -1; } }
    R.toneMapping = tm;
  }
  // o que há em volta, tirado do mapa. urb: rua de bairro; reg: [seca, terra vermelha]
  olha(dt, J, mundo, reg) {
    if ((this.t -= dt) <= 0) { this.t = .35; const kk = k(J.z), A = this.alvo.fill(0), poe = (x, z, h, o, abre = 0) => { const d = Math.max(3, Math.hypot(x, z)); if (d > 90) return; const a = Math.atan2(x, -z) / 6.283185 * N, w = Math.max(.5, abre / d / 6.283185 * N), t = Math.min(2.4, h / d); for (let i = Math.ceil(a - w - .5); i <= a + w - .5; i++) { const j = ((i % N) + N) % N * 2 + o; A[j] = Math.max(A[j], t); } };
      for (const { h, p } of casasPerto(mundo.tiles, J.x, J.z, 1)) for (let i = 0, n = p.length; i < n; i += 2) { const ax = (p[i] - J.x) * kk, az = (p[i + 1] - J.z) * kk, bx = (p[(i + 2) % n] - J.x) * kk, bz = (p[(i + 3) % n] - J.z) * kk, m = Math.min(12, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let j = 0; j < m; j++) poe(ax + (bx - ax) * j / m, az + (bz - az) * j / m, h - .8, 0); }
      for (const t of mundo.tiles.values()) if (t.arv) { const ox = (J.x - t.X0) * t.K, oz = (J.z - t.Z0) * t.K; if (ox < -60 || oz < -60 || ox > t.S + 60 || oz > t.S + 60) continue; for (let i = 0, a = t.arv; i < a.length; i += 5) { const x = a[i] - ox, z = a[i + 1] - oz; if (x * x + z * z < 3600) poe(x, z, a[i + 2] * 6.5 - .8, 1, a[i + 2] * 2.6); } }
      const g = mundo.cenario.g.position, q = mundo.cenario.postes[0], d = q ? Math.hypot(q[1] + g.x, q[2] + g.z) : 1e3, u = J.via && J.via.e.urb; this.lampA = lim(1.25 - d / 60, .2, 1); this.chaoA = u ? [.3, .27, .22] : [.13 + .14 * reg.x + .1 * reg.y, .155 + .03 * reg.x - .04 * reg.y, .055 + .05 * reg.x]; }
    const f = 1 - Math.exp(-dt * 2.2); let muda = 0; for (let i = 0; i < N * 2; i++) { const v = this.cur[i] += (this.alvo[i] - this.cur[i]) * f, b = Math.round(v * 100), j = (i >> 1) * 4 + (i & 1); muda = Math.max(muda, Math.abs(b - this.d[j]) / (12 + this.d[j])); if (b !== this.d[j]) this.novo = true; this.nv ??= new Uint8Array(N * 4); this.nv[j] = b; }
    const c = this.u.uChaoV.value, l = this.u.uLamp; c.r += (this.chaoA[0] - c.r) * f; c.g += (this.chaoA[1] - c.g) * f; c.b += (this.chaoA[2] - c.b) * f; l.value += (this.lampA - l.value) * f; muda = Math.max(muda, Math.abs(l.value - (this.lv ?? 9)) * this.U.noite.value * 2, Math.abs(c.r - (this.cv ?? 9)) * 4);
    if (muda > .12) { this.d.set(this.nv); this.lv = l.value; this.cv = c.r; this.tV.needsUpdate = true; this.pede(); }
  }
}

// ---------- contra o sol ----------
// olhando contra a luz, o reflexo direto cede aos poucos em vez de virar uma chapa branca; de lado e de costas nada muda. O teto acompanha a força da luz: com o céu fechado quase não há reflexo
export function contraLuz() { const K = THREE.ShaderChunk, n = "lights_physical_pars_fragment", troca = (a, b) => { if (!K[n].includes(a)) throw new Error("three mudou: " + a); K[n] = K[n].replace(a, b); };
  troca("void RE_Direct_Physical(", "vec3 cede( vec3 s, vec3 V, IncidentLight l, float r ) { float w = smoothstep( .15, .7, - dot( V, l.direction ) ), t = mix( 3., mix( .5, .17, smoothstep( 0., .3, r ) ), w ) * min( 1., max3( l.color ) / 6. ) + .02; return s / ( 1. + max3( s ) * w / t ); }\nvoid RE_Direct_Physical(");
  troca("clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );", "clearcoatSpecularDirect += cede( ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material ), geometryViewDir, directLight, material.clearcoatRoughness );");
  troca("reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;", "reflectedLight.directSpecular += cede( irradiance * specularBRDF * material.multiScatteringCompensation, geometryViewDir, directLight, material.roughness );"); }

// ---------- o que acende ----------
// luz de ré: lâmpada forte no meio, lente frisada e borda mais escura, em vez de um branco chapado. Centro e meio tamanho de um lado; o outro é espelho
export function lenteRe(x, y, mx, my) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .97, .9), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }), caixa = { value: new THREE.Vector4(x, y, mx, my) };
  m.onBeforeCompile = (s) => { s.uniforms.uCx = caixa; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vLe;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLe=vec2(abs(position.x),position.y);"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vLe;uniform vec4 uCx;").replace("#include <color_fragment>", "#include <color_fragment>\nvec2 q=(vLe-uCx.xy)/max(uCx.zw,vec2(.001));float fr=vLe.x*420.,nit=clamp(1.-fwidth(fr)*.4,0.,1.);diffuseColor.rgb*=(.34+1.5*exp(-3.2*q.x*q.x-1.1*q.y*q.y))*(1.-.3*nit*(.5+.5*cos(fr)));"); }; m.customProgramCacheKey = () => "lenteRe"; return m; }
// liga as luzes de um modelo pelo nome do material. e: { noite, ligado, freando, re, seta: -1|0|1 }. Guarda a lista no próprio modelo; chame a cada quadro
const NOMES = [[/Headlight/i, "farol"], [/Brakelight|Taillight/i, "freio"], [/Signallight/i, "seta"], [/Reverselight/i, "re"], [/Dashboard/i, "painel"]];
export function acender(raiz, e) {
  let l = raiz.userData.luzes; if (!l || l.n !== raiz.children.length || l.a !== raiz.children[0]) { l = []; l.n = raiz.children.length; l.a = raiz.children[0]; raiz.traverse((o) => { const m = o.isMesh && o.material, t = m && m.emissive && NOMES.find(([r]) => r.test(m.name)); if (t && !l.some((q) => q.m === m)) l.push({ m, t: t[1] }); }); raiz.userData.luzes = l; }
  const on = e.ligado || e.noite > .3; for (const { m, t } of l) { if (t === "farol") m.emissiveIntensity = on ? 2.6 : .9; else if (t === "freio") m.emissiveIntensity = e.freando ? 2.4 : on ? .6 : .1; else if (t === "re") m.emissiveIntensity = e.re ? 1.6 : 0; else if (t === "painel") m.emissiveIntensity = on ? .5 : .15; }
}
// brilho em volta dos semáforos acesos; o de efeitos.js já sabe crescer na neblina
const CORES = [null, new THREE.Color(.1, 1, .45), new THREE.Color(1, .62, .06), new THREE.Color(1, .1, .05)];
export function haloSinais(ef, sem, J, cor) { const { x, z } = sem.g.position, kk = k(J.z); let n = 0; for (const s of sem.l) { if (n > 15) return; const o = s.e.w / 2 + .75, X = (s.x - sem.ax) * kk - s.dz * o + x, Z = (s.z - sem.az) * kk + s.dx * o + z; if (X * X + Z * Z > 14400) continue; const c = cor(s.n, s.e); if (!c) continue; n++; const l = .1 - (s.e.one ? s.e.w * .55 : s.e.w * .3 + .6), y = (c - 3) * .35; ef.luz(X - s.dx * .2, 3.45 + y, Z - s.dz * .2, CORES[c], .32, .5, -s.dx, -s.dz, false); ef.luz(X - s.dx * .2 - s.dz * l, 5.7 + y, Z - s.dz * .2 + s.dx * l, CORES[c], .4, .55, -s.dx, -s.dz); } }
