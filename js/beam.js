/* Geometry of the beam: the footprint on flat ground for a bearing and an angle, and the angle that looks at a given point.
   [x, y, z] in metres: mast axis at 0, ground at y = 0, bearing a towards (sin a, 0, -cos a). Angle 0 = straight down, 90 = horizon */
globalThis.hydroBeam = (() => {
  const RAD = Math.PI / 180;
  const EYE = 7.8;                       // height of the eye for look()
  const HUB = [-0.058, 7.762];           // tilt axis of the horn: forward of the mast, above the ground
  const HORN = [1.0, -0.1];              // from there to the centre of the aperture: along the view, and across it
  const WIDTH = 24;                      // half-power beam width in degrees, calculated from the size of the horn
  const dir = (az, up) => [Math.cos(up * RAD) * Math.sin(az * RAD), Math.sin(up * RAD), -Math.cos(up * RAD) * Math.cos(az * RAD)];
  const mod = (x) => ((x % 360) + 360) % 360;

  /** centre of the aperture o, direction d, its right r and up u */
  function axes(az, el) {
    const s = Math.sin(el * RAD), c = Math.cos(el * RAD), f = HUB[0] + HORN[0] * s + HORN[1] * c, y = HUB[1] - HORN[0] * c + HORN[1] * s, a = az * RAD;
    return { o: [f * Math.sin(a), y, -f * Math.cos(a)], d: dir(az, el - 90), r: [Math.cos(a), 0, Math.sin(a)], u: [c * Math.sin(a), s, -c * Math.cos(a)] };
  }
  /** direction off degrees from the axis; turn: 0 up, 90 right */
  function ray(x, off, turn) {
    const c = Math.cos(off * RAD), s = Math.sin(off * RAD), p = Math.sin(turn * RAD) * s, q = Math.cos(turn * RAD) * s;
    return [0, 1, 2].map((i) => x.d[i] * c + x.r[i] * p + x.u[i] * q);
  }
  /** where that direction meets the ground */
  function land(o, d, far = 5000) {
    const t = d[1] < 0 ? -o[1] / d[1] : Infinity;
    return t < far ? [o[0] + d[0] * t, 0, o[2] + d[2] * t] : null;
  }
  /** direction of a point from the eye [bearing, elevation] */
  const seen = (p) => [mod(Math.atan2(p[0], -p[2]) / RAD), Math.atan2(p[1] - EYE, Math.hypot(p[0], p[2])) / RAD];

  /** footprint: edge, distance of its centre, length, width, area; sky if part of it misses the ground */
  function spot(az, el, width = WIDTH, n = 72) {
    const x = axes(az, el), at = (off, turn) => land(x.o, ray(x, off, turn)), out = { edge: [], sky: false }, pts = [];
    for (let i = 0; i < n; i++) {
      const d = ray(x, width / 2, i / n * 360), p = land(x.o, d);
      out.edge.push(p ? seen(p) : [mod(Math.atan2(d[0], -d[2]) / RAD), Math.asin(d[1]) / RAD]);
      if (p) pts.push(p); else out.sky = true;
    }
    const mid = at(0, 0); out.mid = mid; out.dist = mid && Math.hypot(mid[0], mid[2]);
    if (out.sky) return out;
    const side = pts.map((p) => p[0] * x.r[0] + p[2] * x.r[2]), near = at(width / 2, 180), far = at(width / 2, 0);
    return Object.assign(out, { long: Math.hypot(far[0] - near[0], far[2] - near[2]), wide: Math.max(...side) - Math.min(...side),
      area: Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % n]; return s + p[0] * q[2] - q[0] * p[2]; }, 0)) / 2 });
  }
  /** angle whose beam centre meets the ground r metres from the mast */
  function tilt(r) {
    let a = -30, b = 89.999;
    for (let i = 0; i < 50; i++) { const m = (a + b) / 2, x = axes(0, m), t = x.o[1] / Math.cos(m * RAD); if (-x.o[2] + Math.sin(m * RAD) * t < r) a = m; else b = m; }
    return (a + b) / 2;
  }
  /** point on the ground -> [bearing, angle] */
  const aim = (x, z) => [mod(Math.atan2(x, -z) / RAD), tilt(Math.hypot(x, z))];
  /** direction from the eye -> [bearing, angle] */
  const look = (az, up) => [mod(az), up < -0.1 ? tilt(EYE / Math.tan(-up * RAD)) : up + 90];
  return { EYE, HUB, HORN, WIDTH, axes, ray, land, seen, spot, aim, look };
})();
