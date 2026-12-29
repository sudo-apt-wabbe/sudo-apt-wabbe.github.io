// Sombra do sol com borda que abre com a distância, e o escurecimento dos cantos (oclusão de ambiente). Só na média e na alta.
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

// ---------- sombra ----------
// sol.shadow.radius aqui é quanto a borda abre por metro entre o objeto e onde a sombra cai (sol forte abre pouco, nublado abre mais).
// Primeiro acha a que distância está quem faz a sombra, depois suaviza na medida. As amostras são sempre as mesmas: sem sorteio não há granulado, e como o mapa anda de pixel em pixel a borda não rasteja
export function sombraSuave(sol, qual) {
  const K = THREE.ShaderChunk, alta = qual === "alta"; if (qual === "leve") { K.shadowmap_pars_fragment = K.shadowmap_pars_fragment.replace("interleavedGradientNoise( gl_FragCoord.xy ) * PI2", "0."); return; } // o leve continua com 5 amostras, agora fixas e um pouco mais abertas
  const c = sol.shadow.camera, lado = (c.right - c.left).toFixed(1), fundo = (c.far - c.near).toFixed(1), N = alta ? 24 : 16, n = sol.shadow.mapSize.x;
  // o mapa de sombra guarda também a distância numa imagem comum, que dá pra ler (a de comparação só responde sim ou não)
  const m = sol.shadow.map = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(n, n) });
  m.depthTexture.compareFunction = THREE.LessEqualCompare; m.depthTexture.minFilter = m.depthTexture.magFilter = THREE.LinearFilter; c.updateProjectionMatrix();
  for (const s of ["standard", "physical"]) THREE.ShaderLib[s].uniforms.tDist = { value: { isTexture: true, clone: () => m.texture } }; // todo material iluminado recebe a mesma imagem
  K.shadowmap_pars_fragment = K.shadowmap_pars_fragment.replace("float getShadow(", "#ifdef STANDARD\nuniform sampler2D tDist;\n#endif\nfloat getShadow(").replace(/vec2 texelSize[\s\S]*?\) \* 0\.2;/, `
#ifdef STANDARD
float busca = shadowRadius * 10., soma = 0., nb = 0.;
for ( int i = 0; i < 13; i ++ ) { vec2 o = i > 11 ? vec2( 0. ) : vogelDiskSample( i, 12, 0. ) * busca; float q = textureLod( tDist, shadowCoord.xy + o / ${lado}, 0. ).r, d = ( shadowCoord.z - 1. + q ) * ${fundo}; if ( q < 1. && d > .1 + length( o ) * 1.2 ) { soma += d; nb += 1.; } }
if ( nb < .5 ) { shadow = 0.; for ( int i = 0; i < 5; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 5, 0. ) * 2. / shadowMapSize.x, shadowCoord.z ) ) * .2; }
else if ( nb > 12.5 ) shadow = 0.;
else { vec2 raio = vec2( clamp( soma / nb * shadowRadius, 1.2 * ${lado} / shadowMapSize.x, busca ) / ${lado} ); shadow = 0.; for ( int i = 0; i < ${N}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${N}, 0. ) * raio, shadowCoord.z ) ); shadow /= ${N}.; }
#else
shadow = texture( shadowMap, shadowCoord.xyz );
#endif`);
  // o alfa da cena, que ninguém usava, leva quanto da cor veio da luz ambiente: é essa parte que escurece nos cantos. Sol e faróis contam pouco; lâmpadas e telas, nada
  // abaixo de zero ele diz outra coisa: quanto o ponto acende (-1 = farol, janela, letreiro). É só isso que ganha brilho em volta (imagem.js). Chão iluminado por poste não conta
  K.opaque_fragment = K.opaque_fragment.replace("diffuseColor.a = 1.0;", "#ifdef STANDARD\ndiffuseColor.a = clamp( dot( reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular, vec3( 1. ) ) / max( dot( outgoingLight - .6 * ( reflectedLight.directDiffuse + reflectedLight.directSpecular ), vec3( 1. ) ), 1e-4 ), 0., 1. );\ndiffuseColor.a = mix( diffuseColor.a, - 1., smoothstep( .3, 1.1, max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) ) ) * smoothstep( .95, .7, dot( normal, viewMatrix[ 1 ].xyz ) ) );\n#else\ndiffuseColor.a = - smoothstep( 1., 2.2, max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ) );\n#endif");
}

