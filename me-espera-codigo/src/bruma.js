// Neblina da chuva forte e luz no ar. A conta da neblina é uma só pra chão, casas, carros, serras e céu: por isso não aparece emenda.
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { LUGAR } from "./oclusao.js";

// ---------- neblina ----------
// uNev: densidade por metro no chão, quanto o véu varia, e duas fases da variação (vêm do lugar e do relógio, então os dois jogadores veem igual)
export const NEV = new THREE.Vector4(); NEV.clone = function () { return this; }; export const uNev = { value: NEV };
// v: do olho até o ponto, em metros; y: altura do olho. Duas camadas: a baixa e grossa (12 m) e a alta e rala (90 m)
export const NEVOA = `uniform vec4 uNev;float camN(float a){return abs(a)<.002?1.:(1.-exp(-a))/a;}
float nevoa(vec3 v,float y){if(uNev.x<1e-5)return 0.;float L=length(v),c=max(y,0.),m=.62*exp(-c/12.)*camN(max(v.y,-c)/12.)+.38*exp(-c/90.)*camN(max(v.y,-c)/90.);vec2 p=v.xz*min(1.,70./L);return 1.-exp(-uNev.x*L*m*(1.+uNev.y*sin(dot(p,vec2(.043,.027))+uNev.z)*sin(dot(p,vec2(-.024,.051))+uNev.w)));}`;
// entra em todos os materiais do three, depois que jogo.js já pôs a cor do horizonte por rumo
export function ligarNevoa() { const K = THREE.ShaderChunk; for (const s of ["basic", "standard", "physical", "sprite"]) THREE.ShaderLib[s].uniforms.uNev = uNev; K.fog_pars_fragment += `\n#ifdef USE_FOG\n${NEVOA}\n#endif`;
  K.fog_fragment = K.fog_fragment.replace("float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );", `float fogSeco = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
#ifdef STANDARD
float fogChuva = nevoa( ( vec4( - vViewPosition, 0. ) * viewMatrix ).xyz, cameraPosition.y );
#else
float fogChuva = nevoa( vec3( 0., 0., vFogDepth ), 1.5 ) * .7;
#endif
float fogFactor = 1. - ( 1. - fogSeco ) * ( 1. - fogChuva ), fogLonge = fogSeco * ( 1. - fogChuva );`); }
const forte = (c) => { c = Math.min(1, Math.max(0, (c - .4) / .6)); return c * c * (3 - 2 * c); }, PESO = [.28, .21, .17, .14, .11, .09];
// quanta neblina há naquele lugar e hora: a chuva dos últimos 4 minutos, a de agora pesando mais. Só depende do relógio
export const quanta = (clima, x, z, ms) => PESO.reduce((s, p, i) => s + p * forte(clima(x, z, ms - i * 45e3).chuva), 0);
export const DENS = .0105;
export function ventoNevoa(f, X, Z, ms) { const t = ms / 1000, v = (a) => a - Math.floor(a / 6.283185307) * 6.283185307; NEV.set(f * DENS, .38, v(X * .043 + Z * .027 + t * .055), v(-X * .024 + Z * .051 - t * .043)); }

