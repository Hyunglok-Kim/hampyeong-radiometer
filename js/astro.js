/* Where the Sun, the Moon, the planets, the stars and the Milky Way stand over Hampyeong, and what the calculated beam takes in.
   Checked against astropy: directions within 0.1 degrees */
import { MAP, BEAM } from "./skydata.js?v=611cf532";

export const RAD = Math.PI / 180, TAU = 2 * Math.PI, LAT = 35.01, LON = 126.55;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mod = (x, n = 360) => ((x % n) + n) % n, C = (d) => Math.cos(d * RAD), S = (d) => Math.sin(d * RAD);

/* Vectors are [north, east, up]; time is seconds since 1970 */
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], by = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)], flip = (A) => [0, 1, 2].map((i) => [A[0][i], A[1][i], A[2][i]]);
export const mul = (A, B) => { const F = flip(B); return A.map((r) => F.map((c) => dot(r, c))); }, vec = (a, b) => [C(b) * C(a), C(b) * S(a), S(b)], unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const tip = (e) => [[1, 0, 0], [0, C(e), -S(e)], [0, S(e), C(e)]];          // ecliptic to equatorial
const GAL = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];          // equatorial (J2000) to galactic
export const day = (t) => t / 86400 - 10957.5;          // days since J2000
/** equatorial of date to north, east, up */
const turn = (t) => { const s = 280.46061837 + 360.98564736629 * day(t) + LON; return [[-C(s) * S(LAT), -S(s) * S(LAT), C(LAT)], [-S(s), C(s), 0], [C(s) * C(LAT), S(s) * C(LAT), S(LAT)]]; };
/** precession: J2000 to date */
const drift = (T) => { const z = 0.6406161 * T, q = 0.556753 * T; return [[C(z) * C(q) * C(z) - S(z) * S(z), -S(z) * C(q) * C(z) - C(z) * S(z), -S(q) * C(z)], [C(z) * C(q) * S(z) + S(z) * C(z), -S(z) * C(q) * S(z) + C(z) * C(z), -S(q) * S(z)], [C(z) * S(q), -S(z) * S(q), C(q)]]; };
/** equatorial (J2000) to north, east, up */
export const local = (t) => mul(turn(t), drift(day(t) / 36525));
/** north, east, up to galactic */
export const toGal = (t) => mul(GAL, flip(local(t)));
function lift(v) {          // refraction
  const h = Math.asin(clamp(v[2], -1, 1)) / RAD; if (h < -1 || h > 85) return v;
  const u = h + 0.017 / Math.tan((h + 10.3 / (h + 5.11)) * RAD), k = C(u) / Math.max(1e-6, Math.hypot(v[0], v[1])); return [v[0] * k, v[1] * k, S(u)];
}
// planets: JPL approximate elements, 1800-2050
const ORBIT = {
  mercury: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  earth: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
};
function helio([p, q], T) {
  const [a, e, i, L, w, n] = p.map((x, k) => x + q[k] * T), M = mod(L - w + 180) - 180; let E = M + e / RAD * S(M);
  for (let k = 0; k < 6; k++) E -= (E - e / RAD * S(E) - M) / (1 - e * C(E));
  const x = a * (C(E) - e), y = a * Math.sqrt(1 - e * e) * S(E), u = w - n;
  return [(C(u) * C(n) - S(u) * S(n) * C(i)) * x - (S(u) * C(n) + C(u) * S(n) * C(i)) * y, (C(u) * S(n) + S(u) * C(n) * C(i)) * x - (S(u) * S(n) - C(u) * C(n) * C(i)) * y, S(u) * S(i) * x + C(u) * S(i) * y];
}
const sunLon = (d) => { const g = 357.528 + 0.9856003 * d; return 280.46 + 0.9856474 * d + 1.915 * S(g) + 0.02 * S(2 * g); };
function luna(T) {          // the Moon (main terms of Meeus, about 0.02 degrees)
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const l = 6.288774 * S(m) + 1.274027 * S(2 * D - m) + 0.658314 * S(2 * D) + 0.213618 * S(2 * m) - 0.185116 * S(M) - 0.114332 * S(2 * F) + 0.058793 * S(2 * D - 2 * m) + 0.057066 * S(2 * D - M - m) + 0.053322 * S(2 * D + m) + 0.045758 * S(2 * D - M)
    - 0.040923 * S(M - m) - 0.03472 * S(D) - 0.030383 * S(M + m) + 0.015327 * S(2 * D - 2 * F) - 0.012528 * S(m + 2 * F) + 0.01098 * S(m - 2 * F) + 0.010675 * S(4 * D - m) + 0.010034 * S(3 * m) + 0.008548 * S(4 * D - 2 * m) - 0.007888 * S(2 * D + M - m) - 0.006766 * S(2 * D + M) - 0.005163 * S(D - m);
  const b = 5.128122 * S(F) + 0.280602 * S(m + F) + 0.277693 * S(m - F) + 0.173237 * S(2 * D - F) + 0.055413 * S(2 * D - m + F) + 0.046271 * S(2 * D - m - F) + 0.032573 * S(2 * D + F) + 0.017198 * S(2 * m + F) + 0.009266 * S(2 * D + m - F) + 0.008822 * S(2 * m - F) + 0.008216 * S(2 * D - M - F);
  return [218.3164477 + 481267.88123421 * T + l, b, 385000.56 - 20905.355 * C(m) - 3699.111 * C(2 * D - m) - 2955.968 * C(2 * D) - 569.925 * C(2 * m) + 48.888 * C(M) + 246.158 * C(2 * D - 2 * m) - 152.138 * C(2 * D - M - m) - 170.733 * C(2 * D + m) - 204.586 * C(2 * D - M) - 129.62 * C(M - m) + 108.743 * C(D) + 104.755 * C(M + m)];
}
/** apparent directions of the Sun, the Moon and the planets */
export function bodies(t) {
  const d = day(t), T = d / 36525, H = turn(t), E = mul(H, tip(23.439291 - 0.0130042 * T)), out = { sun: lift(by(E, vec(sunLon(d), 0))) }, [l, b, r] = luna(T), m = by(E, vec(l, b)).map((x) => x * r);
  m[2] -= 6371; out.moon = lift(unit(m));
  const me = helio(ORBIT.earth, T), Q = mul(mul(H, drift(T)), tip(23.4392911));
  for (const k of ["mercury", "venus", "mars", "jupiter", "saturn"]) { let p = helio(ORBIT[k], T); p = helio(ORBIT[k], T - Math.hypot(...p.map((x, i) => x - me[i])) * 0.0057755 / 36525); out[k] = lift(unit(by(Q, p.map((x, i) => x - me[i])))); }
  return out;
}
/* the table has one value (dB) for every degree, rounded: smoothed a little and joined with a cubic, so that curves have no corners */
const EVEN = BEAM.map((v, i) => { const q = (k) => BEAM[Math.abs(k) > 180 ? 360 - k : Math.abs(k)]; return i === 0 || i > 178 ? v : (-3 * q(i - 2) + 12 * q(i - 1) + 17 * v + 12 * q(i + 1) - 3 * q(i + 2)) / 35; });
const DB = (a) => { const i = Math.min(179, Math.floor(a)), x = a - i, p = [EVEN[Math.abs(i - 1)], EVEN[i], EVEN[i + 1], EVEN[Math.min(180, i + 2)]]; return p[1] + 0.5 * x * (p[2] - p[0] + x * (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3] + x * (3 * (p[1] - p[2]) + p[3] - p[0]))); };
/** calculated antenna pattern: power a degrees off the axis (1 on the axis) */
export const gain = (a) => 10 ** (DB(clamp(a, 0, 180)) / 10);
/** n directions in the beam that carry equal power: [angle off the axis, turn] */
export function rays(n, g = gain) {
  const c = []; let s = 0; for (let i = 0; i < 1440; i++) c.push(s += g((i + 0.5) / 8) * S((i + 0.5) / 8));
  let k = 0; return Array.from({ length: n }, (_, i) => { while (c[k] < (i + 0.5) / n * s) k++; return [(k + 0.5) / 8, mod(i * 0.6180339887, 1) * 360]; });
}
/** those directions for a beam at bearing a, elevation h */
export function spread(a, h, list) {
  const c = [C(h) * C(a), C(h) * S(a), S(h)], u = [-S(h) * C(a), -S(h) * S(a), C(h)], r = [-S(a), C(a), 0];
  return list.map(([q, p]) => { const x = S(q) * S(p), y = S(q) * C(p), z = C(q); return [0, 1, 2].map((i) => z * c[i] + x * r[i] + y * u[i]); });
}
/** brightness temperature (K) in the 1.4 GHz map */
export const kelvin = (map, G, v) => { const g = by(G, v); return map[Math.min(255, Math.floor((0.5 - Math.asin(clamp(g[2], -1, 1)) / Math.PI) * 256)) * 512 + Math.floor(mod(Math.atan2(g[1], g[0]) / TAU, 1) * 512) % 512]; };


const lnR = Math.log(1 + (MAP.t1 - MAP.t0) / MAP.soft); export const SCALE = [MAP.t0, MAP.soft, lnR];
/** loads the 1.4 GHz map: { image, map } with map in kelvin, 512 x 256 */
export const loadMap = () => new Promise((ok, no) => { const i = new Image(); i.onerror = no; i.onload = () => { const c = Object.assign(document.createElement("canvas"), { width: 512, height: 256 }), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0); const p = g.getImageData(0, 0, 512, 256).data, map = new Float32Array(131072); for (let j = 0; j < map.length; j++) map[j] = MAP.t0 + MAP.soft * (Math.exp(p[4 * j + 1] / 255 * lnR) - 1); ok({ image: i, map }); }; i.src = MAP.src; });
