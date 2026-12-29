// Motores sintetizados. Pra cada carro, um laço com as explosões dos cilindros na ordem certa é calculado na hora (uns ms) e tocado mais rápido ou mais devagar conforme o giro; o cano e a carroceria são filtros fixos em Hz, por isso o timbre muda quando o giro sobe.
// giro: [marcha lenta, corte] em rpm. fogo: quando cada cilindro explode, em frações do ciclo (2 voltas). lado: de que banco do V ele sai (o outro banco chega mais fraco e atrasado: é o que dá o ronco picado)
// b2: força do segundo banco. des: diferença fixa entre cilindros. dur: [ataque, duração] da explosão, em frações do ciclo. corpo e cano: [Hz, Q, dB]. eco: [ms, força] do cano. abre: corte do filtro [base, + giro, + acelerador]
// forca: distorção com o pé embaixo. adm: [Hz, força] da admissão. turbo: força do assobio e do alívio. estalo: quantos estouros ao soltar o pé. corte: segundos sem força na troca. vol: iguala o volume percebido entre os carros
const reto = (n) => Array.from({ length: n }, (_, i) => i / n);
export const MOTORES = {
  carro: { giro: [820, 6500], fogo: reto(4), des: .16, dur: [.005, .035], corpo: [150, 1.1, 2], cano: [640, 1.2, 8], eco: [3.1, .3], abre: [700, 1700, 1700], forca: 1.2, adm: [900, .5], turbo: .25, estalo: 0, corte: .14, vol: 0.173 },
  trovao: { giro: [900, 7800], fogo: reto(6), des: .2, dur: [.004, .04], corpo: [190, 1, 4], cano: [980, 1.1, 9], eco: [3.2, .28], abre: [700, 2300, 2300], forca: 2.2, adm: [1300, .7], turbo: 1, estalo: 3, corte: .12, vol: 0.184 },
  baronesa: { giro: [720, 7200], fogo: reto(6), des: .34, dur: [.006, .045], corpo: [95, 1.3, 5], cano: [460, 1.4, 10], eco: [6.2, .45], abre: [520, 1500, 1700], forca: 1.8, adm: [700, .5], turbo: .5, estalo: 4, corte: .08, vol: 0.138 },
  raio: { giro: [1000, 9200], fogo: reto(12), lado: [0, 1], b2: .8, des: .1, dur: [.0025, .02], corpo: [260, 1, 1], cano: [1750, 1.4, 9], eco: [2.1, .35], abre: [700, 3800, 2800], forca: 1.5, adm: [1900, .8], turbo: 0, estalo: 2, corte: .06, vol: 0.119 },
  cometa: { giro: [950, 8300], fogo: reto(8), lado: [0, 1], b2: .6, des: .34, dur: [.0035, .028], corpo: [230, 1, 4], cano: [1250, 1.2, 11], eco: [2.7, .4], abre: [800, 2600, 2500], forca: 2.4, adm: [1500, .8], turbo: .9, estalo: 4, corte: .05, vol: 0.125 },
  tufao: { giro: [1150, 8500], fogo: reto(8), lado: [0, 1], b2: .9, des: .06, dur: [.0018, .016], corpo: [330, 1.2, 3], cano: [1600, 2.2, 12], eco: [1.6, .55], abre: [900, 3200, 3400], forca: 3.2, adm: [2300, .6], turbo: .3, estalo: 5, corte: .05, vol: 0.14 },
  rubi: { giro: [650, 6600], fogo: reto(8), lado: [0, 1, 1, 0, 1, 0, 0, 1], b2: .4, des: .2, dur: [.005, .045], corpo: [82, 1.4, 6], cano: [330, 1.1, 9], eco: [7.5, .4], abre: [520, 1400, 1800], forca: 2, adm: [600, .6], turbo: 0, estalo: 5, corte: .13, vol: 0.106 },
  moto: { giro: [1250, 10000], fogo: [0, .375], des: .1, dur: [.004, .05], corpo: [210, 1.2, 3], cano: [1000, 1.6, 10], eco: [2.4, .4], abre: [600, 2600, 2300], forca: 1.8, adm: [1600, .8], turbo: 0, estalo: 2, corte: .07, vol: 0.198 },
  // só pros outros: ônibus e caminhão
  diesel: { giro: [600, 2500], fogo: reto(6), des: .3, dur: [.003, .05] },
};
const lim = (v) => Math.min(1, Math.max(0, v)), CICLOS = 32;
// só agenda quando o alvo muda: em horas de jogo, a fila de eventos não cresce à toa. Devolve true se agendou
export function vai(p, v, t, k = .05) { if (!p || !Number.isFinite(v) || p.alvo === v || Math.abs(p.alvo - v) < Math.abs(v) * .004) return false; p.alvo = v; p.setTargetAtTime(v, t, k); return true; }
const guardados = new Map();
// n: "baixa" e "alta" são a mesma onda, com mais ou menos amostras por ciclo (sem chiado digital no giro alto); "solta" é o pé fora, mole e irregular; "ar" é o chiado que pulsa junto
export const meio = (m) => Math.sqrt(m.giro[0] * m.giro[1]) * 1.25;
export function laco(a, nome, n) {
  const ch = nome + n + a.sampleRate; if (guardados.has(ch)) return guardados.get(ch); const m = MOTORES[nome], solta = n === "solta", ar = n === "ar", S = Math.round(a.sampleRate * 120 / (n === "alta" ? m.giro[1] : meio(m))), T = S * CICLOS, b = a.createBuffer(1, T, a.sampleRate), d = b.getChannelData(0);
  let s = 77; const R = () => { s = s + 0x6D2B79F5 | 0; let q = Math.imul(s ^ s >>> 15, s | 1); q ^= q + Math.imul(q ^ q >>> 7, q | 61); return ((q ^ q >>> 14) >>> 0) / 4294967296; }, N = m.fogo.length, fixo = m.fogo.map(() => 1 + (R() - .5) * 2 * m.des), [at, du] = solta ? [m.dur[0] * 2.5, m.dur[1] * 1.5] : ar ? [.03, .05] : m.dur, L = Math.ceil(S * du * 7);
  for (let c = 0; c < CICLOS; c++) for (let i = 0; i < N; i++) { const l = m.lado ? m.lado[i % m.lado.length] : 0, x = (c + m.fogo[i] + (R() - .5) * (solta ? .012 : .004) + (l ? .011 : 0) + (ar ? .5 / N : 0) + 1) * S, v = fixo[i] * (l ? m.b2 : 1) * (1 + (R() - .5) * (solta ? 1.1 : .14)), i0 = Math.ceil(x);
    // a explosão sobe rápido, cai, e deixa um vácuo depois
    for (let j = 0; j < L; j++) { const u = (i0 + j - x) / S; d[(i0 + j) % T] += v * (1 - Math.exp(-u / at)) * (Math.exp(-u / du) - (ar ? 0 : .5 * Math.exp(-u / du / 2))); } }
  if (ar) for (let i = 0; i < T; i++) d[i] *= Math.random() * 2 - 1; let me = 0, q = 0; for (const v of d) me += v / T; for (let i = 0; i < T; i++) { d[i] -= me; q += d[i] * d[i] / T; } q = .2 / Math.sqrt(q); for (let i = 0; i < T; i++) d[i] *= q; guardados.set(ch, b); return b;
}
// giro de quem não é o jogador, só pela velocidade (mesmas marchas da física)
export function giroDe(v, moto) { const G = moto ? [0, 12, 21, 30, 39, 48, 60] : [0, 9, 17, 26, 36, 47, 60]; let m = 1; while (m < 6 && v > G[m] * .92) m++; return Math.min(1, .16 + v / G[m] * .8); }
let curva; // distorção macia, um pouco torta (harmônicos pares)
const CURVA = () => curva ||= Float32Array.from({ length: 1025 }, (_, i) => { const x = (i / 512 - 1) * 4; return Math.tanh(x + .18 * x * x / (1 + x * x)); });

