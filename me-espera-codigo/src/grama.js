// Grama de lâminas curvas em volta da câmera. O chão é dividido em quadrados de 3 m (os mesmos do worker, que diz quais podem ter mato) e cada um repete o mesmo canteiro de lâminas, girado.
// Uma "planta baixa" (o mapa visto de cima, desenhado de vez em quando) diz a cada lâmina a cor do chão embaixo dela e se ali é terra, asfalto, calçada, casa ou água. Tudo sai do lugar no mapa: igual pros dois.
import * as THREE from "three";
import { k, hash, rng } from "./geo.js";

export const LADO = 3; // metros de cada quadrado; é o G do worker
// por nível: camadas [lâminas por quadrado, raio], meia largura e pontos da planta baixa, quantos quadrados cabem
const QUAL = { leve: { cam: [[130, 30]], meia: 44, px: 384, cap: 260 }, media: { cam: [[90, 44], [330, 19]], meia: 62, px: 512, cap: 520 }, alta: { cam: [[130, 56], [540, 22]], meia: 74, px: 768, cap: 800 } };

// um quadrado de lâminas: em touceiras, cada lâmina com 3 triângulos. position: lado, altura (0 a 1); aR: lugar, rumo, vez; aS: altura, curva, tom
function canteiro(n, sem, simples) {
  const r = rng(sem), p = [], a = [], s = [], ix = [], T = Array.from({ length: Math.ceil(n / 9) }, () => [r(), r(), .7 + r() * .6]);
  /* simples: a camada que vai longe tem 1 triângulo por lâmina */ for (let i = 0; i < n; i++) { const t = T[i % T.length], solta = r() < .3, an = r() * 6.283, d = Math.sqrt(r()) * .055, x = solta ? r() : t[0] + Math.cos(an) * d, z = solta ? r() : t[1] + Math.sin(an) * d, h = (solta ? .75 : t[2]) * (.55 + r() * .75), q = p.length / 3, R = [x, z, an + (r() - .5), (i + .5) / n], S = [h, .25 + r() * .75, r()];
    for (const v of simples ? [[-1, 0], [1, 0], [0, 1]] : [[-1, 0], [1, 0], [-.8, .5], [.8, .5], [0, 1]]) { p.push(v[0], v[1], 0); a.push(...R); s.push(...S); } if (simples) ix.push(q, q + 1, q + 2); else ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute("aR", new THREE.Float32BufferAttribute(a, 4)); g.setAttribute("aS", new THREE.Float32BufferAttribute(s, 3)); g.setIndex(ix); return g;
}

function material(U, ma, RUIDO, camada, raio, noChao) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), uR = { value: new THREE.Vector2(camada, raio) };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { tMa: ma.t, uMa: ma.u, uCR: uR, uTempo: U.tempo, uOff: U.off, uNoite: U.noite, uReg: U.regiao });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
attribute vec4 aR;attribute vec3 aS,aI;uniform sampler2D tMa;uniform vec4 uMa;uniform vec2 uCR,uOff,uReg;uniform float uTempo;varying vec3 vG;varying float vT;${RUIDO}`)
      .replace("#include <beginnormal_vertex>", `
float gi=aI.z;vec2 q=aR.xy-.5;if(gi>3.5){gi-=4.;q.x=-q.x;}q=gi<.5?q:gi<1.5?vec2(-q.y,q.x):gi<2.5?-q:vec2(q.y,-q.x);q=aI.xy+(q+.5)*${LADO}.;
vec2 uv0=(q-uMa.xy)/uMa.z*.5+.5,onde=q+modelMatrix[3].xz+uOff;uv0.y=1.-uv0.y;ivec2 tx=ivec2(uv0*vec2(textureSize(tMa,0)));vec4 mc=texelFetch(tMa,tx,0);vec3 olho=vec3(q.x+modelMatrix[3].x,0.,q.y+modelMatrix[3].z)-cameraPosition;float ds=length(olho.xz),t=position.y;
// quanto mato cabe aqui: .2 é fresta de meio-fio; perto da borda do asfalto a média dos vizinhos cai e a lâmina não nasce
bool fresta=mc.a>.15&&mc.a<.25;float viz=textureLod(tMa,uv0,0.).a,larg=textureLod(tMa,uv0,3.).a,n1=vn(onde*.21),n2=vn(onde*1.3+7.);
float cabe=fresta?.16*step(.62,vn(onde*.9)):mc.a>.3&&viz>mc.a*.88?mc.a*mix(.55,1.15,n2):0.,Rk=uCR.y*(uCR.x<.5?.6+.4*fract(aR.w*7.31):.45+.55*fract(aR.w*7.31));
float cr=smoothstep(cabe,cabe-.1,aR.w)*smoothstep(Rk,Rk*.72,ds),alto=n1*n1*smoothstep(.35,.85,larg);
float h=aS.x*(fresta?.13:mix(.11,.19,larg)+.5*alto*(.35+n2))*cr;
float ang=aR.z+gi*1.5708,ven=sin(dot(onde,vec2(.21,.13))-uTempo*1.5)*.6+sin(dot(onde,vec2(.9,-.55))-uTempo*2.7)*.25+.3;vec2 dir=vec2(cos(ang),sin(ang)),cam=normalize(vec2(-olho.z,olho.x)),lado=normalize(vec2(-dir.y,dir.x)*.7+cam*(dot(vec2(-dir.y,dir.x),cam)<0.?-1.:1.));
vec2 sai=(dir*aS.y*.75+vec2(.8,.6)*ven*.32)*h*t*t;float w=max(.0075+.018*h,ds*.00105)*cr;
vec3 objectNormal=normalize(vec3(dir.x*.35+sai.x,1.,dir.y*.35+sai.y));`)
      .replace("#include <begin_vertex>", `vec3 transformed=h<.004?vec3(0.):vec3(q.x+lado.x*position.x*w+sai.x,h*(t-.22*aS.y*t*t),q.y+lado.y*position.x*w+sai.y);
