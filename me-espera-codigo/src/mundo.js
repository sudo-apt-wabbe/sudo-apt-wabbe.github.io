import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Arvores, PASSO_ARV } from "./arvores.js";
import { Cenario } from "./cenario.js";
import { Grama } from "./grama.js";
import { Quebra } from "./quebra.js";
import { ALFA, Recortes } from "./recorte.js";
import { Juntas } from "./juntas.js";
import { Bairros, SOMB_TROCA, SOME } from "./bairros.js";
import { TS, k, tileOf, tileW, latZ, lonX, zLat, xLon, hash } from "./geo.js";
import { MOLHADO } from "./efeitos.js";
import { ESP, ESPELHO } from "./reflexo.js";
import { TEX, ligaTex, TOPO, PELE, RELEVO, carregaTex, CHANFRO, GASTO, QUINA } from "./texturas.js";
import { ASF, VELHO, lugarAsf, texAsfalto } from "./asfalto.js";

let LEVE = false, ALTA = false;
export const U = { noite: { value: 0 }, tempo: { value: 0 }, off: { value: new THREE.Vector2() }, regiao: { value: new THREE.Vector2() }, molhado: { value: 0 }, acesas: { value: .4 } };
// paisagem por região (aproximada): [seca, terra vermelha], de 0 a 1. Conta a distância até o litoral: o sertão da Bahia e o norte de Minas são secos, o interior é de terra vermelha
const COSTA = [[-8, -34.9], [-12.9, -38.4], [-14.8, -39], [-17.6, -39.2], [-20, -40.2], [-22, -41], [-23, -43.3], [-24, -46.2], [-26, -48.6], [-30, -50.2]], ate1 = (v) => Math.min(1, Math.max(0, v));
export function litoral(lat) { let i = 1; while (i < COSTA.length - 1 && lat < COSTA[i][0]) i++; const [a, b] = COSTA[i - 1], [c, d] = COSTA[i]; return b + (d - b) * ate1((lat - a) / (c - a)); }
export function regiao(lat, lon) { const l = litoral(lat) - lon; return [ate1(l - .7) * ate1((lat + 17) / 1.5), ate1((l - 2) / 3) * .8]; }
// o chão some na neblina com a cor de terra distante, não de céu: sem isso sobrava uma faixa clara, com cara de mar, entre o campo e os morros
export const LONGE = "mix(mix(vec3(.5,.6,.46),vec3(.78,.62,.42),uReg.x),vec3(.7),uNoite)";
const GRAO = `float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}`;
// cor do chão sem o grão: a grama (grama.js) nasce com a mesma. p: lugar no chão; g: a cor
const TINTA = { chao: `float a=fbm(p*.06);g=mix(vec3(.088,.142,.036),vec3(.155,.185,.062),a);g=mix(g,vec3(.25,.17,.1),smoothstep(.56,.74,fbm(p*.021+9.)));g=mix(g,mix(vec3(.24,.2,.095),vec3(.33,.22,.13),a),uReg.x*.8);g=mix(g,vec3(.3,.12,.055),uReg.y*smoothstep(.5,.68,a));g=mix(g,g*vec3(1.35,1.1,.75),smoothstep(.45,.8,vn(p*.37+3.))*.6);`,
  verde: `float c=vn(p*.09);g=vaT>3.5?vec3(.3,.29,.27)*(.7+.6*c):vaT>2.5?mix(vec3(.13,.1,.055),vec3(.07,.11,.035),c):vaT>1.5?vec3(.6,.52,.38):mix(mix(vec3(.08,.13,.035),vec3(.15,.2,.06),c),mix(vec3(.17,.16,.07),vec3(.25,.2,.1),c),uReg.x*.8);` };
const RUIDO = `
uniform vec2 uReg;
vec2 uDir(float s){vec2 dx=vec2(dFdx(s),dFdy(s));vec3 a=dFdx(vL),b=dFdy(vL);float d=a.x*b.z-a.z*b.x;return abs(d)<1e-9?vec2(0.):vec2(dx.x*b.z-dx.y*a.z,dx.y*a.x-dx.x*b.x)/d;}
float fa0(float f){return mod(f,2.);}
${GRAO}
// ruído que vira a própria média quando o grão fica menor que o pixel (w = tamanho do pixel no chão): sem isso o mato e a calçada chiam com o carro andando
float pix(){vec3 a=dFdx(vViewPosition),b=dFdy(vViewPosition);return sqrt(max(dot(a,a),dot(b,b)));}
float gn(vec2 p,float s,float w){return mix(vn(p*s),.5,smoothstep(.4,1.3,s*w));}
uniform float uNoite,uTempo,uMolhado,uAcesas;uniform mediump sampler2DArray tAlfa;
TOPO_TEX#define LUA (vec3(.16,.22,.36)*uNoite)`;

function material(o, vars, vert, frag, plano, relevo, canto) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .95, metalness: 0, ...o });
  if (plano) m.depthWrite = false;
  m.onBeforeCompile = (s) => {
    ligaTex(s); s.uniforms.tAlfa = ALFA; s.uniforms.uNoite = U.noite; s.uniforms.uAcesas = U.acesas; s.uniforms.uTempo = U.tempo; s.uniforms.uMolhado = U.molhado; s.uniforms.uOff = U.off; s.uniforms.uReg = U.regiao;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + vars.map((v) => `attribute ${v[0]} ${v[1]};varying ${v[0]} v${v[1]};`).join("") + "varying vec3 vL;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvL=position;" + vars.map((v) => `v${v[1]}=${v[1]};`).join("") + vert);
    if (plano) s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal=vec3(0.,1.,0.);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + vars.map((v) => `varying ${v[0]} v${v[1]};`).join("") + "varying vec3 vL;uniform vec2 uOff;vec3 brilho;float asp;vec2 relevo;\n" + (LEVE ? "#define LEVE\n" : "") + RUIDO.replace("TOPO_TEX", TOPO(LEVE)))
      .replace("#include <color_fragment>", "brilho=vec3(0.);asp=roughness;relevo=vec2(0.);{" + frag + "}")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=asp;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=brilho;");
    if (canto && !LEVE) s.fragmentShader = s.fragmentShader.replace("void main() {", QUINA + "void main() {").replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + CHANFRO[canto] + GASTO);
    if (relevo && !LEVE) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", RELEVO);
    if (plano) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", "normal=normalize((viewMatrix*vec4(relevo.x,1.,relevo.y,0.)).xyz);").replace("#include <fog_fragment>", `#include <fog_fragment>\ngl_FragColor.rgb*=mix(vec3(1.),pow(${LONGE},vec3(${LEVE ? ".4545" : "1."})),fogLonge);`);
  };
  m.customProgramCacheKey = () => (LEVE ? "l" : "") + frag.length + "_" + vars.length + (plano ? "p" : "");
  return m;
}

