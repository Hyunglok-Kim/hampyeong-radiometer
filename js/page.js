/* The page: a visitor turns a virtual copy of the tower; charts explain what the antenna receives. Everything shown is calculated. */
import { world, TURN, TILT, CAL, LEVELS, MOIST, WATER, SCAN, turn, place } from "./world.js?v=611cf532";
import { antenna, field, soil, air, SUN } from "./model.js?v=611cf532";
import { RAD, LON, clamp, mod, day, bodies, gain, toGal, kelvin, vec, dot, loadMap } from "./astro.js?v=611cf532";
import { chart } from "./chart.js?v=611cf532";
import { found } from "./found.js?v=611cf532";

const $ = (q) => document.querySelector(q), B = globalThis.hydroBeam, KST = 9 * 3600, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, soft = (x) => x * x * (3 - 2 * x);
const start = (t) => Math.floor((t + KST) / 86400) * 86400 - KST, clock = (t) => new Date((t + KST) * 1000).toISOString().slice(11, 16), date = (t) => new Date((t + KST) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const WAYS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"], LONG = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"], way = (b) => WAYS[Math.round(mod(b) / 22.5) % 16], long = (b) => LONG[Math.round(mod(b) / 45) % 8];
const where = (v) => [mod(Math.atan2(v[1], v[0]) / RAD), Math.asin(clamp(v[2], -1, 1)) / RAD], fill = (i) => i.style.setProperty("--f", (i.value - i.min) / (i.max - i.min) * 100 + "%"), press = (box, key, v) => { for (const b of box.children) b.setAttribute("aria-pressed", b.dataset[key] === v); if (box.id === "aims") $("#round").setAttribute("aria-pressed", "false"); };
const reach = (b) => { const q = mod(b - TURN[0]); return q <= TURN[1] - TURN[0] ? q + TURN[0] : null; }, today = start(Date.now() / 1000);

/* ---------- good moments of the day ---------- */
const sunAt = (t) => where(bodies(t).sun), steps = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const golden = (() => { let t = today + 12 * 3600; while (sunAt(t)[1] > 13 && t < today + 86000) t += 300; return t; })();
const sunny = (() => { let best = null; for (let t = today + 6 * 3600; t < today + 19 * 3600; t += 300) { const [b, e] = sunAt(t); if (e < 31.8 && e > 6 && reach(b) != null && (!best || e > best.e + 1e-3)) best = { t, b: reach(b), e }; } return best; })();
const night = steps(72, (i) => today + i * 1200).filter((t) => sunAt(t)[1] < -12);
const dusk = (() => { let t = today + 14 * 3600; while (sunAt(t)[1] > -13) t += 300; return t; })(), dawn = (() => { let t = dusk + 3600; while (sunAt(t)[1] < -13) t += 300; return t; })();          // the dark hours of this evening

/** sidereal time at the tower, in hours */
const stars = (t) => mod(280.46061837 + 360.98564736629 * day(t) + LON) / 15, HOUR = 3590.17;
/* the night of the cold sky: early summer, when the bright side of the Milky Way rises over the calibration places in the east (PI, 31 Dec 2026: the galaxy as splendid as on the dashboard; in winter it is up by day). The night without a Moon that is nearest to 1 June of this year */
const NIGHT = (() => {
  const june = start(Date.UTC(new Date((today + KST) * 1000).getUTCFullYear(), 5, 1) / 1000), at = (d) => { const eve = june + d * 86400 + 20 * 3600, from = eve + mod(14.6 - stars(eve), 24) * HOUR; return { from, to: from + 2.4 * HOUR }; };
  for (let i = 0; i < 49; i++) { const n = at(i % 2 ? -(i + 1) / 2 : i / 2); if (sunAt(n.from)[1] < -14 && sunAt(n.to)[1] < -14 && steps(5, (k) => where(bodies(n.from + (n.to - n.from) * k / 4).moon)[1]).every((h) => h < -2)) return n; }
  return at(0);
})();

/* ---------- simulation; it opens with the scan of the fields and the woods, in the evening ---------- */
const S = { b: -58, a: SCAN.fields, gb: -58, ga: SCAN.fields, vb: 0, va: 0, time: dusk, tw: null, play: false, live: false, wet: 0.3, radio: 0, view: "tower", sky: false, cal: 0, show: 1, glow: 0, base: today, turn: 0, loop: !calm, scan: null, replay: null, tour: false, sweep: null, rings: [], washing: false, r: null, log: [] };
let w, map, stale = true, busy = 0;
const stage = $("#stage"), tip = $("#tip"), hint = $("#hint"), real = $("#real"), narrow = () => stage.clientWidth < stage.clientHeight * 1.1;
const CAM = {
  tower: () => S.tour ? (narrow() ? { yaw: 190, pitch: 8, dist: 36, at: [2, 14, 0], fov: 74 } : { yaw: 190, pitch: 10, dist: 27, at: [2, 12, 0], fov: 57 }) : S.sky ? { yaw: S.gb + 187, dist: 26, at: [0, 12, 0], ...(S.glow ? { pitch: -21, fov: 68 } : { pitch: -14, fov: 60 }) } : narrow() ? { yaw: 205, pitch: 11, dist: 47, at: [6.5, 3, 3], fov: 42 } : { yaw: 205, pitch: 9, dist: 34, at: [4, 4, 1], fov: 42 },
  horn: () => { const x = B.axes(mod(S.b), S.a); return { yaw: S.b + 180, pitch: 90 - S.a, dist: 30, at: x.o.map((v, i) => v + x.d[i] * 30.7), fov: 80 }; },
  field: () => ({ yaw: 192, pitch: 40, dist: 330, at: [57, 0, 62], fov: 45 }),
  cell: () => ({ yaw: 176, pitch: 44, dist: 1450, at: [54, 0, -330], fov: 46 }),
};
function look(view, sky = S.sky) { S.view = view; S.sky = sky; const c = CAM[view](), n = w.want; n.yaw = w.eye.yaw + mod(c.yaw - w.eye.yaw + 180) - 180; n.pitch = c.pitch; n.dist = c.dist; n.fov = c.fov; n.at.set(...c.at); press($("#views"), "v", view); w.state.gridGoal = view === "cell" ? 1 : 0; w.state.grid2Goal = view === "field" ? 1 : 0; }
function aim(b, a) { S.gb = clamp(b, ...TURN); S.ga = clamp(a, ...TILT); stale = true; }
/** lets the clock run to a time. In another season other stars stand in the sky: the clock then runs on the old date while the stars turn on by the difference (spin, hours), and the date changes (flip) while they turn fast and it is dark on both dates */
function goTime(t, secs = 1.6) {
  S.play = S.live = false; stale = true; S.base = Math.abs(t - today) < 3 * 86400 ? today : start(t);
  if (calm) { S.time = t; S.tw = null; S.turn = 0; } else {
    const days = Math.round((t - S.time) / 86400), from = S.time, to = t - days * 86400; let flip = 0, spin = days || S.turn ? mod(days * 0.0657098244 - S.turn, 24) : 0; if ((to - from) / 3600 + spin > 18) spin -= 24;
    if (days) { const dark = (x) => sunAt(x)[1] < -13, s = steps(41, (i) => i / 40).filter((k) => { const x = from + (to - from) * k; return dark(x) && dark(x + days * 86400); }); if (s.length) flip = s.reduce((a, b) => (Math.abs(b - 0.4) < Math.abs(a - 0.4) ? b : a)); }
    S.tw = { from, to, days, spin, flip, turn: S.turn, at: performance.now(), ms: (Math.abs(days) > 3 ? 2.6 : secs) * 1000 };
  }
  buttons();
}
/** ends the way to another season at once */
const settle = () => { if (S.tw?.days) S.time = S.tw.to + S.tw.days * 86400; S.tw = null; S.turn = 0; };
const radio = (on) => { S.radio = on ? 1 : 0; press($("#light"), "l", String(S.radio)); $("#scale").hidden = !on; if (on) hint.classList.add("off"); };
function buttons() { $("#play").setAttribute("aria-pressed", S.play); $("#now").setAttribute("aria-pressed", S.live); }
const milky = () => { let best = [-1]; for (const t of night) { const G = toGal(t); for (let b = TURN[0]; b <= TURN[1]; b += 6) for (const e of [28, 32]) { let s = 0; for (const [x, y] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]]) s += kelvin(map, G, vec(b + x / Math.cos(e * RAD), e + y)); if (s > best[0]) best = [s, t, b, e]; } } return best; };
const env = (time, moisture = S.wet) => ({ map, time, moisture, ridge: w.ridge, tau: 0.1 });
const AIMS = {
  soil() { aim(131.8, 58); goTime(golden); radio(0); S.cal = 0; look("tower", false); },
  cold() { aim(CAL.bearing, CAL.angles[calm ? 2 : 0]); goTime(NIGHT.from + (calm ? 1.6 * HOUR : 0)); radio(0); S.cal = S.show = S.glow = 1; S.loop = !calm; S.scan = calm ? null : { i: 0, up: 1, at: 0 }; look("tower", true); note("Simulated calibration on an early summer night" + (narrow() ? "" : ". The glow is the Milky Way at 1.4 GHz, which the eye cannot see."), narrow() ? 6 : 9); },
  scan() { goTime(dusk); radio(0); begin(); look("tower", false); $("#round").setAttribute("aria-pressed", "true"); },
  sun() { aim(sunny.b, 90 + sunny.e); goTime(sunny.t); radio(0); S.cal = 0; look("tower", true); },
  milky() { const [, t, b, e] = milky(); aim(b, 90 + e); goTime(t); radio(1); S.cal = 0; look("tower", true); },
};
/** ends whatever the antenna does by itself; the map that it has painted stays, or it fades (clear) */
const rest = (clear) => { S.replay = S.scan = null; if (clear || S.sweep?.t > RUN.fade) wash(); if (S.tour) { S.tour = S.loop = false; S.sweep = null; } };
const pick = (k) => { rest(true); S.loop = false; S.show = S.glow = 0; press($("#aims"), "a", k || ""); hint.classList.add("off"); if (k) AIMS[k](); };
/** a line of text at the lower edge of the picture, for some seconds */
let quiet = 0; const note = (text, secs = 9) => { hint.textContent = text; hint.classList.remove("off"); clearTimeout(quiet); quiet = setTimeout(() => hint.classList.add("off"), secs * 1000); };

