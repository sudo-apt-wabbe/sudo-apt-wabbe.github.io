// Efeitos desenhados por cima do mundo realista: fumaça, faíscas, fogo, poeira, água, marcas, chuva, brilho das luzes e reflexo no molhado.
// Cinco desenhos no máximo: fumaça e brilhos (a mesma lista de partículas), marcas, luzes e chuva. Parado no seco e de dia: nenhum.
import * as THREE from "three";
import { hash } from "./geo.js";

// faísca da derrapagem: azul, laranja, rosa
const NIVEIS = [0x46a8ff, 0xff8a1f, 0xff3fc8].map((c) => new THREE.Color(c).multiplyScalar(5));
const T = { fumaca: 0, poeira: 1, agua: 2, faisca: 3, gota: 4, chama: 5, rastro: 6, clarao: 7, estalo: 8, linha: 9, onda: 10 };
const QUAL = { leve: { n: 40, marcas: 64, chuva: 0, luzes: 80, taxa: .4 }, media: { n: 150, marcas: 256, chuva: 420, luzes: 170, taxa: .75 }, alta: { n: 400, marcas: 512, chuva: 900, luzes: 260, taxa: 1 } };
const RU = `float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec2 perto(vec2 p){return mod(p+2500.,5000.)-2500.;}`;
const SAIDA = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); return g; };
const PRE = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const VP = `attribute vec4 aP,aV,aD,aC;varying vec2 v;varying vec4 c,d;varying vec3 z;varying float e;uniform vec2 uOff;uniform float uT,uAsp,uNoite;${RU}
// queda com quique calculada na hora: a CPU só diz onde e quando nasceu
vec3 voo(vec3 p,vec3 u,float t){float y=max(p.y,.02),w=u.y,r=t;float a=1.;for(int i=0;i<3;i++){float q=(w+sqrt(w*w+19.6*y))/9.8;if(r<q)break;r-=q;w=(9.8*q-w)*.42;y=.02;a*=.72;}float s=(1.-exp(-t*1.1))/1.1;return vec3(p.x+u.x*s,max(.02,y+w*r-4.9*r*r),p.z+u.z*s);}
void main(){float t=uT-aP.w,k=t/aV.w,tp=aD.x;v=position.xy;c=aC;d=vec4(tp,k,aD.z,aD.w);z=vec3(0.);e=1.;if(t<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 p=vec3(aP.xyz);p.xz=tp>4.5&&tp<6.5?p.xz:perto(p.xz-uOff);float q12=floor(t*12.)/12.;
 if(tp<2.5){ // bolas de fumaça, poeira e água: andam liso, crescem aos passos
  float kq=clamp(q12/aV.w,0.,1.),s=aD.y*(tp>1.5?.7+.6*sqrt(kq):.38+.92*pow(kq,.55)),f=tp>1.5?2.2:3.;p+=aV.xyz*(1.-exp(-t*f))/f;if(tp>1.5)p.y-=2.6*t*t;p.y=max(p.y,s*(tp>1.5?.6:.42));vec4 m=viewMatrix*vec4(p,1.);
  float g=tp>1.5?(aD.z-.5)*.7:aD.z*6.283,cs=cos(g),sn=sin(g);v*=1.12;c.a=min(aC.a,smoothstep(tp>1.5?2.:3.,tp>1.5?4.:5.2,-m.z));if(tp<1.5)s=min(s,-m.z*.13);z=vec3(m.z,s,0.);m.xy+=mat2(cs,sn,-sn,cs)*(tp>1.5?v*vec2(1.3,.6):v)*s;gl_Position=projectionMatrix*m;e=g;return;}
 if(tp<4.5){ // traços esticados pela velocidade
  vec3 a=voo(p,aV.xyz,t),b=voo(p,aV.xyz,max(0.,t-(tp<3.5?.045:.028)));vec4 A=viewMatrix*vec4(a,1.),B=viewMatrix*vec4(b,1.);vec2 l=A.xy-B.xy;float n=length(l);vec2 u=n>1e-4?l/n:vec2(0.,1.);float w=aD.y*max(1.,-A.z*.11)*(tp<3.5?1.-k*.55:1.);vec4 m=mix(B,A,v.y*.5+.5);m.xy+=vec2(-u.y,u.x)*v.x*w+u*v.y*w;gl_Position=projectionMatrix*m;return;}
 if(tp<6.5){ // presos ao carro: chama e rastro das lanternas
  vec4 A=viewMatrix*vec4(p,1.),B=viewMatrix*vec4(p+aV.xyz,1.);vec2 l=B.xy-A.xy;float n=length(l);vec2 u=n>1e-4?l/n:vec2(0.,-1.);float w=aD.y;vec4 m=mix(A,B,v.y*.5+.5);float g=tp<5.5?w*2.2:w;m.xy+=vec2(-u.y,u.x)*v.x*g+u*v.y*(tp<5.5?w*2.2:w*.3);z.y=n/w;gl_Position=projectionMatrix*m;return;}
 if(tp>8.5&&tp<9.5){ // traços de velocidade, direto na beirada da tela
  float a=aP.x,r=mix(aP.y,aP.z,v.y*.5+.5)+k*.35;vec2 u=vec2(cos(a),sin(a)),o=u*r;o+=vec2(-u.y,u.x)*v.x*aD.y*(.05+v.y*.5+.5);gl_Position=vec4(o,0.,1.);return;}
 p+=aV.xyz*t;vec4 m=viewMatrix*vec4(p,1.);if(tp>9.5){float s=aD.y*(.25+1.*sqrt(k));m=viewMatrix*vec4(p+vec3(v.x,0.,v.y)*s,1.);gl_Position=projectionMatrix*m;return;}
 float s=aD.y*(tp<7.5?1.-.5*k:.55+.45*min(1.,floor(t*24.)/3.));float g=tp<7.5?0.:aD.z*.7-.35;m.xy+=mat2(cos(g),sin(g),-sin(g),cos(g))*v*s;m.z+=tp<7.5?.5:1.5;gl_Position=projectionMatrix*m;}`;

