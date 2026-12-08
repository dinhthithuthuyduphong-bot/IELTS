/* =========================================================
   FX3 – hiệu ứng 3D (three.js, WebGL) cho mây / Noel / Tết
   Tất cả mô hình dựng bằng khối hình học (vẽ gốc), có ánh sáng & bóng đổ khối.
   API: FX3.ok, FX3.show(fest, dyn, host), FX3.stop(), FX3.garland(fest) -> dataURL,
        FX3.snap("sleigh") -> dataURL
   ========================================================= */
(function () {
  "use strict";
  const T = window.THREE;
  const FX3 = (window.FX3 = { ok: false });
  if (!T) return;
  try {
    const c = document.createElement("canvas");
    FX3.ok = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) { FX3.ok = false; }
  if (!FX3.ok) return;

  const FOV = 30, CZ = 100;
  const isDark = () => {
    const c = document.documentElement.getAttribute("data-theme");
    return c ? c === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  };
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- vật liệu & khối cơ bản ---------- */
  const matCache = {};
  function M(color, o) {
    o = o || {};
    const k = color + JSON.stringify(o);
    if (matCache[k]) return matCache[k];
    const m = new T.MeshStandardMaterial({
      color, roughness: o.r != null ? o.r : 0.55, metalness: o.m || 0,
      emissive: o.e || 0x000000, emissiveIntensity: o.ei != null ? o.ei : 1,
      transparent: o.op != null, opacity: o.op != null ? o.op : 1,
      side: o.ds ? T.DoubleSide : T.FrontSide, flatShading: !!o.flat,
    });
    return (matCache[k] = m);
  }
  const GOLD = () => M(0xf2b632, { r: 0.28, m: 0.75, e: 0x3a2400, ei: 0.35 });
  const geoCache = {};
  const G = (k, f) => geoCache[k] || (geoCache[k] = f());
  const sph = (r, ws, hs) => G("s" + r + ws, () => new T.SphereGeometry(r, ws || 24, hs || 16));
  function mesh(geo, mat, x, y, z, sx, sy, sz) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (sx != null) m.scale.set(sx, sy != null ? sy : sx, sz != null ? sz : sx);
    return m;
  }
  const ball = (r, mat, x, y, z, sx, sy, sz) => mesh(sph(1), mat, x, y, z, r * (sx || 1), r * (sy || 1), r * (sz || 1));
  function cyl(rt, rb, h, mat, x, y, z, seg) {
    return mesh(G("c" + rt + rb + h + (seg || 20), () => new T.CylinderGeometry(rt, rb, h, seg || 20)), mat, x, y, z);
  }
  function tube(points, r, mat, seg) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(p[0], p[1], p[2] || 0)));
    return new T.Mesh(new T.TubeGeometry(curve, seg || 40, r, 10, false), mat);
  }
  function rot(o, x, y, z) { o.rotation.set(x, y, z); return o; }
  function pivot(x, y, z, child) {
    const g = new T.Group();
    g.position.set(x, y, z || 0);
    if (child) g.add(child);
    return g;
  }
  function spriteTex(stops) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(c);
    return t;
  }

  /* ---------- mây tường vân 3D ---------- */
  /* mây tự nhiên: nhiều "búi" sprite mềm, chồng lên nhau, đỉnh sáng – đáy hơi xám như mây thật */
  const puffTex = [];
  function mkPuff(seed) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    let sd = seed * 9973 + 17;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 12; i++) {
      const a = rnd() * 6.283, d = Math.pow(rnd(), 0.8) * 24, r = 16 + rnd() * 18;
      const cx = 64 + Math.cos(a) * d, cy = 64 + Math.sin(a) * d * 0.7;
      const g = x.createRadialGradient(cx, cy - r * 0.25, 0, cx, cy, r);
      g.addColorStop(0, "rgba(255,255,255,.8)");
      g.addColorStop(0.45, "rgba(255,255,255,.55)");
      g.addColorStop(0.75, "rgba(255,255,255,.18)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    }
    const t = new T.CanvasTexture(c);
    return t;
  }
  function cloud(kind, dark, seed) {
    if (!puffTex.length) for (let i = 0; i < 5; i++) puffTex.push(mkPuff(i + 1));
    const g = new T.Group();
    let sd = ((seed || Math.random() * 1000) * 7919 + 11) | 0;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const top = new T.Color(dark ? 0xa3a9c0 : kind === "tet" ? 0xfff7e8 : 0xffffff);
    const bot = new T.Color(dark ? 0x454a60 : kind === "tet" ? 0xf2e2cc : kind === "noel" ? 0xe2e6ee : 0xe9e6ec);
    const L = 5 + rnd() * 3, N = 48;
    for (let i = 0; i < N; i++) {
      const u = (rnd() + rnd()) - 1, x = u * L, hgt = Math.pow(1 - u * u, 1.3) * (1.4 + rnd() * 1.4);
      const y = -0.2 + Math.pow(rnd(), 1.4) * hgt, z = (rnd() - 0.5) * 2.5;
      const k = Math.min(1, Math.max(0, (y + 0.4) / 2.6));
      const m = new T.SpriteMaterial({ map: puffTex[i % puffTex.length], color: bot.clone().lerp(top, k), transparent: true, depthWrite: false, opacity: (dark ? 0.45 : 0.72) * (0.75 + rnd() * 0.25) });
      m.rotation = rnd() * 6.28;
      const sp = new T.Sprite(m);
      const sz = (2.2 + rnd() * 2.2) * (1 - Math.abs(u) * 0.35);
      sp.scale.set(sz * 1.35, sz * (y < 0.4 ? 0.75 : 1), 1);
      sp.position.set(x, y, z);
      sp.userData.vr = (rnd() - 0.5) * 0.04;
      g.add(sp);
    }
    g.userData.w = 2 * L + 4;
    g.userData.tick = (t, dt) => g.children.forEach((sp) => (sp.material.rotation += sp.userData.vr * (dt || 0)));
    return g;
  }

  /* ---------- tuần lộc ---------- */
  /* tuần lộc chibi: đầu to, mắt to long lanh, má hồng, gạc nâu tròn, chân ngắn (đi về phía -x) */
  function reindeer(red) {
    const g = new T.Group();
    const fur = P(0xb9763a, { roughness: 0.7 }), cream = P(0xf6dcb4, { roughness: 0.8 }), hoof = P(0x4a2c17, { roughness: 0.5 }), ant = P(0x7a4a22, { roughness: 0.6 });
    g.add(ball(1.05, fur, 0.25, 0, 0, 1.3, 0.92, 0.88));
    g.add(ball(0.72, cream, -0.2, -0.28, 0.12, 1.1, 0.82, 0.95));
    [[0.55, 0.62, 0.62], [0.95, 0.42, 0.64], [0.2, 0.74, 0.5], [0.75, 0.78, 0.3], [1.15, 0.6, 0.4]].forEach(([x, y, z]) => [-1, 1].forEach((s) => g.add(ball(0.1, cream, x, y, z * s, 1, 0.7, 0.45))));
    g.add(ball(0.26, cream, 1.55, 0.35, 0, 0.9, 1.2, 0.9));
    const legs = [];
    [[-0.55, 0.45], [-0.45, -0.45], [0.85, 0.45], [0.95, -0.45]].forEach(([x, z], i) => {
      const p = pivot(x, -0.5, z);
      p.add(cyl(0.21, 0.19, 0.7, fur, 0, -0.35, 0, 14));
      p.add(ball(0.24, hoof, 0.02, -0.78, 0, 1.05, 0.6, 1));
      p.userData.ph = (i < 2 ? 0 : Math.PI) + (z > 0 ? 0 : 0.6);
      legs.push(p);
      g.add(p);
    });
    const col = pivot(-0.78, 0.62, 0, rot(mesh(G("rdcol", () => new T.TorusGeometry(0.52, 0.11, 10, 28)), P(0xc62828, { roughness: 0.4 })), Math.PI / 2, 0, 0)); col.rotation.z = -0.6;
    g.add(col);
    const bell = ball(0.2, GOLD(), -1.02, 0.22, 0.12);
    g.add(bell);
    const hd = pivot(-1.05, 1.45, 0);
    const face = new T.Group();
    face.add(ball(1.0, fur, 0, 0, 0, 1.06, 0.96, 0.96));
    face.add(ball(0.5, cream, 0, -0.36, 0.7, 1.25, 0.82, 0.72));
    const nose = ball(red ? 0.22 : 0.17, red ? P(0xff2020, { roughness: 0.25, emissive: 0xff0000, emissiveIntensity: 0.8 }) : P(0x3a2114, { roughness: 0.2 }), 0, -0.18, 1.07, 1.35, 1, 1);
    face.add(nose);
    face.add(ball(0.05, P(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.4 }), -0.07, -0.1, 1.27));
    cuteFace(face, 0.16, 0.82, 1.0, { noMouth: true, eye: 1.3 });
    const sm = mesh(new T.TorusGeometry(0.1, 0.022, 6, 16, Math.PI), P(0x3a2114), 0, -0.5, 1.0); sm.rotation.z = Math.PI; face.add(sm);
    [-1, 1].forEach((s) => {
      const ear = ball(0.3, fur, 0.98 * s, 0.32, -0.05, 1.45, 0.55, 0.5); ear.rotation.z = -0.45 * s; face.add(ear);
      const inr = ball(0.18, P(0xf5b3b0, { roughness: 0.8 }), 1.0 * s, 0.31, 0.06, 1.45, 0.5, 0.35); inr.rotation.z = -0.45 * s; face.add(inr);
      const pts = (a) => a.map(([x, y, z]) => [x * s, y, z]);
      const br = [pts([[0.32, 0.78, -0.12], [0.45, 1.3, -0.15], [0.7, 1.75, -0.2], [0.62, 2.25, -0.2]]), pts([[0.47, 1.32, -0.15], [0.9, 1.55, -0.18], [1.05, 1.9, -0.2]]), pts([[0.66, 1.72, -0.2], [1.12, 1.98, -0.2]]), pts([[0.42, 1.08, -0.14], [0.12, 1.42, -0.14]])];
      br.forEach((b, k) => { face.add(tube(b, k ? 0.09 : 0.12, ant, 16)); const e = b[b.length - 1]; face.add(ball(k ? 0.09 : 0.12, ant, e[0], e[1], e[2])); });
    });
    for (let k = 0; k < 3; k++) face.add(ball(0.16, cream, (k - 1) * 0.16, 0.92, 0.35, 1, 0.8, 1));
    face.rotation.y = -0.55;
    hd.add(face);
    g.add(hd);
    g.userData.y0 = 0;
    g.userData.tick = (t) => {
      legs.forEach((p) => (p.rotation.z = Math.sin(t * 10 + p.userData.ph) * 0.7));
      hd.rotation.z = Math.sin(t * 10) * 0.07;
      bell.position.x = -1.02 + Math.sin(t * 10) * 0.05;
      g.position.y = g.userData.y0 + Math.abs(Math.sin(t * 5)) * 0.35;
      if (red) nose.material.emissiveIntensity = 0.5 + 0.45 * Math.sin(t * 6);
    };
    return g;
  }

  /* ---------- ông già Noel trên xe trượt ---------- */
  function santa() {
    const g = new T.Group();
    const red = M(0xd32f2f, { r: 0.55 }), white = M(0xffffff, { r: 0.9 }), skin = M(0xf5c3a0, { r: 0.7 });
    const body = ball(1.3, red, 0, 0, 0, 1, 1.08, 1);
    g.add(body);
    g.add(cyl(1.31, 1.31, 0.32, M(0x1b1b1b, { r: 0.35 }), 0, -0.25, 0, 28));
    g.add(mesh(G("bk", () => new T.BoxGeometry(0.2, 0.5, 0.55)), GOLD(), -1.3, -0.25, 0));
    const trim = mesh(G("st", () => new T.TorusGeometry(1.15, 0.22, 12, 28)), white, 0, -1.15, 0);
    trim.rotation.x = Math.PI / 2;
    g.add(trim);
    g.add(cyl(0.18, 0.18, 2.3, white, -1.2, 0.2, 0, 10)).children;
    g.children[g.children.length - 1].scale.set(0.6, 0.7, 0.6);
    const head = pivot(-0.15, 1.85, 0);
    head.add(ball(0.78, skin));
    head.add(ball(0.82, white, -0.22, -0.42, 0, 0.92, 1.05, 1));
    [-1, 1].forEach((s) => {
      const mu = mesh(G("mu", () => new T.CapsuleGeometry(0.16, 0.42, 6, 10)), white, -0.75, -0.1, 0.24 * s);
      mu.rotation.set(0.9 * s, 0, 0.2);
      head.add(mu);
      head.add(ball(0.1, M(0x1a1a1a, { r: 0.2 }), -0.7, 0.22, 0.27 * s));
      head.add(rot(mesh(G("brow", () => new T.CapsuleGeometry(0.06, 0.22, 4, 8)), white, -0.72, 0.38, 0.28 * s), Math.PI / 2, 0, 0));
      head.add(ball(0.17, M(0xf29a9a, { r: 0.8 }), -0.6, -0.02, 0.48 * s, 1, 0.8, 1));
    });
    head.add(ball(0.17, M(0xec8b7d, { r: 0.5 }), -0.85, 0.05, 0));
    const hat = pivot(0.05, 0.55, 0);
    hat.add(mesh(G("hat", () => new T.ConeGeometry(0.74, 1.6, 24)), red, 0, 0.75, 0));
    hat.children[0].rotation.z = 0.55;
    hat.children[0].position.x = 0.35;
    hat.add(ball(0.27, white, 0.95, 1.35, 0));
    const brim = mesh(G("brim", () => new T.TorusGeometry(0.74, 0.2, 12, 28)), white, 0, 0, 0);
    brim.rotation.x = Math.PI / 2;
    hat.add(brim);
    head.add(hat);
    g.add(head);
    const arm = pivot(-0.35, 0.75, 1.0);
    arm.add(mesh(G("arm", () => new T.CapsuleGeometry(0.28, 1.0, 6, 12)), red, 0, 0.6, 0));
    arm.add(ball(0.26, M(0x2e7d32, { r: 0.7 }), 0, 1.35, 0));
    g.add(arm);
    const arm2 = pivot(-0.6, 0.4, -0.9);
    arm2.add(mesh(G("arm", () => 0), red, -0.5, 0, 0));
    arm2.children[0].rotation.z = Math.PI / 2;
    arm2.add(ball(0.26, M(0x2e7d32, { r: 0.7 }), -1.15, 0, 0));
    g.add(arm2);
    g.userData.tick = (t) => {
      arm.rotation.z = 0.5 + Math.sin(t * 5) * 0.45;
      arm.rotation.x = -0.25;
      head.rotation.z = Math.sin(t * 2.2) * 0.08;
    };
    return g;
  }
  function sleighBody() {
    const g = new T.Group();
    const shape = new T.Shape();
    shape.moveTo(-2.2, -0.6);
    shape.bezierCurveTo(-3.3, -0.4, -3.6, 1.3, -2.6, 1.7);
    shape.bezierCurveTo(-2.0, 1.9, -1.6, 1.2, -1.2, 0.9);
    shape.lineTo(2.2, 0.9);
    shape.bezierCurveTo(2.6, 1.3, 3.0, 2.8, 3.6, 2.9);
    shape.bezierCurveTo(4.2, 2.9, 4.1, 0.6, 3.6, -0.6);
    shape.lineTo(-2.2, -0.6);
    const geo = new T.ExtrudeGeometry(shape, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.2, bevelSegments: 4, curveSegments: 24 });
    geo.translate(0, 0, -1.2);
    g.add(new T.Mesh(geo, M(0xc4161c, { r: 0.28, m: 0.25 })));
    g.add(tube([[-3.05, 1.6, 1.45], [-2.3, 1.75, 1.45], [-1.2, 1.1, 1.45], [2.2, 1.1, 1.45], [3.1, 2.6, 1.45], [3.7, 3.05, 1.45]], 0.13, GOLD()));
    g.add(tube([[-2.6, 0.2, 1.47], [-1, 0.45, 1.47], [1, 0.0, 1.47], [3.2, 0.45, 1.47]], 0.08, GOLD()));
    [-1, 1].forEach((s) => {
      g.add(tube([[-3.6, -0.3, 1.0 * s], [-3.9, -1.1, 1.0 * s], [-3.2, -1.55, 1.0 * s], [0, -1.55, 1.0 * s], [3.8, -1.55, 1.0 * s], [4.4, -1.2, 1.0 * s]], 0.15, GOLD(), 50));
      [-2, 0.5, 3].forEach((x) => g.add(cyl(0.1, 0.1, 0.95, GOLD(), x, -1.1, 1.0 * s, 10)));
    });
    return g;
  }
  function giftSack() {
    const g = new T.Group();
    g.add(ball(1.35, M(0x8a5a2e, { r: 0.95 }), 0, 0, 0, 1, 1.15, 1));
    const tie = mesh(G("tie", () => new T.TorusGeometry(0.55, 0.12, 8, 20)), M(0xd4a017, { r: 0.6 }), 0, 1.3, 0);
    tie.rotation.x = Math.PI / 2;
    g.add(tie);
    const box = (s, col, rib, x, y, z, ry) => {
      const b = pivot(x, y, z);
      b.add(mesh(G("bx", () => new T.BoxGeometry(1, 1, 1)), M(col, { r: 0.45 }), 0, 0, 0, s));
      b.add(mesh(G("bx", () => 0), M(rib, { r: 0.3, m: 0.3 }), 0, 0, 0, s * 1.02, s * 1.02, s * 0.22));
      b.add(mesh(G("bx", () => 0), M(rib, { r: 0.3, m: 0.3 }), 0, 0, 0, s * 0.22, s * 1.02, s * 1.02));
      b.add(ball(s * 0.18, M(rib, { r: 0.3 }), 0, s * 0.55, 0, 1.4, 0.8, 1.4));
      b.rotation.y = ry;
      g.add(b);
    };
    box(0.95, 0x2e8b57, 0xffd54a, -0.5, 1.75, 0.3, 0.4);
    box(0.75, 0x2f6fd8, 0xe53935, 0.55, 1.65, -0.35, -0.3);
    box(0.6, 0xf2f2f2, 0xd32f2f, 0.1, 2.35, 0.5, 0.8);
    return g;
  }
  function sleighTeam() {
    const g = new T.Group();
    const s = sleighBody();
    g.add(s);
    const sa = santa();
    sa.position.set(0.7, 2.5, 0);
    sa.scale.setScalar(1.35);
    sa.rotation.y = 0.75;
    g.add(sa);
    const sack = giftSack();
    sack.position.set(3.2, 2.6, -0.4);
    g.add(sack);
    const deer = [];
    [[-6.6, 0], [-11.4, 0], [-16.2, 1]].forEach(([x, red], i) => {
      const d = reindeer(!!red);
      d.scale.setScalar(1.45);
      d.position.set(x, 0.15 + i * 0.3, i % 2 ? -0.45 : 0.45);
      d.userData.y0 = d.position.y;
      d.userData.off = i * 0.7;
      deer.push(d);
      g.add(d);
    });
    const rein = M(0xe0a526, { r: 0.3, m: 0.6 });
    const chest = (d) => [d.position.x - 0.9 * 1.45, d.position.y + 0.65 * 1.45, d.position.z];
    const rp = [[-3.4, 0.7, 0.2], ...deer.map(chest)];
    for (let i = 0; i < rp.length - 1; i++) { const a = rp[i], b = rp[i + 1]; g.add(tube([a, [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.35, (a[2] + b[2]) / 2], [b[0] + 1.2, b[1] + 0.1, b[2]], b], 0.06, rein, 20)); }
    g.add(tube([[0.2, 2.3, -0.9], [-3, 2.0, 0], rp[1]], 0.04, rein));
    g.userData.tick = (t) => {
      deer.forEach((d) => d.userData.tick(t + d.userData.off));
      sa.userData.tick(t);
      s.position.y = Math.sin(t * 5.5) * 0.12;
    };
    g.userData.w = 21;
    return g;
  }

  /* ---------- Noel tĩnh: cây thông & người tuyết ---------- */
  function xmasTree() {
    const g = new T.Group();
    const green = M(0x1f7a3a, { r: 0.7 }), green2 = M(0x2b9a4b, { r: 0.7 });
    g.add(cyl(0.6, 0.75, 1.6, M(0x6b4320, { r: 0.9 }), 0, 0.8, 0));
    [[4.2, 3.2, 3.1], [3.4, 3.0, 5.2], [2.5, 2.7, 7.1], [1.6, 2.3, 8.8]].forEach(([r, h, y], i) =>
      g.add(mesh(G("tc" + i, () => new T.ConeGeometry(r, h, 28)), i % 2 ? green2 : green, 0, y, 0)));
    const cols = [0xe53935, 0xfdd835, 0x1e88e5, 0xffffff, 0xff7043, 0xab47bc];
    for (let i = 0; i < 22; i++) {
      const lvl = i % 4, a = i * 2.39 + lvl, y = [2.2, 4.3, 6.3, 8.1][lvl] + (Math.random() - 0.5) * 0.6;
      const r = [3.3, 2.6, 1.8, 1.0][lvl] * (0.82 + Math.random() * 0.15);
      g.add(ball(0.26, M(cols[i % cols.length], { r: 0.15, m: 0.55 }), Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const star = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.45 : 1.05, a = Math.PI / 2 + (i * Math.PI) / 5;
      i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const sg = new T.ExtrudeGeometry(star, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 });
    sg.translate(0, 0, -0.17);
    g.add(mesh(sg, M(0xffd23f, { r: 0.25, m: 0.6, e: 0x664400, ei: 0.6 }), 0, 10.6, 0));
    g.rotation.y = 0.3;
    return g;
  }
  function snowman() {
    const g = new T.Group();
    const snow = M(0xfbfdff, { r: 0.85, e: 0x1a2a3a, ei: 0.2 });
    g.add(ball(2.3, snow, 0, 2.2, 0));
    g.add(ball(1.65, snow, 0, 5.2, 0));
    g.add(ball(1.15, snow, 0, 7.4, 0));
    const coal = M(0x1a1a1a, { r: 0.4 });
    [-1, 1].forEach((s) => g.add(ball(0.13, coal, 0.4 * s, 7.7, 1.05)));
    for (let i = 0; i < 5; i++) g.add(ball(0.08, coal, (i - 2) * 0.22, 7.05 - Math.abs(i - 2) * -0.06 - (2 - Math.abs(i - 2)) * 0.06, 1.08));
    [5.6, 4.6, 3.0].forEach((y, i) => g.add(ball(0.16, coal, 0, y, [1.6, 1.62, 2.25][i])));
    const nose = mesh(G("nose", () => new T.ConeGeometry(0.16, 1.1, 14)), M(0xff8a1f, { r: 0.5 }), 0, 7.35, 1.5);
    nose.rotation.x = Math.PI / 2;
    g.add(nose);
    const sc = mesh(G("sc", () => new T.TorusGeometry(1.15, 0.3, 12, 28)), M(0xd32f2f, { r: 0.8 }), 0, 6.4, 0);
    sc.rotation.x = Math.PI / 2;
    g.add(sc);
    const tail = mesh(G("bx", () => new T.BoxGeometry(1, 1, 1)), M(0xd32f2f, { r: 0.8 }), 0.7, 5.6, 1.0, 0.45, 1.3, 0.2);
    tail.rotation.z = 0.2;
    g.add(tail);
    g.add(cyl(1.3, 1.3, 0.12, M(0x222222, { r: 0.4 }), 0, 8.35, 0, 28));
    g.add(cyl(0.85, 0.85, 1.3, M(0x222222, { r: 0.4 }), 0, 9.05, 0, 28));
    g.add(cyl(0.87, 0.87, 0.25, M(0xd32f2f, { r: 0.5 }), 0, 8.6, 0, 28));
    const stick = M(0x6b4320, { r: 0.9 });
    g.add(tube([[1.5, 5.4, 0], [2.8, 6.4, 0.2], [3.6, 7.3, 0]], 0.1, stick, 10));
    g.add(tube([[-1.5, 5.4, 0], [-2.8, 6.0, 0.2], [-3.7, 6.2, 0]], 0.1, stick, 10));
    g.rotation.y = -0.3;
    return g;
  }

  /* ---------- Tết: hoa mai/đào, lì xì ---------- */
  function flower(col, center) {
    const g = new T.Group();
    const pm = M(col, { r: 0.55, ds: true });
    for (let i = 0; i < 5; i++) {
      const p = pivot(0, 0, 0);
      const m = ball(1, pm, 0, 0.8, 0, 0.5, 0.82, 0.16);
      m.rotation.x = 0.35;
      p.add(m);
      p.rotation.z = (i * Math.PI * 2) / 5;
      g.add(p);
    }
    g.add(ball(0.32, M(center, { r: 0.5 }), 0, 0, 0.15));
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      g.add(ball(0.07, M(0xffe08a, { r: 0.4 }), Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.35));
    }
    return g;
  }
  function lixi() {
    const g = new T.Group();
    g.add(mesh(G("bx", () => new T.BoxGeometry(1, 1, 1)), M(0xd61f1f, { r: 0.35, m: 0.1 }), 0, 0, 0, 1.3, 1.9, 0.08));
    g.add(mesh(G("bx", () => 0), GOLD(), 0, 0.72, 0, 1.32, 0.3, 0.1));
    g.add(rot(mesh(G("lxc", () => new T.CylinderGeometry(0.32, 0.32, 0.12, 24)), GOLD(), 0, 0.05, 0.06), Math.PI / 2, 0, 0));
    return g;
  }
  function maiBranch() {
    const g = new T.Group();
    const bark = M(0x5b3a1e, { r: 0.95 });
    g.add(tube([[0, 0, 0], [5, 2.5, 0.5], [10, 5.5, 0], [16, 8, -0.5], [21, 10, 0]], 0.45, bark, 40));
    g.add(tube([[9, 5, 0], [10.5, 8.5, 0.6], [13, 12, 0]], 0.28, bark, 20));
    g.add(tube([[15, 7.7, -0.4], [18.5, 7, 0.4], [21, 6, 0]], 0.22, bark, 16));
    [[4, 2.3], [7.5, 4.3], [10.6, 8.8], [12.8, 11.8], [14.5, 7.2], [18, 9.3], [20.8, 10.3], [19, 6.8], [2, 1.4], [16.5, 8.4]].forEach(([x, y], i) => {
      const f = flower(i % 4 === 3 ? 0xff9fb8 : 0xffd23f, 0xe07b00);
      f.position.set(x, y + 0.6, 0.8);
      f.scale.setScalar(0.85 + (i % 3) * 0.12);
      f.rotation.set(0.2 * (i % 2 ? 1 : -1), 0.3, i);
      g.add(f);
    });
    [[6, 3.4], [13.5, 10], [17, 9.5]].forEach(([x, y]) => g.add(ball(0.3, M(0x8bc34a, { r: 0.6 }), x, y + 0.4, 0.5, 1, 1.6, 1)));
    return g;
  }
  function phao(glow) {
    const g = new T.Group();
    const red = M(0xd62424, { r: 0.3, m: 0.1 }), gold = GOLD();
    g.add(mesh(G("bx", () => new T.BoxGeometry(1, 1, 1)), M(0xc81d1d, { r: 0.35 }), 0, 0, 0, 2.6, 1.6, 0.4));
    g.add(mesh(G("bx", () => 0), gold, 0, 0, -0.05, 2.9, 1.9, 0.3));
    g.add(mesh(G("fu", () => new T.TorusGeometry(0.5, 0.09, 8, 24)), gold, 0, 0, 0.25));
    g.add(cyl(0.05, 0.05, 15, M(0x8e1010, { r: 0.6 }), 0, -8.2, 0, 8));
    for (let i = 0; i < 16; i++) {
      const p = pivot(0, -1.6 - i * 0.92, 0);
      const c = pivot(0, 0, 0);
      c.add(cyl(0.3, 0.3, 1.15, red, 0, 0, 0, 16));
      c.add(cyl(0.31, 0.31, 0.22, gold, 0, 0.5, 0, 16));
      c.add(cyl(0.31, 0.31, 0.12, gold, 0, -0.45, 0, 16));
      c.position.x = i % 2 ? 0.55 : -0.55;
      c.rotation.z = i % 2 ? -1.05 : 1.05;
      c.rotation.y = (i % 4) * 0.5;
      p.add(c);
      g.add(p);
    }
    const spark = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffc23a, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    spark.position.y = -16.6;
    spark.scale.set(2.6, 2.6, 1);
    g.add(spark);
    const light = new T.PointLight(0xffa020, 0.8, 9);
    light.position.set(0, -16.4, 1.5);
    g.add(light);
    g.userData.tick = (t, ph) => {
      g.rotation.z = Math.sin(t * 2.4 + (ph || 0)) * 0.06;
      const f = 0.6 + Math.random() * 0.8;
      spark.scale.set(2.2 * f + 0.6, 2.2 * f + 0.6, 1);
      spark.material.rotation = t * 7;
      light.intensity = 0.4 + f * 0.8;
    };
    return g;
  }

  /* ---------- Tết: đội múa lân + ông Địa ---------- */
  function lionHead() {
    const g = new T.Group();
    const red = M(0xd7262b, { r: 0.35, m: 0.1 }), gold = GOLD(), white = M(0xffffff, { r: 0.95 }), black = M(0x141414, { r: 0.2 });
    g.add(ball(2.2, red, 0, 0, 0, 1.1, 1, 1.08));
    g.add(ball(1.0, M(0xf6c445, { r: 0.35, m: 0.4 }), 0.9, 1.75, 0, 1.1, 0.5, 1.2));
    [-1, 1].forEach((s) => {
      const eye = pivot(1.75, 0.65, 0.82 * s);
      eye.add(ball(0.66, white));
      eye.add(ball(0.34, black, 0.42, 0, 0.1 * s));
      eye.add(ball(0.11, white, 0.7, 0.12, 0.12 * s));
      const lid = ball(0.7, gold, -0.12, 0.42, 0, 0.9, 0.38, 1);
      eye.add(lid);
      eye.userData.lid = lid;
      g.add(eye);
      const brow = mesh(G("brow2", () => new T.CapsuleGeometry(0.28, 1.0, 6, 12)), white, 1.7, 1.45, 0.85 * s);
      brow.rotation.set(Math.PI / 2, 0, 0.25);
      g.add(brow);
      const ear = mesh(G("lear", () => new T.ConeGeometry(0.55, 1.5, 16)), red, -0.4, 1.95, 1.35 * s);
      ear.rotation.set(0.6 * s, 0, 0.3);
      g.add(ear);
      g.add(ball(0.3, gold, -0.5, 2.6, 1.75 * s));
      for (let i = 0; i < 7; i++) {
        const a = -1.2 + i * 0.4;
        g.add(ball(0.42, white, -0.6 + Math.sin(a) * 0.4, Math.sin(a) * 1.8, (2.15 + Math.cos(a) * 0.1) * s));
      }
    });
    const mirror = cyl(0.42, 0.42, 0.18, M(0xbfe6ff, { r: 0.05, m: 0.95, e: 0x224466, ei: 0.4 }), 2.05, 1.75, 0, 24);
    mirror.rotation.z = Math.PI / 2 - 0.5;
    g.add(mirror);
    g.add(rot(mesh(G("mr", () => new T.TorusGeometry(0.44, 0.08, 8, 24)), gold, 2.07, 1.76, 0), 0, Math.PI / 2, 0.5));
    const horn = mesh(G("horn", () => new T.ConeGeometry(0.35, 1.3, 16)), gold, 1.0, 2.55, 0);
    horn.rotation.z = -0.4;
    g.add(horn);
    g.add(ball(0.58, gold, 2.4, -0.15, 0, 1, 0.8, 1));
    [-1, 1].forEach((s) => g.add(ball(0.17, M(0x8a1c1c, { r: 0.5 }), 2.85, -0.15, 0.25 * s)));
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 8;
      g.add(ball(0.32, white, 2.05 + Math.cos(a) * 0.15, -0.55, Math.sin(a) * 1.55));
    }
    const jaw = pivot(0.5, -0.9, 0);
    jaw.add(ball(1.4, M(0x8a1c1c, { r: 0.5 }), 1.1, -0.2, 0, 1.15, 0.45, 1.05));
    for (let i = 0; i < 7; i++) {
      const a = -1.3 + i * 0.43;
      const th = mesh(G("teeth", () => new T.ConeGeometry(0.13, 0.35, 8)), white, 1.1 + Math.cos(a) * 1.35, 0.25, Math.sin(a) * 1.2);
      jaw.add(th);
    }
    for (let i = 0; i < 9; i++) {
      const a = -1.4 + i * 0.35;
      jaw.add(ball(0.42, white, 1.0 + Math.cos(a) * 1.25, -0.8, Math.sin(a) * 1.3));
    }
    g.add(jaw);
    for (let i = 0; i < 8; i++) {
      const a = (i / 7) * Math.PI - Math.PI / 2;
      g.add(ball(0.18, gold, 0.4 + Math.cos(a) * 0.1, 2.2 * Math.cos(a) * 0.95, 2.25 * Math.sin(a)));
    }
    g.userData.tick = (t) => {
      jaw.rotation.z = -0.15 - (Math.sin(t * 6) * 0.5 + 0.5) * 0.35;
      g.children.forEach((c) => { if (c.userData.lid) c.userData.lid.position.y = Math.sin(t * 0.9) > 0.97 ? -0.25 : 0.12; });
    };
    return g;
  }
  /* lân múa truyền thống: đầu đỏ viền vàng, sừng xanh ngọc, tiền vàng hai bên, mắt to mí vàng, miệng há ngậm câu đối "chúc mừng năm mới",
     thân vải đỏ hoa văn mây + dải viền vàng gợn sóng, hai cặp chân người múa giày xanh, đuôi bông xanh ngọc (đi về phía +x) */
  let clothT = null;
  function clothTex() {
    if (clothT) return clothT;
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    x.fillStyle = "#c62828"; x.fillRect(0, 0, 256, 256); x.strokeStyle = "#9e1b1b"; x.lineWidth = 5; x.lineCap = "round";
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { const cx = q * 64 + (r % 2 ? 32 : 0), cy = r * 64 + 32; x.beginPath(); x.arc(cx - 9, cy, 9, Math.PI, 0); x.arc(cx + 9, cy, 9, Math.PI, 0); x.moveTo(cx - 24, cy + 9); x.quadraticCurveTo(cx, cy + 2, cx + 24, cy + 9); x.stroke(); x.beginPath(); x.arc(cx - 9, cy, 3.5, 0, Math.PI * 2); x.arc(cx + 9, cy, 3.5, 0, Math.PI * 2); x.stroke(); }
    clothT = new T.CanvasTexture(c); clothT.wrapS = clothT.wrapT = T.RepeatWrapping; clothT.repeat.set(4, 2);
    return clothT;
  }
  function couplet() {
    const c = document.createElement("canvas"); c.width = 128; c.height = 256; const x = c.getContext("2d");
    x.fillStyle = "#d32f2f"; x.fillRect(0, 0, 128, 256); x.strokeStyle = "#ffd54a"; x.lineWidth = 6; x.strokeRect(6, 6, 116, 244);
    x.fillStyle = "#ffd54a"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "italic bold 30px Georgia, serif";
    ["chúc", "mừng", "năm", "mới"].forEach((t, k) => x.fillText(t, 64, 46 + k * 54));
    return new T.Mesh(new T.PlaneGeometry(0.85, 1.7), new T.MeshStandardMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide, roughness: 0.7 }));
  }
  function lionDance() {
    const g = new T.Group();
    const red = P(0xc62828, { roughness: 0.5 }), dred = P(0x8e1414, { roughness: 0.6 }), yel = P(0xf6c042, { roughness: 0.35, metalness: 0.35 }), gold = GOLD();
    const wh = P(0xfffaf0, { roughness: 0.9 }), teal = P(0x8fd3c7, { roughness: 0.45 }), tealD = P(0x2f6f66, { roughness: 0.5 }), blk = P(0x141414, { roughness: 0.2 });
    /* thân vải: gù cao ở vai, thấp dần về đuôi, vạt vải buông xuống che đùi người múa */
    const BX0 = -6.6, BX1 = 1.2, N = 48, Mr = 40;
    const cy = (u) => 4.55 - u * 0.9, ryT = (u) => 1.75 - u * 0.25, ryB = (u) => 2.55 - u * 0.25, RZ = 1.65;
    const tap = (u) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 6)), 1 / 6);
    const bodyPt = (u, th) => { const x = BX1 + (BX0 - BX1) * u, k = Math.max(0.02, tap(u)), c = Math.cos(th); return [x, cy(u) + (c > 0 ? ryT(u) : ryB(u)) * c * k, RZ * Math.sin(th) * k]; };
    const pos = [], uv = [], idx = [];
    for (let a = 0; a <= N; a++) for (let b = 0; b <= Mr; b++) { const u = a / N, th = (b / Mr) * Math.PI * 2; pos.push(...bodyPt(u, th)); uv.push(u, b / Mr); }
    for (let a = 0; a < N; a++) for (let b = 0; b < Mr; b++) { const p0 = a * (Mr + 1) + b, p1 = p0 + Mr + 1; idx.push(p0, p1, p0 + 1, p1, p1 + 1, p0 + 1); }
    const bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); bg.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); bg.computeVertexNormals();
    const body = new T.Group(); body.add(new T.Mesh(bg, new T.MeshStandardMaterial({ color: 0xffffff, map: clothTex(), roughness: 0.75, side: T.DoubleSide })));
    [[0.75, 0.09], [1.2, 0.09], [1.65, 0.09], [2.15, 0.1], [2.75, 0.17]].forEach(([th0, r], k) => [-1, 1].forEach((sd) => {
      const pts = []; for (let n = 0; n <= 50; n++) { const u = 0.06 + (n / 50) * 0.86; const q = bodyPt(u, th0 + Math.sin(u * 22 + k) * 0.09); pts.push([q[0], q[1], (q[2] + 0.05) * sd]); }
      body.add(tube(pts, r, yel, 100));
    }));
    g.add(body);
    /* đuôi */
    const tail = pivot(BX0 - 0.7, 4.6, 0);
    tail.add(tube([[1.0, -0.6, 0], [0.4, -0.2, 0], [0.1, 0.5, 0], [0.3, 1.0, 0]], 0.13, yel, 16));
    for (let k = 0; k < 7; k++) tail.add(ball(0.28, teal, 0.3 + Math.cos(k) * 0.3, 1.35 + Math.sin(k * 1.7) * 0.3, Math.sin(k * 2.3) * 0.3));
    g.add(tail);
    /* chân người múa */
    const legs = [];
    [[0.3, 0.6], [-0.1, -0.6], [-5.0, 0.6], [-5.4, -0.6]].forEach(([x, z], i) => {
      const p = pivot(x, 2.35, z);
      p.add(cyl(0.46, 0.36, 1.9, red, 0, -0.95, 0, 14));
      p.add(mesh(G("lgr", () => new T.TorusGeometry(0.32, 0.07, 8, 20)), yel, 0, -1.55, 0, 1, 1, 1)); p.children[p.children.length - 1].rotation.x = Math.PI / 2;
      p.add(ball(0.42, tealD, 0.28, -2.12, 0, 1.35, 0.5, 0.85));
      p.add(ball(0.2, wh, 0.05, -1.85, 0, 1.6, 0.5, 1.6));
      p.userData.ph = (i % 2 ? Math.PI : 0);
      legs.push(p);
      g.add(p);
    });
    /* đầu */
    const hp = pivot(2.2, 5.6, 0);
    const hd = new T.Group();
    hd.add(ball(1.6, red, 0, 0, 0, 1.05, 1.0, 0.9));
    const rim = mesh(G("lrim", () => new T.TorusGeometry(1.55, 0.2, 10, 40)), yel, 0, 0.05, 0.55); rim.scale.set(1.08, 1, 0.8); hd.add(rim);
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; hd.add(ball(0.17, yel, Math.cos(a) * 1.72, 0.05 + Math.sin(a) * 1.6, 0.5)); }
    /* mũ trán + sừng */
    hd.add(mesh(G("lhat", () => new T.BoxGeometry(1.5, 1.1, 1.2)), red, 0, 1.6, -0.15));
    hd.add(mesh(G("lhat2", () => new T.BoxGeometry(1.6, 0.18, 1.3)), yel, 0, 1.08, -0.15));
    hd.add(mesh(G("lhat3", () => new T.BoxGeometry(1.6, 0.14, 1.3)), yel, 0, 2.15, -0.15));
    const horn = mesh(G("lhorn", () => new T.ConeGeometry(0.32, 1.1, 18)), teal, 0, 1.85, 0.55); horn.rotation.x = 0.35; hd.add(horn);
    for (let k = 0; k < 3; k++) { const r2 = mesh(G("lhr" + k, () => new T.TorusGeometry(0.27 - k * 0.07, 0.035, 6, 18)), tealD, 0, 1.55 + k * 0.25, 0.5 + k * 0.08); r2.rotation.x = Math.PI / 2 + 0.35; hd.add(r2); }
    /* xoắn vàng trên trán */
    [-1, 1].forEach((sd) => { const sw = mesh(G("lsw2", () => new T.TorusGeometry(0.22, 0.06, 8, 22, Math.PI * 1.6)), yel, 0.32 * sd, 1.05, 1.15); sw.rotation.y = sd > 0 ? 0 : Math.PI; hd.add(sw); });
    /* râu tiền vàng */
    [-1, 1].forEach((sd) => {
      hd.add(tube([[0.7 * sd, 1.9, -0.2], [1.3 * sd, 2.3, -0.1], [1.75 * sd, 2.25, 0]], 0.04, dred, 12));
      const coin = pivot(1.85 * sd, 2.2, 0.05);
      coin.add(rot(cyl(0.34, 0.34, 0.08, gold, 0, 0, 0, 28), Math.PI / 2, 0, 0));
      coin.add(mesh(G("chole", () => new T.BoxGeometry(0.17, 0.17, 0.1)), dred, 0, 0, 0));
      hd.add(coin);
    });
    /* tai */
    [-1, 1].forEach((sd) => {
      const ear = ball(0.6, wh, 1.75 * sd, 0.75, -0.2, 0.55, 1.0, 0.35); ear.rotation.z = -0.5 * sd; hd.add(ear);
      const ei = ball(0.38, red, 1.8 * sd, 0.72, -0.08, 0.5, 0.9, 0.3); ei.rotation.z = -0.5 * sd; hd.add(ei);
    });
    /* mắt */
    const lids = [];
    [-1, 1].forEach((sd) => {
      const e = pivot(0.62 * sd, 0.45, 1.05);
      e.add(ball(0.55, teal, 0, 0, -0.08, 1, 1, 0.6));
      e.add(ball(0.47, wh, 0, 0, 0.05, 1, 1.05, 0.7));
      e.add(ball(0.27, blk, 0.04 * sd, -0.06, 0.29, 1, 1.1, 0.5));
      e.add(ball(0.04, P(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5 }), -0.08, -0.16, 0.42));
      e.add(ball(0.08, P(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5 }), 0.1, 0.08, 0.38));
      const lid = ball(0.5, yel, 0, 0.42, 0.0, 1.1, 0.32, 0.75); e.add(lid); lids.push(lid);
      for (let k = 0; k < 4; k++) e.add(ball(0.15, wh, (-0.35 + k * 0.23), 0.68 + Math.sin(k) * 0.05, 0.0));
      hd.add(e);
    });
    /* mũi xanh ngọc */
    hd.add(ball(0.55, teal, 0, -0.15, 1.35, 1.55, 0.75, 0.75));
    [-1, 1].forEach((sd) => hd.add(ball(0.12, tealD, 0.35 * sd, -0.2, 1.85, 1.2, 0.8, 0.5)));
    /* hàm trên + răng */
    hd.add(ball(1.0, red, 0, -0.62, 1.0, 1.25, 0.35, 0.8));
    for (let k = 0; k < 9; k++) { const a = -1.15 + k * 0.29; const th = mesh(G("ltt", () => new T.ConeGeometry(0.1, 0.28, 8)), wh, Math.sin(a) * 1.05, -0.88, 1.0 + Math.cos(a) * 0.62); th.rotation.x = Math.PI; hd.add(th); }
    hd.add(ball(0.95, dred, 0, -1.0, 0.85, 1.2, 0.5, 0.75));
    /* hàm dưới */
    const jaw = pivot(0, -1.0, 0.4);
    jaw.add(ball(0.95, red, 0, -0.35, 0.55, 1.2, 0.35, 0.85));
    for (let k = 0; k < 9; k++) { const a = -1.15 + k * 0.29; jaw.add(mesh(G("ltt", () => 0), wh, Math.sin(a) * 1.0, -0.1, 0.55 + Math.cos(a) * 0.62)); }
    for (let k = 0; k < 9; k++) { const a = -1.3 + k * 0.33; jaw.add(ball(0.24, wh, Math.sin(a) * 1.05, -0.6, 0.5 + Math.cos(a) * 0.65)); }
    const cp = couplet(); cp.position.set(0.05, -0.95, 1.42); cp.rotation.x = -0.1; jaw.add(cp);
    hd.add(jaw);
    hd.rotation.y = 0.32;
    hd.scale.setScalar(1.45);
    hp.add(hd);
    g.add(hp);
    g.userData.tick = (t) => {
      const b = Math.abs(Math.sin(t * 5));
      g.position.y = (g.userData.y0 || 0) + b * 0.25;
      hp.position.y = 5.6 + b * 0.45;
      hp.rotation.z = Math.sin(t * 2.6) * 0.14;
      hp.rotation.y = Math.sin(t * 1.7) * 0.18;
      jaw.rotation.x = 0.05 + (Math.sin(t * 6) * 0.5 + 0.5) * 0.18;
      lids.forEach((l) => (l.position.y = Math.sin(t * 0.9) > 0.96 ? 0.05 : 0.42));
      body.position.y = Math.sin(t * 5 - 1) * 0.12;
      body.rotation.z = Math.sin(t * 5) * 0.02;
      tail.rotation.z = Math.sin(t * 8) * 0.35;
      legs.forEach((p) => (p.rotation.z = Math.sin(t * 10 + p.userData.ph) * 0.4));
    };
    g.userData.w = 12;
    return g;
  }
  function ongDia() {
    const g = new T.Group();
    const skin = M(0xf8cfaa, { r: 0.65 }), robe = M(0xf0b43c, { r: 0.5, m: 0.1 }), black = M(0x161616, { r: 0.4 });
    const legs = [];
    [-0.8, 0.8].forEach((x, i) => {
      const p = pivot(x, 1.9, 0);
      p.add(cyl(0.45, 0.4, 1.6, M(0x3b2a1a, { r: 0.8 }), 0, -0.8, 0, 12));
      p.add(mesh(G("bx", () => new T.BoxGeometry(1, 1, 1)), black, 0, -1.65, 0.25, 0.75, 0.32, 1.0));
      p.userData.ph = i ? Math.PI : 0;
      legs.push(p);
      g.add(p);
    });
    const torso = pivot(0, 0, 0);
    torso.add(ball(2.15, robe, 0, 3.6, -0.25, 1, 0.95, 0.9));
    torso.add(ball(1.55, skin, 0, 3.3, 0.85, 1, 1.05, 0.8));
    torso.add(ball(0.12, M(0xc98a5e, { r: 0.6 }), 0, 3.2, 2.05));
    [-1, 1].forEach((s) => {
      const arm = mesh(G("odarm", () => new T.CapsuleGeometry(0.42, 1.3, 6, 12)), robe, 2.1 * s, 3.8, 0);
      arm.rotation.z = 0.7 * s;
      torso.add(arm);
    });
    const head = pivot(0, 6.7, 0.2);
    head.add(ball(1.95, skin, 0, 0, 0, 1.05, 0.98, 1));
    [-1, 1].forEach((s) => {
      head.add(ball(0.5, skin, 1.95 * s, 0.1, -0.1, 0.5, 0.9, 0.7));
      const eye = mesh(G("odeye", () => new T.TorusGeometry(0.34, 0.08, 8, 16, Math.PI)), black, 0.72 * s, 0.45, 1.72);
      eye.rotation.z = 0;
      head.add(eye);
      head.add(ball(0.42, M(0xf29a9a, { r: 0.8 }), 1.15 * s, -0.25, 1.45, 1, 0.65, 0.4));
      const brow = mesh(G("odbrow", () => new T.TorusGeometry(0.42, 0.06, 6, 16, Math.PI)), M(0x6b4320, { r: 0.8 }), 0.75 * s, 1.0, 1.66);
      head.add(brow);
    });
    const mouth = mesh(G("odm", () => new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), M(0xa8261f, { r: 0.6 }), 0, -0.35, 1.45, 0.95, 0.75, 0.45);
    head.add(mouth);
    head.add(mesh(G("bx", () => new T.BoxGeometry(1, 1, 1)), M(0xffffff, { r: 0.4 }), 0, -0.45, 1.88, 1.25, 0.18, 0.12));
    head.add(ball(0.22, M(0xf3b08f, { r: 0.6 }), 0, 0.15, 1.95));
    torso.add(head);
    const fanP = pivot(2.9, 4.6, 0.6);
    fanP.add(ball(0.42, skin, 0, 0, 0));
    const fan = new T.Mesh(G("fan", () => new T.CircleGeometry(2.0, 24, Math.PI / 4, Math.PI / 2)), M(0xfff3d6, { r: 0.6, ds: true }));
    fan.position.y = 0.1;
    fanP.add(fan);
    const rim = mesh(G("fanR", () => new T.TorusGeometry(2.0, 0.07, 6, 24, Math.PI / 2)), GOLD(), 0, 0.1, 0);
    rim.rotation.z = Math.PI / 4;
    fanP.add(rim);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 8;
      const rib = cyl(0.04, 0.04, 2.0, M(0xc8902e, { r: 0.5 }), Math.cos(a), 0.1 + Math.sin(a), 0.02, 6);
      rib.rotation.z = a - Math.PI / 2;
      fanP.add(rib);
    }
    fanP.add(ball(0.32, M(0xc81d1d, { r: 0.5 }), 0, 1.45, 0.06, 1, 1, 0.3));
    torso.add(fanP);
    g.add(torso);
    g.userData.tick = (t) => {
      legs.forEach((p) => (p.rotation.x = Math.sin(t * 9 + p.userData.ph) * 0.5));
      torso.position.y = Math.abs(Math.sin(t * 9)) * 0.35;
      torso.rotation.z = Math.sin(t * 4.5) * 0.06;
      head.rotation.z = Math.sin(t * 3) * 0.1;
      fanP.rotation.z = -0.3 + Math.sin(t * 7) * 0.45;
    };
    return g;
  }
  /* ---------- ảnh động người dùng gửi (lân, Thần Tài, xe tuần lộc): bảng 3x3 khung, mỗi khung 180ms ---------- */
  const sprSrc = (n) => { try { const e = document.getElementById("data-sheet-" + n); return e ? JSON.parse(e.textContent) : ""; } catch (e) { return ""; } };
  const sprImg = {};
  function imgSprite(n, wU) {
    const src = sprSrc(n);
    if (!src) return null;
    let I = sprImg[n];
    if (!I) {
      I = sprImg[n] = { img: new Image(), ok: false, tex: [] };
      I.img.onload = () => { I.ok = true; I.tex.forEach((t) => { t.image = I.img; t.needsUpdate = true; }); };
      I.img.src = src;
    }
    const tex = new T.Texture();
    tex.anisotropy = 4;
    if (I.ok || I.img.complete && I.img.naturalWidth) { I.ok = true; tex.image = I.img; tex.needsUpdate = true; }
    I.tex.push(tex);
    const PAD = 6, cw = () => I.img.naturalWidth / 3, ch = () => I.img.naturalHeight / 3;
    const asp = { lion: 338 / 358, thantai: 368 / 353, sleigh: 361 / 415 }[n] || 1, hU = wU * asp;
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.03, depthWrite: false, side: T.DoubleSide });
    const pl = new T.Mesh(new T.PlaneGeometry(wU, hU), mat);
    pl.position.y = hU / 2;
    const g = new T.Group();
    g.add(pl);
    g.userData.w = wU; g.userData.h = hU; g.userData.pl = pl;
    let last = -1;
    const frame = (i) => {
      if (i === last || !I.img.naturalWidth) return;
      last = i;
      const W3 = I.img.naturalWidth, H3 = I.img.naturalHeight, c = i % 3, r = Math.floor(i / 3);
      tex.repeat.set((cw() - 2 * PAD) / W3, (ch() - 2 * PAD) / H3);
      tex.offset.set((c * cw() + PAD) / W3, 1 - (r * ch() + ch() - PAD) / H3);
    };
    g.userData.tick = (t) => frame(Math.floor(Math.max(0, t) / 0.18) % 9);
    frame(0);
    return g;
  }
  function sleighImg() {
    const g = imgSprite("sleigh", 20);
    if (!g) return sleighTeam();
    const pl = g.userData.pl, tk = g.userData.tick;
    g.userData.tick = (t) => { tk(t); pl.position.y = Math.sin(t * 4) * 0.25; };
    return g;
  }
  function troupe() {
    const ln0 = imgSprite("lion", 12), tt = imgSprite("thantai", 8.5);
    if (ln0 && tt) {
      const g = new T.Group();
      g.add(ln0);
      tt.position.set(-11.2, 0.6, 0.5);
      g.add(tt);
      const lk = ln0.userData.tick, tk = tt.userData.tick, tp = tt.userData.pl;
      g.userData.tick = (t) => { lk(t); tk(t + 0.4); tp.position.y = tt.userData.h / 2 + Math.sin(t * 2.6) * 0.35; };
      g.userData.w = 23.5;
      g.userData.img = 1;
      return g;
    }
    const g = new T.Group();
    const ln = lionDance();
    ln.scale.setScalar(1.15);
    ln.userData.y0 = 0;
    g.add(ln);
    const od = ongDia();
    od.position.set(8.8, 0, 1.5);
    od.rotation.y = 0.35;
    od.scale.setScalar(0.95);
    g.add(od);
    g.userData.tick = (t) => { ln.userData.tick(t); od.userData.tick(t + 0.3); };
    g.userData.w = 25;
    return g;
  }

  /* ---------- sân khấu ---------- */

  let R = null, scene = null, cam = null, raf = 0, items = [], snow = null, petals = [], W = 0, H = 0, hw = 0, hh = 0, cur = "", host = null, t0 = performance.now(), dynMode = false;
  const glowTex = spriteTex([[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,230,150,.95)"], [0.6, "rgba(255,150,40,.35)"], [1, "rgba(255,120,0,0)"]]);
  const snowTex = spriteTex([[0, "rgba(255,255,255,1)"], [0.45, "rgba(255,255,255,.85)"], [1, "rgba(255,255,255,0)"]]);
  function ensure() {
    if (R) return;
    const cv = document.createElement("canvas");
    cv.id = "fx3";
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    R = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: false });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(FOV, 1, 1, 400);
    cam.position.set(0, 0, CZ);
    addEventListener("resize", () => { if (cur) { const c = cur; cur = ""; FX3.show.apply(null, c.split("|").slice(0, 2).map((v, i) => (i ? v === "1" : v || null)).concat([host])); } });
  }
  function size() {
    W = innerWidth; H = innerHeight;
    R.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    hh = Math.tan((FOV / 2) * Math.PI / 180) * CZ;
    hw = hh * cam.aspect;
  }
  const pxU = () => H / (2 * hh);
  const wx = (px) => (px / W - 0.5) * 2 * hw;
  const wy = (py) => (0.5 - py / H) * 2 * hh;
  const zf = (z) => (CZ - z) / CZ;
  const hdr = () => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hh")); return isNaN(v) ? 110 : v; };
  const fit = (obj, px) => obj.scale.setScalar(px / (obj.userData.w * pxU()));
  function lights(dark, fest) {
    scene.add(new T.HemisphereLight(dark ? 0xb4bedc : 0xffffff, dark ? 0x221a2a : 0xd9c7b8, dark ? 0.5 : 0.6));
    const d = new T.DirectionalLight(dark ? 0xc8d4ff : 0xfff4e0, dark ? 0.75 : 0.95);
    d.position.set(-30, 45, 60);
    scene.add(d);
    const f = new T.DirectionalLight(fest === "tet" ? 0xffd27a : 0xbfd6ff, 0.35);
    f.position.set(40, -10, 30);
    scene.add(f);
  }
  function clear() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (scene) while (scene.children.length) scene.remove(scene.children[0]);
    items = []; snow = null; petals = [];
  }
  function add(obj, tick) { scene.add(obj); if (tick) items.push(tick); return obj; }

  const noCloud = () => !!document.getElementById("scenery"); /* đã có mây trong ảnh nền sơn thủy */
  function buildDyn(fest, dark) {
    const sc = Math.max(0.75, Math.min(1.25, W / 1200));
    if (!noCloud()) [[0.09, 230, 95, -0.1], [0.24, 170, 130, -0.7], [0.43, 280, 110, -0.35], [0.63, 200, 150, -0.95], [0.8, 250, 120, -0.55]].forEach(([fy, px, dur, ph], i) => {
      const c = cloud(fest, dark, i + 3);
      fit(c, px * sc * 1.15);
      const z = i % 2 ? -6 : 4;
      c.position.set(0, wy(fy * H), z);
      const span = 2 * hw + 30, sp = span / dur;
      add(c, (t) => {
        c.position.x = -hw - 15 + ((t * sp + (ph + 1) * span) % span);
        c.position.y = wy(fy * H) + Math.sin(t * 0.8 + i) * 0.6;
        c.userData.tick(t, 0.016);
      });
    });
    if (fest === "noel") {
      const N = Math.round(260 * Math.min(1.4, W / 1000) + 60), pos = new Float32Array(N * 3), vel = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (Math.random() * 2 - 1) * hw * 1.3;
        pos[i * 3 + 1] = (Math.random() * 2 - 1) * hh * 1.2;
        pos[i * 3 + 2] = -40 + Math.random() * 70;
        vel[i] = 2 + Math.random() * 3.5;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(pos, 3));
      const pts = new T.Points(geo, new T.PointsMaterial({ size: 1.15, map: snowTex, transparent: true, depthWrite: false, color: dark ? 0xe6eeff : 0xffffff, opacity: 0.95 }));
      if (!dark) pts.material.color.set(0xffffff);
      add(pts, (t, dt) => {
        for (let i = 0; i < N; i++) {
          pos[i * 3 + 1] -= vel[i] * dt;
          pos[i * 3] += Math.sin(t * 0.9 + i) * 0.03;
          if (pos[i * 3 + 1] < -hh * 1.25) { pos[i * 3 + 1] = hh * 1.2; pos[i * 3] = (Math.random() * 2 - 1) * hw * 1.3; }
        }
        geo.attributes.position.needsUpdate = true;
      });
      if (!dark) {
        const shade = new T.Points(geo, new T.PointsMaterial({ size: 1.45, map: snowTex, transparent: true, depthWrite: false, color: 0x8fa6c8, opacity: 0.45 }));
        add(shade);
      }
      const sl = sleighImg();
      const im = !!sl.userData.pl;
      fit(sl, Math.max(250, Math.min(0.32 * W, 400)) * (im ? 0.62 : 1));
      if (!im) { sl.rotation.y = 0.3; sl.rotation.x = 0.08; }
      const y0 = wy(hdr() + 175) * zf(6);
      add(sl, (t) => {
        const P = 36, a = ((t + 35) % P) / 14;
        sl.visible = a <= 1;
        if (!sl.visible) return;
        if (im) { sl.position.set(-hw - 22 + a * (2 * hw + 50), y0 + Math.sin(a * Math.PI) * 2.5 + a * 1.5, 6); sl.rotation.z = Math.cos(a * Math.PI) * 0.05; }
        else { sl.position.set(hw + 30 - a * (2 * hw + 65), y0 + Math.sin(a * Math.PI) * 2.5 - a * 1.5, 6); sl.rotation.z = Math.cos(a * Math.PI) * -0.07; }
        sl.userData.tick(t);
      });
    }
    if (fest === "tet") {
      const NF = Math.round(13 * Math.min(1.3, W / 1000) + 6);
      for (let i = 0; i < NF; i++) {
        const lx = i % 5 === 4;
        const o = lx ? lixi() : flower(i % 3 === 2 ? 0xff9fb8 : 0xffd23f, i % 3 === 2 ? 0xd2547a : 0xe07b00);
        const s = (lx ? 13 : 11) / pxU() * (0.8 + Math.random() * 0.45);
        o.scale.setScalar(s);
        const st = { x: (Math.random() * 2 - 1) * hw, y: (Math.random() * 2 - 1) * hh, z: -25 + Math.random() * 40, v: 2.2 + Math.random() * 2.4, rx: Math.random() * 2, ry: Math.random() * 2, ph: Math.random() * 6 };
        o.position.set(st.x, st.y, st.z);
        add(o, (t, dt) => {
          st.y -= st.v * dt;
          if (st.y < -hh * 1.15) { st.y = hh * 1.15; st.x = (Math.random() * 2 - 1) * hw; }
          o.position.set(st.x + Math.sin(t * 0.8 + st.ph) * 1.5, st.y, st.z);
          o.rotation.set(t * st.rx, t * st.ry, Math.sin(t + st.ph));
        });
      }
      const hp = Math.max(120, Math.min(250, H * 0.3, W * 0.4)), top = hdr() + 4;
      [[1, 0], [-1, 1.1]].forEach(([side, ph]) => {
        const p = phao(glowTex);
        p.userData.w = 3.2;
        p.scale.setScalar(hp / (18 * pxU()));
        p.position.set((side > 0 ? wx(30) : wx(W - 30)) * zf(8), wy(top + 0.95 * hp / 18) * zf(8), 8);
        add(p, (t) => p.userData.tick(t, ph));
      });
      const tr = troupe();
      fit(tr, Math.max(300, Math.min(0.36 * W, 460)));
      const s = tr.scale.x, yb = -hh * zf(10) + 1.4 * s;
      add(tr, (t) => {
        const P = 40, a = ((t + 37) % P) / 18;
        tr.visible = a <= 1;
        if (!tr.visible) return;
        if (tr.userData.img) tr.position.set(hw + 18 * s - a * (2 * hw + 36 * s), yb - 0.6 * s, 10);
        else tr.position.set(-hw - 20 * s + a * (2 * hw + 32 * s), yb, 10);
        tr.userData.tick(t);
      });
    }
  }
  function buildStatic(fest, dark) {
    const sc = Math.max(0.75, Math.min(1.2, W / 1200));
    if (!noCloud()) [[-40, 0.16, 210, 0.5], [W + 30, 0.52, 170, -0.4], [0.06 * W + 120, 0.82, 240, 0.2]].forEach(([px, fy, w, ry]) => {
      const c = cloud(fest, dark, px + 7);
      fit(c, w * sc * 1.15);
      c.position.set(wx(px < 0 ? px + w * sc * 0.5 : px > W ? px - w * sc * 0.5 : px), wy(fy * H), -4);
      c.rotation.y = ry;
      add(c);
    });
    if (fest === "noel") {
      const tr = xmasTree();
      tr.userData.w = 9;
      fit(tr, 110 * sc);
      tr.position.set(wx(20 + 55 * sc), wy(H - 12), 0);
      tr.position.y -= 0;
      add(tr);
      const sm = snowman();
      sm.userData.w = 8;
      fit(sm, 95 * sc);
      sm.position.set(wx(W - 20 - 48 * sc), wy(H - 10), 0);
      add(sm);
    }
    if (fest === "tet") {
      const mb = maiBranch();
      mb.userData.w = 22;
      fit(mb, 270 * sc);
      mb.position.set(wx(-10), wy(H - 8), 0);
      add(mb);
      const p = phao(glowTex);
      const hp = Math.min(200 * sc, W * 0.4);
      p.scale.setScalar(hp / (18 * pxU()));
      p.position.set(wx(W - 30) * zf(6), wy(130 + 0.95 * hp / 18) * zf(6), 6);
      add(p);
    }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, FX3._last ? t - FX3._last : 0.016);
    FX3._last = t;
    items.forEach((f) => f(t, dt));
    R.render(scene, cam);
  }
  FX3.show = function (fest, dyn, el) {
    if (!el) return;
    ensure();
    const dark = isDark();
    const key = (fest || "") + "|" + (dyn ? 1 : 0) + "|" + (dark ? 1 : 0) + "|" + innerWidth + "x" + innerHeight;
    if (key === cur && R.domElement.parentNode === el) return;
    cur = key; host = el;
    clear();
    size();
    if (R.domElement.parentNode !== el) el.prepend(R.domElement);
    R.domElement.style.opacity = dyn ? "1" : dark ? ".9" : ".8";
    scene.environment = envFor(R);
    lights(dark, fest);
    dynMode = dyn && !reduce();
    (dyn ? buildDyn : buildStatic)(fest, dark);
    if (dynMode) { FX3._last = 0; t0 = performance.now(); raf = requestAnimationFrame(loop); }
    else { items.forEach((f) => f(8, 0)); R.render(scene, cam); }
  };
  FX3._m = { sleighTeam, sleighImg, troupe, lionHead, lionDance, ongDia, xmasTree, snowman, maiBranch, phao: () => phao(glowTex), cloud, flower, lixi, reindeer, santa };
  FX3.view = function (name, w, h, sc, ry) {
    return snapRender((S, cm) => {
      const o = FX3._m[name](); if (o.userData.tick) o.userData.tick(0.3); if (ry != null) o.rotation.y = ry; o.scale.setScalar(1);
      let b = new T.Box3().setFromObject(o), z = b.getSize(new T.Vector3());
      const vh = 2 * Math.tan((FOV / 2) * Math.PI / 180) * CZ, vw = vh * (w / h);
      o.scale.setScalar(sc || Math.min((0.8 * vw) / z.x, (0.8 * vh) / z.y));
      b = new T.Box3().setFromObject(o); o.position.sub(b.getCenter(new T.Vector3()));
      S.add(o); cm.aspect = w / h; cm.updateProjectionMatrix();
    }, w, h);
  };
  /* =========================================================
     VẬT PHẨM TÚI TRỮ VẬT 3D
     ========================================================= */
  const P = (color, o) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.4, metalness: 0 }, o || {}));
  function lathe(pts, mat, seg) { return new T.Mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg || 32), mat); }
  function texText(txt, w, h, bg, fg, font) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    x.fillStyle = fg || "#c81d1d"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = font || `bold ${Math.floor(h * 0.6)}px serif`;
    String(txt).split("\n").forEach((ln, i, a) => x.fillText(ln, w / 2, h / 2 + (i - (a.length - 1) / 2) * h * 0.3));
    return new T.CanvasTexture(c);
  }
  function glowSprite(col, s) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: col, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
    sp.scale.set(s, s, 1); return sp;
  }
  function gem(col) {
    const g = new T.Group();
    const m = P(col, { roughness: 0.08, metalness: 0.15, flatShading: true, emissive: col, emissiveIntensity: 0.18 });
    g.add(mesh(new T.CylinderGeometry(0.62, 1.0, 0.45, 10), m, 0, 0.42, 0));
    g.add(mesh(new T.ConeGeometry(1.0, 1.35, 10), m, 0, -0.48, 0)).children;
    g.children[1].rotation.x = Math.PI;
    g.add(mesh(new T.CylinderGeometry(0.4, 0.62, 0.02, 10), P(0xffffff, { roughness: 0.05, flatShading: true }), 0, 0.66, 0));
    return g;
  }
  function flame() {
    const g = new T.Group();
    const prof = (s, h) => { const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24; p.push([Math.max(0.001, Math.sin(Math.PI * Math.pow(t, 0.75)) * Math.pow(1 - t, 0.9) * s), t * h - 0.9]); } return p; };
    const tongue = (s, h, c, x, z, rz, op) => { const f = lathe(prof(s, h), P(c, { emissive: c, emissiveIntensity: 0.85, roughness: 0.6, transparent: true, opacity: op }), 24); f.position.set(x, 0, z); f.rotation.z = rz; g.add(f); };
    tongue(1.0, 3.0, 0xe2301a, 0, 0, 0, 0.92);
    tongue(0.55, 2.3, 0xe8461c, -0.62, 0.1, 0.38, 0.92);
    tongue(0.5, 2.1, 0xe8461c, 0.6, -0.1, -0.42, 0.92);
    tongue(0.4, 1.7, 0xff6a1e, 0.2, 0.5, -0.15, 0.92);
    tongue(0.72, 2.3, 0xff8f1f, 0, 0.25, 0.05, 0.95);
    tongue(0.42, 1.5, 0xffe14a, 0, 0.55, 0, 1);
    for (let i = 0; i < 6; i++) g.add(ball(0.06 + (i % 3) * 0.02, P(0xffc040, { emissive: 0xff9000, emissiveIntensity: 1 }), Math.sin(i * 2.1) * 0.9, 1.4 + (i % 3) * 0.45, Math.cos(i * 1.7) * 0.5));
    const gl = glowSprite(0xff8a20, 4.2); gl.position.y = 0.3; g.add(gl);
    return g;
  }
  function hourglass() {
    const g = new T.Group();
    const wood = P(0x8a5a2b, { roughness: 0.55 }), glass = P(0xdff3ff, { roughness: 0.05, transparent: true, opacity: 0.35 }), sand = P(0xf2a33a, { roughness: 0.8 });
    [1.35, -1.35].forEach((y) => g.add(cyl(1.05, 1.05, 0.28, wood, 0, y, 0, 28)));
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; g.add(cyl(0.08, 0.08, 2.5, wood, Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, 10)); }
    g.add(lathe([[0.001, -1.2], [0.75, -1.15], [0.8, -0.7], [0.12, -0.05], [0.12, 0.05], [0.8, 0.7], [0.75, 1.15], [0.001, 1.2]], glass));
    g.add(lathe([[0.001, 0.25], [0.45, 0.45], [0.66, 0.85], [0.001, 0.85]], sand));
    g.add(lathe([[0.001, -1.15], [0.7, -1.1], [0.35, -0.75], [0.001, -0.55]], sand));
    g.add(cyl(0.03, 0.03, 0.8, sand, 0, -0.4, 0, 6));
    return g;
  }
  function gourd(col, gold) {
    const g = new T.Group();
    g.add(lathe([[0.001, -1.4], [0.8, -1.25], [1.0, -0.75], [0.85, -0.2], [0.42, 0.15], [0.62, 0.55], [0.6, 0.95], [0.3, 1.25], [0.22, 1.45], [0.001, 1.5]], P(col, { roughness: 0.3, metalness: gold ? 0.5 : 0.05 })));
    g.add(cyl(0.2, 0.18, 0.35, P(0x6b3b17, { roughness: 0.8 }), 0, 1.6, 0, 12));
    g.add(mesh(new T.TorusGeometry(0.44, 0.07, 8, 24), GOLD(), 0, 0.12, 0)).children;
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    g.add(tube([[0.4, 0.12, 0.2], [0.75, -0.4, 0.5], [0.8, -0.95, 0.55]], 0.05, P(0xd61f1f)));
    g.add(ball(0.12, P(0xd61f1f), 0.82, -1.05, 0.55, 1, 1.6, 1));
    return g;
  }
  function talisman(txt, w, h) {
    const m = new T.Mesh(new T.PlaneGeometry(w || 0.9, h || 2.0), new T.MeshStandardMaterial({ map: texText(txt || "符", 64, 140, "#f6d35b", "#c81d1d", "bold 46px serif"), side: T.DoubleSide, roughness: 0.8 }));
    return m;
  }
  function sword(col, lv, big) {
    const g = new T.Group();
    const sh = new T.Shape();
    sh.moveTo(-0.22, 0); sh.lineTo(-0.2, 3.6); sh.lineTo(0, 4.25); sh.lineTo(0.2, 3.6); sh.lineTo(0.22, 0); sh.lineTo(-0.22, 0);
    const bg = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 }); bg.translate(0, 0, -0.025);
    g.add(new T.Mesh(bg, P(new T.Color(col).lerp(new T.Color(0xffffff), 0.55), { metalness: 0.85, roughness: 0.18, emissive: col, emissiveIntensity: 0.08 + Math.min(lv, 14) * 0.03 })));
    g.add(mesh(new T.BoxGeometry(1.25, 0.18, 0.32), GOLD(), 0, -0.05, 0));
    [-1, 1].forEach((s) => g.add(ball(0.13, GOLD(), 0.66 * s, 0.02, 0)));
    g.add(cyl(0.11, 0.12, 1.0, P(0x3a2416, { roughness: 0.7 }), 0, -0.65, 0, 12));
    for (let i = 0; i < 4; i++) g.add(mesh(new T.TorusGeometry(0.12, 0.025, 6, 16), GOLD(), 0, -0.3 - i * 0.22, 0)).children[g.children.length - 1].rotation.x = Math.PI / 2;
    g.add(ball(0.17, P(col, { roughness: 0.1, metalness: 0.2, emissive: col, emissiveIntensity: 0.3 }), 0, -1.25, 0));
    const n = Math.min(lv, 14);
    for (let i = 0; i < Math.min(n, 5); i++) g.add(ball(0.07, P([0xff4d4d, 0x4dd2ff, 0x7dff8a, 0xffe14d, 0xd38bff][i], { roughness: 0.1, emissive: 0x222222 }), -0.42 + i * 0.21, -0.05, 0.17));
    if (n >= 3) g.add(tube([[0, -1.3, 0], [0.15, -1.7, 0.1], [0.05, -2.2, 0.15]], 0.06, P(0xd61f1f, { roughness: 0.8 })));
    for (let i = 0; i < Math.min(Math.max(0, n - 5), 6); i++) g.add(mesh(new T.BoxGeometry(0.12, 0.12, 0.02), P(col, { emissive: col, emissiveIntensity: 1 }), 0, 0.6 + i * 0.5, 0.09)).children[g.children.length - 1].rotation.z = Math.PI / 4;
    if (n >= 10 || big) { const a = glowSprite(col, 4.5); a.position.y = 1.6; a.scale.set(2.5, 6, 1); g.add(a); }
    g.rotation.z = -0.65;
    return g;
  }
  function cauldron(col, lv) {
    const g = new T.Group();
    const br = P(0x9c6b2e, { metalness: 0.75, roughness: 0.35 });
    g.add(lathe([[0.001, -0.9], [0.9, -0.85], [1.25, -0.3], [1.2, 0.3], [0.95, 0.6], [1.05, 0.7], [0.001, 0.7]], br));
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + 0.5; const l = cyl(0.12, 0.08, 0.7, br, Math.cos(a) * 0.75, -1.1, Math.sin(a) * 0.75, 10); g.add(l); }
    [-1, 1].forEach((s) => { const h = mesh(new T.TorusGeometry(0.28, 0.07, 8, 16), br, 1.25 * s, 0.45, 0); h.rotation.y = Math.PI / 2; g.add(h); });
    g.add(mesh(new T.TorusGeometry(0.9, 0.05, 6, 32), GOLD(), 0, 0.05, 0)).children[g.children.length - 1].rotation.x = Math.PI / 2;
    const n = Math.min(lv + 1, 9);
    for (let i = 0; i < n; i++) {
      const a = (i / 9) * Math.PI * 2, r = 0.55 * (i % 2 ? 0.5 : 1);
      const st = pivot(Math.cos(a) * r, 0.7, Math.sin(a) * r);
      st.add(cyl(0.03, 0.04, 0.7, P(0x3f7d2a), 0, 0.35, 0, 6));
      [[-1, 0.35], [1, 0.55]].forEach(([s, y]) => { const lf = ball(0.18, P(col, { roughness: 0.5 }), 0.15 * s, y, 0, 1.2, 0.45, 0.6); lf.rotation.z = -0.6 * s; st.add(lf); });
      st.add(ball(0.08, P(0xfff2a0, { emissive: 0xffd040, emissiveIntensity: 0.6 }), 0, 0.75, 0));
      g.add(st);
    }
    if (lv >= 9) { const pill = ball(0.25, P(0xffd54a, { metalness: 0.6, roughness: 0.2, emissive: 0xff9900, emissiveIntensity: 0.6 }), 0, 2.1, 0); g.add(pill); const a = glowSprite(0xffc040, 1.6); a.position.y = 2.1; g.add(a); }
    return g;
  }
  function staff(col, lv) {
    const g = new T.Group();
    g.add(tube([[0, -2.6, 0], [0.05, -1, 0], [-0.05, 0.6, 0], [0, 1.6, 0]], 0.1, P(0x6b4320, { roughness: 0.7 }), 20));
    [[-0.35, 1.7], [0.35, 1.7]].forEach(([x, y]) => g.add(tube([[0, 1.5, 0], [x, y + 0.2, 0], [x * 0.6, y + 0.8, 0], [0, 2.75, 0]], 0.05, GOLD(), 16)));
    g.add(ball(0.42, P(col, { roughness: 0.05, metalness: 0.1, emissive: col, emissiveIntensity: 0.45, transparent: true, opacity: 0.92 }), 0, 2.2, 0));
    const n = Math.min(lv, 6);
    for (let i = 0; i < n; i++) { const r = mesh(new T.TorusGeometry(0.62 + i * 0.12, 0.025, 6, 40), P(0xffe08a, { emissive: col, emissiveIntensity: 0.6, metalness: 0.5 }), 0, 2.2, 0); r.rotation.set(1.2 + i * 0.5, i * 0.7, 0); g.add(r); }
    const a = glowSprite(col, 1.6 + n * 0.25); a.position.y = 2.2; g.add(a);
    g.rotation.z = -0.25;
    return g;
  }
  function instrument(ci, col, lv) {
    const g = new T.Group();
    const wood = P(0x7a3e1d, { roughness: 0.35 }), n = Math.min(lv + 1, 7);
    if (ci === 1) {
      g.add(cyl(0.16, 0.16, 4.2, P(col, { roughness: 0.15, metalness: 0.1 }), 0, 0, 0, 20));
      for (let i = 0; i < 6; i++) g.add(cyl(0.06, 0.06, 0.05, P(0x1a1a1a), 0, -0.9 + i * 0.35, 0.15, 10)).children[g.children.length - 1].rotation.x = Math.PI / 2;
      [1.9, -1.9].forEach((y) => g.add(cyl(0.18, 0.18, 0.15, GOLD(), 0, y, 0, 20)));
      g.add(tube([[0, -2.1, 0], [0.2, -2.5, 0.1], [0.1, -3.0, 0.1]], 0.05, P(0xd61f1f)));
      for (let i = 0; i < Math.max(0, n - 3); i++) { const nt = ball(0.14, P(0xffe08a, { emissive: col, emissiveIntensity: 0.8 }), 0.7 + i * 0.25, 1.0 + Math.sin(i) * 0.6, 0); g.add(nt); }
      g.rotation.z = -0.9;
    } else if (ci === 2) {
      g.add(mesh(new T.SphereGeometry(1.2, 32, 20), P(col, { roughness: 0.3 }), 0, -0.6, 0, 1, 1.25, 0.32));
      g.add(mesh(new T.BoxGeometry(0.38, 2.0, 0.22), wood, 0, 1.35, 0.05));
      g.add(mesh(new T.BoxGeometry(0.5, 0.5, 0.3), wood, 0, 2.5, 0)).children[g.children.length - 1].rotation.z = 0.3;
      for (let i = 0; i < 4; i++) g.add(cyl(0.012, 0.012, 3.6, P(0xeeeeee, { metalness: 0.8 }), -0.12 + i * 0.08, 0.6, 0.42, 4));
      g.add(ball(0.3, P(0x3a2416), 0, -0.25, 0.38, 1, 1, 0.2));
      g.rotation.z = -0.35;
    } else {
      const sh = new T.Shape(); sh.moveTo(-2.4, -0.45); sh.lineTo(2.4, -0.4); sh.quadraticCurveTo(2.6, 0, 2.3, 0.4); sh.lineTo(-2.3, 0.45); sh.quadraticCurveTo(-2.6, 0, -2.4, -0.45);
      const geo = new T.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
      const body = new T.Mesh(geo, P(col, { roughness: 0.3 })); body.rotation.x = -Math.PI / 2 + 0.25; g.add(body);
      for (let i = 0; i < n; i++) g.add(cyl(0.012, 0.012, 4.5, P(0xf2e6c8, { metalness: 0.6 }), 0, 0.42 - 0.05 * i + 0.1, -0.33 + i * 0.11, 4)).children[g.children.length - 1].rotation.z = Math.PI / 2;
      for (let i = 0; i < 13; i++) g.add(ball(0.035, P(0xffffff), -1.9 + i * 0.28, 0.38, -0.5));
      g.rotation.set(0.15, -0.3, 0.2);
    }
    return g;
  }
  function gauntlet(col, lv) {
    const g = new T.Group();
    const m = P(col, { metalness: 0.8, roughness: 0.28 });
    g.add(lathe([[0.001, -1.6], [0.62, -1.55], [0.7, -0.6], [0.78, 0.2], [0.82, 0.3], [0.001, 0.3]], m));
    g.add(mesh(new T.BoxGeometry(1.5, 1.1, 1.1), m, 0, 0.9, 0));
    for (let i = 0; i < 4; i++) g.add(ball(0.2, m, -0.55 + i * 0.37, 1.48, 0.4, 1, 0.8, 1));
    g.add(ball(0.24, m, 0.8, 0.85, 0.35, 0.8, 1.2, 0.8));
    g.add(mesh(new T.TorusGeometry(0.78, 0.07, 8, 32), GOLD(), 0, 0.25, 0)).children[g.children.length - 1].rotation.x = Math.PI / 2;
    const n = Math.min(lv, 10);
    for (let i = 0; i < n; i++) { const a = (i / 10) * Math.PI * 2; g.add(ball(0.09, GOLD(), Math.cos(a) * 0.72, -0.7, Math.sin(a) * 0.72)); }
    g.rotation.set(0.25, -0.5, -0.15);
    return g;
  }
  function brush(col, lv) {
    const g = new T.Group();
    g.add(cyl(0.13, 0.15, 3.2, P(col, { roughness: 0.2, metalness: 0.15 }), 0, 0.6, 0, 20));
    g.add(cyl(0.16, 0.13, 0.3, GOLD(), 0, -1.05, 0, 20));
    g.add(lathe([[0.001, -2.2], [0.1, -1.95], [0.2, -1.5], [0.16, -1.2], [0.001, -1.2]], P(col === 0xd0342c ? 0xb3201a : 0x2a2420, { roughness: 0.9 })));
    g.add(tube([[0, 2.2, 0], [0.25, 2.5, 0.1], [0.2, 2.9, 0.1]], 0.05, P(0xd61f1f)));
    const n = Math.min(lv, 6);
    for (let i = 0; i < n; i++) { const t = talisman("符", 0.45, 0.95); const a = (i / 6) * Math.PI * 2; t.position.set(Math.cos(a) * 1.3, 0.3 + Math.sin(a * 2) * 0.4, Math.sin(a) * 1.3); t.rotation.set(0, -a, 0.2); g.add(t); }
    g.rotation.z = -0.55;
    return g;
  }
  function artifact(sid, ci, col, lv) {
    col = new T.Color(col).getHex();
    if (sid === "dan") return cauldron(col, lv);
    if (sid === "phap") return staff(col, lv);
    if (sid === "am") return instrument(ci, col, lv);
    if (sid === "the") return gauntlet(col, lv);
    if (sid === "phu") return brush(col, lv);
    return sword(col, lv);
  }
  function robe(col) {
    const g = new T.Group();
    const sh = new T.Shape();
    [[-0.6, 2], [0, 1.6], [0.6, 2], [2.3, 1.2], [1.8, 0.3], [1.1, 0.6], [1.25, -2.4], [-1.25, -2.4], [-1.1, 0.6], [-1.8, 0.3], [-2.3, 1.2]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
    const geo = new T.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.2, bevelSegments: 5 });
    geo.translate(0, 0, -0.25);
    g.add(new T.Mesh(geo, P(new T.Color(col).getHex(), { roughness: 0.6 })));
    g.add(tube([[-0.6, 2.05, 0.5], [0.0, 0.2, 0.52], [0.6, 2.05, 0.5]], 0.09, GOLD()));
    g.add(mesh(new T.BoxGeometry(2.3, 0.3, 0.1), GOLD(), 0, -0.3, 0.52));
    g.add(ball(0.18, P(0x3fb3ff, { roughness: 0.1, emissive: 0x114466 }), 0, -0.3, 0.6));
    g.rotation.y = -0.25;
    return g;
  }
  function egg(col) {
    const g = new T.Group();
    const base = new T.Color(0xfff6e8).lerp(new T.Color(col), 0.22).getHex();
    g.add(lathe([[0.001, -1.2], [0.5, -1.12], [0.85, -0.75], [0.96, -0.15], [0.86, 0.5], [0.55, 1.05], [0.001, 1.3]], P(base, { roughness: 0.3 }), 40));
    const R = (y) => 0.96 * Math.sqrt(Math.max(0, 1 - Math.pow((y + 0.1) / 1.3, 2)));
    for (let i = 0; i < 14; i++) { const a = i * 2.39, y = -0.8 + ((i * 0.37) % 1.6); const r = R(y) * 0.93; const sp = ball(0.16 + (i % 3) * 0.05, P(col, { roughness: 0.35 }), Math.cos(a) * r, y, Math.sin(a) * r, 1, 1, 0.5); sp.lookAt(Math.cos(a) * 3, y, Math.sin(a) * 3); g.add(sp); }
    const gl = glowSprite(col, 2.6); gl.position.z = -1.2; gl.material.opacity = 0.5; g.add(gl);
    return g;
  }
  function phoenix(col, baby) {
    const g = new T.Group(), m = P(col, { roughness: 0.35 }), gold = GOLD();
    g.add(ball(baby ? 1 : 0.85, m, 0, 0, 0, 1.1, 1, 1));
    g.add(ball(baby ? 0.7 : 0.5, m, 0.6, baby ? 0.9 : 1.0, 0));
    const bk = mesh(new T.ConeGeometry(0.13, 0.4, 10), gold, baby ? 1.3 : 1.15, baby ? 0.85 : 0.98, 0); bk.rotation.z = -Math.PI / 2; g.add(bk);
    [-1, 1].forEach((s) => g.add(ball(0.08, P(0x111111), baby ? 1.1 : 0.95, baby ? 1.05 : 1.12, 0.3 * s)));
    for (let i = 0; i < 3; i++) { const c = mesh(new T.ConeGeometry(0.07, 0.5, 8), gold, 0.45 - i * 0.12, (baby ? 1.55 : 1.5) + i * 0.05, 0); c.rotation.z = 0.4 + i * 0.25; g.add(c); }
    [-1, 1].forEach((s) => { const w = ball(baby ? 0.5 : 1.2, P(new T.Color(col).lerp(new T.Color(0xffd54a), 0.35).getHex(), { roughness: 0.4 }), -0.2, 0.3, 0.85 * s, baby ? 1 : 1.3, 0.45, 0.25); w.rotation.set(0.5 * s, 0, baby ? 0.2 : 0.7); g.add(w); });
    if (!baby) for (let i = 0; i < 5; i++) g.add(tube([[-0.7, -0.1, 0], [-1.6, -0.3 - i * 0.1, (i - 2) * 0.3], [-2.6, -0.1 - i * 0.35, (i - 2) * 0.5]], 0.07, i % 2 ? gold : m, 12));
    if (!baby) g.add(glowSprite(col, 3.5));
    return g;
  }
  function dragon(col, baby) {
    const g = new T.Group(), m = P(col, { roughness: 0.3, metalness: 0.25 }), gold = GOLD();
    if (baby) {
      g.add(ball(0.9, m, 0, 0, 0, 1.3, 0.8, 0.8));
      g.add(ball(0.6, m, 1.1, 0.5, 0));
      g.add(tube([[-1, 0, 0], [-1.7, -0.2, 0.3], [-2.2, 0.1, 0.5]], 0.18, m, 10));
      [-1, 1].forEach((s) => { g.add(ball(0.12, P(0xffffff), 1.45, 0.7, 0.28 * s)); g.add(ball(0.06, P(0x111111), 1.52, 0.7, 0.3 * s)); g.add(cyl(0.12, 0.1, 0.5, m, 0.6 * (s > 0 ? 1 : -0.6), -0.6, 0.4 * s, 8)); });
      return g;
    }
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([-2.6 + t * 4.6, Math.sin(t * 7) * 0.6, Math.cos(t * 5) * 0.5]); }
    const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
    g.add(new T.Mesh(new T.TubeGeometry(curve, 60, 0.32, 12), m));
    for (let i = 1; i < 15; i += 2) { const p = curve.getPoint(i / 16); const f = mesh(new T.ConeGeometry(0.1, 0.35, 6), gold, p.x, p.y + 0.35, p.z); g.add(f); }
    const hd = pivot(2.2, 0.3, 0.4);
    hd.add(ball(0.5, m, 0, 0, 0, 1.3, 0.85, 0.9));
    hd.add(ball(0.3, m, 0.55, -0.15, 0, 1.2, 0.7, 0.9));
    [-1, 1].forEach((s) => { hd.add(tube([[0, 0.35, 0.2 * s], [-0.4, 0.9, 0.35 * s], [-0.9, 1.1, 0.4 * s]], 0.06, gold, 10)); hd.add(ball(0.09, P(0xffe14a, { emissive: 0xff8800, emissiveIntensity: 0.6 }), 0.3, 0.2, 0.33 * s)); hd.add(tube([[0.8, -0.2, 0.15 * s], [1.2, -0.4, 0.5 * s], [1.3, -0.9, 0.7 * s]], 0.025, gold, 10)); });
    g.add(hd);
    g.add(glowSprite(col, 3.5));
    return g;
  }
  function tiger(col, baby, black) {
    const g = new T.Group(), fur = P(black ? 0x2a2a2a : 0xf28c28, { roughness: 0.6 }), wh = P(0xfaf3e6, { roughness: 0.8 }), st = P(black ? 0x6b6b6b : 0x1a1a1a, { roughness: 0.7 });
    const s = baby ? 0.85 : 1;
    g.add(mesh(new T.CapsuleGeometry(0.6 * s, (baby ? 0.8 : 1.6) * s, 6, 14), fur, 0, 0, 0)).children[0].rotation.z = Math.PI / 2;
    for (let i = 0; i < 4; i++) { const r = mesh(new T.TorusGeometry(0.6 * s, 0.05, 6, 20, Math.PI), st, (-0.6 + i * 0.35) * s, 0, 0); r.rotation.y = Math.PI / 2; g.add(r); }
    const hd = pivot(1.25 * s, 0.45 * s, 0);
    hd.add(ball(0.62 * s * (baby ? 1.2 : 1), fur));
    hd.add(ball(0.32 * s, wh, 0.45 * s, -0.15 * s, 0, 1, 0.8, 1.2));
    hd.add(ball(0.09 * s, P(0x222222), 0.75 * s, -0.05 * s, 0));
    [-1, 1].forEach((k) => { hd.add(ball(0.18 * s, fur, -0.1, 0.55 * s, 0.4 * s * k, 1, 1, 0.6)); hd.add(ball(0.09 * s, P(0xffe14a, { emissive: 0x664400 }), 0.5 * s, 0.18 * s, 0.25 * s * k)); hd.add(ball(0.045 * s, P(0x111111), 0.57 * s, 0.18 * s, 0.26 * s * k)); });
    for (let i = 0; i < 3; i++) hd.add(mesh(new T.BoxGeometry(0.05, 0.25, 0.04), st, 0.35 * s, (0.35 + i * 0.08) * s, (-0.1 + i * 0.1) * s));
    g.add(hd);
    [[0.6, 1], [0.6, -1], [-0.7, 1], [-0.7, -1]].forEach(([x, k]) => g.add(cyl(0.18 * s, 0.16 * s, 0.9 * s, fur, x * s, -0.6 * s, 0.35 * s * k, 10)));
    g.add(tube([[-1.1 * s, 0.1, 0], [-1.6 * s, 0.6, 0.2], [-1.8 * s, 1.1, 0.1]], 0.1 * s, fur, 12));
    return g;
  }
  /* ---------- linh thú chibi dễ thương (mặt hướng ra người xem) ---------- */
  function cuteFace(g, y, z, r, o) {
    o = o || {};
    const blk = P(o.iris || 0x1a1420, { roughness: 0.15 }), wh = P(0xffffff, { roughness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.4 }), k = o.eye || 1;
    [-1, 1].forEach((s) => {
      const ex = 0.36 * r * s * (1 + (k - 1) * 0.6), ey = y + 0.05 * r;
      const e = ball(0.2 * r * k, blk, ex, ey, z, 0.85, 1.05, 0.55);
      e.lookAt(ex * 3, ey, z + 6);
      g.add(e);
      if (o.iris) g.add(ball(0.11 * r * k, P(0x1a1420, { roughness: 0.1 }), ex, ey - 0.02 * r, z + 0.07 * r * k, 1, 1.1, 0.4));
      g.add(ball(0.075 * r * k, wh, ex + 0.05 * r * s * 0.3 + 0.04 * r * k, ey + 0.08 * r * k, z + 0.1 * r * k));
      g.add(ball(0.035 * r * k, wh, ex - 0.06 * r * k, ey - 0.07 * r * k, z + 0.1 * r * k));
      g.add(ball(0.13 * r, P(0xff8fa8, { roughness: 0.9, transparent: true, opacity: 0.75 }), 0.58 * r * s, y - 0.2 * r, z - 0.1 * r, 1.3, 0.75, 0.35));
    });
    if (!o.noMouth) { const m = mesh(new T.TorusGeometry(0.08 * r, 0.018 * r, 6, 16, Math.PI), blk, 0, y - 0.2 * r, z + 0.02 * r); m.rotation.z = Math.PI; g.add(m); }
  }
  function cutePhoenix(col, baby) {
    const g = new T.Group(), m = P(col, { roughness: 0.45 }), gold = GOLD();
    const belly = P(new T.Color(col).lerp(new T.Color(0xfff1c8), 0.6).getHex(), { roughness: 0.6 });
    const R = baby ? 1.25 : 1.1;
    g.add(ball(R, m, 0, 0, 0, 1, 0.95, 0.95));
    g.add(ball(R * 0.62, belly, 0, -0.3 * R, 0.55 * R, 1, 0.9, 0.5));
    cuteFace(g, 0.15 * R, 0.86 * R, R);
    const bk = mesh(new T.ConeGeometry(0.11 * R, 0.25 * R, 12), P(0xffb02e, { roughness: 0.4 }), 0, -0.02 * R, 0.98 * R); bk.rotation.x = Math.PI / 2; g.add(bk);
    const cr = baby ? 3 : 5;
    for (let i = 0; i < cr; i++) { const a = (i - (cr - 1) / 2) * 0.32; const c = ball(0.13 * R, i % 2 ? gold : m, Math.sin(a) * 0.35 * R, R * (0.95 + Math.cos(a) * 0.25) + (baby ? 0 : 0.15), -0.1, 0.7, baby ? 1.6 : 2.6, 0.7); c.rotation.z = -a * 1.2; g.add(c); }
    [-1, 1].forEach((s) => {
      if (baby) { const w = ball(0.35 * R, m, 0.95 * R * s, -0.1 * R, 0, 0.5, 0.9, 0.7); w.rotation.z = 0.5 * s; g.add(w); }
      else for (let k = 0; k < 4; k++) { const f = ball(0.32 * R, k % 2 ? gold : m, (1.05 + k * 0.32) * R * s, (0.25 + k * 0.22) * R, -0.2, 0.55, 1.5 - k * 0.15, 0.25); f.rotation.z = (-0.5 - k * 0.25) * s; g.add(f); }
      g.add(ball(0.13 * R, P(0xffb02e), 0.32 * R * s, -0.92 * R, 0.25 * R, 1.3, 0.6, 1.4));
    });
    if (baby) for (let i = 0; i < 3; i++) g.add(ball(0.14 * R, m, (i - 1) * 0.2 * R, -0.25 * R, -0.95 * R, 0.8, 1.6, 0.8));
    else for (let i = 0; i < 5; i++) { const s = (i - 2) * 0.5; const pts = [[s * 0.3, -0.4 * R, -0.7 * R], [s * 0.9, -0.5 * R, -1.5 * R], [s * 1.5, 0.0, -2.0 * R], [s * 1.8, 0.7 * R, -2.2 * R]]; g.add(tube(pts, 0.1 * R, i % 2 ? gold : m, 16)); const e = pts[3]; const tip = ball(0.24 * R, i % 2 ? m : gold, e[0], e[1], e[2], 0.7, 1.3, 0.5); g.add(tip); g.add(ball(0.1 * R, P(0x3fb3ff, { emissive: 0x1166aa, emissiveIntensity: 0.5 }), e[0], e[1], e[2] + 0.12 * R)); }
    if (!baby) { const a = glowSprite(col, 4.2); a.position.z = -1.5; g.add(a); }
    g.rotation.y = -0.3;
    return g;
  }
  function cuteDragon(col, baby) {
    const g = new T.Group(), m = P(col, { roughness: 0.35, metalness: 0.1 }), gold = GOLD();
    const belly = P(new T.Color(col).lerp(new T.Color(0xfff6dc), 0.7).getHex(), { roughness: 0.6 });
    const R = baby ? 1.0 : 0.95;
    const hd = pivot(0, 0.75 * R, 0);
    hd.add(ball(R, m, 0, 0, 0, 1.08, 0.95, 0.95));
    hd.add(ball(0.45 * R, belly, 0, -0.35 * R, 0.7 * R, 1.3, 0.85, 0.75));
    [-1, 1].forEach((s) => hd.add(ball(0.05 * R, P(0x2a4a3a), 0.15 * R * s, -0.25 * R, 1.06 * R)));
    cuteFace(hd, 0.12 * R, 0.85 * R, R, { noMouth: true });
    const sm = mesh(new T.TorusGeometry(0.1 * R, 0.02 * R, 6, 16, Math.PI), P(0x1a1420), 0, -0.48 * R, 0.98 * R); sm.rotation.z = Math.PI; hd.add(sm);
    [-1, 1].forEach((s) => {
      if (baby) hd.add(mesh(new T.ConeGeometry(0.13 * R, 0.4 * R, 12), P(0xfff2b0, { roughness: 0.4 }), 0.42 * R * s, 0.92 * R, -0.1));
      else { hd.add(tube([[0.35 * R * s, 0.8 * R, -0.1], [0.55 * R * s, 1.35 * R, -0.2], [0.85 * R * s, 1.7 * R, -0.3]], 0.07 * R, gold, 10)); hd.add(tube([[0.58 * R * s, 1.38 * R, -0.2], [0.95 * R * s, 1.45 * R, -0.25]], 0.05 * R, gold, 6)); hd.add(tube([[0.35 * R * s, -0.4 * R, 0.9 * R], [0.9 * R * s, -0.55 * R, 0.8 * R], [1.3 * R * s, -0.3 * R, 0.6 * R]], 0.025 * R, gold, 10)); }
      const ear = ball(0.22 * R, m, 0.9 * R * s, 0.35 * R, -0.1, 0.4, 0.9, 0.5); ear.rotation.z = -0.7 * s; hd.add(ear);
    });
    for (let i = 0; i < 3; i++) hd.add(mesh(new T.ConeGeometry(0.1 * R, 0.25 * R, 8), P(0xffcf57), 0, (0.95 - i * 0.05) * R, (-0.25 - i * 0.3) * R));
    g.add(hd);
    g.add(ball(0.75 * R, m, 0, -0.55 * R, -0.05, 1, 0.9, 0.9));
    g.add(ball(0.5 * R, belly, 0, -0.55 * R, 0.4 * R, 1, 1.05, 0.6));
    [-1, 1].forEach((s) => { g.add(ball(0.2 * R, m, 0.6 * R * s, -0.45 * R, 0.4 * R, 0.8, 1.2, 0.8)); g.add(ball(0.24 * R, m, 0.48 * R * s, -1.2 * R, 0.25 * R, 1, 0.7, 1.3)); });
    const tl = baby ? [[0.4, -1.0, -0.6], [1.0, -1.0, -0.6], [1.35, -0.6, -0.4], [1.2, -0.3, -0.2]] : [[0.4, -1.0, -0.6], [1.3, -1.1, -0.8], [1.9, -0.5, -0.9], [1.7, 0.4, -1.0], [1.2, 0.9, -1.1]];
    g.add(tube(tl.map(([x, y, z]) => [x * R, y * R, z * R]), 0.16 * R, m, 24));
    const e = tl[tl.length - 1]; g.add(ball(0.2 * R, baby ? m : gold, e[0] * R, e[1] * R, e[2] * R, 1, 1.2, 1));
    if (!baby) { const c = cloud("", false, 5); c.scale.setScalar(0.24); c.position.set(0, -1.55 * R, 0.2); g.add(c); const a = glowSprite(col, 4.4); a.position.z = -1.5; g.add(a); }
    g.rotation.y = 0.25;
    return g;
  }
  function cuteTiger(baby, black) {
    const g = new T.Group();
    const fur = P(black ? 0x34343c : 0xf6a33a, { roughness: 0.65 }), wh = P(0xfffaf0, { roughness: 0.8 }), st = P(black ? 0x7b7b8a : 0x3a2414, { roughness: 0.7 });
    const R = baby ? 1.0 : 0.95;
    const hd = pivot(0, 0.7 * R, 0);
    hd.add(ball(R, fur, 0, 0, 0, 1.12, 0.95, 0.95));
    hd.add(ball(0.42 * R, wh, 0, -0.32 * R, 0.72 * R, 1.35, 0.8, 0.7));
    hd.add(ball(0.1 * R, P(0xff8fa8, { roughness: 0.4 }), 0, -0.15 * R, 1.02 * R, 1.3, 0.8, 0.8));
    cuteFace(hd, 0.15 * R, 0.86 * R, R, { noMouth: true });
    const sm = mesh(new T.TorusGeometry(0.08 * R, 0.018 * R, 6, 16, Math.PI), P(0x1a1420), 0, -0.36 * R, 1.0 * R); sm.rotation.z = Math.PI; hd.add(sm);
    [-1, 1].forEach((s) => { hd.add(ball(0.3 * R, fur, 0.68 * R * s, 0.78 * R, -0.1, 1, 1, 0.55)); hd.add(ball(0.17 * R, P(0xffc0cc), 0.68 * R * s, 0.78 * R, 0.08, 1, 1, 0.4)); for (let k = 0; k < 3; k++) { const c = mesh(new T.CapsuleGeometry(0.03 * R, 0.3 * R, 4, 8), P(0x6b4a30), 0.62 * R * s, (-0.22 - k * 0.1) * R, 0.78 * R); c.rotation.z = Math.PI / 2 + (k - 1) * 0.25 * s; hd.add(c); } });
    [[-0.18, 0.85], [0, 0.88], [0.18, 0.85]].forEach(([x, y], i) => { const c = mesh(new T.CapsuleGeometry(0.035 * R, (i === 1 ? 0.28 : 0.2) * R, 4, 8), st, x * R, y * R - 0.15 * R, 0.6 * R); c.rotation.x = -0.5; if (i !== 1) c.rotation.z = Math.PI / 2; hd.add(c); });
    g.add(hd);
    g.add(ball(0.72 * R, fur, 0, -0.55 * R, -0.05, 1, 0.9, 0.9));
    g.add(ball(0.45 * R, wh, 0, -0.55 * R, 0.4 * R, 1, 1.05, 0.6));
    [-1, 1].forEach((s) => g.add(ball(0.24 * R, wh, 0.42 * R * s, -1.2 * R, 0.35 * R, 1, 0.7, 1.3)));
    g.add(tube([[0.5 * R, -1.0 * R, -0.5 * R], [1.2 * R, -0.9 * R, -0.6 * R], [1.35 * R, -0.3 * R, -0.5 * R], [1.1 * R, 0.0, -0.4 * R]], 0.12 * R, fur, 20));
    for (let k = 0; k < 3; k++) { const r = mesh(new T.TorusGeometry(0.13 * R, 0.035 * R, 6, 14), st, (1.2 + (k === 2 ? 0.05 : 0)) * R, (-0.85 + k * 0.28) * R, -0.58 * R); r.rotation.y = Math.PI / 2; g.add(r); }
    if (!baby) {
      const col = mesh(new T.TorusGeometry(0.62 * R, 0.07 * R, 8, 28), GOLD(), 0, -0.05 * R, 0.05); col.rotation.x = Math.PI / 2 - 0.3; g.add(col);
      g.add(ball(0.12 * R, P(black ? 0x9a7dff : 0x5ec8ff, { roughness: 0.05, emissive: 0x224488, emissiveIntensity: 0.5 }), 0, -0.25 * R, 0.6 * R));
      const a = glowSprite(black ? 0x9a7dff : 0xffe14a, 4.4); a.position.z = -1.5; g.add(a);
      if (!black) for (let k = 0; k < 2; k++) { const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(0.25, 0.5); sh.lineTo(0.08, 0.5); sh.lineTo(0.3, 1.0); sh.lineTo(-0.05, 0.4); sh.lineTo(0.12, 0.4); sh.lineTo(0, 0); const b = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), P(0xffe14a, { emissive: 0xffc000, emissiveIntensity: 0.8 })); b.position.set((k ? 1.25 : -1.5) * R, (k ? 0.9 : 0.6) * R, 0); b.scale.setScalar(R); g.add(b); }
    }
    g.rotation.y = -0.2;
    return g;
  }
  function pet(i, st, col) {
    if (st === 0) return egg(new T.Color(col).getHex());
    const c = new T.Color(col).getHex();
    return i === 0 ? cutePhoenix(c, st === 1) : i === 1 ? cuteDragon(c, st === 1) : cuteTiger(st === 1, false);
  }
  function scroll(txt) {
    const g = new T.Group();
    const paper = new T.Mesh(new T.PlaneGeometry(2.4, 2.8), new T.MeshStandardMaterial({ map: texText(txt || "秘\n笈", 120, 140, "#f3e2b8", "#5a2d0c", "bold 50px serif"), side: T.DoubleSide, roughness: 0.85 }));
    g.add(paper);
    [1.45, -1.45].forEach((y) => { g.add(cyl(0.16, 0.16, 2.8, P(0x7a3e1d, { roughness: 0.4 }), 0, y, 0, 16)).children[g.children.length - 1].rotation.z = Math.PI / 2; [-1, 1].forEach((s) => g.add(ball(0.2, GOLD(), 1.45 * s, y, 0))); });
    g.rotation.set(-0.15, 0.35, 0.08);
    return g;
  }
  function roof(w, col) { const r = mesh(new T.ConeGeometry(w, w * 0.45, 4), P(col, { roughness: 0.5 }), 0, 0, 0); r.rotation.y = Math.PI / 4; return r; }
  function pagoda(wide) {
    const g = new T.Group(), red = P(0xb3261e, { roughness: 0.5 }), wall = P(0xf4ead2, { roughness: 0.8 }), rf = 0x2f5d50;
    const tiers = wide ? 2 : 3;
    let y = 0;
    g.add(mesh(new T.BoxGeometry(wide ? 3.6 : 2.6, 0.3, wide ? 2.2 : 2.6), P(0x9a9a9a, { roughness: 0.9 }), 0, -0.15, 0));
    for (let i = 0; i < tiers; i++) {
      const w = (wide ? 3.0 : 2.0) * (1 - i * 0.22), d = wide ? 1.6 * (1 - i * 0.2) : w;
      g.add(mesh(new T.BoxGeometry(w, 0.8, d), wall, 0, y + 0.4, 0));
      for (let k = -1; k <= 1; k += 2) g.add(cyl(0.07, 0.07, 0.8, red, (w / 2 - 0.1) * k, y + 0.4, d / 2, 8));
      g.add(mesh(new T.BoxGeometry(w * 0.3, 0.5, 0.05), red, 0, y + 0.3, d / 2 + 0.01));
      const r = roof(Math.max(w, d) * 0.95, rf); r.position.y = y + 0.95; r.scale.set(1, 1, wide ? d / w + 0.25 : 1); g.add(r);
      y += 1.05;
    }
    g.add(cyl(0.04, 0.04, 0.6, GOLD(), 0, y + 0.1, 0, 8));
    g.add(ball(0.12, GOLD(), 0, y + 0.45, 0));
    g.rotation.y = -0.5;
    return g;
  }
  function cave() {
    const g = new T.Group();
    const rock = P(0x6f7b72, { roughness: 0.95, flatShading: true });
    g.add(mesh(new T.ConeGeometry(2.4, 3.2, 7), rock, -0.6, 0.4, -1.0));
    g.add(mesh(new T.ConeGeometry(1.6, 2.4, 6), rock, 1.6, 0, -1.2));
    g.add(ball(0.9, P(0x3f8a4a, { roughness: 0.9, flatShading: true }), -1.8, -0.9, 0.2, 1, 0.6, 1));
    const p = pagoda(false); p.scale.setScalar(0.6); p.position.set(0.5, -1.0, 0.6); g.add(p);
    const sp = glowSprite(0x7fffd4, 2.2); sp.position.set(-0.4, -1.1, 1.2); g.add(sp);
    return g;
  }
  function crown() {
    const g = new T.Group();
    g.add(cyl(1.1, 1.0, 0.7, GOLD(), 0, 0, 0, 40));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const c = mesh(new T.ConeGeometry(0.25, 0.9, 8), GOLD(), Math.cos(a) * 1.0, 0.75, Math.sin(a) * 1.0); g.add(c); g.add(ball(0.1, GOLD(), Math.cos(a) * 1.0, 1.25, Math.sin(a) * 1.0)); }
    [0xe53935, 0x1e88e5, 0x43a047, 0xe53935].forEach((c, i) => { const a = (i / 4) * Math.PI * 2 + 0.4; g.add(ball(0.16, P(c, { roughness: 0.05, emissive: c, emissiveIntensity: 0.25 }), Math.cos(a) * 1.08, 0, Math.sin(a) * 1.08)); });
    g.rotation.x = 0.35;
    return g;
  }
  function jadeToken() {
    const g = new T.Group();
    const sh = new T.Shape(); sh.moveTo(-1, -1.5); sh.lineTo(1, -1.5); sh.lineTo(1, 1.0); sh.quadraticCurveTo(0, 1.9, -1, 1.0); sh.lineTo(-1, -1.5);
    const geo = new T.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 4 }); geo.translate(0, 0, -0.12);
    g.add(new T.Mesh(geo, P(0x4fbf8f, { roughness: 0.15, metalness: 0.05, emissive: 0x0d3a26, emissiveIntensity: 0.6 })));
    const face = new T.Mesh(new T.PlaneGeometry(1.4, 1.6), new T.MeshStandardMaterial({ map: texText("飛\n昇", 80, 100, null, "#f2c14e", "bold 40px serif"), transparent: true, roughness: 0.4 }));
    face.position.set(0, -0.1, 0.27); g.add(face);
    g.add(tube([[-0.2, 1.55, 0], [0, 2.0, 0], [0.2, 1.55, 0]], 0.06, GOLD()));
    const cl = cloud("", false, 9); cl.scale.setScalar(0.22); cl.position.set(0, -1.6, 0.4); g.add(cl);
    g.add(glowSprite(0x9fffd0, 3.2));
    return g;
  }
  function faxiang(i) {
    if (i === 1) return dragon(0x2fae7a, false);
    if (i === 2) {
      const g = new T.Group(), m = P(0xffffff, { roughness: 0.6, emissive: 0x3355aa, emissiveIntensity: 0.15 });
      g.add(mesh(new T.CapsuleGeometry(0.55, 1.0, 6, 14), m, 0, 0, 0)).children[0].rotation.z = Math.PI / 2;
      const hd = pivot(1.0, 0.55, 0); hd.add(ball(0.5, m)); hd.add(mesh(new T.ConeGeometry(0.22, 0.6, 10), m, 0.55, -0.1, 0)).children[1].rotation.z = -Math.PI / 2;
      [-1, 1].forEach((s) => { hd.add(mesh(new T.ConeGeometry(0.16, 0.5, 8), m, -0.05, 0.5, 0.25 * s)); hd.add(ball(0.06, P(0x6a2dbd, { emissive: 0x6a2dbd }), 0.35, 0.12, 0.22 * s)); });
      g.add(hd);
      for (let k = 0; k < 9; k++) { const a = -0.2 + (k / 8) * 2.2; g.add(tube([[-0.8, 0, 0], [-1.4, Math.sin(a) * 0.8, Math.cos(a) * 0.6], [-2.0, Math.sin(a) * 1.8, Math.cos(a) * 1.3]], 0.12, m, 12)); }
      g.add(glowSprite(0x9fb8ff, 3.5));
      return g;
    }
    const g = new T.Group(), gm = P(0xf2b632, { metalness: 0.85, roughness: 0.25, emissive: 0x553300, emissiveIntensity: 0.4 });
    g.add(ball(1.0, gm, 0, -0.6, 0, 1.3, 0.8, 1));
    g.add(ball(0.7, gm, 0, 0.5, 0, 1, 1.1, 0.9));
    g.add(ball(0.48, gm, 0, 1.45, 0));
    g.add(ball(0.18, gm, 0, 1.95, 0));
    const halo = mesh(new T.TorusGeometry(0.85, 0.06, 8, 40), P(0xffe08a, { emissive: 0xffaa00, emissiveIntensity: 0.9 }), 0, 1.45, -0.5); g.add(halo);
    const a = glowSprite(0xffcc55, 4.5); a.position.y = 0.6; g.add(a);
    return g;
  }
  function lantern3() {
    const g = new T.Group();
    g.add(lathe([[0.001, -1.1], [0.55, -1.05], [1.05, -0.5], [1.15, 0], [1.05, 0.5], [0.55, 1.05], [0.001, 1.1]], P(0xd62424, { roughness: 0.4, emissive: 0x661010, emissiveIntensity: 0.6 }), 12));
    [1.1, -1.1].forEach((y) => g.add(cyl(0.55, 0.55, 0.22, GOLD(), 0, y, 0, 20)));
    for (let i = 0; i < 5; i++) g.add(cyl(0.03, 0.03, 1.1, GOLD(), -0.24 + i * 0.12, -1.75, 0.3, 6));
    g.add(cyl(0.03, 0.03, 0.6, P(0x7a4b12), 0, 1.5, 0, 6));
    const f = new T.Mesh(new T.PlaneGeometry(0.9, 0.9), new T.MeshBasicMaterial({ map: texText("福", 64, 64, null, "#ffd54a"), transparent: true }));
    f.position.set(0, 0, 1.13); g.add(f);
    g.add(glowSprite(0xff7a30, 3.2));
    return g;
  }
  function maiSprig() {
    const g = new T.Group(), bark = P(0x5b3a1e, { roughness: 0.95 });
    g.add(tube([[-1.6, -1.6, 0], [-0.4, -0.3, 0], [0.6, 0.6, 0], [1.6, 1.8, 0]], 0.12, bark, 20));
    g.add(tube([[-0.2, -0.1, 0], [0.8, -0.3, 0.2], [1.6, -0.1, 0]], 0.07, bark, 10));
    [[-0.9, -0.8], [0.0, 0.3], [0.9, 1.0], [1.5, 1.9], [1.0, -0.2], [1.7, 0.0], [0.3, -0.4]].forEach(([x, y], i) => { const f = flower(i === 2 ? 0xff9fb8 : 0xffd23f, 0xe07b00); f.scale.setScalar(0.32); f.position.set(x, y, 0.3); f.rotation.set(0.3, 0.3 * i, i); g.add(f); });
    return g;
  }
  function medallion(emoji) {
    const g = new T.Group();
    const c = cyl(1.4, 1.4, 0.3, GOLD(), 0, 0, 0, 48); c.rotation.x = Math.PI / 2; g.add(c);
    const rim = mesh(new T.TorusGeometry(1.35, 0.12, 10, 48), GOLD(), 0, 0, 0.12); g.add(rim);
    const f = new T.Mesh(new T.CircleGeometry(1.1, 48), new T.MeshStandardMaterial({ map: texText(emoji, 128, 128, "#b3261e", "#fff", "84px serif"), roughness: 0.5 }));
    f.position.z = 0.16; g.add(f);
    g.add(glowSprite(0xffd54a, 4.2));
    g.rotation.y = -0.3;
    return g;
  }
  function santaBust() { const s = santa(); s.userData.tick(0.25); s.rotation.y = 1.25; return s; }
  function giftBox() { const g = giftSack(); return g; }
  const ICON = {
    xp: () => gem(0x5ec8ff), streak: flame, hours: hourglass, items: () => { const g = new T.Group(); const a = gourd(0xd98a1e); a.position.x = -0.5; g.add(a); const t = talisman(); t.position.set(1.0, -0.2, 0.4); t.rotation.set(0, -0.4, 0.15); g.add(t); return g; },
    robe: (o) => robe(o.col || "#888"), cave, title: crown, museum: () => pagoda(true), tien: jadeToken, manual: () => scroll(),
    art: (o) => artifact(o.sid, o.ci, o.col, o.lv || 0),
    pet: (o) => (o.i == null ? (() => { const g = new T.Group(); [0xe0533d, 0x5fa8d3, 0xe8b931].forEach((c, k) => { const e = egg(c); e.scale.setScalar(0.62); e.position.set((k - 1) * 1.35, k === 1 ? 0.2 : 0, k === 1 ? -0.4 : 0); g.add(e); }); return g; })() : pet(o.i, o.st, o.col)),
    fly: (o) => ({ kiem: () => { const g = new T.Group(); const s = sword(0x5fa8d3, 0, 1); s.rotation.z = -Math.PI / 2; g.add(s); const c = cloud("", false, 4); c.scale.setScalar(0.28); c.position.set(0, -0.7, 0); g.add(c); return g; }, dan: () => gourd(0x8e3fbf, 1), phap: () => scroll("玉\n簡"), am: () => cutePhoenix(0x3fb39a, false), the: () => cuteTiger(false, true), phu: () => { const t = talisman("飛", 1.6, 2.2); t.rotation.set(0.2, -0.4, 0.5); return t; } }[o.sid] || (() => sword(0x5fa8d3, 0, 1)))(),
    fx: (o) => (o.i == null ? (() => { const g = new T.Group(); const s = ball(0.9, P(0xb39dff, { roughness: 0.05, emissive: 0x6a4cff, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 })); g.add(s); g.add(glowSprite(0x9a7dff, 4)); return g; })() : faxiang(o.i)),
    noel24: xmasTree, noel25: snowman, mascot: (o) => medallion(o.e || "🐐"), tet1: () => { const l = lixi(); l.rotation.set(0.1, -0.5, 0.15); return l; }, tet2: maiSprig, tet3: lantern3, khaibut: () => { const g = new T.Group(); const pp = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), new T.MeshStandardMaterial({ map: texText("春", 128, 128, "#d32f2f", "#ffd54a", "bold 96px serif"), side: T.DoubleSide, roughness: 0.7 })); pp.rotation.z = Math.PI / 4; pp.position.set(-0.4, 0.2, -0.6); g.add(pp); const b = brush(0xd0342c, 0); b.position.set(0.5, 0, 0.4); g.add(b); return g; }, gift: giftBox, lantern: lantern3,
  };
  const iconCache = {};
  FX3.icon = function (kind, o) {
    o = o || {};
    const k = kind + JSON.stringify(o);
    if (iconCache[k]) return iconCache[k];
    if (!ICON[kind]) return null;
    FX3._m.__ic = () => ICON[kind](o);
    return (iconCache[k] = FX3.view("__ic", 128, 128, 0, o.ry));
  };

  FX3.stop = function () { clear(); cur = ""; if (R && R.domElement.parentNode) R.domElement.remove(); };

  /* ---------- ảnh chụp 3D: dây trang trí header, xe tuần lộc cho popup ---------- */
  let snapR = null;
  function envFor(r) {
    if (r.__env) return r.__env;
    const pm = new T.PMREMGenerator(r), es = new T.Scene();
    es.background = new T.Color(0x16171c);
    const bx = (c, k, x, y, z, sx, sy, sz) => { const m = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); es.add(m); };
    bx(0xffffff, 2.2, 0, 9, 0, 10, 0.5, 10);
    bx(0xfff0d8, 1.1, -9, 2, 3, 0.5, 6, 8);
    bx(0xcfe0ff, 0.8, 9, 1, -2, 0.5, 5, 8);
    bx(0x2a2420, 1, 0, -6, 0, 30, 0.5, 30);
    r.__env = pm.fromScene(es, 0.04).texture;
    pm.dispose();
    return r.__env;
  }
  function snapRender(build, w, h, ortho) {
    if (!snapR) { snapR = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); }
    snapR.setPixelRatio(2);
    snapR.setSize(w, h, false);
    const sc = new T.Scene();
    const cm = ortho || new T.PerspectiveCamera(FOV, w / h, 1, 400);
    if (!ortho) cm.position.set(0, 0, CZ);
    sc.add(new T.HemisphereLight(0xffffff, 0xb8a898, 0.55));
    const d = new T.DirectionalLight(0xfff4e0, 0.9);
    d.position.set(-30, 45, 60);
    sc.add(d);
    sc.environment = envFor(snapR);
    build(sc, cm);
    snapR.render(sc, cm);
    return snapR.domElement.toDataURL("image/png");
  }
  const gCache = {};
  FX3.garland = function (fest) {
    if (gCache[fest]) return gCache[fest];
    const cam2 = new T.OrthographicCamera(0, 120, 11, -11, -50, 50);
    const url = snapRender((sc) => {
      const wave = [];
      for (let x = -10; x <= 130; x += 5) wave.push([x, 7 - 7 * Math.sin(((x % 60) / 60) * Math.PI), 0]);
      if (fest === "noel") {
        const gm = [M(0x1f7a3a, { r: 0.7 }), M(0x2fa34f, { r: 0.7 }), M(0x15602b, { r: 0.7 })];
        sc.add(tube(wave, 1.6, gm[0], 120));
        let seed = 7;
        const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
        for (let x = 0; x < 120; x += 0.9) {
          const y = 7 - 7 * Math.sin(((x % 60) / 60) * Math.PI);
          const n = mesh(G("needle", () => new T.ConeGeometry(0.35, 2.4, 6)), gm[Math.floor(rnd() * 3)], x, y + (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 2);
          n.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
          sc.add(n);
        }
        [[18, 0xe53935], [42, 0xfdd835], [78, 0x1e88e5], [102, 0xe53935]].forEach(([x, c]) => {
          const y = 7 - 7 * Math.sin(((x % 60) / 60) * Math.PI) - 3.2;
          sc.add(ball(2.3, M(c, { r: 0.12, m: 0.45, e: c, ei: 0.25 }), x, y, 2));
          sc.add(cyl(0.8, 0.8, 1, GOLD(), x, y + 2.3, 2, 12));
        });
      } else {
        sc.add(tube(wave, 0.7, M(0xc81d1d, { r: 0.4 }), 120));
        for (let x = 6; x < 120; x += 12) {
          const y = 7 - 7 * Math.sin(((x % 60) / 60) * Math.PI);
          if (x % 24 === 6) {
            const l = pivot(x, y - 3.6, 2);
            l.add(ball(2.3, M(0xd62424, { r: 0.35, e: 0x550000, ei: 0.4 }), 0, 0, 0, 1.15, 1, 1));
            l.add(cyl(1.2, 1.2, 0.6, GOLD(), 0, 2.3, 0, 16));
            l.add(cyl(1.2, 1.2, 0.6, GOLD(), 0, -2.3, 0, 16));
            l.add(cyl(0.18, 0.05, 2.4, GOLD(), 0, -3.8, 0, 6));
            sc.add(l);
          } else {
            const c = cyl(1.6, 1.6, 0.4, GOLD(), x, y - 1.2, 2, 24);
            c.rotation.x = Math.PI / 2;
            sc.add(c);
            sc.add(mesh(G("bx", () => new T.BoxGeometry(1, 1, 1)), M(0x7a4b12, { r: 0.6 }), x, y - 1.2, 2.25, 0.9, 0.9, 0.1));
          }
        }
      }
    }, 240, 44, cam2);
    return (gCache[fest] = 'url("' + url + '")');
  };
  const sCache = {};
  FX3.snap = function (what) {
    if (sCache[what]) return sCache[what];
    return (sCache[what] = FX3.view("sleighTeam", 400, 140, 0, 0.3));
  };
})();