/* ---------- the made-up map: the antenna paints it while it scans, the pointer where it stands ---------- */
const BARS = { moist: { name: "Simulated soil moisture, m³/m³", list: MOIST, ticks: [0.1, 0.2, 0.3, 0.4, 0.5], ring: 0 }, water: { name: "Simulated water in trees (VWC), kg/m²", list: WATER, ticks: [0, 5, 10, 15], ring: 1 } };
const css = (list, v) => { const k = clamp(list.findIndex((q) => q[0] >= v), 1, list.length - 1) || list.length - 1, [a, b] = [list[k - 1], list[k]], f = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * f)).join(" ")})`; };
for (const [k, q] of Object.entries(BARS)) { const [a, b] = [q.list[0][0], q.list.at(-1)[0]], x = (v) => (v - a) / (b - a) * 100; q.x = x; q.at = -1e9; q.box = $(`#keys [data-k=${k}]`); q.box.querySelector("span").textContent = q.name; q.box.querySelector(".ramp").style.background = `linear-gradient(90deg, ${q.list.map((c) => `rgb(${c[1]} ${c[2]} ${c[3]}) ${x(c[0]).toFixed(1)}%`).join(", ")})`; q.box.querySelector(".ticks").replaceChildren(...q.ticks.map((v) => Object.assign(document.createElement("i"), { textContent: v, style: `left:${clamp(x(v), 2, 97).toFixed(1)}%` }))); }
const painted = (i) => !S.washing && S.rings[i]?.[3] > 0.5;
/** the colour bars: each one while its map is painted or the pointer reads a value from it, with a mark at that value */
function bars() { const now = performance.now(); for (const q of Object.values(BARS)) { const since = now - q.at, u = q.box.querySelector("u"); q.on = !S.radio && (painted(q.ring) || since < 1500); q.box.classList.toggle("on", q.on); u.hidden = since > 150; if (!u.hidden) u.style.left = clamp(q.x(q.v), 0, 100).toFixed(1) + "%"; } }

/* the scan: over the fields from the left to the right, back over the woods, again and again (seconds) */
const RUN = { out: [0.5, 5.7], home: [6.5, 10], fade: 13.6, end: 14.5 };
/** starts it; now: without a way to its beginning */
function begin(now) {
  S.tour = true; S.cal = 0; S.show = 1; S.loop = !calm; const e = S.edge = narrow() ? [-36, 60] : [-58, 96];
  if (calm) { S.washing = false; S.rings = [[SCAN.fields, ...e, 1], [SCAN.woods, ...e, 1]]; aim(30, SCAN.fields); } else S.sweep = { t: 0, on: !!now };
  if (now) { if (!calm) aim(e[0], SCAN.fields); S.b = S.gb; S.a = S.ga; }
}
function sweep(dt) {
  const q = S.sweep, [l, r] = S.edge, { out: [a, b], home: [c, d], fade, end } = RUN, up = SCAN.back - SCAN.fields, part = (t, x, y) => clamp((t - x) / (y - x), 0, 1);
  if (!q.on) { aim(l, SCAN.fields); q.on = S.b === S.gb && S.a === S.ga && !S.washing && !S.tw; return; }
  const t = q.t += dt, k = 1 - soft(part(t, fade, fade + 0.7)); aim(t < c ? l + (r - l) * turn(part(t, a, b)) : r + (l - r) * turn(part(t, c, d)), SCAN.fields + up * (soft(part(t, b, c)) - soft(part(t, fade, end)))); S.b = S.gb; S.a = S.ga; S.vb = S.va = 0;
  S.rings = t > end ? [] : [[SCAN.fields, l, t < b ? S.b : r, k], ...(t > b ? [[SCAN.woods, t < d ? Math.min(r, S.b + SCAN.lag) : l, r, k]] : [])]; if (t > end) q.t = 0;
}
const wash = () => { S.washing = S.rings.length > 0; }, toward = (b, a) => { const s = Math.sin(a * RAD); return [s * Math.sin(b * RAD), -Math.cos(a * RAD), -s * Math.cos(b * RAD)]; }, apart = (p, q) => Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1)) / RAD;
const trail = []; let tipOfBrush = null;
/** paints where the pointer stands (u) and lets older paint fade */
function smear(u, dt) {
  for (const m of trail) m.k *= Math.exp(-dt / 0.75); while (trail.length && trail.at(-1).k < 0.02) trail.pop(); const st = w.state, h = tipOfBrush;
  if (u) { const d = toward(u.bearing, u.angle); if (!h) tipOfBrush = { d, k: calm ? 1 : 0.15, last: d }; else { const far = apart(h.last, d); if (far > 5) { const n = Math.min(8, Math.floor(far / 5)); for (let i = 0; i < n; i++) { const f = i / n, p = h.last.map((x, c) => x + (d[c] - x) * f), l = Math.hypot(...p); if (!calm) trail.unshift({ d: p.map((x) => x / l), k: h.k * 0.92 }); } trail.length = Math.min(trail.length, 22); h.last = d; } h.d = d; h.k += (1 - h.k) * (1 - Math.exp(-dt * 9)); } } else if (h) { trail.unshift({ d: h.d, k: h.k }); tipOfBrush = null; }
  if (S.washing) { for (const r of S.rings) r[3] *= Math.exp(-dt / 0.5); if (S.rings.every((r) => r[3] < 0.02)) { S.rings = []; S.washing = false; } }
  st.marks = tipOfBrush ? [tipOfBrush, ...trail] : trail; st.rings = S.rings; st.paint = st.marks.length || S.rings.length ? 1 : 0; bars();
}
function land(v) { if (S.loop || S.show) { const own = !S.tour && S.ga < 84 && [S.gb, S.ga]; pick("soil"); if (own) { aim(...own); press($("#aims"), "a", ""); } } look(v, false); }          // out of the night scene into daylight

