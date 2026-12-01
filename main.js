const { Plugin, ItemView, debounce } = require("obsidian");

// Sakura night view: one blossom per note on a realistic cherry branch, under a moon (the moon opens Home).
const VIEW = "sakura-view", FPS = 30;
const DW = 760, DH = 900, U = 760; // design space; the scene is scaled to fit the sidebar
const BLOSSOM = "#cdb8cc", BUD = "#3a2a38", DRIFT = "rgba(205,184,204,0.8)";
const BARK = ["#7a6a60", "rgba(170,150,138,0.7)", "rgba(230,218,205,0.7)"];
const MOON = { x: DW * 0.25, y: DH * 0.3, r: U * 0.07 };

// One side branch per subject. Edit this list for your vault. First matching branch wins.
// tags: note tags. folders: the note's top-level folder. topics: note names inside Topics/.
// The first six grow on the main limb; the rest grow on the small top-left limb. "Other" (last) catches everything else.
const BRANCHES = [
  { name: "Side projects", tags: ["side-project"], topics: [] }, // first so it wins over Code and the Projects folder
  { name: "Math", tags: ["math", "calculus", "linear-algebra", "statistics"], topics: ["Calculus", "Linear algebra", "Statistics"] },
  { name: "Science", tags: ["physics", "chemistry", "biology"], topics: ["Physics", "Chemistry", "Biology"] },
  { name: "Code", tags: ["programming", "python", "javascript", "git"], topics: ["Programming"] },
  { name: "Work", tags: ["work", "internship", "business"], topics: ["Business"] },
  { name: "Career", tags: ["career", "resume"], topics: ["Career"], folders: ["Career"] },
  { name: "Projects", tags: [], topics: [], folders: ["Projects", "Sessions"] },
  { name: "Other", tags: [], topics: [] },
];

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function mix(hex, to, f) { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; }

// ---------- layout ----------
let phase = 0;
function curve(p0, p1, p2, n, wob) { const pts = []; const ph = (phase += 1.7);
  for (let i = 0; i <= n; i++) { const t = i / n, mt = 1 - t;
    const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x, y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
    const j = wob * U * Math.sin(Math.PI * t) * (Math.sin(t * 5 + ph) * 0.7 + Math.sin(t * 11 + ph * 2) * 0.3); // smooth organic wobble
    pts.push({ x: x + j, y: y - j * 0.5 }); }
  return pts; }
function spray(base, ang, len, bend, n, wob) {
  const end = { x: base.x + Math.cos(ang) * len, y: base.y + Math.sin(ang) * len };
  const mid = { x: base.x + Math.cos(ang + bend) * len * 0.55, y: base.y + Math.sin(ang + bend) * len * 0.55 };
  return curve(base, mid, end, n, wob); }