// ---------- luz no ar ----------
const V = "void main(){gl_Position=vec4(position.xy,0.,1.);}", NL = 6;
// Meia resolução, junto da cena. Farol e sol são somados em poucos passos ao longo do olhar (o sol consulta o mapa de sombra: daí os raios entre árvores e prédios); poste tem conta fechada, sem passos
export class ArVivo {
  constructor(cena, cam, cantos, sol, alta) {
    const alvo = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), v = (value) => ({ value }), n = alta ? 14 : 8; this.cam = cam; this.cantos = cantos; this.sol = sol; this.a = alvo(); this.b = alvo(); const c = cantos.u;
    this.u = { tZ: c.tZ, tg: c.tg, pf: c.pf, cima: c.cima, uNev, tSom: v(null), uSomM: v(sol.shadow.matrix), uMV: v(cam.matrixWorld), uSl: v(new THREE.Vector3()), uSolC: v(new THREE.Color()), uFa: v(new THREE.Vector3()), uFd: v(new THREE.Vector3()), uFr: v(new THREE.Vector3()), uFk: v(0), uLa: v(Array.from({ length: NL }, () => new THREE.Vector4())), uLk: v(0), uDe: v(0), tA: v(null) };
    const mat = (f, o) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: V, fragmentShader: LUGAR + f, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.m1 = mat(`uniform highp sampler2D tSom;uniform mat4 uSomM,uMV;uniform vec4 uNev,uLa[${NL}];uniform vec3 uSl,uSolC,uFa,uFd,uFr;uniform float uFk,uLk,uDe;
void main(){ivec2 T=textureSize(tZ,0)-1,p=min(ivec2(gl_FragCoord.xy)*2,T);vec3 P=lugar(p);float L=length(P);vec3 v=P/L,o=vec3(0.);ivec2 g=ivec2(gl_FragCoord.xy)&3;float k=(float((g.x*4+g.y)*7&15)+.5)/16.;
 if(uSolC.r>.001){float M=min(L,72.),s=0.;for(float i=0.;i<${n}.;i++){float t=(i+k)/${n}.*M;vec3 w=(uMV*vec4(v*t,1.)).xyz,q=(uSomM*vec4(w,1.)).xyz;float a=max(abs(q.x-.5),abs(q.y-.5))>.49?.6:step(q.z-1.+textureLod(tSom,q.xy,0.).r,.003);s+=a*exp(-max(w.y,0.)*.05);}float f=.5+.5*dot(v,uSl);o+=uSolC*s*M/${n}.*(pow(f,12.)+.12*f*f);}
 if(uFk>.001){float M=min(L,46.),s=0.;vec3 u=cross(uFr,uFd);for(float i=0.;i<${n}.;i++){float x=(i+k)/${n}.,t=M*x*x;vec3 w=v*t-uFa;float f=dot(w,uFd);if(f<.15)continue;vec2 e=vec2(dot(w,uFr),dot(w,u))/f;e.x=min(abs(e.x-.62/f),abs(e.x+.62/f));vec3 W=(uMV*vec4(v*t,1.)).xyz;s+=exp(-e.x*e.x*11.-(e.y+.015)*(e.y+.015)*95.)/(f*f*.12+f+.8)*x*exp(-uDe*(f+t))*(.8+.45*sin(W.x*.9+uNev.z*3.)*sin(W.z*.7-uNev.w*4.)*sin(W.y*2.+uNev.z*5.));}o+=vec3(1.,.93,.8)*s*2.*M/${n}.*uFk;}
 if(uLk>.001)for(int i=0;i<${NL};i++){vec4 l=uLa[i];if(l.w<=0.)continue;float t=dot(l.xyz,v),hh=sqrt(max(dot(l.xyz,l.xyz)-t*t,.0)+.35),s=(atan((L-t)/hh)+atan(t/hh))/hh;vec3 q=v*clamp(t,0.,L)-l.xyz;s*=.12+.88*smoothstep(.15,.75,-dot(q,cima.xyz)/(length(q)+.3));o+=vec3(1.,.62,.28)*s*l.w*uLk*exp(-uDe*max(t,0.)*1.2);}
 gl_FragColor=vec4(min(o,vec3(4.)),-P.z);}`);
    // média de 4 x 4: desfaz o desenho dos passos sem passar de uma superfície pra outra
    this.m2 = mat(`uniform sampler2D tA;void main(){ivec2 c=ivec2(gl_FragCoord.xy),M=textureSize(tA,0)-1;float z=texelFetch(tA,c,0).a;vec4 s=vec4(0.);for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec4 q=texelFetch(tA,clamp(c+ivec2(i,j),ivec2(0),M),0);s+=vec4(q.rgb,1.)/(.03+abs(q.a-z)/z);}gl_FragColor=vec4(s.rgb/s.a,z);}`);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`uniform sampler2D tA;void main(){float z=-lugar(ivec2(gl_FragCoord.xy)).z;vec2 g=gl_FragCoord.xy*.5-.5,f=fract(g);ivec2 b=ivec2(floor(g)),M=textureSize(tA,0)-1;vec4 s=vec4(0.);for(int i=0;i<4;i++){ivec2 n=ivec2(i&1,i>>1);vec4 q=texelFetch(tA,clamp(b+n,ivec2(0),M),0);s+=vec4(q.rgb,1.)*((n.x>0?f.x:1.-f.x)*(n.y>0?f.y:1.-f.y)+.002)/(.03+abs(q.a-z)/z);}gl_FragColor=vec4(s.rgb/s.a,0.);}`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.q.frustumCulled = false; this.q.renderOrder = 7.9; this.q.layers.set(1); this.q.visible = false; this.q.onBeforeRender = (R) => this.calcula(R); this.t = new FullScreenQuad(); cena.add(this.q);
  }
  // e: { ligado, chuva, noite, nub, el (altura do sol), farol (aceso), nev, postes: [[x, y, z, força]] }, J: rumo do carro
  atualiza(e, J, solDir) {
    const { u, cam, q } = this, raso = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, solK = e.ligado ? raso(.62, .3, e.el) * raso(-.02, .1, e.el) * (1 - e.nub) * (1 - e.noite) : 0, um = Math.min(1, e.nev + e.chuva * .3); cam.updateMatrixWorld(); const I = cam.matrixWorldInverse;
    u.uSolC.value.copy(this.sol.color).multiplyScalar(this.sol.shadow.map ? solK * this.sol.intensity * .0015 : 0); u.tSom.value = this.sol.shadow.map && this.sol.shadow.map.texture; u.uSl.value.copy(solDir).transformDirection(I);
    u.uFk.value = e.ligado && e.farol ? um * (.2 + .8 * e.noite) * .2 : 0; const s = Math.sin(J.h), c = -Math.cos(J.h); u.uFa.value.set(s * 2, .66, c * 2).applyMatrix4(I); u.uFd.value.set(s, -.02, c).transformDirection(I); u.uFr.value.set(-c, 0, s).transformDirection(I); u.uDe.value = .012 + e.nev * .014;
    let n = 0; u.uLk.value = e.ligado ? um * e.noite * .11 : 0; if (u.uLk.value) for (const p of e.postes) { if (n === NL) break; u.uLa.value[n].set(p[0], p[1], p[2], 1).applyMatrix4(I).w = p[3]; n++; } for (; n < NL; n++) u.uLa.value[n].w = 0;
    q.visible = u.uSolC.value.r > .001 || u.uFk.value > .001 || u.uLk.value > .001 && u.uLa.value[0].w > 0; }
  calcula(R) { const { u, t, cantos, a, b } = this, rt = R.getRenderTarget(), w = Math.ceil(cantos.cor.width / 2), h = Math.ceil(cantos.cor.height / 2); if (!cantos.q.visible) cantos.copia(R); if (a.width !== w || a.height !== h) { a.setSize(w, h); b.setSize(w, h); } t.material = this.m1; R.setRenderTarget(a); t.render(R); u.tA.value = a.texture; t.material = this.m2; R.setRenderTarget(b); t.render(R); u.tA.value = b.texture; R.setRenderTarget(rt); }
}
// no leve: um leque de luz deitado na frente do carro, um desenho só
export class Feixe {
  constructor(cena) { const g = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, .5, 0); this.u = { uF: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3() }, uK: { value: 0 } }; this.q = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, side: 2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "uniform vec3 uF,uD;varying vec2 v;void main(){v=vec2(position.x*2.,position.y);float t=position.y*position.y*24.;vec3 p=uF+uD*t,l=normalize(cross(uD,cameraPosition-p));gl_Position=projectionMatrix*viewMatrix*vec4(p+l*position.x*(1.6+t*.5),1.);}", fragmentShader: "varying vec2 v;uniform float uK;void main(){float a=max(0.,1.-v.x*v.x);gl_FragColor=vec4(vec3(1.,.93,.8)*a*a*pow(max(0.,1.-v.y),1.6)*smoothstep(0.,.12,v.y)*uK,1.);}" })); this.q.frustumCulled = false; this.q.renderOrder = 7.9; this.q.layers.set(1); this.q.visible = false; cena.add(this.q); }
  atualiza(e, J) { const s = Math.sin(J.h), c = -Math.cos(J.h), k = e.ligado && e.farol ? Math.min(1, e.nev + e.chuva * .3) * e.noite * .16 : 0; this.u.uF.value.set(s * 2.1, .68, c * 2.1); this.u.uD.value.set(s, -.012, c).normalize(); this.u.uK.value = k; this.q.visible = k > .004; }
}
