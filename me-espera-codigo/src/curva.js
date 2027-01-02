// Caminho dos carros do trânsito: faixa da rua e, em cada cruzamento, uma curva tangente às duas faixas. O carro persegue um ponto desse caminho pela roda de trás, como um carro de verdade
import { k } from "./geo.js";

const N = 12, lado = (e, n, f) => e.one ? -e.w / 2 + (f + .5) * e.w / n : (f + .5) * e.w / 2 / n, lim = (v, a, b) => Math.min(b, Math.max(a, v));
export function criarCurva({ ponto, pistas, escolher, frota }) {
  // ponto da faixa f no sentido d; as quinas da rua saem arredondadas
  function faixa(e, d, s, f) {
    s = lim(s, 0, e.len); const w = Math.max(.5, Math.min(4, s, e.len - s)), p = (q) => ponto(e, d > 0 ? q : e.len - q), a = p(s - w), b = p(s), c = p(s + w); let tx = c.x - a.x, tz = c.z - a.z; const m = Math.hypot(tx, tz);
    if (m > 1e-6) { tx /= m; tz /= m; } else { tx = b.dx * d; tz = b.dz * d; } const o = lado(e, pistas(e), f) / k(b.z); return { x: (a.x + 2 * b.x + c.x) / 4 - tz * o, z: (a.z + 2 * b.z + c.z) / 4 + tx * o, tx, tz };
  }
  // liga a rua e (faixa f1) com a próxima. a e b: metros da curva antes e depois do nó; L: comprimento; g: ângulo, direita positiva; v: velocidade da curva; abre: quanto encosta pra fora antes de virar à direita
  function liga(e, d, f1, ent, tipo) {
    const l = escolher({ e, d, fx: f1, tipo }); if (!l) return null; const n = d > 0 ? e.B : e.A, n2 = pistas(l.e), T = frota.t[tipo], gr = T.L > 6, p1 = faixa(e, d, e.len, f1), q1 = faixa(e, d, e.len - Math.min(5, e.len / 2), f1), q2 = faixa(l.e, l.d, Math.min(5, l.e.len / 2), 0), kk = k(n.z);
    const s = q1.tx * q2.tz - q1.tz * q2.tx, g = Math.atan2(s, q1.tx * q2.tx + q1.tz * q2.tz), ab = Math.abs(g), vira = ab > .5 && n.e.length > 2; let f2 = g > 0 ? n2 - 1 : 0;
    if (!vira || g > 0 !== f1 > 0 && pistas(e) > 1) { const o = lado(e, pistas(e), f1); f2 = 0; for (let i = 1; i < n2; i++) if (Math.abs(lado(l.e, n2, i) - o) < Math.abs(lado(l.e, n2, f2) - o)) f2 = i; }
    const sw = vira && g > 0 ? gr ? .9 : .45 : 0, p2 = faixa(l.e, l.d, 0, f2), ex = (p2.x - p1.x) * kk + (q2.tz - q1.tz) * sw, ez = (p2.z - p1.z) * kk - (q2.tx - q1.tx) * sw; let a, b;
    if (ab < .35) a = b = Math.min(14, 3 + 10 * ab + 3.5 * Math.abs(ez * q1.tx - ex * q1.tz));
    else { const u = (ex * q2.tz - ez * q2.tx) / s, v = (ex * q1.tz - ez * q1.tx) / s, fo = Math.min(e.w / 2 - lado(e, pistas(e), f1), l.e.w / 2 - lado(l.e, n2, f2)) + sw, R = g > 0 ? lim((fo * 1.414 - T.W / 2 - .15) / .414, gr ? 7.5 : 4.6, 13) : gr ? 11 : 8.5, t = lim(R * Math.tan(Math.min(ab, 2.4) / 2), 4.5, 16); a = Math.abs(u) < 25 ? t - u : t; b = Math.abs(v) < 25 ? t + v : t; }
    a = lim(a, .3, Math.max(.3, e.len - (ent ? ent.b : 0) - .2)); b = lim(b, .3, Math.max(.3, l.e.len * .6));
    const A = faixa(e, d, e.len - a, f1), B = faixa(l.e, l.d, b, f2), x0 = A.x + A.tz * sw / kk, z0 = A.z - A.tx * sw / kk, x3 = B.x + B.tz * sw / kk, z3 = B.z - B.tx * sw / kk, c = Math.hypot(x3 - x0, z3 - z0), s2 = A.tx * B.tz - A.tz * B.tx, g2 = Math.abs(Math.atan2(s2, A.tx * B.tx + A.tz * B.tz)); let h1 = g2 > .01 ? c * .667 * Math.tan(g2 / 4) / Math.sin(Math.min(g2, 2.8) / 2) : c / 3, h2 = h1;
    if (g2 > .35) { const u = ((x3 - x0) * B.tz - (z3 - z0) * B.tx) / s2, v = ((x3 - x0) * A.tz - (z3 - z0) * A.tx) / s2; if (u > 0) h1 = Math.min(h1, u); if (v < 0) h2 = Math.min(h2, -v); }
    const P = new Float64Array((N + 1) * 5); let L = 0, cur = 0; for (let i = 0; i <= N; i++) { const t = i / N, w = 1 - t, c0 = w * w * w, c1 = 3 * w * w * t, c2 = 3 * w * t * t, c3 = t * t * t, x1 = A.tx * h1, z1 = A.tz * h1, x2 = x3 - x0 - B.tx * h2, z2 = z3 - z0 - B.tz * h2; const x = x0 + c1 * x1 + c2 * x2 + c3 * (x3 - x0), z = z0 + c1 * z1 + c2 * z2 + c3 * (z3 - z0); let tx = w * w * x1 + 2 * w * t * (x2 - x1) + t * t * (x3 - x0 - x2), tz = w * w * z1 + 2 * w * t * (z2 - z1) + t * t * (z3 - z0 - z2); const m = Math.hypot(tx, tz) || 1; tx /= m; tz /= m;
      if (i) { const j = i * 5 - 5, ds = Math.hypot(x - P[j], z - P[j + 1]) * kk; L += ds; cur = Math.max(cur, Math.abs(Math.atan2(P[j + 2] * tz - P[j + 3] * tx, P[j + 2] * tx + P[j + 3] * tz)) / Math.max(ds, .3)); } P.set([x, z, tx, tz, L], i * 5); }
    return Object.assign(l, { a, b, L: L || .1, P, f1, f2, sw, g, vira, v: Math.sqrt(2.7 / lim(cur, .005, gr ? .14 : .25)), prox: null });
  }
  const naCurva = (l, u) => { const P = l.P, m = lim(u, 0, 1) * l.L; let i = 5; while (i < N * 5 && P[i + 4] < m) i += 5; const j = i - 5, t = lim((m - P[j + 4]) / (P[i + 4] - P[j + 4] || 1), 0, 1), tx = P[j + 2] + (P[i + 2] - P[j + 2]) * t, tz = P[j + 3] + (P[i + 3] - P[j + 3]) * t, q = Math.hypot(tx, tz) || 1; return { x: P[j] + (P[i] - P[j]) * t, z: P[j + 1] + (P[i + 1] - P[j + 1]) * t, tx: tx / q, tz: tz / q }; };
  // onde passa o caminho do carro c quando ele tiver andado até s (pode entrar nas próximas ruas)
  function onde(c, s) {
    let { e, d, ent, prox: l, fl: f } = c; while (s > e.len && l) { s -= e.len; f += l.f2 - l.f1; e = l.e; d = l.d; ent = l; l = l.prox; }
    const la = (e.one ? e.w : e.w / 2) / pistas(e); let p, o = c.enc + (c.ab || 0); if (l && s > e.len - l.a) { p = naCurva(l, (s - e.len + l.a) / (l.a + l.b)); o += (f - l.f1) * la + l.sw; } else if (ent && s < ent.b) { p = naCurva(ent, (ent.a + s) / (ent.a + ent.b)); o += (f - ent.f2) * la + ent.sw; } else p = faixa(e, d, s, f);
    const kk = k(p.z), m = Math.max(0, s - e.len); p.x += (p.tx * m - p.tz * o) / kk; p.z += (p.tz * m + p.tx * o) / kk; return p;
  }
  // quantos metros de rua valem um metro andado: dentro da curva o caminho é mais longo ou mais curto que o pedaço de rua
  const passo = (c) => { const l = c.prox && c.s > c.e.len - c.prox.a ? c.prox : c.ent && c.s < c.ent.b ? c.ent : null; return l ? (l.a + l.b) / l.L : 1; };
  // prepara as próximas ruas, o bastante pra frear e mirar
  function rota(c) { if (c.prox && c.prox.e.morto) c.prox = null; let l = c.prox ||= liga(c.e, c.d, c.fx, c.ent, c.tipo), m = c.e.len - c.s; for (let i = 0; l && i < 3 && (m += l.e.len) < 45; i++) { if (l.prox && l.prox.e.morto) l.prox = null; l = l.prox ||= liga(l.e, l.d, l.f2, l, c.tipo); } }
  // até onde dá pra ir agora sem passar do ponto nas próximas curvas
  function veloz(c, vm) { if (c.ent && c.s < c.ent.b + 1) vm = Math.min(vm, c.ent.v); let m = c.e.len - c.s; for (let l = c.prox, i = 0; l && i < 4; l = l.prox, i++) { vm = Math.min(vm, Math.sqrt(l.v * l.v + 3.2 * Math.max(0, m - l.a - 1))); m += l.e.len; } const i = onde(c, c.s + 3), w = 5 + c.v, j = onde(c, c.s + 3 + w), a = Math.abs(Math.atan2(i.tx * j.tz - i.tz * j.tx, i.tx * j.tx + i.tz * j.tz)); return a > .1 ? Math.min(vm, Math.max(3, Math.sqrt(2.9 * w / a))) : vm; }
  // anda: a roda de trás vai pra onde o carro aponta e o rumo só muda com ele andando
  function anda(c, dt, kk, mundo) {
    const T = frota.t[c.tipo], ex = T.pe[3] - T.pe[1], q = onde(c, c.s), er = ((c.x - q.x) * q.tx + (c.z - q.z) * q.tz) * kk; c.s = Math.max(0, c.s + lim(er, -3, 3) * (1 - Math.exp(-dt * 2)));
    const tg = c.ent && c.s < c.ent.b ? -c.ent.sw : c.prox && c.e.len - c.s < c.prox.a + 18 ? -c.prox.sw : 0, di = tg - (c.ab || 0); c.ab = (c.ab || 0) + Math.sign(di) * Math.min(Math.abs(di), Math.min(1, c.v * .12) * dt);
    let sx = Math.sin(c.h), sz = -Math.cos(c.h), x = c.x - sx * ex / 2 / kk, z = c.z - sz * ex / 2 / kk; const m = onde(c, c.s - ex / 2 + Math.max(ex / 2 + 1.5, 2.2 + c.v * .42)), dx = (m.x - x) * kk, dz = (m.z - z) * kk, al = Math.atan2(sx * dz - sz * dx, sx * dx + sz * dz), mx = Math.min(Math.tan(ex > 4 ? .75 : .62) / ex, 6 / (c.v * c.v + .01));
    // virado pro lado errado depois de uma batida: manobra de frente e de ré
    if (Math.abs(al) > (c.volta ? 1.35 : 2.2)) c.man = (c.man || 0) + dt; else if (Math.abs(al) < 1) c.man = 0; const re = c.man && c.man % 3.6 > 1.8 ? -1 : 1, cu = c.man ? Math.sign(al) * re * mx : lim(2 * Math.sin(al) / Math.max(Math.hypot(dx, dz), 2), -mx, mx); c.k = (c.k || 0) + (cu - (c.k || 0)) * (1 - Math.exp(-dt * 9));
    const v = c.v * re * dt, g = v * c.k; sx = Math.sin(c.h + g / 2); sz = -Math.cos(c.h + g / 2); x += sx * v / kk; z += sz * v / kk; c.h += g; c.x = x + Math.sin(c.h) * ex / 2 / kk; c.z = z - Math.cos(c.h) * ex / 2 / kk;
    if (c.volta) { if (!c.man && Math.abs(c.ab) < .1) c.volta = false; const w = mundo.colidir(c, T.W / 2); if (w) { c.x += w.x * (T.W / 2 - w.d) / kk; c.z += w.z * (T.W / 2 - w.d) / kk; if (c.man) c.man = (Math.floor(c.man / 1.8) + 1) * 1.8; } }
  }
  // acabou de bater: retoma a rua de onde parou, no sentido em que ficou apontado, e volta pra faixa aos poucos
  function retoma(c, mundo) { let m = mundo.maisPerto(c.x, c.z, 1, (e) => e === c.e); if (!m || m.d > c.e.w / 2 + 2) m = mundo.maisPerto(c.x, c.z, 1, (e) => e.pri >= 2 && !e.terra) || m; c.ent = c.prox = null; c.sd = c.man = c.k = c.enc = c.ab = 0; c.volta = true; if (!m) return; const p = ponto(m.e, m.s), d = m.e.one || p.dx * Math.sin(c.h) - p.dz * Math.cos(c.h) >= 0 ? 1 : -1, la = ((c.z - p.z) * p.dx - (c.x - p.x) * p.dz) * d * k(c.z), n = pistas(m.e); c.e = m.e; c.d = d; c.s = d > 0 ? m.s : m.e.len - m.s; c.fx = 0; for (let i = 1; i < n; i++) if (Math.abs(lado(c.e, n, i) - la) < Math.abs(lado(c.e, n, c.fx) - la)) c.fx = i; c.fl = c.fx; c.ab = lim(la - lado(c.e, n, c.fx), -6, 6); }
  return { onde, passo, rota, veloz, anda, retoma };
}