function layout(items) {
  phase = 0;
  const r = rng(5), wob = 0.014, out = { strokes: [], blossoms: [], leaves: [], buds: [] };
  const limb = curve({ x: DW * 1.03, y: -DH * 0.03 }, { x: DW * 0.78, y: DH * 0.42 }, { x: DW * 0.38, y: DH * 0.92 }, 44, wob * 0.6);
  out.strokes.push({ pts: limb, w0: U * 0.022, w1: U * 0.005, kind: "limb", anchor: "top" });
  const groups = BRANCHES.map((b, i) => ({ i, list: items.filter((it) => it.branch === i && !it.home) })).filter((g) => g.list.length);
  const mainG = groups.filter((g) => g.i < 6), secG = groups.filter((g) => g.i >= 6);
  const at = (pts, t) => pts[Math.round(t * (pts.length - 1))];
  const dirAt = (pts, t) => { const i = Math.round(t * (pts.length - 2)); return Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x); };

  function grow(base, ang, g, scale, rr) {
    const len = U * scale * Math.min(0.48, 0.18 + 0.006 * g.list.length);
    const pts = spray(base, ang, len, (rr() - 0.5) * 0.5, 12, wob);
    out.strokes.push({ pts, w0: U * 0.010 * scale, w1: U * 0.0016, kind: "branch" });
    const per = 3, nT = Math.max(2, Math.ceil(g.list.length / per));
    for (let k = 0; k < nT; k++) {
      const t = 0.12 + 0.86 * (k + 0.5) / nT, b = at(pts, t), side = k % 2 ? 1 : -1;
      const ta = dirAt(pts, Math.min(0.98, t)) + side * (0.55 + rr() * 0.5);
      const tp = spray(b, ta, U * (0.05 + rr() * 0.05) * scale, side * 0.3, 5, wob * 0.25);
      out.strokes.push({ pts: tp, w0: U * 0.0045 * scale, w1: U * 0.0011, kind: "twig" });
      const tip = tp[tp.length - 1]; out.buds.push({ x: tip.x, y: tip.y, r: U * 0.0045 });
      if (rr() < 0.55) out.leaves.push({ x: b.x, y: b.y, a: ta + side * 0.9, s: U * (0.03 + rr() * 0.015), c: rr() < 0.5 ? "#6f7d3c" : "#8a5f3a" });
      const notes = g.list.slice(k * per, (k + 1) * per);
      const n = notes.length + Math.round(notes.length * 1.3); // lush: decorative blossoms around the real ones
      for (let j = 0; j < n; j++) {
        const p = tp[1 + Math.floor(rr() * (tp.length - 1))], note = notes[j];
        // real notes are open flowers; filler mixes buds, half-open and open
        const stage = note ? (rr() < 0.75 ? 2 : 1) : (rr() < 0.45 ? 0 : rr() < 0.6 ? 1 : 2);
        out.blossoms.push({ path: note ? note.path : null, x: p.x + (rr() - 0.5) * U * 0.045, y: p.y + (rr() - 0.5) * U * 0.045,
          r: U * (note ? 0.012 + rr() * 0.005 : 0.008 + rr() * 0.005), rot: rr() * 6.28, stage });
      }
    }
  }
  mainG.forEach((g, k) => {
    const rr = rng(hash(BRANCHES[g.i].name)), n = mainG.length, t = 0.14 + 0.78 * (n === 1 ? 0.5 : k / (n - 1));
    const right = k % 3 === 1, side = right ? -1 : 1; // most branches grow away from the right edge
    grow(at(limb, t), dirAt(limb, t) + side * (0.75 + rr() * 0.35), g, right ? 0.55 : 1, rr);
  });
  const l2 = curve({ x: -DW * 0.03, y: DH * 0.13 }, { x: DW * 0.18, y: DH * 0.05 }, { x: DW * 0.42, y: DH * 0.1 }, 24, wob * 0.6);
  out.strokes.push({ pts: l2, w0: U * 0.012, w1: U * 0.003, kind: "limb", anchor: "left" });
  secG.forEach((g, k) => { const rr = rng(hash(BRANCHES[g.i].name)), t = 0.4 + 0.45 * k; grow(at(l2, t), dirAt(l2, t) + (k % 2 ? 0.9 : -0.9), g, 0.7, rr); });
  out.blossoms.sort((a, b) => (a.path ? 1 : 0) - (b.path ? 1 : 0)); // real notes drawn on top so they stay clickable
  return fit(out);
}

// As the vault grows, shrink the tree toward the top-right corner the limb hangs from so nothing leaves the frame.
function fit(s) {
  const pts = [...s.blossoms, ...s.buds, ...s.leaves, ...s.strokes.filter((st) => st.kind !== "limb").flatMap((st) => st.pts)];
  const m = 20, xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(1, (DW - 2 * m) / Math.max(1, x1 - x0), (DH - 2 * m) / Math.max(1, y1 - y0));
  // scale toward the top-right corner, then nudge back inside any edge still crossed
  const sx = (x) => DW - (DW - x) * k, sy = (y) => y * k;
  const dx = Math.min(0, DW - m - sx(x1)) || Math.max(0, m - sx(x0)), dy = Math.max(0, m - sy(y0)) || Math.min(0, DH - m - sy(y1));
  if (k < 1 || dx || dy) for (const p of new Set([...pts, ...s.strokes.flatMap((st) => st.pts)])) { p.x = sx(p.x) + dx; p.y = sy(p.y) + dy; }
  if (k < 1) for (const b of [...s.blossoms, ...s.buds]) b.r *= Math.max(0.6, k);
  return s;
}

