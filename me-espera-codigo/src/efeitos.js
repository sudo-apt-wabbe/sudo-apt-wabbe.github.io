// Fumaça, poeira, respingo, faíscas, fogo, pedrisco, folhas, marcas de pneu, chuva e brilho das luzes.
// A placa de vídeo anima tudo: a CPU só anota emissores (um registro vale KF fumaças ou KB pontinhos) e o shader calcula onde cada partícula está. Trajetória fechada, sem estado guardado na placa: nada se perde se ela reiniciar e não custa passada extra.
// Parado, no seco e de dia: nenhum desenho.
import * as THREE from "three";
import { hash } from "./geo.js";
import { LUGAR } from "./oclusao.js";
import { uNev } from "./bruma.js";
import { CANOS } from "./carros.js";

// fumaças (volumes macios) até ESCAPE; o resto são pontos nítidos
const T = { fumaca: 0, poeira: 1, agua: 2, escape: 3, faisca: 4, gota: 5, pedra: 6, folha: 7, caco: 8, clarao: 9, chama: 10, chao: 11 };
// f e b: registros de fumaça e de pontos. Vivas no máximo: 600, 2.480 e 6.000
// PRESOS: 4 chamas do jogador, 12 dos outros e a luz delas no chão
const KF = 4, KB = 8, PRESOS = 17, QUAL = { leve: { f: 52, b: 48, marcas: 64, chuva: 0, luzes: 80, taxa: .3, peso: 1.7, perto: 25 }, media: { f: 200, b: 209, marcas: 256, chuva: 420, luzes: 170, taxa: .65, peso: 1.2, perto: 45 }, alta: { f: 400, b: 549, marcas: 512, chuva: 900, luzes: 260, taxa: 1, peso: 1.15, perto: 70 } };
const NL = 6; // lâmpadas de perto que acendem a fumaça
const RU = `float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec2 perto(vec2 p){return mod(p+2500.,5000.)-2500.;}`;
const SAIDA = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); return g; };
const PRE = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// ---------- nuvens ----------
// 16 nuvens de ruído, marchadas uma vez só na carga. Cada ponto guarda quanta luz chega vindo de 6 lados (direita, esquerda, cima | baixo, frente, trás) e a densidade: é o que faz a fumaça ter volume, sombra dentro dela e luz atravessando
function nuvens(R, leve) {
  let s = 7; const a = new Uint8Array(32768); for (let i = 0; i < a.length; i++) a[i] = (s = s * 16807 % 2147483647) >> 8; const n = new THREE.Data3DTexture(a, 32, 32, 32); n.format = THREE.RedFormat; n.wrapS = n.wrapT = n.wrapR = THREE.RepeatWrapping; n.minFilter = n.magFilter = THREE.LinearFilter; n.unpackAlignment = 1; n.needsUpdate = true;
  const L = leve ? 512 : 1024, rt = new THREE.WebGLRenderTarget(L, L, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), P = leve ? 14 : 28;
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tN: { value: n } }, vertexShader: "out vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: `precision highp sampler3D;in vec2 u;layout(location=0) out vec4 A;layout(location=1) out vec4 B;uniform sampler3D tN;vec3 sem;
float r3(vec3 p){return textureLod(tN,p/32.,0.).r;}
// miolo cheio e beirada rasgada em gomos, com o ruído torcido por outro maior
float den(vec3 p,bool fino){float r=length(p*vec3(1.,1.06,1.));if(r>.98)return 0.;vec3 q=p*2.1+sem;q+=(vec3(r3(q*.8),r3(q*.8+9.3),r3(q*.8+17.7))-.5)*1.7;float n=(1.-abs(r3(q)*2.-1.))*.5+(1.-abs(r3(q*2.3+4.)*2.-1.))*.27;if(fino)n+=(1.-abs(r3(q*5.1+8.)*2.-1.))*.15+r3(q*11.)*.09;else n+=.12;return clamp((.78-r*1.12+(n-.5)*1.25)*2.4,0.,1.)*smoothstep(.98,.7,r);}
void main(){vec2 g=u*4.,c=floor(g),v=(fract(g)*2.-1.)*1.04;sem=vec3(c*7.31+1.7,c.x*3.9+c.y*11.3);const float N=${P}.;float ds=2./N,T=1.;vec3 a=vec3(0.),b=vec3(0.);
 for(float i=.5;i<N;i++){vec3 p=vec3(v,1.-i*ds);float d=den(p,true);if(d<.004)continue;float t=exp(-d*ds*3.2),w=T*(1.-t);vec3 ma=vec3(0.),mb=vec3(0.);
  for(float j=.5;j<${leve ? 3 : 5}.;j++){float e=j*${leve ? ".24" : ".15"};ma+=vec3(den(p+vec3(e,0,0),false),den(p-vec3(e,0,0),false),den(p+vec3(0,e,0),false));mb+=vec3(den(p-vec3(0,e,0),false),den(p+vec3(0,0,e),false),den(p-vec3(0,0,e),false));}
  // a luz se espalha muitas vezes na fumaça clara: por isso o fundo não fica preto
  ma*=${leve ? ".24" : ".15"};mb*=${leve ? ".24" : ".15"};a+=w*(exp(-ma*3.4)*.72+exp(-ma*.8)*.28);b+=w*(exp(-mb*3.4)*.72+exp(-mb*.8)*.28);T*=t;}
 float o=1.-T;A=vec4(o>.002?a/o:vec3(.8),o);B=vec4(o>.002?b/o:vec3(.8),r3(vec3(v*3.1,0.)+sem)*.6+r3(vec3(v*7.3,3.)+sem)*.4);}` });
  const assa = () => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), v = R.getRenderTarget(), x = R.autoClear; q.frustumCulled = false; R.autoClear = false; R.setRenderTarget(rt); R.render(q, new THREE.Camera()); R.setRenderTarget(v); R.autoClear = x; q.geometry.dispose(); };
  assa(); R.domElement.addEventListener("webglcontextrestored", assa); return rt.textures; }

// ---------- movimento ----------
// registro: 5 textos de 4 números. 0: lugar e hora | 1: velocidade e duração da emissão | 2: tipo, vida, tamanho, força | 3: cor e semente | 4: quanto o emissor andou e o espalhamento
const LE = `uniform highp sampler2D tR;uniform vec2 uOff,uVento;uniform float uT;vec4 A,V,C,D,E;vec4 h;float t,k,nasc;
vec4 h4(float n){vec4 p=fract(n*vec4(.1031,.1030,.0973,.1099));p+=dot(p,p.wzxy+33.33);return fract((p.xxyz+p.yzzw)*p.zywx);}
void le(int r,float j,float K){A=texelFetch(tR,ivec2(0,r),0);V=texelFetch(tR,ivec2(1,r),0);C=texelFetch(tR,ivec2(2,r),0);D=texelFetch(tR,ivec2(3,r),0);E=texelFetch(tR,ivec2(4,r),0);h=h4(D.w*971.+j*17.31+1.);float a=1.-(j+h.w)/K;t=uT-A.w+V.w*a;k=t/(C.y*(.65+.7*h.x));A.xyz-=E.xyz*a;A.xz=perto(A.xz-uOff);}
// redemoinho: campo que nunca junta nem espalha o ar (ABC), então a fumaça enrola em vez de tremer
vec3 rol(vec3 p){return vec3(sin(p.z)+cos(p.y),sin(p.x)+cos(p.z),sin(p.y)+cos(p.x));}
const vec4 FORA=vec4(2.,2.,2.,1.);`;
const LUZES = `uniform vec4 uLP[${NL}],uLC[${NL}],uLD[${NL}];uniform vec3 uSol,uSolC,uAlto,uBaixo;uniform highp sampler2D tSom;uniform mat4 uSomM;uniform vec3 uSom;
// prédio e árvore também fazem sombra na fumaça: uma leitura do mapa de sombra por partícula
float aberto(vec3 p){if(uSom.x<.5)return 1.;vec3 q=(uSomM*vec4(p,1.)).xyz;if(max(abs(q.x-.5),abs(q.y-.5))>.49)return 1.;return q.z-1.+textureLod(tSom,q.xy,0.).r>.0035?1.-uSom.y:1.;}`;

const VF = `varying vec4 q,wP,wN,o;varying vec3 lP,lN,cS,cL,cor;varying vec2 v;uniform float uCab,uRabo,uAntes,uTopo;${RU}${LE}${LUZES}
void main(){v=position.xy;int i=gl_InstanceID/${KF},j=gl_InstanceID-i*${KF},N=int(uTopo);if(uAntes>.5){i=int(uCab)-1-i;j=${KF - 1}-j;}else i=int(uRabo)+i;i=(i%N+N)%N;le(i,float(j),${KF}.);gl_Position=FORA;if(t<0.||k>=1.)return;
 float tp=C.x;vec3 u=V.xyz+(h.xyz*2.-1.)*E.w,p=A.xyz;
 // freio do ar, peso, subida e força do redemoinho de cada tipo
 vec4 m=tp<.5?vec4(1.9,0.,.42,.62):tp<1.5?vec4(2.6,.25,.12,.5):tp<2.5?vec4(3.2,1.1,.0,.22):vec4(3.,0.,.5,.12);float ar=(1.-exp(-t*m.x))/m.x;p+=u*ar;p.xz+=uVento*(t-ar);p.y+=m.z*t-m.y*t*t;
 vec3 r=p*vec3(.9,1.1,.9)+vec3(uOff.x,0.,uOff.y)*.9;r=mod(r,6.28319*500.);p+=(rol(r+t*.8+h.x)+.5*rol(r.zxy*2.3-t*1.1+h.z*3.))*m.w*min(t,1.6)*vec3(1.,.55,1.);
 float s=C.z*(tp<.5?.7+2.5*sqrt(t):tp<1.5?.6+2.2*sqrt(t):tp<2.5?.6+2.6*sqrt(t):.4+2.2*t)*(.65+.8*h.y);p.y=max(p.y,s*(.32+.3*h.z));
 vec4 z=viewMatrix*vec4(p,1.);float d=-z.z,al=C.w*smoothstep(0.,tp>2.5?.3:tp>1.5?.02:.07,k)*pow(1.-k,tp<.5?1.5:1.8)*(.55+.9*h.z)*smoothstep(1.4,tp>1.5?4.4:4.2,d);if(al<.004||d<.3)return;
 // gira devagar e, no respingo, estica pra onde vai
 float g=h.y*6.283+(h.z-.5)*(tp>1.5?.4:1.5)*t,cs=cos(g),sn=sin(g);mat2 G=mat2(cs,-sn,sn,cs);
 vec2 c=v*s;if(tp>1.5&&tp<2.5){vec2 w=(viewMatrix*vec4(V.xyz,0.)).xy;float n=length(w);if(n>.1){w/=n;c+=w*dot(w,c)*.5;}}z.xy+=c;v=G*v;gl_Position=projectionMatrix*z;
 vec2 ce=vec2(floor(h.x*3.999),floor(h.w*3.999));q=vec4(ce,al,tp);o=vec4(d,(transpose(mat3(viewMatrix))*z.xyz).y+cameraPosition.y,s,k);
 // a luz entra girada junto com a nuvem
 vec3 L=(viewMatrix*vec4(uSol,0.)).xyz;L.xy=G*L.xy;vec3 a=max(L,0.),b=max(-L,0.);wP=vec4(a*a,0.);wN=vec4(b*b,0.);vec2 up=G*(viewMatrix*vec4(0.,1.,0.,0.)).xy;wP.w=up.x;wN.w=up.y;
 float fr=max(0.,dot(normalize(p-cameraPosition),uSol));cS=uSolC*aberto(p)*(.85+1.6*pow(fr,7.));cor=D.rgb*(.94+.12*h.z);
 vec3 dir=vec3(0.);cL=vec3(0.);for(int n=0;n<${NL};n++){vec3 w=uLP[n].xyz-p;float d2=dot(w,w),l=sqrt(d2);w/=l+1e-3;float f=uLC[n].w/(d2+uLD[n].z);if(uLD[n].w>.5)f*=smoothstep(.05,.95,dot(-w,vec3(uLD[n].x,-.06,uLD[n].y)));f*=.7+1.5*pow(max(0.,dot(normalize(p-cameraPosition),w)),5.);cL+=uLC[n].rgb*f;dir+=w*f*(uLC[n].r+uLC[n].g);}
 dir=(viewMatrix*vec4(dir/(length(dir)+1e-4),0.)).xyz;dir.xy=G*dir.xy;a=max(dir,0.);b=max(-dir,0.);lP=a*a;lN=b*b;}`;
const FF = `varying vec4 q,wP,wN,o;varying vec3 lP,lN,cS,cL,cor;varying vec2 v;uniform highp sampler2D tA,tB;uniform vec3 uAlto,uBaixo;uniform float uZ,uEsc;${LUGAR.replace("uniform sampler2D tZ", "uniform highp sampler2D tZ")}
uniform float uGiro;
void main(){float tp=q.w,k=o.w;vec2 c=v*.5+.5;c=(q.xy+clamp(c,.004,.996))*.25;vec4 a=texture2D(tA,c),b=texture2D(tB,c);vec2 m=v*1.15+q.yx*1.7+vec2(k*.5,-k*.7);b.a=mix(b.a,texture2D(tB,(q.yx+.02+.96*abs(fract(m*.5)*2.-1.))*.25).a,.45); // segundo grão, que anda: fiapos finos
 // rasga: as partes ralas somem primeiro
 float ro=k*(tp<1.5?.42:.55)+.1,de=a.a*smoothstep(ro-.16,ro+.42,a.a*.6+b.a*.62-.14);if(tp>1.5&&tp<2.5)de*=.55+.9*b.a;float al=de*q.z;if(al<.002)discard;
 // some de leve onde encosta no chão e nas coisas
 al*=smoothstep(0.,min(.4,o.z*.6),o.y);if(uZ>.5){float z=-lugar(ivec2(gl_FragCoord.xy*uEsc)).z;al*=smoothstep(0.,.2+o.z*.45,z-o.x+o.z*.12);if(al<.002)discard;}
 vec3 P=wP.xyz,N=wN.xyz;float s=a.r*P.x+a.g*N.x+a.b*P.y+b.r*N.y+b.g*P.z+b.b*N.z,l=a.r*lP.x+a.g*lN.x+a.b*lP.y+b.r*lN.y+b.g*lP.z+b.b*lN.z;
 vec2 u=vec2(wP.w,wN.w);float ce=max(u.x,0.)*a.r+max(-u.x,0.)*a.g+max(u.y,0.)*a.b+max(-u.y,0.)*b.r,mx=(a.r+a.g+a.b+b.r+b.g)*.2;
 vec3 O=cor*(1.55*(cS*s*(.6+.4*smoothstep(.1,.9,o.y))+uAlto*(.55*ce+.45*mx)+uBaixo*mx*mx)+cL*l);gl_FragColor=vec4(O,1.);${SAIDA}gl_FragColor=vec4(gl_FragColor.rgb*al,al);}`; // a transparência entra depois da curva de cor: no leve isto vai direto pra tela

// ---------- pontos nítidos ----------
// instância 0: a fumaça, desenhada antes em meia resolução; 1 a ${PRESOS}: chamas presas aos canos; depois, a fila
const VB = `varying vec2 v;varying vec4 c,d;varying vec3 z;uniform float uRabo2,uTopo,uTopo2,uPx,uNoite,uJunta;${RU}${LE}${LUZES}
// queda com quique: perde força a cada batida no chão
vec3 voo(vec3 p,vec3 u,float t,float G,float f,float q){float y=max(p.y,.012),w=u.y,r=t;float a=1.;for(int i=0;i<4;i++){float s=(w+sqrt(w*w+2.*G*y))/G;if(r<s)break;r-=s;w=(G*s-w)*q;y=.012;a*=.8;}float s=(1.-exp(-t*f))/f;return vec3(p.x+u.x*s,max(.012,y+w*r-.5*G*r*r),p.z+u.z*s);}
void main(){v=position.xy;z=vec3(0.);gl_Position=FORA;int i=gl_InstanceID;if(i==0){d=vec4(-1.);if(uJunta>.5)gl_Position=vec4(position.xy,0.,1.);return;}
 bool pr=i<=${PRESOS};int N=int(uTopo2),r;float j=0.;if(pr)r=int(uTopo)+N+i-1;else{i-=${PRESOS + 1};r=i/${KB};j=float(i-r*${KB});r=(int(uRabo2)+r)%N+int(uTopo);}le(r,j,pr?1.:${KB}.);float tp=C.x;c=vec4(D.rgb,C.w);d=vec4(tp,k,h.y,h.z);
 if(pr){if(A.w<=0.)return;d.y=uT;d.z=D.w;vec3 p=texelFetch(tR,ivec2(0,r),0).xyz;if(tp>10.5){gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(v.x,0.,v.y)*C.z,1.);return;}vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(p+V.xyz,1.);vec2 l=b.xy-a.xy;float n=length(l);vec2 u=n>1e-3?l/n:vec2(0.,-1.);float w=C.z;vec4 m=mix(a,b,v.y*.5+.5);m.xy+=vec2(-u.y,u.x)*v.x*w+u*v.y*w;z.x=n/w;z.y=-m.z;gl_Position=projectionMatrix*m;return;}
 if(t<0.||k>=1.)return;vec3 e=vec3(h.x*2.-1.,h.y*h.y*1.6-.4,h.z*2.-1.)*E.w*(tp<4.5?.35+h.w:1.),u=V.xyz+e,p=A.xyz;
 if(tp<5.5){ // faísca e gota: risco do tamanho do que andou enquanto o olho enxerga
  bool fa=tp<4.5;float pa=fa?.03:.018,q=fa?.38:.0;vec3 a=voo(p,u,t,9.8,fa?.9:1.6,q),b=voo(p,u,max(0.,t-pa),9.8,fa?.9:1.6,q);if(!fa&&a.y<.02&&t>.1)return;vec4 X=viewMatrix*vec4(a,1.),Y=viewMatrix*vec4(b,1.);if(X.z>-.5)return;vec2 l=X.xy-Y.xy;float n=length(l);vec2 w=n>1e-4?l/n:vec2(0.,1.);float g=C.z*(.6+.8*h.w),mi=-X.z*uPx*.8,L=clamp(g,mi,mi*3.2);c.a*=min(1.,g/mi+.12);c.a*=smoothstep(.8,2.6,-X.z);vec4 m=mix(Y,X,v.y*.5+.5);m.xy+=vec2(-w.y,w.x)*v.x*L+w*v.y*L;
  if(!fa)c.rgb*=uAlto*1.1+uSolC*(.1+.9*pow(max(0.,dot(normalize(p-cameraPosition),uSol)),4.));gl_Position=projectionMatrix*m;return;}
 if(tp<8.5){ // sólidos: pedrisco, folha, pedaço
  bool fo=tp>6.5&&tp<7.5;if(fo){float ar=(1.-exp(-t*1.5))/1.5;p+=u*ar;p.y+=.25*t-.5*t*t*(.8+.5*h.x);p+=vec3(sin(t*5.+h.x*9.),sin(t*7.+h.y*9.)*.3,cos(t*4.3+h.z*9.))*.22*min(t,1.);p.xz+=uVento*(t-ar);p.y=max(p.y,.02);}else p=voo(p,u,t,9.8,.8,.32);
  vec3 a=normalize(h.xyz-.5),n=normalize(cross(a,vec3(.3,1.,.2)));float g=t*(fo?6.:14.)*(h.w-.3)*(p.y<.03?0.:1.)+h.w*9.;vec3 b=cross(n,a);vec3 X=a*cos(g)+b*sin(g),Y=n,Z=normalize(cross(X,Y));if(!fo){vec4 m=viewMatrix*vec4(p,1.);X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float cs=cos(g),sn=sin(g);vec3 q=X*cs+Y*sn;Y=Y*cs-X*sn;X=q;}
  float s=C.z*(.55+.9*h.y);p+=(X*v.x*(fo?.55:1.)+Y*v.y)*s;vec4 m=viewMatrix*vec4(p,1.);if(m.z>-.7)return;c.a=C.w*smoothstep(1.,.8,k)*min(1.,s/(-m.z*uPx));float so=aberto(p);
  z=fo?uSolC*so*(abs(dot(Z,uSol))*.8+.2)+uAlto*.9:uAlto*.8;if(fo)c.rgb*=mix(vec3(.6,.5,.35),vec3(1.05),h.x);else{vec3 L=transpose(mat3(X,Y,Z))*uSol;d.w=atan(L.y,L.x);z+=uSolC*so*.35;d.y=so;}gl_Position=projectionMatrix*m;return;}
 // clarão: só luz, sem forma
 p+=u*t;vec4 m=viewMatrix*vec4(p,1.);m.xy+=v*C.z*(1.-.3*k);m.z+=.3;gl_Position=projectionMatrix*m;}`;
const FB = `varying vec2 v;varying vec4 c,d;varying vec3 z;uniform float uT,uNoite,uZ;uniform vec3 uSolC;uniform highp sampler2D tF;${RU}${LUGAR.replace("uniform sampler2D tZ", "uniform highp sampler2D tZ")}
void main(){float tp=d.x,k=d.y,sd=d.z;vec3 o=vec3(0.);float al=0.;
 if(tp<0.){ // sobe a fumaça de meia resolução: perto de uma quina usa só os vizinhos da mesma distância, senão ela vazaria pra cima do carro
  ivec2 p=ivec2(gl_FragCoord.xy),M=textureSize(tF,0)-1;float zc=lugar(p).z;vec2 g=gl_FragCoord.xy*.5-.5,f=fract(g);ivec2 b=ivec2(floor(g));vec4 s=vec4(0.);float w=1e-5;for(int i=0;i<4;i++){ivec2 n=ivec2(i&1,i>>1),e=clamp(b+n,ivec2(0),M);float zz=lugar(min(e*2+1,textureSize(tZ,0)-1)).z,y=(n.x>0?f.x:1.-f.x)*(n.y>0?f.y:1.-f.y)*(1./(1.+8.*abs(zz-zc)/(1.-zc*.12))+1e-3);s+=texelFetch(tF,e,0)*y;w+=y;}gl_FragColor=s/w;if(gl_FragColor.a<.002)discard;return;}
 if(tp<4.5){ // metal queimando: esfria do branco pro laranja e apaga vermelho. c é a cor de quando nasce, mais quente a cada nível
  float x=abs(v.x),y=v.y*.5+.5,f=exp(-x*x*3.5)*smoothstep(0.,.75,y)*smoothstep(1.,.9,y);vec3 q=mix(c.rgb,vec3(3.4,1.15,.18),smoothstep(.12,.6,k));q=mix(q,vec3(1.3,.16,.02),smoothstep(.6,1.,k));float pi=.75+.5*h1(vec2(sd*77.,floor(uT*60.)));o=q*f*c.a*pi*(1.-k*k*.6)*(1.-.45*uNoite);al=f*c.a*.35;if(f<.01)discard;
 }else if(tp<5.5){float f=exp(-dot(v*vec2(1.6,1.1),v*vec2(1.6,1.1)));al=f*.55*c.a*(1.-k);o=c.rgb*al;if(al<.01)discard;
 }else if(tp<8.5){bool fo=tp>6.5&&tp<7.5;float a=atan(v.y,v.x),r=length(v);
  if(fo){float w=(1.-v.y*v.y)*.8,x=abs(v.x);if(x>w)discard;o=c.rgb*z*(.75+.25*smoothstep(.0,.12,x))*(1.-.2*vn(v*6.+sd*9.));}
  else{float R=.72+.25*vn(vec2(cos(a),sin(a))*1.7+sd*40.);if(r>R)discard;vec2 n=v/R;float nz=sqrt(max(0.,1.-dot(n,n)));o=c.rgb*(z*(.55+.45*nz)+uSolC*d.y*max(0.,dot(vec3(n,nz),normalize(vec3(cos(d.w),sin(d.w),.6))))*.7)*(.75+.5*vn(v*3.+sd*20.));}
  al=c.a;o*=al;
 }else if(tp<9.5){float r=length(v),a=max(0.,1.-r);a=a*a;o=c.rgb*(a*a*.5+a*a*a*a*1.6)*c.a*(1.-k)*(.45-.25*uNoite);al=0.;if(a<.002)discard;
 }else if(tp>10.5){float r=dot(v,v);o=c.rgb*c.a*max(0.,exp(-r*4.)-.018)*(.75+.35*vn(vec2(k*17.,3.)))*(.05+.95*uNoite);if(r>1.)discard;
 }else{ // fogo do cano. c.r: 0 estouro, 1 jato do nitro, 2 boca quente; c.g: idade do estouro ou calor do metal. y vai de 0 (cano) a 1
  float H=z.x+2.,yb=(v.y*.5+.5)*H-1.,y=max(yb,0.)/(H-1.),x=v.x,u=k*9.+sd*50.,pr=smoothstep(.8,2.7,z.y),g;
  if(c.r>1.5){g=exp(-dot(vec2(x,yb),vec2(x,yb))*7.);o=mix(vec3(.5,.03,.0),vec3(1.5,.42,.08),c.g)*g*c.g*c.g;}
  else if(c.r>.5){ // jato: azul-claro no metal, violeta no meio, ponta laranja que se rasga; os nós claros são a pressão do gás
   float Y=y*(H-1.),n=vn(vec2(x*2.3+sd*31.,Y*.9-u*2.6))*.6+vn(vec2(x*5.3,Y*2.3-u*4.7))*.4;x+=(vn(vec2(Y*.8-u*1.9,sd*17.))-.5)*.9*y;
   float w=mix(.22,.68,smoothstep(0.,.55,y))*(1.-.6*smoothstep(.6,1.05,y)),m=exp(-x*x/(w*w)*9.);g=exp(-x*x/(w*w)*2.)*smoothstep(1.02,.4,y+(n-.5)*.75)*smoothstep(.2,.55,n+(1.-y)*.5)*exp(-min(yb,0.)*min(yb,0.)*14.)*smoothstep(1.,.8,abs(v.x));
   float q=y+(n-.5)*.42,no=pow(.5+.5*cos(y*34.-1.2),5.)*exp(-y*3.4);o=mix(mix(vec3(.10,.34,1.7),vec3(.5,.17,1.25),smoothstep(.1,.42,q)),vec3(2.,.58,.07),smoothstep(.27,.6,q))*g*(.1+1.5*smoothstep(.2,.8,n))*(1.+.9*smoothstep(.3,.7,q));
   o+=vec3(.55,.9,1.75)*m*g*(1.3*smoothstep(.6,.0,y)+1.6*no)+vec3(1.8,.8,.12)*m*g*smoothstep(.35,.65,q)*n*n*1.6;o*=c.a*(.82+.36*vn(vec2(u*3.1,sd*7.)))*(1.3-.5*uNoite);}
  else{ // estouro: bola que abre, sobe de tamanho e se rasga
   float a=c.g,n=vn(vec2(x*2.1+sd*91.,yb*2.1-u*.9))*.55+vn(vec2(x*4.9-sd*37.,yb*4.9-u*1.7))*.45,R=mix(.42,.9,sqrt(a)),l=length(vec2(x,(y-mix(.12,.5,a))*1.25));
   g=smoothstep(R,R*.15,l+(n-.5)*(.5+.7*a))*smoothstep(a*.8-.2,a*.8+.2,n+.08)*(1.-a*a)*smoothstep(1.,.75,l)*smoothstep(-1.,-.25,yb);o=mix(vec3(1.05,.17,.01),vec3(1.5,.62,.07),g*g*(1.-.6*a))*g*(.25+1.05*n);
   o+=vec3(.32,.62,1.8)*exp(-dot(vec2(x*1.5,yb),vec2(x*1.5,yb))*13.)*(1.-a)*(1.-a)*.6;o*=c.a*(1.45-.85*uNoite);}
  o*=pr;al=0.;if(max(o.r,o.b)<.003)discard;}
 if(tp>4.5&&al==0.)al=-.5*smoothstep(.15,1.,max(o.r,o.b)); /* abaixo de zero: acende (oclusao.js) */gl_FragColor=vec4(o,al);${SAIDA}}`;

// marca de borracha: escura no meio dos sulcos, falhada nos grãos do asfalto e com a beirada mais carregada, onde o ombro do pneu apoia
const VM = `attribute vec4 aM;attribute vec2 aN;varying vec4 m;varying vec2 a;uniform vec2 uOff;uniform float uT;${RU}void main(){vec4 p=viewMatrix*vec4(vec3(perto(aM.xy-uOff),.0).xzy+vec3(0.,.012,0.),1.);m=aM;a=vec2(aN.y*smoothstep(30.,18.,uT-aN.x)*smoothstep(85.,40.,-p.z),-p.z);gl_Position=a.x<=0.?vec4(2.,2.,2.,1.):projectionMatrix*p;}`;
const FM = `varying vec4 m;varying vec2 a;${RU}void main(){float u=m.z,s=m.w,x=abs(u),lo=smoothstep(26.,7.,a.y);float bo=smoothstep(1.,.8,x+(vn(vec2(sign(u)*7.,s*9.))-.5)*.16),om=.72+.28*smoothstep(.45,.8,x),su=mix(.88,smoothstep(.06,.2,abs(fract(u*2.+.5)-.5)),.55*lo);float ar=vn(vec2(u*1.3+3.,s*.8))*.6+vn(vec2(u*5.,s*2.3))*.4,gr=mix(.6,smoothstep(.25,.75,vn(vec2(u*16.,s*150.))*.5+vn(vec2(u*34.+9.,s*310.))*.5),lo);float f=bo*om*su*(.55+.45*ar)*mix(1.,.5+.7*gr,.75);gl_FragColor=vec4(vec3(1.-min(.86,a.x*.8*f))*vec3(1.,.995,.985),1.);}`;

// brilho em volta de cada luz e, no molhado, o rastro dela no chão: o mesmo desenho faz os dois
const VL = `attribute vec4 aP,aC,aD;varying vec2 v;varying vec4 c;varying vec4 q;uniform float uMol,uNoite,uF;uniform vec4 uNev;${RU}uniform vec2 uOff;
void main(){v=position.xy;vec3 p=aP.xyz;vec3 o=cameraPosition-p;float D=length(o),f=aD.w<.5?1.:smoothstep(-.05,.6,dot(o/D,vec3(aD.x,0.,aD.y))),nb=exp(-uF*uF*D*D-uNev.x*D*.45)*(.3+.7*smoothstep(2.,14.,D));c=vec4(aC.rgb*aC.a*f*nb,0.);q=vec4(aD.z,D,0.,0.);
 if(aD.z<.5){vec4 m=viewMatrix*vec4(p,1.);m.xy+=v*aP.w*(1.+D*.02)*(1.+uNev.x*110.)*(.6+.4*smoothstep(2.,14.,D));m.z+=.25;gl_Position=f<.01||uNoite<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;c.rgb*=uNoite;return;}
 vec2 g=p.xz-cameraPosition.xz;float L=length(g);vec2 u=g/max(L,.01);float hc=cameraPosition.y,G=L*hc/(hc+p.y),a=G*.42,b=min(L*.985,G*1.5+1.);float s=mix(a,b,v.y*.5+.5),w=(.16+aP.w*.42)*(.55+s*.02);vec2 x=cameraPosition.xz+u*s+vec2(-u.y,u.x)*v.x*w*1.6;q.zw=x+uOff;c.a=log(s/G);c.rgb*=uMol*mix(.35,1.,uNoite)*(.35+.65*smoothstep(4.,40.,L));gl_Position=f<.01||uMol<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(x.x,.02,x.y,1.);}`;
const FL = `varying vec2 v;varying vec4 c;varying vec4 q;${RU}void main(){vec3 o;if(q.x<.5){float r=length(v),a=max(0.,1.-r);float n=a*a*a;o=c.rgb*(n*.4+n*n*.9+n*n*n*n*n*3.);}
 else{float po=smoothstep(.42,.62,vn(q.zw*.42)*.65+vn(q.zw*1.7)*.35),on=(vn(q.zw*vec2(5.,5.))-.5)*mix(.7,.16,po),x=v.x*1.6+on;float s=c.a,y=exp(-s*s*(s<0.?9.:14.))*smoothstep(1.,.75,abs(v.y));float f=exp(-x*x*mix(3.2,7.,po))*y*mix(.35,1.15,po);f*=.72+.28*vn(vec2(q.z+q.w,q.w-q.z)*7.);o=c.rgb*f*.6;}
 if(max(o.r,max(o.g,o.b))<.002)discard;gl_FragColor=vec4(o,0.);${SAIDA}}`;

const VC = `attribute vec4 aS;varying vec2 v;varying vec2 c;uniform vec3 uCam,uVel;uniform float uT,uChuva,uPo,uPx;uniform vec3 uSol;uniform vec2 uOff;${RU}
void main(){v=position.xy;c=vec2(1.,0.);
 if(uPo>.001){ // no seco e contra o sol, a mesma malha vira poeira parada no ar
  vec3 B=vec3(16.,6.,16.),p=uCam+(fract(aS.xyz+(vec3(.25,.03,.15)*uT-vec3(uCam.x+uOff.x,uCam.y,uCam.z+uOff.y))/B)-.5)*B,w=p-uCam;float l=length(w),f=pow(max(0.,dot(w/l,uSol)),9.)*smoothstep(1.2,2.5,l)*smoothstep(8.,5.,l);vec4 m=viewMatrix*vec4(p,1.);float g=.002+.003*fract(aS.w*31.),s=max(g,l*uPx*.7);c=vec2(uPo*f*min(1.,g/s*1.6),2.);m.xy+=v*s;gl_Position=c.x<.01||p.y<.05?vec4(2.,2.,2.,1.):projectionMatrix*m;return;}
 if(aS.w>uChuva){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(fract(aS.w*97.)<.22){ // pingo batendo no chão
  float t=uT*2.3+aS.x*7.,n=floor(t),k=fract(t);vec2 g=uCam.xz+(vec2(h1(vec2(n,aS.y*99.)),h1(vec2(n+31.,aS.z*99.)))-.5)*34.;vec4 m=viewMatrix*vec4(g.x+v.x*(.03+.13*k),.02,g.y+v.y*(.03+.13*k),1.);c=vec2((1.-k)*.34*smoothstep(1.5,4.,-m.z)*smoothstep(24.,9.,-m.z),1.);gl_Position=projectionMatrix*m;return;}
 vec3 B=vec3(20.,10.,20.),w=vec3(1.4,-11.,.8);vec3 p=uCam+(fract(aS.xyz+(w*uT-vec3(uCam.x+uOff.x,uCam.y,uCam.z+uOff.y))/B)-.5)*B;vec3 r=(w-uVel*.75)*.036;vec4 A=viewMatrix*vec4(p,1.),D=viewMatrix*vec4(p+r,1.);vec2 l=normalize(D.xy-A.xy+vec2(1e-4,0.));float de=-A.z;c.x=.7*smoothstep(2.4,4.,min(de,-D.z))*smoothstep(10.,7.,de)*step(0.,p.y);vec4 m=mix(A,D,v.y*.5+.5);m.xy+=vec2(-l.y,l.x)*v.x*.0065*max(1.,de*.24);gl_Position=c.x<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;}`;
const FC = `varying vec2 v;varying vec2 c;uniform vec3 uTom,uSolC;void main(){float a;if(c.y>1.5){a=c.x*exp(-dot(v,v)*3.);gl_FragColor=vec4(uSolC*a,0.);${SAIDA}
return;}if(c.y>.5){float r=length(v);a=smoothstep(.3,.1,abs(r-.78)*1.6)*c.x;}else a=smoothstep(1.,.3,abs(v.x))*(1.-abs(v.y))*c.x;if(a<.004)discard;gl_FragColor=vec4(vec3(.8,.88,.96)*uTom*a,a);${SAIDA}}`;


const COR = Object.fromEntries(Object.entries({ pneu: [.70, .695, .69], terra: [.50, .34, .21], pista: [.52, .48, .43], agua: [.74, .79, .84], vapor: [.8, .81, .83], pedra: [.30, .26, .21], mato: [.22, .27, .07], seca: [.42, .29, .1], aco: [7, 5, 2.2], brasa: [5, 2.1, .5] }).map(([n, c]) => [n, new THREE.Color(...c)]));
// faísca da derrapagem: quanto mais carregada, mais quente. Laranja, dourada e branca azulada
const NIVEIS = [[3.6, 1.35, .22, 300, .5], [7.5, 5, 1.7, 520, .8], [7, 9, 14, 900, 1.2]].map(([r, g, b, n, f]) => ({ cor: new THREE.Color(r, g, b), luz: new THREE.Color(r, g, b).multiplyScalar(1 / Math.max(r, g, b)), n, f }));
const FOGO = new THREE.Color(1, .55, .25), JATO = new THREE.Color(1, .5, .3), CINZA = new THREE.Color(), r = () => Math.random() - .5, sorte = Math.random;

export class Efeitos {
  // off: metros andados (U.off do mundo.js, volta a cada 5.000); modo: "ligados" ou "desligados"; amb: { R, sol, ceuLuz, ceu, cantos } de jogo.js (cantos só na média e na alta: empresta a profundidade da cena)
  constructor(cena, qual, U, neblina, modo, amb) { const Q = this.Q = QUAL[qual], V3 = THREE.Vector3, V4 = THREE.Vector4, v = (value) => ({ value }), lista = () => v(Array.from({ length: NL }, () => new V4())), [tA, tB] = nuvens(amb.R, qual === "leve"), n = Q.f + Q.b + PRESOS, tR = this.tR = new THREE.DataTexture(this.reg = new Float32Array(n * 20), 5, n, THREE.RGBAFormat, THREE.FloatType); tR.needsUpdate = true;
    const u = this.u = { uOff: U.off, uNoite: U.noite, uMol: U.molhado, uF: neblina, uNev, uT: v(0), uTom: v(new THREE.Color(1, 1, 1)), uCam: v(new V3()), uVel: v(new V3()), uChuva: v(0), uPo: v(0), uPx: v(.001), uVento: v(new THREE.Vector2(.9, .5)), tR: v(tR), tA: v(tA), tB: v(tB), tF: v(null), uSol: v(new V3(0, 1, 0)), uSolC: v(new THREE.Color()), uAlto: v(new THREE.Color()), uBaixo: v(new THREE.Color()), uSom: v(new V3()), tSom: v(null), uSomM: v(amb.sol.shadow.matrix), uLP: lista(), uLC: lista(), uLD: lista(), uCab: v(0), uRabo: v(0), uRabo2: v(0), uTopo: v(Q.f), uTopo2: v(Q.b), uAntes: v(1), uZ: v(0), uEsc: v(2), uJunta: v(0), ...(amb.cantos ? { tZ: amb.cantos.u.tZ, tg: amb.cantos.u.tg, pf: amb.cantos.u.pf, cima: amb.cantos.u.cima } : { tZ: v(null), tg: v(new THREE.Vector2()), pf: v(new THREE.Vector2()), cima: v(new V4()) }) };
    this.leve = qual === "leve"; this.amb = amb; this.em = new Map(); this.t = 0; this.fila = [0, 1].map((i) => ({ de: i * Q.f, n: i ? Q.b : Q.f, cab: 0, rabo: 0, fim: new Float32Array(i ? Q.b : Q.f) })); this.outros = 4; this.tbF = this.alto = -9; this.tbA = -9; this.ulti = this.qt = this.calor = 0; this.est = []; this.boca = new THREE.Vector3();
    const malha = (g, v, f, ordem, o) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: v, fragmentShader: f, depthWrite: false, ...o })); m.frustumCulled = false; m.renderOrder = ordem; m.visible = false; cena.add(m); return m; };
    this.fu = malha(quad(), VF, FF, 8, { ...PRE, side: 2 }); this.br = malha(quad(), VB, FB, 8.1, { ...PRE, side: 2 });
    // de costas pro que ficou pra trás, a fumaça mais velha é a mais perto da câmera: desenha a nova primeiro
    this.fu.onBeforeRender = (R, c, cam) => { const e = cam.matrixWorld.elements, w = u.uVel.value; u.uAntes.value = e[8] * w.x + e[10] * w.z <= 0 ? 1 : 0; };
    if (amb.cantos) { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); u.tF.value = this.rt.texture; this.fu.layers.set(4); /* direto na tela só no retrovisor; na câmera principal ela entra pela imagem de meia resolução */ this.br.onBeforeRender = (R, c, cam) => { u.uJunta.value = 0; if (cam === this.cam && this.fu.visible) this.embaca(R); }; }
    // marcas de pneu: multiplicam o chão já pintado, como as sombras de contato
    { const n = Q.marcas * 2, q = new THREE.BufferGeometry(), ix = []; this.mM = new THREE.BufferAttribute(new Float32Array(n * 16), 4).setUsage(THREE.DynamicDrawUsage); this.mN = new THREE.BufferAttribute(new Float32Array(n * 8).fill(-1e3), 2).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); q.setAttribute("position", this.mM); q.setAttribute("aM", this.mM); q.setAttribute("aN", this.mN); q.setIndex(ix); this.nm = n; this.cm = 0; this.ult = {}; this.marcaAte = 0;
      this.ma = malha(q, VM, FM, 6.6, { side: 2, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, toneMapped: false }); }
    { const n = Q.luzes * 2, q = quad(); this.lz = ["aP", "aC", "aD"].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, a); return a; }); q.instanceCount = 0; this.lu = malha(q, VL, FL, 7.2, { ...PRE, side: 2 }); }
    if (Q.chuva) { const a = new Float32Array(Q.chuva * 4), q = quad(); for (let i = 0; i < a.length; i++) a[i] = Math.random(); q.setAttribute("aS", new THREE.InstancedBufferAttribute(a, 4)); this.ch = malha(q, VC, FC, 9, { ...PRE, side: 2 }); this.ch.layers.set(1); } // camada 1: a câmera principal vê, o retrovisor não
    this.muda(modo); }
  muda(modo) { this.liga = modo !== "desligados"; if (!this.liga) this.limpa(); }
  limpa() { for (const f of this.fila) f.rabo = f.cab; this.em.clear(); this.mN.array.fill(-1e3); this.mN.clearUpdateRanges(); this.mN.needsUpdate = true; this.ult = {}; this.marcaAte = 0; }
  // desenha a fumaça em meia resolução numa imagem à parte, cortada pela profundidade que os cantos já copiaram; quem junta na tela é a instância 0 dos pontos, no mesmo desenho deles
  embaca(R) { const { u, fu, rt, amb: { cantos } } = this, tela = R.getRenderTarget(), w = Math.ceil(cantos.cor.width / 2), h = Math.ceil(cantos.cor.height / 2), a = R.getClearAlpha(), m = fu.layers.mask; if (!cantos.q.visible) cantos.copia(R); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    u.uZ.value = 1; fu.material.depthTest = false; fu.layers.mask = 1; R.setClearAlpha(0); R.setRenderTarget(rt); R.clear(true, false, false); R.render(fu, this.cam); R.setRenderTarget(tela); R.setClearAlpha(a); fu.layers.mask = m; fu.material.depthTest = true; u.uZ.value = 0; u.uJunta.value = 1; }

  // a fumaça em meia resolução é outro programa (outra tela de destino): sem isto ele nasce na primeira poeira, com o jogo andando
  aquece(R, cam) { const { fu, rt } = this, v = fu.visible, m = fu.layers.mask, q = fu.geometry, n = q.instanceCount, tela = R.getRenderTarget(); fu.visible = true; fu.layers.mask = 1; q.instanceCount = 1; R.setRenderTarget(rt); R.render(fu, cam); R.setRenderTarget(tela); fu.visible = v; fu.layers.mask = m; q.instanceCount = n; }

  // ---------- emissores ----------
  registro(tp, X, y, Z, dx, dy, dz, vx, vy, vz, dura, vida, tam, forca, cor, esp) { const f = this.fila[tp > 3 ? 1 : 0], i = f.cab++ % f.n; if (f.cab - f.rabo > f.n) f.rabo = f.cab - f.n; f.fim[i] = this.t + vida * 1.35; this.reg.set([X, y, Z, this.t, vx, vy, vz, dura, tp, vida, tam, tp < 4 ? forca * this.Q.peso : forca, cor.r, cor.g, cor.b, sorte(), dx, dy, dz, esp], (f.de + i) * 20); this.sujo = true; }
  // fonte contínua: junta até encher um registro e espalha as partículas pelo caminho que a fonte andou, sem depender do FPS. x, y, z em metros a partir do jogador; esp: quanto cada uma foge do rumo (m/s)
  emite(nome, tipo, x, y, z, vx, vy, vz, porSeg, dt, vida, tam, forca, cor, esp) { if (porSeg <= 0) return; const o = this.u.uOff.value, X = x + o.x, Z = z + o.y, tp = T[tipo], K = tp > 3 ? KB : KF; let e = this.em.get(nome); if (!e) this.em.set(nome, e = { v: -9 }); if (this.t - e.v > .15) Object.assign(e, { x: X - vx * dt, y, z: Z - vz * dt, t: this.t - dt, a: sorte() * K }); e.v = this.t; e.a += porSeg * this.Q.taxa * dt; const n = Math.floor(e.a / K); if (!n) return; e.a -= n * K; let dx = X - e.x, dz = Z - e.z; if (Math.abs(dx) + Math.abs(dz) > 30) dx = dz = 0; for (let i = 0; i < n; i++) this.registro(tp, X, y, Z, dx, y - e.y, dz, vx, vy, vz, Math.min(.2, this.t - e.t), vida, tam, forca, cor, esp); Object.assign(e, { x: X, y, z: Z, t: this.t }); }
  // estouro: n partículas de uma vez
  rajada(tipo, n, x, y, z, vx, vy, vz, vida, tam, forca, cor, esp) { if (!this.liga) return; const o = this.u.uOff.value, tp = T[tipo]; for (let i = Math.max(1, Math.round(n * this.Q.taxa / (tp > 3 ? KB : KF))); i-- > 0;) this.registro(tp, x + o.x, y, z + o.y, 0, 0, 0, vx, vy, vz, .02, vida, tam, forca, cor, esp); }
  // chama de um cano (0 a 7), presa ao carro: precisa ser chamada a cada passo
  // tipo: 0 estouro (g: idade, 0 a 1), 1 jato, 2 boca quente (g: calor). gr: semente do desenho
  chama(i, x, y, z, vx, vy, vz, tam, forca, brilho, tipo = 1, g = 0, gr = .13 + i * .117) { this.reg.set([x, y, z, this.t, vx, vy, vz, 0, T.chama, 1, tam, forca, tipo, g, 1, gr, 0, 0, 0, 0], (this.Q.f + this.Q.b + i) * 20); this.sujo = true; if (!brilho) return; const n = Math.hypot(vx, vz) || 1; this.luz(x + vx * .3, y + vy * .3, z + vz * .3, FOGO, .4, brilho, vx / n, vz / n); }
  // cada cano do carro, levado pela mesma matriz que desenha a lataria: acompanha inclinação, mola, e derrapagem. f recebe a boca, o sopro, o diâmetro, o número do cano e quantos são
  bocas(nome, M, f) { const c = CANOS[nome]; if (!c) return; const D = new THREE.Vector3(...c.d).transformDirection(M), p = new THREE.Vector3(); c.l.forEach(([x, y, z, d], i) => f(p.set(x, y, z).applyMatrix4(M), D, d, i, c.l.length)); }
  // fogo em todos os canos. F: força; L: comprimento; eu: o carro do jogador (vagas 0 a 3 e a luz no chão). O vento puxa a ponta um pouco pra trás do rumo
  fogo(nome, M, vx, vz, { tipo, g = 0, gr, F, comp, larg, chao = 0, eu = false }) { if (!this.liga) return; const va = Math.hypot(vx, vz), q = va > 1 ? (tipo ? .1 : .35) * Math.min(1, va / 30) : 0, w = new THREE.Vector3(-vx / (va || 1), 0, -vz / (va || 1)); let mx = 0, mz = 0, my = 0;
    this.bocas(nome, M, (p, D, d, i, n) => { if (!eu && this.outros >= PRESOS - 1) return; const u = D.clone().lerp(w, q).normalize(), c = comp * (n > 2 && i > 1 ? .8 : 1), ta = (tipo ? .12 + d * 1.9 : .07 + d * 1.3) * larg; this.chama(eu ? i : this.outros++, p.x - D.x * .015, p.y - D.y * .015, p.z - D.z * .015, u.x * c, u.y * c, u.z * c, ta, F * (n > 2 ? .72 : 1), F * (tipo ? .9 : 1 - g) / Math.max(2, n), tipo, g, gr === undefined ? undefined : (gr + i * .37) % 1); mx += (p.x + u.x * c * .4) / n; mz += (p.z + u.z * c * .4) / n; my += p.y / n; });
    if (chao) { const K = tipo ? JATO : FOGO; this.reg.set([mx, .025, mz, this.t, 0, 0, 0, 0, T.chao, 1, (tipo ? 2.1 : .9) + my, F * chao * (tipo ? .12 : .16) / (.6 + my), K.r, K.g, K.b, .5, 0, 0, 0, 0], (this.Q.f + this.Q.b + PRESOS - 1) * 20); } }
  estoura(f, d) { if (this.est.length < 3) this.est.push({ t: this.t, d, f, s: sorte() }); if (this.est.length > 1) this.est.shift(); this.qt = Math.min(1, this.qt + .05 * f); }
  marca(i, x, z, h, larg, forca) { const o = this.u.uOff.value, X = x + o.x, Z = z + o.y, u = this.ult[i], cx = Math.cos(h) * larg / 2, cz = Math.sin(h) * larg / 2, d = u && Math.hypot(X - u.x, Z - u.z); if (u && d < .35) return; const e = { x: X, z: Z, p: [X - cx, Z - cz, X + cx, Z + cz], s: u ? u.s + d : Math.random() * 90, f: u ? forca : 0 }; this.ult[i] = e; if (!u || d > 4) return; const k = this.cm; this.cm = (k + 1) % this.nm; const a = this.mM.array, b = this.mN.array; a.set([u.p[0], u.p[1], -1, u.s, u.p[2], u.p[3], 1, u.s, e.p[0], e.p[1], -1, e.s, e.p[2], e.p[3], 1, e.s], k * 16); b.set([this.t, u.f, this.t, u.f, this.t, e.f, this.t, e.f], k * 8); this.mM.addUpdateRange(k * 16, 16); this.mN.addUpdateRange(k * 8, 8); this.mM.needsUpdate = this.mN.needsUpdate = true; this.marcaAte = this.t + 30; }
  zeraLuzes() { this.nl = 0; }
  // dx, dz: pra onde a luz aponta (sem direção: acende pra todo lado)
  luz(x, y, z, cor, tam, forca = 1, dx = 0, dz = 0, reflexo = true) { if (x * dx + z * dz > 8) return; const n = this.Q.luzes * 2, [P, C, D] = this.lz, tem = dx || dz ? 1 : 0; for (let r = 0; r < 2; r++) { if (r && (!reflexo || this.leve || this.u.uMol.value < .02) || this.nl >= n) return; const i = this.nl++; P.setXYZW(i, x, y, z, tam); C.setXYZW(i, cor.r, cor.g, cor.b, forca); D.setXYZW(i, dx, dz, r, tem); } }

  // ---------- quem solta o quê ----------
  // pneus de qualquer veículo. c: { x, z (metros a partir do jogador), h, ang, v, derrapa 0..1, terra 0..1, longo (meio comprimento) }
  pneus(id, c, dt) { if (!this.liga) return; const x0 = c.x || 0, z0 = c.z || 0; if (x0 * x0 + z0 * z0 > this.Q.perto ** 2) return; const s = Math.sin(c.h), k = Math.cos(c.h), ang = c.ang ?? c.h, vx = Math.sin(ang) * c.v, vz = -Math.cos(ang) * c.v, va = Math.abs(c.v), mol = this.u.uMol.value, terra = c.terra || 0, zr = c.longo ? c.longo - .8 : 1.32, eu = id === "j", anda = Math.min(1, va / 9), der = (c.derrapa || 0) * (1 - mol * .8) * (1 - terra);
    for (const l of [-1, 1]) { const a = l * .95, x = x0 + a * k - zr * s, z = z0 + a * s + zr * k, fx = k * l, fz = s * l, n = id + l;
      if (der > .12) this.emite(n + "f", "fumaca", x - s * .2, .12, z + k * .2, vx * .36 + fx * 1.1, .35, vz * .36 + fz * 1.1, (eu ? 125 : 80) * der * (.35 + .65 * anda), dt, 1.1 + .8 * anda, eu ? .3 : .34, .4 * Math.min(1, .35 + der) * (.45 + .55 * anda), COR.pneu, 1.05);
      if (terra > .35 && va > 4) { this.emite(n + "t", "poeira", x - s * .3, .15, z + k * .3, vx * .48 + fx * .8, .7, vz * .48 + fz * .8, Math.min(90, 14 + va * 3), dt, 1.7, .4, .34, COR.terra, 1.6); this.emite(n + "p", "pedra", x, .06, z, vx * .5, 2.2, vz * .5, Math.min(90, va * 4), dt, .8, .017, 1, COR.pedra, 3.4); if (eu) this.emite(n + "m", "folha", x, .1, z, vx * .35, 1.6, vz * .35, Math.min(22, va), dt, 1.7, .035, 1, sorte() < .5 ? COR.mato : COR.seca, 2.4); }
      if (mol > .3 && va > 7 && terra < .4) { const q = Math.min(1, (va - 7) / 18) * mol; this.emite(n + "a", "agua", x - s * .3, .16, z + k * .3, vx * .52 + fx * 1.2, .9, vz * .52 + fz * 1.2, 44 + 60 * q, dt, .95, c.longo > 3 ? .55 : .34, .07 + .1 * q, COR.agua, 1.7); if (eu || !this.leve) this.emite(n + "g", "gota", x, .06, z, vx * .6 + fx * 2.2, 1.5, vz * .6 + fz * 2.2, 300 * q, dt, .4, .0045, .7, COR.agua, 2.4); }
      // marcas: só em asfalto seco
      if (eu) if (der > .2 && va > 2) this.marca(l, x, z, ang, .21, Math.min(1, der * 1.1)); else this.ult[l] = null; } }
  // trânsito em volta: respingo no molhado e pneu fritando em quem foi batido
  transito(carros, h, dt) { if (!this.liga || this.u.uMol.value < .3 && !carros.some((c) => c.bat > 0)) return; const s = Math.sin(h), k = Math.cos(h); for (const c of carros) if (c.dist < this.Q.perto) this.pneus(c.ef ??= "t" + c.id, { x: c.df * s + c.dl * k, z: -c.df * k + c.dl * s, h: c.h, ang: c.bat > 0 ? c.ba : c.h, v: c.v, derrapa: c.bat > 0 ? .7 : 0, longo: c.tipo === "onibus" || c.tipo === "caminhao" ? 5 : 0 }, dt); }
  // o resto do veículo do jogador, sempre no centro. c: { h, ang, v, derrapa, terra, raspa -1|0|1, turbo, nivel 0..3, mato, gas, rpm, escape (nome em CANOS), mat (matriz do carro na tela), estala }
  jogador(c, dt) { if (!this.liga) return; this.pneus("j", c, dt); const s = Math.sin(c.h), k = Math.cos(c.h), W = (x, z) => [x * k - z * s, x * s + z * k], vx = Math.sin(c.ang) * c.v, vz = -Math.cos(c.ang) * c.v, va = Math.abs(c.v), M = { r: .95, zr: 1.32, lat: 1.16 }, noite = this.u.uNoite.value, mol = this.u.uMol.value;
    if (c.nivel) { const q = NIVEIS[c.nivel - 1]; for (const l of [-1, 1]) { const [x, z] = W(l * M.r, M.zr + .25); this.emite("d" + l, "faisca", x, .05, z, vx * .62 - s * 1.5, 1.9, vz * .62 + k * 1.5, q.n / 2 / Math.min(1, this.Q.taxa * 2), dt, .34 + .1 * c.nivel, .0028 + .0007 * c.nivel, 1, q.cor, 2.6 + c.nivel); this.emite("dc" + l, "clarao", x, .12, z, vx, 0, vz, 60, dt, .07, .45 + .15 * c.nivel, .08 * q.f, q.luz, 0); this.luz(x, .12, z, q.luz, .5, .5 * q.f, -vx, -vz); } }
    if (c.raspa && va > 3) { const l = c.raspa, [x, z] = W(l * M.lat, .2), nx = -k * l, nz = -s * l, q = Math.min(1, va / 25); this.emite("s", "faisca", x, .42, z, vx * .7 + nx * 2, 1.3, vz * .7 + nz * 2, 260 + 640 * q, dt, .55, .0032, 1, COR.aco, 3.2 + 1.8 * q); this.emite("sb", "faisca", x, .3, z, vx * .35 + nx, .6, vz * .35 + nz, 120, dt, .9, .003, .8, COR.brasa, 2.2); this.emite("sc", "clarao", x, .42, z, vx, 0, vz, 60, dt, .07, .55, .4 * q, FOGO, 0); this.emite("sf", "escape", x, .4, z, vx * .5 + nx, .2, vz * .5 + nz, 26 * q, dt, .8, .3, .13, COR.pneu, .7); this.luz(x, .42, z, FOGO, .6, .7 * q); }
    // turbo: fogo em cada cano, estouro ao ligar e um fio de fumaça na ponta da chama, que ainda sai um instante depois
    const anda = va > 4.2, tb = c.turbo && anda ? 1 : 0, t = this.t, bocas = (f) => this.bocas(c.escape, c.mat, f), pot = c.pot || 1, lv = this.leve; this.qt = Math.max(0, this.qt - dt * .28);
    // ligou: explosão na boca de cada cano. Soltou: o jato se apaga aos soluços e acaba num último estouro
    if (tb && !this.tb) { this.tb0 = t; bocas((p, D, d, i, n) => { this.rajada("faisca", 90 / n, p.x, p.y, p.z, vx + D.x * 7, .8 + D.y * 7, vz + D.z * 7, .45, .005, .9, COR.brasa, 3.4); this.rajada("escape", 14 / n, p.x, p.y, p.z, vx * .8 + D.x * 3, .2 + D.y * 3, vz * .8 + D.z * 3, .5, d * 3, .16, COR.pneu, .8); }); } if (!tb && this.tb) { this.tbA = t; this.ulti = 1; } this.tb = tb; if (!anda) { this.ulti = 0; this.est.length = 0; }
    if (c.tiro > 0 && anda && !tb) { this.estoura(c.tiro, .07 + .07 * c.tiro); bocas((p, D, d, i, n) => { this.rajada("escape", 7 / n, p.x + D.x * .2, p.y, p.z + D.z * .2, vx * .85 + D.x * 2, .3, vz * .85 + D.z * 2, .55, d * 2, .2 * c.tiro, CINZA.setScalar(.13), .6); if (c.tiro > .45) this.rajada("faisca", 12 / n, p.x, p.y, p.z, vx + D.x * 5, .5, vz + D.z * 5, .3, .003, .7, COR.brasa, 2); }); }
    const so = (t - this.tbA) / .42, comp = (2.5 + 1 * Math.min(1, va / 85)) * pot * (lv ? .6 : 1); let fo = 0;
    if (tb) { this.tbF = t; this.qt = Math.min(1, this.qt + dt * .7); const a = Math.max(0, 1 - (t - this.tb0) / .24), pu = .9 + .2 * Math.abs(Math.sin(t * 31) * Math.sin(t * 47)); this.fogo(c.escape, c.mat, vx, vz, { tipo: 1, F: pu + .5 * a, comp: comp * (.94 + .1 * pu) * (1 + .18 * a), larg: 1 + .9 * a, chao: 1 + .5 * a, eu: true }); fo = 1; }
    else if (this.ulti && so < 1) { const s = so * 3.5 % 1; if (s < .5) { this.fogo(c.escape, c.mat, vx, vz, { tipo: 1, F: .8 - .4 * so, comp: comp * (1 - so) * .6, larg: .8, chao: .5, eu: true }); fo = 1; } } else if (this.ulti) { this.ulti = 0; this.estoura(.85, .14); }
    if (!fo && this.est.length) { const e = this.est[0], a = (t - e.t) / e.d; if (a >= 1) this.est.shift(); else if (a >= 0) { this.fogo(c.escape, c.mat, vx, vz, { tipo: 0, g: a, gr: e.s, F: .55 + .5 * e.f, comp: (.3 + .6 * e.f) * (.6 + .6 * a), larg: .9 + 1.3 * e.f, chao: .45 * e.f * (1 - a), eu: true }); fo = 1; } }
    if (!fo && this.qt > .06 && !lv) bocas((p, D, d, i) => i < 4 && this.chama(i, p.x - D.x * .03, p.y - D.y * .03, p.z - D.z * .03, D.x * .01, D.y * .01, D.z * .01, d * .95, 1, 0, 2, this.qt)); // o metal fica em brasa e esfria
    if (tb && !lv) bocas((p, D, d, i, n) => this.emite("br" + i, "faisca", p.x + D.x * comp * .45, p.y + .05, p.z + D.z * comp * .45, vx * .8 + D.x * 6, .9, vz * .8 + D.z * 6, 110 / n, dt, .6, .0035, .8, COR.brasa, 2.4));
    { const s = (fo && tb ? 1 : 0) - this.calor; this.calor += s * (1 - Math.exp(-dt * 6)); } this.boca.set(s * -3, .5, k * 3);
    if (t - this.tbF < .5) bocas((p, D, d, i, n) => { const k = tb ? .12 + 4 * d : .03; this.emite("x" + i, "escape", p.x + D.x * k, p.y + D.y * k, p.z + D.z * k, vx * .8 + D.x * 2, .1 + D.y * 2, vz * .8 + D.z * 2, 36 / n, dt, .5, d * 1.6, .05, COR.pneu, .3); });
    // frio ou molhado, o escapamento solta um vapor fraco em baixa velocidade
    else if ((mol > .3 || noite > .5 && va > .5) && va < 11) bocas((p, D, d, i, n) => this.emite("e" + i, "escape", p.x, p.y, p.z, vx + D.x * 1.1, .12 + D.y * 1.1, vz + D.z * 1.1, (9 + 14 * (c.gas || 0)) / n, dt, 1.2, d * 1.5, .085 * (1 - va / 11), COR.vapor, .2));
    // folhas soltas que o vento do carro levanta na beira da estrada
    if (c.mato && va > 14 && c.terra < .35 && mol < .3) { const l = sorte() < .8 ? 1 : -1, [x, z] = W(l * (1.6 + sorte() * 1.4), 2 + sorte() * 2); this.emite("l", "folha", x, .06, z, vx * .28 + r(), 1.1, vz * .28 + r(), va * .22, dt, 1.9, .032, 1, sorte() < .35 ? COR.mato : COR.seca, 1.5); } }
  // raspada perto (lado -1 ou 1): o vento entre os dois carros levanta poeira e folha. Medalha (lado 0): chuva de faísca na cor dela, saindo dos dois lados
  estalo(c, lado, cor) { if (!this.liga || c.cam1) return; const s = Math.sin(c.h), k = Math.cos(c.h), vx = Math.sin(c.ang) * c.v, vz = -Math.cos(c.ang) * c.v, x = lado * 1.35; if (lado) { this.rajada("poeira", 22, x * k - s, .2, x * s + k, vx * .55 + k * lado, .7, vz * .55 + s * lado, .8, .3, .2, COR.pista, 1.8); this.rajada("folha", 14, x * k - s, .1, x * s + k, vx * .5, 1.8, vz * .5, 1.5, .03, 1, COR.seca, 2.6); return; }
    const K = new THREE.Color(cor).multiplyScalar(7); for (const l of [-1.3, 1.3]) for (const y of [2.5, 5]) this.rajada("faisca", 40, l * k - s, .2, l * s + k, vx, y, vz, .9, .008, 1, K, 2.6); }

  // no fim do passo, com a câmera já no lugar
  atualiza(dt, cam, vel, chuva) { const { u, amb: { R, sol, ceuLuz, ceu, cantos } } = this, noite = u.uNoite.value, nub = ceu.nub.value; this.cam = cam; const passo = Math.fround(this.t); this.t += dt; if (this.t > 3600) { this.t -= 3600; this.limpa(); } if (this.em.size > 600) this.em.clear(); u.uT.value = this.t; let P = false; this.outros = 4; for (let i = 0, a = this.reg, j = (this.Q.f + this.Q.b) * 20 + 3; i < PRESOS; i++, j += 20) if (a[j] > 0) { if (a[j] === passo) P = true; else { a[j] = 0; this.sujo = true; } } /* só fica acesa a chama deste passo */ u.uCam.value.copy(cam.position); u.uVel.value.copy(vel); u.uChuva.value = chuva; u.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / R.domElement.height;
    { const s = (1 - .64 * noite) * (1 - .3 * nub * (1 - noite)); u.uTom.value.setRGB(s, s * .98, s * (1 + noite * .12)); }
    u.uPo.value = this.liga && chuva < .02 && vel.lengthSq() > 9 ? .5 * (1 - noite) * (1 - nub) : 0; if (this.ch) this.ch.visible = chuva > .02 || u.uPo.value > .05;
    const vivo = this.fila.map((f) => { while (f.rabo < f.cab && f.fim[f.rabo % f.n] < this.t) f.rabo++; return f.cab - f.rabo; }); this.vivas = [vivo[0] * KF, vivo[1] * KB]; this.fu.visible = vivo[0] > 0; this.fu.geometry.instanceCount = vivo[0] * KF; this.br.visible = vivo[1] > 0 || P || !!cantos && vivo[0] > 0; this.br.geometry.instanceCount = vivo[1] ? 1 + PRESOS + vivo[1] * KB : P ? 1 + PRESOS : 1; u.uCab.value = this.fila[0].cab % this.Q.f; u.uRabo.value = this.fila[0].rabo % this.Q.f; u.uRabo2.value = this.fila[1].rabo % this.Q.b; if (this.sujo) { this.tR.needsUpdate = true; this.sujo = false; }
    this.ma.visible = this.liga && this.marcaAte > this.t;
    if (vivo[0] || vivo[1]) { // a mesma luz da cena: sol (ou lua), céu, chão e as lâmpadas mais perto
      const S = u.uSolC.value.copy(sol.color).multiplyScalar(sol.intensity / Math.PI), a = u.uAlto.value.copy(ceu.zen.value).lerp(ceu.hor.value, .6).multiplyScalar(.95), b = ceuLuz.color, i = ceuLuz.intensity / Math.PI; a.r += b.r * i; a.g += b.g * i; a.b += b.b * i; { const l = a.r * .3 + a.g * .55 + a.b * .15; a.lerp(CINZA.setRGB(l * 1.01, l, l * 1.01), .72); a.addScalar(.03 * noite); const m = S.r * .3 + S.g * .55 + S.b * .15; S.lerp(CINZA.setRGB(m, m, m), .7 * noite); } /* o azul do céu se perde de tanto a luz rebater dentro da fumaça */ u.uSol.value.copy(ceu.sol.value); u.uBaixo.value.copy(S).multiplyScalar(ceu.sol.value.y).add(a).multiplyScalar(.3); if (!this.leve && sol.shadow.map) { u.tSom.value = sol.shadow.map.texture; u.uSom.value.set(1, sol.shadow.intensity * .85, 0); }
      const l = [], [p, c, d] = this.lz.map((q) => q.array); if (noite > .05) for (let i = 0; i < this.nl * 4; i += 4) if (d[i + 2] < .5) { const e = c[i + 3] / (p[i] ** 2 + p[i + 2] ** 2 + p[i + 1] ** 2 + 6); if (e > .001) l.push([e, i]); } l.sort((x, y) => y[0] - x[0]); for (let n = 0; n < NL; n++) { const i = l[n] && l[n][1]; if (i == null) { u.uLC.value[n].set(0, 0, 0, 0); continue; } u.uLP.value[n].fromArray(p, i); u.uLC.value[n].fromArray(c, i).w *= noite * (d[i + 3] ? c[i + 1] > .5 ? 10 : .4 : p[i + 1] > 5 ? 22 : 3); u.uLD.value[n].fromArray(d, i).z = d[i + 3] && c[i + 1] > .5 ? 3 : .6; } }
    const g = this.lu.geometry; g.instanceCount = this.nl || 0; this.lu.visible = this.nl > 0 && (noite > .05 || u.uMol.value > .05); if (this.lu.visible) for (const a of this.lz) { a.clearUpdateRanges(); a.addUpdateRange(0, this.nl * 4); a.needsUpdate = true; } }
}

// tempo de cada região: ruído que muda devagar no espaço (40 km) e no relógio (15 min). Mesmo lugar e mesma hora dão a mesma chuva pros dois jogadores
export function clima(x, z, ms) { const p = [x / 4e4, z / 4e4, ms / 9e5], i = p.map(Math.floor), f = p.map((v, n) => { v -= i[n]; return v * v * (3 - 2 * v); }); let s = 0; for (let j = 0; j < 8; j++) { const b = [j & 1, j >> 1 & 1, j >> 2]; s += hash(hash(i[0] + b[0], i[1] + b[1]) * 1e9, i[2] + b[2]) * b.reduce((w, v, n) => w * (v ? f[n] : 1 - f[n]), 1); } const r = (a, b) => { const v = Math.min(1, Math.max(0, (s - a) / (b - a))); return v * v * (3 - 2 * v); }; return { chuva: r(.68, .76), nuvem: r(.645, .71) }; }

// asfalto molhado: entra em MAT.rua antes da tinta das faixas, que continua clara
export const MOLHADO = `if(uMolhado>.01&&tp<4.5&&hw<90.){float fu=fbm(q*.19+4.),pc=smoothstep(.52,.62,fu+.1*smoothstep(1.3,.2,hw-abs(u)))*uMolhado*smoothstep(.22,.05,fw);as*=1.-.42*uMolhado;asp=mix(asp,mix(.42,.1,pc),uMolhado);relevo*=1.-.85*max(pc,uMolhado*.4);ds*=1.-.3*pc;}`;
