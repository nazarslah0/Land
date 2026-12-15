'use strict';
/* =====================================================================
   core.js — نموذج البيانات والهندسة والتراجع والحفظ
   الإحداثيات الداخلية بالمتر، محور Y للأسفل (يُعرض للمستخدم Y للأعلى)
   ===================================================================== */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const PI = Math.PI, R2D = 180 / PI, D2R = PI / 180;
const SZ = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189] };
const LT = { cont: [], dash: [5, 2.5], center: [10, 2.5, 2, 2.5], dot: [.6, 2] };   // مم على الورق
const LTN = { cont: 'متصل', dash: 'متقطع', center: 'محوري', dot: 'منقط' };
const LWS = [.13, .18, .25, .35, .5, .7, 1, 1.4];

/* إعدادات الرسم (تُحفظ مع المشروع) */
const ST = { theme: 'light', grid: true, gridStep: 10, snapStep: .5, snap: true, osnap: true, ortho: false, polar: false, sheets: true, cur: '0', prec: 2, dimH: 2.5, tol: 14 };
let OBJ = [], BLK = [], LAY = [], PG = { s: 'A3', o: 'l', sc: 1000, ox: 0, oy: 0 }, MT = {}, SEL = new Set(), nid = 0, UNDO = [], REDO = [];

const L0 = () => [
  { n: '0', ar: 'الافتراضية', c: 'auto', v: 1, l: 0 },
  { n: 'BOUNDARY', ar: 'حدود الأرض', c: '#e5484d', v: 1, l: 0 },
  { n: 'PLOTS', ar: 'القطع', c: '#e8873a', v: 1, l: 0 },
  { n: 'ROADS', ar: 'الشوارع', c: '#8a929e', v: 1, l: 0 },
  { n: 'SIDEWALK', ar: 'الأرصفة', c: '#2fb36d', v: 1, l: 0 },
  { n: 'DIMS', ar: 'الأبعاد', c: '#2bb0c9', v: 1, l: 0 },
  { n: 'TEXT', ar: 'النصوص', c: 'auto', v: 1, l: 0 },
  { n: 'TABLE', ar: 'الجداول', c: 'auto', v: 1, l: 0 },
  { n: 'AUX', ar: 'مساعدة', c: '#b565e0', v: 1, l: 0 },
  { n: 'REF', ar: 'صورة مرجعية', c: '#8a929e', v: 1, l: 0 }];
const IMGS = {};
const MT0 = () => ({ name: 'مخطط تقسيم أراضي', owner: '', loc: '', no: '', by: '', date: new Date().toISOString().slice(0, 10), frame: true, tb: false, north: false, bar: false });
LAY = L0(); MT = MT0();
const LY = n => LAY.find(l => l.n === n) || LAY[0];

/* ---------- أدوات عامة ---------- */
const fmt = v => { let s = (+v).toFixed(ST.prec); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; };
const rd = v => Math.round(v * 1e4) / 1e4;
const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cl = o => JSON.parse(JSON.stringify(o));
const mod360 = x => ((x % 360) + 360) % 360;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const angOf = (a, b) => Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * R2D;          // عكس عقارب الساعة موجب
const polarPt = (a, d, deg) => [a[0] + d * Math.cos(deg * D2R), a[1] - d * Math.sin(deg * D2R)];
const nx = (no, k) => /^\d+$/.test(no) ? String(+no + k) : no;
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const getO = id => OBJ.find(o => o.id === id);
const selO = () => OBJ.filter(o => SEL.has(o.id));
const nextNo = () => { let m = 0; OBJ.forEach(o => { if (o.k === 'plot' && /^\d+$/.test(o.no)) m = Math.max(m, +o.no); }); return String(m + 1); };
function dms(d) { d = mod360(d); let g = Math.floor(d), m = Math.floor((d - g) * 60), s = Math.round(((d - g) * 60 - m) * 60); if (s == 60) { s = 0; m++; } if (m == 60) { m = 0; g++; } return g + '°' + String(m).padStart(2, '0') + '′' + String(s).padStart(2, '0') + '″'; }
const AREA_U = a => `${fmt(a)} م²  |  ${(a / 2500).toFixed(3)} دونم  |  ${(a / 625).toFixed(2)} أولك  |  ${(a / 100).toFixed(2)} مشارة`;

