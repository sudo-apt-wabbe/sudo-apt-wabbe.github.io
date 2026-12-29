// Os carros do jogador e dos rivais. Pra entrar mais um: modelos/<apelido>.glb e <apelido>-r.glb (rival) e uma linha aqui.
// A chave é só apelido interno: não aparece na tela. tipo: o que a garagem mostra; cor: pintura de fábrica; olho e volante (câmera interna) em metros, x pra direita, z pra trás; sem volante, a câmera interna usa a cabine do carro de sempre
// tam: comprimento, largura e altura do rival.
// dir: o jeito de dirigir. ac arranque (m/s²), arr o quanto dele chega ao chão parado, vm máxima (m/s), fr freio, ad aderência (1 = a de sempre), fech aderência nas curvas lentas, m peso (t), tr tração, re resposta do volante, es estabilidade em alta, ro rolagem da carroceria
// derrapagem: solta (segundos de pé embaixo até a traseira ir embora), dmax ângulo que segura no acelerador, dres pressa do ângulo, roda ângulo em que perde o carro; ent ângulo da traseira em que frear, virar e pisar vira derrapagem; drift é só a barra da garagem. Tamanho e colisão são iguais pra todos
const BASE = { L: 2.7, st: .62, raio: .95, e: 1.35, larg: 1.9, ac: 7.4, arr: .85, vm: 58, fr: 10.5, ad: 1, fech: 1, m: 1.1, tr: "integral", re: 1, es: 1, ro: 1, solta: 9, dmax: 44, dres: 2.4, roda: 80, drift: .6, ent: 9.3 };
export const MOTO = { ...BASE, L: 1.38, st: .55, raio: .45, e: .6, larg: .8, ac: 8.9, vm: 56, m: .25, tr: "corrente", re: 1.05, es: 2, ent: 99, dmax: 26, dres: 2.6, roda: 400, drift: .35, frase: "Leve e fina: passa onde carro não passa, mas sente qualquer batida." };
export const CARROS = {
  carro: { tipo: "Conceito", sempre: true, dir: { ...BASE, frase: "Equilibrado em tudo. O melhor pra aprender a estrada." }, cred: ["Car Concept", "Eric Chadwick, Darmstadt Graphics Group", "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept", "CC BY 4.0"] },
  trovao: { tipo: "Cupê de rua", cor: 0x1756ad, tam: [4.65, 1.98, 1.3], dir: { ...BASE, ac: 8.2, arr: 1.25, vm: 56, fr: 10.8, ad: 1.1, m: 1.5, es: 1.15, ent: 8.5, ro: .9, dmax: 38, dres: 2.1, roda: 86, drift: .55, frase: "Tração nas quatro: larga na frente e gruda na curva." }, olho: [-.36, 1.08, .02], cred: ["Nissan Skyline R34 GT-R", "tikiteyboo", "https://blendswap.com/blend/21982", "CC BY 3.0"] },
  baronesa: { tipo: "Cupê de luxo", cor: 0x1c6552, tam: [4.61, 1.81, 1.33], dir: { ...BASE, ac: 7.9, vm: 60, fr: 11.2, ad: 1.02, m: 1.55, tr: "traseira", re: 1.05, ent: 6, solta: .8, dmax: 54, dres: 2.7, roda: 84, drift: 1, frase: "Equilibrada e de traseira solta. Nasceu pra andar de lado." }, olho: [-.36, 1.02, .18], volante: [-.36, .8, -.42], cred: ["BMW M4 F82", "CuRvEmAsTeR", "https://blendswap.com/blend/16463", "CC BY 3.0", "Só para uso não comercial."] },
  raio: { tipo: "Superesportivo", cor: 0xe37316, tam: [4.63, 2.2, 1.16], dir: { ...BASE, ac: 8.6, arr: .9, vm: 64, fr: 12, ad: 1.1, m: 1.3, tr: "traseira", re: 1.35, es: .85, ent: 6.5, ro: .7, solta: 1, dmax: 50, dres: 3.4, roda: 68, drift: .8, frase: "Ágil e nervoso: responde na hora e cobra quem exagera." }, olho: [-.34, .97, .02], cred: ["La ferrari 2013 concept restyled", "zenox3d", "https://blendswap.com/blend/74782", "CC BY-SA 3.0", "O modelo do jogo sai na mesma licença."] },
  cometa: { tipo: "Hiperesportivo", cor: 0xced3da, tam: [4.6, 2.2, 1.15], dir: { ...BASE, ac: 10, arr: .9, vm: 74, fr: 11.5, fech: .98, m: 1.4, tr: "traseira", re: .95, es: 1.2, ent: 6, ro: .7, solta: 1.15, dmax: 46, dres: 2.4, roda: 76, drift: .6, frase: "Ninguém anda mais na reta. Na curva fechada, freia antes." }, olho: [-.31, .95, .17], volante: [-.31, .715, -.43], cred: ["Koenigsegg Jesko", "Lucasskruz", "https://blendswap.com/blend/28522", "CC BY 4.0"] },
  tufao: { tipo: "Carro de pista", cor: 0x591d8b, tam: [4.6, 2.09, 1.18], dir: { ...BASE, ac: 8.1, arr: .9, vm: 55, fr: 13.8, ad: 1.2, m: 1.2, tr: "traseira", re: 1.2, es: 1.25, ent: 7.5, ro: .5, solta: 2.2, dmax: 28, dres: 1.8, roda: 78, drift: .25, frase: "Freia tarde e contorna colado no chão. Não gosta de andar de lado." }, olho: [-.31, .96, .11], volante: [-.31, .7, -.49], cred: ["Senna 2018", "CARS2024, com base em McLaren Senna, de LiteBeet", "https://sketchfab.com/3d-models/senna-2018-98e3f94d6d0048548b6cdd65cdc68497", "CC BY 4.0"] },
  rubi: { tipo: "Cupê esportivo", cor: 0xa20d26, tam: [4.56, 2.19, 1.3], dir: { ...BASE, ac: 7.1, vm: 65, fr: 10, ad: .97, m: 1.95, tr: "traseira", re: .78, es: 1.45, ent: 7, ro: 1.5, solta: 1.1, dmax: 48, dres: 1.9, roda: 88, drift: .7, frase: "Pesado e macio: firme em alta e difícil de tirar do rumo." }, olho: [-.42, 1.05, .5], volante: [-.42, .79, 0], cred: ["Generic Sport Coupé Car", "Márcio Meireles", "https://sketchfab.com/3d-models/generic-sport-coupe-car-820a13c4831c41959ce75e6c2014e882", "CC BY 4.0"] },
};
export const temCarro = (n) => Object.hasOwn(CARROS, n) ? n : "carro";

