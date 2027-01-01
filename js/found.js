/* "From signal to soil moisture": a virtual tower scans the ground around it at 60 degrees, before and after rain, and the soil moisture is found from the two numbers that it receives. Everything here is simulated.
   Soil: the made-up map of the 3D view as the beam sees it (REL, made by tools/make_above.py together with the picture steps/above.webp).
   Model: antenna() of model.js for a field with short grass. Search: soil moisture and opacity of the plants are both unknown and are found from both polarizations together, as the dual channel algorithm of the SMAP satellite does. */
import { antenna } from "./model.js?v=31410468";
import { RAD, clamp } from "./astro.js?v=31410468";
import { MOIST, turn } from "./world.js?v=31410468";

const ANGLE = 60, FROM = -60, STEP = 4, ENDS = [-62, 196], SPEED = 29, DRY = 0.3, WET = 0.5;          // degrees, degrees per second, soil moisture of the whole map before and after the rain
const REL = [.519, .520, .520, .522, .524, .527, .528, .537, .549, .570, .595, .623, .640, .660, .691, .708, .723, .748, .769, .777, .790, .790, .806, .808, .805, .808, .819, .820, .838, .843, .864, .861, .865, .855, .829, .807, .782, .757, .730, .731, .725, .728, .753, .781, .782, .792, .787, .790, .791, .780, .764, .741, .720, .691, .670, .656, .638, .622, .606, .592, .583, .576, .577, .581, .586];
const steps = (n, f) => Array.from({ length: n }, (_, i) => f(i)), N = REL.length, deg = (i) => FROM + i * STEP, B = globalThis.hydroBeam, NS = "http://www.w3.org/2000/svg";
const el = (t, o, p, text) => { const e = document.createElementNS(NS, t); for (const k in o) e.setAttribute(k, o[k]); if (text != null) e.textContent = text; p?.append(e); return e; }, set = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); };
const colour = (m) => { const k = clamp(MOIST.findIndex((c) => c[0] >= m), 1, MOIST.length - 1), [a, b] = [MOIST[k - 1], MOIST[k]], f = clamp((m - a[0]) / (b[0] - a[0]), 0, 1); return `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * f)).join(" ")})`; };
const rel = (b) => { const u = clamp((b - FROM) / STEP, 0, N - 1), i = Math.min(N - 2, u | 0); return REL[i] + (REL[i + 1] - REL[i]) * (u - i); };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

/* ---------- the model and the search ---------- */
const TAU = [0, 0.05, 0.1, 0.15, 0.2, 0.27, 0.35, 0.45], GRASS = 2, FINE = steps(54, (k) => 0.02 + k * 0.01), NET = FINE.map(() => new Float32Array(2 * TAU.length)), squares = new Float32Array(FINE.length);          // NET: [H, V] for every soil moisture and every opacity of the plants; GRASS: the opacity that the simulated field really has
/** fills NET, a little at a time so that the page stays smooth */
async function learn() {
  const time = Date.UTC(2027, 0, 1, 15) / 1000, at = (m, tau) => { const r = antenna(0, ANGLE, { map: null, time, moisture: m, tau }); return [r.h, r.v]; };          // at night: no Sun
  for (let t = 0; t < TAU.length; t++) {
    FINE.forEach((m, k) => NET[k].set(at(m, TAU[t]), 2 * t));
    await new Promise((ok) => setTimeout(ok, 0));
  }
}
/** what the antenna receives from the simulated field: [H, V] without noise */
function signal(m) { const u = clamp((m - FINE[0]) * 100, 0, FINE.length - 1.001), k = u | 0, f = u - k, c = 2 * GRASS; return [0, 1].map((i) => NET[k][c + i] + (NET[k + 1][c + i] - NET[k][c + i]) * f); }
/** tries every soil moisture, each with the plants that suit it best: the squared misfit goes to squares (K2, mean of H and V); m the soil moisture that fits best, sd its uncertainty for a noise of 1 K */
function search(h, v) {
  let at = 0; for (let k = 0; k < FINE.length; k++) {
    const p = NET[k]; let best = Infinity; for (let t = 0; t < 2 * TAU.length - 2; t += 2) { const x = p[t], y = p[t + 1], dx = p[t + 2] - x, dy = p[t + 3] - y, f = clamp(((h - x) * dx + (v - y) * dy) / (dx * dx + dy * dy), 0, 1); best = Math.min(best, (h - x - f * dx) ** 2 + (v - y - f * dy) ** 2); }
    squares[k] = best / 2; if (squares[k] < squares[at]) at = k;
  }
  const k = clamp(at, 1, FINE.length - 2), [a, b, c] = [squares[k - 1], squares[k], squares[k + 1]], bend = Math.max(1e-6, a - 2 * b + c); return { m: clamp(FINE[k] + 0.005 * (a - c) / bend, FINE[0], FINE.at(-1)), sd: 0.01 / Math.sqrt(bend) };
}
/** typical error (root mean square, m3/m3) for a noise in K: always the same made-up readings, so that the number stands still */
function typical(noise) { let seed = 7, sum = 0, n = 0; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r()); for (const wet of [DRY, WET]) for (const x of REL) for (let j = 0; j < 5; j++) { const [h, v] = signal(wet * x); sum += (search(h + noise * g(), v + noise * g()).m - wet * x) ** 2; n++; } return Math.sqrt(sum / n); }