// ---------- drawing ----------
function poly(st) { const L = [], R = [], n = st.pts.length;
  for (let i = 0; i < n; i++) { const p = st.pts[i], q = st.pts[Math.min(n - 1, i + 1)], o = st.pts[Math.max(0, i - 1)];
    const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    const w = (st.w0 + (st.w1 - st.w0) * (i / (n - 1))) * (1 + 0.1 * Math.sin(i * 0.9 + n)) / 2;
    L.push({ x: p.x + nx * w, y: p.y + ny * w, nx, ny, w }); R.push({ x: p.x - nx * w, y: p.y - ny * w }); }
  return { L, R }; }
function fillPoly(c, P) { c.beginPath(); c.moveTo(P.L[0].x, P.L[0].y); for (const p of P.L) c.lineTo(p.x, p.y);
  for (let i = P.R.length - 1; i >= 0; i--) c.lineTo(P.R[i].x, P.R[i].y); c.closePath(); c.fill(); }
function bark(c, st, r) { // realistic cherry bark: lit side, shadow edge, lenticel bands, moss on the limbs
  const P = poly(st); c.fillStyle = BARK[0]; fillPoly(c, P);
  c.fillStyle = BARK[1]; fillPoly(c, { L: P.L.map((p) => ({ x: p.x - p.nx * p.w * 0.1, y: p.y - p.ny * p.w * 0.1 })), R: P.L.map((p, i) => ({ x: (p.x + st.pts[i].x) / 2, y: (p.y + st.pts[i].y) / 2 })) });
  c.strokeStyle = "rgba(20,16,24,0.6)"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(P.R[0].x, P.R[0].y); for (const p of P.R) c.lineTo(p.x, p.y); c.stroke();
  c.strokeStyle = BARK[2]; c.lineWidth = 1.3;
  if (st.kind !== "twig") for (let i = 1; i < st.pts.length - 1; i++) if (r() < 0.55) { const p = st.pts[i], L = P.L[i], s = 0.2 + r() * 0.5;
    c.beginPath(); c.moveTo(p.x + L.nx * L.w * s, p.y + L.ny * L.w * s); c.lineTo(p.x - L.nx * L.w * (s - 0.3), p.y - L.ny * L.w * (s - 0.3)); c.stroke(); }
  if (st.kind === "limb") for (let i = 2; i < st.pts.length; i++) if (r() < 0.25) { const L = P.L[i]; c.fillStyle = r() < 0.5 ? "rgba(98,120,52,0.8)" : "rgba(130,150,70,0.7)";
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(L.x + (r() - 0.5) * 4, L.y + (r() - 0.5) * 3, 1 + r() * 1.5, 0, 6.283); c.fill(); } }
}
function leaf(c, l) { c.save(); c.translate(l.x, l.y); c.rotate(l.a); c.fillStyle = l.c;
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l.s * 0.5, -l.s * 0.35, l.s, 0); c.quadraticCurveTo(l.s * 0.5, l.s * 0.35, 0, 0); c.fill();
  c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(l.s * 0.9, 0); c.stroke(); c.restore(); }
function notchPetal(c, L, wd) { // cherry petal pointing +x with the notched tip
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.35, -wd, L * 0.98, -wd * 0.55); c.quadraticCurveTo(L * 1.02, -wd * 0.2, L * 0.84, 0);
  c.quadraticCurveTo(L * 1.02, wd * 0.2, L * 0.98, wd * 0.55); c.quadraticCurveTo(L * 0.35, wd, 0, 0); c.closePath(); }