export const MAT = {
  chao: material({}, [], "", `vec2 p=vL.xz+uOff;vec3 g;${TINTA.chao}float w=pix(),b=gn(p,1.7,w)*.6+gn(p,.31,w)*.45,c=gn(p,9.,w),pe=exp(-length(vViewPosition)*.03);diffuseColor.rgb=g*(.55+.38*b+(.45*c+.35*(gn(p,31.,w)-.3))*pe);brilho=diffuseColor.rgb*LUA;${PELE.chao}`, true),
  verde: material({}, [["float", "aT"]], "", `vec2 p=vL.xz;vec3 g;${TINTA.verde}float w=pix(),b=gn(vL.xz,1.7,w)*.6+gn(vL.xz,.31,w)*.45;if(vaT>1.2&&vaT<1.4)g*=vec3(1.25,1.12,.9)*(1.+.22*sin(vL.x*2.2+vL.z*1.1)*exp(-length(vViewPosition)*.02)*smoothstep(1.2,.4,w));float pe=exp(-length(vViewPosition)*.03);diffuseColor.rgb=g*(.6+.45*b+(.4*gn(vL.xz,9.,w)+.3*gn(vL.xz,31.,w)-.2)*pe);brilho=diffuseColor.rgb*LUA;${PELE.verde}`, true),
  agua: material({ roughness: .08, metalness: .1 }, [], "", `float n=fbm(vL.xz*.25+uTempo*.25);diffuseColor.rgb=mix(vec3(.02,.07,.08),vec3(.05,.13,.13),n);asp=.05+.12*n;`, true),
  calc: material({}, [["vec2", "aC"], ["vec2", "aP"]], "", `vec2 q=vL.xz;float fw=length(fwidth(q)),r=vn(q*.8),jx=abs(fract(vaC.y/1.5)-.5)*1.5,jy=abs(fract(vaC.x/1.15)-.5)*1.15,j=smoothstep(.022+fw,.0,min(jx,jy))*smoothstep(.12,.02,fw);float pl=h21(floor(vec2(vaC.y/1.5+.5,vaC.x/1.15+.5)));vec3 c=mix(vec3(.37,.36,.335),vec3(.27,.26,.245),r)*(.85+.25*gn(q,7.,fw))*(.9+.16*mix(pl,.5,smoothstep(.4,1.4,fw)));c*=1.-.4*j;c=mix(c,vec3(.24,.19,.14)*(.8+.4*gn(q,5.,fw)),smoothstep(.72,.8,fbm(q*.13)));
    #ifndef LEVE
    c=mix(c,vec3(.13,.17,.06),smoothstep(.35,.8,j)*smoothstep(.55,.75,vn(q*.6+4.))*.8);float tr=abs(vn(q*1.7+vn(q*6.)*.35)-.5);c*=1.-.35*smoothstep(.012,.0,tr)*step(.55,vn(q*.21+2.))*smoothstep(.1,.02,fw);
    #endif
    ${PELE.calc}diffuseColor.rgb=c;float pg=vaP.x>90.?.12:exp(-pow(mod(vaC.y-vaP.y-5.+16.,32.)-16.,2.)/70.)*exp(-pow(vaC.x-vaP.x,2.)/70.);brilho=c*vec3(1.,.62,.28)*uNoite*(.05+pg*2.6);`, true),
  meio: material({}, [["vec2", "aG"]], "", `float cai=step(5.,vaG.y),gy=vaG.y-cai*10.,n=vn(vL.xz*3.),j=smoothstep(.03,.0,abs(fract(vaG.x)-.5)-.47+.0);vec3 c=mix(vec3(.4,.39,.365),vec3(.3,.29,.27),n);c=mix(c,vec3(.74,.73,.69)*(.75+.3*n),cai*step(gy,1.25)*smoothstep(.2,.42,vn(vL.xz*2.3)+.12));c*=.72+.28*j;c*=gy<1.?.55+.45*gy:1.;c=mix(c,vec3(.32,.31,.29)*(.8+.3*n),smoothstep(1.2,1.5,gy));${PELE.meio}diffuseColor.rgb=c;brilho=c*vec3(1.,.62,.28)*uNoite*.5;`, false, false, "meio"),
  rua: material({}, [["vec2", "aU"], ["vec4", "aI"], ["vec3", "aE"]], "", `
    float u=vaU.x,s=vaU.y,hw=vaI.x,urb=step(9.5,vaI.y),tp=vaI.y-urb*10.,L=vaE.x,fl=vaE.y;vec2 q=vL.xz;float fw=max(length(fwidth(q)),.004);
    vec2 gs=uDir(s);float gr=vn(q*24.)*exp(-fw*14.),man=fbm(q*.35);vec3 as=vec3(.07,.071,.074)*(.78+.5*man)+gr*.035;as*=1.-.18*smoothstep(.68,.7,vn(floor(q*.22)*7.7))*smoothstep(.0,.03,.5-abs(fract(q.x*.22)-.5));{float fx=fbm(vec2(u*2.6,s*.035));as*=.82+.36*fx;}as=mix(as,as*1.16,smoothstep(.25,.1,abs(abs(fract((u+hw)/3.4)-.5)-.24))*.35);
    asp=.82-.12*man;
    #ifndef LEVE
    float pertoA=smoothstep(.09,.012,fw);relevo=(vec2(vn(q*19.),vn(q*19.+31.))-.5)*.3*pertoA;
    #endif
    ${PELE.rua}
    ${VELHO.base}
    if(tp>4.5){as=mix(vec3(.3,.19,.11),vec3(.4,.27,.17),man)*(.75+.4*vn(q*5.));as*=1.-.25*smoothstep(.5,.2,abs(abs(u)-.75));asp=1.;}
    else if(hw<90.){
      float dA=s-vaI.z,dB=L-s-vaI.w,m=min(dA,dB),on=smoothstep(.0,.3,m),ds=0.;vec3 br=vec3(.72,.72,.69),am=vec3(.75,.47,.07),cor=br;float a=fwidth(u)*.7+.003,dash=smoothstep(.06,-.06,abs(fract(s/8.)-.25)-.22);
      #define LIN(x,w) smoothstep(w+a,w-a,abs(u-(x)))
      if(tp>.5){
        if(tp>3.5){float n=max(1.,floor(hw*2./3.4+.5)),f=(u+hw)/(hw*2.)*n;ds=smoothstep(.075+a,.075-a,abs(fract(f+.5)-.5)*hw*2./n)*step(.4,f)*step(f,n-.4)*smoothstep(.06,-.06,abs(fract(s/12.)-.25)-.17);float bd=max(LIN(-hw+.32,.08),LIN(hw-.32,.08));if(bd>ds){ds=bd;cor=am;}}
        else if(tp<1.5){float y=hw>4.4?max(LIN(-.12,.055),LIN(.12,.055)):LIN(0.,.06)*dash;ds=y;cor=am;}
        else if(tp<2.5){float y=max(LIN(-.14,.06),LIN(.14,.06));float w=max(LIN(-hw*.5,.06),LIN(hw*.5,.06))*dash;ds=max(y,w);cor=y>w?am:br;}
        else {float n=max(1.,floor(hw*2./3.4+.5)),f=(u+hw)/(hw*2.)*n;float w=smoothstep(.065+a,.065-a,abs(fract(f+.5)-.5)*hw*2./n)*step(.4,f)*step(f,n-.4)*dash;ds=w;}
        if(urb<.5&&tp<3.5){float bd=max(LIN(-hw+.35,.06),LIN(hw-.35,.06));if(bd>ds){ds=bd;cor=br;}}
      }
      ds*=on;
      // remendos, trincas, óleo, bueiros e sarjeta
      float bd2=hw-abs(u);{vec2 rc=vec2(floor(s/11.),floor((u+hw)/3.3)),rf=vec2(fract(s/11.)*11.,fract((u+hw)/3.3)*3.3);float rh=h21(rc+floor(L)*.37),x0=.6+rh*17.-floor(rh*17.),x1=x0+2.+4.*h21(rc+3.);float dr=min(min(rf.x-x0,x1-rf.x),min(rf.y-.35,2.75-rf.y))+(vn(q*3.)-.5)*.12;float rm=clamp(((tp>3.5?.05:.17*(1.-nv)+.24*ve)-rh)*40.,0.,1.)*step(3.3,hw*2.-.1);as=mix(as,vec3(.043,.044,.047)*(1.+2.*ve*fract(rh*91.7))*(.85+.4*vn(q*17.)),rm*smoothstep(-.02-fw,.02+fw,dr)*.75);as=mix(as,vec3(.02),rm*smoothstep(.05+fw,.0,abs(dr))*.7);cr*=1.-.75*rm*smoothstep(-.02,.02,dr);}
      #ifndef LEVE
      {float nf=max(1.,floor(hw*2./3.4+.5)),lc=abs(fract((u+hw)/(hw*2.)*nf)-.5)*hw*2./nf;as*=1.-.16*(1.-.6*nv)*smoothstep(.45,.0,lc)*(.4+.9*vn(vec2(u*3.,s*.11)));if(fl>.5)as*=1.-.3*smoothstep(.14,.03,abs(lc-.78))*smoothstep(.45,.75,vn(vec2(floor(u/1.7)*9.,s*.06)))*smoothstep(26.,5.,min(fa0(fl)>.5?dA:99.,fl>1.5?dB:99.));}
      #endif
      ${VELHO.beira}
      if(urb>.5){float cs=mod(s+L*3.7,41.)-20.5,cu=u-hw*(fract(L*.77)-.5)*1.1,cd=length(vec2(cs,cu));if(cd<.5){float an=smoothstep(.43+fw,.41-fw,cd),jt=smoothstep(.03+fw,.0,abs(cd-.42)),de=step(.5,fract(cs*9.))*step(.5,fract(cu*9.));as=mix(as,mix(vec3(.09,.085,.08),vec3(.15,.145,.135),de*smoothstep(.05,.01,fw)),an);as*=1.-.75*jt;asp=mix(asp,.42,an);ds*=1.-an;cr*=1.-an;}
        float sj=smoothstep(.38+fw,.36-fw,bd2);as=mix(as,vec3(.25,.243,.225)*(.7+.5*vn(q*2.3))*(1.-.35*smoothstep(.03,.0,abs(fract(s/3.)-.5)*3.)),sj);as=mix(as,vec3(.15,.115,.07),smoothstep(.6,.05,bd2)*smoothstep(.5,.72,vn(vec2(s*.5,u*3.)))*.7);ds*=1.-sj;cr*=1.-.7*sj;
        float bl=abs(mod(s+L*1.3,47.)-23.5);if(bl<.62&&bd2<.5){float b2=step(.05,bd2)*step(bl,.55);as=mix(as,mix(vec3(.015),vec3(.17,.165,.16),step(.55,fract(bl*7.))),b2);}
        // quebra-molas pintado no meio das ruas de bairro (a física em jogo.js usa a mesma conta)
        if(tp<1.5&&L>110.&&hw<4.6){float lb=s-L*.5;if(abs(lb)<1.25){float hz=step(.5,fract((u+abs(lb)*.9)/1.1));as=mix(mix(vec3(.07),vec3(.72,.47,.05),hz)*(.7+.4*vn(q*4.)),as,.18);ds=0.;relevo+=-gs*sin(lb*2.51)*.16;as*=1.-.22*smoothstep(-.2,1.2,abs(lb));}}
      }
      float fa=mod(fl,2.),fb=step(1.5,fl);for(int i=0;i<2;i++){float d=i==0?dA:dB,ok=i==0?fa:fb,ld=i==0?-1.:1.;if(ok>.5){
        float z=step(.5,d)*step(d,3.6)*smoothstep(.27,.23,abs(fract(u/.95)-.5))*step(abs(u),hw-.3);float ln=step(4.4,d)*step(d,4.85)*step(abs(u),hw-.2)*(tp>2.5?(i==0?0.:1.):step(0.,u*ld));float zz=max(z,ln);if(d<5.)ds*=step(d,.0);if(zz>ds){ds=zz;cor=br;}}}
      // beira comida pela terra na estrada; na rua, folha seca que o vento junta na sarjeta
      #ifndef LEVE
      if(bd2<1.7&&tp<4.5){vec4 fo=texture(tAlfa,vec3(q*.37,3.));if(urb<.5){if(tp<3.5){float te=smoothstep(.0,.07,min(fo.g*.75-.17,.25)-bd2)*on,po=smoothstep(.8,.0,bd2)*fo.g;as=mix(as,vec3(.19,.145,.09),po*.3);as=mix(as,mix(vec3(.15,.115,.07),vec3(.11,.115,.05),fo.g),te);ds*=1.-te;asp=mix(asp,1.,te);}}
        else{float ju=smoothstep(1.5,.15,bd2)*smoothstep(.35,.75,vn(vec2(s*.09,L+sign(u)*7.))),fq=fo.a*smoothstep(-.02,.06,ju-fo.r);as=mix(as,mix(vec3(.21,.13,.055),vec3(.09,.055,.028),fract(fo.r*7.)),fq*.9);ds*=1.-fq;}}
      #endif
      ${MOLHADO}
      ${VELHO.tinta}as=mix(as,cor,ds);asp=mix(asp,.6,ds);
      ESPELHO_POCA
      float pg=exp(-pow(mod(s-vaI.z-5.+16.,32.)-16.,2.)/70.)*exp(-pow(u-hw,2.)/70.);brilho=as*vec3(1.,.62,.28)*uNoite*urb*pg*3.2;
    }ESPELHO_LISO
    ${VELHO.fim}
    diffuseColor.rgb=as;`, true),
  pred: material({ shadowSide: THREE.FrontSide /* a parede no sol fazia sombra nela mesma, em listras que tremiam */ }, [["vec2", "aF"], ["vec4", "aB"]], "", `
    float sd=vaB.x,tp=vaB.y,H=vaB.z,L=vaB.w,u=vaF.x,v=vaF.y;vec2 fw2=fwidth(vaF);float px=max(max(fw2.x,fw2.y),.002);
    float r1=h21(vec2(sd*91.,3.)),r2=h21(vec2(sd*47.,8.)),r3=h21(vec2(sd*13.,5.));
    vec3 c=r1<.17?vec3(.72,.68,.6):r1<.3?vec3(.72,.55,.32):r1<.42?vec3(.42,.56,.6):r1<.53?vec3(.66,.42,.33):r1<.64?vec3(.5,.6,.46):r1<.78?vec3(.76,.75,.72):r1<.88?vec3(.6,.42,.47):vec3(.5,.47,.43);
    float suj=fbm(vec2(u*.5+sd*50.,v*.25))*.5+vn(vec2(u*3.,v*.35+sd*9.))*.25;
    bool tij=tp<.5&&r2<.24;if(tij){float ln=floor(v/.2);vec2 b=vec2(u/.38+mod(ln,2.)*.5,v/.2);vec2 f=abs(fract(b)-.5);float mt=max(smoothstep(.455,.49,f.x),smoothstep(.41,.47,f.y))*smoothstep(.12,.02,px);c=mix(vec3(.5,.235,.125)*(.75+.4*h21(floor(b)+sd)),vec3(.45,.42,.38),mt);}
    c*=1.04-.42*suj;c*=1.-.28*smoothstep(.7,.0,v);asp=.92;
    if(tp>1.5&&tp<2.5){c=mix(vec3(.6,.585,.55),vec3(.45,.45,.44),r1)*(r2<.2?vec3(1.,.9,.78):vec3(1.))*(1.06-.4*suj);}
    float fh=3.,n=max(1.,floor(L/(tp>1.5&&tp<2.5?2.3:3.1)+.35)),cw=L/n,an=floor((v+.001)/fh),cx=floor(u/cw);vec2 q=vec2(fract(u/cw)*cw-cw*.5,v-an*fh);float topo=step((an+1.)*fh,H+.35);
    float ce=h21(vec2(cx+sd*77.,an+sd*31.));float ww=tp>1.5&&tp<2.5?.82:.62,y0=tp>1.5&&tp<2.5?.75:1.02,y1=2.2;
    float aa=px*.8;float jan=smoothstep(ww+aa,ww-aa,abs(q.x))*smoothstep(y0-aa,y0+aa,q.y)*smoothstep(y1+aa,y1-aa,q.y)*topo*step(1.6,L)*step(ce,.86);
    float mol=smoothstep(ww+.1+aa,ww+.1-aa,abs(q.x))*smoothstep(y0-.1-aa,y0-.1+aa,q.y)*smoothstep(y1+.08+aa,y1+.08-aa,q.y)*topo*step(1.6,L)*step(ce,.86);
    if(tp>2.5){jan*=step(3.,v);mol*=step(3.,v);c=mix(c,vec3(.42,.44,.46)*(.85+.15*step(.5,fract(u*3.))),.75);}
    bool ter=an<.5;float porta=0.;vec3 cp=vec3(.2,.12,.07);
    if(ter&&tp<2.5){if(tp>.5&&tp<1.5||tp>1.5){float lj=smoothstep(cw*.5-.18+aa,cw*.5-.18-aa,abs(q.x))*step(q.y,2.55)*step(1.6,L);float ab=step(.45,h21(vec2(cx,sd*19.)));vec3 gr=mix(vec3(.5),vec3(.18,.27,.42),r3)*(.72+.28*smoothstep(.2,.8,abs(fract(q.y*7.)*2.-1.)));c=mix(c,ab>.5?mix(vec3(.05,.052,.055),.5+.5*cos(vec3(0.,1.7,3.6)+floor(u*4.)*2.3+floor(v*2.6)*4.1)*vec3(1.),.08*step(.25,fract(v*2.6))*step(.12,fract(u*4.))*step(v,2.1)):gr,lj);if(ab>.5){asp=mix(asp,.12,lj);brilho+=vec3(1.,.86,.62)*lj*uNoite*(.08+.72*step(h21(vec2(cx+5.,sd*37.)),uAcesas*1.5))*(.5+.5*vn(vec2(u*2.,v*2.)));}
        float pl=step(2.6,v)*step(v,3.25)*step(1.6,L)*step(abs(q.x),cw*.5-.05);vec3 ct=.5+.5*cos(6.283*(h21(vec2(cx*3.+1.,sd*61.))+vec3(0.,.33,.67)));float lm=dot(ct,vec3(.33));ct=mix(vec3(lm),ct,.55)*(.3+.35*h21(vec2(sd*5.,cx)));pl*=step(.3,h21(vec2(cx*2.+4.,sd*83.)));float le=step(.56,vn(vec2(q.x*5.+sd*40.,floor(cx)*7.)))*step(abs(v-2.92),.14)*step(abs(q.x),cw*.32);c=mix(c,mix(ct,vec3(.92),le),pl);brilho+=ct*pl*uNoite*(.06+.8*step(h21(vec2(cx+5.,sd*37.)),.15+uAcesas*1.4));jan=0.;mol=0.;}
      else if(cx==floor(h21(vec2(sd*7.,L))*n)&&L>2.5){float g=step(abs(q.x),.48)*step(q.y,2.12);porta=g;c=mix(c,mix(cp,vec3(.45,.46,.47),step(.5,r3))*(.8+.2*step(.12,abs(fract(q.x*4.)-.5))),g);jan=0.;mol=0.;}}
    c=mix(c,vec3(.7,.69,.66),mol*(1.-jan)*(tij?.5:.9));
    if(jan>.01){float cx2=smoothstep(.03+aa,.03-aa,min(abs(q.x),abs(abs(q.x)-ww+.03)));float cort=step(.55,h21(vec2(cx*5.+an,sd*23.)))*step(0.,q.x*(ce-.4));vec3 vd=mix(vec3(.035,.045,.055),vec3(.32,.3,.27),cort*.55);float gd=tp<.5&&ter?smoothstep(.025+aa,.025-aa,abs(fract(q.x/.14)-.5)*.14):0.;vd=mix(vd,vec3(.55),max(cx2,gd*.8));c=mix(c,vd,jan);asp=mix(asp,cort>.5?.5:.07,jan);
      float ac=smoothstep(.02,.0,h21(vec2(cx*9.+sd*3.,an*5.))-uAcesas),tt=h21(vec2(cx*3.1+sd*17.,an*7.3));vec3 lz=tt<.46?vec3(1.,.62,.28):tt<.7?vec3(1.,.78,.48):tt<.89?vec3(.84,.92,1.):vec3(.34,.5,1.)*(.55+.6*vn(vec2(uTempo*2.3,tt*90.)));brilho+=lz*jan*ac*uNoite*(.3+.55*fract(tt*7.))*(1.15-.4*abs(q.x)/ww)*(1.-.5*cort)*(1.-cx2)*(1.-gd);}
    if(tp>1.5&&tp<2.5&&v>3.){float fx=step(.45,r3);float bm=smoothstep(.62,.66,q.y)*smoothstep(2.4,2.36,q.y);float pil=smoothstep(.16,.13,cw*.5-abs(q.x));c=mix(c,c*.62,fx*bm*(1.-jan)*(1.-pil));c*=1.+.1*pil;}
    if(tp>1.5&&tp<2.5){float sc=step(.5,r2)*smoothstep(.0,.04,q.y)*step(q.y,1.)*step(cw*.5-abs(q.x),cw*.5)*step(3.,v)*step(mod(cx,2.),.5);c=mix(c,c*.72,sc*(1.-jan));}
    float lj2=smoothstep(.16,.12,abs(v-an*fh))*step(2.5,v);c*=1.-.18*lj2;c=mix(c,c*1.15,step(H-.3,v));
    c*=1.-.3*smoothstep(1.1,.0,v);
    ${PELE.pred}
    #ifdef LEVE
    c*=(1.-.2*smoothstep(2.4,.0,v))*(1.-.22*smoothstep(H-.9,H,v)); // faz as vezes da oclusão em tela, que o leve não tem
    #endif
    brilho+=c*vec3(1.,.6,.28)*uNoite*(.34*exp(-v*.2)*(.35+.8*vn(vec2(u*.07+sd*9.,2.)))+.012);
    diffuseColor.rgb=c;`, false, true, "pred"),
  // muro, cerca, capim, barranco, casinha, gado... (worker, parte 8). aV: cor e tipo
  vida: material({ shadowSide: THREE.FrontSide }, [["vec4", "aV"]], "", `float tp=floor(vaV.a*6.375+.5),w=pix(),y=vL.y;vec3 c=vaV.rgb*vaV.rgb;vec2 q=vec2(vL.x+vL.z,y);float n=gn(vL.xz+y*vec2(.7,1.3),1.9,w)*.6+gn(vL.xz*1.3-y*vec2(1.1,.6),6.,w)*.4;if(tp<.5||tp>2.5&&tp<4.5)n=gn(q*vec2(1.,.45),1.1,w)*.6+gn(q*vec2(1.,.3)+9.,5.,w)*.4;
    if(tp<.5)c*=(.78+.4*n)*(.72+.28*smoothstep(0.,.5,y));
    else if(tp<1.5){brilho=c*uNoite*3.;}
    else if(tp<2.5)c*=(.55+.75*smoothstep(0.,.7,y))*(.85+.3*n);
    else if(tp<3.5)c*=(.75+.35*mix(step(.5,fract(q.x*4.)),.5,smoothstep(.05,.2,w)))*(.8+.3*n);
    else if(tp<4.5){vec2 b=vec2(q.x*2.4+step(.5,fract(y*2.5))*.5,y*5.);vec2 f=abs(fract(b)-.5);c*=(.75+.4*n)*(1.-.3*max(step(.45,f.x),step(.42,f.y))*smoothstep(.12,.03,w))*(.65+.35*smoothstep(0.,.6,y));}
    else c*=.62+.75*n;
    ${PELE.vida}
    if(tp<.5||tp>1.5)brilho=c*mix(tp>1.5&&tp<2.5?vec3(.6,.6,.45):vec3(.05,.055,.06),vec3(.055,.075,.13),uNoite);diffuseColor.rgb=c;`, false, true, "vida"),
  mur: material({}, [["vec2", "aC"]], "", `float n=fbm(vaC*vec2(.5,2.)),m=vn(vaC*vec2(4.,9.));vec3 c=vec3(.33,.325,.305)*(.72+.5*n)*(.9+.2*m);c*=1.-.45*smoothstep(.35,.0,vaC.y);\n#ifdef LEVE\nc*=1.-.25*smoothstep(1.3,.0,vaC.y);\n#endif\nc*=1.-.35*smoothstep(.03,.0,abs(fract(vaC.x/6.)-.5)*6.);c=mix(c,c*.55,smoothstep(.55,.75,vn(vec2(vaC.x*1.3,vaC.y*.5)))*smoothstep(.2,.9,vaC.y));${PELE.mur}diffuseColor.rgb=c;`, false, true, "mur"),
  telha: material({ flatShading: true }, [["vec2", "aS"]], "", `float sd=vaS.x;vec2 q=vL.xz;float n=fbm(q*.7);vec3 c;if(vaS.y>.5){c=mix(vec3(.42,.17,.085),vec3(.3,.135,.08),n);float f=exp(-length(vViewPosition)*.02);c*=1.-.35*f*smoothstep(.2,.5,abs(fract((q.x+q.y)*3.2)-.5));}else{c=mix(vec3(.4,.39,.37),vec3(.25,.245,.235),n);if(vaS.y<-.5)c=mix(vec3(.2,.225,.24),vec3(.2,.12,.08),smoothstep(.55,.85,n)*.6);}${PELE.telha}diffuseColor.rgb=c*(.85+.3*sd);`, false, true),
};
{ const f = MAT.vida.onBeforeCompile; MAT.vida.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;"); }; }
// asfalto molhado que espelha a cena; no leve o desenho fica como era
{ const f = MAT.rua.onBeforeCompile; MAT.rua.onBeforeCompile = (s) => { f(s); Object.assign(s.uniforms, ASF); s.vertexShader = VELHO.vert(s.vertexShader); s.fragmentShader = s.fragmentShader.replace("uniform vec2 uReg;", VELHO.topo + "uniform vec2 uReg;").replace("ESPELHO_POCA", LEVE ? "" : ESPELHO.poca).replace("ESPELHO_LISO", LEVE ? "" : ESPELHO.liso); if (LEVE) return; Object.assign(s.uniforms, ESP); s.fragmentShader = s.fragmentShader.replace("#define LUA", ESPELHO.topo(ALTA) + "\n#define LUA").replace("brilho=vec3(0.);", "brilho=vec3(0.);poca=filme=0.;").replace("#include <lights_fragment_end>", ESPELHO.luz); }; }
// parede: aB chega apertado (ver parede() no worker); o desenho continua com a posição na parede (vaF) e seed, tipo, altura, largura (vaB)
{ const f = MAT.pred.onBeforeCompile; MAT.pred.onBeforeCompile = (s) => { f(s); s.vertexShader = s.vertexShader.replace("attribute vec2 aF;", "").replace("attribute vec4 aB;", "attribute vec3 aB;").replace("vaF=aF;vaB=aB;", "float cod=floor(aB.y/1024.),canto=mod(cod,4.);vaB=vec4(aB.x,mod(floor(cod/4.),4.)+floor(cod/16.)*.1,aB.y-cod*1024.,aB.z);vaF=vec2(aB.z*(canto>1.5?.5:canto),position.y);"); }; }
// casa que tem modelo 3D: a caixa some onde ele aparece (bairros.js)
for (const m of [MAT.pred, MAT.telha]) { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); SOME(s); }; }
// caixas da vida no modo leve: uma forma só, repetida. aX: lugar e afinamento do topo; aD: tamanho e se tem tampa; aR: giro
const CAIXA = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aX,aD;attribute vec2 aR;").replace("#include <beginnormal_vertex>", "vec3 objectNormal=vec3(normal.x*aR.x-normal.z*aR.y,normal.y,normal.x*aR.y+normal.z*aR.x);").replace("#include <begin_vertex>", "vec3 cp=position*vec3(aD.x,aD.y,aD.z);cp.xz*=mix(1.,aX.w,position.y);cp*=step(normal.y,aD.w+.5);vec3 transformed=aX.xyz+vec3(cp.x*aR.x-cp.z*aR.y,cp.y,cp.x*aR.y+cp.z*aR.x);").replace("vL=position;", "vL=transformed;"); };
MAT.caixa = new THREE.MeshStandardMaterial().copy(MAT.vida); MAT.caixa.onBeforeCompile = (s) => { MAT.vida.onBeforeCompile(s); s.vertexShader = s.vertexShader.replace("#include <begin_vertex>\n", "#include <begin_vertex>"); CAIXA(s); }; MAT.caixa.customProgramCacheKey = () => "caixa";
const SOMB_CAIXA = new THREE.MeshDepthMaterial(); SOMB_CAIXA.onBeforeCompile = CAIXA; SOMB_CAIXA.customProgramCacheKey = () => "caixa";
const FORMA_CAIXA = () => { const p = [], n = [], i = []; for (const [c, m] of [[[[-1, -1], [1, -1]], [0, -1]], [[[1, -1], [1, 1]], [1, 0]], [[[1, 1], [-1, 1]], [0, 1]], [[[-1, 1], [-1, -1]], [-1, 0]]]) { const q = p.length / 3; for (const [[x, z], y] of [[c[0], 0], [c[1], 0], [c[1], 1], [c[0], 1]]) { p.push(x / 2, y, z / 2); n.push(m[0], 0, m[1]); } i.push(q, q + 2, q + 1, q, q + 3, q + 2); } for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x / 2, 1, z / 2); n.push(0, 1, 0); } i.push(16, 18, 17, 16, 19, 18); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i); return g; };
// céu (1) e chão vêm depois dos sólidos: o que está tapado nem é calculado. Entre si o chão é pintado em camadas, sem gravar profundidade
const ORD = { chao: 2, verde: 3, agua: 4, calc: 5, rua: 6 };

