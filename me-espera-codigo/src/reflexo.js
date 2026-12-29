// Asfalto molhado que espelha a cena. O chão é o plano y = 0: uma câmera espelhada desenha, em resolução baixa, só o que está na camada 2 (casas, postes, árvores, carros, luzes e céu).
// Só na média e na alta e só com a pista molhada; seco, nada disto roda.
import * as THREE from "three";

// uEsp: liga (0 ou 1) e chuva; uEspM: direção no mundo -> lugar na imagem espelhada. Vai por direção, e não por ponto, pra imagem de um quadro atrás continuar no lugar quando a câmera vira
export const ESP = { tEsp: { value: null }, uEspM: { value: new THREE.Matrix4() }, uEsp: { value: new THREE.Vector2() } };
// entra em MAT.rua (mundo.js). poca: 0 asfalto, 1 poça; filme: quanto está molhado (a tinta das faixas espelha menos)
export const ESPELHO = {
  topo: (alta) => `uniform sampler2D tEsp;uniform mat4 uEspM;uniform vec2 uEsp;float poca,filme;const float NE=${alta ? "12." : "8."};
// anéis das gotas: uma gota por quadrado, cada uma no seu tempo
vec2 pingos(vec2 p,float w){vec2 r=vec2(0.);for(int i=0;i<2;i++){vec2 g=p*(2.1+float(i)*.9)+float(i)*7.3,c=floor(g);float s=h21(c),t=uTempo*(1.+.6*s)+s*9.,k=fract(t),n=mod(floor(t),64.);vec2 o=fract(g)-.5-(vec2(h21(c+n+.3),h21(c.yx+n+5.7))-.5)*.4;float d=length(o),a=d-k*.3;r+=o/max(d,.02)*sin(a*70.)*smoothstep(.07,.0,abs(a))*(1.-k)*step(h21(c+n+9.),uEsp.y);}return r*smoothstep(.05,.012,w);}`,
  // poça como a de efeitos.js, mas que não some de longe (vira a média quando fica menor que o pixel) e encolhe ao secar
  poca: "if(uEsp.x>.5&&tp<4.5){float g=min(.3,fw*.12),se=.2*(1.-uMolhado);poca=smoothstep(.52-g+se,.62+g+se,fbm(q*.19+4.)+.1*smoothstep(1.3,.2,hw-abs(u)))*smoothstep(0.,.3,uMolhado)*(1.-.6*ds);filme=uMolhado*(1.-.6*ds);}",
  // miolo dos cruzamentos e pátios: não passa pelo molhado de efeitos.js, então molha aqui
  get liso() { return `else if(uEsp.x>.5){float ds=0.;as*=1.-.42*uMolhado;asp=mix(asp,.42,uMolhado);relevo*=1.-.34*uMolhado;${this.poca}}`; },
  // troca o reflexo genérico pela cena espelhada. O asfalto é um monte de espelhinhos inclinados: somados, esticam a imagem na vertical, como na rua de verdade
  luz: `#include <lights_fragment_end>
if(filme>.01){vec3 V=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz),soma=vec3(0.);vec2 fr=normalize(V.xz),on=relevo*(1.-poca)*.12+pingos(vL.xz+uOff,pix())*uEsp.y*poca*.05;float ab=mix(.075+.05*uNoite,.009+.012*uNoite,poca),pe=0.,lod=max(.6,log2(ab*4./NE*float(textureSize(tEsp,0).y))-.6);
for(float i=.5;i<NE;i++){float t=i/NE*2.-1.,w=exp(-t*t*2.5);vec3 d=reflect(V,normalize(vec3(fr*t*ab+on,1.).xzy));d.y=-max(d.y,.003);vec4 e=uEspM*vec4(d,0.);soma+=min(textureLod(tEsp,vec2(e.x,-e.y)/e.w*.5+.5,lod).rgb,vec3(8.+10.*uNoite))*w;pe+=w;}
float fz=pow(1.+V.y,5.);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,soma/pe*mix(.12+.6*fz,.15+.85*fz,poca)*(1.5+.3*uNoite),filme);}`,
};

export class Reflexo {
  constructor(alta) { this.parte = alta ? .5 : .4; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); ESP.tEsp.value = this.rt.texture; this.cam = null; const c = this.c = new THREE.PerspectiveCamera(); c.layers.set(2); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; this.m = new THREE.Matrix4(); }
  tamanho(w, h) { this.rt.setSize(Math.ceil(w * this.parte), Math.ceil(h * this.parte)); this.cam = null; }
  // vista: qual câmera do jogo; pula: este quadro já tem o retrovisor, então fica a imagem anterior (menos quando a câmera acabou de trocar); pouco: só o céu e as luzes
  desenha(R, cena, cam, vista, pula, chuva, pouco) {
    ESP.uEsp.value.set(1, chuva); if (pula && this.cam === vista) return; this.cam = vista; this.c.layers.set(pouco ? 3 : 2); cam.updateMatrixWorld(); const c = this.c, e = cam.matrixWorld.elements;
    // espelha a posição e os eixos em y = 0; o eixo de cima vira de novo pra continuar uma câmera comum (faces do lado certo), e a imagem sai de cabeça pra baixo
    c.matrixWorld.set(e[0], -e[4], e[8], e[12], -e[1], e[5], -e[9], -e[13], e[2], -e[6], e[10], e[14], 0, 0, 0, 1); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = cam.far;
    ESP.uEspM.value.multiplyMatrices(cam.projectionMatrix, this.m.copy(cam.matrixWorldInverse).setPosition(0, 0, 0)); const s = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(this.rt); R.render(cena, c); R.setRenderTarget(null); R.shadowMap.autoUpdate = s;
  }
}
