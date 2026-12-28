// Classe de renda de um lugar, só pra escolher o tipo de casa. Fonte: IBGE, Censo 2022 (setores censitários).
// await carregarRenda() uma vez (na página ou no worker); depois classe(lon, lat) ou classeXZ(x, z): 0 baixa, 1 média-baixa, 2 média-alta/alta, -1 sem dado.
const R = 6378137, PI = Math.PI;
let g = null;
export function abrirRenda(buf) {
  const d = new DataView(buf); if (buf.byteLength < 18 || d.getUint32(0) !== 0x52454e31) throw Error("renda.bin inválido");
  const cel = d.getUint16(12, true), nx = d.getUint16(14, true), nz = d.getUint16(16, true), b = new Uint8Array(buf, 18), ix = new Uint16Array(nx * nz), bl = [];
  let p = 0; const bit = () => (b[p >> 3] >> (p++ & 7)) & 1;
  const no = (s, x, z, t) => { if (t > 1 && bit()) { t >>= 1; no(s, x, z, t); no(s, x + t, z, t); no(s, x, z + t, t); no(s, x + t, z + t, t); return s; } const v = bit() | bit() << 1; if (t === 32 && v === 3) return null; s ||= new Uint8Array(1024); for (let j = z; j < z + t; j++) s.fill(v, j * 32 + x, j * 32 + x + t); return s; };
  for (let i = 0; i < ix.length; i++) { const div = (b[p >> 3] >> (p & 7)) & 1, s = no(div ? new Uint8Array(1024) : null, 0, 0, 32); if (s) ix[i] = bl.push(s); }
  if (p > b.length * 8) throw Error("renda.bin cortado");
  const c = new Uint8Array(bl.length * 1024); bl.forEach((s, i) => c.set(s, i * 1024));
  g = { x0: d.getInt32(4, true), z0: d.getInt32(8, true), cel, nx, nz, ix, c };
}
export async function carregarRenda(url = "renda.bin") { const r = await fetch(url); if (!r.ok) throw Error("renda " + r.status); abrirRenda(await r.arrayBuffer()); }
export function classeXZ(x, z) {
  if (!g) return -1;
  const i = Math.floor((x - g.x0) / g.cel), j = Math.floor((z - g.z0) / g.cel), a = i >> 5, e = j >> 5;
  if (!(a >= 0 && e >= 0 && a < g.nx && e < g.nz)) return -1;
  const n = g.ix[e * g.nx + a]; if (!n) return -1;
  const v = g.c[(n - 1) * 1024 + (j & 31) * 32 + (i & 31)]; return v === 3 ? -1 : v;
}
export const classe = (lon, lat) => classeXZ(lon * PI / 180 * R, -R * Math.log(Math.tan(PI / 4 + lat * PI / 360)));
// mistura das 4 células em volta, sem degrau na divisa. f: classe -> número. Longe de qualquer dado, 0
export function suave(x, z, f) {
  if (!g) return 0;
  const a = (x - g.x0) / g.cel - .5, b = (z - g.z0) / g.cel - .5, i = Math.floor(a), j = Math.floor(b); let s = 0, w = 0;
  for (const p of [0, 1]) for (const q of [0, 1]) { const c = classeXZ(g.x0 + (i + p + .5) * g.cel, g.z0 + (j + q + .5) * g.cel), m = (p ? a - i : 1 - a + i) * (q ? b - j : 1 - b + j); if (c >= 0) { s += f(c) * m; w += m; } }
  return w ? s / w * Math.min(1, w * 3) : 0;
}