function move(dt) {
  if (S.tw) { const q = S.tw, k = clamp((performance.now() - q.at) / q.ms, 0, 1), s = soft(k), on = s >= q.flip; S.time = q.from + (q.to - q.from) * s + (on ? q.days * 86400 : 0); S.turn = k === 1 ? 0 : on ? q.spin * (s - 1) : q.turn + q.spin * s; if (k === 1) S.tw = null; stale = true; }
  else if (S.loop) { S.time += dt * (S.tour ? 240 : 500); stale = true; const [first, last_] = S.base === today ? [dusk, dawn] : [NIGHT.from, NIGHT.to]; if (S.time > last_) { goTime(first, 2.6); S.loop = true; } }
  else if (S.play) { S.time += dt * 1800; if (S.time > S.base + 86400) S.time -= 86400; stale = true; } else if (S.live) { const t = Date.now() / 1000; if (Math.abs(t - S.time) > 5) { S.time = t; stale = true; } }
  if (S.scan && !S.tw && S.a === S.ga && (S.scan.at += dt) > 2.4) { const c = S.scan; c.at = 0; if (!CAL.angles[c.i + c.up]) c.up = -c.up; c.i += c.up; S.ga = CAL.angles[c.i]; }
  if (S.sweep) sweep(dt);
  const h = stars(S.time) + S.turn, gone = mod(h - (S.h0 ?? h) + 12, 24) - 12; S.h0 = h;          // hours by which the stars have turned
  const fast = S.replay ? 5 : S.sweep ? 1.8 : 1; for (const [x, v, g, top] of [["b", "vb", "gb", 48 * fast], ["a", "va", "ga", 30 * fast]]) { const d = S[g] - S[x]; if (!d && !S[v]) continue; if (calm || (Math.abs(d) < 0.01 && Math.abs(S[v]) < 0.1)) { S[x] = S[g]; S[v] = 0; } else { S[v] += (clamp(d * 3.2, -top, top) - S[v]) * Math.min(1, dt * 7); S[x] += S[v] * dt; } stale = true; }
  if (S.view === "horn") { const c = CAM.horn(), n = w.want; n.yaw = w.eye.yaw + mod(c.yaw - w.eye.yaw + 180) - 180; n.pitch = c.pitch; n.at.set(...c.at); }
  const k = calm ? 1 : 1 - Math.exp(-dt * (S.view === "horn" && w.eye.close ? 30 : 3.4)), e = w.eye, n = w.want; for (const q of ["yaw", "pitch", "fov"]) e[q] += (n[q] - e[q]) * k; e.dist *= (n.dist / e.dist) ** k; e.at.lerp(n.at, k); e.close = Math.abs(n.yaw - e.yaw) + Math.abs(n.pitch - e.pitch) < 1.5 && Math.abs(n.dist / e.dist - 1) < 0.02;
  const st = w.state, f = calm ? 1 : 1 - Math.exp(-dt * 5); st.sky += (S.radio - st.sky) * f; st.land = st.sky; st.cal += (S.cal * (S.radio ? 1 : 0.8) - st.cal) * f; st.grid += ((st.gridGoal || 0) - st.grid) * f; st.grid2 += ((st.grid2Goal || 0) - st.grid2) * f; st.wet += (S.wet - st.wet) * f; st.shaft += ((S.view === "horn" ? 0.12 : 1) - st.shaft) * f; st.show += (S.show - st.show) * f * 0.6; st.glow += (S.glow * (1 - S.radio) - st.glow) * f * (calm ? 1 : 0.5); st.whirl += ((S.turn ? 1 : 0) - st.whirl) * f; st.trail += (clamp(gone * 3600 / Math.max(dt, 1e-3) / 240 * RAD * 0.6, 0, 0.14) - st.trail) * f;
}
function sync() {          // everything that depends on direction, time and soil
  const st = w.state, b = mod(S.b); if (st.time !== S.time || st.turn !== S.turn) { st.time = S.time; st.turn = S.turn; w.light(); } if (st.at[0] !== S.b || st.at[1] !== S.a) { st.at = [S.b, S.a]; w.point(); }
  const c = S.a < 101 ? w.look(b, S.a) : null, r = S.r = antenna(b, S.a, { ...env(S.time), moisture: c?.moist ?? S.wet, tau: 0.1 + (c ? 0.11 * c.vwc * c.tree : 0) }); $("#tbH").textContent = r.h.toFixed(1); $("#tbV").textContent = r.v.toFixed(1);
  const az = $("#az"), el = $("#el"), ti = $("#time"); if (document.activeElement !== az || S.gb !== +az.value) az.value = S.b; if (document.activeElement !== el || S.ga !== +el.value) el.value = S.a; ti.value = Math.floor((S.time - start(S.time)) / 60); [az, el, ti].forEach(fill);
  $("#azOut").firstChild.textContent = `${Math.round(b) % 360}°`; $("#azOut").lastChild.textContent = way(b); $("#elName").textContent = S.a < 90 ? "Incidence angle" : "Above the horizon"; $("#elOut").textContent = (S.a < 90 ? S.a : S.a - 90).toFixed(0) + "°"; $("#timeOut").textContent = `${clock(S.time)}, ${date(S.time)}`;
  const p = r.parts, more = []; if (c && S.a < 88) more.push(c.tree > 0.5 ? `Trees with ${c.vwc.toFixed(1)} kg/m² of water.` : c.moist != null ? `Soil moisture ${c.moist.toFixed(2)} m³/m³.` : ""); if (p.sun > 1) more.push(`The Sun adds ${p.sun.toFixed(0)} K.`); if (S.a >= 90 && p.milky > 1.6) more.push(`The galaxy adds ${p.milky.toFixed(1)} K.`); if (S.a >= 90 && p.ground + p.hills > 1) more.push(`Warm ground at the edge of the beam adds ${(p.ground + p.hills).toFixed(0)} K.`);
  const spot = S.a < 82 ? B.spot(b, S.a) : null; $("#target").textContent = (spot && spot.dist != null ? `Ground ${spot.dist.toFixed(0)} m to the ${long(b)}, seen at ${S.a.toFixed(0)}°.` : S.a < 90 ? `Edge of the valley to the ${long(b)}.` : `Sky ${(S.a - 90).toFixed(0)}° above the ${long(b)}ern horizon.`) + (more.length ? " " + more.join(" ") : ""); S.spot = spot; stale = false;
}

/* ---------- strip chart ---------- */
const strip = $("#strip"), pen = strip.getContext("2d"), SPAN = 40;
function drawStrip(now) {
  const q = Math.min(2, devicePixelRatio || 1), W = strip.clientWidth, H = 74; if (strip.width !== Math.round(W * q)) { strip.width = Math.round(W * q); strip.height = H * q; }
  pen.setTransform(q, 0, 0, q, 0, 0); pen.clearRect(0, 0, W, H); while (S.log.length && now - S.log[0][0] > SPAN + 1) S.log.shift(); const top = S.log.some((p) => p[2] > 72 || p[1] > 72) ? 300 : 75, y = (k) => H - 5 - k / top * (H - 12), x = (t) => 30 + (W - 30) * (1 - (now - t) / SPAN); pen.font = "500 11px Archivo, sans-serif"; pen.textAlign = "right"; pen.textBaseline = "middle";
  for (const k of [0, top / 3, top / 1.5, top]) { pen.fillStyle = "#a3aebf"; if (k !== top) pen.fillText(Math.round(k), 24, y(k)); pen.strokeStyle = "#263146"; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(30, Math.round(y(k)) + 0.5); pen.lineTo(W, Math.round(y(k)) + 0.5); pen.stroke(); }
  for (const [i, c] of [[2, "#e76624"], [1, "#338ced"]]) { pen.strokeStyle = c; pen.lineWidth = 2; pen.lineJoin = "round"; pen.beginPath(); S.log.forEach((p, n) => pen[n ? "lineTo" : "moveTo"](Math.max(30, x(p[0])), y(p[i]))); pen.stroke(); }
}

