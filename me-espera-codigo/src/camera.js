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

// ---------- câmera de trás próxima (cfg.cameraDist) ----------
// a distância sai da abertura da lente: quando ela abre na velocidade a câmera chega mais perto, e o carro segue ocupando o mesmo tanto da tela enquanto a pista estica
// comp, larg, alt: tamanho do veículo; f: abertura em graus; l: recuo da aceleração; vira: ângulo do carro na tela (de lado ele é mais comprido, e a câmera recua). Devolve L (até o centro do carro), H altura e pit inclinação
const quanto = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
export function proxima([comp, larg, alt], f, aspecto, l, vira) { const d = larg / (2 * Math.tan(f * Math.PI / 360) * Math.min(aspecto, 1.95) * (.68 - .26 * quanto(aspecto, .46, 1.78))); return { L: comp / 2 + Math.max(1.6, d) + l + Math.sin(vira) ** 2 * (4.2 - 2.7 * quanto(aspecto, .46, 1.78)), H: alt + .3 + (aspecto < 1 ? .35 : 0), pit: .15, me: comp / 2 }; }

// o jeito da Próxima. lente: abertura parada, o que abre até a velocidade cheia (vel, m/s) e no nitro; longe e perto: metros na arrancada, no nitro e na freada; dentro: metros que ela vai pra dentro da curva; pan: quanto olha pra saída; fora: quanto gira por fora na derrapagem
export const PERTO = { lente: 59, abre: 22, vel: 80, nitro: 7, longe: .075, imp: .95, perto: .04, ritmo: .35, dentro: .55, pan: .2, fora: .22 };
export const rapidez = (v) => { const q = quanto(Math.abs(v), 0, PERTO.vel); return q * (1.35 - .35 * q); };

// ---------- tranco ----------
// a câmera só treme em pancada: vai pro lado do golpe e volta, uma mola que morre em uns 0,35 s. q de 0 a 1; x, z rumo; y pra baixo
export const TRANCO = { q: 0, v: 0, x: 0, z: 0, y: 0 };
export function golpe(f, x, z, y = 0) { const s = quanto(f, 3, 20) ** .8; if (s * 40 <= Math.abs(TRANCO.v) + Math.abs(TRANCO.q) * 24) return; Object.assign(TRANCO, { v: s * 40, q: 0, x, z, y }); }
export function balanca(cam, dt, dentro) { const S = TRANCO, n = Math.ceil(dt / .004), h = dt / n; for (let i = 0; i < n; i++) { S.v += (-576 * S.q - 22 * S.v) * h; S.q += S.v * h; } if (Math.abs(S.q) < .002 && Math.abs(S.v) < .05) { S.q = S.v = 0; return; }
  const r = cam.rotation.y, p = S.q * (dentro ? .07 : .15), fr = -(S.x * Math.sin(r) + S.z * Math.cos(r)), la = S.x * Math.cos(r) - S.z * Math.sin(r); cam.position.x += S.x * p; cam.position.z += S.z * p; cam.position.y -= S.y * p; cam.rotation.x -= (fr + S.y) * S.q * .022; cam.rotation.z -= la * S.q * .014; }
