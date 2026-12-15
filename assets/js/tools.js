'use strict';
/* =====================================================================
   tools.js — الالتقاط، التفاعل باللمس/الماوس، أدوات الرسم والتعديل، سطر الأوامر
   ===================================================================== */
let TL = null, MEAS = [], BOX = null, DRAGV = null, LASTCMD = null, multi = false, winMode = false, panHold = false;
const CUR = { p: null, raw: null, sn: null, hud: '', mouse: false, ret: false };
const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
const normIn = s => s.replace(/[٠-٩]/g, d => AR_DIG.indexOf(d)).replace(/٫/g, '.').replace(/،/g, ',').replace(/\s+/g, '');

/* ---------- الالتقاط ---------- */
function snapAt(raw, base, ex) {
  const tol = ST.tol / V.k; let best = null; const segs = [];
  const consider = (p, t, pri) => { const d = dist(p, raw); if (d > tol) return; const sc = d + pri * tol * .25; if (!best || sc < best.sc) best = { p, t, sc }; };
  for (const o of OBJ) {
    if (!free(o) || (ex && ex.has(o.id))) continue;
    const bb = bboxOf(o); if (raw[0] < bb.x0 - tol || raw[0] > bb.x1 + tol || raw[1] < bb.y0 - tol || raw[1] > bb.y1 + tol) continue;
    vertsOf(o).forEach(v => consider(v, o.k === 'circle' || o.k === 'text' ? 'cen' : 'end', 0));
    if (o.k === 'plot') consider(ctr(o), 'cen', 1);
    if (o.k === 'circle') [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(q => consider([o.c[0] + q[0] * o.r, o.c[1] + q[1] * o.r], 'end', 0));
    if (o.k === 'circle') { const dd = dist(raw, o.c); if (Math.abs(dd - o.r) <= tol && dd > 1e-9) consider([o.c[0] + (raw[0] - o.c[0]) / dd * o.r, o.c[1] + (raw[1] - o.c[1]) / dd * o.r], 'nea', 3); }
    segsOf(o).forEach(s => {
      segs.push(s); consider(mid(s[0], s[1]), 'mid', 1);
      const n = nearSeg(raw, s[0], s[1]); if (n.d <= tol) consider(n.q, 'nea', 3);
      if (base) { const pr = nearSeg(base, s[0], s[1]); const dx = s[1][0] - s[0][0], dy = s[1][1] - s[0][1], l2 = dx * dx + dy * dy; if (l2) { const t = ((base[0] - s[0][0]) * dx + (base[1] - s[0][1]) * dy) / l2; if (t > 0 && t < 1) consider([s[0][0] + t * dx, s[0][1] + t * dy], 'per', 2); } }
    });
  }
  for (const b of BLK) { const h = blkHull(b); if (h.length < 3) continue; const oh = offHull(h, b.w); oh.forEach((v, i) => { const w2 = oh[(i + 1) % oh.length]; consider(v, 'end', 0); consider(mid(v, w2), 'mid', 1); const n = nearSeg(raw, v, w2); if (n.d <= tol) consider(n.q, 'nea', .5); if (segs.length < 80) segs.push([v, w2]); }); }
  if (segs.length < 80) for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) { const p = segSeg(segs[i][0], segs[i][1], segs[j][0], segs[j][1]); if (p) consider(p, 'int', 0); }
  return best;
}
function resolve(raw, base, ex) {
  const s = ST.osnap ? snapAt(raw, base, ex) : null;
  if (s) return { p: s.p, sn: { t: s.t } };
  let p = raw;
  if (base && (ST.ortho || ST.polar)) {
    const L = dist(base, raw), a = angOf(base, raw), step = ST.ortho ? 90 : 15, na = Math.round(a / step) * step;
    if (L > 1e-9 && (ST.ortho || Math.abs(na - a) <= 4)) { const L2 = ST.snap && ST.snapStep > 0 ? Math.round(L / ST.snapStep) * ST.snapStep : L; return { p: polarPt(base, L2, na), sn: null }; }
  }
  if (ST.snap && ST.snapStep > 0) p = [Math.round(raw[0] / ST.snapStep) * ST.snapStep, Math.round(raw[1] / ST.snapStep) * ST.snapStep];
  return { p, sn: null };
}
function curSet(raw, ret) {
  const base = TL && TL.base, r = resolve(raw, base, TL && TL.exclude);
  CUR.raw = raw; CUR.p = r.p; CUR.sn = r.sn; CUR.ret = !!ret;
  CUR.hud = base ? fmt(dist(base, r.p)) + ' < ' + fmt(mod360(angOf(base, r.p))) + '°' : '';
  if (TL && TL.hud) { const h = TL.hud(r.p); if (h != null) CUR.hud = h; }
  xy(r.p); draw();
}
const xy = p => { $('#xy').textContent = 'X ' + fmt(p[0]) + '   Y ' + fmt(-p[1]); };
function ptType(s, base) {
  s = normIn(s); let m;
  if ((m = s.match(/^(@?)(-?\d*\.?\d+),(-?\d*\.?\d+)$/))) { const x = +m[2], y = +m[3]; return (m[1] && base) ? [base[0] + x, base[1] - y] : [x, -y]; }
  if (base && (m = s.match(/^@?(-?\d*\.?\d+)<(-?\d*\.?\d+)$/))) return polarPt(base, +m[1], +m[2]);
  if (base && /^-?\d*\.?\d+$/.test(s)) { const a = CUR.p && dist(CUR.p, base) > 1e-9 ? angOf(base, CUR.p) : 0; return polarPt(base, +s, a); }
  return null;
}