vec3 ch=mc.rgb*mc.rgb;if(fresta)ch=vec3(.13,.16,.055);float longe=smoothstep(uCR.y*.25,uCR.y*.8,ds);vec3 pt=ch*mix(vec3(.95,1.3,.62),mix(vec3(1.75,1.72,1.15),vec3(1.95,1.6,1.2),uReg.x),aS.z*aS.z)*(1.+.12*ven);vT=t;vG=mix(ch*mix(.5,.95,longe),mix(pt,ch*1.15,longe*.75),t);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vG;varying float vT;uniform float uNoite;").replace("#include <color_fragment>", "diffuseColor.rgb=vG;")
      .replace("#include <shadowmap_pars_fragment>", "#undef STANDARD\n#include <shadowmap_pars_fragment>\n#define STANDARD") // sombra com uma leitura só: na lâmina fina ninguém vê a borda suave
      .replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vG*vec3(.16,.22,.36)*uNoite;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{float at=vT*(.1+.75*pow(max(dot(-geometryViewDir,directionalLights[0].direction),0.),3.));reflectedLight.directDiffuse+=vG*vec3(1.2,1.15,.45)*directLight.color*at;}
#endif`); };
  m.customProgramCacheKey = () => "grama"; return m;
}

export class Grama {
  constructor(cena, qual, U, RUIDO, tinta) {
    const Q = this.Q = QUAL[qual]; this.rt = new THREE.WebGLRenderTarget(Q.px, Q.px, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); this.ma = { t: { value: this.rt.texture }, u: { value: new THREE.Vector4(0, 0, Q.meia, 0) } };
    // planta baixa: cópias das malhas do mapa (mesma geometria) pintadas com cor do chão e quantidade de mato
    this.planta = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-Q.meia, Q.meia, Q.meia, -Q.meia, .1, 60); this.cam.position.y = 50; this.cam.rotation.x = -Math.PI / 2; const un = { uOff: U.off, uReg: U.regiao }, pinta = (vars, f) => new THREE.ShaderMaterial({ uniforms: un, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: vars.map(([t, n]) => `attribute ${t} ${n};varying ${t} v${n};`).join("") + "varying vec3 vL;void main(){vL=position;" + vars.map(([, n]) => `v${n}=${n};`).join("") + "gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: vars.map(([t, n]) => `varying ${t} v${n};`).join("") + `varying vec3 vL;uniform vec2 uOff,uReg;${RUIDO}void main(){vec3 g=vec3(0.);float mt=0.;${f}gl_FragColor=vec4(sqrt(g),mt);}` });
    this.mat = { chao: pinta([], `vec2 p=vL.xz+uOff;${tinta.chao}g*=.88;mt=mix(1.,.36,smoothstep(.54,.7,fbm(p*.021+9.)))*mix(1.,.6,uReg.x);`), verde: pinta([["float", "aT"]], `vec2 p=vL.xz;${tinta.verde}g*=.85;mt=vaT>3.5?.32:vaT>2.5?.8:vaT>1.5?0.:vaT>1.2?.34:vaT>.8?.6:1.;`), nada: pinta([], ""), calc: pinta([["vec2", "aC"], ["vec2", "aP"]], "float d=abs(vaC.x)-vaP.x;if(vaP.x>0.&&vaP.x<90.&&d>.5&&d<.75)mt=.2;") };
    this.piso = new THREE.Mesh(new THREE.PlaneGeometry(Q.meia * 2, Q.meia * 2).rotateX(-Math.PI / 2), this.mat.chao); this.piso.frustumCulled = false; this.piso.renderOrder = -1; this.planta.add(this.piso);
    this.g = new THREE.Group(); cena.add(this.g); this.me = Q.cam.map(([n, raio], c) => { const g = canteiro(n, .13 + c * .4, !c && Q.cam[1]), a = new THREE.InstancedBufferAttribute(new Float32Array(Q.cap * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aI", a); g.instanceCount = 0; const m = new THREE.Mesh(g, material(U, this.ma, RUIDO, c, raio)); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 6.4; /* depois dos cantos, que não escurecem a grama */ m.layers.set(1); this.g.add(m); return m; });
    this.x = this.px = 1e12; this.z = this.pz = 0; this.L = new Float32Array(0); this.V = new THREE.Vector3(); this.sujo = true;
    // só vai pra placa o que a câmera do jogo vê neste quadro
    cena.onBeforeRender = (R, _, cam) => { if (cam.layers.mask & 2) { this.planar(R); this.corta(cam); } };
  }
  // malhas do pedaço que entram na planta baixa: [geometria, tipo, ordem]
  pedaco(l) { const g = new THREE.Group(); for (const [ge, t, o] of l) if (ge) { const m = new THREE.Mesh(ge, this.mat[t]); m.renderOrder = o; m.matrixAutoUpdate = false; g.add(m); } this.planta.add(g); return g; }
  atualizar(P, tiles, mudou) {
    const kk = k(P.z), Q = this.Q, R = Q.cam[0][1] + 11; this.sujo ||= mudou || Math.hypot(P.x - this.px, P.z - this.pz) * kk > Q.meia - R + 3; this.P = P; this.tiles = tiles;
    if (mudou || Math.hypot(P.x - this.x, P.z - this.z) * kk > 4) {
      this.x = P.x; this.z = P.z; const l = []; for (const t of tiles.values()) if (t.grama) { const s = kk / t.K, N = t.gramaN, ox = (P.x - t.X0) * t.K, oz = (P.z - t.Z0) * t.K; if (ox < -R || oz < -R || ox > t.S + R || oz > t.S + R) continue; const a1 = Math.min(N - 1, Math.floor((ox + R) / LADO)), b1 = Math.min(N - 1, Math.floor((oz + R) / LADO));
        for (let b = Math.max(0, Math.floor((oz - R) / LADO)); b <= b1; b++) for (let a = Math.max(0, Math.floor((ox - R) / LADO)); a <= a1; a++) { const i = b * N + a; if (!(t.grama[i >> 3] >> (i & 7) & 1)) continue; const x = (a * LADO - ox) * s, z = (b * LADO - oz) * s, d = (x + 1.5) ** 2 + (z + 1.5) ** 2; if (d < R * R) l.push([d, x, z, Math.floor(hash(a + N * 3, b + 11) * 8)]); } }
      l.sort((a, b) => a[0] - b[0]); this.n = l.length; if (this.L.length < l.length * 3) this.L = new Float32Array(l.length * 3 + 600); l.forEach((o, i) => this.L.set([o[1], o[2], o[3]], i * 3)); }
    this.g.position.set((this.x - P.x) * kk, 0, (this.z - P.z) * kk); this.ma.u.value.x = (this.px - this.x) * kk; this.ma.u.value.y = (this.pz - this.z) * kk;
  }
  corta(cam) {
    const e = cam.matrixWorld.elements, gx = this.g.position.x, gz = this.g.position.z, V = this.V.set(-e[8], 0, -e[10]); const l = Math.hypot(V.x, V.z) || 1, fx = V.x / l, fz = V.z / l, tg = Math.tan(cam.fov * Math.PI / 360) * cam.aspect * 1.06, L = this.L, cx = e[12] - gx - 1.5, cz = e[14] - gz - 1.5;
    this.me.forEach((m, c) => { const r = this.Q.cam[c][1] + 2.2, a = m.geometry.attributes.aI, A = a.array; let n = 0; for (let i = 0, f = this.n * 3; i < f && n < this.Q.cap; i += 3) { const x = L[i] - cx, z = L[i + 1] - cz; if (x * x + z * z > r * r) continue; const u = x * fx + z * fz, v = Math.abs(x * fz - z * fx); if (u < -2.2 || v > (u + 2.2) * tg + 2.2) continue; A[n * 3] = L[i]; A[n * 3 + 1] = L[i + 1]; A[n * 3 + 2] = L[i + 2]; n++; } m.geometry.instanceCount = n; m.visible = n > 0; a.clearUpdateRanges(); a.addUpdateRange(0, n * 3); a.needsUpdate = true; });
  }
  // redesenha a planta baixa em volta do jogador (uma vez a cada ~10 m andados)
  planar(R) {
    if (!this.sujo) return; this.sujo = false; const P = this.P, kk = k(P.z), vi = this.me.map((m) => m.visible); this.px = P.x; this.pz = P.z; this.ma.u.value.x = (P.x - this.x) * kk; this.ma.u.value.y = (P.z - this.z) * kk; this.g.visible = false;
    for (const t of this.tiles.values()) if (t.pl) { t.pl.position.copy(t.g.position); t.pl.scale.copy(t.g.scale); }
    const alvo = R.getRenderTarget(), so = R.shadowMap.autoUpdate, cor = R.getClearColor(new THREE.Color()).clone(), al = R.getClearAlpha(), i = R.info.render, c = [i.calls, i.triangles]; R.shadowMap.autoUpdate = false; R.setClearColor(0, 0); R.setRenderTarget(this.rt); R.render(this.planta, this.cam); R.setRenderTarget(alvo); R.setClearColor(cor, al); R.shadowMap.autoUpdate = so; this.g.visible = true; this.custo = [i.calls - c[0], i.triangles - c[1]];
  }
}