/* ---------- words in the picture ---------- */
let shut = null;          // the place of the small clip: no words under it
const tags = {}, tag = (id, text, cls = "") => tags[id] || (tags[id] = Object.assign($("#labels").appendChild(document.createElement("span")), { textContent: text, className: cls }));
function put(id, text, cls, at, dx = 0, dy = 0, mid = false) { const e = tag(id, text, cls); if (e.textContent !== text) { e.textContent = text; e.wide = 0; } if (!at) { e.classList.remove("on"); return; } e.classList.add("on"); if (!mid && dx > 0 && at[0] * stage.clientWidth + dx + (e.wide ||= e.offsetWidth) > stage.clientWidth - 6) dx = -dx - e.wide; if (shut) { const x = at[0] * stage.clientWidth + dx - (mid ? (e.wide ||= e.offsetWidth) / 2 : 0), y = at[1] * stage.clientHeight + dy; if (x < shut[2] && x + (e.wide ||= e.offsetWidth) > shut[0] && y < shut[3] && y > shut[1] - 30) { e.classList.remove("on"); return; } } e.style.transform = `translate(${(at[0] * stage.clientWidth + dx).toFixed(1)}px, ${(at[1] * stage.clientHeight + dy).toFixed(1)}px)${mid ? " translateX(-50%)" : ""}`; }
const gal = (l, b) => vec(l, b), RADIO = [["Cas A", 111.73, -2.13], ["Cygnus A", 76.19, 5.76], ["Taurus A", 184.56, -5.78], ["Centre of the Milky Way", 0, 0]];
const SMALL = new Set(["Delphinus", "Lyra", "Canis Minor", "Corona Borealis"]);          // their names stand under them
let spots = null, wetOf = -1;
function words() {
  const st = w.state, b = st.b, high = where(b.sun)[1], seen = (v) => { const [a, e] = where(v); return e > w.ridge(a) + 0.6; }, at = (v) => w.onScreen(w.toward(w.east(v))), near = S.view !== "cell" && S.view !== "field", calmSky = !S.turn, lit_ = near && calmSky && !S.radio && st.glow > 0.5 && st.night > 0.5;
  put("sun", "Sun", "", near && seen(b.sun) && at(b.sun), 14, -9); put("moon", "Moon", "", near && calmSky && (high < 4 && !S.radio) && seen(b.moon) && at(b.moon), 14, -9); for (const [k, n] of [["venus", "Venus"], ["jupiter", "Jupiter"], ["mars", "Mars"], ["saturn", "Saturn"]]) put(k, n, "", near && calmSky && high < -4 && !S.radio && seen(b[k]) && at(b[k]), 10, -9);
  const G = toGal(st.time + st.turn * HOUR); for (const [n, l, h] of RADIO) { const g = gal(l, h), v = [0, 1, 2].map((i) => G[0][i] * g[0] + G[1][i] * g[1] + G[2][i] * g[2]); put(n, n, "", near && S.radio && seen(v) && at(v), 12, -9); }
  { const p = lit_ && w.onScreen(w.toward(w.galactic(40, 9))), q = p && w.onScreen(w.toward(w.galactic(34, 9))), W = stage.clientWidth, H = stage.clientHeight, on = q && p[0] * W > 80 && p[0] * W < W - 90 && p[1] * H > 24 && p[1] * H < H * 0.7; put("mw", "Milky Way", "milky", on && p); if (on) tags.mw.style.transform = `translate(${(p[0] * W).toFixed(1)}px, ${(p[1] * H).toFixed(1)}px) translate(-50%, -50%) rotate(${Math.atan2((q[1] - p[1]) * H, (q[0] - p[0]) * W).toFixed(3)}rad)`; }
  const W = stage.clientWidth, Y = stage.clientHeight, told = [];          // the numbers of the scan, as soon as the antenna has passed
  if (S.rings.length && !S.radio && S.view === "tower" && (!spots || (Math.abs(st.wet - wetOf) > 0.004 && w.eye.close))) { spots = w.spots(); wetOf = st.wet; }
  spots?.forEach((s, i) => { const k = s.tree ? 1 : 0, r = S.rings[k], q = painted(k) && !S.radio && S.view === "tower" && s.b > r[1] + 3 - k * SCAN.lag && s.b < r[2] - 3 && w.onScreen(s.p), on = q && q[0] * W > 26 && q[0] * W < W - 26 && q[1] * Y > 44 && !told.some((o) => Math.abs(o[0] - q[0]) * W < 50 && Math.abs(o[1] - q[1]) * Y < 32); if (on) told.push(q); put("v" + i, s.v.toFixed(s.tree ? 1 : 2), s.tree ? "val tree" : "val", on && q, 0, s.tree ? -36 : -46, true); });
  const top = w.onScreen(new w.T.Vector3(0, 8, 0)); for (let i = 0; i < 8; i++) { const a = i * 45, v = vec(a, w.ridge(a) + 1.4), q = near && !w.hidden(w.east(v)) && at(v); put("w" + i, WAYS[i * 2], "way", q && q[0] > 0.02 && q[0] < 0.98 && !(S.view === "tower" && top && Math.abs(q[0] - top[0]) * W < 64) && !told.some((o) => Math.abs(o[0] - q[0]) * W < 44 && Math.abs(o[1] - q[1]) * Y < 44) && q, 0, -20, true); }
  { const on = near && calmSky && st.show > 0.5 && st.night > 0.5, last = Object.values(BARS).filter((q) => q.on).at(-1)?.box, shade = last ? [last.offsetLeft + last.offsetWidth + 60, last.offsetTop + last.offsetHeight + 24] : [0, 0], x = B.axes(mod(S.b), S.a).d; for (const [n, v] of w.figures()) { const c = on && v.y > 0.16 && w.onScreen(w.toward(v)), p = c && !(c[1] * Y < shade[1] && c[0] * W < shade[0]) && c, lit = p && v.x * x[0] + v.y * x[1] + v.z * x[2] > Math.cos(13 * RAD); put("f" + n, n, "star", p, 0, SMALL.has(n) ? 15 : -8, true); if (p) tags["f" + n].classList.toggle("lit", lit); } }
  let foot = null; if (S.spot && !S.spot.sky && !S.sweep && S.view !== "horn" && S.view !== "cell") { let lo = -1, x0 = 9, x1 = -9; const x = B.axes(mod(S.b), S.a); for (let i = 0; i < 24; i++) { const p = B.land(x.o, B.ray(x, B.WIDTH / 2, i * 15)), q = p && w.onScreen(new w.T.Vector3(...p)); if (q) { lo = Math.max(lo, q[1]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); } } if (lo > 0) foot = [(x0 + x1) / 2, lo]; }
  put("foot", foot ? `Footprint ${S.spot.long.toFixed(0)} × ${S.spot.wide.toFixed(0)} m` : "", "spot", foot, 0, 9, true);
  const c = w.plan.cells["1 km"], p = (x, y, h = 0) => w.onScreen(new w.T.Vector3(x, w.H(x, -y) + h, -y)); const n2 = w.plan.cells["200 m"]; put("nisar", "200 m cell of the NISAR satellite", "", S.view === "field" && w.eye.close && p(n2[0], n2[3]), 0, -26); put("cell", "1 km satellite cell", "", S.view === "cell" && w.eye.close && p(c[0], c[3]), 0, -24); put("sub", "200 m", "", S.view === "cell" && w.eye.close && p((c[0] * 9 + c[2]) / 10, c[1]), 0, 8, true); put("here", "Tower", "spot", (S.view === "cell") && w.eye.close && p(0, 0, 8), 12, -10); put("dots", "Soil moisture station", "", S.view === "cell" && w.eye.close && p(w.plan.stations[2][0], w.plan.stations[2][1]), 12, -9);
}

