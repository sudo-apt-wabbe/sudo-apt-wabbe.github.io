// Os carros do jogador e dos rivais. Pra entrar mais um: modelos/<apelido>.glb e <apelido>-r.glb (rival) e uma linha aqui.
// A chave é só apelido interno: não aparece na tela. tipo: o que a garagem mostra; cor: pintura de fábrica; olho e volante (câmera interna) em metros, x pra direita, z pra trás; sem volante, a câmera interna usa a cabine do carro de sempre
// tam: comprimento, largura e altura do rival. A física é a mesma pra todos
export const CARROS = {
  carro: { tipo: "Conceito", sempre: true, cred: ["Car Concept", "Eric Chadwick, Darmstadt Graphics Group", "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept", "CC BY 4.0"] },
  trovao: { tipo: "Cupê de rua", cor: 0x1756ad, tam: [4.65, 1.98, 1.3], olho: [-.36, 1.08, .02], cred: ["Nissan Skyline R34 GT-R", "tikiteyboo", "https://blendswap.com/blend/21982", "CC BY 3.0"] },
  baronesa: { tipo: "Cupê de luxo", cor: 0x1c6552, tam: [4.61, 1.81, 1.33], olho: [-.36, 1.02, .18], volante: [-.36, .8, -.42], cred: ["BMW M4 F82", "CuRvEmAsTeR", "https://blendswap.com/blend/16463", "CC BY 3.0", "Só para uso não comercial."] },
  raio: { tipo: "Superesportivo", cor: 0xe37316, tam: [4.63, 2.2, 1.16], olho: [-.34, .97, .02], cred: ["La ferrari 2013 concept restyled", "zenox3d", "https://blendswap.com/blend/74782", "CC BY-SA 3.0", "O modelo do jogo sai na mesma licença."] },
  cometa: { tipo: "Hiperesportivo", cor: 0xced3da, tam: [4.6, 2.2, 1.15], olho: [-.31, .95, .17], volante: [-.31, .715, -.43], cred: ["Koenigsegg Jesko", "Lucasskruz", "https://blendswap.com/blend/28522", "CC BY 4.0"] },
  tufao: { tipo: "Carro de pista", cor: 0x591d8b, tam: [4.6, 2.09, 1.18], olho: [-.31, .96, .11], volante: [-.31, .7, -.49], cred: ["Senna 2018", "CARS2024, com base em McLaren Senna, de LiteBeet", "https://sketchfab.com/3d-models/senna-2018-98e3f94d6d0048548b6cdd65cdc68497", "CC BY 4.0"] },
  rubi: { tipo: "Cupê esportivo", cor: 0xa20d26, tam: [4.56, 2.19, 1.3], olho: [-.42, 1.05, .5], volante: [-.42, .79, 0], cred: ["Generic Sport Coupé Car", "Márcio Meireles", "https://sketchfab.com/3d-models/generic-sport-coupe-car-820a13c4831c41959ce75e6c2014e882", "CC BY 4.0"] },
};
export const temCarro = (n) => Object.hasOwn(CARROS, n) ? n : "carro";

// nome de carro sorteado, só pros rivais: mesma semente, mesmo nome
const G = { m: ["Trovão", "Jacaré", "Pão de Queijo", "Boleto", "Caramelo", "Pagode", "Cuscuz", "Foguete", "Tamanduá", "Gambá", "Pastel", "Busão"], f: ["Baronesa", "Capivara", "Marmita", "Sogra", "Coxinha", "Jamanta", "Gambiarra", "Pamonha", "Lombriga", "Rapadura", "Buzina", "Carreta"] };
const Q = { m: ["Turbinado", "Nervoso", "Atrasado", "Rebaixado", "Envenenado", "Sem Freio", "do Asfalto", "da Madrugada", "Fujão", "Apaixonado"], f: ["Turbinada", "Nervosa", "Atrasada", "Rebaixada", "Envenenada", "Sem Freio", "do Asfalto", "da Madrugada", "Fujona", "Apaixonada"] };
const F = ["GT", "2000", "Turbo", "SL", "1.0", "V8", "Plus", "16V", "3000", "Flex"];
export function nome(s) { const r = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, p = (l) => l[r() * l.length | 0], g = r() < .5 ? "m" : "f", k = r(); return p(G[g]) + (k < .85 ? " " + p(Q[g]) : "") + (k > .5 ? " " + p(F) : ""); }
export const semente = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
