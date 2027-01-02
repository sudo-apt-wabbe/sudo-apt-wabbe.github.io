// Jeito de cada carro (a tabela é o campo dir de carros.js), pneus e derrapagem. Aqui é só conta: mexe no J que recebe, não sorteia nada e anda em passos curtos, então dá igual em qualquer FPS.
import { CARROS, RITMO } from "./carros.js";
import { gira } from "./giro.js";
const G = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, dAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// aderência naquela velocidade: quem tem fech menor que 1 abre nas curvas lentas e só gruda acima de uns 120 km/h
export const pega = (V, v) => V.ad * lerp(V.fech, 1, clamp((Math.abs(v) - 14) / 20, 0, 1));
// força do pneu pelo ângulo de escorregamento (1 = o ângulo do pico): sobe macio, segura no pico e perde pouco depois, então avisa antes e volta fácil
const pneu = (x) => Math.sin(1.35 * Math.atan(2.32 * x)), PICO_F = 7 * G, PICO_T = 6 * G;

// freio de mão. J.mt: segundos segurando; J.mk: força, de 0 a 1. Toque só solta a traseira; dali até 1,4 s ela cresce, e soltando some em 0,2 s. J.mAn: quanto o botão do controle está apertado, se ele for analógico (null na tecla e no toque). J.ms: quanto a traseira está solta
const SOLTA = 7;
function puxao(J, h) { if (J.mao) { J.mt = Math.min(1.4, (J.mt || 0) + h); J.ms = 1; } else { J.mt = Math.max(0, (J.mt || 0) - h * SOLTA); J.ms = Math.max(0, (J.ms || 0) - h * 5); } if (J.mao && J.mAn != null) { J.mk = (J.mk || 0) + (J.mAn - (J.mk || 0)) * (1 - Math.exp(-h * 14)); J.mt = .12 + 1.28 * J.mk; } else { const s = clamp((J.mt - .12) / 1.28, 0, 1); J.mk = (s + s * s * (3 - 2 * s)) / 2; } }
// m/s² que ele tira agora: menos que o pedal. De lado o pneu já raspa (J.perda), devagar sobra embalo pro cavalo de pau, e com o acelerador junto ele segura o drift em vez de parar
export const trava = (J, amb) => J.ms > 0 ? J.ms * (J.dr ? (.4 + (J.gas > .3 ? 5 : 7.2) * J.mk) * lerp(.3, 1, clamp((Math.abs(J.v) - 12) / 16, 0, 1)) : .7 + 7.8 * J.mk) * (1 - .2 * amb.molhado - .35 * amb.terra) : 0;
// com a roda de trás presa sobra pouco motor
export const motor = (J) => 1 - (J.dr ? .5 : .85) * (J.mk || 0);

// amb: molhado, terra (0 a 1, conta grama), chao (rua de terra), fo (fora da pista), ajuda, auto, as (assistência na derrapagem: 0 desligada, .5 leve, 1 média), pista ({ h, t }: rumo e segundos até o ponto da pista logo à frente, ou null). Devolve a derrapagem que acabou agora, se acabou
export function dirige(J, V, dt, amb) { let fim = null; J.perda = 0; const n = Math.ceil(dt * 200), h = dt / n;
  for (let i = 0; i < n; i++) { if (J.quer != null) { volante(J, h * V.re); } puxao(J, h);
    if (amb.auto) J.dr = J.gira = J.pat = null; else if (!J.pat && J.v < -1.6 && J.gas > .5 && !J.gira) J.pat = sai(J, V, amb); if (J.gira) gira(J, V, h, n, amb); else if (J.pat) patina(J, V, h, n); else if (J.dr) fim = derrapa(J, V, h, n, amb) || fim; else anda(J, V, h, n, amb); }
  return fim; }

// volante: na tecla entra em rampa e assenta macio no fim, e soltando volta logo, então toque curto é correção curta; no toque e no controle só alisa
function volante(J, h) { const f = J.quer - J.st, a = Math.abs(f); let p = a * (1 - Math.exp(-h * J.pressa)); if (J.tecla) p = J.quer * J.st <= 0 && J.st ? Math.max(p, h * 6.5) : Math.min(p, h * J.tecla); J.st = a <= p || a < .004 ? J.quer : J.st + Math.sign(f) * p; }

