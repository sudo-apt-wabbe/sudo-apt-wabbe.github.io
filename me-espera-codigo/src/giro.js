// Giro da batida: o empurrão vezes a distância até o centro do carro vira rotação, e o pneu escorregando gasta. Só conta, em passos curtos e sem sorteio.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), MAX = 6;

// quanto o carro resiste a rodar (m²): o pesado resiste mais
const inercia = (V) => 1.9 * Math.sqrt(V.m / 1.1);
// giro (rad/s) de um empurrão i (m/s) no ponto p, medido do centro do carro
export const torque = (V, px, pz, ix, iz) => (px * iz - pz * ix) / inercia(V);
// ponto da frente em que dois carros se tocam: meio do pedaço que coincide. l: quanto o outro está pro lado; a e b: meia largura de cada um
export const meioToque = (l, a, b) => (Math.max(-a, l - b) + Math.min(a, l + b)) / 2;
// na traseira, quanto mais rápido vai, menos o pneu segura: o mesmo toque roda mais
export const solto = (v) => 1.4 + Math.min(Math.abs(v), 50) / 14;

// J.gira: w giro da batida (rad/s), t segundos desde ela. Enquanto existe, J.v e J.ang são a velocidade de verdade e a carroceria (J.h) gira por cima
export function rodopia(J, V, w, ix = 0, iz = 0) { if (V.L < 2) w = clamp(w, -1.2, 1.2); if (J.v < 0) { J.v = -J.v; J.ang += Math.PI; } empurra(J, ix, iz); J.rente = J.pat = null; const g = J.gira || (J.gira = { w: J.yr || 0, t: 0 }); g.w = clamp(g.w + w, -MAX, MAX); g.t = 0; }
function empurra(J, ix, iz) { if (!ix && !iz) return; const x = Math.sin(J.ang) * J.v + ix, z = -Math.cos(J.ang) * J.v + iz, v = Math.hypot(x, z); if (v > .05) J.ang = Math.atan2(x, -z); J.v = v; }

export function gira(J, V, h, n, amb) {
  const g = J.gira, v = J.v, b = dAng(J.ang, J.h), s = Math.sin(b), c = Math.cos(b), piso = (1 - .25 * amb.molhado) * (1 - .35 * amb.terra), A = 8.5 * piso * V.ad, lat = Math.tanh(v * s / 1.5), r = Math.min(1, v / 12);
  // atrito dos quatro pneus contra o giro; escorregando de frente ou de ré o carro procura se alinhar, e contraesterçar ajuda
  g.w -= Math.tanh(g.w / .5) * Math.min(6.5 * piso, Math.abs(g.w) / h) * h; g.w += ((amb.ajuda ? 6 : 4) * piso * r * 2 * s * c + J.st * 5 * r * Math.max(0, c)) * h; g.w -= g.w * (Math.min(2, g.t) * 2.5 + (J.freio > .1 ? 1.2 : 0) + Math.max(0, -J.st * Math.sign(g.w)) * 2.5) * h; g.t += h; // freio e volante contra o giro seguram em qualquer posição
  J.h += g.w * h; J.yr = g.w; if (v > .3) J.ang -= A * lat * c / Math.max(v, 4) * h; J.escor = 1 + Math.min(2, Math.abs(g.w) * .5 + Math.abs(s) * 2);
  J.perda += (A * Math.abs(lat * s) + 2.5 * Math.min(1, Math.abs(g.w) / 3) + V.ac * J.gas * (1 - Math.max(0, c))) / n;
  if (Math.abs(g.w) < .3 && (Math.abs(s) < .14 + .15 * Math.max(0, g.t - .8) || v < 1.5)) { J.v = c < 0 ? -v : v; if (v < 1.5) J.v *= Math.abs(c); J.ang = c < 0 ? J.ang + Math.PI : J.ang; if (v < 1.5) J.ang = J.h; J.gira = null; }
}

// encostou girando: o ponto que ia pra dentro da parede para ali, sem quicar. p: do centro ao ponto; nx, nz: pra fora da parede. Devolve a pancada (m/s)
export function apara(J, V, px, pz, nx, nz) { const g = J.gira, q = px * nz - pz * nx, vn = (Math.sin(J.ang) * nx - Math.cos(J.ang) * nz) * J.v + g.w * q; if (vn >= 0) return 0; const j = -vn / (1 + q * q / inercia(V)); g.w = clamp(g.w + q * j / inercia(V), -MAX, MAX); empurra(J, nx * j, nz * j); J.v *= 1 - Math.min(.1, j * .02); return -vn; }

// ---------- os outros ----------
// giro de quem foi atingido, pelo tamanho (L, W) e pelo peso m; devolve quanto sobra depois de dt
export const giroOutro = (L, W, m, px, pz, ix, iz) => clamp((px * iz - pz * ix) / ((L * L + W * W) / 14 * (m > 5 ? 2 : 1)), -7, 7);
export const freia = (w, dt) => Math.abs(w) < 6.5 * dt + .05 ? 0 : (w - Math.sign(w) * 6.5 * dt) * Math.exp(-dt * .6);