/* ---------- pointer, wheel, keys ---------- */
let hold = null, over = null, armed = false; const spot = (e) => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.clientX - r.left, e.clientY - r.top]; };
const judge = (p) => { const b = reach(p.bearing), a = clamp(p.angle, ...TILT), far = Math.abs(a - p.angle); return { b, a, ok: b != null && far < 4 }; };
const say = tip.querySelector("b"), more = tip.querySelector("small"), away = (m) => (m < 950 ? m.toFixed(0) + " m" : (m / 1000).toFixed(1) + " km") + " away";
function hover(dt = 0) {
  if (!over || hold?.moved) { w.ghost(); tip.hidden = true; smear(null, dt); return; } const u = w.under(over[0], over[1]), j = judge(u), land = u.ground != null, c = land ? w.value(u) : null; w.ghost(u.bearing, j.a, j.ok); tip.hidden = false; tip.classList.toggle("no", !j.ok); smear(land ? u : null, dt);
  if (c) {          // the ground or a tree
    const { tree, v } = c; if (v != null) Object.assign(BARS[tree ? "water" : "moist"], { at: performance.now(), v }); say.style.setProperty("--c", v == null ? "#8a8f98" : css(tree ? WATER : MOIST, v)); say.hidden = false;
    say.lastChild.textContent = v == null ? "Roofs and roads hide the soil" : tree ? `Vegetation water content ${v.toFixed(1)} kg/m²` : `Soil moisture ${v.toFixed(2)} m³/m³`;
    const spot = `azimuth ${Math.round(u.bearing) % 360}° ${way(u.bearing)}`; more.textContent = (v == null ? "" : "Simulated. ") + (j.b == null ? "The tower cannot turn there" : !j.ok ? "Too close to the tower for the antenna" : j.a < 89 ? `Azimuth${spot.slice(7)}, incidence ${j.a.toFixed(0)}°, ${away(u.ground)}` : `Azimuth${spot.slice(7)}, ${away(u.ground)}`);
  } else { say.hidden = true;
  more.textContent = j.b == null ? "The tower cannot turn there" : !j.ok ? (u.angle > 90 ? "Too high: the antenna reaches 32° above the horizon" : "Too close to the tower") : `Azimuth ${Math.round(u.bearing) % 360}° ${way(u.bearing)}, ${Math.max(0, j.a - 90).toFixed(0)}° above the horizon`; }
  const W = stage.clientWidth, x = over[2] + 18 + tip.offsetWidth > W ? over[2] - tip.offsetWidth - 14 : over[2] + 18; tip.style.transform = `translate(${Math.max(6, x).toFixed(0)}px, ${clamp(over[3] > stage.clientHeight - 150 ? over[3] - tip.offsetHeight - 16 : over[3] + 18, 6, stage.clientHeight - tip.offsetHeight - 6).toFixed(0)}px)`; }
stage.addEventListener("pointerdown", (e) => { if (!w || e.target.closest("button, #real") || e.button) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, touch: e.pointerType !== "mouse" }; armed = true; });
addEventListener("pointermove", (e) => {
  if (!w) return; if (hold && e.pointerId === hold.id) { const dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (!hold.moved && Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0) > 6) { hold.moved = true; stage.classList.add("drag"); if (!hold.touch) stage.setPointerCapture(e.pointerId); hint.classList.add("off"); }
    if (hold.moved) { hold.x = e.clientX; hold.y = e.clientY; const k = w.eye.fov / stage.clientHeight * 1.5; if (S.view === "horn") { rest(); press($("#aims"), "a", ""); aim(S.gb - dx * k, S.ga + dy * k); } else { w.want.yaw += -dx * k * 1.6; w.want.pitch = clamp(w.want.pitch + dy * k * 1.4, -32, 86); } } }
  if (e.pointerType === "mouse") over = e.target === w.R.domElement ? spot(e) : null; busy = performance.now();
});
const drop = (e) => { if (!hold || e.pointerId !== hold.id) return; const was = hold; hold = null; stage.classList.remove("drag"); if (was.moved || e.type === "pointercancel" || !stage.contains(e.target)) return; const q = spot(e), u = w.under(q[0], q[1]), j = judge(u); over = q; hint.classList.add("off"); if (j.ok) { rest(); S.cal = 0; press($("#aims"), "a", ""); aim(j.b, j.a); } if (was.touch) { hover(); clearTimeout(touchEnd); touchEnd = setTimeout(() => { over = null; }, 4500); } }; let touchEnd = 0;
addEventListener("pointerup", drop); addEventListener("pointercancel", drop); stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { over = null; armed = false; } });          // a finger leaves when it lifts: its note stays for a while
stage.addEventListener("wheel", (e) => { if (!w || S.view === "horn" || !(armed || e.ctrlKey || document.fullscreenElement)) return; e.preventDefault(); w.want.dist = clamp(w.want.dist * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), 12, 2600); busy = performance.now(); }, { passive: false });
stage.addEventListener("keydown", (e) => { const k = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, 2], ArrowDown: [0, -2] }[e.key]; if (!k || !w) return; e.preventDefault(); steer(S.gb + k[0], S.ga + k[1]); hint.classList.add("off"); });

$("#aims").addEventListener("click", (e) => w && e.target.dataset.a && pick(e.target.dataset.a)); $("#round").addEventListener("click", () => w && pick("scan")); $("#views").addEventListener("click", (e) => w && e.target.dataset.v && (/field|cell/.test(e.target.dataset.v) ? land : look)(e.target.dataset.v)); $("#light").addEventListener("click", (e) => w && e.target.dataset.l && radio(+e.target.dataset.l));
const steer = (b, a) => { rest(a > 92); hint.classList.add("off"); press($("#aims"), "a", ""); aim(b, a); if (S.view !== "tower") return; const up = S.ga > (S.sky ? 84 : 92); if (up !== S.sky || (up && Math.abs(mod(S.gb + 187 - w.want.yaw + 180) - 180) > 30)) look("tower", up); };
$("#az").addEventListener("input", (e) => w && steer(+e.target.value, S.ga)); $("#el").addEventListener("input", (e) => w && steer(S.gb, +e.target.value));
$("#time").addEventListener("input", (e) => { settle(); S.play = S.live = S.loop = false; S.replay = null; S.time = S.base + e.target.value * 60; stale = true; buttons(); }); $("#wet").addEventListener("input", (e) => { S.wet = +e.target.value; wetText(); stale = true; why(); });
$("#play").addEventListener("click", () => { S.replay = null; settle(); S.live = S.loop = false; S.play = !S.play; buttons(); }); $("#now").addEventListener("click", () => { S.replay = null; S.loop = false; goTime(Date.now() / 1000); S.live = true; buttons(); });
$("#full").addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : $("#sim").requestFullscreen?.())); const wetText = () => { const i = $("#wet"); i.value = S.wet; fill(i); $("#wetOut").textContent = S.wet.toFixed(2) + " m³/m³"; };
{ const s = $("#scale"); s.querySelector(".ramp").style.background = `linear-gradient(90deg, ${LEVELS.map(([K, r, g, b]) => `rgb(${r} ${g} ${b}) ${(place(K) * 100).toFixed(1)}%`).join(", ")})`; s.querySelector(".ticks").append(...[3, 10, 30, 100, 300].map((K) => Object.assign(document.createElement("i"), { textContent: K, style: `left:${(clamp(place(K), 0.01, 0.97) * 100).toFixed(1)}%` }))); }