/* ---------- هندسة ---------- */
const rot = (x, y, d) => { const a = d * D2R, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
const ctr = p => [p.x + p.w / 2, p.y + p.h / 2];
const corners = p => {
  if (p.q) return p.q.map(a => [p.x + a[0], p.y + a[1]]);
  const [c, d] = ctr(p);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [r, s] = rot(a * p.w / 2, b * p.h / 2, p.rot); return [c + r, d + s]; });
};
const pip = (m, c) => { let r = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const a = c[i], b = c[j]; if ((a[1] > m[1]) != (b[1] > m[1]) && m[0] < (b[0] - a[0]) * (m[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
const polyArea = c => { let s = 0; c.forEach((a, i) => { const b = c[(i + 1) % c.length]; s += a[0] * b[1] - b[0] * a[1]; }); return Math.abs(s) / 2; };
const plotArea = p => p.q ? polyArea(corners(p)) : p.w * p.h;
const perim = (c, closed = true) => c.reduce((s, a, i) => { if (i == c.length - 1 && !closed) return s; return s + dist(a, c[(i + 1) % c.length]); }, 0);
const centroid = c => { const n = c.length; return c.reduce((a, b) => [a[0] + b[0] / n, a[1] + b[1] / n], [0, 0]); };
function setW(p, wp) {
  const x0 = Math.min(...wp.map(a => a[0])), y0 = Math.min(...wp.map(a => a[1])), x1 = Math.max(...wp.map(a => a[0])), y1 = Math.max(...wp.map(a => a[1]));
  p.x = x0; p.y = y0; p.w = x1 - x0; p.h = y1 - y0; p.q = wp.map(a => [a[0] - x0, a[1] - y0]); p.rot = 0;
}
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
function offHull(h, d) {
  const n = h.length, c = centroid(h);
  const N = h.map((a, i) => { const b = h[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; let m = [ey / l, -ex / l]; if (m[0] * (a[0] - c[0]) + m[1] * (a[1] - c[1]) < 0) m = [-m[0], -m[1]]; return m; });
  return h.map((a, i) => { const p = N[(i - 1 + n) % n], q = N[i], k = d / (1 + p[0] * q[0] + p[1] * q[1]); return [a[0] + (p[0] + q[0]) * k, a[1] + (p[1] + q[1]) * k]; });
}
function nearSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
  const q = [a[0] + t * dx, a[1] + t * dy]; return { q, t, d: Math.hypot(p[0] - q[0], p[1] - q[1]) };
}
function segSeg(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null; return [a[0] + t * r[0], a[1] + t * r[1]];
}
function lineLine(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den; return [a[0] + t * r[0], a[1] + t * r[1]];
}
/* إزاحة متعدد خطوط بمسافة موجبة = يسار اتجاه الرسم (n = (uy,-ux)) */
function offsetPoly(pts, d, closed) {
  const n = pts.length, segs = [];
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], l = dist(a, b); if (l < 1e-9) continue;
    const nx_ = (b[1] - a[1]) / l * d, ny_ = -(b[0] - a[0]) / l * d;
    segs.push([[a[0] + nx_, a[1] + ny_], [b[0] + nx_, b[1] + ny_]]);
  }
  if (!segs.length) return pts;
  const out = [];
  if (!closed) out.push(segs[0][0]);
  const K = closed ? segs.length : segs.length - 1;
  for (let i = 0; i < K; i++) {
    const s1 = segs[i], s2 = segs[(i + 1) % segs.length], p = lineLine(s1[0], s1[1], s2[0], s2[1]);
    const base = s1[1]; let q = p;
    if (!q || dist(q, base) > Math.abs(d) * 6) q = base;
    out.push(q);
  }
  if (!closed) out.push(segs[segs.length - 1][1]);
  else out.unshift(out.pop());
  return out;
}

/* ---------- قياس النص ---------- */
const mcx = document.createElement('canvas').getContext('2d');
function tsz(t) { mcx.font = (t.b ? 'bold ' : '') + '100px sans-serif'; return [mcx.measureText(t.s).width * t.fs / 100, t.fs * 1.3]; }
function tcorn(t) { const [w, h] = tsz(t); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [r, s] = rot(a * w / 2, b * h / 2, t.rot); return [t.x + r, t.y + s]; }); }