// ---------- com aderência ----------
// dois eixos: cada um segura o que o peso em cima dele deixa, menos o que já gasta freando ou acelerando
function anda(J, V, h, n, amb) {
  const v = J.v, av = Math.abs(v), piso = (1 - .47 * amb.fo) * (1 - .1 * amb.molhado) * (1 - .2 * amb.chao * (1 - amb.fo)), A = 10.6 * (1 + .031 * Math.max(av, 30)) * pega(V, v) * piso, meio = V.L / 2;
  const dk = Math.min(V.st / (1 + av * (V.L < 2 ? .055 : .062)), Math.atan(V.L * A * .97 / Math.max(1, v * v))); J.mx = dk; const kin = v * Math.tan(J.st * dk) / V.L * (J.virou ? .2 : 1);
  if (v < 1.5) { J.yr = lerp(J.yr || 0, kin, 1 - Math.exp(-h * 14)); J.h += J.yr * h; J.ang += dAng(J.h, J.ang) * (1 - Math.exp(-h * 14)); J.escor = 0; J.ali = J.pot = 0; return; }
  // o peso vai pra frente freando e pra trás acelerando
  const pf = clamp(.482 - Math.max(J.ax || 0, lerp(-20, J.freio > .02 ? -4 : -1.5, clamp((v - 40) / 12, 0, 1))) * (.003 + .002 * V.ro), .42, .58), cf = A * pf, ct = A * (1 - pf), mot = J.gas > .02 ? V.ap * J.gas * (1 - (v / V.vm) ** 2) : 0, fr = J.freio > .02 ? V.fr * J.freio : 0, tras = V.tr === "traseira" ? 1 : V.tr === "corrente" ? .5 : .55;
  const gasta = (f, c) => Math.sqrt(1 - Math.min(.7, f / (c * 1.55)) ** 2), gf = gasta(mot * (V.tr === "integral" ? .45 : 0) + fr * .58, cf), gt = gasta(mot * tras + fr * .42, ct) * (J.ms > 0 ? lerp(1, .42 - .14 * J.mk, J.ms) : 1);
  const b = dAng(J.ang, J.h), vx = Math.max(4, v * Math.cos(b)), vy = v * Math.sin(b), r = J.yr || 0, sobra = Math.sign(b) * Math.max(0, Math.abs(b) - 5 * G);
  // volante todo põe o pneu da frente no pico, nunca muito além; escorregando, as rodas ajudam a apontar pra onde o carro vai
  const d = J.st * (dk + PICO_F * .8 * J.st * J.st * clamp((av - 6) / 8, 0, 1)) + sobra * (amb.ajuda || amb.auto ? .8 : .5), ef = Math.atan((vy + meio * r) / vx) - d, et = Math.atan((vy - meio * r) / vx), mole = 1 + .5 * amb.chao + .3 * amb.molhado, Ff = -cf * gf * pneu(ef / (PICO_F * mole)), Ft = -ct * gt * pneu(et / (PICO_T * mole)), w = (Ff + Ft) / Math.max(v, 3), lento = clamp((v - 2) / 4, 0, 1);
  let nr = r + meio * (Ff - Ft) / (meio * meio * .62) * h; nr += (w - nr) * (1 - Math.exp(-h * V.es * (3 + Math.max(0, v - 50) * .3 + (Math.abs(b) > 10 * G && !J.mao ? 11 : 0)))); nr = lerp(kin, nr, lento); J.yr = nr; J.wr = w; J.h += nr * h; J.ang += lerp(nr, w, lento) * h; if (lento < 1) J.ang += dAng(J.h, J.ang) * (1 - lento) * (1 - Math.exp(-h * 14));
  J.escor = Math.max(Math.abs(et) / PICO_T, Math.abs(ef) / PICO_F * .85); J.perda += (Math.abs(Ff * Math.sin(ef)) + Math.abs(Ft * Math.sin(et))) * .3 / n;
  entra(J, V, h, amb);
}