/* ---------- the figure ---------- */
/** found({ map, plots, noise, out, say, calm }): map and plots are boxes of the page, noise the slider, out and say its texts */
export async function found({ map, plots, noise, out, say, calm }) {
  const S = { b: ENDS[0], dir: 1, wet: DRY, noise: +noise.value, e: [0, 0], z: [0, 0], want: null, free: 0, mode: "pass", from: ENDS[0], t: 0, h: 0, v: 0 }, got = Array(N).fill(null);

  /* the map: metres, north up */
  const over = el("svg", { viewBox: "-28 -28 56 56", role: "img", "aria-label": "Map of the ground around the tower with the soil moisture that was found" }), cloud = el("rect", { x: -28, y: -28, width: 56, height: 56, fill: "#0d1726", opacity: 0 }, over), ground = (a, side) => { const p = B.land(B.axes(0, ANGLE).o, B.ray(B.axes(0, ANGLE), a, side)); return Math.hypot(p[0], p[2]); }, near = ground(B.WIDTH / 2, 180), far = ground(B.WIDTH / 2, 0);
  const pt = (r, b) => `${(r * Math.sin(b * RAD)).toFixed(3)} ${(-r * Math.cos(b * RAD)).toFixed(3)}`, ring = el("g", { class: "ring" }, over), cells = steps(N, (i) => { const a = Math.max(ENDS[0], deg(i) - 2.06), c = Math.min(ENDS[1], deg(i) + 2.06); return el("path", { d: `M${pt(near, a)}L${pt(far, a)}A${far} ${far} 0 0 1 ${pt(far, c)}L${pt(near, c)}A${near} ${near} 0 0 0 ${pt(near, a)}Z`, opacity: 0 }, ring); });
  const drops = steps(90, () => ({ e: el("circle", { fill: "none", stroke: "#fff", "stroke-width": 0.16, opacity: 0 }, over), x: 0, y: 0, t: 9 }));
  const beam = el("g", {}, over), x0 = B.axes(0, ANGLE), foot = steps(48, (i) => B.land(x0.o, B.ray(x0, B.WIDTH / 2, i * 7.5))), side = Math.max(...foot.map((p) => p[0])), wide = foot.find((p) => p[0] === side); el("path", { d: `M0 -1L${side.toFixed(2)} ${wide[2].toFixed(2)}L${(-side).toFixed(2)} ${wide[2].toFixed(2)}Z`, fill: "#ffd23f", opacity: 0.22 }, beam); el("path", { d: "M" + foot.map((p) => p[0].toFixed(2) + " " + p[2].toFixed(2)).join("L") + "Z", fill: "#ffd23f", "fill-opacity": 0.2, stroke: "#fff", "stroke-width": 0.34 }, beam); el("path", { d: "M-.45 .3L-.95 -2.1L.95 -2.1L.45 .3Z", fill: "#fff", stroke: "#1F1E1D", "stroke-width": 0.18, "stroke-linejoin": "round" }, beam);
  for (const [n, x, y] of [["N", 0, -25.4], ["E", 26.2, 0.8], ["S", 0, 27.2], ["W", -26.2, 0.8]]) el("text", { x, y, "text-anchor": "middle", class: "way" }, over, n);
  const chip = Object.assign(document.createElement("p"), { className: "chip" }); map.append(over, chip);

  /* the plots: signal above, soil moisture below, both by direction; the search stands at the side and shares the scale of the soil moisture */
  const svg = el("svg", { tabindex: 0, role: "img", "aria-label": "Simulated brightness temperatures by direction, the misfit of the model for every soil moisture, and the soil moisture found. The arrow keys turn the antenna." }); plots.append(svg); let G = null;
  function draw() {
    const W = plots.clientWidth, H = plots.clientHeight; if (!W || !H) return; set(svg, { viewBox: `0 0 ${W} ${H}` }); svg.replaceChildren(); const C = W < 560 ? 92 : clamp(W * 0.27, 150, 256), long = C > 235, L = 40, x1 = W - C - 20, c0 = W - C, c1 = W - 8, t1 = 34, b1 = Math.round(t1 + (H - 150) * 0.42), t3 = b1 + 56, b3 = H - 46, X = (b) => L + (b - ENDS[0]) / (ENDS[1] - ENDS[0]) * (x1 - L), K = (k) => b1 - (k - 150) / 130 * (b1 - t1), M = (m) => b3 - m / 0.5 * (b3 - t3), J = (k) => c0 + k / 15 * (c1 - c0);
    const title = (n, x, y, text, unit) => { el("circle", { cx: x + 9, cy: y - 4.5, r: 9.5, fill: "#B85434" }, svg); el("text", { x: x + 9, y, "text-anchor": "middle", class: "step" }, svg, n); const t = el("text", { x: x + 25, y, class: "name" }, svg, text); if (unit) el("tspan", { class: "unit" }, t, unit); };
    for (const k of [150, 200, 250]) { el("line", { x1: L, x2: x1, y1: K(k), y2: K(k), class: k === 150 ? "axis" : "grid" }, svg); el("text", { x: L - 8, y: K(k) + 4.5, "text-anchor": "end" }, svg, k); }
    for (const m of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) { el("line", { x1: L, x2: x1, y1: M(m), y2: M(m), class: m ? "grid" : "axis" }, svg); el("line", { x1: c0, x2: c1, y1: M(m), y2: M(m), class: m ? "grid" : "axis" }, svg); el("text", { x: L - 8, y: M(m) + 4.5, "text-anchor": "end" }, svg, m.toFixed(1)); }
    for (const [n, b] of [["NW", -45], ["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180]]) { for (const y of [b1, b3]) el("line", { x1: X(b), x2: X(b), y1: y, y2: y + 5, class: "axis" }, svg); el("text", { x: X(b), y: b3 + 20, "text-anchor": "middle" }, svg, n); } el("text", { x: (L + x1) / 2, y: H - 6, "text-anchor": "middle" }, svg, "Direction of the antenna");
    for (const k of C > 120 ? [0, 5, 10, 15] : [0, 15]) { el("line", { x1: J(k), x2: J(k), y1: b3, y2: b3 + 5, class: "axis" }, svg); el("text", { x: J(k), y: b3 + 20, "text-anchor": k === 15 ? "end" : "middle" }, svg, k); } el("text", { x: (c0 + c1) / 2, y: H - 6, "text-anchor": "middle" }, svg, "Misfit, K"); el("line", { x1: c0, x2: c0, y1: t3, y2: b3, class: "axis" }, svg);
    title(1, 0, 16, W < 560 ? "Signal" : "The antenna receives two numbers", ", K"); title(2, c0 - 10, t3 - 18, long ? "A model tries every soil moisture" : C > 120 ? "Misfit of the model" : "Model"); title(3, 0, t3 - 18, W < 560 ? "Soil moisture" : "The best fit is the soil moisture", ", m³/m³");
    const g = G = { X, K, M, J, x1, c0, b1, b3 }; g.truth = el("path", { fill: "none", stroke: "#1F1E1D", "stroke-width": 1.8, "stroke-dasharray": "1 5", "stroke-linecap": "round" }, svg); g.v = el("path", { fill: "none", stroke: "#f47230", "stroke-width": 2.4, "stroke-linejoin": "round" }, svg); g.h = el("path", { fill: "none", stroke: "#257de0", "stroke-width": 2.4, "stroke-linejoin": "round" }, svg);
    g.dots = steps(N, (i) => { const e = el("g", { class: "dot", opacity: 0 }, svg); return { e, bar: el("line", { stroke: "#8d897c", "stroke-width": 1.2 }, e), c: el("circle", { r: W < 560 ? 2.6 : 3.8, stroke: "#1F1E1D", "stroke-width": 0.9 }, e) }; });
    g.line = el("path", { d: `M0 ${t1 - 6}V${b1}M0 ${t3 - 6}V${b3}`, stroke: "#b8860b", "stroke-width": 1.5 }, svg); g.link = el("line", { stroke: "#b8860b", "stroke-width": 1.5, "stroke-dasharray": "4 4" }, svg); g.fit = el("path", { fill: "none", stroke: "#1F1E1D", "stroke-width": 2.4, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    const ball = (r) => el("circle", { r, stroke: "#FAF9F5", "stroke-width": 2 }, svg); g.hb = ball(5); g.vb = ball(5); g.hb.setAttribute("fill", "#257de0"); g.vb.setAttribute("fill", "#f47230"); g.now = [el("circle", { r: 6.5, stroke: "#1F1E1D", "stroke-width": 1.6 }, svg), el("circle", { r: 6.5, stroke: "#1F1E1D", "stroke-width": 1.6 }, svg)]; g.best = el("text", { x: c0 + (C > 120 ? 24 : 18), class: "best" }, svg);
    const num = (k, name, c) => { el("line", { x1: c0, x2: c0 + 14, y1: K(k) - 5, y2: K(k) - 5, stroke: c, "stroke-width": 3, "stroke-linecap": "round" }, svg); const t = el("text", { x: c0 + (C > 120 ? 22 : 20), y: K(k) + (C > 120 ? 1 : 0), class: C > 120 ? "big" : "best" }, svg); el("text", { x: c0 + (C > 120 ? 22 : 0), y: K(k) + (C > 120 ? 19 : 16) }, svg, name); return t; }; g.vn = num(258, "Vertical", "#f47230"); g.hn = num(192, "Horizontal", "#257de0");
    { const y = M(0.055), a = X(-52), r = el("circle", { cx: a, cy: y, r: 4, fill: colour(0.2), stroke: "#1F1E1D", "stroke-width": 0.9 }, svg), t = el("text", { x: a + 11, y: y + 4.5 }, svg, "Found"), c = a + 11 + t.getComputedTextLength() + 20; el("line", { x1: c, x2: c + 22, y1: y, y2: y, stroke: "#1F1E1D", "stroke-width": 1.8, "stroke-dasharray": "1 5", "stroke-linecap": "round" }, svg); el("text", { x: c + 30, y: y + 4.5 }, svg, W < 560 ? "True" : "True soil of the simulation"); r.setAttribute("class", "legend"); }
    got.forEach((_, i) => place(i)); lines(); soil(); show();
  }
  const path = (k) => { let s = "", on = false; for (let i = 0; i < N; i++) { const q = got[i]; if (q) { s += (on ? "L" : "M") + G.X(deg(i)).toFixed(1) + " " + G.K(q[k]).toFixed(1); on = true; } else on = false; } return s; };
  const lines = () => { G.h.setAttribute("d", path("h")); G.v.setAttribute("d", path("v")); }, soil = () => G.truth.setAttribute("d", REL.map((r, i) => (i ? "L" : "M") + G.X(deg(i)).toFixed(1) + " " + G.M(S.wet * r).toFixed(1)).join(""));
  /** draws one reading: its dot with the uncertainty, its piece of the map */
  function place(i) { const q = got[i]; if (!q) return; const d = G.dots[i], y = G.M(q.m), e = q.sd * S.noise * (G.b3 - G.M(0.5)) / 0.5; d.e.style.transition = d.on ? "" : "none"; d.on = true; d.e.style.transform = `translate(${G.X(deg(i)).toFixed(1)}px, ${y.toFixed(1)}px)`; d.e.setAttribute("opacity", 1); set(d.bar, { y1: -Math.max(0, Math.min(e, y - G.M(0.5))), y2: Math.min(e, G.b3 - y) }); d.c.setAttribute("fill", colour(q.m)); set(cells[i], { fill: colour(q.m), opacity: 0.86 }); }
  /** takes a reading in direction i: new noise, or the noise z */
  function take(i, z = [gauss(), gauss()], wet = S.wet) { const [h, v] = signal(wet * REL[i]), q = [h + S.noise * z[0], v + S.noise * z[1]]; got[i] = { z, wet, h: q[0], v: q[1], ...search(...q) }; S.z = z; if (G) place(i); }
  /** what the antenna receives and finds at this moment */
  function show() {
    const [h, v] = signal(S.wet * rel(S.b)); S.h = h + S.noise * S.e[0]; S.v = v + S.noise * S.e[1]; const r = search(S.h, S.v), { X, K, M, J } = G, x = X(S.b), y = M(r.m), c = colour(r.m); G.line.setAttribute("transform", `translate(${x.toFixed(2)} 0)`); set(G.hb, { cx: x, cy: K(S.h) }); set(G.vb, { cx: x, cy: K(S.v) }); set(G.link, { x1: x, x2: G.c0, y1: y, y2: y }); set(G.now[0], { cx: x, cy: y, fill: c }); set(G.now[1], { cx: G.c0, cy: y, fill: c });
    let d = "", on = false; for (let k = 0; FINE[k] < 0.505; k++) { const q = Math.sqrt(squares[k]); if (q > 15) { on = false; continue; } d += (on ? "L" : "M") + J(q).toFixed(1) + " " + M(FINE[k]).toFixed(1); on = true; } G.fit.setAttribute("d", d); G.hn.textContent = S.h.toFixed(1) + " K"; G.vn.textContent = S.v.toFixed(1) + " K"; G.best.textContent = r.m.toFixed(2); G.best.setAttribute("y", (y + 5).toFixed(1)); beam.setAttribute("transform", `rotate(${S.b.toFixed(2)})`); cloud.setAttribute("opacity", ((S.wet - DRY) / (WET - DRY) * 0.26).toFixed(3));
  }

  /* ---------- the scan: to and fro, with rain at one end and dry days at the other ---------- */
  const WORDS = { dry: "Before the rain", rain: "Rain", wet: "After the rain", sun: "Ten dry days", again: "Ten dry days later" }, tell = (k) => { chip.textContent = WORDS[k]; }; tell("dry");
  function go(b) { const [lo, hi] = b > S.b ? [S.b, b] : [b, S.b]; for (let i = Math.max(0, Math.ceil((lo - FROM) / STEP)); i < N && deg(i) <= hi; i++) if (deg(i) !== S.b) take(i); S.b = b; }
  function step(dt) {
    const had = S.z; S.t += dt;
    if (S.want != null) { go(S.b + clamp((S.want - S.b) * (1 - Math.exp(-dt * 10)), -220 * dt, 220 * dt)); S.free = 1.2; S.mode = "hand"; }
    else if (S.mode === "hand") { if ((S.free -= dt) < 0) Object.assign(S, { mode: "pass", from: S.b, t: 0 }); }
    else if (S.mode === "pass") { const end = ENDS[S.dir > 0 ? 1 : 0], way = Math.abs(end - S.from), u = way < 1 ? 1 : S.t / Math.max(1, way / SPEED); go(S.from + (end - S.from) * turn(u, 0.08)); if (u >= 1) { S.dir = -S.dir; Object.assign(S, { mode: "wait", t: 0 }); } }
    else if (S.mode === "wait") { if (S.t > 1) { Object.assign(S, { mode: S.wet > (DRY + WET) / 2 ? "sun" : "rain", t: 0 }); tell(S.mode); } }
    else { const rain = S.mode === "rain", u = clamp(S.t / 2.4, 0, 1), s = u * u * (3 - 2 * u); S.wet = rain ? DRY + (WET - DRY) * s : WET + (DRY - WET) * s; soil(); { const i = Math.round((S.b - FROM) / STEP); if (deg(i) === S.b) { take(i, S.z); lines(); } } if (S.t > 2.9) { tell(rain ? "wet" : "again"); Object.assign(S, { mode: "pass", from: S.b, t: 0 }); } }
    for (const d of drops) { d.t += dt / 0.55; if (d.t >= 1) { if (S.mode === "rain" && S.t < 2.3 && Math.random() < dt * 9) Object.assign(d, { t: 0, x: (Math.random() - 0.5) * 56, y: (Math.random() - 0.5) * 56 }); else if (d.on) { d.e.setAttribute("opacity", 0); d.on = false; } } if (d.t < 1) { d.on = true; set(d.e, { cx: d.x.toFixed(2), cy: d.y.toFixed(2), r: (0.2 + d.t * 1.5).toFixed(2), opacity: (0.85 * (1 - d.t)).toFixed(2) }); } }
    const k = 1 - Math.exp(-dt * 3); S.e = S.e.map((x, i) => x + (S.z[i] - x) * k); if (S.z !== had) lines(); show();
  }

  /* ---------- controls ---------- */
  const hand = (b) => { S.want = b == null ? null : clamp(b, ...ENDS); if (calm && b != null) { go(S.want); lines(); S.e = S.z; show(); } }, hold = (box, where) => { let down = false; const at = (e) => { const b = where(e, box.getBoundingClientRect()); if (b != null) hand(b); };
    box.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || down) at(e); }); box.addEventListener("pointerdown", (e) => { down = true; at(e); }); for (const n of ["pointerup", "pointercancel", "pointerleave"]) box.addEventListener(n, (e) => { down = false; if (n !== "pointerup" || e.pointerType !== "mouse") hand(null); }); };
  hold(svg, (e, r) => G && e.clientX - r.left < G.x1 + 10 ? ENDS[0] + (e.clientX - r.left - G.X(ENDS[0])) / (G.x1 - G.X(ENDS[0])) * (ENDS[1] - ENDS[0]) : null); hold(map, (e, r) => { const a = Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / RAD, b = a < -113 ? a + 360 : a; return b; });
  svg.addEventListener("keydown", (e) => { const d = { ArrowLeft: -STEP, ArrowRight: STEP }[e.key]; if (d) { e.preventDefault(); hand((S.want ?? S.b) + d); } }); svg.addEventListener("blur", () => hand(null));
  const tune = () => { S.noise = +noise.value; noise.style.setProperty("--f", (noise.value - noise.min) / (noise.max - noise.min) * 100 + "%"); out.textContent = S.noise.toFixed(1) + " K"; const e = typical(S.noise); say.textContent = S.noise ? `The typical error is ${e.toFixed(3)} m³/m³. ` + (e > 0.04 ? "That misses the 0.04 that the SMAP satellite was built to reach." : "The SMAP satellite was built to reach 0.04.") : "Without noise the answer is exact. In the field, soil temperature, roughness and plants still add errors."; const z = S.z; got.forEach((q, i) => q && take(i, q.z, q.wet)); S.z = z; if (G) { lines(); show(); } table(); };

  /* ---------- values as a table ---------- */
  const more = document.createElement("details"); more.append(Object.assign(document.createElement("summary"), { textContent: "Values as a table" })); plots.after(more);
  function table() { more.querySelector("table")?.remove(); if (!more.open) return; const t = document.createElement("table"), row = (c, k) => { const r = document.createElement("tr"); for (const v of c) r.append(Object.assign(document.createElement(k), { textContent: v })); t.append(r); }; row(["Azimuth", "Horizontal, K", "Vertical, K", "Found, m³/m³", "True, m³/m³"], "th"); for (let i = 0; i < N; i += 4) { const q = got[i]; if (q) row([(deg(i) + 360) % 360 + "°", q.h.toFixed(1), q.v.toFixed(1), q.m.toFixed(2), (q.wet * REL[i]).toFixed(2)], "td"); } more.append(t); }
  more.addEventListener("toggle", table);

  /* ---------- start ---------- */
  await learn(); noise.addEventListener("input", tune); S.b = calm ? 90 : ENDS[0]; if (calm) for (let i = 0; i < N; i++) take(i); S.e = S.z; tune(); draw(); new ResizeObserver(draw).observe(plots); document.fonts?.ready.then(draw); Object.assign(S, { got, step, signal, search, typical, REL });
  if (calm) return S; let live = false, last = 0, running = false; const frame = (ms) => { if (!live || document.hidden) { running = false; return; } requestAnimationFrame(frame); const dt = clamp((ms - last) / 1000, 0, 0.05); last = ms; if (G) step(dt); }, wake = () => { if (live && !running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => { live = e.isIntersecting; wake(); }).observe(plots.closest("figure")); document.addEventListener("visibilitychange", wake); return S;
}