/* ---------- هندسة البعد ---------- */
function dimGeo(d) {
  const dx = d.b[0] - d.a[0], dy = d.b[1] - d.a[1], L = Math.hypot(dx, dy) || 1e-9, u = [dx / L, dy / L], n = [u[1], -u[0]], o = d.off || 0;
  const p1 = [d.a[0] + n[0] * o, d.a[1] + n[1] * o], p2 = [d.b[0] + n[0] * o, d.b[1] + n[1] * o];
  const h = d.h || ST.dimH * PG.sc / 1000;
  let ang = Math.atan2(dy, dx); if (ang > PI / 2 || ang < -PI / 2) ang += PI;
  const up = [Math.sin(ang), -Math.cos(ang)], m = mid(p1, p2);
  return { L, u, n, p1, p2, h, ang, txt: d.txt || fmt(L) + 'm', tp: [m[0] + up[0] * h * .75, m[1] + up[1] * h * .75] };
}

/* ---------- واجهة الكائنات العامة ---------- */
function vertsOf(o) {
  switch (o.k) {
    case 'plot': return corners(o);
    case 'road': case 'pl': return o.pts;
    case 'circle': return [o.c];
    case 'dim': return [o.a, o.b];
    case 'text': return [[o.x, o.y]];
    case 'img': return imgCorners(o);
  } return [];
}
function segsOf(o) {
  const mk = (p, cl_) => { const s = p.slice(1).map((b, i) => [p[i], b]); if (cl_ && p.length > 2) s.push([p[p.length - 1], p[0]]); return s; };
  switch (o.k) {
    case 'plot': return mk(corners(o), true);
    case 'road': return mk(o.pts, !!o.closed);
    case 'pl': return mk(o.pts, o.closed);
    case 'dim': return [[o.a, o.b]];
    case 'img': return mk(imgCorners(o), true);
  } return [];
}
function bboxOf(o) {
  let t = vertsOf(o), e = 0;
  if (o.k === 'road') e = o.w / 2;
  if (o.k === 'circle') { t = [[o.c[0] - o.r, o.c[1] - o.r], [o.c[0] + o.r, o.c[1] + o.r]]; }
  if (o.k === 'text') t = tcorn(o);
  if (o.k === 'dim') { const g = dimGeo(o); t = [o.a, o.b, g.p1, g.p2, g.tp]; }
  const xs = t.map(a => a[0]), ys = t.map(a => a[1]);
  return { x0: Math.min(...xs) - e, y0: Math.min(...ys) - e, x1: Math.max(...xs) + e, y1: Math.max(...ys) + e };
}
const live = o => { const l = LY(o.ly); return l.v && !o.hid; };
var IMGEDIT = 0;
/* أرقام القطعة المعروضة (العرض/الطول/المساحة/الأضلاع) تُثبَّت عند تعديل الشكل بالسحب، ولا تتغير إلا بتعديلها من الخصائص */
function freezeLabels(o) {
  if (o.k !== 'plot' || o.e) return; const s = o.s = o.s || {}; if (!s.a) s.a = fmt(plotArea(o)) + 'm²';
  if (!o.q) { if (!s.w) s.w = fmt(o.w) + 'm'; if (!s.h) s.h = fmt(o.h) + 'm'; }
  else { const cs = corners(o); cs.forEach((a, i) => { const k = 'e' + i; if (!s[k]) s[k] = fmt(dist(a, cs[(i + 1) % cs.length])) + 'm'; }); }
}
/* المساحة المعتمدة في الجداول = الرقم المعروض على المخطط */
function labArea(p) { const v = p.s && p.s.a ? parseFloat(String(p.s.a).replace(/[^0-9.\-]/g, '')) : NaN; return isFinite(v) ? v : plotArea(p); }
function clearLabels(o) { if (o.k === 'plot') delete o.s; }
function shiftEdgeLabels(o, i, d) { /* d=+1: أُضيف رأس بعد i ، d=-1: حُذف الرأس i */
  if (!o.s) return; const n = Object.keys(o.s).filter(k => /^e\d+$/.test(k)).map(k => +k.slice(1)).sort((a, b) => d > 0 ? b - a : a - b), old = Object.assign({}, o.s);
  n.forEach(j => delete o.s['e' + j]);
  n.forEach(j => { if (d > 0) { if (j === i) return; o.s['e' + (j > i ? j + 1 : j)] = old['e' + j]; } else { if (j === i || j === ((i - 1) % 1000)) return; o.s['e' + (j > i ? j - 1 : j)] = old['e' + j]; } });
}
const free = o => { const l = LY(o.ly); if (o.k === 'img') return IMGEDIT === o.id && l.v; return l.v && !l.l && !o.lk && !o.hid; };
function imgCorners(o) { return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [r, q] = rot(a * o.w / 2, b * o.h / 2, o.rot || 0); return [o.x + r, o.y + q]; }); }
function hitObj(o, m, tol) {
  switch (o.k) {
    case 'text': { const [w, h] = tsz(o), [a, b] = rot(m[0] - o.x, m[1] - o.y, -o.rot); return Math.abs(a) <= w / 2 + tol && Math.abs(b) <= h / 2 + tol; }
    case 'dim': { const g = dimGeo(o); return nearSeg(m, g.p1, g.p2).d <= tol || dist(m, g.tp) <= g.h * 2 + tol || nearSeg(m, o.a, g.p1).d <= tol || nearSeg(m, o.b, g.p2).d <= tol; }
    case 'circle': return Math.abs(dist(m, o.c) - o.r) <= tol;
    case 'pl': return segsOf(o).some(s => nearSeg(m, s[0], s[1]).d <= tol);
    case 'plot': { const c = corners(o); return pip(m, c) || segsOf(o).some(s => nearSeg(m, s[0], s[1]).d <= tol); }
    case 'road': return segsOf(o).some(s => nearSeg(m, s[0], s[1]).d <= Math.max(o.w / 2, tol));
    case 'img': return pip(m, imgCorners(o));
  } return false;
}
const HIT_ORDER = ['text', 'dim', 'circle', 'pl', 'plot', 'road', 'img'];
function hitAt(m, tol) {
  tol = tol || ST.tol / V.k;
  for (const k of HIT_ORDER) { for (let i = OBJ.length - 1; i >= 0; i--) { const o = OBJ[i]; if (o.k === k && free(o) && hitObj(o, m, tol)) return o; } }
  return null;
}