const FP = `varying vec2 v;varying vec4 c,d;varying vec3 z;varying float e;uniform float uT,uNoite,uReal;uniform vec3 uLuz,uTom;uniform mat4 projectionMatrix;${RU}
void main(){float tp=d.x,k=d.y,sd=d.z;vec3 o=vec3(0.);float al=0.;
 #ifdef FUMO
 {gl_FragDepth=gl_FragCoord.z;
  float t12=floor(uT*12.)+sd*50.,melhor=-9.,rr=1.;vec2 cc=vec2(0.);float px=length(fwidth(v))*.75,bor=9.;
  // cada nuvem é um cacho de bolas; a que está mais na frente manda na luz e na profundidade
  vec2 vt=v+(vec2(vn(v*2.7+sd*61.+t12*.09),vn(v*2.7+sd*83.-t12*.09))-.5)*.12;for(int i=0;i<9;i++){bool ce=i==8;float a=float(i)*.7854+sd*9.,g=h1(vec2(float(i),sd*91.));vec2 q=ce?vec2(0.):vec2(cos(a),sin(a))*(.4+.26*g);float r=ce?.6:.24+.15*fract(g*7.3)+.018*sin(t12*2.1+a*3.);vec2 l=vt-q;float m=r*r-dot(l,l);bor=min(bor,length(l)-r);if(m>0.){float hh=sqrt(m)+(ce?.0:.05*fract(g*13.));if(hh>melhor){melhor=hh;cc=l/r;rr=r;}}}
  if(uReal>.5){float dn=smoothstep(.12,-.75,bor+(vn(v*2.3+sd*40.)-.5)*.55)*(1.-k)*(1.-k)*smoothstep(0.,.08,k);al=dn*(tp>1.5?.3:.42)*c.a;vec3 n=normalize(vec3(v,.9));o=mix(tp<.5?vec3(.82):c.rgb,vec3(1.),.1)*uTom*(.62+.38*dot(n,uLuz))*al;if(al<.004)discard;}
  else{
   if(melhor<-8.)discard;float ru=vn(v*2.6+sd*37.+floor(t12/2.)*.13)*.65+vn(v*6.1+sd*11.)*.35,some=smoothstep(tp>1.5?-.1:.34,1.,k)*.92,f=ru-some;f=min(f,ru+.35-(1.-c.a)*1.35);if(f<0.)discard;
   vec2 n2=cc;float nz=sqrt(max(0.,1.-dot(n2,n2)));float cs=cos(e),sn=sin(e);vec3 n=vec3(mat2(cs,sn,-sn,cs)*n2,nz);float li=dot(n,uLuz)+(vn(v*3.4+sd*17.)-.5)*.16;
   float fio=max(px*1.5,.028),tinta=max(smoothstep(-fio-px,-fio,bor),smoothstep(.05,.03,f)*step(.02,some));
   vec3 cl=mix(c.rgb,vec3(1.),tp<.5?.86:tp>1.5?.8:.42),me=mix(c.rgb,vec3(.86,.85,.95),tp<.5?.6:tp>1.5?.5:.08),es=tp<.5?mix(c.rgb,vec3(.34,.33,.46),.5)*.8:c.rgb*(tp>1.5?.85:.5);
   float aa=.04;o=mix(es,me,smoothstep(.12-aa,.12+aa,li));o=mix(o,cl,smoothstep(.56-aa,.56+aa,li));o*=uTom;o=mix(o,c.rgb*uTom*(tp>.5?.3:.09)+vec3(.004,.003,.008),tinta*(tp>1.5?0.:tp>.5?.7:.92));
   al=(tp<.5?.9:tp<1.5?.72:.4*(1.-k*.6))*smoothstep(0.,-px*1.2,bor);o*=al;float zv=z.x+max(0.,melhor)*z.y*.8;gl_FragDepth=clamp(.5+.5*(projectionMatrix[2][2]*zv+projectionMatrix[3][2])/-zv,0.,1.);}
 }
 #else
 if(tp<2.5){ // respingo do pneu no molhado: véu baixo de gotinhas, sem contorno
  float g=vn(v*vec2(2.6,3.4)+sd*40.)*.6+vn(v*vec2(6.,9.)+sd*90.)*.4;al=smoothstep(1.,.1,length(v))*smoothstep(.15+.35*k,.95,g)*.5*(1.-k)*c.a;o=mix(c.rgb,vec3(1.),.35)*uTom*al;if(al<.004)discard;
 }else if(tp<3.5){ // faísca: branca, amarela, laranja, vermelha
  float w=abs(v.x),y=v.y*.5+.5,f=smoothstep(1.,.35,w/max(.08,pow(max(0.,y),.7)))*smoothstep(1.,.93,y);vec3 q=k<.3?mix(vec3(7.,6.4,5.),vec3(6.,3.4,.8),k/.3):mix(vec3(6.,3.,.55),vec3(2.2,.35,.05),(k-.3)/.7);if(d.w>.5)q=c.rgb;o=q*f*c.a*(1.-.6*uNoite);al=f*.6;if(f<.01)discard;
 }else if(tp<4.5){float f=smoothstep(1.,.5,length(v*vec2(1.,.95)));al=f*.8*(1.-k)*c.a;o=mix(vec3(.75,.86,.95),vec3(1.),.4)*uTom*al;if(al<.01)discard;
 }else if(tp<5.5){ // chama: y de 0 (cano) a 1 (ponta), em 12 desenhos por segundo
  float t=floor(uT*12.);vec2 q=vec2(v.x*2.2,v.y*(z.y*.5+2.2));float L=z.y*.5;float yb=q.y+L,s=clamp(yb/max(2.*L,2.1),0.,1.);float lin=(vn(vec2(q.x*2.2+sd*9.,q.y*1.5-t*1.9))-.5);float ang=atan(q.x,q.y+L);float pet=vn(vec2(ang*2.6+sd*7.,t*1.7+sd*3.));
  float R=mix(.92,.2,pow(s,.85))+lin*.45*(.35+s)+(pet-.5)*.5;float D=length(vec2(q.x,yb-clamp(yb,0.,2.*L)))/max(R,.06);float f=c.a;D/=max(f,.05);
  if(uReal>.5){float a=smoothstep(1.2,.0,D);o=mix(vec3(1.6,.35,.05),vec3(3.,2.2,1.6),a*a)*a*a*1.6;al=0.;if(a<.02)discard;}
  else{if(D>1.)discard;float aa=fwidth(D)+.01;o=vec3(.1,.004,.02);o=mix(o,vec3(1.15,.1,.02),smoothstep(.88+aa,.88-aa,D));o=mix(o,vec3(1.7,.5,.03),smoothstep(.7+aa,.7-aa,D));o=mix(o,vec3(2.,1.25,.2),smoothstep(.48+aa,.48-aa,D));o=mix(o,vec3(2.1,2.,1.7),smoothstep(.27+aa,.27-aa,D));al=.95;o*=al;}o*=1.-.35*uNoite;
 }else if(tp<6.5){float y=v.y*.5+.5,f=exp(-v.x*v.x*7.)*pow(max(0.,1.-y),1.6)*smoothstep(0.,.06,y);o=c.rgb*f*c.a;al=0.;if(f<.01)discard;
 }else if(tp<7.5){float r=length(v),a=max(0.,1.-r),an=atan(v.y,v.x),ra=max(0.,1.-r/(.35+.65*pow(vn(vec2(an*3.2+sd*20.,floor(uT*16.))),1.5)));o=c.rgb*(a*a*a*.8+smoothstep(.0,.16,ra)*1.1*(1.-uReal)+smoothstep(.16,.0,r)*2.)*c.a*(1.-k)*(.3-.2*uNoite);al=0.;if(a<.01)discard;
 }else if(tp<8.5){ // estalo desenhado: estrela torta com contorno
  float a=atan(v.y,v.x),n=9.,i=floor(a/6.2832*n+.5),l=abs(fract(a/6.2832*n+.5)-.5)*2.,R=mix(.98-.3*h1(vec2(i,sd*9.)),.44,pow(l,.75)),r=length(v)/R,fu=smoothstep(.45,1.,k);if(r>1.||r<fu)discard;float aa=fwidth(r)*.8;o=mix(c.rgb*1.05,vec3(1.05,1.,.8),smoothstep(.5+aa,.5-aa,r));o=mix(o,vec3(.012,.008,.02),max(smoothstep(.8-aa,.8+aa,r),step(.01,fu)*smoothstep(fu+.1+aa,fu+.1-aa,r)));al=c.a*smoothstep(1.,1.-aa*2.,r);o*=al;
 }else if(tp<9.5){float y=v.y*.5+.5;al=smoothstep(1.,.6,abs(v.x))*smoothstep(0.,.16,y)*c.a*(1.-k*k);o=c.rgb*al;if(al<.01)discard;
 }else{float r=length(v),an=atan(v.y,v.x),w=.16*(1.-k)*(.5+vn(vec2(an*3.,sd*30.))),f=smoothstep(w,w*.5,abs(r-.82));al=f*c.a*(1.-k);o=c.rgb*al;if(al<.01)discard;}
 #endif
 gl_FragColor=vec4(o,al);${SAIDA}}`;