// ---------- postes, placas e luzes ----------
let GEO;
export function geometrias() {
  const lamp = new THREE.BoxGeometry(.6, .1, .24); lamp.translate(2, 7.27, 0);
  const poste = LEVE ? mergeGeometries([new THREE.CylinderGeometry(.1, .17, 8.4, 6, 1, true).translate(0, 4.2, 0), new THREE.CylinderGeometry(.035, .045, 1.95, 3, 1, true).rotateZ(-1.45).translate(.95, 7.22, 0), new THREE.BoxGeometry(.12, .12, 2).translate(0, 8.1, 0)]) : mergeGeometries([new THREE.CylinderGeometry(.1, .17, 8.4, 8).translate(0, 4.2, 0), new THREE.CylinderGeometry(.035, .045, 1.95, 6).rotateZ(-1.45).translate(.95, 7.22, 0), new THREE.BoxGeometry(.12, .12, 2).translate(0, 8.1, 0), new THREE.BoxGeometry(.08, .08, .9).translate(.1, 6.72, 0), ...[-.9, -.3, .3, .9].map((z) => new THREE.CylinderGeometry(.03, .05, .16, 6).translate(0, 8.24, z))]);
  const cx = new THREE.CylinderGeometry(.75, .62, .95, 12); cx.translate(0, .5, 0);
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; const cg = cv.getContext("2d"); cg.fillStyle = "#e9a312"; cg.fillRect(0, 0, 128, 128); cg.strokeStyle = "#0d0d0d"; cg.lineWidth = 30; cg.lineJoin = "miter"; cg.beginPath(); cg.moveTo(36, -4); cg.lineTo(88, 64); cg.lineTo(36, 132); cg.stroke(); const ctx = new THREE.CanvasTexture(cv); ctx.colorSpace = THREE.SRGBColorSpace; ctx.anisotropy = 8;
  const placa = new THREE.PlaneGeometry(.78, .92).translate(0, 1.72, .03), pp = new THREE.CylinderGeometry(.03, .03, 1.5, 6).translate(0, 1.35, 0), mpl = new THREE.MeshStandardMaterial({ map: ctx, side: THREE.DoubleSide, roughness: .45, emissiveMap: ctx, emissive: 0xffffff, emissiveIntensity: .12 });
  GEO = { placa, pp, mpl, poste, lamp, cx,
    mp: new THREE.MeshStandardMaterial({ color: 0x8a8780, roughness: .95 }), ml: new THREE.MeshStandardMaterial({ color: 0xcccccc, emissive: 0xffa64d, emissiveIntensity: 0 }), mx: new THREE.MeshStandardMaterial({ color: 0x2f6fb3, roughness: .5 }), mf: new THREE.LineBasicMaterial({ color: 0x0b0b0d, transparent: true, opacity: .75 }) };
  // arame de cerca vai na mesma malha dos fios; de longe esmaece em vez de virar risco preto
  GEO.mf.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vA;").replace("#include <project_vertex>", "#include <project_vertex>\nvA=position.y<2.?.8*exp(mvPosition.z*.035):1.;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vA;").replace("#include <color_fragment>", "diffuseColor.a*=vA;"); };
  if (!LEVE) GEO.posteL = mergeGeometries([new THREE.CylinderGeometry(.1, .17, 8.4, 5, 1, true).translate(0, 4.2, 0), new THREE.CylinderGeometry(.035, .045, 1.95, 3, 1, true).rotateZ(-1.45).translate(.95, 7.22, 0), new THREE.BoxGeometry(.12, .12, 2).translate(0, 8.1, 0)]);
  // posto de gasolina e placa de beira de estrada: uma malha só, com cor por vértice e um desenho com marcas e avisos inventados. +Z olha pra quem vem na pista, -X é o lado da rua
  const pc = [], peca = (g, cor, luz = 0, tipo = 0) => { const n = g.attributes.position.count, k = new THREE.Color(cor), c = new Float32Array(n * 3), l = new Float32Array(n * 2); for (let i = 0; i < n; i++) { c.set([k.r, k.g, k.b], i * 3); l.set([luz, tipo], i * 2); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.setAttribute("aLuz", new THREE.BufferAttribute(l, 2)); pc.push(g); }, bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), pn = (w, h, x, y, z, r) => new THREE.PlaneGeometry(w, h).rotateY(r).translate(x, y, z), junto = () => mergeGeometries(pc.splice(0));
  peca(bx(9, .75, 14, -1.5, 5.15, 0), 0xe9e9e4, .12); peca(pn(13.4, .75, -6.03, 5.15, 0, -Math.PI / 2), 0xffffff, .9, 2); peca(bx(9.06, .12, 14.06, -1.5, 4.83, 0), 0xffffff, .5, 1); for (const x of [-4.1, 1.1]) for (const z of [-1, 1]) { peca(bx(.36, 4.8, .36, x, 2.4, z * 4.6), 0xdcdcd6); peca(bx(.55, 1.65, .85, x, .95, z * 1.7), 0xffffff, .15, 1); }
  peca(bx(1.9, 7, .3, -8.4, 3.5, 10.8), 0x3a3f43); for (const r of [0, 1]) peca(pn(1.8, 3.6, -8.4, 5.1, 10.8 + (r ? -.16 : .16), r * Math.PI), 0xffffff, .8, 3);
  if (!LEVE) for (const x of [-4.1, 1.1]) { peca(bx(1.1, .16, 11, x, .08, 0), 0xb9b6ad); for (const z of [-1, 1]) { peca(bx(.57, .42, .62, x, 1.42, z * 1.7), 0x14181b, .1); peca(bx(.6, .2, .5, x, .75, z * 1.7), 0x22262a); peca(bx(1.1, .05, 1.1, x, 4.76, z * 2.6), 0xfff4dd, 3); } }
  GEO.posto = junto(); peca(bx(.1, 2.7, .1, -1.2, 1.35, -.06), 0x6b6f70); peca(bx(.1, 2.7, .1, 1.2, 1.35, -.06), 0x6b6f70); peca(bx(3.1, 1.6, .05, 0, 2.5, -.03), 0x5a5e60); peca(pn(3.1, 1.55, 0, 2.5, .005, 0), 0xffffff, .1, 4); GEO.aviso = junto();
  const tx = { value: texAvisos() }; GEO.mv = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }); GEO.mv.customProgramCacheKey = () => "posto"; GEO.mv.onBeforeCompile = (s) => { s.uniforms.uTx = tx; s.uniforms.uNoite = U.noite;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aLuz;varying vec4 vP;varying float vMk;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{float r=fract(sin(dot(floor(instanceMatrix[3].xz),vec2(12.99,78.23)))*437.58),t=aLuz.y;vMk=floor(r*3.);float c=floor(r*8.);vP=vec4(t>3.5?vec2((mod(c,4.)+uv.x)*.25,1.-(floor(c/4.)+1.-uv.y)*.25):t>2.5?vec2((vMk+uv.x)*.125,uv.y*.5):vec2(.5+uv.x*.5,(vMk+uv.y)/6.),t,aLuz.x);}");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vP;varying float vMk;uniform sampler2D uTx;uniform float uNoite;").replace("#include <color_fragment>", "#include <color_fragment>\nif(vP.z>1.5)diffuseColor.rgb=texture2D(uTx,vP.xy).rgb;else if(vP.z>.5)diffuseColor.rgb=vMk<.5?vec3(.62,.05,.04):vMk<1.5?vec3(.8,.3,.02):vec3(.02,.3,.2);").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=diffuseColor.rgb*vP.w*uNoite;"); };
  // moita: volume de folhas baratinho pra mata fechada, arbusto e plantação. O tipo (0 mata, 1 arbusto, 2 lavoura) vem escondido na altura da instância
  { const n = 9, p = [], nn = [], ix = []; for (const [r, y] of [[.82, 0], [1, .42], [.66, .82]]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + y, q = r * (.82 + .36 * hash(i * 13 + 1, Math.round(y * 90))); p.push(Math.sin(a) * q * .5, y * (.88 + .24 * hash(i, 5)), Math.cos(a) * q * .5); nn.push(Math.sin(a) * r * .7, y * 1.2 + .3, Math.cos(a) * r * .7); } p.push(0, 1, 0); nn.push(0, 1, 0); for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); } for (let i = 0; i < n; i++) ix.push(2 * n + i, 2 * n + (i + 1) % n, 3 * n);
    const g = GEO.moita = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix);
    GEO.mm = material({ side: THREE.FrontSide }, [["float", "aF"]], "float lg=length(instanceMatrix[0].xyz),sd=fract(lg*97.31),tpo=floor(-instanceMatrix[3].y*100.+.5);vL=position*vec3(lg,length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))+sd*vec3(37.,0.,53.);vaF=tpo+.9*sd;vAlt=position.y;{float ds=length((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz),R=tpo<.5?uRm.x:uRm.y;transformed*=smoothstep(R,R*.8,ds);}", `float tp=floor(vaF),r=fract(vaF)/.9,n;vec3 lf=abs(cross(dFdx(vL),dFdy(vL)));n=texture(tAlfa,vec3((lf.y>max(lf.x,lf.z)?vL.xz:lf.x>lf.z?vL.zy:vL.xy)*(tp<.5?.22:.45),3.)).b;float ro=abs(dot(normalize(vNormal),normalize(vViewPosition)));if(ro<(tp<.5?.34:.6)*n+.12-.04*vAlt)discard;vec3 g=tp<.5?mix(vec3(.03,.07,.018),vec3(.085,.15,.035),r):tp<1.5?mix(vec3(.05,.085,.02),vec3(.13,.16,.05),r):mix(vec3(.09,.17,.03),vec3(.2,.24,.06),r);g=mix(g,mix(vec3(.12,.1,.045),vec3(.13,.15,.05),r),uReg.x*(tp>1.5?.4:.7));diffuseColor.rgb=g*(.35+1.3*n)*(.5+.65*smoothstep(-.1,.75,vAlt));brilho=diffuseColor.rgb*mix(vec3(.55,.58,.5),vec3(.18,.24,.36),uNoite);asp=1.;`);
    const f = GEO.mm.onBeforeCompile; GEO.mm.onBeforeCompile = (s) => { f(s); s.vertexShader = s.vertexShader.replace("attribute float aF;", "uniform vec2 uRm;varying float vAlt;").replace("vaF=aF;", ""); s.uniforms.uRm = RM; s.fragmentShader = s.fragmentShader.replace("varying float vaF;", "varying float vaF;varying float vAlt;"); }; GEO.mm.customProgramCacheKey = () => "moita"; }
  // sombra embaixo das árvores (multiplica o chão já pintado)
  GEO.disco = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); GEO.ms = new THREE.ShaderMaterial({ depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, uniforms: { uNoite: U.noite, tAlfa: ALFA }, vertexShader: "varying vec2 v,q;varying float d;void main(){v=uv*2.-1.;q=(instanceMatrix*vec4(position,1.)).xz*.37;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}", fragmentShader: "varying vec2 v,q;varying float d;uniform float uNoite;uniform mediump sampler2DArray tAlfa;void main(){float a=smoothstep(1.,.1,length(v));gl_FragColor=vec4(vec3(1.-a*(.42-.2*uNoite)*exp(-d*.004)),1.);" + (LEVE ? "" : /* folha caída: multiplica o chão, então pega a mesma luz e sombra dele */ "vec4 f=texture(tAlfa,vec3(q,3.));f.a*=smoothstep(-.02,.06,1.05-length(v)-f.r)*exp(-d*.018);gl_FragColor.rgb*=mix(vec3(1.),mix(vec3(2.3,1.35,.5),vec3(.8,.48,.28),fract(f.r*7.)),f.a);") + "}" });
  return GEO;
}
// 1024x512: em cima 8 avisos de estrada (256x128); embaixo 3 totens (128x256) e 3 letreiros (512x85). Marcas inventadas
function texAvisos() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"), esc = (t, x, y, px, cor, max) => { g.fillStyle = cor; g.font = `800 ${px}px Overpass,sans-serif`; g.fillText(t, x, y, max); }; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ddd"; g.fillRect(0, 0, 1024, 512);
  [["DIRIJA COM", "CUIDADO", "#f0b414", "#141414"], ["USE O CINTO", "DE SEGURANÇA", "#0d5c3a", "#fff"], ["NÃO JOGUE LIXO", "NA ESTRADA", "#0d5c3a", "#fff"], ["BORRACHARIA", "24 HORAS", "#f2efe6", "#b3151b"], ["CAFÉ E LANCHES", "LOGO À FRENTE", "#7a2f16", "#ffe7b0"], ["FRUTAS DA ROÇA", "CALDO DE CANA", "#e9e3c8", "#2c6b2f"], ["ANUNCIE", "AQUI", "#f4f4f0", "#1b3f8a"], ["COM SONO?", "PARE E DESCANSE", "#17498f", "#fff"]].forEach(([a, b, f, l], i) => { const x = i % 4 * 256, y = Math.floor(i / 4) * 128; g.fillStyle = f; g.fillRect(x, y, 256, 128); g.strokeStyle = l; g.lineWidth = 4; g.strokeRect(x + 8, y + 8, 240, 112); esc(a, x + 128, y + 45, 34, l, 220); esc(b, x + 128, y + 88, 34, l, 220); });
  [["JURUBA", "#cf3a30", "#fff"], ["CAJUÍ", "#e8952a", "#3a1402"], ["SERIGUÁ", "#2f9673", "#fff"]].forEach(([n, f, l], i) => { const x = i * 128; g.fillStyle = f; g.fillRect(x, 256, 128, 104); g.fillStyle = "#15191c"; g.fillRect(x, 360, 128, 152); g.fillStyle = l; g.beginPath(); g.arc(x + 64, 292, 22, 0, 7); g.fill(); g.fillStyle = f; g.beginPath(); g.moveTo(x + 64, 274); g.quadraticCurveTo(x + 84, 298, x + 64, 307); g.quadraticCurveTo(x + 44, 298, x + 64, 274); g.fill(); esc(n, x + 64, 338, 30, l, 112); ["GASOLINA", "ETANOL", "DIESEL"].forEach((t, j) => { esc(t, x + 64, 378 + j * 48, 16, "#cfd4d6", 110); esc(["6,19", "4,29", "5,99"][j], x + 64, 400 + j * 48, 28, "#ffd76a", 110); }); const y = 512 - (i + 1) * 512 / 6; g.fillStyle = f; g.fillRect(512, y, 512, 86); esc(n, 768, y + 46, 62, l, 480); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const RM = { value: new THREE.Vector2(900, 380) };
export const lampada = (n) => { if (GEO) { GEO.ml.emissiveIntensity = n * 5; } };

const comVaga = (o) => { const r = new Float32Array(o.length + 200).fill(-2); r.set(o); return r; };
const geo = (m, nomes) => { if (!m.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(m.p, 3)); nomes.forEach(([n, s, curto], i) => g.setAttribute(n, new THREE.BufferAttribute(m.a[i], s, !!curto))); g.setIndex(new THREE.BufferAttribute(m.i, 1)); g.computeBoundingSphere(); solta(g); return g; };
// a cópia da memória comum sai assim que a placa de vídeo recebe a dela: ninguém mais lê. Se a placa perder tudo, o pedaço é montado de novo (ver o construtor de Mundo)
const solta = (g) => { for (const a of [...Object.values(g.attributes), g.index]) if (a) a.onUpload(function () { this.array = null; }); };
const geoCaixas = (m, base) => { const n = m.f.length / 10; if (!n) return null; const g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(m.f, 10); g.setIndex(base.index); g.setAttribute("position", base.attributes.position); g.setAttribute("normal", base.attributes.normal); [["aX", 4, 0], ["aD", 4, 4], ["aR", 2, 8]].forEach(([q, s, o]) => g.setAttribute(q, new THREE.InterleavedBufferAttribute(b, s, o))); g.setAttribute("aV", new THREE.InstancedBufferAttribute(m.c, 4, true)); g.instanceCount = n;
  const x = new THREE.Box3(), v = new THREE.Vector3(); let r = 0; for (let i = 0; i < m.f.length; i += 10) { x.expandByPoint(v.set(m.f[i], m.f[i + 1], m.f[i + 2])); r = Math.max(r, Math.hypot(m.f[i + 4], m.f[i + 5] * 2, m.f[i + 6]) / 2); } g.boundingSphere = x.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += r; for (const a of [b, g.attributes.aV]) a.onUpload(function () { this.array = null; }); return g; };

// ---------- mundo: carrega e descarrega os pedaços ----------
// casas: [n, altura, x, z, ...] seguidos, como o worker manda. Vira uma grade de 64 m com o anel sempre no mesmo sentido.
export function gradeCasas(a) { const g = new Map(); for (let i = 0; i < a.length;) { const n = a[i], h = a[i + 1], p = Array.from(a.slice(i + 2, i + 2 + n * 2)); i += 2 + n * 2; let s = 0; for (let j = 0; j < n; j++) { const k = (j + 1) % n; s += p[j * 2] * p[k * 2 + 1] - p[k * 2] * p[j * 2 + 1]; } if (s < 0) { const q = []; for (let j = n - 1; j >= 0; j--) q.push(p[j * 2], p[j * 2 + 1]); p.splice(0, p.length, ...q); } const c = Math.floor(p[0] / 64) + "," + Math.floor(p[1] / 64); g.has(c) ? g.get(c).push({ h, p }) : g.set(c, [{ h, p }]); } return g; }
export function casasPerto(tiles, x, z, raio = 3) { const r = [], a = Math.floor(x / 64), b = Math.floor(z / 64); for (const t of tiles.values()) if (t.casas) for (let i = -raio; i <= raio; i++) for (let j = -raio; j <= raio; j++) { const l = t.casas.get((a + i) + "," + (b + j)); if (l) r.push(...l); } return r; }
export class Mundo {
  constructor(cena, qual, aviso, R, neblina) { const leve = qual === "leve"; LEVE = leve; ALTA = qual === "alta"; this.cena = cena; this.leve = leve; this.aviso = aviso; this.tiles = new Map(); this.nos = new Map(); this.grade = new Map(); this.w = []; this.seq = 0; this.cb = new Map(); this.falhas = 0; this.url = null; this.foraAte = 0; this.semF = []; this.semPausa = 0; this.cx = this.cz = 1e12;
    for (let i = 0; i < (leve ? 1 : 2); i++) this.trabalhador(i);
    // renda dos bairros (renda.js, no worker): baixa uma vez e vai junto com o primeiro pedaço, igual pros dois workers. Sem ela em 15 s, o mapa segue como sempre foi
    this.renda = Promise.race([fetch("mapa/renda.bin?v=" + VERSAO).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }), new Promise((_, no) => setTimeout(() => no(Error("demorou")), 15000))]).catch((e) => { console.warn("renda dos bairros", e.message); return null; }); texAsfalto(leve); carregaTex(R, leve);
    geometrias(); this.arvores = new Arvores(cena, R, qual, U.tempo, U.noite); this.espelha = new Set(leve ? [] : [GEO.mp, GEO.ml, this.arvores.ml, MAT.pred, MAT.telha, MAT.mur]); /* o que aparece no asfalto molhado: camada 2, só de perto */ this.cenario = new Cenario(cena, qual, U); this.grama = new Grama(cena, qual, U, GRAO, TINTA); this.recortes = new Recortes(cena, R, qual, U); this.bairros = new Bairros(cena, R, qual, U, this.cenario, this.arvores); this.juntas = new Juntas(cena, { poste: [GEO.poste, GEO.mp, 600, { corta: 1, sombra: 1, espelha: 1 }], ...(leve ? {} : { posteL: [GEO.posteL, GEO.mp, 1500, { corta: 1, sombra: 1, espelha: 1 }] }), lamp: [GEO.lamp, GEO.ml, 2000, { corta: 1, camada: 1, espelha: 1 }], cx: [GEO.cx, GEO.mx, 60, {}], disco: [GEO.disco, GEO.ms, 3000, { camada: 1, ordem: 6.35 /* depois dos cantos, antes das setas */ }], arv: [this.arvores.longa(3000), this.arvores.ml, 3000, { espelha: 1 }] }, leve); this.cenario.quebra = this.quebra = new Quebra(this, GEO, cena); this.andou = { x: 0, z: 0 }; const g = new THREE.PlaneGeometry(4200, 4200, 12, 12); g.rotateX(-Math.PI / 2); this.chao = new THREE.Mesh(g, MAT.chao); this.chao.renderOrder = ORD.chao; this.moita = new THREE.InstancedMesh(GEO.moita, GEO.mm, leve ? 1000 : 600); this.moita.count = 0; this.moita.frustumCulled = false; this.moita.receiveShadow = true; this.moita.layers.set(1); this.mx = 1e12; this.mz = 0; cena.add(this.moita); this.chao.receiveShadow = true; this.chao.frustumCulled = false; cena.add(this.chao);
    R.domElement.addEventListener("webglcontextrestored", () => { for (const [q, t] of this.tiles) if (t.g) { t.g.visible = t.pl.visible = false; this.pedir(q, t); } }); }
  // se o worker quebrar, devolve erro pra quem esperava e abre outro no próximo pedido
  trabalhador(i) { const w = this.w[i] = new Worker("mapa-worker.js?v=" + VERSAO); w.fila = new Set(); w.onmessage = ({ data }) => { w.fila.delete(data.id); const f = this.cb.get(data.id); this.cb.delete(data.id); f && f(data); }; w.onerror = (e) => { w.terminate(); w.morto = true; for (const id of w.fila) { const f = this.cb.get(id); this.cb.delete(id); f && f({ erro: "worker: " + (e.message || "não abriu") }); } }; return w; }
  endereco() { return this.endP ||= this.buscarEndereco().finally(() => { this.endP = null; }); }
  async buscarEndereco() { if (this.url) return this.url; const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch("https://tiles.openfreemap.org/planet", { signal: c.signal }); if (!r.ok) throw Error("mapa " + r.status); return this.url = (await r.json()).tiles[0]; } finally { clearTimeout(t); } }
  // posições reais dos semáforos (Overpass), guardadas no aparelho; uma consulta por vez e 60 s de folga quando o serviço recusa ou não responde
  semaforos(x, y) { const key = "sem_" + x + "_" + y; try { const s = localStorage.getItem(key); if (s) return Promise.resolve(JSON.parse(s)); } catch { }
    return performance.now() < this.semPausa ? Promise.resolve(null) : new Promise((ok) => { this.semF.push({ x, y, key, ok }); this.semAnda(); }); }
  async semAnda() { if (this.semOcup) return; this.semOcup = true; while (this.semF.length) { const q = this.semF.shift(); q.ok(performance.now() < this.semPausa || !this.tiles.has(q.x + "/" + q.y) ? null : await this.semBusca(q)); } this.semOcup = false; }
  async semBusca({ x, y, key }) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
    try { const b = [zLat(tileW(y + 1)), xLon(tileW(x)), zLat(tileW(y)), xLon(tileW(x + 1))].map((v) => v.toFixed(5));
      const r = await fetch("https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(`[out:json][timeout:8];node[highway=traffic_signals](${b});out skel;`), { signal: c.signal }); if (!r.ok) throw Error(r.status);
      const l = (await r.json()).elements.map((e) => [lonX(e.lon), latZ(e.lat)]); try { localStorage.setItem(key, JSON.stringify(l)); } catch { } return l; } catch { this.semPausa = performance.now() + 60000; return null; } finally { clearTimeout(t); } }
  // pedaços já vistos ficam no aparelho (o serviço manda guardar por 10 anos: max-age=315360000, public). Sem internet, serve o que tiver, mesmo de uma versão anterior do mapa
  async baixar(x, y) { let cx = null; try { cx = self.caches ? await caches.open("mapa") : null; } catch { }
    const guardado = async () => { try { const a = cx && (await cx.keys()).find((r) => r.url.endsWith(`/14/${x}/${y}.pbf`)), r = a && await cx.match(a); return r ? { buf: await r.arrayBuffer(), apaga: () => cx.delete(a) } : null; } catch { return null; } };
    if (performance.now() < this.foraAte) { const g = await guardado(); if (g) return g; }
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
    try { const u = (await this.endereco()).replace("{z}", 14).replace("{x}", x).replace("{y}", y); let g = null; try { g = cx && await cx.match(u); } catch { } if (g) return { buf: await g.arrayBuffer(), apaga: () => cx.delete(u) };
      const r = await fetch(u, { signal: c.signal }); if (!r.ok && r.status !== 404) throw Error("mapa " + r.status); const buf = r.ok ? await r.arrayBuffer() : new ArrayBuffer(0); if (cx && buf.byteLength) this.guardar(cx, u, new Response(buf)); return { buf };
    } catch (e) { const g = await guardado(); if (!g) throw e; this.foraAte = performance.now() + 30000; this.url = null; return g; } finally { clearTimeout(t); } }
  async guardar(cx, u, r) { try { await cx.put(u, r); const l = await cx.keys(); for (const a of l.slice(0, Math.max(0, l.length - 300))) await cx.delete(a); } catch { } }
  atualizar(P) {
    const raio = (this.leve ? 650 : 1000) / k(P.z), quer = new Set(); for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) quer.add(tileOf(P.x + dx * raio) + "/" + tileOf(P.z + dz * raio));
    const ve = P.v > 30 ? P.v * 9 / k(P.z) : 0; if (ve) quer.add(tileOf(P.x + Math.sin(P.ang) * (raio + ve)) + "/" + tileOf(P.z - Math.cos(P.ang) * (raio + ve))); const centro = this.centro = tileOf(P.x) + "/" + tileOf(P.z); for (const q of [centro, ...quer]) if (!this.tiles.has(q)) this.pedir(q);
    for (const [q, t] of this.tiles) if (!quer.has(q)) { const [x, y] = q.split("/").map(Number), d = Math.max(Math.abs((x + .5) * TS - 20037508.34 - P.x), Math.abs((y + .5) * TS - 20037508.34 - P.z)); if (d > TS / 2 + raio * 1.5 && !t.carregando) this.tirar(q, t); }
    const kk = k(P.z); lugarAsf(P, kk); for (const [q, t] of this.tiles) if (t.g) { const s = kk / t.K; if (t.sombPosto) t.sombPosto.castShadow = !this.leve && q === centro; t.g.scale.set(s, 1, s); t.g.position.set((t.X0 - P.x) * kk, 0, (t.Z0 - P.z) * kk); }
    // o desenho do chão (e a grama) sai do lugar no mapa, igual pros dois: conta a partir do canto de um bloco de 2 x 2 pedaços, com o k do meio dele. Com o k de agora o chão escorregaria de lado, porque k muda com a latitude
    const a = this.andou, B = TS * 2, bz = Math.floor(P.z / B) * B, kb = k(bz + TS); a.x = (P.x - Math.floor(P.x / B) * B) * kb; a.z = (P.z - bz) * kb; U.off.value.set(a.x, a.z); U.regiao.value.set(...regiao(zLat(P.z), xLon(P.x)));
    const m = this.novo; this.novo = false; this.moitas(P, kk, m); this.grama.atualizar(P, this.tiles, m); this.recortes.atualizar(P, this.tiles, m); this.arvores.atualizar(P, this.tiles, m); this.cenario.atualizar(P, this.tiles, m); this.bairros.atualizar(P, this.tiles, m);
    this.juntas.anda(P);
    // pedaço que acabou de chegar vem com tudo ligado, e quem volta pra pista salta de lugar: corta já neste quadro, sem esperar a vez
    if (m || Math.hypot(P.x - this.cx, P.z - this.cz) * kk > 60) { this.visiveis(P); this.longe(P); }
  }
  // uma malha de cada material que o mapa pode trazer, pra preparar os desenhos durante a carga
  amostras() { const g = new THREE.Group(), q = new THREE.PlaneGeometry(), s = q.clone(); s.deleteAttribute("normal"); const v = s.clone(); v.setAttribute("aV", new THREE.BufferAttribute(new Uint8Array(16), 4, true)); v.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(16), 4, true)); for (const m of Object.values(MAT)) if (this.leve || m !== MAT.caixa) g.add(new THREE.Mesh(m === MAT.pred ? q : m === MAT.vida || m === MAT.caixa ? v : s, m)); for (const m of [GEO.mp, GEO.ml, GEO.mx, GEO.mv, GEO.mpl, GEO.ms, GEO.mm, this.arvores.ml]) g.add(new THREE.InstancedMesh(q, m, 1)); g.add(new THREE.LineSegments(s, GEO.mf)); return g; }
  pronto(P) { const t = this.tiles.get(tileOf(P.x) + "/" + tileOf(P.z)); return !!(t && t.g); }
  // velho: pedaço que perdeu o desenho junto com a placa de vídeo. Fica valendo (parede, rua, carros) até o novo estar pronto, e os dois trocam no mesmo quadro
  async pedir(q, velho) {
    const t = { carregando: true }; if (!velho) this.tiles.set(q, t); const [x, y] = q.split("/").map(Number);
    try {
      // o pedaço onde você está não espera os semáforos; os vizinhos esperam um pouco
      const sem = this.semaforos(x, y), { buf, apaga } = await this.baixar(x, y), sinais = await Promise.race([sem, new Promise((ok) => setTimeout(() => ok(null), q === this.centro ? 0 : 2500))]), renda = await this.renda, id = ++this.seq;
      const d = await new Promise((ok) => { let w = this.w[id % this.w.length]; if (w.morto) w = this.trabalhador(id % this.w.length); this.cb.set(id, ok); w.fila.add(id); w.postMessage({ id, x, y, buf, sinais, renda: w.renda ? null : renda, leve: this.leve, reg: regiao(zLat(tileW(y + .5)), xLon(tileW(x + .5))) }, [buf]); w.renda = true; }); if (d.erro) { if (apaga && !d.erro.startsWith("worker")) apaga(); throw Error(d.erro); }
      if (this.falhas) this.aviso(this.falhas = 0); if (velho) { if (this.tiles.get(q) !== velho) return; this.tirar(q, velho); this.tiles.set(q, t); } this.construir(q, t, d);
    } catch (e) { console.warn("pedaço do mapa", q, e.message); this.falhas++; this.aviso(this.falhas); this.url = null; setTimeout(() => velho ? this.tiles.get(q) === velho && this.pedir(q, velho) : this.tiles.get(q) === t && this.tiles.delete(q), Math.min(20000, 2500 * this.falhas)); }
  }
  construir(q, t, d) {
    const g = new THREE.Group(); g.matrixAutoUpdate = true; Object.assign(t, { g, K: d.K, S: d.S, X0: tileW(d.x), Z0: tileW(d.y), par: d.par, colis: d.colis, CN: d.CN, lugares: d.lugares, casas: d.casas.length ? gradeCasas(d.casas) : null, reais: d.reais, extra: d.extra, arv: d.arv, obj: comVaga(d.obj), avisos: d.avisos, fios: d.fios, arame: d.arame, cercas: d.cercas, cerM: d.cerM, vida: [], cxs: [], postos: d.postos, moitas: d.moitas, recs: d.recs, arbs: d.arbs, mods: d.mods, grama: d.grama, gramaN: d.gramaN, postes: d.postes }); this.novo = true;
    const vez = (d.x % 2 + d.y % 2 * 2) * .01, add = (ge, m, o = 0, somb = 0) => { if (!ge) return; const me = new THREE.Mesh(ge, m); me.renderOrder = o && o + vez; /* ordem fixa entre vizinhos: pela distância ela virava com o volante e o chão piscava na emenda */ me.receiveShadow = true; me.castShadow = !!somb; g.add(me); return me; };
    add(geo(d.verde, [["aT", 1]]), MAT.verde, ORD.verde); add(geo(d.agua, []), MAT.agua, ORD.agua); add(geo(d.calc, [["aC", 2], ["aP", 2]]), MAT.calc, ORD.calc); add(geo(d.rua, [["aU", 2], ["aI", 4], ["aE", 3]]), MAT.rua, ORD.rua);
    t.ped = []; const ped = (me, lim, det) => { if (!me) return; t.ped.push([me, lim]); if (det) me.layers.set(1); /* camada 1: detalhe que o retrovisor não vê */ }; d.mur.forEach((m) => ped(add(geo(m, [["aC", 2]]), MAT.mur, 0, 1), this.leve ? 850 : 1200)); d.meio.forEach((m) => ped(add(geo(m, [["aG", 2]]), MAT.meio), this.leve ? 220 : 350, 1));
    { const caixa = (m, c, nomes, mat) => { const ge = geo(m, nomes); if (ge) { ge.setAttribute("aM", new THREE.BufferAttribute(c, 2)); solta(ge); } const me = add(ge, mat, 0, 1); if (me) me.customDepthMaterial = SOMB_TROCA; ped(me, this.leve ? 850 : 1500); }; d.pred.forEach((m, i) => caixa(m, d.cPred[i], [["aB", 3], ["normal", 4, 1]], MAT.pred)); d.tel.forEach((m, i) => caixa(m, d.cTel[i], [["aS", 2]], MAT.telha)); }
    d.vida.forEach((m, i) => ped(t.vida[i] = add(geo(m, [["aV", 4, 1], ["normal", 4, 1]]), MAT.vida, 0, 1), this.leve ? 330 : 300, 1));
    if (d.caixas) d.caixas.forEach((m, i) => { const me = t.cxs[i] = add(geoCaixas(m, this.caixa ||= FORMA_CAIXA()), MAT.caixa, 0, 1); if (me) me.customDepthMaterial = SOMB_CAIXA; ped(me, 330, 1); });
    { const P = new Map([[MAT.verde, ["verde", 3]], [MAT.agua, ["nada", 4]], [MAT.calc, ["calc", 5]], [MAT.rua, ["nada", 6]], [MAT.telha, ["nada", 7]]]); t.pl = this.grama.pedaco(g.children.filter((o) => P.has(o.material)).map((o) => [o.geometry, ...P.get(o.material)])); }
    // instâncias divididas em células pra só desenhar o que está perto
    const C = 5, cel = Array.from({ length: C * C }, () => ({ p: [], a: [], x: [] })), ci = (x, z) => Math.min(C - 1, Math.max(0, Math.floor(z / d.S * C))) * C + Math.min(C - 1, Math.max(0, Math.floor(x / d.S * C)));
    for (let i = 0; i < d.postes.length; i += 4) cel[ci(d.postes[i], d.postes[i + 1])][d.postes[i + 3] === 9 ? "x" : "p"].push(i); for (let i = 0; i < d.arv.length; i += PASSO_ARV) cel[ci(d.arv[i], d.arv[i + 1])].a.push(i);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), s = new THREE.Vector3(); t.cel = [];
    // cada célula guarda só as matrizes; quem desenha é juntas.js
    cel.forEach((c, j) => { const m = {}, mats = (n, l, f) => { if (!l.length) return; const a = m[n] = new Float32Array(l.length * 16); l.forEach((i, q) => { f(i); M.toArray(a, q * 16); }); }, fp = (i) => M.compose(V.set(d.postes[i], 0, d.postes[i + 1]), Q.setFromAxisAngle(Y, -d.postes[i + 2]), s.set(1, 1, 1)); mats("poste", c.p, fp); if (m.poste) m.lamp = m.poste; mats("cx", c.x, (i) => M.compose(V.set(d.postes[i], d.postes[i + 2] - .3, d.postes[i + 1]), Q.identity(), s.set(1, 1, 1)));
      mats("disco", c.a, (i) => { const r = d.arv[i + 2] * [3.9, 2.4, 3.1, 3.4, 1.3, 0, 0, 0, 0, 0, 4.2, 4.1, 3.5, 2.7, 2.8][d.arv[i + 4]]; M.makeScale(r, 1, r).setPosition(d.arv[i], 0, d.arv[i + 1]); }); const lo = this.arvores.longe(d.arv, c.a); if (lo) m.arv = lo.m;
      t.cel.push({ x: ((j % C) + .5) / C * TS + t.X0, z: (Math.floor(j / C) + .5) / C * TS + t.Z0, m, cor: lo && lo.cor }); });
    if (d.placas.length) { const n = d.placas.length / 4, pl = new THREE.InstancedMesh(GEO.placa, GEO.mpl, n), ps = new THREE.InstancedMesh(GEO.pp, GEO.mp, n); for (let i = 0; i < n; i++) { const [x, z, h, l] = d.placas.subarray(i * 4, i * 4 + 4); M.compose(V.set(x, 0, z), Q.setFromAxisAngle(Y, -h), s.set(l, 1, 1)); pl.setMatrixAt(i, M); ps.setMatrixAt(i, M); } pl.computeBoundingSphere(); ps.computeBoundingSphere(); pl.castShadow = true; pl.layers.set(1); ps.layers.set(1); g.add(pl, ps); }
    for (const [l, ge, n] of [[d.postos, GEO.posto, 3], [d.avisos, GEO.aviso, 4]]) if (l.length) { const me = new THREE.InstancedMesh(ge, GEO.mv, l.length / n); for (let i = 0; i < l.length; i += n) me.setMatrixAt(i / n, M.compose(V.set(l[i], 0, l[i + 1]), Q.setFromAxisAngle(Y, -l[i + 2]), s.setScalar(n > 3 ? l[i + 3] : 1))); me.computeBoundingSphere(); if (ge === GEO.posto) t.sombPosto = me; else t.av = me; me.receiveShadow = true; g.add(me); }
    if (d.fios.length || d.arame.length) { const p = []; for (let i = 0; i < d.arame.length; i += 4) { const [a, b, c, e] = d.arame.subarray(i, i + 4); for (const h of [.5, .85, 1.15]) p.push(a, h, b, c, h, e); } for (let i = 0; i < d.fios.length; i += 4) { const [a, b, c, e] = d.fios.subarray(i, i + 4); for (const [h, sag] of [[8.15, .5], [7.9, .7], [6.7, 1]]) for (let j = 0; j < 4; j++) for (const u of [j / 4, (j + 1) / 4]) p.push(a + (c - a) * u, h - sag * 4 * u * (1 - u), b + (e - b) * u); } const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); const fi = new THREE.LineSegments(lg, GEO.mf); t.fi = lg; fi.layers.set(1); g.add(fi); }
    // rede de ruas
    const N = d.nos.map((n) => { const key = (a, b) => Math.round(n.x / 4 + a) + "," + Math.round(n.z / 4 + b); if (n.borda) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const o = this.nos.get(key(a, b)); if (o && Math.hypot(o.x - n.x, o.z - n.z) < 3.5) { o.usos++; return o; } } const o = { x: n.x, z: n.z, r: n.r, sinal: n.sinal, e: [], usos: 1, key: key(0, 0) }; if (n.borda) this.nos.set(o.key, o); return o; });
    t.N = N; t.E = d.E.map((e) => { const o = { ...e, A: N[e.a], B: N[e.b], ac: [0], q }; const kk = d.K; for (let i = 1; i < e.pts.length; i++) o.ac.push(o.ac[i - 1] + Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]) * kk); o.len = o.ac[o.ac.length - 1] || .1; o.A.e.push(o); o.B.e.push(o);
      o.cel = new Set(); for (let i = 1; i < e.pts.length; i++) { const [a, b] = [e.pts[i - 1], e.pts[i]]; for (let x = Math.floor(Math.min(a[0], b[0]) / 80); x <= Math.floor(Math.max(a[0], b[0]) / 80); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / 80); z <= Math.floor(Math.max(a[1], b[1]) / 80); z++) o.cel.add(x + "," + z); } for (const c of o.cel) this.grade.has(c) ? this.grade.get(c).push(o) : this.grade.set(c, [o]); return o; });
    for (const o of g.children) o.matrixAutoUpdate = false; this.cena.add(g); t.carregando = false; this.mudou = true;
  }
  tirar(q, t) { this.tiles.delete(q); if (!t.g) return; this.novo = true; this.cena.remove(t.g); this.grama.planta.remove(t.pl); t.g.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); if (o.geometry.attributes.aCor) o.geometry.dispose(); } else if (o.geometry) o.geometry.dispose(); });
    for (const e of t.E) { e.morto = true; e.A.e.splice(e.A.e.indexOf(e), 1); e.B.e.splice(e.B.e.indexOf(e), 1); for (const c of e.cel) { const l = this.grade.get(c); l.splice(l.indexOf(e), 1); if (!l.length) this.grade.delete(c); } } for (const n of t.N) if (--n.usos <= 0) this.nos.delete(n.key); this.mudou = true; }
  // moitas em volta de você, uma malha só: mata até 900 m, arbusto e lavoura até 380 m (crescem na borda, sem aparecer do nada)
  moitas(P, kk, mudou) {
    const g = this.moita; if (mudou || Math.hypot(P.x - this.mx, P.z - this.mz) * kk > 35) { this.mx = P.x; this.mz = P.z; const L = [], { x: R0, y: R1 } = RM.value; for (const t of this.tiles.values()) if (t.moitas) { const s = kk / t.K, ox = (t.X0 - P.x) * kk, oz = (t.Z0 - P.z) * kk; if (ox > R0 || oz > R0 || ox + t.S * s < -R0 || oz + t.S * s < -R0) continue; for (let i = 0, l = t.moitas; i < l.length; i += 6) { const x = ox + l[i] * s, z = oz + l[i + 1] * s, d = Math.hypot(x, z); if (d < (l[i + 5] ? R1 : R0) + 36) L.push([d * (l[i + 5] ? 2.2 : 1), x, z, i, l]); } }
      if (L.length > g.instanceMatrix.count) { L.sort((a, b) => a[0] - b[0]); L.length = g.instanceMatrix.count; } const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), s = new THREE.Vector3(); L.forEach(([, x, z, i, l], n) => g.setMatrixAt(n, M.compose(V.set(x, -.01 * l[i + 5], z), Q.setFromAxisAngle(Y, -l[i + 4]), s.set(l[i + 2], l[i + 3], l[i + 5] === 2 ? 12.5 : l[i + 2] * .9)))); g.count = L.length; g.visible = L.length > 0; g.instanceMatrix.needsUpdate = true; }
    g.position.set((this.mx - P.x) * kk, 0, (this.mz - P.z) * kk);
  }
  visiveis(P, d = this.leve ? 420 : 800) { this.cx = P.x; this.cz = P.z; this.juntas.olha(P, this.tiles, d); this.juntas.anda(P); }
  // pedaço longe demais pra aparecer (guia da calçada) ou já sumido na neblina (casas): não desenha
  longe(P) { const kk = k(P.z); for (const t of this.tiles.values()) if (t.g) for (const [me, lim] of t.ped) { const { center: c, radius } = me.geometry.boundingSphere, s = kk / t.K; me.visible = Math.hypot(c.x * s + (t.X0 - P.x) * kk, c.z * s + (t.Z0 - P.z) * kk) - radius < lim; if (this.espelha.has(me.material)) me.layers[Math.hypot(c.x * s + (t.X0 - P.x) * kk, c.z * s + (t.Z0 - P.z) * kk) - radius < 100 ? "enable" : "disable"](2); } }
  perto(x, z, raio = 1) { const s = new Set(); const a = Math.floor(x / 80), b = Math.floor(z / 80); for (let i = -raio; i <= raio; i++) for (let j = -raio; j <= raio; j++) for (const e of this.grade.get((a + i) + "," + (b + j)) || []) s.add(e); return s; }
  maisPerto(x, z, raio = 1, f) { let m = null; const kk = k(z); for (const e of this.perto(x, z, raio)) { if (f && !f(e)) continue; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) * kk; if (!m || d < m.d) m = { e, d, s: e.ac[i - 1] + (e.ac[i] - e.ac[i - 1]) * t, x: a[0] + dx * t, z: a[1] + dz * t }; } } return m; }
  // empurra um círculo pra fora das paredes; devolve a normal da batida
  // olha os pedaços vizinhos também: tem prédio que passa da borda do seu
  colidir(p, raio) { let r = null; for (const t of this.tiles.values()) { if (!t.colis) continue; const lx = (p.x - t.X0) * t.K, lz = (p.z - t.Z0) * t.K; if (lx < -150 || lz < -150 || lx > t.S + 150 || lz > t.S + 150) continue; const l = t.colis.get(Math.floor(lz / 32) * t.CN + Math.floor(lx / 32)); if (!l) continue;
    for (const i of l) { const ax = t.par[i], az = t.par[i + 1], dx = t.par[i + 2] - ax, dz = t.par[i + 3] - az, u = Math.min(1, Math.max(0, ((lx - ax) * dx + (lz - az) * dz) / (dx * dx + dz * dz || 1))), nx = lx - ax - dx * u, nz = lz - az - dz * u, d = Math.hypot(nx, nz); if (d < raio && d > 1e-4 && (!r || d < r.d)) { const L = Math.hypot(dx, dz) * (nz * dx - nx * dz < 0 ? -1 : 1) || 1; r = { d, x: nx / d, z: nz / d, poste: !dx && !dz, lx: -dz / L, lz: dx / L }; } /* lx, lz: o lado do pedaço, mesmo quando o toque é na ponta */ } } return this.extra ? this.extra(p, raio, r) : r; } // extra: as rampas, em manobras.js
}
export function ponto(e, s) { const n = e.pts.length; s = Math.max(0, Math.min(e.len, s)); let i = 1; while (i < n - 1 && e.ac[i] < s) i++; const a = e.pts[i - 1], b = e.pts[i], l = e.ac[i] - e.ac[i - 1] || 1e-6, t = (s - e.ac[i - 1]) / l, dx = b[0] - a[0], dz = b[1] - a[1], m = Math.hypot(dx, dz) || 1; return { x: a[0] + dx * t, z: a[1] + dz * t, dx: dx / m, dz: dz / m }; }