/* ---------- تحويلات (نقل/تدوير/تكبير/مرآة) ---------- */
/* T = { f: نقطة→نقطة, ang: دوران داخلي بالدرجات, s: معامل, mir: انعكاس, axis: زاوية المحور الداخلية } */
function scaleT(t, s) { const r = {}; for (const k in t) r[k] = [t[k][0] * s, t[k][1] * s]; return r; }
function xf(o, T) {
  const F = T.f, s = T.s || 1, ang = T.ang || 0;
  switch (o.k) {
    case 'plot':
      if (o.q) { setW(o, corners(o).map(F)); }
      else {
        const c = F(ctr(o)); o.w = rd(o.w * s); o.h = rd(o.h * s);
        o.rot = T.mir ? mod360(2 * T.axis - o.rot) : mod360(o.rot + ang); o.x = rd(c[0] - o.w / 2); o.y = rd(c[1] - o.h / 2);
      }
      if (o.t) o.t = (T.mir || ang) ? {} : (s != 1 ? scaleT(o.t, s) : o.t);
      break;
    case 'road': o.pts = o.pts.map(F).map(p => [rd(p[0]), rd(p[1])]); o.w = rd(o.w * s); break;
    case 'pl': o.pts = o.pts.map(F).map(p => [rd(p[0]), rd(p[1])]); break;
    case 'circle': o.c = F(o.c).map(rd); o.r = rd(o.r * s); break;
    case 'dim': o.a = F(o.a).map(rd); o.b = F(o.b).map(rd); o.off = rd((o.off || 0) * s * (T.mir ? -1 : 1)); if (o.h) o.h = rd(o.h * s); break;
    case 'img': { const c = F([o.x, o.y]); o.w = rd(o.w * s); o.h = rd(o.h * s); o.x = rd(c[0]); o.y = rd(c[1]); if (T.mir) { o.rot = mod360(2 * T.axis - (o.rot || 0)); o.fl = !o.fl; } else o.rot = mod360((o.rot || 0) + ang); break; }
    case 'text': { const p = F([o.x, o.y]); o.x = rd(p[0]); o.y = rd(p[1]); o.rot = mod360(o.rot + ang); o.fs = rd(o.fs * s); break; }
  }
}
const Tmove = (dx, dy) => ({ f: p => [p[0] + dx, p[1] + dy] });
const Trot = (c, deg) => ({ f: p => { const [a, b] = rot(p[0] - c[0], p[1] - c[1], deg); return [c[0] + a, c[1] + b]; }, ang: deg });
const Tscale = (c, k) => ({ f: p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k], s: k });
function Tmirror(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
  return { f: p => { const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, q = [a[0] + t * dx, a[1] + t * dy]; return [2 * q[0] - p[0], 2 * q[1] - p[1]]; }, mir: true, axis: Math.atan2(dy, dx) * R2D };
}
/* ---------- الإنشاء ---------- */
function addObj(o) { o.id = ++nid; o.ly = o.ly || ST.cur; OBJ.push(o); return o; }
const mkPl = (pts, closed, ex) => addObj(Object.assign({ k: 'pl', pts: pts.map(p => [rd(p[0]), rd(p[1])]), closed: !!closed }, ex || {}));
const mkPlot = (x, y, w, h, no, ex) => addObj(Object.assign({ k: 'plot', ly: 'PLOTS', x, y, w, h, rot: 0, no, fill: '', border: '', circle: '#d32f2f', bw: 2 }, ex || {}));
const mkText = (s, x, y, fs, ex) => addObj(Object.assign({ k: 'text', s, x, y, fs, col: '', rot: 0, b: 0 }, ex || {}));
function mkDim(a, b, off, ex) { return addObj(Object.assign({ k: 'dim', ly: 'DIMS', a: [rd(a[0]), rd(a[1])], b: [rd(b[0]), rd(b[1])], off: rd(off), h: rd(ST.dimH * PG.sc / 1000) }, ex || {})); }
function cloneObj(o, keepNo) {
  const q = cl(o); q.id = ++nid;
  if (q.k === 'plot' && !keepNo && /^\d+$/.test(q.no)) q.no = nextNo();
  return q;
}

