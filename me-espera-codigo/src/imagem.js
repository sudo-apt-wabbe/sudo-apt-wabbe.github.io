// Acabamento da imagem: desfoque de movimento, dispersão da luz e os três estilos de cor. É a última passada: junta tudo, converte pra tela e pinta.
// Média: uma passada só. Alta: mais uma, que anota pra onde cada ponto anda (na imagem de sobra do composer, sem memória nova). Leve: só a cor, dentro da conta que cada material já faz.
import * as THREE from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { LUGAR } from "./oclusao.js";

const ESTILOS = ["natural", "cinema", "vibrante"], raso = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// trabalha na cor já convertida (0 a 1), por isso vale igual pra dia, tarde, noite e chuva: preto continua preto e nada estoura
const ESTILO = `vec3 estilo(vec3 c,float q){vec3 x=sqrt(clamp(c,0.,1.));float l=dot(x,vec3(.3,.59,.11)),a=max(x.r,max(x.g,x.b)),s=(a-min(x.r,min(x.g,x.b)))/(a+.02);
if(q<.5){x=mix(vec3(l),x,1.02-.1*s*s);x=mix(x,x*x*(3.-2.*x),.1);}
else if(q<1.5){x=mix(vec3(l),x,.78);x=mix(x,x*x*(3.-2.*x),.2)*.945+.02;float b=1.-l,e=l*b*4.;x+=vec3(-.05,.008,.042)*b*b*smoothstep(0.,.25,l)+vec3(.05,.012,-.055)*smoothstep(.3,.75,l)*(.35+.65*e);}
else{x=mix(vec3(l),x,1.42-.34*s);x=mix(x,x*x*(3.-2.*x),.2);x+=(1.-x)*x*.05;}
x=clamp(x,0.,1.);return x*x;}`;

// no leve a cor sai no material; o número do estilo viaja escondido na exposição (16 por estilo), que todo desenho já recebe
export function corLeve() { const K = THREE.ShaderChunk; K.tonemapping_pars_fragment = K.tonemapping_pars_fragment.replace("vec3 ACESFilmicToneMapping(", ESTILO + "\nvec3 ACESFilmicToneMapping(").replace(/(vec3 ACESFilmicToneMapping[\s\S]*?)toneMappingExposure \/ 0\.6([\s\S]*?)return saturate\( color \);/, "$1mod( toneMappingExposure, 16. ) / 0.6$2color = saturate( color ); return toneMappingExposure < 16. ? color : estilo( color, floor( toneMappingExposure / 16. ) );"); }
export const estiloLeve = (R, cor) => { R.toneMappingExposure = R.toneMappingExposure % 16 + 16 * Math.max(0, ESTILOS.indexOf(cor)); };

