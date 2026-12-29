// Folhas de textura do cenário (Poly Haven, CC0): duas imagens em camadas pra tudo, então nenhuma chamada a mais. tCor: cor já com a oclusão da própria textura; tRel: relevo x e y, aspereza e oclusão (o leve não tem).
// Cada camada entra dividida pela média dela: de longe o mip vira 1 e sobra a cor de sempre, sem cintilar. Chegam depois que o mapa já apareceu, uma por vez; até lá uTx = 0 e tudo fica liso como era.
import * as THREE from "three";

// ASF trincado, CON concreto, BAR barro, TEL telha, CAL calçada de placa, MAN reboco manchado, MET zinco, DES reboco descascado, GRA grama, PIN reboco pintado, LIS reboco liso, TIJ tijolo antigo
const NC = 12, MEDIA = [[.0803, .0791, .0703], [.2277, .2126, .2013], [.125, .0774, .0372], [.2587, .0723, .0226], [.1765, .1455, .1114], [.6019, .4735, .34], [.4004, .4477, .4247], [.4688, .4056, .3172], [.2402, .1772, .0796], [.3852, .3463, .3319], [.2649, .254, .2431], [.1208, .0752, .0623]];
const vazia = () => { const t = new THREE.DataArrayTexture(new Uint8Array(4).fill(128), 1, 1, 1); t.needsUpdate = true; return t; };
export const TEX = { tCor: { value: vazia() }, tRel: { value: vazia() }, uTx: { value: 0 } };
export const ligaTex = (s) => Object.assign(s.uniforms, TEX);

