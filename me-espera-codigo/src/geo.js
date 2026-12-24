// Conversões entre latitude/longitude e o "mundo" do jogo.
// X = leste, Z = sul, em metros de Mercator. Multiplique por k(Z) pra ter metros reais.
export const R = 6378137, PI = Math.PI, HALF = PI * R, Z14 = 16384, TS = 2 * HALF / Z14;
export const lonX = (lon) => lon * PI / 180 * R;
export const latZ = (lat) => -R * Math.log(Math.tan(PI / 4 + lat * PI / 360));
export const xLon = (x) => x / R * 180 / PI;
export const zLat = (z) => (2 * Math.atan(Math.exp(-z / R)) - PI / 2) * 180 / PI;
export const k = (z) => 1 / Math.cosh(z / R);
export const tileOf = (v) => Math.floor((v + HALF) / TS);
export const tileW = (t) => t * TS - HALF;
export function distGeo(ax, az, bx, bz) { // haversine, em metros
  const la = zLat(az) * PI / 180, lb = zLat(bz) * PI / 180, dl = (bx - ax) / R;
  const h = Math.sin((lb - la) / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin(dl / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const hash = (a, b = 0) => { let h = (a | 0) * 374761393 + (b | 0) * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rng(s) { let a = (s * 4294967296) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const CLASSES = { // largura total (m) mão dupla / mão única, limite km/h, prioridade
  motorway: [16, 11, 110, 8], trunk: [11, 10.5, 90, 7], primary: [13, 9.6, 60, 6], secondary: [10.5, 8, 50, 5],
  tertiary: [8.6, 6.8, 40, 4], minor: [7, 5.6, 30, 3], service: [4.6, 4, 20, 2], track: [4.2, 3.6, 40, 1],
};