// ---------- ré e pé embaixo ----------
// J.pat: s quanto as rodas patinam (0 a 1, conforme a ré em que vinha), q quanto perdem por segundo depois que o carro para, k quanto a traseira escapa, b ângulo dela, t segundos desde o pé
function sai(J, V, amb) { const s = clamp((-J.v - 1.4) / 6, 0, 1), tr = V.tr === "traseira"; return { s, q: s / ((.2 + .5 * s) * (tr ? 1.2 : .8) * (1 + .35 * amb.molhado + .5 * amb.terra) * (1 - .25 * (amb.as || 0))), k: tr ? 1 : .55, b: 0, t: 0 }; }
// aliviar o pé ou contraesterçar faz o pneu pegar logo; com o volante reto sai reto
function patina(J, V, h, n) { const p = J.pat, v = J.v, contra = J.st * p.b < 0; p.t += h; if (v > -.5 || J.gas < .3) p.s = Math.max(0, p.s - (J.gas < .3 || contra || J.freio > .1 ? 4 : p.q) * h);
  const kin = v * Math.tan(J.st * Math.min(V.st / (1 + Math.abs(v) * .062), Math.atan(V.L * 10 * V.ad / Math.max(1, v * v)))) / V.L; let w = kin;
  if (v < .3) { w = kin * (1 - p.s) + J.st * p.s * p.k * 1.3; p.b = 0; } p.b += ((v < .3 ? 0 : J.st * p.s * p.k) - p.b) * (1 - Math.exp(-h * (contra ? 9 : 5))); J.yr = lerp(J.yr || 0, w, 1 - Math.exp(-h * 10)); J.ang += J.yr * h; J.h = J.ang + p.b;
  J.escor = 1 + 2 * p.s; J.perda += V.ac * J.gas * .4 * p.s / n; if (p.s <= 0 && Math.abs(p.b) < 2 * G || J.mao && v > 3) J.pat = null; }

// ---------- derrapagem ----------
// J.dr: l lado (+1 direita), a ângulo em graus, T segundos desde a entrada, t segundos que valem pro prêmio, n nível, mao se entrou pelo freio de mão, trocas de lado, amax maior ângulo; b, g e w são o ângulo, o giro e o giro do rumo em radianos. J.drF guarda a última que acabou, com fim "saiu", "virou" ou "bateu"
export function acabou(J, fim) { const d = J.dr; if (!d) return null; J.dr = null; d.fim = fim; J.drF = d; return d; }
// a traseira passou do pico com o volante pedindo mais: pelo freio de mão, pelo acelerador (tração traseira) ou freando, virando e pisando de novo
function entra(J, V, h, amb) { if (amb.auto) return; const v = J.v, l = Math.sign(J.st), u = Math.abs(J.st), b = dAng(J.h, J.ang) * l; J.ali = J.gas < .1 && v > 13 && u > .4 ? .6 : Math.max(0, (J.ali || 0) - h); J.pot = V.tr === "traseira" && u > .85 && J.gas > .9 && v < 32 ? (J.pot || 0) + h : 0;
  const pediu = amb.as && pede(J, h); J.mm = !amb.as ? 0 : J.mao ? .4 : Math.max(0, (J.mm || 0) - h); if (amb.as) J.ali = J.pot = 0; if (pediu) return comeca(J, l, b); if (v < 9 || u < .3) return; const esc = 1 + .3 * amb.molhado + .5 * amb.chao, solto = J.pot * esc > V.solta || J.ali > 0 && J.gas > .5 && u > .7 && b * esc > V.ent * G; if (!(J.mao && (b > 5 * G || u > .5 && b > .6 * G)) && !(J.mm > 0 && u > .5 && b > .6 * G) && !solto) return;
  comeca(J, l, b); }