// para onde cada ponto da tela andou enquanto o "obturador" ficou aberto (xy, em tela), a distância (z) e se é o carro do jogador (w = 1) ou outro veículo (w = .5)
const campo = (N) => `uniform mat3 uR,uM;uniform vec3 uC,uD;uniform vec4 uJ,uB[${N}];uniform vec2 uS[${N}];uniform vec3 uV[${N}];uniform float asp,uLim;
// lim: o maior borrão, em alturas de tela. Acima do normal (.06) a borda da tela risca mais que o meio
vec2 anda(vec3 P,vec3 D,float lim){vec3 Q=uM*P+D;vec2 v=(P.xy/-P.z-Q.xy/max(-Q.z,.15))/tg*.5;v*=1.+(lim-.06)*12.*smoothstep(.25,.9,length(P.xy/-P.z/tg*.5*vec2(asp,1.)));return v*min(1.,lim/(length(v*vec2(asp,1.))+1e-6));}
float fora(vec3 w){vec2 a=abs(vec2(dot(w.xz,uJ.xy),dot(w.xz,vec2(-uJ.y,uJ.x))))-uJ.zw;return max(a.x,a.y);} // distância até a caixa do carro do jogador
vec4 campo(ivec2 p){vec3 P=lugar(p),w=uR*P+uC,D=uD;float z=-P.z,k=1.,o=0.,f=fora(w),lim=uLim;
if(w.y<.03)k=smoothstep(-.1-(lim-.06)*4.,max(.1,1.1-(lim-.06)*18.),f);else if(f<0.&&w.y<2.1){k=0.;o=1.;}else if(z<120.&&w.y<4.4)for(int i=0;i<${N};i++){vec2 d=w.xz-uB[i].xy;if(abs(dot(d,uB[i].zw))<uS[i].x&&abs(dot(d,vec2(-uB[i].w,uB[i].z)))<uS[i].y){D=uV[i];o=.5;lim=.06;break;}}
return vec4(anda(P,D,lim)*k,z,o);}`;
// na média não há anotação: a amostra só diz a distância e se é chão, e nada que esteja na frente (carros, postes) mancha o que está atrás
const FINAL = (alta) => `varying vec2 v;uniform sampler2D tDiffuse,tBri;uniform vec3 uCal;uniform float uCaT,uSoco,uBri,uLiga,uSep,uDis,uQ,uNo,ct;uniform vec3 fria,quente;${alta ? "uniform sampler2D tV;\n#define CAMPO(q) texelFetch(tV,q,0)" : "\n#define CAMPO(q) campo(q)\nvec2 raso(ivec2 p){vec3 r=raio(p);float d=texelFetch(tZ,p,0).x,z=d>=1.?1e5:pf.x*pf.y/(pf.y-d*(pf.y-pf.x)),c=dot(r,cima.xyz),h=c<0.?-cima.w/c:1e6;return vec2(min(z,h),step(h,z));}"}
${ESTILO}
void main(){vec2 d=v-.5;float r=length(d*vec2(asp,1.)),n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec2 u=v;/* lente: empurra o meio do caminho pra fora e aperta a borda. No centro e no canto nada anda: a pista à frente fica no lugar e não sobra beira preta */if(uDis>1e-4){float q=r/length(vec2(asp,1.)*.5);q*=q;u=.5+d*(1.-4.*uDis*q*(1.-q));}if(uCal.z>.001){/* ar quente atrás do escapamento */vec2 e=(v-uCal.xy)*vec2(asp,1.)*vec2(3.2,4.);float q=exp(-dot(e,e))*uCal.z;u+=vec2(sin(v.y*120.-uCaT*37.)+sin(v.y*61.+v.x*70.-uCaT*23.),sin(v.x*97.+uCaT*29.))*.0011*q;}vec3 c=texture2D(tDiffuse,u).rgb;float sep=uSep*r*r;
if(uLiga>.5){ivec2 T=textureSize(tDiffuse,0)-1,p=min(ivec2(u*vec2(T+1)),T);vec4 A=CAMPO(p);if(A.w<.9){vec2 px=vec2(T),s=A.xy;float la=length(s*px),L=la;${alta ? "" : "float ch=raso(p).y;"}
${alta ? "if(A.w<.1){vec3 R=raio(p);vec2 e=anda(R*min(A.z,6./max(length(R.xy),.08)),uD,uLim);float le=length(e*px);if(le>L){L=le;s=e;}}" : ""}
if(L>.7){float N=uLim>.061?${alta ? "17." : "9."}:${alta ? "13." : "6."};vec3 W=vec3(.2),S=c*W;for(float i=0.;i<N;i++){float t=(i+n)/N*2.-1.;vec2 q=u+s*t*.5;ivec2 g=ivec2(q*vec2(T+1));if(g.x<0||g.y<0||g.x>T.x||g.y>T.y)continue;${alta ? "vec4 B=CAMPO(g);if(B.w>.9)continue;float dd=abs(t)*L,l=B.z<A.z*.97-.05?length(B.xy*px):la;" : "vec2 B=raso(g);float dd=abs(t)*L,l=B.y<ch||B.x<A.z*.97-.05&&ch<.5?0.:la;"}
float w=${alta ? "smoothstep(l*1.15+1.,l*.8,dd)" : "step(.01,l)"};/* amostra que não passou por aqui conta como a cor do próprio ponto: um poste fino vira um véu fino, não um fantasma */ vec3 m=1.+vec3(1.,0.,-1.)*t*min(sep*60.,.75);S+=(w>0.?mix(c,min(texture2D(tDiffuse,q).rgb,vec3(12.)),w):c)*m;W+=m;}c=S/W;}}}
else if(sep>1e-5){vec2 o=d*sep;c.r=texture2D(tDiffuse,u-o).r;c.b=texture2D(tDiffuse,u+o).b;}
if(uSoco>.001){/* batida forte: por um instante tudo risca do centro pra fora */vec2 e=d*uSoco*smoothstep(.12,.7,r);vec3 S=vec3(0.);for(float i=0.;i<8.;i++)S+=min(texture2D(tDiffuse,u-e*(i+n)/8.).rgb,vec3(12.));c=mix(c,S/8.,smoothstep(.1,.25,r));}
if(uBri>.5)c+=texture2D(tBri,u).rgb;c*=1.-(.22+min(.4,uSoco*3.))*smoothstep(.55-uSoco*1.5,1.25,r);float lu=dot(c,vec3(.2126,.7152,.0722));/* luz forte demais cede aos poucos, em vez de virar um borrão branco */float te=mix(1.5,.75,uNo);if(lu>te){float m=pow(te/lu,.5+.36*uNo);c*=m;lu*=m;}c=max(vec3(0.),mix(vec3(lu),c,1.16));c*=mix(fria,quente,smoothstep(.02,.5,lu))*pow(max(lu,.001)/.18,ct-1.);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
gl_FragColor.rgb=estilo(gl_FragColor.rgb,uQ);
#include <colorspace_fragment>
gl_FragColor.rgb+=(n-.5)/255.;}`;
const V = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";

