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
// nitro abre, troca de marcha fecha num piscar, freada fecha enquanto dura. Um manda por vez: batida > freada > troca > nitro. px: quanto a câmera chega perto (m)
export const LENTE = { n: 0, tn: 9, te: 0, f1: 0, f: 0, g: 0, tg: 9, ga: 0, gd: .07, b: 0, px: 0 };
const ABRE = [[11, 7, 4.5, .25], [6.5, 3.5, 2.5, .5], [4.5, 2, 1.5, 0]]; // próxima, normal, dentro: nitro, freada, troca (graus) e aproximação (m)
// f: força da troca; corte: segundos sem força daquele motor. Trocas coladas perdem força e nunca somam
export function trocou(f, corte, sobe) { const L = LENTE; L.ga = f * (.35 + .65 * Math.min(1, L.tg / .6)) * (sobe ? 1 : .45); L.tg = 0; L.gd = lim(.045 + corte * .25, .08); }
export function lente(dt, vista, { nitro, freio, mao, v, m, calmo }) { const L = LENTE, A = ABRE[vista], e = (r) => 1 - Math.exp(-dt * r); L.tn = nitro ? L.tn + dt : -dt; if (L.tn < 0) L.tn = 0;
  L.n += (+!!nitro - L.n) * e(nitro ? 8 : 2.6); L.te = freio > .02 || mao ? L.te + dt : 0; L.f1 += ((v > 3 && L.te > .09 ? /* toque curto não pulsa */ Math.max(freio * Math.min(1, v / 30), mao ? .25 * Math.min(1, v / 30) : 0) : 0) - L.f1) * e(nitro ? 30 : 16); L.f += (L.f1 - L.f) * e(L.f1 > L.f ? 15 : 7);
  L.tg += dt; const q = (L.tg - L.gd) / .3, g = q < 0 ? 1 : q < 1 ? Math.cos(q * Math.PI / 2) ** 2 : 0; L.g += (g * L.ga - L.g) * e(60); L.b += (+!!TRANCO.s - L.b) * e(TRANCO.s ? 40 : 7); if (L.g < .002 && !g) L.g = 0;
  const s = L.tn / .11, li = 1 - L.b, t = L.g * (1 - Math.min(1, L.f * 1.5)) * (calmo ? 0 : m); L.px = li * A[3] * (L.f + t * .8); return li * (A[0] * L.n * (calmo ? .5 : 1) + (nitro && !calmo ? A[0] * .3 * s * Math.exp(1 - s) : 0) - A[1] * L.f * (calmo ? .5 : 1) - A[2] * t); }
// ---------- tranco ----------
// a câmera só mexe em pancada: é jogada pro lado do golpe, volta passando um pouco do ponto e para. Tudo sai de s (0 a 1), que vem da velocidade perdida; a duração é contada, de 0,18 a 0,5 s, então nunca sobra balanço
// s força, t idade, d duração, x, z rumo, y pra baixo; para: segundos de quase parada; b: desfoque do centro pra fora; o: onde a câmera está agora [x, y, z, inclina, tomba, abre]
export const TRANCO = { s: 0, t: 0, d: 1, x: 0, z: 0, y: 0, para: 0, b: 0, ra: 0, zu: 0, o: [0, 0, 0, 0, 0, 0] };
// f em m/s perdidos; cheia: batida de verdade (muro ou carro), que acima de 80 km/h também segura o tempo e borra. Uma pancada menor que o resto da anterior não conta, e nunca somam
export function golpe(f, x, z, y = 0, cheia = false) { const S = TRANCO, s = quanto(f, 0, 80) ** .5; if (s < .03 || s <= S.s * (1 - S.t / S.d)) return; Object.assign(S, { s, t: 0, d: .16 + .3 * quanto(s, .18, .7), x, z, y }); if (cheia && f > 22) { S.para = .055 + .03 * quanto(f, 22, 60); S.b = .07 + .07 * quanto(f, 22, 60); } }
export function para(dt) { const S = TRANCO; if (S.para <= 0) return 1; S.para -= dt; return .12; }
// sobe em 45 ms e volta com um retorno curto; chega em zero no fim da duração
const onda = (t, d) => { const k = (t - .045) / (d - .045); return k < 0 ? Math.sin(t / .045 * Math.PI / 2) : k < 1 ? Math.cos(k * Math.PI * 1.5) * (1 - k) ** 2 : 0; };
// raspa: 0 a 1 enquanto encosta no muro andando; m: metade na câmera suave; cabe(x, z): a câmera pode ficar ali?
export function balanca(cam, dt, dentro, raspa, m, cabe) { const S = TRANCO, O = S.o; S.b = S.b < .004 ? 0 : S.b * Math.exp(-dt * 16); S.ra = raspa ? Math.min(3, S.ra + dt) : Math.max(0, S.ra - dt * 4); if (S.s && (S.t += dt) > S.d + .03) { S.s = 0; O.fill(0); } if (!S.s && !raspa) return;
  const r = cam.rotation.y, sr = Math.sin(r), cr = Math.cos(r), fr = -(S.x * sr + S.z * cr), la = S.x * cr - S.z * sr, a = S.s * m, p = cam.position, D = Math.hypot(p.x, p.z);
  // pra frente só até perto da lataria. De dentro é a cabeça que vai
  const g = S.s ? onda(S.t, S.d) * a : 0, af = dentro ? .16 : Math.min(1.7, Math.max(0, D - 3.2) / Math.max(a, .01)), q = [(-sr * fr * af + cr * la * (dentro ? .12 : 1)) * g, -(Math.abs(fr) * .5 + S.y) * (dentro ? .07 : .3) * g, (-cr * fr * af - sr * la * (dentro ? .12 : 1)) * g, -(Math.max(0, fr) + S.y * .8) * (dentro ? .11 : .12) * g, -la * (dentro ? .08 : .11) * g, (dentro ? 8 : 14) * Math.abs(g)], e = 1 - Math.exp(-dt / .012); for (let i = 0; i < 6; i++) O[i] += (q[i] - O[i]) * e;
  // de raspão: um zumbido pequeno que cansa em meio segundo
  const z = raspa * m * (.35 + .65 * Math.exp(-S.ra * 2.5)), t = S.zu = (S.zu + dt) % 60, v = z * (Math.sin(t * 139) + .6 * Math.sin(t * 211)) * (dentro ? .004 : .009);
  let k = 1; if (!dentro && (O[0] || O[2])) while (k > .1 && !cabe(p.x + O[0] * k, p.z + O[2] * k)) k -= .3; if (k < .1) k = 0;
  p.x += O[0] * k; p.z += O[2] * k; p.y = Math.max(.35, p.y + O[1] + v); cam.rotation.x += O[3]; cam.rotation.z += O[4] + v * .12; if (O[5]) { cam.fov += O[5]; cam.updateProjectionMatrix(); } }