// q em voltas da textura. A coordenada de altura entra negativa (a imagem cresce pra baixo); em chão, x e z direto
export const TOPO = (leve) => `uniform mediump sampler2DArray tCor;uniform float uTx;${leve ? "" : "uniform mediump sampler2DArray tRel;"}
const vec3 INV[${NC}]=vec3[${NC}](${MEDIA.map((m) => `vec3(${m.map((v) => (1 / v).toFixed(3)).join()})`).join()});
vec3 td(int k,vec2 q){return texture(tCor,vec3(q,float(k))).rgb*INV[k];}
// duas escalas giradas: a repetição de uma não casa com a da outra
vec3 td2(int k,vec2 q){return td(k,q)*mix(vec3(1.),td(k,mat2(.8,.6,-.6,.8)*q*.29+.37),.6);}
${leve ? "vec2 rl(int k,vec2 q,float f,inout float asp){return vec2(0.);}" : "vec2 rl(int k,vec2 q,float f,inout float asp){vec4 r=texture(tRel,vec3(q,float(k)));asp=clamp(asp+(r.b-.8)*.45*uTx,.05,1.);return (r.rg*2.-1.)*f*uTx;}"}
// base da superfície: T deitado, B subindo. Serve pra parede, telhado e laje
void eixos(vec3 n,out vec3 T,out vec3 B){if(abs(n.y)>.93){T=vec3(1.,0.,0.);B=vec3(0.,0.,-1.);}else{T=normalize(vec3(n.z,0.,-n.x));B=cross(n,T);}}
// parede rebocada. q: metros ao longo e altura negativa; v: altura do chão; sd: sorteio da casa; po: 0 bairro rico, 1 pobre
vec2 reboco(inout vec3 c,vec2 q,float v,float sd,float po,inout float asp){
  vec2 p=q+vec2(sd*37.,0.);vec3 f=td(7,p*.34);float lu=dot(f,vec3(.333)),z=vn(p*.42+sd*40.)*.62+vn(p*1.6+sd*9.)*.38;
  float d=po*smoothstep(.6-.16*po,.66-.16*po,z+(.9-lu)*.22+.2*exp(-v*1.6)-.05);
  vec3 a=pow(td(9,p*.4),vec3(1.5));c*=mix(vec3(1.),a,uTx);
  c=mix(c,mix(c,vec3(.5,.45,.38),.68)*f,d*uTx);c*=1.-uTx*(1.-d)*(.06+.5*po)*smoothstep(.72,.42,lu);
  float e=vn(vec2(p.x*2.1,p.y*.2+sd*5.))*.6+vn(vec2(p.x*6.7,p.y*.45))*.4;c*=1.-(.1+.27*po)*smoothstep(.5,.78,e)*uTx;
  float ro=smoothstep(.85,.0,v-.55*vn(vec2(p.x*1.7,sd*9.)))*(.7+.6*vn(p*5.));c=mix(c,c*vec3(.6,.5,.39),clamp(ro*(.25+.5*po),0.,1.)*uTx);
  return ${leve ? "vec2(0.)" : "rl(d>.5?7:9,p*.36,1.4,asp)"};}
`;
export const VN = `float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
// normal do mapa (view) com o relevo por cima
export const RELEVO = "{vec3 nm=normalize((vec4(normal,0.)*viewMatrix).xyz),tT,tB;eixos(nm,tT,tB);normal=normalize(normal+(viewMatrix*vec4(tT*relevo.x+tB*relevo.y,0.)).xyz);}";
// chanfro no sombreado: perto de uma quina viva a normal vira pro lado de fora e a borda fica gasta, um pouco mais clara. f: qualquer valor que chega a 0 na quina e cresce reto; a distância em metros sai da inclinação dele. Some quando a quina fica menor que o pixel
export const QUINA = `float gasta=0.;vec3 quina(vec3 n,float f,float larg){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r=cross(b,n),s=cross(n,a);float k=dot(a,r);if(abs(k)<1e-9)return n;vec3 g=(dFdx(f)*r+dFdy(f)*s)/k;float m=length(g);if(m<1e-4)return n;float px=sqrt(max(dot(a,a),dot(b,b))),w=max(larg,px*1.3),q=smoothstep(w,0.,f/m)*smoothstep(.11,.03,px);gasta=max(gasta,q);return normalize(n-g/m*q*.85);}
`;
export const CHANFRO = { casa: "normal=quina(normal,min(vQ.x,min(vQ.y,vQ.z)),.04);", pred: "if(vaB.y<2.5)normal=quina(normal,min(min(vaF.x,vaB.w-vaF.x),vaB.z-vaF.y),.05);", meio: "normal=quina(normal,abs(mod(vaG.y,10.)-1.),.035);", mur: "normal=quina(normal,min(abs(vaC.y-.86),abs(vaC.y-.42)),.035);", vida: "{float tq=vaV.a*6.375,tb=floor(tq+.5);if(tb<.5||tb>3.5&&tb<4.5)normal=quina(normal,(tq-tb),.04);}" };
export const GASTO = "diffuseColor.rgb*=1.+.3*gasta;";
// pros modelos: distância de cada ponto até as quinas vivas do seu triângulo (até 16 m), num campo a mais. Quina: duas faces que se encontram pra fora, mais de 30 graus. O vértice repete só quando precisa
export function quinas(o) {
  const p = o.attributes.position.array, ix = o.index.array, id = new Map(), nt = ix.length / 3, V = new Int32Array(p.length / 3), N = new Float32Array(nt * 3), A = new Map(), Q = new Float32Array(nt * 3).fill(1); for (let i = 0; i < V.length; i++) { const c = Math.round(p[i * 3] * 500) + "," + Math.round(p[i * 3 + 1] * 500) + "," + Math.round(p[i * 3 + 2] * 500); let v = id.get(c); if (v === undefined) id.set(c, v = id.size); V[i] = v; }
  for (let t = 0; t < nt; t++) { const [a, b, c] = [ix[t * 3] * 3, ix[t * 3 + 1] * 3, ix[t * 3 + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; N.set([x / l, y / l, z / l], t * 3); for (let e = 0; e < 3; e++) { const i = V[ix[t * 3 + e]], j = V[ix[t * 3 + (e + 1) % 3]], k = i < j ? i * 1048576 + j : j * 1048576 + i, q = A.get(k); q ? q.push(t * 3 + e) : A.set(k, [t * 3 + e]); } }
  for (const l of A.values()) if (l.length === 2) { const [s, u] = l, a = (s / 3 | 0) * 3, b = (u / 3 | 0) * 3; if (N[a] * N[b] + N[a + 1] * N[b + 1] + N[a + 2] * N[b + 2] > .866) continue; const i = ix[s] * 3, o2 = ix[b + (u - b + 2) % 3] * 3; if (N[a] * (p[o2] - p[i]) + N[a + 1] * (p[o2 + 1] - p[i + 1]) + N[a + 2] * (p[o2 + 2] - p[i + 2]) > -.004) continue; for (const f of l) { const t = (f / 3 | 0) * 3, m = ix[f] * 3, n = ix[t + (f - t + 1) % 3] * 3, w = ix[t + (f - t + 2) % 3] * 3, ex = p[n] - p[m], ey = p[n + 1] - p[m + 1], ez = p[n + 2] - p[m + 2], q = Math.hypot(ex, ey, ez) || 1, dx = p[w] - p[m], dy = p[w + 1] - p[m + 1], dz = p[w + 2] - p[m + 2], h = Math.hypot(ey * dz - ez * dy, ez * dx - ex * dz, ex * dy - ey * dx) / q; Q[f] = -Math.min(1, h / 16); } }
  const novo = new Map(), de = [], q3 = [], ni = new Uint16Array(ix.length); for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) { const d = [0, 1, 2].map((e) => { const h = Q[t * 3 + e]; return h > 0 ? 65535 : c === (e + 2) % 3 ? Math.round(-h * 65535) : 0; }), i = ix[t * 3 + c], k = i + "," + d.join(); let v = novo.get(k); if (v === undefined) { novo.set(k, v = de.length); de.push(i); q3.push(d[0], d[1], d[2], 0); } ni[t * 3 + c] = v; }
  if (de.length > 65535) return semQuina(o); const g = new THREE.BufferGeometry(); for (const n in o.attributes) { const a = o.attributes[n], s = a.itemSize, v = new a.array.constructor(de.length * s); de.forEach((i, j) => { for (let k = 0; k < s; k++) v[j * s + k] = a.array[i * s + k]; }); g.setAttribute(n, new THREE.BufferAttribute(v, s, a.normalized)); } g.setAttribute("_q", new THREE.BufferAttribute(new Uint16Array(q3), 4, true)); g.setIndex(new THREE.BufferAttribute(ni, 1)); return g; }
export const semQuina = (o) => (o.setAttribute("_q", new THREE.BufferAttribute(new Uint16Array(o.attributes.position.count * 4).fill(65535), 4, true)), o);
const NM = "vec3 nm=normalize((vec4(vNormal,0.)*viewMatrix).xyz),tT,tB;eixos(nm,tT,tB);";

// trechos de cada material de mundo.js: entram depois da cor pronta e antes da luz
export const PELE = {
  chao: "{int k=g.r-g.g+(vn(p*3.)-.5)*.05>.01?2:8;vec3 t=td2(k,p*.43);diffuseColor.rgb*=mix(vec3(1.),t,uTx);brilho=diffuseColor.rgb*LUA;relevo+=rl(k,p*.43,1.,asp)*vec2(1.,-1.);}",
  verde: "{vec2 p=vL.xz;int k=vaT>1.5||g.r-g.g+(vn(p*3.)-.5)*.05>.01?2:8;vec3 t=td2(k,p*.43);diffuseColor.rgb*=mix(vec3(1.),t,uTx);brilho=diffuseColor.rgb*LUA;relevo+=rl(k,p*.43,1.,asp)*vec2(1.,-1.);}",
  // metade das ruas tem placa de concreto lisa, metade bloquete
  calc: "{float bl=step(.52,h21(floor(vL.xz/90.)+3.));vec2 p=bl>.5?vaC.yx*.5:vL.xz*.42;vec3 t=pow(td(bl>.5?4:1,p),vec3(1.35))*mix(vec3(1.),td(5,vL.xz*.13),.3);c*=mix(vec3(1.),t,uTx);relevo+=(bl>.5?vec2(0.):rl(1,p,1.4,asp))*vec2(1.,-1.);}",
  meio: "c*=mix(vec3(1.),pow(td2(1,vec2(vaG.x,vaG.y*.3)*.7),vec3(1.4)),uTx);",
  rua: "if(tp>4.5){as*=mix(vec3(1.),td2(2,q*.4),uTx);relevo+=rl(2,q*.4,1.2,asp)*vec2(1.,-1.);}else{float ve2=smoothstep(.2,.9,vaE.z);vec3 t=pow(td2(1,q*.3),vec3(1.6));t=mix(t,t*td(0,q.yx*.31),.4+.6*ve2);as*=mix(vec3(1.),t,uTx);relevo+=(rl(1,q*.6,1.3,asp))*vec2(1.,-1.);}",
  pred: "{float po=fract(vaB.y)*10.;po=po<.5?1.:po<1.5?.45:.06;if(tp>1.5)po*=.5;vec2 q0=vec2(-u,-v);float fora=1.-max(jan,porta);vec3 c0=c;float a0=asp;vec2 r=vec2(0.);if(tij){c*=mix(vec3(1.),td2(10,q0*.8),uTx);r=rl(10,q0*.8,1.,asp);}else r=reboco(c,q0,v,sd,po,asp);c=mix(c0,c,fora);asp=mix(a0,asp,fora);relevo+=r*fora;}",
  vida: `if(tp<.5||tp>2.5){${NM}vec2 q0=vec2(dot(vL,tT),-dot(vL,tB));float sm=fract(dot(vaV.rgb,vec3(7.1,3.3,5.7)));if(tp<.5&&abs(nm.y)<.6)relevo+=reboco(c,q0,y,sm,.35+.5*sm,asp);else{c*=mix(vec3(1.),tp>4.5?td2(2,vL.xz*.5):tp>3.5?td2(10,q0*.8):tp>2.5?mix(vec3(1.),td(5,q0*.5),.55):td2(1,q0*.6),uTx);if(tp>2.5&&tp<3.5)relevo+=rl(6,q0*.9,1.2,asp);else relevo+=rl(1,q0*.6,1.,asp);}}`,
  mur: "{vec2 q0=vec2(vaC.x,-vaC.y);c*=mix(vec3(1.),pow(td2(1,q0*.5),vec3(1.5))*mix(vec3(1.),td(5,q0*.31),.45),uTx);}",
  telha: "{vec3 nm=normalize(cross(dFdx(vL),dFdy(vL))),tT,tB;if(nm.y<0.)nm=-nm;eixos(nm,tT,tB);vec2 q0=vec2(dot(vL,tT),-dot(vL,tB));if(vaS.y>.5){vec3 t=td(3,q0*.42)/INV[3]*1.25;c=mix(c,t*(.75+.5*n)*mix(vec3(1.),td(7,q0*.11),.45),uTx);relevo=rl(3,q0*.42,1.6,asp);}else if(vaS.y<-.5){c*=mix(vec3(1.),td(5,q0*.27),uTx*.8);relevo=rl(6,q0*.8,2.4,asp);}else{c*=mix(vec3(1.),td2(1,q0*.4)*td(5,q0*.17),uTx);relevo=rl(1,q0*.4,1.2,asp);}}",
};
// modelo de perto das casas (bairros.js): a máscara de pintura do atlas diz o que é parede; vidro, grade e letreiro ficam como estão
export const CASA = `float aspT=roughness;vec2 relevo=vec2(0.);{vec3 nm=normalize(vNl),tT,tB;eixos(nm,tT,tB);vec2 q=vec2(dot(vLoc,tT),-dot(vLoc,tB));float sr=fract(vTinta.a),cl=floor(vTinta.a*.5),po=cl<.5?1.:cl<1.5?.45:.06,pi=clamp((tx.a-.6)/.4,0.,1.);vec3 c=diffuseColor.rgb;
  float azul=smoothstep(.0,.06,tx.b-tx.r),pode=(1.-vDados.z)*step(vDados.y,.01)*(1.-azul*(1.-pi));
  if(pode>.05){vec3 c0=c;if(nm.y>.3){if(tx.r>tx.b*2.&&nm.y<.98){c*=mix(vec3(1.),mix(vec3(1.),td(7,q*.13),.5)*mix(vec3(1.),td(3,q*.42),.8),uTx);relevo=rl(3,q*.42,1.5,aspT);}else{c*=mix(vec3(1.),td2(1,q*.4)*mix(vec3(1.),td(5,q*.17),.7),uTx);relevo=rl(1,q*.4,1.2,aspT);}}
    else if(pi>.4)relevo=reboco(c,q,max(vLoc.y,0.),sr,po,aspT);else{c*=mix(vec3(1.),pow(td2(10,q*.6),vec3(1.4))*mix(vec3(1.),td(5,q*.3+sr*7.),.25+.35*po),uTx);relevo=rl(10,q*.6,1.,aspT);}
    diffuseColor.rgb=mix(c0,c,pode);relevo*=pode;}}`;

// baixa e monta em fatias: uma camada por folga do navegador, e o envio pra placa no fim, uma imagem por quadro
export async function carregaTex(R, leve, pasta = "texturas/") {
  const folga = () => new Promise((f) => self.requestIdleCallback ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 30)), n = leve ? 256 : 512;
  const px = async (nome, l) => { const r = await fetch(pasta + nome + ".webp?v=" + VERSAO); if (!r.ok) throw Error(nome + " " + r.status); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }); await folga(); const c = document.createElement("canvas"); c.width = c.height = l; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, l, l).data; };
  const arr = (d, cor) => { const t = new THREE.DataArrayTexture(d, n, n, NC); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (cor) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(leve ? 2 : 4, R.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };
  try { await new Promise((f) => setTimeout(f, 2200)); const A = new Uint8Array(n * n * 4 * NC), B = leve ? null : new Uint8Array(n * n * 4 * NC);
    for (let i = 0; i < NC; i++) { A.set(await px((leve ? "p" : "c") + i, n), i * n * n * 4); if (!B) continue; const d = await px("r" + i, n * 2); await folga(); let o = i * n * n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (y * n * 2 + x) * 4, b = a + n * n * 8; B[o++] = d[a]; B[o++] = d[a + n * 4]; B[o++] = d[b]; B[o++] = d[b + n * 4]; } }
    const cor = arr(A, true); R.initTexture(cor); await folga(); if (B) { const r = arr(B); R.initTexture(r); await folga(); TEX.tRel.value = r; } TEX.tCor.value = cor; const t0 = performance.now(), sobe = () => { const v = TEX.uTx.value = Math.min(1, (performance.now() - t0) / 900); if (v < 1) requestAnimationFrame(sobe); }; sobe();
  } catch (e) { console.warn("texturas do cenário", e.message); }
}