const VM = `attribute vec4 aM;attribute vec2 aN;varying vec4 m;varying float a;uniform vec2 uOff;uniform float uT;${RU}void main(){vec4 p=viewMatrix*vec4(vec3(perto(aM.xy-uOff),.0).xzy+vec3(0.,.012,0.),1.);m=aM;a=aN.y*smoothstep(22.,14.,uT-aN.x)*smoothstep(75.,35.,-p.z);gl_Position=a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*p;}`;
const FM = `varying vec4 m;varying float a;uniform float uReal;${RU}void main(){float u=m.z,s=m.w,b=1.-uReal,n=vn(vec2(u*3.,s*2.2)),bo=.86-b*.26*vn(vec2(sign(u)*7.,s*3.1)),f=smoothstep(1.,bo,abs(u));f*=mix(1.,.62+.38*smoothstep(.12,.3,abs(fract(u*2.)-.5)),.8);f*=.62+.38*n;f*=1.-b*.55*smoothstep(.66,.74,vn(vec2(u*7.,s*.7)));gl_FragColor=vec4(vec3(1.-a*.62*f),1.);}`;

// brilho em volta de cada luz e, no molhado, o rastro dela no chão: o mesmo desenho faz os dois
const VL = `attribute vec4 aP,aC,aD;varying vec2 v;varying vec4 c;varying vec4 q;uniform float uMol,uNoite,uF;${RU}uniform vec2 uOff;
void main(){v=position.xy;vec3 p=aP.xyz;vec3 o=cameraPosition-p;float D=length(o),f=aD.w<.5?1.:smoothstep(-.05,.6,dot(o/D,vec3(aD.x,0.,aD.y))),nb=exp(-uF*uF*D*D);c=vec4(aC.rgb*aC.a*f*nb,0.);q=vec4(aD.z,D,0.,0.);
 if(aD.z<.5){vec4 m=viewMatrix*vec4(p,1.);m.xy+=v*aP.w*(1.+D*.02);m.z+=.25;gl_Position=f<.01||uNoite<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;c.rgb*=uNoite;return;}
 vec2 g=p.xz-cameraPosition.xz;float L=length(g);vec2 u=g/max(L,.01);float hc=cameraPosition.y,G=L*hc/(hc+p.y),a=G*.42,b=min(L*.985,G*1.5+1.);float s=mix(a,b,v.y*.5+.5),w=(.16+aP.w*.42)*(.55+s*.02);vec2 x=cameraPosition.xz+u*s+vec2(-u.y,u.x)*v.x*w*1.6;q.zw=x+uOff;c.a=log(s/G);c.rgb*=uMol*mix(.35,1.,uNoite)*(.35+.65*smoothstep(4.,40.,L));gl_Position=f<.01||uMol<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(x.x,.02,x.y,1.);}`;