// semáforos seguem o relógio, então quem joga junto vê a mesma cor
export function corSinal(no, e, agora = Date.now() / 1000) { if (!no.sinal) return 0; const p = e.A === no ? ponto(e, Math.min(8, e.len)) : ponto(e, Math.max(0, e.len - 8)), ang = Math.atan2(p.z - no.z, p.x - no.x), g = Math.abs(Math.cos(ang - no.sinal.base)) > .707 ? 0 : 16, t = (agora + no.sinal.off + g) % 32; return t < 13 ? 1 : t < 16 ? 2 : 3; } // 1 verde 2 amarelo 3 vermelho

// A* com prioridade: usado pelo GPS reserva
export function caminho(de, ate) { const g = new Map([[de, 0]]), veio = new Map(), fe = new Set(), H = [], h = (n) => Math.hypot(n.x - ate.x, n.z - ate.z) / 28; const push = (f, n) => { H.push([f, n]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < H.length && H[c][0] < H[m][0]) m = c; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return r; };
  push(h(de), de); let it = 0; while (H.length && it++ < 9000) { const n = pop()[1]; if (n === ate) break; if (fe.has(n)) continue; fe.add(n); for (const e of n.e) { if (e.one && e.B === n) continue; const m = e.A === n ? e.B : e.A, c = g.get(n) + e.len / (e.lim / 3.6) + (m.sinal ? 4 : 0); if (!g.has(m) || c < g.get(m)) { g.set(m, c); veio.set(m, [n, e]); push(c + h(m), m); } } }
  if (!veio.has(ate) && de !== ate) return null; const r = []; let c = ate; while (c !== de) { const [n, e] = veio.get(c); r.unshift({ e, de: n, ate: c }); c = n; } return r; }