// ---------- cantos ----------
// Entra no meio do desenho da cena, logo depois da rua e antes do traçado, das manchas, da fumaça, dos vidros e das luzes, que por isso não escurecem.
// `prof` (profundidade, já sem o serrilhado) e LUGAR servem pros próximos efeitos; o chão não grava profundidade, então LUGAR usa o plano y = 0, que é exato
export const LUGAR = `uniform sampler2D tZ;uniform vec2 tg,pf;uniform vec4 cima;
vec3 raio(ivec2 p){return vec3(((vec2(p)+.5)/vec2(textureSize(tZ,0))*2.-1.)*tg,-1.);}
vec3 lugar(ivec2 p){vec3 r=raio(p);float d=texelFetch(tZ,p,0).x,z=d>=1.?1e5:pf.x*pf.y/(pf.y-d*(pf.y-pf.x)),c=dot(r,cima.xyz);return r*(c<0.?min(z,-cima.w/c):z);}
bool chao(ivec2 p,vec3 P){return dot(P,cima.xyz)+cima.w<.004;}`;
const V = "void main(){gl_Position=vec4(position.xy,0.,1.);}", PERTO = "vec3 Q=raio(o*2)*abs(q.y);float w=max(0.,1.-abs(dot(vec3(q.zw,sign(q.y)*sqrt(max(0.,1.-dot(q.zw,q.zw)))),P-Q))/(.04-P.z*.006));";
export class Oclusao {
  constructor(cena, cam, neblina, alta) {
    const alvo = (o) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, ...o });
    this.cam = cam; this.cor = alvo({ depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4) }); this.prof = this.cor.depthTexture; this.a = alvo(); this.b = alvo();
    this.u = { tZ: { value: this.prof }, tCor: { value: this.cor.texture }, tA: { value: null }, tg: { value: new THREE.Vector2() }, pf: { value: new THREE.Vector2(cam.near, cam.far) }, cima: { value: new THREE.Vector4() }, den: neblina };
    const mat = (f, o) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: V, fragmentShader: LUGAR + f, depthTest: false, depthWrite: false, toneMapped: false, ...o }), N = alta ? 16 : 10;
    // 1: em meia resolução, quanto cada ponto está cercado num raio de 1,6 m. Guarda o resultado, a distância e a virada da superfície
    this.m1 = mat(`uniform float den;const float N=${N}.,R=1.6;
void main(){ivec2 T=textureSize(tZ,0)-1,p=min(ivec2(gl_FragCoord.xy)*2,T);vec3 P=lugar(p);float z=-P.z,perde=smoothstep(90.,45.,z)*exp(-den*den*z*z);gl_FragColor=vec4(1.,z,0.,0.);if(perde<=0.)return;
vec3 n;if(chao(p,P))n=cima.xyz;else{ivec2 x=ivec2(1,0),y=ivec2(0,1);vec3 a=lugar(min(p+x,T))-P,b=P-lugar(max(p-x,ivec2(0))),c=lugar(min(p+y,T))-P,d=P-lugar(max(p-y,ivec2(0)));n=normalize(cross(p.x<1||p.x<T.x&&abs(a.z)<abs(b.z)?a:b,p.y<1||p.y<T.y&&abs(c.z)<abs(d.z)?c:d));}
float alt=float(T.y),px=alt*.5/tg.y/z,r=min(R,alt*.16/px),r2=r*r,s=0.;ivec2 g=ivec2(gl_FragCoord.xy)&3;float k=float((g.x*4+g.y)*7&15)/16.,fi=k*6.2832;
for(int i=0;i<${N};i++){float t=(float(i)+.3+.7*k)/N,an=float(i)*2.399963+fi;ivec2 q=p+ivec2(vec2(cos(an),sin(an))*t*r*px);if(q.x<0||q.y<0||q.x>T.x||q.y>T.y)continue;vec3 v=lugar(q)-P;float vv=dot(v,v),f=max(0.,1.-vv/r2);s+=f*f*max(0.,dot(v,n)-.015-z*.0012)/(vv+.01*r2)*t;}
gl_FragColor=vec4(1.-perde*(1.-exp(-s*r*23./N)),n.z<0.?-z:z,n.xy);}`);
    // 2: média de 4 x 4, que desfaz exatamente o desenho das amostras, sem passar de uma superfície pra outra
    this.m2 = mat(`uniform sampler2D tA;void main(){ivec2 c=ivec2(gl_FragCoord.xy),M=textureSize(tA,0)-1;vec4 e=texelFetch(tA,c,0);vec3 P=raio(c*2)*abs(e.y);float s=e.x*1e-3,t=1e-3;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){ivec2 o=clamp(c+ivec2(i,j),ivec2(0),M);vec4 q=texelFetch(tA,o,0);${PERTO}s+=q.x*w;t+=w;}gl_FragColor=vec4(s/t,e.yzw);}`);
    // 3: volta pra resolução cheia e multiplica a cena. O teste de profundidade ao contrário deixa de fora o pedaço de céu dentro do pixel: sem isso os beirais ficavam serrilhados
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`uniform sampler2D tA,tCor;void main(){ivec2 p=ivec2(gl_FragCoord.xy),c=(p-1)/2,M=textureSize(tA,0)-1;vec3 P=lugar(p);float s=0.,t=1e-4;for(int i=0;i<4;i++){ivec2 o=clamp(c+ivec2(i&1,i>>1),ivec2(0),M);vec4 q=texelFetch(tA,o,0);${PERTO}s+=q.x*w;t+=w;}gl_FragColor=vec4(vec3(1.-(1.-(s+1e-4)/t)*max(0.,texelFetch(tCor,p,0).a)),0.);gl_FragDepth=dot(raio(p),cima.xyz)<0.?1.:.999999;}`, { depthTest: true, depthFunc: THREE.GreaterEqualDepth, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquationAlpha: THREE.MinEquation /* o alfa fica só com a parte de quem acende */ }));
    this.q.frustumCulled = false; this.q.renderOrder = 6.3; this.q.layers.set(1); this.q.onBeforeRender = (R) => this.calcula(R); this.t = new FullScreenQuad(); cena.add(this.q);
  }
  tamanho(w, h) { this.cor.setSize(w, h); this.a.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.b.setSize(this.a.width, this.a.height); }
  calcula(R) {
    const { u, t } = this, rt = R.getRenderTarget(); this.copia(R);
    for (const [m, de, pra] of [[this.m1, null, this.a], [this.m2, this.a, this.b]]) { u.tA.value = de && de.texture; t.material = m; R.setRenderTarget(pra); t.render(R); } u.tA.value = this.b.texture; R.setRenderTarget(rt);
  }
  // a fumaça (efeitos.js) também usa, quando os cantos estão desligados
  copia(R) { const { u, cam } = this, rt = R.getRenderTarget(), gl = R.getContext(), e = cam.matrixWorld.elements, h = Math.tan(cam.fov * Math.PI / 360); u.tg.value.set(h * cam.aspect, h); u.cima.value.set(e[1], e[5], e[9], e[13]);
    // copia o que já foi desenhado (cor e profundidade) da tela suavizada pra uma comum, que o shader consegue ler
    R.initRenderTarget(this.cor); R.state.bindFramebuffer(gl.READ_FRAMEBUFFER, R.properties.get(rt).__webglMultisampledFramebuffer); R.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.properties.get(this.cor).__webglFramebuffer); gl.blitFramebuffer(0, 0, rt.width, rt.height, 0, 0, rt.width, rt.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
}