const FL = `varying vec2 v;varying vec4 c;varying vec4 q;uniform float uReal;${RU}void main(){vec3 o;if(q.x<.5){float r=length(v),a=max(0.,1.-r);float cr=max(0.,1.-abs(v.x))*smoothstep(.035,.0,abs(v.y))+.55*max(0.,1.-abs(v.y)*1.9)*smoothstep(.028,.0,abs(v.x));o=c.rgb*(a*a*a*.55+a*a*a*a*a*a*1.2+cr*cr*.5*(1.-uReal*.6)+smoothstep(.13,.04,r)*1.8);}
 else{float po=smoothstep(.42,.62,vn(q.zw*.42)*.65+vn(q.zw*1.7)*.35),on=(vn(q.zw*vec2(5.,5.))-.5)*mix(.7,.16,po),x=v.x*1.6+on;float s=c.a,y=exp(-s*s*(s<0.?9.:14.))*smoothstep(1.,.75,abs(v.y));float f=exp(-x*x*mix(3.2,7.,po))*y*mix(.35,1.15,po);f*=.72+.28*vn(vec2(q.z+q.w,q.w-q.z)*7.);o=c.rgb*f*.6;}
 if(max(o.r,max(o.g,o.b))<.002)discard;gl_FragColor=vec4(o,0.);${SAIDA}}`;