function comeca(J, l, b) { J.dr = { l, a: b / G, T: 0, t: 0, n: 0, mao: !!J.mao, trocas: 0, amax: 0, b, g: Math.max(-3, (J.yr - J.wr) * l), w: J.wr, q: 0, p: 0, mt: 0, k: 0 }; J.pot = J.ali = J.fv = J.sp = J.mm = 0; }
// com a assistência ligada qualquer carro entra sem freio de mão com uma cutucada no freio: volante cheio e pé embaixo há um tempo, freio rápido e pé embaixo de novo, sem mexer no volante. Quem freia pra entrar na curva, freia nela por mais tempo, solta o pé ou acelera fundo na saída não dispara, nem nos carros de traseira solta
function pede(J, h) { const G0 = J.pg || 0; if (J.v < 15 || Math.abs(J.st) < .9 || J.mao) { J.pg = J.fv = J.sp = 0; return false; }
  if (J.freio > .4) { if (G0 < .25) { J.pg = 0; return false; } J.fv = (J.fv || 0) + h; if (J.fv > .24) J.pg = J.fv = 0; return false; }
  if (J.gas > .5) { if (J.fv > .04) { J.pg = J.fv = J.sp = 0; return true; } J.sp = 0; J.pg = G0 + h; return false; }
  J.sp = (J.sp || 0) + h; if (J.sp > .15) J.pg = J.fv = 0; return false; }
function derrapa(J, V, h, n, amb) {
  const d = J.dr, v = J.v, as = amb.as || 0, u0 = J.st * d.l; d.q = u0 < -.2 ? 0 : Math.max(u0, d.q - h * 2); d.p = J.gas > .3 ? .3 : d.p - h; d.mt = J.mao ? d.mt + h : 0; d.k = u0 < -.2 ? d.k + h : 0;
  // assistência: enquanto a pista curva pra esse lado, o acelerador segura a derrapagem mesmo com o volante solto, e dedo que solta e volta não derruba; soltar o acelerador, contraesterçar ou chegar na reta encerra
  const curva = as && amb.pista ? 2 * Math.sin(dAng(amb.pista.h, J.ang)) / amb.pista.t : 0, u = !as ? u0 : u0 < -.2 ? u0 * (d.k < .15 ? 1 - .4 * as : 1) : J.gas > .3 ? Math.max(u0, d.q * .8 * as, curva * d.l > .2 ? .5 * as : 0) : u0, gas = J.gas > .3 || as > 0 && d.p > 0 && u > .1 && !(J.freio > .1), esc = 1 + .22 * amb.molhado + .35 * amb.terra, teto = V.roda * G; let alvo, r;
  // o acelerador manda no ângulo e o volante na linha: virando pra dentro abre até onde o carro segura, contraesterço traz de volta e, insistindo, troca de lado; sem pé endireita; freio de mão passa do ponto
  if (J.mao) { const m = 38; alvo = (u > 0 ? lerp(m, V.roda + 25, u) * lerp(.6, 1.04, J.mk) : lerp(m, -34, Math.min(1, -u * 1.15))) * G; if (as && d.mt < 1 + .5 * as && !(u0 > .9 && v < 28)) alvo = Math.min(alvo, teto - 10 * G); r = (amb.ajuda ? .9 : 1.35) * (.88 + .6 * J.mk) + 2.9 * clamp(-u * 1.5, 0, 1); /* insistindo além do limite ele atravessa de vez */ if (d.b > teto * .97 && u > .8) { alvo = 205 * G; r = .9; } }
  else if (gas) { alvo = (u > 0 ? lerp(2, V.dmax * (.45 + .55 * Math.max(J.gas, as ? .8 : 0)), Math.min(1, u * 1.2) ** .7) : lerp(2, -14, -u)) * G; if (as && u > .1) alvo = lerp(alvo, V.dmax * .82 * G, .6 * as); r = alvo > d.b ? V.dres : (V.tr === "traseira" ? 1.9 : 2.3) - 1.5 * Math.min(0, u) + (as && d.k > .15 ? as : 0); }
  else { alvo = 0; r = J.freio > .1 ? 3.4 : 2.4; }
  if (alvo > 0) alvo *= esc; if (!J.mao) alvo = Math.min(alvo, teto * .9);
  // passou do limite (z): o pneu raspa, o carro perde velocidade e volta com peso, mas volta sempre que o jogador alivia ou contraesterça
  const z = clamp((d.b - teto) / (20 * G), 0, 1); d.g += (Math.max((alvo - d.b) * r, -5 + 2 * z) - d.g) * (1 - Math.exp(-h * 10)); d.b += d.g * h;
  // já está de costas pro rumo: segue de ré, com a mesma velocidade e o comando na mão
  if (d.b > 2.8) { J.v = -v; J.ang += Math.PI; J.yr = d.g * d.l; J.virou = true; return acabou(J, "virou"); }
  if (d.b < 0 && d.g < 0) { d.l = -d.l; d.b = -d.b; d.g = -d.g; if (u < -.3 && (gas || J.mao)) d.trocas++; d.mt = 0; } // passa pelo meio com o embalo que tem: nunca para no zero
  const q = J.st * d.l, forca = 19.5 * (1 - .1 * amb.molhado - .35 * amb.terra) * (.45 + .55 * V.ad) * Math.max(0, q > 0 ? .4 + .72 * q : .4 + .6 * q) * clamp(d.b / (14 * G), .4, 1) * (1 - .7 * z);
  // puxa de leve pra linha da pista, no máximo um terço do que o pneu faz; contraesterçando, a linha é toda do jogador
  let quer = d.l * forca / Math.max(v, 9); if (as && amb.pista && u0 > -.2 && !J.mao) { const m = 7 * as * (.45 + .55 * V.ad) / Math.max(v, 9); quer += clamp(curva - quer, -m, m); }
  d.w += (quer - d.w) * (1 - Math.exp(-h * 9)); J.ang += d.w * h; J.h = J.ang + d.l * d.b; J.yr = d.w + d.l * d.g;
  J.perda += (.6 + 3.7 * Math.sin(Math.min(Math.abs(d.b), 1.5)) + V.ac * J.gas * (1 - Math.cos(d.b)) * (.5 + .5 * z) + 3 * z) / n; J.escor = 1 + d.b * 3; d.a = d.b / G; d.amax = Math.max(d.amax, d.a); d.T += h;
  if (v < 5 && d.b > .6) { if (v > 1.5) return null; J.v *= Math.cos(d.b); J.ang = J.h; J.yr = 0; return acabou(J, "saiu"); } // de lado ele raspa até quase parar
  if (v < 5 || d.b < 6 * G && d.T > .35 && !(gas && Math.abs(q) > .3) && !J.mao) return acabou(J, "saiu"); return null;
}