/* ---------- replay of the real tower's day ---------- */
function replaying(now) { const p = S.replay; if (!p) return; const L = p.day.looks, t = L[0].t + (now - p.at) * p.rate; if (t > L.at(-1).t + 60) { S.replay = null; hint.classList.add("off"); return; } while (p.i < L.length - 1 && L[p.i + 1].t <= t) p.i++; S.time = t; S.gb = clamp(L[p.i].b, ...TURN); S.ga = clamp(L[p.i].a, ...TILT); stale = true; }

/* ---------- main loop ---------- */
let last = 0, seen = true, slow = [], odd = 0;
function frame(ms) {
  requestAnimationFrame(frame); if (!seen || document.hidden) { last = ms; return; } const idle = !stale && !hold && !S.tw && ms - busy > 1200 && w.eye.close; if (idle && (odd ^= 1)) return; const gap = Math.max(0, ms - last); last = ms; const dt = Math.min(0.06, gap / 1000), now = ms / 1000;          // never below 0: after a long first picture the browser hands over the time of an earlier frame
  if (!idle && gap < 200) { slow.push(gap); if (slow.length > 50) { const m = slow.sort((a, b) => a - b)[25]; slow = []; if (m > 24 && w.state.px > 0.8) w.state.px = Math.max(0.75, Math.min(w.state.px, devicePixelRatio || 1) * 0.8); } }
  replaying(now); move(dt); if (stale) sync(); w.U.uTime.value = calm ? 0 : now; w.U.uDrift.value = w.U.uTime.value + (S.time - golden) / 3600 * 9; hover(dt); w.render(); words(); if (!S.log.length || now - S.log.at(-1)[0] > 0.05) { S.log.push([now, S.r.h, S.r.v]); drawStrip(now); }
}

/* ---------- charts ---------- */
const K0 = (v) => v.toFixed(0) + " K", K1 = (v) => v.toFixed(1) + " K";
let whyChart; function why() {
  const inc = +$("#inc").value, c = Math.cos(inc * RAD), xs = steps(51, (i) => 0.02 + i * 0.0096), at = (m) => field(soil(m), c, { tau: 0.1 }); $("#incOut").textContent = inc + "°"; fill($("#inc"));
  whyChart = chart($("#cSoil"), { x: [0, 0.5], y: [100, 300], xt: [0, 0.1, 0.2, 0.3, 0.4, 0.5], yt: [100, 150, 200, 250, 300], xf: (v) => v.toFixed(1), xl: "Soil moisture, m³/m³", yl: "K", head: (x) => x.toFixed(2) + " m³/m³", tf: K0, lines: [{ name: "Vertical", color: "#f47230", pts: xs.map((m) => [m, at(m)[1]]) }, { name: "Horizontal", color: "#257de0", pts: xs.map((m) => [m, at(m)[0]]) }], mark: { x: S.wet, text: "Soil in the simulation" } }, whyChart);
}
$("#inc").addEventListener("input", why);

const sky = $("#dome"), brush = sky.getContext("2d"), N = 260, disc = document.createElement("canvas"); disc.width = disc.height = N; const dots = disc.getContext("2d"), LUT = steps(1024, (i) => { const K = 2.7 * Math.exp(i / 1023 * Math.log(300 / 2.7)), k = Math.max(1, LEVELS.findIndex((l) => l[0] >= K)), [a, b] = [LEVELS[k - 1], LEVELS[k]], f = clamp(Math.log(K / a[0]) / Math.log(b[0] / a[0]), 0, 1); return [1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * f); });
const pixels = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / N * 2 - 1, y = (j + 0.5) / N * 2 - 1, r = Math.hypot(x, y); if (r < 1) pixels.push([j * N + i, vec(mod(Math.atan2(-x, -y) / RAD), 90 - r * 90)]); }
const flat = (b, e, R) => { const r = (90 - e) / 90 * R; return [R - Math.sin(b * RAD) * r, R - Math.cos(b * RAD) * r]; };
let domeT = today;
function dome(t) {
  domeT = t; const G = toGal(t), im = dots.createImageData(N, N), d = im.data; for (const [i, v] of pixels) { const c = LUT[Math.round(place(kelvin(map, G, v) + air(v[2])) * 1023)]; d[4 * i] = c[0]; d[4 * i + 1] = c[1]; d[4 * i + 2] = c[2]; d[4 * i + 3] = 255; } dots.putImageData(im, 0, 0);
  const q = Math.min(2, devicePixelRatio || 1), Z = 520; if (sky.width !== Z * q) sky.width = sky.height = Z * q; const g = brush, M = 26, R = Z / 2 - M; g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, Z, Z); g.save(); g.translate(M, M); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip(); g.imageSmoothingQuality = "high"; g.drawImage(disc, 0, 0, 2 * R, 2 * R);
  g.beginPath(); for (let b = 0; b <= 360; b += 2) g[b ? "lineTo" : "moveTo"](...flat(b, Math.max(0, w ? w.ridge(b) : 0), R)); g.arc(R, R, R + 1, -Math.PI / 2, 1.5 * Math.PI); g.fillStyle = "#fff3c4"; g.fill("evenodd");
  const ring = (b, a, half, color, line) => { const x = B.axes(b, a); g.beginPath(); for (let k = 0; k <= 60; k++) { const v = B.ray(x, half, k * 6); g[k ? "lineTo" : "moveTo"](...flat(mod(Math.atan2(v[0], -v[2]) / RAD), Math.asin(v[1]) / RAD, R)); } g.strokeStyle = color; g.lineWidth = line; g.stroke(); }; ring(CAL.bearing, CAL.angles[2], B.WIDTH / 2, "#ffffff", 2.5);
  const all = bodies(t), mark = (v, r, c, n) => { const [b, e] = where(v); if (e < 0) return; const [x, y] = flat(b, e, R); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.font = "600 14px Archivo, sans-serif"; g.textBaseline = "middle"; g.lineWidth = 3; g.strokeStyle = "rgb(10 12 30 / .75)"; g.strokeText(n, x + r + 5, y); g.fillStyle = "#fff"; g.fillText(n, x + r + 5, y); }; mark(all.sun, 7, "#fff6c8", "Sun");
  { const [x, y] = flat(CAL.bearing, CAL.angles[2] - 90, R); g.font = "600 14px Archivo, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 3; g.strokeStyle = "rgb(10 12 30 / .75)"; g.strokeText("Beam", x, y); g.fillStyle = "#fff"; g.fillText("Beam", x, y); g.textAlign = "left"; } g.restore();
  g.font = "600 15px Archivo, sans-serif"; g.fillStyle = "#55534c"; g.textAlign = "center"; g.textBaseline = "middle"; for (const [n, b] of [["N", 0], ["E", 90], ["S", 180], ["W", 270]]) { const [x, y] = flat(b, -4.6, R); g.fillText(n, x + M, y + M); } g.textAlign = "left"; $("#domeTime").textContent = clock(t);
}
let coldChart, coldLine, lead = null; function cold() {
  if (!coldLine) { coldLine = steps(145, (i) => { const t = today + i * 600, r = antenna(CAL.bearing, CAL.angles[2], env(t, 0.3)); return [i / 6, r.h, r.parts]; }); }
  const top = Math.ceil(Math.max(...coldLine.map((p) => p[1])) / 5) * 5 + 1; coldChart = chart($("#cSky"), { x: [0, 24], y: [0, top], xt: [0, 6, 12, 18, 24], yt: steps(Math.floor(top / 5) + 1, (i) => i * 5), xf: (v) => String(v).padStart(2, "0") + ":00", yl: "K", head: (x) => clock(today + x * 3600) + " KST", tf: K1, lines: [{ name: "East, 24° up", color: "#257de0", pts: coldLine }], mark: { x: (domeT - today) / 3600 }, onmove: (x) => { lead = x; if (x != null) dome(today + x * 3600); }, extra: (p) => [["Cosmic background and air", p[2].sky], ["Galaxy", p[2].milky], ["Ground and hills", p[2].ground + p[2].hills], ...(p[2].sun > 0.05 ? [["Sun", p[2].sun]] : [])] }, coldChart);
}
let sunChart; function ruler() {
  const off = +$("#off").value, at = (b) => vec(b, sunny.e), curve = (b) => steps(121, (i) => { const t = sunny.t + (i - 60) * 120; return [(t - today) / 3600, where(bodies(t).sun)[1] > 0 ? SUN * gain(Math.acos(clamp(dot(at(b), bodies(t).sun), -1, 1)) / RAD) : 0]; }), a = curve(sunny.b), b = curve(sunny.b + off), peak = (c) => { let i = c.reduce((m, p, k) => (p[1] > c[m][1] ? k : m), 0); i = clamp(i, 1, c.length - 2); const [l, m, r] = [c[i - 1][1], c[i][1], c[i + 1][1]]; return c[i][0] + (c[i + 1][0] - c[i][0]) * 0.5 * (l - r) / (l - 2 * m + r || 1); };
  const min = Math.round((peak(b) - peak(a)) * 60), x0 = a[0][0], x1 = a.at(-1)[0]; $("#offOut").textContent = off ? `${Math.abs(off)}° to the ${off > 0 ? "west" : "east"}` : "nothing"; fill($("#off")); $("#offSay").textContent = off ? `The peak comes ${Math.abs(min)} minutes ${min > 0 ? "late" : "early"}. That is easy to see, and it tells by how much the scale has to be corrected.` : "The peak comes exactly when the Sun stands where the antenna should point.";
  sunChart = chart($("#cSun"), { x: [x0, x1], y: [0, 70], xt: steps(Math.floor(x1) - Math.ceil(x0) + 1, (i) => Math.ceil(x0) + i), yt: [0, 20, 40, 60], xf: (v) => String(v).padStart(2, "0") + ":00", xl: "Time in Korea", yl: "K", head: (x) => clock(today + x * 3600) + " KST", tf: K1, lines: [{ name: "Pointing right", color: "#8d897c", dash: "5 5", pts: a, short: true }, ...(off ? [{ name: "Pointing off", color: "#257de0", pts: b }] : [])], legend: true }, sunChart);
}
$("#off").addEventListener("input", ruler);