function flower(c, b) {
  for (let k = 0; k < 5; k++) { c.save(); c.translate(b.x, b.y); c.rotate(b.rot + k * 6.283 / 5);
    const g = c.createLinearGradient(0, 0, b.r * 1.1, 0); g.addColorStop(0, mix(BLOSSOM, "#5a4a6e", 0.45)); g.addColorStop(0.45, BLOSSOM); g.addColorStop(1, mix(BLOSSOM, "#ffffff", 0.45));
    c.fillStyle = g; notchPetal(c, b.r * 1.1, b.r * 0.5); c.fill();
    c.strokeStyle = mix(BLOSSOM, "#5a4a6e", 0.35); c.lineWidth = 0.35;
    for (const v of [-0.18, 0, 0.18]) { c.beginPath(); c.moveTo(b.r * 0.15, 0); c.quadraticCurveTo(b.r * 0.5, v * b.r, b.r * 0.85, v * b.r * 1.6); c.stroke(); }
    c.restore(); }
  c.fillStyle = mix(BLOSSOM, "#4a3a5a", 0.6); c.beginPath(); c.arc(b.x, b.y, b.r * 0.22, 0, 6.283); c.fill();
  c.strokeStyle = mix(BLOSSOM, "#4a3a55", 0.5); c.lineWidth = 0.5;
  for (let k = 0; k < 12; k++) { const a = b.rot + k * 6.283 / 12, x = b.x + Math.cos(a) * b.r * 0.5, y = b.y + Math.sin(a) * b.r * 0.5;
    c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(x, y); c.stroke(); c.fillStyle = "#e3b94f"; c.beginPath(); c.arc(x, y, Math.max(0.6, b.r * 0.07), 0, 6.283); c.fill(); }
}
function blossom(c, b) {
  if (b.stage === 2) return flower(c, b);
  c.save(); c.translate(b.x, b.y); c.rotate(b.rot);
  if (b.stage === 0) { // bud
    c.strokeStyle = "#4a3a33"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, 0); c.lineTo(-b.r * 0.6, 0); c.stroke();
    c.fillStyle = mix(BLOSSOM, "#6a5a7a", 0.55); c.beginPath(); c.ellipse(b.r * 0.35, 0, b.r * 0.55, b.r * 0.32, 0, 0, 6.283); c.fill();
    c.fillStyle = "#5a3d2e"; c.beginPath(); c.ellipse(0, 0, b.r * 0.22, b.r * 0.2, 0, 0, 6.283); c.fill();
  } else { // half-open
    c.fillStyle = "#5a3d2e"; c.beginPath(); c.ellipse(-b.r * 0.1, 0, b.r * 0.2, b.r * 0.18, 0, 0, 6.283); c.fill();
    for (const a of [-0.45, 0.45, 0]) { c.save(); c.rotate(a); c.fillStyle = a ? mix(BLOSSOM, "#6a5a7a", 0.25) : BLOSSOM; notchPetal(c, b.r * 0.9, b.r * 0.42); c.fill(); c.restore(); }
  }
  c.restore();
}
function sky(c, w, h) { // view-space: navy gradient, grain, faint stars
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#1b2438"); g.addColorStop(1, "#0b1020"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = rng(7);
  for (let i = 0; i < (w * h) / 500; i++) { c.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.15)" : "rgba(255,255,255,0.03)"; c.fillRect(r() * w, r() * h, 1 + r(), 1 + r()); }
  for (let i = 0; i < (w * h) / 3600; i++) { const x = r() * w, y = r() * h * 0.8, b = r();
    c.fillStyle = `rgba(230,235,255,${0.15 + b * b * 0.55})`; c.beginPath(); c.arc(x, y, b > 0.93 ? 1.3 : 0.6 + b * 0.4, 0, 6.283); c.fill();
    if (b > 0.97) { c.strokeStyle = "rgba(230,235,255,0.25)"; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke(); } }
}
function moon(c) { const { x: mx, y: my, r: R } = MOON;
  const halo = c.createRadialGradient(mx, my, R, mx, my, R * 4); halo.addColorStop(0, "rgba(240,232,210,0.22)"); halo.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = halo; c.fillRect(mx - R * 4, my - R * 4, R * 8, R * 8);
  c.save(); c.beginPath(); c.arc(mx, my, R, 0, 6.283); c.clip();
  const body = c.createRadialGradient(mx - R * 0.3, my - R * 0.3, R * 0.1, mx, my, R); body.addColorStop(0, "#f6efdc"); body.addColorStop(1, "#d9ceb0");
  c.fillStyle = body; c.fillRect(mx - R, my - R, R * 2, R * 2);
  const r = rng(77);
  for (const [dx, dy, s] of [[-0.3, -0.2, 0.38], [0.15, -0.35, 0.28], [0.25, 0.15, 0.32], [-0.1, 0.35, 0.22], [-0.45, 0.2, 0.18]]) { // maria
    c.fillStyle = "rgba(150,140,120,0.35)"; c.beginPath(); c.ellipse(mx + dx * R, my + dy * R, s * R, s * R * 0.8, r() * 3, 0, 6.283); c.fill(); }
  for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = r() * R * 0.85, s = R * (0.03 + r() * 0.06), x = mx + Math.cos(a) * d, y = my + Math.sin(a) * d; // craters
    c.fillStyle = "rgba(120,110,95,0.35)"; c.beginPath(); c.arc(x, y, s, 0, 6.283); c.fill();
    c.strokeStyle = "rgba(255,250,235,0.35)"; c.lineWidth = 0.6; c.beginPath(); c.arc(x - s * 0.2, y - s * 0.2, s, 3.4, 5.6); c.stroke(); }
  const shade = c.createRadialGradient(mx - R * 0.4, my - R * 0.4, R * 0.5, mx, my, R * 1.05); shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(40,40,60,0.35)");
  c.fillStyle = shade; c.fillRect(mx - R, my - R, R * 2, R * 2); c.restore();
}
function signature(c, vh) { // faint vertical signature down the left edge, ending near the bottom of the panel
  const txt = "STUDIO XIE · 谢 · EST.2026".split(""), y0 = vh - 30 - txt.length * 14;
  c.save(); c.fillStyle = "rgba(240,232,210,0.45)"; c.font = "12px 'Songti SC','PingFang SC',serif"; c.textAlign = "center";
  txt.forEach((ch, i) => ch !== " " && c.fillText(ch, 22, y0 + i * 14)); c.restore();
}
function sealAndLogo(c, logo, vw, vh) { // steel-blue 缘分 (yuanfen, fate) seal with the Studio Xie logo below it, bottom-right of the panel
  const lw = 74, lh = logo ? lw * logo.height / logo.width : 68, lx = vw - lw - 18, ly = vh - lh - 16;
  if (logo) c.drawImage(logo, lx, ly, lw, lh);
  const sw = 30, sh = 56, sx = lx + (lw - sw) / 2, sy = ly - sh - 8;
  c.fillStyle = "#3d5066"; c.beginPath(); c.roundRect(sx, sy, sw, sh, 3); c.fill();
  c.strokeStyle = "rgba(233,225,207,0.6)"; c.lineWidth = 1.3; c.beginPath(); c.roundRect(sx, sy, sw, sh, 3); c.stroke();
  c.lineWidth = 1; c.strokeRect(sx + 2.5, sy + 2.5, sw - 5, sh - 5);
  c.fillStyle = "rgba(240,232,210,0.95)"; c.font = "bold 21px 'Songti SC','STSong','PingFang SC',serif"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("缘", sx + sw / 2, sy + sh * 0.29); c.fillText("分", sx + sw / 2, sy + sh * 0.72);
}
function moonlightLogo(img) { // logo ink -> moonlight cream, white paper -> transparent
  const off = document.createElement("canvas"); off.width = img.width; off.height = img.height;
  const o = off.getContext("2d"); o.drawImage(img, 0, 0); const d = o.getImageData(0, 0, off.width, off.height);
  for (let i = 0; i < d.data.length; i += 4) { const lum = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
    d.data[i] = 240; d.data[i + 1] = 232; d.data[i + 2] = 210; d.data[i + 3] = Math.max(0, 255 - lum) * 0.85; }
  o.putImageData(d, 0, 0); return off;
}

