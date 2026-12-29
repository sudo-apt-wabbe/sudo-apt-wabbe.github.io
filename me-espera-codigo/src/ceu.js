// Céu de foto (Poly Haven, CC0): metade de cima de cada panorama, sem o disco do sol, guardada como raiz(cor / teto).
// No máximo duas fotos por vez: a de agora e a que está entrando. Sem arquivo ou sem rede, fica o céu desenhado.
import * as THREE from "three";
import { clima } from "./efeitos.js";

// az: onde está o sol na foto (graus da borda esquerda); op: quanto cobre o céu desenhado (a noite só soma estrelas); hor e glo: cor do horizonte longe do sol e o que ele ganha no rumo do sol
const FOTOS = { dia: { az: 214, teto: 1.7, op: 1, hor: [.34, .37, .49], glo: [.18, .22, .27] }, por: { az: 218, teto: .86, op: 1, hor: [.27, .15, .125], glo: [.52, .18, .03] }, chuva: { az: 209, teto: 1.1, op: 1, hor: [.15, .152, .149], glo: [.06, .063, .06] }, noite: { az: 222, teto: 1, op: 0, hor: null } };
const sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, VAZIA = new THREE.DataTexture(new Uint8Array(4), 1, 1); VAZIA.needsUpdate = true;
// cor do horizonte em cada rumo: a mesma conta no céu, na neblina e nas serras, por isso não há emenda. A neblina recebe os valores pelo truque do clone
export const GLO = new THREE.Color(0, 0, 0), RUM = new THREE.Vector2(0, -1); GLO.clone = RUM.clone = function () { return this; };
export const BRUMA = "vec3 bruma(vec2 v){return uGlo*pow(.5+.5*dot(normalize(v+1e-5),uRum),3.);}";
export const FOTO = `uniform sampler2D fA,fB;uniform vec4 kA,kB;uniform float gA,gB,foto,vento;
vec3 olha(sampler2D f,vec4 k,float g,vec3 v){vec3 c=texture2D(f,vec2(atan(v.x,-v.z)/6.283185+g+vento,acos(clamp(v.y,0.,1.))/1.570796)).rgb;return pow(c,vec3(2.6))*1.12*k.rgb;}`;

export class CeuFoto {
  constructor(u, leve) { this.u = Object.assign(u, { fA: { value: VAZIA }, fB: { value: VAZIA }, kA: { value: new THREE.Vector4() }, kB: { value: new THREE.Vector4() }, gA: { value: 0 }, gB: { value: 0 }, vento: { value: 0 }, foto: { value: 0 }, uGlo: { value: GLO }, uRum: { value: RUM } }); this.fim = leve ? "-p" : ""; this.tex = {}; this.a = this.b = null; this.f = 0; this.dur = .01; this.t = 0; this.prox = null; this.manha = 0; }
  // sol baixo pede o pôr do sol, noite as estrelas, tempo fechado o nublado; quem já está no céu tem folga pra não ficar trocando
  quer(el, noite, nub, x) { return nub > (x === "chuva" ? .2 : .35) ? "chuva" : noite > (x === "noite" ? .55 : .7) ? "noite" : el < (x === "por" ? .37 : .33) ? "por" : "dia"; }
  carrega(n) { const l = this.tex; if (l[n] !== undefined) return; l[n] = null; fetch(`ceu/${n}${this.fim}.webp`).then((r) => r.ok ? r.blob() : Promise.reject(r.status)).then((b) => createImageBitmap(b, { colorSpaceConversion: "none", premultiplyAlpha: "none" })).then((i) => { const t = new THREE.Texture(i); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; l[n] = t; }).catch(() => setTimeout(() => delete l[n], 3e5)); }
  // e: el, noite, nub e, quando a hora anda, elD e noiteD (daqui a 20 min). Devolve se o céu está mudando
  passo(dt, e, J) {
    this.u.vento.value = Math.sin(this.u.t.value * .01) * .008; // as nuvens balançam 3 graus em 10 minutos
    const x = this.b || this.a, q = this.quer(e.el, e.noite, e.nub, x); if ((this.t -= dt) <= 0) { this.t = 2; this.prox = this.quer(e.elD, e.noiteD, e.chuva ? clima(J.x, J.z, Date.now() + 9e4).nuvem : 0, x); }
    this.carrega(q); this.carrega(this.prox); for (const n in this.tex) if (this.tex[n] && ![q, this.prox, this.a, this.b].includes(n)) { this.tex[n].image.close(); this.tex[n].dispose(); delete this.tex[n]; }
    if (!this.b) { if (q === this.a) { this.dur = 20; return false; } if (!this.tex[q]) return false; this.b = q; this.f = 0; } if ((this.f += dt / this.dur) >= 1) { this.a = this.b; this.b = null; this.f = 0; this.dur = 20; } return true;
  }
  // põe as fotos no céu já desenhado: az é o rumo do sol, g o quanto é fim de tarde. Muda hor e o brilho no rumo do sol
  pinta(az, g, noite, nub) {
    const u = this.u, w = sm(0, 1, this.f), k = [[u.fA, u.kA, u.gA, this.a, 1 - w], [u.fB, u.kB, u.gB, this.b, w]], escuro = .03 + .97 * (1 - noite) ** 1.6; let foto = 0; const h = u.hor.value, c = new THREE.Color(), resta = k.reduce((r, [, , , n, p]) => FOTOS[n]?.hor ? r - p : r, 1); h.multiplyScalar(resta); GLO.multiplyScalar(resta); RUM.set(Math.sin(az), -Math.cos(az));
    for (const [t, c4, giro, n, p] of k) { const F = FOTOS[n]; if (!F || !p) { c4.value.set(0, 0, 0, 0); continue; } t.value = this.tex[n]; giro.value = F.az / 360 - az / 6.283185; foto += p;
      const v = n === "noite" ? [noite, noite, noite].map((s) => s * s * (1 - nub)) : [0, 1, 2].map((i) => escuro ** [1.08, 1, .9][i] * (n === "chuva" ? 1 : 1 - .45 * nub) * (n === "dia" ? 1 - g * [0, .1, .24][i] : n === "por" ? 1 + this.manha * [-.22, .08, .7][i] : 1)); c4.value.set(...v.map((s) => s * p * F.teto), p * F.op);
      if (F.hor) { h.add(c.setRGB(...F.hor.map((s, i) => s * v[i] * p))); GLO.add(c.setRGB(...F.glo.map((s, i) => s * v[i] * p))); } }
    u.foto.value = foto;
  }
}
