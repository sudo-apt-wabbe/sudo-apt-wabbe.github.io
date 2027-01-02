// Jeitos da câmera (cfg.camera, lido ao vivo). "normal" é a câmera de antes e não passa por aqui. Aqui é só conta, em passos curtos: dá igual em qualquer FPS
// cola: sem derrapar, a rapidez com que ela fica atrás da traseira; sobra: o pouco (rad) que o carro vira antes dela em curva longa
// w rapidez da mola (amortecimento crítico: chega sem passar do ponto); zona correção que ela deixa passar; vel giro (rad/s) em que começa a segurar; ac aceleração máxima do giro; folga atraso em que volta a acompanhar, com a força puxa; nariz quanto da derrapagem ela mostra; pan quanto olha pra dentro da curva; recua, abre rapidez do recuo e da abertura; resto quanto sobra do recuo e do tremor; tranco graus que a abertura dá no turbo; dentro mola da câmera interna e do capô
const DENTRO = { w: 9, zona: .02, vel: 1.2, ac: 40, folga: .09 };
export const CAMERAS = {
  suave: { cola: 3.6, sobra: .15, w: 4, zona: .05, vel: .8, ac: 7, folga: .45, puxa: 1.2, nariz: .12, pan: .1, recua: 2, abre: 1.4, resto: .4, tranco: 0, dentro: DENTRO },
  firme: { cola: 6, sobra: .11, w: 9, pan: .2, zona: .02, vel: 2.4, ac: 26, folga: .3, nariz: 0, recua: 3.6, abre: 3, resto: .6, tranco: 3, dentro: { ...DENTRO, w: 16, folga: .04 } },
};
const dAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), lim = (v, a) => Math.min(a, Math.max(-a, v));
// quanto a câmera está no jeito da derrapagem (0 a 1): sai do ângulo real entre o bico e o caminho. Entra logo, sai devagar, e no meio de uma troca de lado espera
export function escorrega(s, d, dr, todo, dt) { const q = dr ? quanto(Math.abs(d), .06, .24) : quanto(Math.abs(d), .12, .34), x = todo ? 1 : q * q * (3 - 2 * q); return s + (x - s) * (1 - Math.exp(-dt * (x > s ? 9 : dr ? .8 : 3))); }
// G: { h rumo do bico, s derrapagem, v velocidade }. A câmera já gira junto com o bico; o começo e o fim da curva é que chegam macios
// S.a anda até alvo com o giro S.v; esc encurta o atraso em tela estreita, pro carro caber
export function segue(S, alvo, dt, M, esc = 1, G = null) {
  const gh = G ? S.gh ?? G.h : 0, gd = G ? dAng(G.h, gh) : 0, gv = dt > 0 ? gd / dt : 0, W = M.cola; if (G) { S.gh = G.h; S.gv = (S.gv || 0) + (gv - (S.gv || 0)) * (1 - Math.exp(-dt * 6)); } const sobra = G ? M.sobra * (2.2 - 1.2 * quanto(G.v, 8, 30)) * esc * Math.tanh(S.gv / .35) : 0;
  const n = Math.ceil(dt / .004), h = dt / n, de = S.alvo ?? alvo, giro = dAng(alvo, de), f = M.folga * esc, w = M.w / esc, puxa = (M.puxa ?? M.w) / esc / esc;
  for (let i = 1; i <= n; i++) { const e = dAng(de + giro * i / n, S.a), x = Math.abs(e), quer = Math.sign(e) * (M.vel * Math.tanh(w * x * x / (x + M.zona || 1) / 2 / M.vel) + puxa * Math.max(0, x - f)); let ac = lim(2 * w * (quer - S.v), M.ac / esc); if (G) ac = ac * G.s + (1 - G.s) * (W * W * (dAng(gh + gd * i / n, S.a) - sobra) + 2 * W * (gv - S.v)); S.v += ac * h; S.a += S.v * h; }
  S.alvo = alvo; return S.a;
}
export const assenta = (S, a) => { S.a = S.alvo = a; S.v = 0; S.gh = undefined; S.gv = 0; };

// ---------- câmera de trás próxima (cfg.cameraDist) ----------
// a distância sai da abertura da lente: quando ela abre na velocidade a câmera chega mais perto, e o carro segue ocupando o mesmo tanto da tela enquanto a pista estica
// comp, larg, alt: tamanho do veículo; f: abertura em graus; l: recuo da aceleração; vira: ângulo do carro na tela (de lado ele é mais comprido, e a câmera recua). Devolve L (até o centro do carro), H altura e pit inclinação
const quanto = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
export function proxima([comp, larg, alt], f, aspecto, l, vira) { const d = larg / (2 * Math.tan(f * Math.PI / 360) * Math.min(aspecto, 1.95) * (.68 - .26 * quanto(aspecto, .46, 1.78))); return { L: comp / 2 + Math.max(1.6, d) + l + Math.sin(vira) ** 2 * (4.2 - 2.7 * quanto(aspecto, .46, 1.78)), H: alt + .3 + (aspecto < 1 ? .35 : 0), pit: .15, me: comp / 2 }; }