/* ---------- المقابض ---------- */
function gripsOf(o) {
  const g = [];
  switch (o.k) {
    case 'plot': {
      const cs = corners(o);
      if (o.q) { cs.forEach((p, i) => g.push({ t: 'v', i, p })); cs.forEach((a, i) => g.push({ t: 'm', i, p: mid(a, cs[(i + 1) % cs.length]), s: 1 })); }
      else { cs.forEach((p, i) => g.push({ t: 'rc', i, p })); cs.forEach((a, i) => g.push({ t: 'rm', i, p: mid(a, cs[(i + 1) % 4]), s: 1 })); }
      break;
    }
    case 'road': case 'pl':
      o.pts.forEach((p, i) => g.push({ t: 'v', i, p }));
      o.pts.forEach((a, i) => { if (i < o.pts.length - 1 || (o.k === 'pl' && o.closed)) g.push({ t: 'm', i, p: mid(a, o.pts[(i + 1) % o.pts.length]), s: 1 }); });
      break;
    case 'circle': g.push({ t: 'cc', p: o.c }); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((q, i) => g.push({ t: 'cr', i, p: [o.c[0] + q[0] * o.r, o.c[1] + q[1] * o.r], s: 1 })); break;
    case 'dim': { const d = dimGeo(o); g.push({ t: 'da', p: o.a }, { t: 'db', p: o.b }, { t: 'do', p: mid(d.p1, d.p2), s: 1 }); break; }
    case 'text': g.push({ t: 'tp', p: [o.x, o.y] }); break;
  }
  return g;
}
function drawGrips(c, k, th) {
  if (TL && !TL.pick) return;
  const L = selO().filter(free); if (!L.length || L.length > 40) return;
  c.save(); c.lineWidth = 1.5 / k;
  L.forEach(o => gripsOf(o).forEach(g => { const r = (g.s ? 4 : 5.5) / k; c.fillStyle = g.s ? th.bg : th.acc; c.strokeStyle = th.acc; c.beginPath(); c.rect(g.p[0] - r, g.p[1] - r, 2 * r, 2 * r); c.fill(); c.stroke(); }));
  c.restore();
}
function gripHit(m) {
  const L = selO().filter(free); if (L.length !== 1) return null; const o = L[0], T = 14 / V.k;
  const gs = gripsOf(o); let best = null;
  gs.forEach(g => { const d = dist(g.p, m); if (d < T && (!best || d < best.d)) best = { o, g, d }; });
  return best;
}
function gripApply(o, g, p) {
  switch (g.t) {
    case 'v': if (o.k === 'plot') { const cs = corners(o); cs[g.i] = p; setW(o, cs); } else o.pts[g.i] = [rd(p[0]), rd(p[1])]; break;
    case 'rc': case 'rm': {
      const c0 = ctr(o), rl = (q) => rot(q[0] - c0[0], q[1] - c0[1], -o.rot), loc = rl(p), hw = o.w / 2, hh = o.h / 2;
      let x0 = -hw, x1 = hw, y0 = -hh, y1 = hh; const i = g.i;
      if (g.t === 'rc') { const sx = (i == 0 || i == 3) ? -1 : 1, sy = (i == 0 || i == 1) ? -1 : 1; if (sx < 0) { x1 = hw; x0 = loc[0]; } else { x0 = -hw; x1 = loc[0]; } if (sy < 0) { y1 = hh; y0 = loc[1]; } else { y0 = -hh; y1 = loc[1]; } }
      else { if (i == 0) y0 = loc[1]; if (i == 1) x1 = loc[0]; if (i == 2) y1 = loc[1]; if (i == 3) x0 = loc[0]; }
      const nw = Math.max(.1, Math.abs(x1 - x0)), nh = Math.max(.1, Math.abs(y1 - y0)), lc = [(x0 + x1) / 2, (y0 + y1) / 2], wc = rot(lc[0], lc[1], o.rot);
      o.w = rd(nw); o.h = rd(nh); o.x = rd(c0[0] + wc[0] - o.w / 2); o.y = rd(c0[1] + wc[1] - o.h / 2); o.t = {}; break;
    }
    case 'cc': o.c = [rd(p[0]), rd(p[1])]; break;
    case 'cr': o.r = Math.max(.01, rd(dist(o.c, p))); break;
    case 'da': o.a = [rd(p[0]), rd(p[1])]; break;
    case 'db': o.b = [rd(p[0]), rd(p[1])]; break;
    case 'do': { const dg = dimGeo(Object.assign({}, o, { off: 0 })); o.off = rd((p[0] - o.a[0]) * dg.n[0] + (p[1] - o.a[1]) * dg.n[1]); break; }
    case 'tp': o.x = rd(p[0]); o.y = rd(p[1]); break;
  }
}
function insertVertex(o, i) {
  if (o.k === 'plot') { const cs = corners(o); cs.splice(i + 1, 0, mid(cs[i], cs[(i + 1) % cs.length])); setW(o, cs); }
  else o.pts.splice(i + 1, 0, mid(o.pts[i], o.pts[(i + 1) % o.pts.length]));
}

/* ---------- المؤشر: لمس / ماوس ---------- */
const ptrs = new Map(); let drag = null, pinch = null, lastTap = { t: 0, key: '' };
const cvr = () => cv.getBoundingClientRect();
const wp = e => { const r = cvr(); return [(e.clientX - r.left) / V.k + V.x, (e.clientY - r.top) / V.k + V.y]; };
function magnetDelta(verts, dx, dy, ex) {
  const T = ST.tol / V.k, oc = []; OBJ.forEach(o => { if (!ex.has(o.id) && free(o)) oc.push(...vertsOf(o)); });
  let bx = null, by = null, bv = null, bd = 1e9;
  for (const a of verts) { const ax = a[0] + dx, ay = a[1] + dy; for (const b of oc) { const ex_ = b[0] - ax, ey = b[1] - ay; if (Math.abs(ex_) < T && Math.abs(ey) < T) { const d = Math.hypot(ex_, ey); if (d < bd) { bd = d; bv = [ex_, ey]; } } if (Math.abs(ex_) < T && (bx === null || Math.abs(ex_) < Math.abs(bx))) bx = ex_; if (Math.abs(ey) < T && (by === null || Math.abs(ey) < Math.abs(by))) by = ey; } }
  return bv ? [dx + bv[0], dy + bv[1]] : [dx + (bx || 0), dy + (by || 0)];
}
cv.onpointerdown = e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); CUR.mouse = e.pointerType === 'mouse';
  if (ptrs.size == 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; drag = null; CUR.ret = false; BOX = null; draw(); return; }
  const m = wp(e), mouse = e.pointerType === 'mouse';
  drag = { sx: e.clientX, sy: e.clientY, v0: [V.x, V.y], m0: m, moved: false, mouse, type: null, shift: e.shiftKey };
  if (e.button === 1 || e.button === 2 || panHold) { drag.type = 'pan'; return; }
  if (TL && !TL.pick) { drag.type = 'tool'; if (mouse) curSet(m); return; }
  if (IMGEDIT) { const g = imgGrab(m); if (g) { drag.type = 'img'; drag.img = g; } else drag.type = 'pan'; return; }
  const gh = gripHit(m);
  if (gh) { drag.type = 'grip'; drag.gh = gh; return; }
  const h = hitAt(m), add = multi || e.shiftKey || (TL && TL.pick);
  if (h) {
    drag.type = 'move'; drag.hid = h.id; drag.wasSel = SEL.has(h.id);
    if (!drag.wasSel) { if (!add) SEL.clear(); SEL.add(h.id); ui(); draw(); }
    drag.add = add;
  } else { drag.type = (mouse || winMode) ? 'box' : 'pan'; drag.add = add; }
};
cv.onpointermove = e => {
  if (!ptrs.has(e.pointerId)) { if (e.pointerType === 'mouse') { CUR.mouse = true; const m = wp(e); if (TL && !TL.pick) curSet(m); else xy(m); } return; }
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && ptrs.size == 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    V.x -= (c[0] - pinch.c[0]) / V.k; V.y -= (c[1] - pinch.c[1]) / V.k; zoomAt(d / pinch.d, c[0], c[1]); pinch = { d, c }; return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy; if (!drag.moved && Math.hypot(dx, dy) > (drag.mouse ? 3 : 7)) drag.moved = true;
  if (!drag.moved && drag.type !== 'tool') return;
  const m = wp(e);
  switch (drag.type) {
    case 'pan': V.x = drag.v0[0] - dx / V.k; V.y = drag.v0[1] - dy / V.k; draw(); break;
    case 'tool': if (drag.mouse) curSet(m); else curSet(drag.moved ? [m[0], m[1] - 56 / V.k] : m, drag.moved); break;
    case 'box': { const r = cvr(); BOX = { x0: drag.sx - r.left, y0: drag.sy - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top }; draw(); break; }
    case 'move': {
      if (!drag.items) {
        if (!SEL.has(drag.hid)) return; snapU(); const L = selO().filter(free); drag.ex = new Set(L.map(o => o.id));
        drag.items = L.map(o => [OBJ.indexOf(o), cl(o)]); drag.verts = L.flatMap(vertsOf).map(p => p.slice());
      }
      let ddx = m[0] - drag.m0[0], ddy = m[1] - drag.m0[1];
      if (ST.snap && ST.snapStep > 0) { ddx = Math.round(ddx / ST.snapStep) * ST.snapStep; ddy = Math.round(ddy / ST.snapStep) * ST.snapStep; }
      if (ST.osnap) [ddx, ddy] = magnetDelta(drag.verts, ddx, ddy, drag.ex);
      drag.items.forEach(([i, o]) => { const q = cl(o); xf(q, Tmove(ddx, ddy)); OBJ[i] = q; }); draw(); break;
    }
    case 'img': imgDrag(drag, m); break;
    case 'grip': {
      if (!drag.go) {
        snapU(); const o = drag.gh.o; freezeLabels(o); drag.idx = OBJ.indexOf(o); drag.orig = cl(o);
        if (drag.gh.g.t === 'm') { insertVertex(drag.orig, drag.gh.g.i); if (drag.orig.k === 'plot') shiftEdgeLabels(drag.orig, drag.gh.g.i, 1); drag.gh = { o, g: { t: 'v', i: drag.gh.g.i + 1 } }; }
        drag.go = 1;
      }
      const q = cl(drag.orig), r = resolve(m, null, new Set([q.id])); gripApply(q, drag.gh.g, r.p); OBJ[drag.idx] = q; CUR.p = r.p; CUR.sn = r.sn; CUR.hud = ''; xy(r.p); draw(); break;
    }
  }
};
cv.onpointerup = e => {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!drag) return; const d = drag; drag = null; CUR.ret = false;
  switch (d.type) {
    case 'tool': {
      if (d.mouse || !d.moved) curSet(d.mouse ? wp(e) : d.m0);
      const p = CUR.p; if (TL && TL.click && p) TL.click(p);
      if (TL) { curSet(CUR.raw || p); } ui(); break;
    }
    case 'box': {
      BOX = null; if (d.moved) { const r = cvr(), a = s2w(d.sx - r.left, d.sy - r.top), b = s2w(e.clientX - r.left, e.clientY - r.top); selectBox(a, b, e.clientX >= d.sx, d.add); } else if (!d.add) { SEL.clear(); } ui(); draw(); break;
    }
    case 'pan': if (!d.moved && !d.add && !(TL && TL.pick)) { SEL.clear(); ui(); draw(); } break;
    case 'move':
      if (d.items) { stickMoved(d.ex); chg(); }
      else if (!d.moved) { if (d.add) { if (d.wasSel) SEL.delete(d.hid); } else { SEL = new Set([d.hid]); } ui(); draw(); }
      break;
    case 'img': if (d.go) chg(); break;
    case 'grip':
      if (d.go) { chg(); }
      else {
        const g = d.gh.g, o = d.gh.o, key = o.id + ':' + g.t + g.i, now = Date.now();
        if (g.t === 'v' && now - lastTap.t < 450 && lastTap.key === key) {
          const n = o.k === 'plot' ? corners(o).length : o.pts.length;
          if (n > (o.k === 'pl' && !o.closed || o.k === 'road' ? 2 : 3)) { snapU(); if (o.k === 'plot') { const cs = corners(o); freezeLabels(o); cs.splice(g.i, 1); setW(o, cs); shiftEdgeLabels(o, g.i, -1); } else o.pts.splice(g.i, 1); chg(); }
          lastTap = { t: 0, key: '' };
        } else lastTap = { t: now, key };
      }
      break;
  }
};
cv.onpointercancel = e => { ptrs.delete(e.pointerId); drag = null; pinch = null; BOX = null; CUR.ret = false; draw(); };
cv.onwheel = e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : .87, e.clientX, e.clientY); };
cv.oncontextmenu = e => e.preventDefault();
function selectBox(a, b, win, add) {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  const ids = OBJ.filter(o => { if (!free(o)) return false; const q = bboxOf(o); return win ? (q.x0 >= x0 && q.x1 <= x1 && q.y0 >= y0 && q.y1 <= y1) : (q.x1 >= x0 && q.x0 <= x1 && q.y1 >= y0 && q.y0 <= y1); }).map(o => o.id);
  if (!add) SEL = new Set(ids); else ids.forEach(i => SEL.add(i));
}