const KIND = { soil: ["Soil", "#008a17"], sky: ["Sky", "#6a4ce2"], sun: ["Sun", "#f2a600"] };
async function lastDay() {
  const a = await fetch("data/daily.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (!a?.looks?.length) return; $("#day").hidden = false; const n = (k) => a.looks.filter((l) => l.k === k).reduce((s, l) => s + l.n, 0), L = a.looks;
  $("#dayText").textContent = `From ${clock(L[0].t)} on ${date(L[0].t)} to ${clock(L.at(-1).t)} on ${date(L.at(-1).t)}, Korean time, the antenna took ${a.looks.reduce((s, l) => s + l.n, 0)} readings: ${["soil", "sky", "sun"].filter(n).map((k) => `${n(k)} of the ${KIND[k][0] === "Sun" ? "Sun" : KIND[k][0].toLowerCase()}`).join(", ").replace(/, ([^,]*)$/, " and $1")}.`;
  $("#replay").onclick = () => { $("#sim").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); press($("#aims"), "a", ""); rest(true); S.play = S.live = S.loop = false; settle(); S.base = today; S.cal = S.show = S.glow = 0; clearTimeout(quiet); buttons(); radio(0); look("tower", true); w.want.pitch = 4; w.want.dist = 38; w.want.at.set(0, 7, 0); w.want.yaw = w.eye.yaw + mod(340 - w.eye.yaw + 180) - 180; hint.textContent = "Replay of the real antenna, one day in a minute. Click to stop."; hint.classList.remove("off"); S.replay = { day: a, i: 0, at: performance.now() / 1000, rate: (L.at(-1).t - L[0].t) / 60 }; };
  const box = $("#cDay"), draw = () => { if (!box.clientWidth) return; box.replaceChildren(); const W = box.clientWidth, H = 436, R = Math.min(W / 2 - 34, 180), cx = W / 2, cy = 202, NS = "http://www.w3.org/2000/svg", el = (t, o, p) => { const e = document.createElementNS(NS, t); for (const k in o) e.setAttribute(k, o[k]); p.append(e); return e; }, s = el("svg", { viewBox: `0 0 ${W} ${H}` }, box); box.style.height = H + "px"; const pt = (b, g) => [cx + Math.sin(b * RAD) * g / 125 * R, cy - Math.cos(b * RAD) * g / 125 * R];
    el("circle", { cx, cy, r: R, fill: "#eef2f8", stroke: "none" }, s); el("circle", { cx, cy, r: 90 / 125 * R, fill: "#f0ede0", stroke: "#8d897c" }, s); el("circle", { cx, cy, r: 45 / 125 * R, fill: "none", stroke: "#dcd7c6" }, s); for (const [n, b] of [["N", 0], ["E", 90], ["S", 180], ["W", 270]]) { const [x, y] = pt(b, 136); el("text", { x, y: y + 5, "text-anchor": "middle", class: "name" }, s).textContent = n; } el("text", { x: cx, y: cy - 90 / 125 * R + 19, "text-anchor": "middle" }, s).textContent = "Horizon"; el("text", { x: cx, y: cy + 5, "text-anchor": "middle" }, s).textContent = "Straight down";
    const tipBox = document.createElement("div"); tipBox.className = "box"; tipBox.hidden = true; for (const l of L) { const [x, y] = pt(l.b, l.a), c = el("circle", { cx: x, cy: y, r: 5, fill: KIND[l.k][1], stroke: "#fff", "stroke-width": 1.5 }, s), hit = el("circle", { cx: x, cy: y, r: 12, fill: "transparent" }, s); hit.addEventListener("pointerenter", () => { c.setAttribute("r", 7); tipBox.hidden = false; tipBox.textContent = `${clock(l.t)} KST, ${KIND[l.k][0].toLowerCase() === "sun" ? "Sun" : KIND[l.k][0].toLowerCase()}, azimuth ${Math.round(l.b)}°, ${l.a < 90 ? `incidence ${Math.round(l.a)}°` : `${Math.round(l.a - 90)}° above the horizon`}`; tipBox.style.transform = `translate(${clamp(x + 12, 0, W - tipBox.offsetWidth)}px, ${y + 12}px)`; }); hit.addEventListener("pointerleave", () => { c.setAttribute("r", 5); tipBox.hidden = true; }); }
    let lx = cx - 105; for (const k of ["soil", "sky", "sun"]) { el("circle", { cx: lx, cy: H - 4, r: 5, fill: KIND[k][1] }, s); el("text", { x: lx + 11, y: H + 1 }, s).textContent = KIND[k][0]; lx += 80; } box.append(tipBox); };
  draw(); new ResizeObserver(draw).observe(box.parentElement);
}
$("#steps").append(...[["tower", "steps/patch.webp", "10 m: one look of the antenna", "Half of the signal comes from an ellipse this size. At 45° it is about 6 m long and 4 m wide."], ["field", "steps/field.webp", "200 m: a NISAR cell", "The radar satellite NISAR maps soil moisture in cells of 200 m. This one holds rice, upland fields and the edge of a wood."], ["cell", "steps/cell.webp", "1 km: the core cell of the site", "Stations, drones and the tower together give the mean of this cell, the number a satellite product is tested against."]].map(([v, src, h, p]) => { const b = document.createElement("button"), i = new Image(); i.src = src; i.alt = ""; i.loading = "lazy"; b.append(i, Object.assign(document.createElement("b"), { textContent: h }), Object.assign(document.createElement("span"), { textContent: p })); b.onclick = () => { $("#sim").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); if (w) land(v); }; return b; }));