// ---------- view ----------
class SakuraView extends ItemView {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; this.petals = []; this.hover = null; this.key = ""; }
  getViewType() { return VIEW; }
  getDisplayText() { return "Sakura"; }
  getIcon() { return "flower"; }

  async onOpen() {
    this.contentEl.addClass("sakura-view");
    this.canvas = this.contentEl.createEl("canvas");
    this.ctx = this.canvas.getContext("2d");
    this.layer = document.createElement("canvas"); // the painted scene, redrawn only when notes or size change
    const img = new Image();
    img.onload = () => { this.logo = moonlightLogo(img); this.rebuild(true); };
    img.src = this.app.vault.adapter.getResourcePath(`${this.plugin.manifest.dir}/logo.png`);
    const soon = debounce(() => this.rebuild(), 600, true);
    this.ro = new ResizeObserver(() => this.rebuild()); // size is part of the rebuild key, so unchanged sizes are skipped
    this.ro.observe(this.contentEl);
    for (const ev of ["create", "delete", "rename"]) this.registerEvent(this.app.vault.on(ev, soon));
    this.registerEvent(this.app.metadataCache.on("changed", soon)); // tag edits; skipped if nothing moved
    this.registerDomEvent(this.canvas, "mousemove", (e) => { this.hover = this.hit(e); this.canvas.style.cursor = this.hover ? "pointer" : "default"; });
    this.registerDomEvent(this.canvas, "mouseleave", () => (this.hover = null));
    this.registerDomEvent(this.canvas, "click", (e) => {
      const b = this.hit(e); if (!b) return;
      const file = this.app.vault.getAbstractFileByPath(b.path);
      if (file) this.app.workspace.getLeaf(false).openFile(file);
    });
    this.rebuild(true);
    const loop = (t) => {
      this.raf = requestAnimationFrame(loop);
      // Skip work when hidden (sidebar collapsed, other tab) and cap the frame rate.
      if (document.hidden || !this.contentEl.offsetParent || t - (this.lastDraw || 0) < 1000 / FPS) return;
      this.draw(t / 1000); this.lastDraw = t;
    };
    this.raf = requestAnimationFrame(loop);
  }
  async onClose() { cancelAnimationFrame(this.raf); this.ro && this.ro.disconnect(); }

  items() {
    return this.app.vault.getMarkdownFiles().filter((f) => !f.path.startsWith("Templates/")).map((f) => {
      const fm = (this.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
      const tags = [].concat(fm.tags || []).map((t) => String(t).replace(/^#/, ""));
      const top = f.path.split("/")[0], isTopic = top === "Topics";
      let branch = BRANCHES.findIndex((b) =>
        (isTopic && b.topics.includes(f.basename)) || (!isTopic && (b.tags.some((t) => tags.includes(t)) || (b.folders || []).includes(top))));
      if (branch < 0) branch = BRANCHES.length - 1;
      return { path: f.path, branch, home: f.path === "Home.md" };
    }).sort((a, b) => (a.path < b.path ? -1 : 1));
  }

  rebuild(force) {
    const rect = this.contentEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const items = this.items();
    const key = `${rect.width}x${rect.height}|` + items.map((it) => it.branch + it.path).join("|");
    if (!force && key === this.key) return;
    this.key = key;
    const dpr = window.devicePixelRatio || 1;
    this.w = rect.width; this.h = rect.height; this.dpr = dpr;
    for (const c of [this.canvas, this.layer]) { c.width = rect.width * dpr; c.height = rect.height * dpr; }
    this.k = Math.min(this.w / DW, this.h / DH); this.tx = this.w - DW * this.k; this.ty = 0; // pin the design to the top-right
    this.scene = layout(items);
    // Limbs grow in from outside the frame: extend each base to the panel's real edge (fit and wide panels can pull it inward).
    const left = -this.tx / this.k - 12, top = -this.ty / this.k - 12;
    for (const st of this.scene.strokes) {
      if (!st.anchor) continue;
      const [a, b] = st.pts, horiz = st.anchor === "left";
      const t = horiz ? (left - a.x) / ((b.x - a.x) || 1) : (top - a.y) / ((b.y - a.y) || 1);
      if (t < 0) st.pts.unshift({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    this.paint();
    if (!this.petals.length) for (let i = 0; i < 18; i++) this.petals.push(this.newPetal(true));
  }

  paint() {
    const c = this.layer.getContext("2d"), { dpr, k, tx, ty, scene } = this, r = rng(13);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); sky(c, this.w, this.h);
    c.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    c.lineCap = "round"; c.lineJoin = "round";
    moon(c);
    for (const st of scene.strokes) bark(c, st, r);
    for (const l of scene.leaves) leaf(c, l);
    c.fillStyle = BUD; for (const b of scene.buds) { c.beginPath(); c.arc(b.x, b.y, b.r, 0, 6.283); c.fill(); }
    for (const b of scene.blossoms) blossom(c, b);
    const s = Math.max(0.6, Math.min(1, k)); // corner marks stay readable in a narrow sidebar
    c.setTransform(dpr * s, 0, 0, dpr * s, 0, 0); signature(c, this.h / s); sealAndLogo(c, this.logo, this.w / s, this.h / s);
  }

  newPetal(anywhere) {
    return { x: Math.random() * this.w, y: anywhere ? Math.random() * this.h : -10, s: 2 + Math.random() * 2.5,
      vy: 10 + Math.random() * 14, vx: -(4 + Math.random() * 8), rot: Math.random() * 6.28, ph: Math.random() * 6.28 };
  }

  hit(e) { // blossoms of real notes, or the moon (Home)
    if (!this.scene) return null;
    const rect = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left - this.tx) / this.k, my = (e.clientY - rect.top - this.ty) / this.k;
    let best = null, bd = 6;
    for (const b of this.scene.blossoms) { if (!b.path) continue; const d = Math.hypot(b.x - mx, b.y - my) - b.r; if (d < bd) { bd = d; best = b; } }
    if (!best && Math.hypot(MOON.x - mx, MOON.y - my) < MOON.r) best = { path: "Home.md", moon: true };
    return best;
  }

  draw(t) {
    const { ctx, w, h, scene } = this;
    if (!scene || !w) return;
    const dt = this.last ? Math.min(0.1, t - this.last) : 0; this.last = t;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.layer, 0, 0, w, h);
    // Only the open note's blossom and the hovered one are drawn live.
    ctx.save(); ctx.translate(this.tx, this.ty); ctx.scale(this.k, this.k);
    const active = this.app.workspace.getActiveFile();
    const live = scene.blossoms.filter((b) => b.path && (b === this.hover || (active && active.path === b.path)));
    for (const b of live) {
      const on = active && active.path === b.path, pulse = on ? 1.7 + Math.sin(t * 3) * 0.2 : 1.35;
      ctx.fillStyle = "rgba(205,184,204,0.25)"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * pulse * 1.6, 0, 6.283); ctx.fill();
      flower(ctx, { ...b, r: b.r * pulse });
    }
    if ((this.hover && this.hover.moon) || (active && active.path === "Home.md")) { // moon glows for Home
      ctx.fillStyle = `rgba(240,232,210,${0.12 + Math.sin(t * 2) * 0.04})`; ctx.beginPath(); ctx.arc(MOON.x, MOON.y, MOON.r * 1.5, 0, 6.283); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = DRIFT;
    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      p.y += p.vy * dt; p.x += (p.vx + Math.sin(t + p.ph) * 10) * dt; p.rot += dt * 1.2;
      if (p.y > h + 10 || p.x < -10) this.petals[i] = this.newPetal(false);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, 6.283); ctx.fill(); ctx.restore();
    }
  }
}

class SakuraPlugin extends Plugin {
  async onload() {
    this.registerView(VIEW, (leaf) => new SakuraView(leaf, this));
    this.addCommand({ id: "open", name: "Open sakura view", callback: () => this.open() });
    this.app.workspace.onLayoutReady(() => { if (!this.app.workspace.getLeavesOfType(VIEW).length) this.open(); });
  }
  async open() {
    const existing = this.app.workspace.getLeavesOfType(VIEW)[0];
    const leaf = existing || this.app.workspace.getRightLeaf(false);
    if (!existing) await leaf.setViewState({ type: VIEW, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
}

module.exports = SakuraPlugin;
module.exports.layout = layout;
module.exports.BRANCHES = BRANCHES;