/* ---------- إطار الأدوات ---------- */
function setTool(t) { const old = TL; TL = null; if (old && old.end) old.end(); TL = t; CUR.sn = null; CUR.hud = ''; BOX = null; hint(); ui(); draw(); }
const endTool = () => setTool(null);
function withSel(title, next) {
  if (SEL.size) { next(); return; }
  setTool({ pick: true, name: title, prompt: () => 'حدد العناصر ثم اضغط ↵ للمتابعة', enter() { if (SEL.size) { endTool(); next(); } else toast('لم يتم تحديد أي عنصر'); }, actions: [['تم ✓', () => TL.enter()], ['إلغاء', () => endTool()]] });
}
const dash = (c, k, th, w) => { c.strokeStyle = th.acc; c.lineWidth = (w || 1.5) / k; c.setLineDash([6 / k, 4 / k]); };
function ghostDraw(c, k, th, T) {
  const o = scrOpts(k, { sel: null, th }); c.save(); c.globalAlpha = .55;
  selO().filter(free).forEach(ob => { const g = cl(ob); xf(g, T); drawObj(c, k, o, g); });
  c.restore();
}
function showRes(html) { const e = $('#res'); e.innerHTML = html + '<button class="x" onclick="$(\'#res\').hidden=true">إغلاق</button>'; e.hidden = false; }
const T_ = {};  // مصانع الأدوات