const VC = `attribute vec4 aS;varying vec2 v;varying vec2 c;uniform vec3 uCam,uVel;uniform float uT,uChuva;uniform vec2 uOff;${RU}
void main(){v=position.xy;c=vec2(1.,0.);if(aS.w>uChuva){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(fract(aS.w*97.)<.22){ // pingo batendo no chão
  float t=uT*2.3+aS.x*7.,n=floor(t),k=fract(t);vec2 g=uCam.xz+(vec2(h1(vec2(n,aS.y*99.)),h1(vec2(n+31.,aS.z*99.)))-.5)*34.;vec4 m=viewMatrix*vec4(g.x+v.x*(.03+.13*k),.02,g.y+v.y*(.03+.13*k),1.);c=vec2((1.-k)*.34*smoothstep(1.5,4.,-m.z)*smoothstep(24.,9.,-m.z),1.);gl_Position=projectionMatrix*m;return;}
 vec3 B=vec3(20.,10.,20.),w=vec3(1.4,-11.,.8);vec3 p=uCam+(fract(aS.xyz+(w*uT-vec3(uCam.x+uOff.x,uCam.y,uCam.z+uOff.y))/B)-.5)*B;vec3 r=(w-uVel*.75)*.036;vec4 A=viewMatrix*vec4(p,1.),D=viewMatrix*vec4(p+r,1.);vec2 l=normalize(D.xy-A.xy+vec2(1e-4,0.));float de=-A.z;c.x=.7*smoothstep(2.4,4.,min(de,-D.z))*smoothstep(10.,7.,de)*step(0.,p.y);vec4 m=mix(A,D,v.y*.5+.5);m.xy+=vec2(-l.y,l.x)*v.x*.0065*max(1.,de*.24);gl_Position=c.x<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;}`;
const FC = `varying vec2 v;varying vec2 c;uniform vec3 uTom;void main(){float a;if(c.y>.5){float r=length(v);a=smoothstep(.3,.1,abs(r-.78)*1.6)*c.x;}else a=smoothstep(1.,.3,abs(v.x))*(1.-abs(v.y))*c.x;if(a<.004)discard;gl_FragColor=vec4(vec3(.8,.88,.96)*uTom*a,a);${SAIDA}}`;