/* ---------- الحفظ والتراجع ---------- */
const dump = full => { const s = Object.assign({}, ST); delete s.theme; const o = { v: 2, O: OBJ, B: BLK, L: LAY, PG, M: MT, S: s, n: nid }; if (full) { o.I = {}; OBJ.forEach(m => { if (m.k === 'img' && IMGS[m.ref]) o.I[m.ref] = IMGS[m.ref]; }); } return JSON.stringify(o); };
function migrate(j) {
  OBJ = []; BLK = []; nid = 0; const map = new Map();
  (j.R || []).forEach(r => { const o = Object.assign({}, r, { k: 'road', ly: 'ROADS', id: ++nid }); o.c = o.c || '#4a4a4a'; OBJ.push(o); });
  (j.P || []).forEach(p => { const o = Object.assign({}, p, { k: 'plot', ly: 'PLOTS' }); map.set(p.id, ++nid); o.id = nid; if (o.fill === '#ffffff') o.fill = ''; if (o.border === '#e8873a') o.border = ''; OBJ.push(o); });
  (j.B || []).forEach(b => BLK.push({ id: ++nid, ids: b.ids.map(i => map.get(i)).filter(Boolean), w: b.w, color: b.color }));
  (j.X || []).forEach(t => OBJ.push(Object.assign({}, t, { k: 'text', ly: 'TEXT', id: ++nid })));
  LAY = L0();
}
function load(s) {
  const j = typeof s === 'string' ? JSON.parse(s) : s;
  if (j.v === 2) {
    OBJ = j.O || []; BLK = j.B || []; LAY = j.L && j.L.length ? j.L : L0(); nid = Math.max(j.n || 0, ...OBJ.map(o => o.id), ...BLK.map(b => b.id), 0);
    if (j.S) Object.assign(ST, j.S);
    if (j.I) Object.assign(IMGS, j.I);
  } else migrate(j);
  if (j.PG) PG = Object.assign({ ox: 0, oy: 0 }, j.PG);
  MT = Object.assign(MT0(), j.M || {});
  if (!LAY.find(l => l.n === 'REF')) LAY.push({ n: 'REF', ar: 'صورة مرجعية', c: '#8a929e', v: 1, l: 0 });
  if (!LAY.find(l => l.n === ST.cur)) ST.cur = '0';
  SEL = new Set();
}
function snapU() { UNDO.push(dump()); if (UNDO.length > 80) UNDO.shift(); REDO.length = 0; }
function undo() { if (!UNDO.length) return; REDO.push(dump()); load(UNDO.pop()); chg(); }
function redo() { if (!REDO.length) return; UNDO.push(dump()); load(REDO.pop()); chg(); }
let svT;
function svState(st) {
  const e = typeof document !== 'undefined' && document.getElementById('sv'); if (!e) return;
  e.className = st; e.textContent = st === 'ok' ? '✓ تم الحفظ ' + new Date().toTimeString().slice(0, 5) : st === 'wait' ? '… جارٍ الحفظ' : '⚠ تعذر الحفظ — احفظ نسخة (.lmap)';
}
function save() {
  clearTimeout(svT); svState('wait');
  svT = setTimeout(() => { const d = dump(true); let okk = true; if (window.FlutterStore) FlutterStore.postMessage(d); try { localStorage.setItem('lm_proj', d); } catch (e) { okk = !!window.FlutterStore; } svState(okk ? 'ok' : 'fail'); }, 150);
}
function chg() { save(); draw(); ui(); }

/* ---------- حدود الرسم ---------- */
function content() {
  const t = [];
  OBJ.forEach(o => { if (!live(o)) return; const b = bboxOf(o); t.push([b.x0, b.y0], [b.x1, b.y1]); });
  BLK.forEach(b => { const h = blkHull(b); if (h.length) t.push(...offHull(h, b.w)); });
  if (!t.length) return null;
  return { x0: Math.min(...t.map(a => a[0])), y0: Math.min(...t.map(a => a[1])), x1: Math.max(...t.map(a => a[0])), y1: Math.max(...t.map(a => a[1])) };
}
function blkHull(b) { const t = []; OBJ.forEach(p => { if (p.k === 'plot' && b.ids.includes(p.id)) t.push(...corners(p)); }); return t.length ? hull(t) : []; }
const pgm = () => { let [a, b] = SZ[PG.s]; if (PG.o == 'l') [a, b] = [b, a]; return [a * PG.sc / 1000, b * PG.sc / 1000, a, b]; };