export class Motor {
  // para: onde sai. fino: aparelho que aguenta a distorção com o dobro de amostras
  constructor(a, nome, para, fino) {
    this.a = a; const m = this.m = MOTORES[nome], t = a.currentTime + .02, no = (tipo, v = {}) => { const n = a["create" + tipo](); for (const k in v) n[k] instanceof AudioParam ? n[k].value = v[k] : n[k] = v[k]; return n; }, filtro = (type, [f, Q, dB]) => no("BiquadFilter", { type, frequency: f, Q, gain: dB || 0 });
    this.nos = []; this.v = {}; const soma = this.soma = no("Gain", { gain: .3 }), fonte = (n, para) => { const s = no("BufferSource", { loop: true }), g = no("Gain", { gain: 0 }); s.buffer = laco(a, nome, n); s.playbackRate.value = m.giro[0] / (n === "alta" ? m.giro[1] : meio(m)); s.connect(g).connect(para); s.start(t); this.nos.push(s); this.v[n] = g.gain; return s; };
    this.fb = fonte("baixa", soma); this.fa = fonte("alta", soma); this.fs = fonte("solta", soma);
    const cano = filtro("peaking", m.cano), corpo = filtro("peaking", m.corpo), at = no("Delay", { delayTime: m.eco[0] / 1000 }), ag = no("Gain", { gain: -m.eco[1] }), tor = no("WaveShaper", { curve: CURVA(), oversample: fino ? "2x" : "none" }), seco = filtro("highpass", [32, .7]); this.lp = filtro("lowpass", [m.abre[0], .8]); this.g = no("Gain", { gain: 0 });
    soma.connect(tor).connect(cano).connect(corpo).connect(this.lp).connect(seco).connect(this.g).connect(para); cano.connect(at).connect(ag).connect(corpo);
    this.adm = filtro("bandpass", [m.adm[0], .8]); this.adm.connect(this.g); this.far = fonte("ar", this.adm);
    if (m.turbo) { this.ass = no("Oscillator", { frequency: 2400 }); this.asg = no("Gain", { gain: 0 }); this.ass.connect(this.asg).connect(para); this.ass.start(t); this.nos.push(this.ass); }
    this.pressao = 0; this.t = a.currentTime;
  }
  // rpm e gas de 0 a 1; corta: no meio da troca de marcha
  tick(rpm, gas, corta) {
    const { a, m, v } = this, t = a.currentTime, x = lim((rpm - .12) / .88), rot = m.giro[0] + x * (m.giro[1] - m.giro[0]), r = rot / meio(m), g = corta ? 0 : gas, q = lim((r - .7) / .4), s = (1 - g) * lim((rpm - .22) / .25) * .85;
    // os laços andam sempre juntos: uma decisão só pros quatro, senão saem de fase
    if (vai(this.fb.playbackRate, r, t, .03)) { this.fs.playbackRate.setTargetAtTime(r, t, .03); this.far.playbackRate.setTargetAtTime(r, t, .03); this.fa.playbackRate.setTargetAtTime(rot / m.giro[1], t, .03); }
    vai(v.baixa, (1 - q) * (1 - s), t); vai(v.alta, q * (1 - s), t); vai(v.solta, s, t); vai(this.soma.gain, .25 + g * m.forca * .5, t, .04); vai(this.lp.frequency, m.abre[0] + x * m.abre[1] + g * m.abre[2], t); vai(v.ar, m.adm[1] * (.12 + g * (.4 + x)), t);
    vai(this.g.gain, m.vol * (.3 + .32 * (1 - x) ** 5 + x * .26 + g * .24 + s * .16) * (corta ? .4 : 1) / (.55 + g * m.forca * .22), t, corta ? .015 : .03);
    const dt = Math.min(.2, Math.max(0, t - this.t)); this.t = t; const al = g * lim(x * 1.6); this.pressao += (al - this.pressao) * (1 - Math.exp(-dt / (al > this.pressao ? .45 : .12))); if (this.ass) { vai(this.asg.gain, m.turbo * this.pressao ** 2 * .012, t); vai(this.ass.frequency, 2400 + 5200 * this.pressao, t, .08); }
  }
  // some sem estalo e se desmonta
  fim() { const t = this.a.currentTime; for (const g of [this.g, this.asg]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .025); } this.nos[0].onended = () => { this.g.disconnect(); this.asg && this.asg.disconnect(); }; for (const n of this.nos) n.stop(t + .3); }
}