export class Efeitos {
  // off: metros andados (U.off do mundo.js, volta a cada 5.000); modo: "desenhados", "realistas" ou "desligados"
  constructor(cena, qual, U, neblina, modo = "desenhados") { const Q = this.Q = QUAL[qual], u = this.u = { uOff: U.off, uNoite: U.noite, uMol: U.molhado, uF: neblina, uT: { value: 0 }, uAsp: { value: 1 }, uReal: { value: 0 }, uLuz: { value: new THREE.Vector3(.4, .8, .45) }, uTom: { value: new THREE.Color(1, 1, 1) }, uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uChuva: { value: 0 } };
    this.leve = qual === "leve"; this.ac = {}; this.ate = 0; this.t = 0; this.passo = 0;
    const malha = (g, v, f, ordem, o) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: v, fragmentShader: f, depthWrite: false, ...o })); m.frustumCulled = false; m.renderOrder = ordem; m.visible = false; cena.add(m); return m; };
    // partículas: primeiro o que tapa (fumaça), depois o que brilha, no fim 4 vagas presas ao carro
    const b = this.b = new THREE.InstancedInterleavedBuffer(new Float32Array(Q.n * 16), 16).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < Q.n; i++) b.array[i * 16 + 3] = -1e3, b.array[i * 16 + 7] = 1; this.nf = Math.floor(Q.n * .45); this.cf = 0; this.cb = this.nf; this.fim = Q.n - 4;
    const parte = (de, ate, o) => { const g = quad(); ["aP", "aV", "aD", "aC"].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, de * 16 + i * 4))); g.instanceCount = ate - de; return malha(g, VP, FP, de ? 8.1 : 8, { ...PRE, side: 2, ...o }); };
    this.fu = parte(0, this.nf, { depthWrite: true, defines: { FUMO: 1 } }); this.br = parte(this.nf, Q.n); this.ate2 = 0; // a fumaça grava profundidade: bolas que se cruzam viram uma nuvem só, com um contorno só
    // marcas de pneu: multiplicam o chão já pintado, como as sombras de contato
    { const n = Q.marcas * 2, q = new THREE.BufferGeometry(), ix = []; this.mM = new THREE.BufferAttribute(new Float32Array(n * 16), 4).setUsage(THREE.DynamicDrawUsage); this.mN = new THREE.BufferAttribute(new Float32Array(n * 8).fill(-1e3), 2).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); q.setAttribute("position", this.mM); q.setAttribute("aM", this.mM); q.setAttribute("aN", this.mN); q.setIndex(ix); this.nm = n; this.cm = 0; this.ult = [null, null]; this.marcaAte = 0;
      this.ma = malha(q, VM, FM, 6.6, { side: 2, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, toneMapped: false }); }
    { const n = Q.luzes * 2, q = quad(); this.lz = ["aP", "aC", "aD"].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, a); return a; }); q.instanceCount = 0; this.lu = malha(q, VL, FL, 7.2, { ...PRE, side: 2 }); }
    if (Q.chuva) { const a = new Float32Array(Q.chuva * 4), q = quad(); for (let i = 0; i < a.length; i++) a[i] = Math.random(); q.setAttribute("aS", new THREE.InstancedBufferAttribute(a, 4)); this.ch = malha(q, VC, FC, 9, { ...PRE, side: 2 }); this.ch.layers.set(1); } // camada 1: a câmera principal vê, o retrovisor não
    this.muda(modo); }
  muda(modo) { this.modo = modo; this.liga = modo !== "desligados"; this.u.uReal.value = modo === "realistas" ? 1 : 0; this.fu.material.depthWrite = modo !== "realistas"; if (!this.liga) this.limpa(); }
  limpa() { for (let i = 0; i < this.Q.n; i++) this.b.array[i * 16 + 3] = -1e3; this.b.needsUpdate = true; this.mN.array.fill(-1e3); this.mN.clearUpdateRanges(); this.mN.needsUpdate = true; this.ult = [null, null]; this.ate = this.ate2 = this.marcaAte = 0; }
  // x, y, z em metros a partir do jogador
  solta(tipo, x, y, z, vx, vy, vz, vida, tam, cor, forca = 1, extra = 0) { const t = T[tipo], fu = t < 1.5, i = fu ? this.cf : this.cb; if (fu) this.cf = (i + 1) % this.nf; else this.cb = i + 1 >= this.fim ? this.nf : i + 1; const o = this.u.uOff.value, p = t === 9; this.b.array.set([p ? x : x + o.x, y, p ? z : z + o.y, this.t, vx, vy, vz, vida, t, tam, Math.random(), extra, cor.r, cor.g, cor.b, forca], i * 16); this.sujo = true; if (fu) this.ate = Math.max(this.ate, this.t + vida); else this.ate2 = Math.max(this.ate2, this.t + vida); }
  preso(i, tipo, x, y, z, vx, vy, vz, tam, cor, forca) { this.b.array.set([x, y, z, this.t, vx, vy, vz, .2, T[tipo], tam, .13 + i * .21, 0, cor.r, cor.g, cor.b, forca], (this.fim + i) * 16); this.sujo = true; this.ate2 = Math.max(this.ate2, this.t + .1); }
  // quantas soltar neste passo, sem depender do FPS
  conta(n, porSeg, dt) { const v = (this.ac[n] || 0) + porSeg * this.Q.taxa * dt, q = Math.floor(v); this.ac[n] = v - q; return q; }
  marca(i, x, z, h, larg, forca) { const o = this.u.uOff.value, X = x + o.x, Z = z + o.y, u = this.ult[i], cx = Math.cos(h) * larg / 2, cz = Math.sin(h) * larg / 2, d = u && Math.hypot(X - u.x, Z - u.z); if (u && d < .35) return; const e = { x: X, z: Z, p: [X - cx, Z - cz, X + cx, Z + cz], s: u ? u.s + d : Math.random() * 90, f: u ? forca : 0 }; this.ult[i] = e; if (!u || d > 4) return; const k = this.cm; this.cm = (k + 1) % this.nm; const a = this.mM.array, b = this.mN.array; a.set([u.p[0], u.p[1], -1, u.s, u.p[2], u.p[3], 1, u.s, e.p[0], e.p[1], -1, e.s, e.p[2], e.p[3], 1, e.s], k * 16); b.set([this.t, u.f, this.t, u.f, this.t, e.f, this.t, e.f], k * 8); this.mM.addUpdateRange(k * 16, 16); this.mN.addUpdateRange(k * 8, 8); this.mM.needsUpdate = this.mN.needsUpdate = true; this.marcaAte = this.t + 22; }
  zeraLuzes() { this.nl = 0; }
  // dx, dz: pra onde a luz aponta (sem direção: acende pra todo lado)
  luz(x, y, z, cor, tam, forca = 1, dx = 0, dz = 0, reflexo = true) { if (x * dx + z * dz > 8) return; const n = this.Q.luzes * 2, [P, C, D] = this.lz, tem = dx || dz ? 1 : 0; for (let r = 0; r < 2; r++) { if (r && (!reflexo || this.leve || this.u.uMol.value < .02) || this.nl >= n) return; const i = this.nl++; P.setXYZW(i, x, y, z, tam); C.setXYZW(i, cor.r, cor.g, cor.b, forca); D.setXYZW(i, dx, dz, r, tem); } }
  // c: { h, ang, v, derrapa 0..1, terra 0..1, raspa -1|0|1, turbo, cor, moto } do veículo do jogador, sempre no centro
  jogador(c, dt) { if (!this.liga) return; const s = Math.sin(c.h), k = Math.cos(c.h), R = Math.random, W = (x, z) => [x * k - z * s, x * s + z * k], vx = Math.sin(c.ang) * c.v, vz = -Math.cos(c.ang) * c.v, va = Math.abs(c.v), mol = this.u.uMol.value, M = c.moto ? { r: 0, zr: .69, zt: 1.05, xl: 0, yl: .8, zl: .95, xe: .16, ye: .4, lat: .42 } : { r: .97, zr: 1.32, zt: 1.98, xl: .52, yl: 1.12, zl: 1.68, xe: .42, ye: .42, lat: 1.16 }, r = () => R() - .5, lado = c.moto ? [0] : [-1, 1], re = this.u.uReal.value > .5;
    const cor = this.cor || (this.cor = { p: new THREE.Color(), t: new THREE.Color(.62, .36, .19), a: new THREE.Color(.62, .74, .84), b: new THREE.Color(1, 1, 1), l: new THREE.Color(5, 2.6, .9), r: new THREE.Color(3.4, .12, .05) }); cor.p.set(c.cor);
    const der = c.derrapa * (1 - mol * .75) * (1 - c.terra);
    if (der > .15) for (let n = this.conta("f", 44 * der, dt); n-- > 0;) { const l = lado[Math.floor(R() * lado.length)], [x, z] = W(l * M.r + r() * .25, M.zr + .2 + R() * .4); this.solta("fumaca", x, .22 + R() * .15, z, vx * (.42 + R() * .2) + r() * 1.5 + k * l * 1.3, .5 + R() * .6, vz * (.42 + R() * .2) + r() * 1.5 + s * l * 1.3, .75 + R() * .5, .5 + R() * .42, cor.p); }
    if (c.nivel) for (let n = this.conta("d", 130, dt); n-- > 0;) { const l = lado[Math.floor(R() * lado.length)], [x, z] = W(l * M.r, M.zr + .3); this.solta("faisca", x, .08, z, vx * .7 + r() * 5, 1 + R() * 3.2, vz * .7 + r() * 5, .3 + R() * .35, .045, NIVEIS[c.nivel - 1], 1, 1); }
    if (c.terra > .4 && va > 4) for (let n = this.conta("t", Math.min(62, 10 + va * 2.4), dt); n-- > 0;) { const l = lado[Math.floor(R() * lado.length)], [x, z] = W(l * M.r + r() * .3, M.zr + .2 + R() * .5); this.solta("poeira", x, .15, z, vx * (.3 + R() * .25) + r() * 2 + k * l, .7 + R() * 1.2, vz * (.3 + R() * .25) + r() * 2 + s * l, .6 + R() * .55, .5 + R() * .5, cor.t); if (R() < .35) this.solta("gota", x, .1, z, vx * .5 + r() * 5, 1.5 + R() * 3, vz * .5 + r() * 5, .6, .016, cor.t, .8); }
    if (mol > .4 && va > 9 && c.terra < .4) for (let n = this.conta("a", Math.min(44, va * 1.7), dt); n-- > 0;) { const l = lado[Math.floor(R() * lado.length)], [x, z] = W(l * M.r, M.zr + .3 + R() * .4), q = k * l, w = s * l, f = 1 + R() * 2.2; this.solta("agua", x, .12, z, vx * (.45 + R() * .2) + q * f, .5 + R() * .6, vz * (.45 + R() * .2) + w * f, .26 + R() * .2, .2 + R() * .18, cor.a); for (let j = 0; j < 3; j++) this.solta("gota", x, .06, z, vx * (.6 + R() * .3) + q * f * 1.8 + r() * 2, .5 + R() * 1.3, vz * (.6 + R() * .3) + w * f * 1.8 + r() * 2, .32, .006 + R() * .006, cor.a, .5); }
    // marcas: só em asfalto seco
    lado.forEach((l, i) => { if (der > .2 && va > 2) { const [x, z] = W(l * M.r, M.zr); this.marca(i, x, z, c.ang, .21, Math.min(1, der * 1.1)); } else this.ult[i] = null; });
    if (c.raspa && va > 3) { const l = c.raspa, [x, z] = W(l * M.lat, 0), nx = -k * l, nz = -s * l; for (let n = this.conta("s", 60 + va * 5, dt); n-- > 0;) { const [a, b] = W(l * M.lat, .3 + r() * 2.4), f = .45 + R() * .5, e = R() * R() * 4.5; this.solta("faisca", a, .32 + R() * .3, b, vx * f + nx * e + r() * 1.6, .4 + R() * 4.2, vz * f + nz * e + r() * 1.6, .35 + R() * .6, .011 + R() * .012, cor.b); } if (this.conta("cl", 20, dt)) this.solta("clarao", ...[W(l * (M.lat + .04), .9 + r() * .5)].flatMap(([a, b]) => [a, .5, b]), vx * .97, 0, vz * .97, .08, .3 + R() * .25, cor.l, .55); }
    // turbo: chama nos dois canos, estouro ao ligar, rastro curto das lanternas
    const tb = c.turbo ? 1 : 0; if (tb && !this.tb) { this.tb0 = this.t; const [x, z] = W(0, M.zt + .1); if (!re) this.solta("onda", x, .45, z, vx, 0, vz, .22, 1.5, cor.b, .25); for (const l of [-1, 1]) { const [a, b] = W(l * M.xe, M.zt + .15); this.solta("clarao", a, .34, b, vx, 0, vz, .12, .5, cor.l, .22); for (let j = 0; j < 9 * this.Q.taxa; j++) this.solta("faisca", a, .34, b, vx * .75 + r() * 5, r() * 3 + 1, vz * .75 + r() * 5, .3 + R() * .3, .017, cor.b, .5); } } this.tb = tb;
    if (tb) { const ig = this.t - this.tb0, f = ig < .14 ? 1.45 : .92 + .16 * R(), L = (ig < .14 ? 1.5 : .95) * (.85 + .3 * R()); [-1, 1].forEach((l, i) => { const [x, z] = W(l * M.xe, M.zt), [a, b] = W(0, L); this.preso(i, "chama", x, M.ye, z, a, .16, b, .36, cor.b, f); }); }
    if (tb || !this.leve && this.u.uNoite.value > .3 && va > 14) [-1, 1].forEach((l, i) => { const [x, z] = W(l * M.xl, M.zl), n = Math.min(1.7, va * .04) * (tb ? 1.25 : .7), a = -vx / (va || 1) * n, b = -vz / (va || 1) * n; this.preso(2 + i, "rastro", x, M.yl, z, a, -.05, b, .1, cor.r, tb ? .55 : .25); });
    // traços de velocidade: só nas beiradas, nunca no meio nem embaixo
    const vel = Math.max(tb * .7, Math.min(1, (va - 33) / 20)); if (vel > 0 && !re && !c.dentro) for (let n = this.conta("v", 80 * vel, dt); n-- > 0;) { const e = R() < .5 ? 0 : Math.PI, a = e + (R() - .32) * 1.15 * (e ? -1 : 1), q = .62 + R() * .26; this.solta("linha", a, q, q + .45 + R() * .5, 0, 0, 0, .1 + R() * .12, .012 + R() * .024, cor.b, .95); } }
  // raspada perto (lado -1 ou 1) e medalha (lado 0): estalo desenhado longe da pista
  estalo(c, lado, cor) { if (!this.liga || c.cam1 || this.u.uReal.value > .5) return; const s = Math.sin(c.h), k = Math.cos(c.h), x = lado * 1.45, z = lado ? .4 : 0, vx = Math.sin(c.ang) * c.v, vz = -Math.cos(c.ang) * c.v, K = new THREE.Color(cor); for (const [t, y, f, a] of lado ? [[.52, 1.55, 0, .95]] : [[.5, 1.2, -1.55, .95], [.5, 1.2, 1.55, .95]]) { const u = x + f; this.solta("estalo", u * k - z * s, y, u * s + z * k, vx, .5, vz, .34, t, K, a); } }
  // no fim do passo, com a câmera já no lugar
  atualiza(dt, cam, vel, chuva, sol, claro) { this.t += dt; const u = this.u; if (this.t > 3600) { this.t -= 3600; this.limpa(); } u.uT.value = this.t; u.uAsp.value = cam.aspect; u.uCam.value.copy(cam.position); u.uVel.value.copy(vel); u.uChuva.value = chuva; if (claro != null) u.uTom.value.setRGB(claro.r, claro.g, claro.b);
    // luz do desenho: vem do sol, mas sempre um pouco de cima e de frente pra câmera
    this.aux = this.aux || new THREE.Vector3(); u.uLuz.value.copy(this.aux.copy(sol).transformDirection(cam.matrixWorldInverse)); u.uLuz.value.z = Math.max(.25, u.uLuz.value.z); u.uLuz.value.y = Math.max(.45, u.uLuz.value.y); u.uLuz.value.normalize();
    this.fu.visible = this.liga && this.ate > this.t; this.br.visible = this.liga && this.ate2 > this.t; if (this.sujo) { this.b.needsUpdate = true; this.sujo = false; } this.ma.visible = this.liga && this.marcaAte > this.t; if (this.ch) this.ch.visible = chuva > .02;
    const g = this.lu.geometry; g.instanceCount = this.nl || 0; this.lu.visible = this.nl > 0 && (u.uNoite.value > .05 || u.uMol.value > .05); if (this.lu.visible) for (const a of this.lz) { a.clearUpdateRanges(); a.addUpdateRange(0, this.nl * 4); a.needsUpdate = true; } }
}