// escapamento, medido em cada modelo, no eixo do jogo (x pra direita, y pra cima, z pra trás, em metros). l: centro da boca e diâmetro de cada cano; d: pra onde ele sopra. cupe é o Conceito como rival
const par = (x, y, z, q) => [[-x, y, z, q], [x, y, z, q]], CONCEITO = { d: [0, 0, 1], l: par(.42, .128, 1.9, .08) };
export const CANOS = { carro: CONCEITO, cupe: CONCEITO,
  trovao: { d: [0, 0, 1], l: [[-.465, .335, 2.262, .08], [-.355, .335, 2.275, .08]] },
  baronesa: { d: [0, -.12, 1], l: [...par(.33, .254, 2.25, .064), ...par(.237, .254, 2.25, .064)] },
  raio: { d: [0, 0, 1], l: [...par(.745, .311, 2.131, .088), ...par(.631, .311, 2.131, .088)] },
  cometa: { d: [0, 0, 1], l: par(.085, .55, 2.275, .125) },
  tufao: { d: [0, .43, .9], l: [...par(.047, .732, 2.05, .07), [0, .698, 2.155, .07]] },
  rubi: { d: [0, 0, 1], l: par(.601, .33, 2.196, .096) },
  moto: { d: [.04, .23, .97], l: [[.173, .479, .828, .07]] } };

// nome de carro sorteado, só pros rivais: mesma semente, mesmo nome
const G = { m: ["Trovão", "Jacaré", "Pão de Queijo", "Boleto", "Caramelo", "Pagode", "Cuscuz", "Foguete", "Tamanduá", "Gambá", "Pastel", "Busão"], f: ["Baronesa", "Capivara", "Marmita", "Sogra", "Coxinha", "Jamanta", "Gambiarra", "Pamonha", "Lombriga", "Rapadura", "Buzina", "Carreta"] };
const Q = { m: ["Turbinado", "Nervoso", "Atrasado", "Rebaixado", "Envenenado", "Sem Freio", "do Asfalto", "da Madrugada", "Fujão", "Apaixonado"], f: ["Turbinada", "Nervosa", "Atrasada", "Rebaixada", "Envenenada", "Sem Freio", "do Asfalto", "da Madrugada", "Fujona", "Apaixonada"] };
const F = ["GT", "2000", "Turbo", "SL", "1.0", "V8", "Plus", "16V", "3000", "Flex"];
export function nome(s) { const r = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, p = (l) => l[r() * l.length | 0], g = r() < .5 ? "m" : "f", k = r(); return p(G[g]) + (k < .85 ? " " + p(Q[g]) : "") + (k > .5 ? " " + p(F) : ""); }
export const semente = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