// o jeito da Próxima. lente: abertura parada, o que abre até a velocidade cheia (vel, m/s) e no nitro; longe e perto: metros na arrancada, no nitro e na freada; dentro: metros que o carro desliza na tela pra dentro da curva; pan: quanto olha pra saída; fora: quanto gira por fora na derrapagem
export const PERTO = { lente: 59, abre: 22, vel: 80, nitro: 1.6, longe: .075, imp: .95, perto: .04, ritmo: .35, dentro: .6, pan: .2, fora: .22 };
export const rapidez = (v) => { const q = quanto(Math.abs(v), 0, PERTO.vel); return q * (1.35 - .35 * q); };

// ---------- lente da direção ----------
// nitro abre, troca de marcha fecha num piscar, freada fecha enquanto dura, batida fecha num estalo. Um manda por vez: batida > freada > troca > nitro. px: quanto a câmera chega perto (m)
// cfg.movCam: quanto a câmera se mexe. troca, freada, nitro: graus na [próxima, normal, dentro]; bate: graus da batida; golpe: força do tranco na [suave, firme]; vai: recuo, freada, abertura e inclinação; treme: tremor em alta
export const MOV = {
  exagerado: { troca: [14, 9, 7], piso: .74, freada: [9, 5, 3.6], nitro: [12, 8, 6], bate: [1, .9, .6], golpe: [1, 1.5], suave: 1, vai: 1.4, perto: .55, treme: 1 },
  normal: { troca: [4.5, 2, 1.5], piso: 0, freada: [6.5, 3.5, 2.5], nitro: [11, 7, 4.5], bate: [.35, .3, .2], golpe: [.5, 1], suave: .5, vai: 1, perto: .25, treme: 0 },
  leve: { troca: [2.2, 1.2, .8], piso: 0, freada: [3.2, 1.8, 1.2], nitro: [6, 4, 2.5], bate: [.15, .12, .08], golpe: [.3, .5], suave: .5, vai: .7, perto: .1, treme: 0 },
};
export const LENTE = { n: 0, tn: 9, te: 0, f1: 0, f: 0, g: 0, tg: 9, ga: 0, gr: 1, gd: .06, b: 0, px: 0, l: 0, tl: 9, dl: .6, bx: 0 };
// f: força da troca; corte: segundos sem força daquele motor. Trocas coladas perdem força e nunca somam
export function trocou(f, corte, sobe) { const L = LENTE; L.ga = Math.min(1, f) * (sobe ? 1 : .5); L.gr = .35 + .65 * Math.min(1, L.tg / .6); L.tg = 0; L.gd = lim(.04 + corte * .2, .065); }
// fecha até 1 em tb segundos e volta em d, passando um pouco do ponto
const pisca = (t, tb, d) => { const k = (t - tb) / d; return k < 0 ? Math.sin(t / tb * Math.PI / 2) : k < 1 ? Math.cos(k * 2.3) * (1 - k) : 0; };
export function lente(dt, vista, { nitro, freio, mao, v, suave, calmo, mov }) { const L = LENTE, e = (r) => 1 - Math.exp(-dt * r), A = [mov.nitro[vista], mov.freada[vista], mov.troca[vista]]; L.tn = nitro ? L.tn + dt : 0;
  L.n += (+!!nitro - L.n) * e(nitro ? 8 : 2.6); L.te = freio > .02 || mao ? L.te + dt : 0; L.f1 += ((v > 3 && L.te > .09 ? /* toque curto não pulsa */ Math.max(freio * Math.min(1, v / 30), mao ? .25 * Math.min(1, v / 30) : 0) : 0) - L.f1) * e(nitro ? 30 : 16); L.f += (L.f1 - L.f) * e(L.f1 > L.f ? 15 : 7);
  L.tg += dt; L.g += (pisca(L.tg, L.gd, .34) * L.gr * (L.ga && (mov.piso * Math.sign(L.ga) * (L.ga > .5 ? 1 : .5) + (1 - mov.piso) * L.ga)) - L.g) * e(120); if (L.tg > .5 && Math.abs(L.g) < .002) L.g = 0;
  L.tl += dt; L.bx += (pisca(L.tl, .05, L.dl) * L.l * 1.08 - L.bx) * e(120); if (L.tl > L.dl + .15) L.l = L.bx = 0; L.b += (+(L.l && L.tl < L.dl * .6) - L.b) * e(L.l && L.tl < L.dl * .6 ? 40 : 7);
  const s = L.tn / .11, li = 1 - L.b, t = L.g * (1 - Math.min(1, L.f * 1.5)) * (calmo ? 0 : suave ? mov.suave : 1); L.px = vista > 1 ? 0 : li * ((vista ? .5 : .25) * mov.vai * L.f + t * mov.perto); return li * (A[0] * L.n * (calmo ? .5 : 1) + (nitro && !calmo ? A[0] * .3 * s * Math.exp(1 - s) : 0) - A[1] * L.f * (calmo ? .5 : 1) - A[2] * t) - L.bx * mov.bate[vista]; }
