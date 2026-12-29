// Jeitos da câmera (cfg.camera, lido ao vivo). "normal" é a câmera de antes e não passa por aqui. Aqui é só conta, em passos curtos: dá igual em qualquer FPS
// w rapidez da mola (amortecimento crítico: chega sem passar do ponto); zona correção que ela deixa passar; vel giro (rad/s) em que começa a segurar; ac aceleração máxima do giro; folga atraso em que volta a acompanhar, com a força puxa; nariz quanto da derrapagem ela mostra; pan quanto olha pra dentro da curva; recua, abre rapidez do recuo e da abertura; resto quanto sobra do recuo e do tremor; tranco graus que a abertura dá no turbo; dentro mola da câmera interna e do capô
const DENTRO = { w: 9, zona: .02, vel: 1.2, ac: 40, folga: .09 };
export const CAMERAS = {
  suave: { w: 4, zona: .05, vel: .8, ac: 7, folga: .45, puxa: 1.2, nariz: .12, pan: .1, recua: 2, abre: 1.4, resto: .4, tranco: 0, dentro: DENTRO },
  firme: { w: 9, pan: .2, zona: .02, vel: 2.4, ac: 26, folga: .3, nariz: 0, recua: 3.6, abre: 3, resto: .6, tranco: 3, dentro: { ...DENTRO, w: 16, folga: .04 } },
};
const dAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), lim = (v, a) => Math.min(a, Math.max(-a, v));
// S.a anda até alvo com o giro S.v; esc encurta o atraso em tela estreita, pro carro caber
export function segue(S, alvo, dt, M, esc = 1) {
  const n = Math.ceil(dt / .004), h = dt / n, de = S.alvo ?? alvo, giro = dAng(alvo, de), f = M.folga * esc, w = M.w / esc, puxa = (M.puxa ?? M.w) / esc / esc;
  for (let i = 1; i <= n; i++) { const e = dAng(de + giro * i / n, S.a), x = Math.abs(e), quer = Math.sign(e) * (M.vel * Math.tanh(w * x * x / (x + M.zona || 1) / 2 / M.vel) + puxa * Math.max(0, x - f)); S.v += lim(2 * w * (quer - S.v), M.ac / esc) * h; S.a += S.v * h; }
  S.alvo = alvo; return S.a;
}
export const assenta = (S, a) => { S.a = S.alvo = a; S.v = 0; };
