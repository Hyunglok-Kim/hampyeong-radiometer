/* What an L-band antenna sees, calculated (nothing here is measured).
   Soil: Mironov et al. (2009) dielectric model, Fresnel reflection with an exponential roughness term. Vegetation: tau-omega model.
   Sky: 1.4 GHz map including the cosmic background, plus the emission of the air. Sun: flux of a quiet day spread over the calculated beam. */
import { RAD, gain, rays, spread, kelvin, toGal, bodies, dot, clamp } from "./astro.js?v=f4cd3fc7";

const F = 1.4135e9, TAU = 2 * Math.PI, AIR = 2.1;
/** complex permittivity [real, imaginary] of moist soil; mv in m3/m3, clay in percent */
export function soil(mv, clay = 20) {
  const C = clay, nd = 1.634 - 0.00539 * C + 2.748e-5 * C * C, kd = 0.03952 - 4.038e-4 * C, mt = 0.02863 + 3.0673e-3 * C;
  const water = (e0, tau, sigma) => { const x = TAU * F * tau, q = (e0 - 4.9) / (1 + x * x), re = 4.9 + q, im = q * x + sigma / (TAU * F * 8.854e-12), m = Math.hypot(re, im); return [Math.sqrt((m + re) / 2), Math.sqrt((m - re) / 2)]; };
  const b = water(79.8 - 0.854 * C + 0.00327 * C * C, 1.062e-11 + 3.45e-14 * C, 0.3112 + 0.00467 * C), u = water(100, 8.5e-12, 0.3631 + 0.01217 * C), low = Math.min(mv, mt), up = Math.max(0, mv - mt);
  const n = nd + (b[0] - 1) * low + (u[0] - 1) * up, k = kd + b[1] * low + u[1] * up; return [n * n - k * k, 2 * n * k];
}
const root = ([a, b]) => { const m = Math.hypot(a, b); return [Math.sqrt((m + a) / 2), Math.sign(b || 1) * Math.sqrt((m - a) / 2)]; }, over = ([a, b], [c, d]) => { const q = c * c + d * d; return [(a * c + b * d) / q, (b * c - a * d) / q]; };
/** reflectivity [H, V] of a smooth surface with permittivity e at an incidence angle whose cosine is c */
export function fresnel(e, c) {
  const s = root([e[0] - 1 + c * c, -e[1]]), h = over([c - s[0], -s[1]], [c + s[0], s[1]]), v = over([e[0] * c - s[0], -e[1] * c - s[1]], [e[0] * c + s[0], -e[1] * c + s[1]]); return [h[0] ** 2 + h[1] ** 2, v[0] ** 2 + v[1] ** 2];
}
/** brightness temperature [H, V] of a field: Ts soil and plants, tau optical depth of the plants, rough 0 smooth .. 1 ploughed, sky what it reflects */
export function field(e, c, { Ts = 286, tau = 0.1, omega = 0.05, rough = 0.3, sky = 6 } = {}) {
  const g = Math.exp(-tau / Math.max(c, 0.05)); return fresnel(e, c).map((r) => { r *= Math.exp(-rough * c * c); return Ts * (1 - r) * g + Ts * (1 - omega) * (1 - g) * (1 + r * g) + sky * r * g * g; });
}
const beamArea = (() => { let s = 0; for (let i = 0; i < 1800; i++) { const a = (i + 0.5) / 10; s += gain(a) * Math.sin(a * RAD) * 0.1 * RAD * TAU; } return s; })();          // steradian
/** the Sun in the middle of the beam (K) for a flux in solar flux units */
export const sunPeak = (sfu = 75) => sfu * 1e-22 * (299792458 / F) ** 2 / (2 * 1.380649e-23 * beamArea);
export const SUN = sunPeak();
/** emission of the air towards the zenith distance whose cosine is z */
export const air = (z) => AIR / Math.max(0.035, z);

const LIST = rays(320);
/** what the antenna at a bearing and an angle would read: { h, v, parts: { ground, hills, sky, milky, sun } }
    env: { map (1.4 GHz map), time, moisture, ridge(bearing) elevation of the hills, tau } */
export function antenna(bearing, angle, env) {
  const G = env.map && toGal(env.time), sun = bodies(env.time).sun, e = soil(env.moisture), el = angle - 90, c = [Math.cos(bearing * RAD), Math.sin(bearing * RAD)], right = [-c[1], c[0], 0], out = { h: 0, v: 0, parts: { ground: 0, hills: 0, sky: 0, milky: 0, sun: 0 } }, n = LIST.length, memo = new Map();
  for (const d of spread(bearing, el, LIST)) {
    const up = d[2], a = Math.asin(clamp(up, -1, 1)) / RAD, b = (Math.atan2(d[1], d[0]) / RAD + 360) % 360, hill = Math.max(0, env.ridge ? env.ridge(b) : 0);
    if (a < -1.2) {
      const q = Math.round(-up * 200); if (!memo.has(q)) memo.set(q, field(e, -up, { tau: env.tau ?? 0.1 })); const [h, v] = memo.get(q), l = Math.hypot(d[0], d[1]) || 1, own = [-d[1] / l, d[0] / l, 0], k = dot(right, d), r = right.map((x, i) => x - d[i] * k), m = (dot(own, r) / Math.hypot(...r)) ** 2;
      out.h += h * m + v * (1 - m); out.v += v * m + h * (1 - m); out.parts.ground += (h + v) / 2;
    } else if (a < hill) { out.h += 268; out.v += 268; out.parts.hills += 268; }
    else { const s = air(up), g = G ? kelvin(env.map, G, d) : 3.5; out.h += s + g; out.v += s + g; out.parts.sky += s + 2.73; out.parts.milky += g - 2.73; }
  }
  for (const k in out.parts) out.parts[k] /= n; out.h /= n; out.v /= n;
  const at = [Math.cos(el * RAD) * c[0], Math.cos(el * RAD) * c[1], Math.sin(el * RAD)], az = (Math.atan2(sun[1], sun[0]) / RAD + 360) % 360, seen = Math.asin(sun[2]) / RAD > (env.ridge ? env.ridge(az) : 0);
  if (seen) { const s = SUN * gain(Math.acos(clamp(dot(at, sun), -1, 1)) / RAD); out.parts.sun = s; out.h += s; out.v += s; }
  return out;
}