// ---------- tremor ----------
// asfalto em alta: ruído contínuo sorteado a cada carga, em três ritmos que não combinam, mais pancadinhas de tamanho e intervalo sorteados. Nunca repete e nunca vira zumbido. q: força (1 = médio)
const SEM = Math.random() * 1e9 | 0, az = (i, c) => { let x = Math.imul(i, 374761393) + Math.imul(c * 7919 + SEM | 0, 668265263) | 0; x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 2147483648 - 1; };
const ru1 = (t, c) => { const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f); return az(i, c) * (1 - s) + az(i + 1, c) * s; }, ru = (t, c) => ru1(t * 8.3, c) * .6 + ru1(t * 15.7, c + 20) * .45 + ru1(t * 27.1, c + 40) * .25;
export const TREMOR = { q: 0, t: 0, pt: 0, pa: 0, pd: .1, pl: 0, px: 1, rx: 0, rz: 0, ry: 0, y: 0, x: 0 };
export function treme(dt, v, nitro, ruim, forca, dentro) { const T = TREMOR, alvo = forca * Math.min(1.35, .4 * quanto(v, 47, 60) + .6 * quanto(v, 64, 82) + (nitro ? .4 * quanto(v, 35, 55) : 0) + .7 * ruim * quanto(v, 14, 38)); T.q += (alvo - T.q) * (1 - Math.exp(-dt * 4)); if (T.q < .01 && !alvo) { T.q = T.rx = T.rz = T.ry = T.y = T.x = 0; return; }
  T.t += dt * (.8 + .5 * quanto(v, 40, 100)); T.pt += dt; if ((T.px -= dt) < 0) { T.px = .18 + Math.random() ** 2 * 1.5; T.pa = (.35 + .9 * Math.random() ** 2) * (Math.random() < .5 ? -1 : 1); T.pl = Math.random() * 2 - 1; T.pd = .07 + .09 * Math.random(); T.pt = 0; }
  const p = T.pt < T.pd * 2 ? Math.sin(T.pt / T.pd * Math.PI) * (1 - T.pt / T.pd / 2) ** 1.5 * T.pa : 0, q = T.q * (.65 + .35 * ru1(T.t * .9, 90)) * (dentro ? .6 : 1), g = .0056 * q, m = .027 * q; T.rx = lim(g * (ru(T.t, 1) + p), .0087); T.rz = lim(g * (.8 * ru(T.t, 2) + p * T.pl), .0087); T.ry = g * .5 * ru(T.t, 3); T.y = lim(m * (ru(T.t, 4) + p), .045); T.x = m * .6 * ru(T.t, 5); }
// ---------- tranco ----------
// pancada: a câmera é jogada pro lado do golpe, volta passando um pouco do ponto e para. Tudo sai de s (0 a 1), que vem da velocidade perdida; a duração é contada, de 0,18 a 0,5 s, então nunca sobra balanço
// s força, t idade, d duração, x, z rumo, y pra baixo; para: segundos de quase parada; b: desfoque do centro pra fora; o: onde a câmera está agora [x, y, z, inclina, tomba]; sa: força do tremor da batida
export const TRANCO = { s: 0, t: 0, d: 1, x: 0, z: 0, y: 0, para: 0, b: 0, ra: 0, zu: 0, sa: 0, o: [0, 0, 0, 0, 0] };
// f em m/s perdidos; cheia: batida de verdade (muro ou carro), que acima de 80 km/h também segura o tempo e borra. Uma pancada menor que o resto da anterior não conta, e nunca somam
export function golpe(f, x, z, y = 0, cheia = false) { const S = TRANCO, L = LENTE, s = quanto(f, 0, 80) ** .5; if (s < .03 || s <= S.s * (1 - S.t / S.d)) return; Object.assign(S, { s, t: 0, d: .16 + .3 * quanto(s, .18, .7), x, z, y });
  // graus que a lente fecha: 18 com 100 km/h perdidos, 26 com 250. Coladas, perdem força
  const gr = (f < 27.8 ? 18 * (f / 27.8) ** .9 : 18 + 8 * quanto(f, 27.8, 69.4)) * (.35 + .65 * quanto(L.tl, .1, .9)); if (gr > L.bx) { L.l = gr; L.tl = 0; L.dl = .3 + .36 * quanto(f, 8, 50); } S.sa = Math.max(S.sa, quanto(f, 5, 50));
  if (cheia && f > 22) { S.para = .055 + .03 * quanto(f, 22, 60); S.b = .07 + .07 * quanto(f, 22, 60); } }