// ---------- rivais e garagem ----------
// o rival leva um quarto do jeito do carro, contado a partir da média de todos: a corrida não fica mais fácil nem mais difícil
const todos = Object.values(CARROS).map((c) => c.dir), jeitos = new Map(), media = (f) => todos.reduce((a, V) => a + f(V), 0) / todos.length, puxa = (V, f) => 1 + .25 * (f(V) / media(f) - 1);
export const jeito = (n) => { const V = CARROS[n] ? CARROS[n].dir : null; if (!V) return { vel: 1, ac: 1, curva: 1 }; if (!jeitos.has(n)) jeitos.set(n, { vel: puxa(V, (q) => q.vm), ac: puxa(V, (q) => q.ac * (.5 + q.arr / 1.7)), curva: puxa(V, (q) => q.ad * q.fech) }); return jeitos.get(n); };
// as quatro barras da garagem, de 0 a 1
export function barras(n) { const V = CARROS[n].dir, b = (v, a, z) => clamp(.15 + .85 * (v - a) / (z - a), .08, 1); return [["Velocidade", b(V.vm / RITMO.vm, 53, 74)], ["Arrancada", b(V.ap * (.5 + V.arr / 1.7), 6.3, 10.6)], ["Curva", b(V.ad * V.fech, .86, 1.2)], ["Drift", V.drift]]; }