/* سلسلة نقاط عامة: خط متعدد / شارع / قطعة بنقاط / مساحة */
function chain(name, minPts, done, opt) {
  opt = opt || {}; let pts = [], closed = false;
  const finish = () => { if (pts.length < minPts) { toast('نقاط غير كافية'); return; } const p = pts.slice(); endTool(); done(p, closed); };
  return {
    name, get base() { return pts.at(-1); },
    prompt: () => pts.length ? 'النقطة التالية — الطول/الزاوية أو [C إغلاق | U تراجع | ↵ إنهاء]' : 'حدد نقطة البداية',
    click(p) { if (pts.length && dist(pts.at(-1), p) < 1e-6) return; pts.push(p); },
    type(s) { const l = s.toLowerCase(); if (l === 'c' && pts.length > 2) { closed = true; finish(); return true; } if (l === 'u' || l === 'ت') { pts.pop(); draw(); return true; } const p = ptType(s, pts.at(-1)); if (p) { this.click(p); curSet(p); return true; } return false; },
    enter() { finish(); },
    draw(c, k, th, p) {
      if (!pts.length) return; dash(c, k, th); const all = pts.concat([p]);
      if (opt.area && all.length > 2) { path(c, all); c.save(); c.globalAlpha = .12; c.fillStyle = th.acc; c.fill(); c.restore(); }
      path(c, all, false); c.stroke(); c.setLineDash([]); c.fillStyle = th.acc; pts.forEach(q => { c.beginPath(); c.arc(q[0], q[1], 3.5 / k, 0, 7); c.fill(); });
    },
    actions: [['إنهاء ✓', finish], ['إغلاق', () => { if (pts.length > 2) { closed = true; finish(); } }], ['تراجع', () => { pts.pop(); draw(); }]]
  };
}
T_.pline = () => chain('متعدد خطوط', 2, (p, c) => { snapU(); mkPl(p, c); chg(); });
T_.plotpoly = () => chain('قطعة بنقاط', 3, p => { snapU(); const o = mkPlot(0, 0, 0, 0, nextNo()); setW(o, p); chg(); });
T_.area = () => chain('قياس مساحة', 3, p => { const a = polyArea(p), pr = perim(p, true), c = centroid(p); MEAS.push({ t: 'area', pts: p, p: c, s: fmt(a) + ' م²' }); showRes(`<b>المساحة</b><div class="mono">${AREA_U(a)}</div><div>المحيط: <span class="mono">${fmt(pr)} م</span></div>`); setTool(T_.area()); }, { area: 1 });
T_.road = () => chain('شارع', 2, p => {
  ask('خصائص الشارع', [['w', 'العرض (م)', '12', 'number'], ['n', 'الاسم', 'طريق عام 12 متر'], ['c', 'لون الشارع', PAL0.stF, 'color'], ['d', 'نقاط وسط الشارع', true, 'check']], o => { snapU(); addObj({ k: 'road', ly: 'ROADS', pts: p.map(q => [rd(q[0]), rd(q[1])]), w: num(o.w, 12), name: o.n, c: o.c.toLowerCase() === PAL0.stF.toLowerCase() ? '' : o.c, d: o.d, sn: true }); chg(); });
});
T_.line = () => {
  let a = null, first = null;
  return {
    name: 'خط', get base() { return a; }, prompt: () => a ? 'النقطة التالية — الطول/الزاوية أو [C إغلاق | ↵ إنهاء]' : 'حدد نقطة البداية',
    click(p) { if (a) { if (dist(a, p) < 1e-6) return; snapU(); mkPl([a, p], false); chg(); } else first = p; a = p; },
    type(s) { const l = s.toLowerCase(); if (l === 'c' && first && a && dist(a, first) > 1e-6) { snapU(); mkPl([a, first], false); chg(); endTool(); return true; } const p = ptType(s, a); if (p) { this.click(p); curSet(p); return true; } return false; },
    enter() { endTool(); },
    draw(c, k, th, p) { if (a) { dash(c, k, th); path(c, [a, p], false); c.stroke(); c.setLineDash([]); } },
    actions: [['إنهاء ✓', () => endTool()]]
  };
};
T_.rect = () => {
  let a = null; const rp = p => [a, [p[0], a[1]], p, [a[0], p[1]]];
  return {
    name: 'مستطيل', get base() { return a; }, prompt: () => a ? 'الزاوية المقابلة أو اكتب العرض,الطول' : 'حدد الزاوية الأولى',
    click(p) { if (!a) { a = p; return; } if (Math.abs(p[0] - a[0]) < 1e-6 || Math.abs(p[1] - a[1]) < 1e-6) return; snapU(); mkPl(rp(p), true); chg(); endTool(); },
    type(s) { const t = normIn(s); let m; if (a && (m = t.match(/^(\d*\.?\d+),(\d*\.?\d+)$/))) { const sx = (CUR.p && CUR.p[0] < a[0]) ? -1 : 1, sy = (CUR.p && CUR.p[1] < a[1]) ? -1 : 1; this.click([a[0] + sx * +m[1], a[1] + sy * +m[2]]); return true; } const p = ptType(s, a); if (p) { this.click(p); return true; } return false; },
    enter() { endTool(); },
    draw(c, k, th, p) { if (a) { dash(c, k, th); path(c, rp(p)); c.stroke(); c.setLineDash([]); } },
    hud: p => a ? fmt(Math.abs(p[0] - a[0])) + ' × ' + fmt(Math.abs(p[1] - a[1])) : null
  };
};
T_.circle = () => {
  let c0 = null;
  return {
    name: 'دائرة', get base() { return c0; }, prompt: () => c0 ? 'نصف القطر (انقر أو اكتب القيمة)' : 'حدد المركز',
    click(p) { if (!c0) { c0 = p; return; } const r = dist(c0, p); if (r < 1e-6) return; snapU(); addObj({ k: 'circle', c: c0.map(rd), r: rd(r), col: '' }); chg(); endTool(); },
    type(s) { if (!c0) { const p = ptType(s, null); if (p) { this.click(p); return true; } return false; } const r = num(normIn(s), NaN); if (isFinite(r) && r > 0) { this.click([c0[0] + r, c0[1]]); return true; } return false; },
    enter() { endTool(); },
    draw(c, k, th, p) { if (c0) { dash(c, k, th); circ(c, c0[0], c0[1], dist(c0, p)); c.stroke(); c.setLineDash([]); } },
    hud: p => c0 ? 'نق = ' + fmt(dist(c0, p)) : null
  };
};
T_.text = () => ({
  name: 'نص', prompt: () => 'حدد موضع النص', enter() { endTool(); },
  click(p) { ask('إضافة نص', [['s', 'النص', ''], ['fs', 'ارتفاع الخط (م)', rd(ST.dimH * 1.6 * PG.sc / 1000), 'number'], ['rot', 'الزاوية (درجة)', '0', 'number'], ['b', 'عريض', false, 'check']], o => { if (!o.s) return; snapU(); mkText(o.s, p[0], p[1], Math.max(.1, num(o.fs, 4)), { ly: 'TEXT', col: '', rot: mod360(-num(o.rot, 0)), b: o.b ? 1 : 0 }); chg(); }); endTool(); }
});
T_.dim = () => {
  let a = null, b = null;
  return {
    name: 'بُعد', get base() { return b || a; }, prompt: () => !a ? 'حدد بداية البعد' : !b ? 'حدد نهاية البعد' : 'حدد موضع خط البعد',
    click(p) { if (!a) { a = p; return; } if (!b) { if (dist(a, p) < 1e-6) return; b = p; return; } const g = dimGeo({ a, b, off: 0 }), off = (p[0] - a[0]) * g.n[0] + (p[1] - a[1]) * g.n[1]; snapU(); mkDim(a, b, off); chg(); a = b = null; },
    enter() { endTool(); },
    draw(c, k, th, p) {
      if (a && !b) { dash(c, k, th); path(c, [a, p], false); c.stroke(); c.setLineDash([]); }
      if (a && b) { const g = dimGeo({ a, b, off: 0 }), off = (p[0] - a[0]) * g.n[0] + (p[1] - a[1]) * g.n[1]; c.save(); c.globalAlpha = .8; dDim(c, k, scrOpts(k, { sel: null }), { k: 'dim', ly: 'DIMS', a, b, off, h: ST.dimH * PG.sc / 1000 }); c.restore(); }
    }
  };
};
/* القياس */
T_.dist = () => {
  let a = null;
  return {
    name: 'قياس مسافة', get base() { return a; }, prompt: () => a ? 'حدد النقطة الثانية' : 'حدد النقطة الأولى', enter() { endTool(); },
    click(p) { if (!a) { a = p; return; } const d = dist(a, p), dx = p[0] - a[0], dy = -(p[1] - a[1]); MEAS.push({ t: 'dist', a, b: p, p: mid(a, p), s: fmt(d) + ' م' }); showRes(`<b>المسافة</b> <span class="mono">${fmt(d)} م</span><div class="mono dim">ΔX ${fmt(dx)} &nbsp; ΔY ${fmt(dy)} &nbsp; ∠ ${fmt(mod360(angOf(a, p)))}°</div>`); a = null; },
    draw(c, k, th, p) { if (a) { dash(c, k, th); path(c, [a, p], false); c.stroke(); c.setLineDash([]); } }
  };
};
T_.angle = () => {
  let v = null, a = null;
  return {
    name: 'قياس زاوية', get base() { return a || v; }, prompt: () => !v ? 'حدد رأس الزاوية' : !a ? 'حدد النقطة الأولى' : 'حدد النقطة الثانية', enter() { endTool(); },
    click(p) { if (!v) { v = p; return; } if (!a) { a = p; return; } let g = Math.abs(angOf(v, p) - angOf(v, a)); g = g > 180 ? 360 - g : g; MEAS.push({ t: 'ang', v, a, b: p, p: v, s: fmt(g) + '°' }); showRes(`<b>الزاوية</b> <span class="mono">${dms(g)} &nbsp;(${fmt(g)}°)</span>`); v = a = null; },
    draw(c, k, th, p) { if (v) { dash(c, k, th); path(c, a ? [a, v, p] : [v, p], false); c.stroke(); c.setLineDash([]); } }
  };
};
/* التعديل */
T_.move = copy => {
  let b = null;
  return {
    name: copy ? 'نسخ' : 'نقل', get base() { return b; }, prompt: () => b ? 'نقطة الوجهة' + (copy ? ' (↵ للإنهاء)' : ' أو اكتب المسافة') : 'حدد نقطة الأساس',
    click(p) {
      if (!b) { b = p; return; } const dx = p[0] - b[0], dy = p[1] - b[1]; snapU();
      if (copy) { selO().forEach(o => { const q = cloneObj(o); xf(q, Tmove(dx, dy)); OBJ.push(q); }); chg(); }
      else { const LL = selO().filter(free); LL.forEach(o => xf(o, Tmove(dx, dy))); stickMoved(new Set(LL.map(o => o.id))); chg(); endTool(); }
    },
    type(s) { const p = ptType(s, b); if (!p) return false; this.click(p); return true; }, enter() { endTool(); },
    draw(c, k, th, p) { if (b) { ghostDraw(c, k, th, Tmove(p[0] - b[0], p[1] - b[1])); dash(c, k, th, 1); path(c, [b, p], false); c.stroke(); c.setLineDash([]); } }
  };
};
T_.rotate = () => {
  let b = null; const apply = a => { snapU(); selO().filter(free).forEach(o => xf(o, Trot(b, -a))); chg(); endTool(); };
  return {
    name: 'تدوير', get base() { return b; }, prompt: () => b ? 'زاوية الدوران (انقر أو اكتب بالدرجات — عكس عقارب الساعة +)' : 'حدد مركز الدوران',
    click(p) { if (!b) { b = p; return; } apply(angOf(b, p)); },
    type(s) { if (!b) { const p = ptType(s, null); if (p) { b = p; return true; } return false; } const a = num(normIn(s), NaN); if (isFinite(a)) { apply(a); return true; } return false; }, enter() { endTool(); },
    draw(c, k, th, p) { if (b) { ghostDraw(c, k, th, Trot(b, -angOf(b, p))); dash(c, k, th, 1); path(c, [b, p], false); c.stroke(); c.setLineDash([]); } },
    hud: p => b ? fmt(mod360(angOf(b, p))) + '°' : null
  };
};
T_.scale = () => {
  let b = null;
  return {
    name: 'تكبير/تصغير', get base() { return b; }, prompt: () => b ? 'حدد معامل التكبير' : 'حدد نقطة الثبات', enter() { endTool(); },
    click(p) {
      if (!b) { b = p; const L0s = selO().filter(free), A0 = L0s.reduce((t, o) => t + (o.k === 'plot' ? plotArea(o) : 0), 0);
        ask('تحجيم الرسم (تغيير هندسي فعلي — ليس تقريب العرض)' + (A0 ? ' — المساحة الحالية ' + fmt(A0) + ' م²' : ''), [['f', 'المعامل (0.5 = نصف الأبعاد، 2 = ضعف الأبعاد)', '0.9', 'number'], ['d', 'تحجيم أبعاد القطع والشوارع أيضاً', true, 'check']], v => {
          const f = num(v.f, 1); if (!(f > 0) || f == 1) { endTool(); return; } snapU(); const L = selO().filter(free);
          L.forEach(o => { if (v.d) { clearLabels(o); xf(o, Tscale(b, f)); } else { const T = Tscale(b, f); T.s = 1; xf(o, T); } });
          if (v.d) BLK.forEach(bl => { if (bl.ids.every(i => SEL.has(i))) bl.w = rd(bl.w * f); });
          const A1 = L.reduce((t, o) => t + (o.k === 'plot' ? plotArea(o) : 0), 0); chg(); endTool();
          toast(A0 ? 'المساحة: ' + fmt(A0) + ' ← ' + fmt(A1) + ' م² (المعامل ×' + fmt(f) + ')' : 'تم التحجيم ×' + fmt(f));
        }); }
    },
    draw(c, k, th, p) { if (b) { c.fillStyle = th.acc; c.beginPath(); c.arc(b[0], b[1], 4 / k, 0, 7); c.fill(); } }
  };
};
T_.mirror = () => {
  let a = null;
  return {
    name: 'مرآة', get base() { return a; }, prompt: () => a ? 'نقطة ثانية على محور الانعكاس' : 'نقطة أولى على محور الانعكاس', enter() { endTool(); },
    click(p) { if (!a) { a = p; return; } const A = a, B = p; ask('مرآة', [['del', 'حذف العناصر الأصلية', false, 'check']], v => { snapU(); const L = selO().filter(free); L.forEach(o => { const q = cloneObj(o, true); xf(q, Tmirror(A, B)); OBJ.push(q); }); if (v.del) { OBJ = OBJ.filter(o => !SEL.has(o.id)); SEL.clear(); } chg(); endTool(); }); },
    draw(c, k, th, p) { if (a) { ghostDraw(c, k, th, Tmirror(a, p)); dash(c, k, th, 1); path(c, [a, p], false); c.stroke(); c.setLineDash([]); } }
  };
};
T_.offset = () => {
  let d = 1, obj = null, keep = true;
  const calc = (o, p) => {
    if (o.k === 'circle') { const r = dist(o.c, p); return { k: 'circle', c: o.c.slice(), r: rd(r), ly: o.ly, col: o.col, lw: o.lw, lt: o.lt }; }
    let pts, closed = false;
    if (o.k === 'plot') { pts = corners(o); closed = true; } else { pts = o.pts; closed = !!o.closed; }
    let best = null, bn = null; const m = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], n = nearSeg(p, a, b); if (!best || n.d < best.d) { best = n; bn = [a, b]; } }
    const l = dist(bn[0], bn[1]) || 1, nrm = [(bn[1][1] - bn[0][1]) / l, -(bn[1][0] - bn[0][0]) / l], side = ((p[0] - bn[0][0]) * nrm[0] + (p[1] - bn[0][1]) * nrm[1]) >= 0 ? 1 : -1;
    return { k: 'pl', pts: offsetPoly(pts, d * side, closed).map(q => [rd(q[0]), rd(q[1])]), closed, ly: o.k === 'plot' ? ST.cur : o.ly, col: o.col, lw: o.lw, lt: o.lt };
  };
  const t = {
    name: 'إزاحة', prompt: () => obj ? 'انقر على جهة الإزاحة' : 'حدد الخط/المضلع/الدائرة المراد إزاحته (المسافة ' + fmt(d) + ')',
    pick2: 1, enter() { endTool(); },
    click(p) {
      if (!obj) { const h = hitAt(p); if (h && ['pl', 'plot', 'circle'].includes(h.k)) { obj = h; SEL = new Set([h.id]); ui(); } else toast('حدد خطاً أو مضلعاً أو دائرة'); return; }
      snapU(); const n = calc(obj, p); n.id = ++nid; OBJ.push(n); if (!keep) OBJ = OBJ.filter(o => o !== obj); SEL = new Set([n.id]); obj = null; chg();
    },
    type(s) { const v = num(normIn(s), NaN); if (isFinite(v) && v > 0) { d = v; hint(); return true; } return false; },
    draw(c, k, th, p) { if (obj) { c.save(); c.globalAlpha = .7; drawObj(c, k, scrOpts(k, { sel: null }), Object.assign(calc(obj, p), { id: -1 })); c.restore(); } }
  };
  ask('إزاحة', [['d', 'مسافة الإزاحة (م)', '1', 'number'], ['keep', 'الإبقاء على الأصل', true, 'check']], v => { d = Math.max(.001, num(v.d, 1)); keep = v.keep; setTool(t); });
  return null;
};