export class Imagem extends ShaderPass {
  constructor(cam, alta, bloom) {
    const v = (value) => ({ value }), N = alta ? 8 : 4, z3 = () => new THREE.Vector3(), l = (F) => v(Array.from({ length: N }, () => new F()));
    super(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: V, uniforms: { tDiffuse: v(null), tV: v(null), tBri: v(null), uBri: v(0), asp: v(1), fria: v(new THREE.Vector3(1, 1, 1)), quente: v(new THREE.Vector3(1, 1, 1)), ct: v(1), uLiga: v(0), uLim: v(.06), uDis: v(0), uCal: v(new THREE.Vector3()), uCaT: v(0), uSoco: v(0), uSep: v(0), uQ: v(0), uNo: v(0), uR: v(new THREE.Matrix3()), uM: v(new THREE.Matrix3()), uC: v(z3()), uD: v(z3()), uJ: v(new THREE.Vector4()), uB: l(THREE.Vector4), uS: l(THREE.Vector2), uV: l(THREE.Vector3), tZ: v(null), tg: v(new THREE.Vector2(1, 1)), pf: v(new THREE.Vector2(1, 2)), cima: v(new THREE.Vector4(0, 1, 0, 1)) }, fragmentShader: LUGAR + campo(N) + FINAL(alta) }));
    Object.assign(this, { cam, alta, bloom, N, T: 0, mais: 0, nitro: 0, esq: 1, vista: -1, q: new THREE.Quaternion(), p: z3(), giro: z3(), vel: z3(), tmp: new THREE.Quaternion(), o: z3(), perto: [], needsSwap: false });
    // a luz vermelha se espalha mais que a azul: o halo de farol e sol fica branco no miolo e morno na ponta
    // e só entra até um limite: sem isso o baú branco de um caminhão no farol virava um sol
    if (bloom) bloom.highPassUniforms.teto = v(1.7), bloom.materialHighPassFilter.fragmentShader = "uniform sampler2D tDiffuse;uniform float teto;varying vec2 vUv;void main(){vec2 p=.5*fwidth(vUv);vec3 s=vec3(0.);for(int i=0;i<4;i++){vec4 t=texture2D(tDiffuse,vUv+p*(vec2(i&1,i>>1)-.5));if(t.a<0.&&t.r+t.g+t.b<1e5)/* um ponto inválido apagaria a tela toda */s+=t.rgb*min(1.,-t.a*1.3)*min(1.,teto/max(max(t.r,max(t.g,t.b)),1e-4));}gl_FragColor=vec4(s*.25,1.);}"; // o alfa abaixo de zero marca quem acende (oclusao.js): lataria e parede clara ficam de fora
    // os mesmos borrões do UnrealBloomPass, mas quem soma na imagem é a última passada: somar na cena suavizada custava caro
    if (bloom) { const X = new THREE.Vector2(1, 0), Y = new THREE.Vector2(0, 1), b = bloom; b.render = (R, sobra, cena) => { const poe = (m, a) => { b._fsQuad.material = m; R.setRenderTarget(a); b._fsQuad.render(R); }, c = b.compositeMaterial.uniforms; let de = b.renderTargetBright; b.highPassUniforms.tDiffuse.value = cena.texture; poe(b.materialHighPassFilter, de);
      for (let i = 0; i < b.nMips; i++) { const m = b.separableBlurMaterials[i], h = b.renderTargetsHorizontal[i], z = b.renderTargetsVertical[i]; m.uniforms.colorTexture.value = de.texture; m.uniforms.direction.value = X; poe(m, h); m.uniforms.colorTexture.value = h.texture; m.uniforms.direction.value = Y; poe(m, z); de = z; }
      c.bloomStrength.value = b.strength; c.bloomRadius.value = b.radius; c.bloomTintColors.value = b.bloomTintColors; poe(b.compositeMaterial, b.renderTargetsHorizontal[0]); }; }
    if (bloom) bloom.bloomTintColors = [[.95, 1, 1.07], [1, 1, 1], [1.05, 1, .93], [1.12, .98, .84], [1.2, .95, .74]].map((c) => new THREE.Vector3(...c));
  }
  // cantos (oclusao.js) empresta a profundidade da cena. Com os cantos desligados ninguém a copia: aí este triângulo vazio pede a cópia no mesmo ponto do desenho
  liga(cena, cantos) { const { uniforms: u } = this; for (const n of ["tZ", "tg", "pf", "cima"]) u[n] = this.material.uniforms[n] = cantos.u[n];
    if (this.alta) this.anota = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: V, fragmentShader: LUGAR + campo(this.N) + `void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 a=campo(p);if(a.w<.9&&a.z<9.){for(int i=0;i<4;i++){ivec2 o=ivec2(i<2?i*2-1:0,i<2?0:i*2-5);vec3 w=uR*lugar(p+o)+uC;if(w.y>.03&&w.y<2.1&&fora(w)<0.)a=vec4(0.,0.,a.z,1.);}}gl_FragColor=a;}` });
    this.cantos = cantos; const m = this.marca = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 6.3; m.layers.set(1); m.visible = false; m.onBeforeRender = (R) => { const rt = R.getRenderTarget(); cantos.copia(R); R.setRenderTarget(rt); }; cena.add(m); }
  // j: { J, k (metros por unidade do mapa), jogando, borra ("desligado", "normal", "forte"), lente (quanto a borda curva, 0 a 1), cor, turbo, chuva, noite, tipos, listas: veículos, outro }. Velocidades por segundo vezes um obturador fixo: o borrão é igual em qualquer taxa de quadros
  passo(dt, j) {
    const { uniforms: u, cam, tmp, o } = this, { J } = j, va = Math.abs(J.v), forca = j.jogando ? raso(14, 36, va) : 0; u.uQ.value = Math.max(0, ESTILOS.indexOf(j.cor)); u.uNo.value = j.noite; u.uCaT.value = (u.uCaT.value + dt) % 60; u.uCal.value.z = 0; if (j.calor > .01 && J.cam === 2) { const q = o.copy(j.boca).project(cam); if (q.z < 1) u.uCal.value.set(q.x * .5 + .5, q.y * .5 + .5, j.calor); } u.uSoco.value = j.borra !== "desligado" ? j.soco : 0; cam.updateMatrixWorld();
    // quanto a câmera andou e girou por segundo desde o passo anterior; troca de câmera ou salto não conta
    tmp.copy(cam.quaternion).multiply(this.q.invert()); if (tmp.w < 0) tmp.set(-tmp.x, -tmp.y, -tmp.z, -tmp.w); const g = o.set(tmp.x, tmp.y, tmp.z).multiplyScalar(2 / dt), s = 1 - Math.exp(-dt * 30), pula = this.vista !== J.cam || g.length() > 4 || this.p.distanceTo(cam.position) > 12 * dt + .2; if (pula) { this.giro.set(0, 0, 0); this.vel.set(0, 0, 0); } else { this.giro.lerp(g, s); this.vel.lerp(o.copy(cam.position).sub(this.p).divideScalar(dt), s); }
    this.q.copy(cam.quaternion); this.p.copy(cam.position); this.vista = J.cam;
    // forte: igual ao normal até 90 km/h e daí cresce até 160. De lado ou virando rápido volta ao normal, e o giro da câmera nunca ganha borrão a mais: borrão geral enjoa
    const lado = Math.abs(Math.atan2(Math.sin(J.h - J.ang), Math.cos(J.h - J.ang))), reto = (1 - raso(.12, .4, lado)) * (1 - raso(.5, 1.3, Math.abs(J.yr || 0))); this.nitro += ((j.jogando ? +j.turbo : 0) - this.nitro) * (1 - Math.exp(-dt * (j.turbo ? 9 : 3))); this.mais += ((j.jogando && j.borra === "forte" ? raso(25, 44, va) * reto : 0) - this.mais) * (1 - Math.exp(-dt * 6)); if (this.mais < .004) this.mais = 0;
    u.uLim.value = .06 + this.mais * (.055 + .055 * this.nitro); u.uDis.value += ((j.jogando ? j.lente * raso(22, 58, va) * (.05 + .04 * this.nitro) * (J.cam === 1 ? .5 : 1) : 0) - u.uDis.value) * (1 - Math.exp(-dt * 5)); if (u.uDis.value < 1e-4) u.uDis.value = 0;
    const T = this.T = j.borra !== "desligado" ? forca / 54 * (1 + .5 * this.nitro) : 0, TF = T * (1 + this.mais * (1.5 + .9 * this.nitro)), a = this.giro.length() * T; this.esq = Math.max(0, this.esq - 1); u.uLiga.value = T > 0 || this.esq ? 1 : 0; if (this.marca) this.marca.visible = !!u.uLiga.value && !this.cantos.q.visible;
    u.uSep.value += ((forca * .0036 + (j.turbo ? .0028 : 0)) * +!!j.jogando + u.uDis.value * .035 - u.uSep.value) * (1 - Math.exp(-dt * 4));
    // na chuva o vidro molhado espalha um pouco mais a luz, principalmente visto de dentro
    if (this.bloom) { const m = j.jogando ? j.chuva * (J.cam === 1 && J.vei === "carro" ? 1 : .35) : 0; this.bloom.highPassUniforms.teto.value = 3; this.bloom.strength = .12 + .33 * j.noite + .2 * m; this.bloom.radius = .35 + .35 * m; }
    if (!u.uLiga.value) return;
    // antes = giro desfeito; uD: onde um ponto parado do mundo estava, visto da câmera de agora
    tmp.setFromAxisAngle(o.copy(this.giro).normalize(), a).invert(); const antes = tmp.multiply(cam.quaternion).invert(), m4 = M4.makeRotationFromQuaternion(cam.quaternion); u.uR.value.setFromMatrix4(m4); u.uM.value.setFromMatrix4(N4.makeRotationFromQuaternion(antes).multiply(m4)); u.uC.value.copy(cam.position);
    const vx = Math.sin(J.ang) * J.v + this.vel.x, vz = -Math.cos(J.ang) * J.v + this.vel.z; u.uD.value.set(vx, this.vel.y, vz).multiplyScalar(TF).applyQuaternion(antes); u.uJ.value.set(Math.sin(J.h), -Math.cos(J.h), 2.5, 1.14);
    // veículos por perto: cada um é uma caixa com a própria velocidade, por isso quem corre junto fica nítido e quem vem de frente borra mais
    const l = this.perto; let n = 0; const poe = (x, z, h, v, t) => { const d = x * x + z * z; if (d > 14400) return; const q = l[n++] ||= {}; q.x = x; q.z = z; q.h = h; q.v = v || 0; q.t = t; q.d = d + (x * Math.sin(J.h) - z * Math.cos(J.h) < -9 ? 1e6 : 0); };
    for (const c of j.listas) for (const r of c) poe((r.x - J.x) * j.k, (r.z - J.z) * j.k, r.h, r.v, j.tipos[r.tipo]); if (j.outro) poe(j.outro.x, j.outro.z, j.outro.h, j.outro.v); for (let i = n; i < l.length; i++) l[i].d = 1e9; l.sort((a, b) => a.d - b.d);
    for (let i = 0; i < this.N; i++) { const q = l[i], b = u.uB.value[i]; if (!q || q.d > 1e8) { u.uS.value[i].set(-1, -1); continue; } const s = Math.sin(q.h), c = -Math.cos(q.h); b.set(q.x, q.z, s, c); u.uS.value[i].set((q.t ? q.t.L : 4.6) / 2 + .2, (q.t ? q.t.W : 1.9) / 2 + .18); u.uV.value[i].set(vx - s * q.v, this.vel.y, vz - c * q.v).multiplyScalar(T).applyQuaternion(antes); }
  }
  render(R, sobra, cena) { const b = this.bloom; this.uniforms.uBri.value = +!!(b && b.enabled); if (b) this.uniforms.tBri.value = b.renderTargetsHorizontal[0].texture;
    if (this.anota && this.uniforms.uLiga.value) { const u = this.uniforms; u.tV.value = null; this._fsQuad.material = this.anota; R.setRenderTarget(sobra); this._fsQuad.render(R); u.tV.value = sobra.texture; this._fsQuad.material = this.material; }
    super.render(R, sobra, cena); }
}
const M4 = new THREE.Matrix4(), N4 = new THREE.Matrix4();