export function para(dt) { const S = TRANCO; if (S.para <= 0) return 1; S.para -= dt; return .12; }
// sobe em 45 ms e volta com um retorno curto; chega em zero no fim da duração
const onda = (t, d) => { const k = (t - .045) / (d - .045); return k < 0 ? Math.sin(t / .045 * Math.PI / 2) : k < 1 ? Math.cos(k * Math.PI * 1.5) * (1 - k) ** 2 : 0; };
// raspa: 0 a 1 enquanto encosta no muro andando; m: força na câmera de agora; cabe(x, z): a câmera pode ficar ali? treme2: quanto do tremor da batida entra
export function balanca(cam, dt, dentro, raspa, m, cabe, treme2) { const S = TRANCO, O = S.o, T = TREMOR; S.b = S.b < .004 ? 0 : S.b * Math.exp(-dt * (treme2 ? 9 : 16)); S.ra = raspa ? Math.min(3, S.ra + dt) : Math.max(0, S.ra - dt * 4); if (S.s && (S.t += dt) > S.d + .03) { S.s = 0; O.fill(0); } S.sa = S.sa < .02 ? 0 : S.sa * Math.exp(-dt * 7.5); if (!S.s && !raspa && !T.q && !S.sa && !LENTE.l) return;
  const r = cam.rotation.y, sr = Math.sin(r), cr = Math.cos(r), fr = -(S.x * sr + S.z * cr), la = S.x * cr - S.z * sr, a = S.s * m, p = cam.position, D = Math.hypot(p.x, p.z), meia = cam.fov * Math.PI / 360, pe = (d) => Math.atan2(p.y, Math.max(.8, d - 2.3)) - meia * .94;
  // pra frente só até onde o carro inteiro ainda cabe na lente de agora. De dentro é a cabeça que vai
  const cabeD = 2.3 + Math.max(1.05 / Math.tan(meia) / Math.min(cam.aspect, 1.95) / .9, p.y / Math.tan(Math.min(1.4, meia * .94 + .38))), g = S.s ? onda(S.t, S.d) * a : 0, af = dentro ? .16 : Math.min(2.2, Math.max(0, D - cabeD) / Math.max(a, .01)), q = [(-sr * fr * af + cr * la * (dentro ? .12 : 1)) * g, -(Math.abs(fr) * .5 + S.y) * (dentro ? .07 : .3) * g, (-cr * fr * af - sr * la * (dentro ? .12 : 1)) * g, -(Math.max(0, fr) + S.y * .8) * (dentro ? .11 : .12) * g, -la * (dentro ? .08 : .13) * g], e = 1 - Math.exp(-dt / .012); for (let i = 0; i < 5; i++) O[i] += (q[i] - O[i]) * e;
  // de raspão: um zumbido pequeno que cansa em meio segundo
  const z = raspa * m * (.35 + .65 * Math.exp(-S.ra * 2.5)), t = S.zu = S.zu + dt, v = z * ru(t * 2.2, 60) * (dentro ? .006 : .013), b = S.sa * treme2 * (dentro ? .6 : 1);
  let k = 1; if (!dentro && (O[0] || O[2])) while (k > .1 && !cabe(p.x + O[0] * k, p.z + O[2] * k)) k -= .3; if (k < .1) k = 0;
  p.x += O[0] * k + cr * T.x; p.z += O[2] * k - sr * T.x; p.y = Math.max(.35, p.y + O[1] + v + T.y + b * .07 * ru(t * 1.7, 61)); cam.rotation.x += O[3]; if (!dentro && D > 3.8 && (S.s || LENTE.l)) cam.rotation.x = Math.min(cam.rotation.x, -pe(Math.hypot(p.x, p.z))); cam.rotation.x += T.rx + b * .026 * ru(t * 1.7, 62); cam.rotation.y += T.ry + b * .012 * ru(t * 1.7, 64); cam.rotation.z += O[4] + v * .12 + T.rz + b * .03 * ru(t * 1.7, 63); }