/* ---------- أدوات الأراضي ---------- */
T_.plot = () => {
  ask('إضافة قطع', [['no', 'رقم القطعة', nextNo()], ['w', 'العرض (م)', '15', 'number'], ['h', 'الطول (م)', '20', 'number'], ['c', 'عدد الأعمدة', '1', 'number'], ['r', 'عدد الصفوف', '1', 'number']], o => {
    const w = num(o.w, 15), h = num(o.h, 20), C = Math.max(1, +o.c || 1), Rw = Math.max(1, +o.r || 1);
    const rects = []; for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) rects.push([i * w, j * h]);
    setTool({
      name: 'إضافة قطع', prompt: () => 'حدد موضع الزاوية العلوية اليسرى', enter() { endTool(); },
      click(p) { snapU(); let k = 0; const ids = []; rects.forEach(([ox, oy]) => ids.push(mkPlot(rd(p[0] + ox), rd(p[1] + oy), w, h, nx(o.no, k++)).id)); SEL = new Set(ids); chg(); endTool(); },
      draw(c, k, th, p) { c.save(); c.strokeStyle = th.acc; c.lineWidth = 1.5 / k; c.setLineDash([6 / k, 4 / k]); rects.forEach(([ox, oy]) => { c.strokeRect(p[0] + ox, p[1] + oy, w, h); }); c.restore(); },
      hud: () => `${C} × ${Rw} = ${C * Rw} قطعة`
    });
  });
  return null;
};
function placeRows(title, rows, widths) {
  const h = ST.dimH * PG.sc / 1000, rh = h * 1.9, cw = widths.map(w => w * h), W = cw.reduce((a, b) => a + b, 0), H = rows.length * rh;
  setTool({
    name: title, prompt: () => 'حدد موضع الزاوية العلوية اليسرى للجدول', enter() { endTool(); },
    click(p) {
      snapU(); mkPl([[p[0], p[1]], [p[0] + W, p[1]], [p[0] + W, p[1] + H], [p[0], p[1] + H]], true, { ly: 'TABLE', lw: .35 });
      for (let r = 1; r < rows.length; r++) mkPl([[p[0], p[1] + r * rh], [p[0] + W, p[1] + r * rh]], false, { ly: 'TABLE', lw: .18 });
      let x = p[0]; cw.forEach((w, i) => { x += w; if (i < cw.length - 1) mkPl([[x, p[1]], [x, p[1] + H]], false, { ly: 'TABLE', lw: .18 }); });
      rows.forEach((row, r) => { let cx_ = p[0]; row.forEach((s, i) => { mkText(String(s), cx_ + cw[i] / 2, p[1] + r * rh + rh / 2, h * .85, { ly: 'TABLE', b: r == 0 ? 1 : 0 }); cx_ += cw[i]; }); });
      chg(); endTool();
    },
    draw(c, k, th, p) { c.save(); c.strokeStyle = th.acc; c.lineWidth = 1.5 / k; c.setLineDash([6 / k, 4 / k]); c.strokeRect(p[0], p[1], W, H); c.restore(); }
  });
}
function coordRows() {
  const o = selO().find(o => o.k === 'plot' || (o.k === 'pl' && o.closed)); if (!o) { toast('حدد قطعة أو مضلعاً مغلقاً'); return null; }
  const cs = o.k === 'plot' ? corners(o) : o.pts, rows = [['النقطة', 'X', 'Y', 'الطول م', 'الاتجاه']];
  cs.forEach((a, i) => { const b = cs[(i + 1) % cs.length]; rows.push([i + 1, a[0].toFixed(2), (-a[1]).toFixed(2), fmt(dist(a, b)), dms(Math.atan2(b[0] - a[0], -(b[1] - a[1])) * R2D)]); });
  return { rows, title: o.k === 'plot' ? 'قطعة ' + o.no : 'مضلع', area: o.k === 'plot' ? plotArea(o) : polyArea(cs) };
}
function areaRows() {
  let L = selO().filter(o => o.k === 'plot' && !o.e); if (!L.length) L = OBJ.filter(o => o.k === 'plot' && !o.e && live(o));
  if (!L.length) { toast('لا توجد قطع'); return null; }
  L.sort((a, b) => (parseFloat(a.no) || 0) - (parseFloat(b.no) || 0) || String(a.no).localeCompare(b.no));
  const rows = [['رقم القطعة', 'المساحة م²', 'أولك', 'دونم']]; let tot = 0;
  L.forEach(p => { const a = labArea(p); tot += a; rows.push([p.no, a.toFixed(2), (a / 625).toFixed(3), (a / 2500).toFixed(4)]); });
  rows.push(['المجموع', tot.toFixed(2), (tot / 625).toFixed(3), (tot / 2500).toFixed(4)]);
  return rows;
}
function autoDim() {
  const L = selO().filter(o => o.k === 'plot' || (o.k === 'pl')); if (!L.length) return toast('حدد قطعاً أو مضلعات');
  snapU(); const h = ST.dimH * PG.sc / 1000;
  L.forEach(o => {
    const cs = o.k === 'plot' ? corners(o) : o.pts, closed = o.k === 'plot' || o.closed, c = centroid(cs), m = closed ? cs.length : cs.length - 1;
    for (let i = 0; i < m; i++) { const a = cs[i], b = cs[(i + 1) % cs.length]; if (dist(a, b) < h * 2) continue; const g = dimGeo({ a, b, off: 0 }), mm = mid(a, b), side = ((mm[0] - c[0]) * g.n[0] + (mm[1] - c[1]) * g.n[1]) >= 0 ? 1 : -1; mkDim(a, b, side * h * 3); }
  });
  chg();
}
function divide() {
  const L = selO().filter(o => o.k === 'plot' && !o.q && !o.e); if (L.length != 1) return toast('حدد قطعة مستطيلة واحدة');
  const o = L[0];
  ask('تقسيم القطعة إلى أجزاء متساوية', [['n', 'عدد الأجزاء', '2', 'number'], ['d', 'اتجاه التقسيم', 'بالعرض (أعمدة)', 'sel', ['بالعرض (أعمدة)', 'بالطول (صفوف)']], ['rn', 'ترقيم الأجزاء من', o.no]], v => {
    const n = Math.min(100, Math.max(2, Math.floor(num(v.n, 2)))), byW = v.d.startsWith('بالعرض'), c0 = ctr(o), parts = []; snapU();
    for (let i = 0; i < n; i++) {
      const q = cloneObj(o, true); delete q.s; q.t = {};
      if (byW) { q.w = rd(o.w / n); const off = -o.w / 2 + q.w * (i + .5), [rx, ry] = rot(off, 0, o.rot); q.x = rd(c0[0] + rx - q.w / 2); q.y = rd(c0[1] + ry - q.h / 2); }
      else { q.h = rd(o.h / n); const off = -o.h / 2 + q.h * (i + .5), [rx, ry] = rot(0, off, o.rot); q.x = rd(c0[0] + rx - q.w / 2); q.y = rd(c0[1] + ry - q.h / 2); }
      q.no = nx(v.rn, i); parts.push(q);
    }
    const idx = OBJ.indexOf(o); OBJ.splice(idx, 1, ...parts); BLK.forEach(b => { const i = b.ids.indexOf(o.id); if (i >= 0) b.ids.splice(i, 1, ...parts.map(p => p.id)); });
    SEL = new Set(parts.map(p => p.id)); chg();
  });
}
function renumber() {
  const L = selO().filter(o => o.k === 'plot' && !o.e); if (L.length < 2) return toast('حدد قطعتين أو أكثر');
  ask('إعادة ترقيم القطع', [['s', 'البدء من الرقم', '1', 'number'], ['d', 'الترتيب', 'صفوف: يمين ← يسار', 'sel', ['صفوف: يمين ← يسار', 'صفوف: يسار ← يمين', 'أعمدة: أعلى ← أسفل']]], v => {
    const tol = Math.max(.5, L.map(p => Math.min(p.w, p.h)).sort((a, b) => a - b)[L.length >> 1] / 2), key = p => { const c = ctr(p); return v.d.startsWith('أعمدة') ? [Math.round(c[0] / tol), c[1]] : [Math.round(c[1] / tol), v.d.includes('يمين ←') ? -c[0] : c[0]]; };
    snapU(); let n = Math.floor(num(v.s, 1)); [...L].sort((a, b) => { const A = key(a), B = key(b); return A[0] - B[0] || A[1] - B[1]; }).forEach(p => { p.no = String(n++); }); chg();
  });
}
function sidewalk() {
  const ids = selO().filter(o => o.k === 'plot' && !o.e).map(o => o.id); if (!ids.length) return toast('حدد قطع البلوك أولاً');
  ask('رصيف حول البلوك', [['w', 'عرض الرصيف (م)', '3', 'number'], ['c', 'لون الرصيف', PAL0.swF, 'color']], o => { snapU(); BLK = BLK.filter(b => !b.ids.some(i => ids.includes(i))); BLK.push({ id: ++nid, ids, w: num(o.w, 3), color: o.c.toLowerCase() === PAL0.swF.toLowerCase() ? '' : o.c }); chg(); });
}
function unwalk() { snapU(); BLK = BLK.filter(b => !b.ids.some(i => SEL.has(i))); chg(); }
function repeat() {
  const L = selO().filter(free); if (!L.length) return toast('حدد عناصر أولاً');
  ask('مصفوفة (تكرار)', [['nx', 'عدد الأعمدة', '2', 'number'], ['ny', 'عدد الصفوف', '1', 'number'], ['g', 'مسافة بين النسخ (م)', '0', 'number']], o => {
    const X = Math.max(1, +o.nx || 1), Y = Math.max(1, +o.ny || 1), g = num(o.g, 0), t = L.flatMap(ob => { const b = bboxOf(ob); return [[b.x0, b.y0], [b.x1, b.y1]]; });
    const bw = Math.max(...t.map(a => a[0])) - Math.min(...t.map(a => a[0])), bh = Math.max(...t.map(a => a[1])) - Math.min(...t.map(a => a[1])); snapU(); const cr = new Set();
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { if (!i && !j) continue; L.forEach(ob => { const q = cloneObj(ob); xf(q, Tmove(i * (bw + g), j * (bh + g))); OBJ.push(q); cr.add(q.id); }); }
    SEL = cr; chg();
  });
}
function explode() {
  const L = selO().filter(free); if (!L.length) return toast('حدد عناصر أولاً'); snapU(); const out = [];
  L.forEach(o => {
    let cs, closed;
    if (o.k === 'pl' && o.pts.length > 2) { cs = o.pts; closed = o.closed; } else if (o.k === 'plot') { cs = corners(o); closed = true; } else return;
    const m = closed ? cs.length : cs.length - 1; for (let i = 0; i < m; i++) out.push(mkPl([cs[i], cs[(i + 1) % cs.length]], false, { ly: o.k === 'plot' ? ST.cur : o.ly, col: o.col, lw: o.lw, lt: o.lt }).id);
    OBJ = OBJ.filter(x => x !== o); SEL.delete(o.id);
  });
  BLK.forEach(b => b.ids = b.ids.filter(i => getO(i))); BLK = BLK.filter(b => b.ids.length);
  if (out.length) SEL = new Set(out); chg();
}
function join() {
  const L = selO().filter(o => o.k === 'pl' && !o.closed && free(o)); if (L.length < 2) return toast('حدد خطين أو أكثر متصلين');
  snapU(); let pool = L.map(o => o.pts.map(p => p.slice())), cur = pool.shift(), ch = true; const eq = (a, b) => dist(a, b) < 1e-3;
  while (ch && pool.length) { ch = false; for (let i = 0; i < pool.length; i++) { const p = pool[i]; if (eq(cur.at(-1), p[0])) cur = cur.concat(p.slice(1)); else if (eq(cur.at(-1), p.at(-1))) cur = cur.concat(p.slice(0, -1).reverse()); else if (eq(cur[0], p.at(-1))) cur = p.slice(0, -1).concat(cur); else if (eq(cur[0], p[0])) cur = p.slice(1).reverse().concat(cur); else continue; pool.splice(i, 1); ch = true; break; } }
  const closed = cur.length > 2 && eq(cur[0], cur.at(-1)); if (closed) cur.pop();
  const first = L[0]; OBJ = OBJ.filter(o => !L.includes(o) || (pool.length && false)); const n = mkPl(cur, closed, { ly: first.ly, col: first.col, lw: first.lw, lt: first.lt });
  pool.forEach(p => mkPl(p, false, { ly: first.ly })); SEL = new Set([n.id]); chg();
}
function del() { if (!SEL.size) return; snapU(); OBJ = OBJ.filter(o => !(SEL.has(o.id) && free(o))); BLK.forEach(b => b.ids = b.ids.filter(i => getO(i))); BLK = BLK.filter(b => b.ids.length); SEL.clear(); chg(); }
function selSimilar() {
  const f = selO()[0]; if (!f) return toast('حدد عنصراً أولاً');
  SEL = new Set(OBJ.filter(o => free(o) && o.k === f.k && o.ly === f.ly && (f.k !== 'plot' || (Math.abs(o.w - f.w) < 1e-6 && Math.abs(o.h - f.h) < 1e-6))).map(o => o.id)); ui(); draw();
}
function selAll() { SEL = new Set(OBJ.filter(free).map(o => o.id)); ui(); draw(); }
function selNone() { SEL.clear(); ui(); draw(); }
function selInvert() { SEL = new Set(OBJ.filter(o => free(o) && !SEL.has(o.id)).map(o => o.id)); ui(); draw(); }
function clearMeas() { MEAS = []; $('#res').hidden = true; draw(); }

