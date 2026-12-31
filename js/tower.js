/* The radiometer tower of the Hampyeong site as a 3D model (made from the lab's own dashboard model).
   Sizes in metres: the container from its drawing, the rest measured on photographs of the site. Mast axis at 0, ground at y = 0, bearing b towards (sin b, 0, -cos b).
   tower(THREE) -> { group, base, real, goal, mats, tone, tilt } ; real.pose(bearing, angle) turns the head, angle 0 = straight down, 90 = horizon */
export function tower(T) {
  const B = globalThis.hydroBeam, RAD = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), FONT = 'system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif', scene = new T.Group();

  /* ---------------------------------------------------------------- tools that make the parts */
  const UP = V(0, 1, 0), basis = (x, y, z, p = V(0, 0, 0)) => new T.Matrix4().makeBasis(x, y, z).setPosition(p);
  const brick = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const shape = (pts, holes = []) => { const s = new T.Shape(pts.map((p) => new T.Vector2(...p))); s.holes = holes.map((h) => new T.Path(h.map((p) => new T.Vector2(...p)))); return s; };
  const push = (s, depth) => new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  const tube = (p, q, r, r2 = r, n = 20) => { const d = q.clone().sub(p), l = d.length(); return new T.CylinderGeometry(r2, r, l, n).translate(0, l / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(p.x, p.y, p.z); };
  const bar = (pts, p, q, up = UP) => { const z = q.clone().sub(p), l = z.length(); z.normalize(); const x = up.clone().cross(z).normalize(); return push(shape(pts), l).applyMatrix4(basis(x, z.clone().cross(x), z, p)); };
  const plate = (pts, w, x = 0, holes = []) => push(shape(pts, holes), w).applyMatrix4(basis(V(0, 0, -1), UP, V(1, 0, 0), V(x - w / 2, 0, 0)));
  const deck = (pts, h, y) => push(shape(pts), h).applyMatrix4(basis(V(1, 0, 0), V(0, 0, -1), UP, V(0, y, 0)));
  const spin = (pts, n = 48) => new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), n);
  const sheet = (...quads) => { const v = [], uv = []; for (const [a, b, c, d] of quads) for (const [p, s] of [[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [a, [0, 0]], [c, [1, 1]], [d, [0, 1]]]) { v.push(p.x, p.y, p.z); uv.push(...s); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  const RECT = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const HBEAM = (w, h, s) => { const a = w / 2, b = h / 2, c = s / 2; return [[-a, -b], [a, -b], [a, s - b], [c, s - b], [c, b - s], [a, b - s], [a, b], [-a, b], [-a, b - s], [-c, b - s], [-c, s - b], [-a, s - b]]; };
  const CHANNEL = (w, h, s) => { const a = w / 2, b = h / 2; return [[-a, -b], [a, -b], [a, s - b], [s - a, s - b], [s - a, b - s], [a, b - s], [a, b], [-a, b]]; };
  const parts = {}, add = (where, mat, ...gs) => ((parts[where] ||= {})[mat] ||= []).push(...gs);
  function merge(list) {
    const all = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = all.reduce((s, g) => s + g.attributes.position.count, 0), out = new T.BufferGeometry();
    for (const [k, w] of [["position", 3], ["normal", 3], ["uv", 2]]) { const a = new Float32Array(n * w); let at = 0; for (const g of all) { if (g.attributes[k]) a.set(g.attributes[k].array, at); at += g.attributes.position.count * w; } out.setAttribute(k, new T.BufferAttribute(a, w)); }
    return out;
  }
  const paper = (w, h, draw, repeat) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; if (repeat) x.wrapS = x.wrapT = T.RepeatWrapping; return x; };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------------------------------------------------------------- materials */
  const zinc = paper(256, 256, (g, w, h) => {          // galvanised steel: mottled
    g.fillStyle = "#e9ebec"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 34, a = g.createRadialGradient(x, y, 0, x, y, r), s = rnd() < 0.5 ? "255,255,255" : "176,182,190"; a.addColorStop(0, `rgba(${s},.55)`); a.addColorStop(1, `rgba(${s},0)`); g.fillStyle = a; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  }, true);
  const wash = paper(512, 512, (g, w, h) => {          // paint of the container: darker at the edges, traces of rain
    g.fillStyle = "#f4f4f2"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h * 0.6, l = 60 + rnd() * 300, a = g.createLinearGradient(0, y, 0, y + l); a.addColorStop(0, "rgba(120,118,104,0)"); a.addColorStop(0.3, `rgba(120,118,104,${0.02 + rnd() * 0.05})`); a.addColorStop(1, "rgba(120,118,104,0)"); g.fillStyle = a; g.fillRect(x, y, 2 + rnd() * 9, l); }
    const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, "rgba(70,72,66,.20)"); a.addColorStop(0.1, "rgba(70,72,66,0)"); a.addColorStop(0.86, "rgba(80,68,50,0)"); a.addColorStop(1, "rgba(80,68,50,.38)"); g.fillStyle = a; g.fillRect(0, 0, w, h);
  });
  const std = (color, rough, metal = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more });
  const mats = {
    paint: std("#8d9596", 0.74, 0.05, { map: wash }), frame: std("#8b9394", 0.7, 0.05), door: std("#7f8789", 0.6, 0.05), zinc: std("#d3d7db", 0.5, 0.42, { map: zinc }), galv: std("#a3a9ae", 0.55, 0.38, { map: zinc }),
    beam: std("#8f9898", 0.7, 0.15), alu: std("#ccd3da", 0.38, 0.6), white: std("#ecece7", 0.55), horn: std("#e2e3e1", 0.45, 0, { side: T.FrontSide }), bore: std("#3b4048", 0.6, 0.35, { side: T.DoubleSide }), beige: std("#aeb1a6", 0.62),
    hood: std("#b4bbc5", 0.42, 0.45, { side: T.DoubleSide }), red: std("#6d1b31", 0.42, 0.25), black: std("#15181d", 0.72), rubber: std("#101318", 0.85), yellow: std("#e9a90c", 0.5), pvc: std("#f2f2ef", 0.45), glass: std("#141a20", 0.06, 0.1, { emissive: "#ffd9a0", emissiveIntensity: 0 }),
    wood: std("#8d7f69", 0.9), steel: std("#dfe3e6", 0.2, 1), orange: std("#d9541e", 0.6), sign: std("#ffffff", 0.6), note: std("#ffffff", 0.8),
  };
  mats.sign.map = paper(1024, 420, (g, w, h) => {      // the sign on the container
    g.fillStyle = "#f7f7f5"; g.fillRect(0, 0, w, h); g.textAlign = "left"; g.textBaseline = "middle";
    g.fillStyle = "#c8202f"; g.font = `800 150px ${FONT}`; g.fillText("GIST", 60, 130); g.fillStyle = "#2c3e63"; g.font = `800 96px ${FONT}`; g.fillText("HYDRO AI", 480, 135);
    g.fillStyle = "#4b5563"; g.font = `600 58px ${FONT}`; g.fillText("L-band radiometer", 60, 290); g.fillText("Hampyeong", 60, 360);
  });
  mats.note.map = paper(160, 220, (g, w, h) => { g.fillStyle = "#f3f4f8"; g.fillRect(0, 0, w, h); g.fillStyle = "#2f4f9a"; g.fillRect(28, 20, 104, 16); g.beginPath(); g.arc(56, 60, 13, 0, 7); g.arc(102, 60, 13, 0, 7); g.fill(); g.fillStyle = "#6c7689"; for (let y = 90; y < 196; y += 15) g.fillRect(22, y, 84 + ((y * 7) % 32), 5); });

  const wall = (n) => { const a = [V(-1, 0, 0), V(0, 0, -1), V(1, 0, 0), V(0, 0, 1)][n], b = [V(0, 0, -1), V(1, 0, 0), V(0, 0, 1), V(-1, 0, 0)][n], p = [V(1.5, 0, -1.5), V(1.5, 0, 1.5), V(-1.5, 0, 1.5), V(-1.5, 0, -1.5)][n]; return basis(a, UP, b, p); };
  const wave = (s) => { const k = (((s / 0.272) % 1) + 1) % 1, a = clamp(Math.abs(k * 4 - 2) - 0.5, 0, 1); return -0.014 - 0.036 * a * a * (3 - 2 * a); }, WAVE = 0.272 / 16;
  const ribs = (s0, s1, y0, y1) => { const at = [s0, s1]; for (let k = Math.floor(s0 / WAVE); k * WAVE < s1; k++) if (k * WAVE > s0 + 1e-4 && k * WAVE < s1 - 1e-4) at.push(k * WAVE); at.sort((a, b) => a - b);
    const g = sheet(...at.slice(1).map((s, i) => [V(at[i], y0, wave(at[i])), V(s, y0, wave(s)), V(s, y1, wave(s)), V(at[i], y1, wave(at[i]))])), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), d = (wave(x + 0.004) - wave(x - 0.004)) / 0.008, l = Math.hypot(d, 1); uv.setXY(i, x / 3, p.getY(i) / 2.6); n.setXYZ(i, -d / l, 0, 1 / l); } return g; };
  const on = (n, ...gs) => gs.map((g) => g.applyMatrix4(wall(n)));
  add("base", "paint", ...on(0, ribs(0.16, 0.23, 0.14, 2.51), ribs(0.23, 1.32, 0.14, 1.05), ribs(0.23, 1.32, 2, 2.51), ribs(1.32, 1.65, 0.14, 2.51), ribs(1.65, 2.49, 2.25, 2.51), ribs(2.49, 2.84, 0.14, 2.51)));
  for (const n of [1, 2, 3]) add("base", "paint", ...on(n, ribs(0.16, 2.84, 0.14, 2.51)));
  add("base", "frame", brick(2.9, 0.02, 2.9, 0, 2.55, 0), brick(2.9, 0.1, 2.9, 0, 0.09, 0)); add("base", "paint", ribs(0.09, 2.91, 0.09, 2.91).applyMatrix4(basis(V(1, 0, 0), V(0, 0, -1), UP, V(-1.5, 2.618, 1.5))));
  for (const n of [0, 1, 2, 3]) add("base", "frame", ...on(n, brick(2.7, 0.09, 0.06, 1.5, 2.555, -0.03), brick(2.7, 0.12, 0.06, 1.5, 0.08, -0.03)));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    add("base", "frame", brick(0.16, 2.4, 0.16, x * 1.42, 1.3, z * 1.42)); add("base", "beam", brick(0.18, 0.12, 0.18, x * 1.412, 2.545, z * 1.412), brick(0.18, 0.12, 0.18, x * 1.412, 0.08, z * 1.412));
    for (const y of [2.545, 0.08]) add("base", "black", new T.SphereGeometry(1, 16, 8).scale(0.042, 0.03, 0.006).translate(x * 1.41, y, z * 1.502), new T.SphereGeometry(1, 16, 8).scale(0.006, 0.03, 0.042).translate(x * 1.502, y, z * 1.41));
  }
  for (const n of [0, 2]) for (const s of [0.775, 2.235]) add("base", "black", ...on(n, brick(0.25, 0.11, 0.01, s, 0.075, 0.001)));
  const hole = (x0, x1, y0, y1, w, d, z = 0) => [brick(x1 - x0, w, d, (x0 + x1) / 2, y0 + w / 2, z), brick(x1 - x0, w, d, (x0 + x1) / 2, y1 - w / 2, z), brick(w, y1 - y0, d, x0 + w / 2, (y0 + y1) / 2, z), brick(w, y1 - y0, d, x1 - w / 2, (y0 + y1) / 2, z)];
  add("base", "pvc", ...on(0, ...hole(0.23, 1.32, 1.05, 2, 0.05, 0.08), ...hole(0.27, 0.8, 1.09, 1.96, 0.055, 0.05, 0.005), ...hole(0.75, 1.28, 1.09, 1.96, 0.055, 0.05, -0.012)));
  add("base", "glass", ...on(0, brick(1, 0.88, 0.01, 0.775, 1.525, -0.02)));
  add("base", "galv", ...on(0, brick(1.17, 0.018, 0.018, 0.775, 1.84, 0.055), brick(1.17, 0.018, 0.018, 0.775, 1.24, 0.055), ...[0.4, 0.56, 0.93, 1.1].map((s) => brick(0.012, 0.62, 0.012, s, 1.54, 0.05))));
  add("base", "frame", ...on(0, brick(1.17, 0.02, 0.07, 0.795, 2.03, 0.02), brick(0.94, 0.02, 0.08, 2.06, 2.278, 0.025), ...hole(1.63, 2.51, 0.15, 2.27, 0.025, 0.05, -0.005)));
  add("base", "door", ...on(0, brick(0.835, 2.07, 0.04, 2.07, 1.215, -0.004)));
  add("base", "note", ...on(0, new T.PlaneGeometry(0.2, 0.28).translate(2.07, 1.5, 0.0175)));
  add("base", "steel", ...on(0, new T.SphereGeometry(0.03, 16, 12).translate(1.73, 1.21, 0.06), tube(V(1.73, 1.21, 0.01), V(1.73, 1.21, 0.06), 0.012), tube(V(1.73, 1.21, 0.015), V(1.73, 1.21, 0.022), 0.034)));
  add("base", "black", ...on(0, ...[[1.86, 1.94], [1.95, 0.75], [2.2, 0.95], [2.05, 1.95], [2.25, 1.1], [1.9, 0.98], [2.1, 0.7], [2.2, 1.85]].map(([s, y]) => brick(0.012, 0.012, 0.004, s, y, 0.017))));
  add("base", "sign", ...on(3, new T.PlaneGeometry(2.2, 0.9).translate(1.3, 1.95, 0.004)));

  const ground = (az, r, y) => V(Math.sin(az * RAD) * r, y, -Math.cos(az * RAD) * r);
  for (const a of [43.9, 132.3, 224.3, 312.3]) {
    add("base", "beam", bar(HBEAM(0.12, 0.17, 0.012), ground(a, 1.95, 0.17), ground(a, 3.93, 0.12)));
    add("base", "wood", brick(0.13, 0.07, 0.2).rotateY(-a * RAD).translate(...ground(a, 3.55, 0.03).toArray()), brick(0.12, 0.06, 0.22).rotateY(-a * RAD + 0.4).translate(...ground(a, 2.4, 0.03).toArray()));
  }
  add("base", "zinc", tube(V(0, 2.6, 0), V(0, 5.25, 0), 0.16, 0.16, 40), new T.TorusGeometry(0.161, 0.004, 6, 40).rotateX(Math.PI / 2).translate(0, 4.19, 0), tube(V(0, 2.6, 0), V(0, 2.622, 0), 0.25, 0.25, 40), tube(V(0, 5.225, 0), V(0, 5.262, 0), 0.25, 0.25, 40));
  for (let i = 0; i < 12; i++) {
    const turn = (g) => g.rotateY(i * 30 * RAD); add("base", "zinc", turn(plate([[0.155, 2.62], [0.245, 2.62], [0.235, 2.66], [0.165, 2.92], [0.155, 2.92]], 0.012)), turn(plate([[0.155, 5.225], [0.245, 5.225], [0.235, 5.19], [0.165, 5.02], [0.155, 5.02]], 0.012)));
    add("base", "steel", tube(V(0.225, 2.62, 0), V(0.225, 2.645, 0), 0.013, 0.013, 6).rotateY((i + 0.5) * 30 * RAD));
  }
  add("base", "rubber", new T.TubeGeometry(new T.CatmullRomCurve3([V(0.12, 5.2, -0.13), V(0.02, 4.6, -0.17), V(-0.06, 3.9, -0.165), V(-0.12, 3.2, -0.125), V(-0.2, 2.8, -0.1), V(-0.34, 2.62, -0.06)]), 40, 0.009, 6));
  add("base", "red", tube(V(0, 5.28, 0), V(0, 5.42, 0), 0.262, 0.262, 48), tube(V(0, 5.42, 0), V(0, 5.485, 0), 0.225, 0.225, 48));
  { const p = V(0.13, 5.335, -0.5), q = V(-0.5, 5.325, 0.225), at = (k) => p.clone().lerp(q, k), fin = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const c = [[1, 0], [0, 1], [-1, 0], [0, -1]][i], a = -0.0555 + k * 0.037, e = [a - 0.0095, a + 0.0095]; for (const [x, d] of [[e[0], 0.066], [e[0], 0.079], [e[1], 0.079], [e[1], 0.066]]) fin.push([c[0] * d - c[1] * x, c[1] * d + c[0] * x]); }
    for (const [a, b] of [[0, 0.29], [0.72, 1]]) add("base", "red", bar(fin, at(a), at(b)), bar(RECT(0.15, 0.15), at(a), at(a + 0.012)), bar(RECT(0.15, 0.15), at(b - 0.012), at(b)));
    add("base", "red", tube(at(0.28), at(0.73), 0.062, 0.062, 24), tube(at(0.36), at(0.6), 0.075, 0.075, 24), brick(0.2, 0.12, 0.2).rotateY(0.72).translate(-0.11, 5.345, -0.08)); }
  { const c = (y) => { const k = (y - 2.6) / 2.9; return V(0.694 - 0.28 * k, y, -0.294 + 0.594 * k); }, w = V(-0.613, 0, 0.79), at = (y, s) => c(y).addScaledVector(w, s * 0.25), n = V(-0.79, 0, -0.613);
    for (const s of [-1, 1]) add("base", "galv", bar(CHANNEL(0.045, 0.085, 0.006).map(([x, y]) => [x * s, y]), at(2.6, s), at(5.5, s), n));
    for (let k = 0; k < 11; k++) add("base", "galv", bar(RECT(0.05, 0.03), at(5.19 - 0.262 * k, -1), at(5.19 - 0.262 * k, 1)));
    add("base", "beige", brick(0.3, 0.12, 0.17).rotateY(-0.5).translate(0.33, 5.5, 0.04)); add("base", "galv", brick(0.26, 0.02, 0.2).rotateY(-0.5).translate(0.33, 5.43, 0.04)); }

  const [HF, HY] = B.HUB, PIN = [-1.036, 6.66];
  add("head", "zinc", tube(V(0, 5.485, 0), V(0, 6.765, 0), 0.14, 0.14, 40), tube(V(0, 5.485, 0), V(0, 5.51, 0), 0.215, 0.215, 40));
  for (let i = 0; i < 8; i++) add("head", "galv", plate([[0.135, 6.765], [0.26, 6.765], [0.25, 6.74], [0.15, 6.5], [0.135, 6.5]], 0.012).rotateY((i * 45 + 22) * RAD));
  add("head", "galv", deck([[0.6, 0.39], [-0.6, 0.39], [-0.6, 0.24], [-0.53, 0.24], [-0.53, -0.38], [-0.6, -0.38], [-0.6, -0.55], [-0.38, -0.55], [-0.38, -0.42], [0.38, -0.42], [0.38, -0.55], [0.6, -0.55], [0.6, -0.38], [0.53, -0.38], [0.53, 0.24], [0.6, 0.24]], 0.014, 6.765));
  for (const s of [-1, 1]) {
    add("head", "zinc", bar(CHANNEL(0.05, 0.11, 0.008).map(([x, y]) => [-x * s, y]), V(s * 0.17, 6.715, -0.18), V(s * 0.17, 6.625, 1.26)));
    add("head", "white", bar(RECT(0.05, 0.05), V(s * 0.31, 6.78, 0.25), V(s * 0.31, 7.8, 0.25), V(0, 0, 1)), bar(RECT(0.05, 0.05), V(s * 0.31, 6.78, -0.22), V(s * 0.31, 7.8, -0.22), V(0, 0, 1)), brick(0.05, 0.05, 0.52, s * 0.31, 7.775, 0.015), brick(0.05, 0.05, 0.44, s * 0.31, 7.12, 0.015));
    add("head", "galv", brick(0.03, 0.17, 0.17, s * 0.3, HY, -HF)); add("head", "steel", tube(V(s * 0.27, HY, -HF), V(s * 0.35, HY, -HF), 0.034, 0.034, 24));
  }
  add("head", "white", brick(0.57, 0.05, 0.05, 0, 7.12, -0.22), brick(0.57, 0.05, 0.05, 0, 6.805, -0.22), brick(0.57, 0.05, 0.05, 0, 6.805, 0.25), brick(0.57, 0.05, 0.05, 0, 7.12, 0.25));
  add("head", "zinc", tube(V(0, 5.62, 0.21), V(0, 6.54, 0.81), 0.055, 0.055, 24), brick(0.36, 0.1, 0.012, 0, 6.622, 1.262), brick(0.1, 0.13, 0.1, 0, 5.61, 0.18), brick(0.3, 0.05, 0.12, 0, 6.6, 0.83));
  add("head", "steel", tube(V(-0.23, PIN[1], -PIN[0]), V(0.23, PIN[1], -PIN[0]), 0.026, 0.026, 20));
  add("head", "beige", brick(0.25, 0.83, 0.58, -0.455, 7.385, -0.14), brick(0.012, 0.815, 0.565, -0.584, 7.385, -0.14), brick(0.25, 0.03, 0.32, -0.455, 6.955, -0.12));
  add("head", "black", ...[[7.05, 0.09], [7.38, 0.09], [7.73, 0.09], [7.05, -0.16], [7.73, -0.16], [7.05, -0.38], [7.38, -0.38], [7.73, -0.38]].map(([y, z]) => tube(V(-0.588, y, z), V(-0.596, y, z), 0.009, 0.009, 10)), brick(0.13, 0.012, 0.1, -0.45, 6.936, -0.12), tube(V(-0.47, 6.95, -0.3), V(-0.47, 6.85, -0.3), 0.014));
  add("head", "rubber", new T.TubeGeometry(new T.CatmullRomCurve3([V(-0.47, 6.86, -0.3), V(-0.42, 6.8, -0.28), V(-0.33, 6.84, -0.2), V(-0.2, 6.8, -0.1)]), 20, 0.009, 6), new T.TubeGeometry(new T.CatmullRomCurve3([V(0.1, 6.66, 0.25), V(0.12, 6.25, 0.45), V(0.1, 6.16, 0.62), V(0.1, 6.4, 0.86), V(0.1, 6.62, 0.95)]), 30, 0.007, 6));

  const DROP = B.HORN[1], tip = 1.06, along = (g, u = DROP) => g.rotateX(-Math.PI / 2).translate(0, u, 0);
  add("tilt", "horn", along(spin([[0.125, 0.45], [0.32, tip], [0.326, tip], [0.326, tip - 0.012]], 72)), along(spin([[0.325, tip - 0.012], [0.131, 0.45]].reverse(), 72)));
  add("tilt", "bore", along(spin([[0.318, tip - 0.001], [0.122, 0.45], [0.12, 0.2], [0, 0.2]], 64)));
  add("tilt", "alu", along(spin([[0.125, 0.43], [0.168, 0.43], [0.168, 0.462], [0.125, 0.462]])), along(spin([[0, -0.34], [0.15, -0.34], [0.15, -0.315], [0.125, -0.315], [0.125, 0.43]])));
  for (let i = 0; i < 16; i++) add("tilt", "steel", along(tube(V(0.15, 0.462, 0), V(0.15, 0.472, 0), 0.008, 0.008, 6).rotateY(i * 22.5 * RAD), DROP));
  const slot = (a, u, l, w) => { const d = [-0.427, 0.904], n = [0.904, 0.427], p = []; for (let i = 0; i <= 8; i++) { const k = (i / 8) * Math.PI; p.push([a + d[0] * l / 2 + (n[0] * Math.cos(k) + d[0] * Math.sin(k)) * w / 2, u + d[1] * l / 2 + (n[1] * Math.cos(k) + d[1] * Math.sin(k)) * w / 2]); } for (let i = 0; i <= 8; i++) { const k = (i / 8) * Math.PI; p.push([a - d[0] * l / 2 - (n[0] * Math.cos(k) + d[0] * Math.sin(k)) * w / 2, u - d[1] * l / 2 - (n[1] * Math.cos(k) + d[1] * Math.sin(k)) * w / 2]); } return p; };
  for (const s of [-1, 1]) {
    add("tilt", "galv", plate([[0.27, 0.155], [0.3, 0], [0.45, -0.02], [0.79, 0.1], [0.83, 0.185], [1.02, 0.275], [1.03, 0.485], [0.99, 0.505]], 0.01, s * 0.2, [slot(0.915, 0.365, 0.12, 0.034), slot(0.765, 0.31, 0.1, 0.032), slot(0.735, 0.2, 0.06, 0.03), slot(0.64, 0.25, 0.085, 0.032), slot(0.62, 0.14, 0.07, 0.03), slot(0.515, 0.19, 0.085, 0.032), slot(0.5, 0.07, 0.07, 0.03), slot(0.4, 0.13, 0.08, 0.03)]));
    add("tilt", "galv", plate([[-0.3, -0.24], [0.42, -0.24], [0.43, 0.02], [0.3, 0.16], [-0.3, 0.16]], 0.01, s * 0.2, [[[-0.24, -0.19], [-0.06, -0.19], [-0.17, -0.02], [-0.24, -0.02]], [[0.05, -0.19], [0.2, -0.19], [0.12, -0.08]], [[0.36, -0.18], [0.37, -0.02], [0.24, -0.07]], [[-0.24, 0.05], [-0.15, 0.05], [-0.06, 0.115], [-0.24, 0.115]]]));
    add("tilt", "steel", tube(V(s * 0.19, 0, 0), V(s * 0.28, 0, 0), 0.03, 0.03, 20));
  }
  add("tilt", "alu", tube(V(-0.2, 0.46, -0.98), V(0.2, 0.46, -0.98), 0.014, 0.014, 12), tube(V(-0.2, 0.3, -0.98), V(0.2, 0.3, -0.98), 0.014, 0.014, 12), brick(0.4, 0.03, 0.03, 0, 0.18, -0.26), brick(0.4, 0.03, 0.03, 0, 0.18, 0.24), brick(0.03, 0.03, 0.6, -0.15, 0.2, 0), brick(0.03, 0.03, 0.6, 0.15, 0.2, 0));
  add("tilt", "yellow", brick(0.3, 0.15, 0.48, 0, 0.3, 0.02), brick(0.32, 0.03, 0.5, 0, 0.3, 0.02)); add("tilt", "black", brick(0.2, 0.08, 0.01, 0.02, 0.3, 0.275));
  { const top = [[0.38, 0.5], [-0.35, 0.585]], q = (l, a, u) => V(-l, u, -a), side = (s) => [[q(s * 0.15, ...top[0]), q(s * 0.15, ...top[1]), q(s * 0.24, -0.4, 0.23), q(s * 0.24, 0.38, 0.2)], [q(s * 0.15, ...top[1]), q(s * 0.19, -0.45, 0.41), q(s * 0.24, -0.4, 0.23), q(s * 0.24, -0.4, 0.23)]];
    add("tilt", "hood", sheet([q(0.15, ...top[0]), q(-0.15, ...top[0]), q(-0.15, ...top[1]), q(0.15, ...top[1])], ...side(1), ...side(-1))); }
  add("tilt", "white", bar([[-0.07, -0.075], [0.07, -0.075], [0.07, 0.075], [-0.07, 0.075]], V(0, 0.03, 0.24), V(0, 0.09, 0.4)), bar(RECT(0.09, 0.075), V(0, 0.085, 0.39), V(0, 0.135, 0.545)));
  add("tilt", "black", tube(V(-0.055, 0.135, 0.527), V(0.055, 0.135, 0.527), 0.022, 0.022, 16), brick(0.055, 0.06, 0.09, -0.27, 0.1, -0.43), tube(V(-0.27, 0.1, -0.47), V(-0.27, 0.1, -0.49), 0.02));
  add("tilt", "rubber", new T.TubeGeometry(new T.CatmullRomCurve3([V(-0.05, 0.3, 0.27), V(-0.09, 0.27, 0.4), V(-0.1, 0.1, 0.42), V(-0.06, -0.08, 0.34)]), 20, 0.008, 6)); add("tilt", "orange", new T.TubeGeometry(new T.CatmullRomCurve3([V(0.08, 0.29, 0.27), V(0.12, 0.2, 0.36), V(0.1, -0.1, 0.36), V(0.05, -0.32, 0.1), V(0.02, -0.5, 0)]), 24, 0.009, 6));

  { const g = 0.012, a = 0.06, b = 0.05, prof = [[-a, -b], [-g, -b], [-g, 0.014 - b], [g, 0.014 - b], [g, -b], [a, -b], [a, -g], [a - 0.012, -g], [a - 0.012, g], [a, g], [a, b], [g, b], [g, b - 0.014], [-g, b - 0.014], [-g, b], [-a, b], [-a, g], [0.012 - a, g], [0.012 - a, -g], [-a, -g]];
    add("push", "alu", bar(prof, V(0, -0.77, 0), V(0, 0.735, 0), V(0, 0, 1))); add("push", "black", brick(0.122, 0.018, 0.102, 0, -0.778, 0), brick(0.11, 0.012, 0.09, 0, 0.741, 0), brick(0.02, 0.2, 0.012, 0.045, 0.45, 0.056), brick(0.02, 0.24, 0.012, 0.045, -0.4, 0.056), brick(0.02, 0.14, 0.012, -0.045, -0.35, -0.056)); }
  { const p = [[0, 0]]; for (let i = 0; i <= 26; i++) p.push([i % 2 ? 0.038 : 0.03, i / 26]); add("rod", "rubber", spin([...p, [0, 1]], 28)); }
  add("eye", "steel", tube(V(0, -0.1, 0), V(0, -0.02, 0), 0.018, 0.018, 16), new T.TorusGeometry(0.026, 0.012, 10, 24).rotateY(Math.PI / 2));

  const geo = {}; for (const w in parts) { geo[w] = {}; for (const m in parts[w]) geo[w][m] = merge(parts[w][m]); }
  function rig(mesh) {
    const head = new T.Group(), g = {}; head.rotation.order = "YXZ";
    for (const w of ["head", "tilt", "push", "rod", "eye"]) { g[w] = w === "head" ? head : new T.Group(); for (const m in geo[w]) mesh(g[w], geo[w][m], m); if (w !== "head") head.add(g[w]); }
    g.tilt.position.set(0, HY, -HF); g.push.position.set(0, PIN[1], -PIN[0]);
    return { head, pose(az, el) {
      const s = Math.sin(el * RAD), c = Math.cos(el * RAD), f = HF - 0.527 * s + 0.135 * c, y = HY + 0.527 * c + 0.135 * s, a = Math.atan2(f - PIN[0], y - PIN[1]), l = Math.hypot(f - PIN[0], y - PIN[1]);
      head.rotation.y = -az * RAD; g.tilt.rotation.x = (el - 90) * RAD; g.push.rotation.x = g.rod.rotation.x = g.eye.rotation.x = -a;
      g.rod.position.set(0, PIN[1] + 0.745 * Math.cos(a), -(PIN[0] + 0.745 * Math.sin(a))); g.rod.scale.y = Math.max(0.05, l - 0.745 - 0.09); g.eye.position.set(0, y, -f);
    } };
  }
  const solid = (g, m) => { const x = new T.Mesh(g, mats[m]); x.castShadow = m !== "glass"; x.receiveShadow = true; return x; };
  const base = new T.Group(); base.rotation.y = -1.7 * RAD; for (const m in geo.base) base.add(solid(geo.base[m], m)); scene.add(base);
  const real = rig((to, g, m) => to.add(solid(g, m))); scene.add(real.head);
  const GLASS = { vertexShader: "varying vec3 n, v; void main() { vec4 p = modelViewMatrix*vec4(position, 1.); n = normalMatrix*normal; v = -p.xyz; gl_Position = projectionMatrix*p; }",
    fragmentShader: "uniform vec3 color; uniform float on; varying vec3 n, v; void main() { float f = pow(1. - abs(dot(normalize(n), normalize(v))), 1.6); gl_FragColor = vec4(mix(color, vec3(1.), f*.45), on*(.20 + .62*f));\n#include <colorspace_fragment>\n}" };
  const BACK = { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 16 };
  const tone = { color: { value: new T.Color("#28c8ff") }, on: { value: 0 } }, ghost = new T.ShaderMaterial({ ...GLASS, ...BACK, uniforms: tone, transparent: true, depthWrite: false }), veil = new T.ShaderMaterial({ ...GLASS, ...BACK, uniforms: tone, transparent: true, colorWrite: false });
  const goal = rig((to, g) => { for (const [m, k] of [[veil, 20], [ghost, 21]]) { const x = new T.Mesh(g, m); x.renderOrder = k; to.add(x); } }); goal.head.visible = false; scene.add(goal.head);

  return { group: scene, base, real, goal, mats, tone };
}