/* ---------- from signal to soil moisture ---------- */
{ const k = $("#found .key"); k.querySelector(".ramp").style.background = $("#keys [data-k=moist] .ramp").style.background; k.querySelector(".ticks").replaceChildren(...BARS.moist.ticks.map((v) => Object.assign(document.createElement("i"), { textContent: v.toFixed(1), style: `left:${clamp(BARS.moist.x(v), 2, 97).toFixed(1)}%` }))); }
const analysis = found({ map: $("#above"), plots: $("#plots"), noise: $("#noise"), out: $("#noiseOut"), say: $("#noiseSay"), calm });

/* ---------- the photographs ---------- */
{ const box = $("#compare"), range = box.querySelector("input"), set = (v) => { v = clamp(v, 0, 100); box.style.setProperty("--x", v + "%"); range.value = v; }, at = (e) => { const r = box.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); }; let used = calm, down = null;
  box.addEventListener("pointerdown", (e) => { used = true; down = e.clientX; box.setPointerCapture(e.pointerId); if (e.pointerType === "mouse") at(e); }); box.addEventListener("pointermove", (e) => { if (down != null && (e.pointerType === "mouse" || Math.abs(e.clientX - down) > 4)) at(e); }); for (const n of ["pointerup", "pointercancel"]) box.addEventListener(n, () => { down = null; }); box.addEventListener("click", (e) => { if (e.detail) at(e); }); range.addEventListener("input", () => { used = true; set(+range.value); });
  // when the picture comes into view the line moves once to and fro, to show that it can be moved
  new IntersectionObserver(async ([e], o) => { if (!e.isIntersecting) return; o.disconnect(); await Promise.all([...box.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))); const t0 = performance.now() + 400, go = (t) => { if (used) return; const s = clamp((t - t0) / 3200, 0, 1); set(50 + 33 * Math.sin(2 * Math.PI * s * s * (3 - 2 * s))); if (s < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }, { threshold: 0.45 }).observe(box); }

/* ---------- the real tower: a small clip of ten minutes with the weather, renewed once a day (tools/make_clip.py) ---------- */
const AIR = { sun: '<circle cx="10" cy="10" r="3.9"/><path d="M10 1.6v2M10 16.4v2M1.6 10h2M16.4 10h2M4.1 4.1l1.4 1.4M14.5 14.5l1.4 1.4M4.1 15.9l1.4-1.4M14.5 5.5l1.4-1.4"/>', cloud: '<path d="M5.8 15.4a3.5 3.5 0 0 1-.3-7 4.9 4.9 0 0 1 9.3-.6 3.8 3.8 0 0 1-.4 7.6z"/>', rain: '<path d="M5.8 12.4a3.5 3.5 0 0 1-.3-7 4.9 4.9 0 0 1 9.3-.6 3.8 3.8 0 0 1-.4 7.6zM7 15.2l-.9 2.6M10.6 15.2l-.9 2.6M14.2 15.2l-.9 2.6"/>', snow: '<path d="M5.8 12.4a3.5 3.5 0 0 1-.3-7 4.9 4.9 0 0 1 9.3-.6 3.8 3.8 0 0 1-.4 7.6zM6.4 15.4v.01M10 15.4v.01M13.6 15.4v.01M8.2 18v.01M11.8 18v.01"/>' };
async function past() {
  const a = await fetch("data/now.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null), x = a?.air; if (!x || Date.now() / 1000 - a.to > 14 * 86400) return;
  const film = real.querySelector("video"), hard = x.kind === "snow" ? [0.5, 2.5] : [2.5, 10], name = x.kind === "sleet" ? "Sleet" : (x.rate < hard[0] ? "Light " : x.rate < hard[1] ? "" : "Heavy ") + x.kind, minus = (v) => v.toFixed(1).replace("-", "\u2212"), sunny = x.cloud < 60, span = (q, f) => (q[0] === q[1] ? f(q[0]) : `${f(q[0])} to ${f(q[1])}`);
  const now = [x.on ? `${name[0].toUpperCase() + name.slice(1)} ${x.rate.toFixed(1)} mm/h` : x.cloud < 20 ? "Clear" : sunny ? "Partly cloudy" : x.cloud < 88 ? "Mostly cloudy" : "Overcast", x.T != null && `${minus(x.T)} °C`, x.ws != null && `wind ${x.ws.toFixed(1)} m/s${x.wd != null && x.ws >= 0.5 ? " " + way(x.wd) : ""}`].filter(Boolean);
  real.querySelector("time").textContent = `${date(a.to).replace(/ \d+$/, "")}, ${clock(a.from)}\u2013${clock(a.to)} KST`; real.querySelector("p span").textContent = now.join(" \u00b7 "); real.querySelector("p svg").innerHTML = AIR[x.on ? (x.kind === "snow" ? "snow" : "rain") : sunny ? "sun" : "cloud"];
  film.setAttribute("aria-label", `The real tower and the view along its antenna. It looked ${span(a.b, long)}, at ${span(a.a, (v) => v + "°")} from straight down.`); film.poster = `media/now.webp?t=${a.to}`; film.src = `media/now.mp4?t=${a.to}`;
  const wide = matchMedia("(min-width: 1040px)"), put = () => { real.classList.toggle("flow", !wide.matches); if (wide.matches) $("#wait").before(real); else stage.after(real); fit(); }, fit = () => { shut = real.hidden || !wide.matches ? null : [real.offsetLeft - 6, real.offsetTop, real.offsetLeft + real.offsetWidth + 6, real.offsetTop + real.offsetHeight + 4]; };
  real.classList.add("off"); real.hidden = false; put(); wide.addEventListener("change", put); new ResizeObserver(fit).observe(stage); real.querySelector("button").addEventListener("click", () => { film.pause(); real.hidden = true; fit(); stage.focus({ preventScroll: true }); });
  if (calm) film.controls = true; else new IntersectionObserver(([e]) => { if (e.isIntersecting && !real.hidden) film.play().catch(() => {}); else film.pause(); }).observe(film); requestAnimationFrame(() => real.classList.remove("off"));
}

/* ---------- start ---------- */
if (matchMedia("(hover: none)").matches) { hint.textContent = "Tap the fields or the trees to read a value. Drag to look around."; $("#foundHow").textContent = "Drag over the figure"; }
wetText(); fill($("#inc")); why(); ruler();
{ const send = () => parent !== window && parent.postMessage({ type: "portalHeight", height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) }, "*"); addEventListener("load", send); new ResizeObserver(send).observe(document.body); setTimeout(send, 1500); }
try {
  map = (await loadMap()).map; w = await world(stage); begin(true); look("tower", false); Object.assign(w.state, { show: 1, wet: S.wet }); Object.assign(w.eye, { yaw: w.want.yaw + 9, pitch: w.want.pitch + 5, dist: w.want.dist * 1.5, fov: w.want.fov }); w.eye.at.copy(w.want.at); sync(); w.fit(); w.render(); $("#wait").classList.add("off"); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { rootMargin: "80px" }).observe(stage); last = performance.now(); requestAnimationFrame(frame);
  setTimeout(() => { cold(); dome(today + 3600); const again = (ms) => { if (lead == null && !document.hidden && live) { dome(today + mod(domeT - today + 240, 86400)); coldChart?.mark((domeT - today) / 3600); } if (!calm) setTimeout(() => requestAnimationFrame(again), 70); }; let live = false; new IntersectionObserver(([e]) => { live = e.isIntersecting; }).observe(sky); if (!calm) again(); lastDay(); past(); }, 60);
} catch (e) { console.error(e); $("#wait").textContent = "This browser cannot show the 3D view. The explanations below still work."; }