/* ---------- الأوامر ---------- */
const CMD = {
  select: () => endTool(), line: () => setTool(T_.line()), pline: () => setTool(T_.pline()), rect: () => setTool(T_.rect()), circle: () => setTool(T_.circle()),
  text: () => setTool(T_.text()), dim: () => setTool(T_.dim()), dist: () => { MEAS = []; setTool(T_.dist()); }, area: () => { MEAS = []; setTool(T_.area()); }, angle: () => { MEAS = []; setTool(T_.angle()); }, clearmeas: clearMeas,
  move: () => withSel('نقل', () => setTool(T_.move(false))), copy: () => withSel('نسخ', () => setTool(T_.move(true))),
  rot90: () => withSel('تدوير', () => { const L = selO().filter(free); if (!L.length) return; let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; L.forEach(o => { const b = bboxOf(o); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); }); snapU(); const c = [(x0 + x1) / 2, (y0 + y1) / 2]; L.forEach(o => xf(o, Trot(c, -90))); chg(); }),
  paper: () => { snapU(); MT.frame = MT.frame === false; chg(); toast(MT.frame === false ? 'تم إخفاء حد الورقة' : 'تم إظهار حد الورقة'); },
  rotate: () => withSel('تدوير', () => setTool(T_.rotate())), scale: () => withSel('تكبير/تصغير', () => setTool(T_.scale())),
  mirror: () => withSel('مرآة', () => setTool(T_.mirror())), offset: () => { setTool(null); const t = T_.offset(); },
  explode, join, del, array: () => withSel('مصفوفة', repeat),
  plot: () => { setTool(null); T_.plot(); }, plotpoly: () => setTool(T_.plotpoly()), road: () => setTool(T_.road()),
  sidewalk: () => withSel('رصيف', sidewalk), unwalk, divide: () => withSel('تقسيم', divide), renumber: () => withSel('ترقيم', renumber), autodim: () => withSel('أبعاد تلقائية', autoDim),
  coordtable: () => withSel('جدول إحداثيات', () => { const r = coordRows(); if (r) placeRows('جدول إحداثيات', r.rows, [4, 9, 9, 7, 10]); }),
  areatable: () => { const r = areaRows(); if (r) placeRows('جدول المساحات', r, [8, 9, 7, 8]); },
  undo, redo, fit: () => fit(), fitsel: () => fit(true), zin: () => zoomAt(1.4, cv.clientWidth / 2, cv.clientHeight / 2), zout: () => zoomAt(.71, cv.clientWidth / 2, cv.clientHeight / 2),
  selall: selAll, selnone: selNone, selinv: selInvert, selsim: selSimilar,
  grid: () => { ST.grid = !ST.grid; chg(); }, snap: () => { ST.snap = !ST.snap; chg(); }, osnap: () => { ST.osnap = !ST.osnap; chg(); },
  ortho: () => { ST.ortho = !ST.ortho; if (ST.ortho) ST.polar = false; chg(); }, polar: () => { ST.polar = !ST.polar; if (ST.polar) ST.ortho = false; chg(); },
  sheets: () => { ST.sheets = !ST.sheets; chg(); }, layers: () => panel('layers'), props: () => panel('props'),
  theme: () => { ST.theme = ST.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('lm_theme', ST.theme); } catch (e) { } applyTheme(); draw(); ui(); }
};
const ALIAS = {
  l: 'line', line: 'line', 'خط': 'line', pl: 'pline', pline: 'pline', 'متعدد': 'pline', rec: 'rect', rect: 'rect', 'مستطيل': 'rect', c: 'circle', circle: 'circle', 'دائرة': 'circle',
  t: 'text', text: 'text', 'نص': 'text', dim: 'dim', dli: 'dim', 'بعد': 'dim', di: 'dist', dist: 'dist', 'مسافة': 'dist', aa: 'area', area: 'area', 'مساحة': 'area', ang: 'angle', 'زاوية': 'angle',
  m: 'move', move: 'move', 'نقل': 'move', co: 'copy', cp: 'copy', copy: 'copy', 'نسخ': 'copy', ro: 'rot90', r90: 'rot90', rr: 'rotate', rotate: 'rotate', 'تدوير': 'rot90', 'تدوير_حر': 'rotate', sc: 'scale', scale: 'scale', 'تحجيم': 'scale', 'تكبير': 'zin', 'تصغير': 'zout',
  mi: 'mirror', mirror: 'mirror', 'مرآة': 'mirror', o: 'offset', offset: 'offset', 'ازاحة': 'offset', 'إزاحة': 'offset', x: 'explode', explode: 'explode', j: 'join', join: 'join', 'دمج': 'join',
  e: 'del', del: 'del', erase: 'del', 'حذف': 'del', ar: 'array', array: 'array', 'مصفوفة': 'array', u: 'undo', undo: 'undo', 'تراجع': 'undo', redo: 'redo', 'اعادة': 'redo',
  plot: 'plot', 'قطعة': 'plot', pp: 'plotpoly', road: 'road', 'شارع': 'road', div: 'divide', divide: 'divide', 'تقسيم': 'divide', side: 'sidewalk', 'رصيف': 'sidewalk', num: 'renumber', 'ترقيم': 'renumber',
  z: 'fit', ze: 'fit', 'ملاءمة': 'fit', za: 'fit', zs: 'fitsel', a: 'selall', 'الكل': 'selall', la: 'layers', 'طبقات': 'layers', pr: 'props', 'خصائص': 'props',
  f7: 'grid', grid: 'grid', f9: 'snap', snap: 'snap', f8: 'ortho', ortho: 'ortho', f10: 'polar', polar: 'polar', f3: 'osnap', osnap: 'osnap', ad: 'autodim', ct: 'coordtable', at: 'areatable', 'جدول': 'areatable'
};
function run(n) { if (CMD[n]) { if (!['undo', 'redo', 'fit', 'fitsel', 'zin', 'zout', 'grid', 'snap', 'osnap', 'ortho', 'polar', 'sheets', 'layers', 'props', 'theme', 'selall', 'selnone', 'selinv', 'selsim', 'del', 'clearmeas'].includes(n)) LASTCMD = n; CMD[n](); if (TL) TL.cmd = n; } }
function cmdEnter(s) {
  s = s.trim();
  if (TL) { if (s === '') { if (TL.enter) TL.enter(); return; } if (TL.type && TL.type(s) !== false) { ui(); return; } }
  if (s === '') { if (LASTCMD) run(LASTCMD); return; }
  const c = ALIAS[normIn(s).toLowerCase()] || ALIAS[s.toLowerCase()]; if (c) run(c); else toast('أمر غير معروف: ' + s);
}
function onBack() {
  if (typeof IMGEDIT !== 'undefined' && IMGEDIT && !document.querySelector('.md')) { imgDone(); return true; }
  if (document.querySelector('.md')) { document.querySelector('.md').remove(); return true; }
  if (!$('#res').hidden) { $('#res').hidden = true; return true; }
  if ($('#side').classList.contains('open')) { panel(null); return true; }
  if ($('#menu') && !$('#menu').hidden) { $('#menu').hidden = true; return true; }
  if (TL) { endTool(); return true; }
  if (SEL.size) { selNone(); return true; }
  return false;
}
/* ---------- لوحة المفاتيح ---------- */
addEventListener('keydown', e => {
  const inp = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA');
  if (e.key === ' ' && !inp) { e.preventDefault(); if (TL && TL.enter) TL.enter(); else if (LASTCMD) run(LASTCMD); return; }
  if (e.key === 'Escape') { if (document.querySelector('.md')) { document.querySelector('.md').remove(); return; } if (inp && e.target.id === 'cmd') e.target.value = ''; onBack(); return; }
  if (inp) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); return; }
  if ((e.ctrlKey || e.metaKey) && (k === 'y' || (e.shiftKey && k === 'z'))) { e.preventDefault(); redo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); selAll(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); saveProject(); return; }
  if (e.key === 'Enter') { if (TL && TL.enter) TL.enter(); else if (LASTCMD) run(LASTCMD); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { del(); return; }
  const f = { F3: 'osnap', F7: 'grid', F8: 'ortho', F9: 'snap', F10: 'polar' }[e.key]; if (f) { e.preventDefault(); run(f); return; }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { const c = $('#cmd'); c.focus(); }
});
addEventListener('keyup', e => { });