// tempo de cada região: ruído que muda devagar no espaço (40 km) e no relógio (15 min). Mesmo lugar e mesma hora dão a mesma chuva pros dois jogadores
export function clima(x, z, ms) { const p = [x / 4e4, z / 4e4, ms / 9e5], i = p.map(Math.floor), f = p.map((v, n) => { v -= i[n]; return v * v * (3 - 2 * v); }); let s = 0; for (let j = 0; j < 8; j++) { const b = [j & 1, j >> 1 & 1, j >> 2]; s += hash(hash(i[0] + b[0], i[1] + b[1]) * 1e9, i[2] + b[2]) * b.reduce((w, v, n) => w * (v ? f[n] : 1 - f[n]), 1); } const r = (a, b) => { const v = Math.min(1, Math.max(0, (s - a) / (b - a))); return v * v * (3 - 2 * v); }; return { chuva: r(.68, .76), nuvem: r(.645, .71) }; }

// asfalto molhado: entra em MAT.rua antes da tinta das faixas, que continua clara
export const MOLHADO = `if(uMolhado>.01&&tp<4.5&&hw<90.){float fu=fbm(q*.19+4.),pc=smoothstep(.52,.62,fu+.1*smoothstep(1.3,.2,hw-abs(u)))*uMolhado*smoothstep(.22,.05,fw);as*=1.-.42*uMolhado;asp=mix(asp,mix(.42,.1,pc),uMolhado);relevo*=1.-.85*max(pc,uMolhado*.4);ds*=1.-.3*pc;}`;
