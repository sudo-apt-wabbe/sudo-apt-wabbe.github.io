// Verniz: tinta metálica com flocos finos e, por cima, uma camada lisa que reflete céu e sol. Mora aqui pra servir a frota, o carro do jogador, o do parceiro, a moto e qualquer modelo com pintura "Paint 1" ou "Paint 2".
import { U } from "./mundo.js";
// h: relevo em metros (casca de laranja e gotas). O verniz recebe o relevo; a tinta de baixo, os flocos
const TOPO = `varying vec3 vLa,vNo;uniform float uMolhado,uTempoV;
vec3 v33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
// gotas paradas que escorrem de vez em quando nas laterais; devolve a rampa (pronta, senão a gota sai quadriculada) e, em z, se é gota
vec3 gotas(vec2 p,float n,bool lado){vec3 a=vec3(0.);for(float i=0.;i<2.;i++){vec2 q=p*n*(1.+i*.8)+i*5.3;if(lado){float c=floor(q.x);q.y+=uTempoV*(.15+.6*fract(c*.618))*step(.72,fract(c*.754));}vec2 c=floor(q);vec3 r=v33(vec3(c,i*7.+3.));vec2 o=fract(q)-.5-(r.xy-.5)*.5;o.y*=lado?.75:1.;float R=(.1+.26*r.z*r.z)*step(r.x+r.y*.4,.35+uMolhado*.6),g=dot(o,o)/(R*R+1e-5);if(g<1.)a=vec3(-o/(R+1e-4)*(1.-g*g)*1.1,1.);}return a;}
vec3 relevoV(vec3 n,vec2 h){vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition),a=cross(y,n),b=cross(n,x);float d=dot(x,a);return normalize(abs(d)*n-sign(d)*(h.x*a+h.y*b));}`;
// flocos: cada quadradinho da tinta espelha pra um lado. O tamanho acompanha a distância e, abaixo de um pixel, somem: de longe a cor é lisa e nada cintila
const FLOCO = `{float px=length(fwidth(vLa)),l=max(0.,log2(px*2.6/.0011)),z=fract(l),s=.0011*exp2(floor(l)),q=.17*smoothstep(3.2,.4,l);if(q>.004){vec3 a=v33(floor(vLa/s)+7.),b=v33(floor(vLa/(s*2.))+7.);normal=normalize(normal+(mix(a,b,z)-.5)*q);}}`;
const CAMADA = `#ifdef USE_CLEARCOAT
{float px=length(fwidth(vLa)),h=(sin(vLa.x*820.+sin(vLa.z*610.)*1.7)+sin(vLa.z*760.+sin(vLa.y*690.)*1.9)+sin(vLa.y*880.+sin(vLa.x*570.)*1.5))*.0000022;vec2 r=vec2(dFdx(h),dFdy(h))*smoothstep(.003,.001,px);
if(uMolhado>.02){vec3 n=abs(vNo);bool cima=n.y>.62;vec2 p=cima?vLa.xz:n.x>n.z?vLa.zy:vLa.xy;vec3 g=gotas(p,cima?30.:24.,!cima);float f=smoothstep(.0055,.0015,px)*uMolhado;r+=vec2(dot(g.xy,dFdx(p)),dot(g.xy,dFdy(p)))*f;molha=f;}
clearcoatNormal=relevoV(clearcoatNormal,r);}
#endif`;
// extra(s): o que mais o material precisa trocar no shader
export function verniz(m, extra) {
  m.clearcoat = 1; m.clearcoatRoughness = .035; m.onBeforeCompile = (s) => { extra && extra(s); s.uniforms.uMolhado = U.molhado; s.uniforms.uTempoV = U.tempo;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLa,vNo;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLa=position;vNo=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <clearcoat_pars_fragment>", "#include <clearcoat_pars_fragment>\n" + TOPO).replace("#include <clearcoat_normal_fragment_maps>", "#include <clearcoat_normal_fragment_maps>\nfloat molha=0.;" + FLOCO + "\n" + CAMADA)
      // água por cima: a tinta escurece um pouco. De perto cada gota aparece; de longe elas só abrem um pouco o brilho
      .replace("#include <lights_physical_fragment>", "diffuseColor.rgb*=(1.-.16*uMolhado)*(1.-.2*smoothstep(.4,.9,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))));\n#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoatRoughness=material.clearcoatRoughness+.1*(uMolhado-molha);\n#endif")
      // o sol na tinta clara satura aos poucos em vez de virar mancha; o entorno no verniz aparece mais e desenha a forma
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n#ifdef USE_CLEARCOAT\nreflectedLight.directSpecular/=1.+.5*max3(reflectedLight.directSpecular);clearcoatSpecularIndirect*=mix(1.4,.7,smoothstep(.1,.3,material.clearcoatRoughness));\n#endif"); };
  m.customProgramCacheKey = () => "verniz" + (extra ? extra.name : ""); return m; }
