'use strict';
/* =====================================================================
   render.js — الرسم على اللوحة (يُستخدم أيضاً للتصدير إلى PDF/PNG)
   ===================================================================== */
const cv = $('#cv'), cx = cv.getContext('2d');
const V = { x: -10, y: -10, k: 6 };
const FONT = '"Segoe UI",Tahoma,Roboto,"Noto Naskh Arabic","Noto Sans Arabic",Arial,sans-serif';
const TH = {
  dark: { bg: '#1b1f24', fg: '#e8eaed', gr: 'rgba(255,255,255,.05)', grM: 'rgba(255,255,255,.11)', acc: '#4da3ff', snap: '#ffd60a', dark: 1 },
  light: { bg: '#f2f2ef', fg: '#16191d', gr: 'rgba(0,0,0,.06)', grM: 'rgba(0,0,0,.14)', acc: '#1565d8', snap: '#a87400' },
  print: { bg: '#ffffff', fg: '#000000', acc: '#1565d8', snap: '#a87400', print: 1 }
};
const theme = () => TH[ST.theme] || TH.dark;

/* ---------- ألوان ---------- */
const hex3 = h => { h = h.slice(1); if (h.length == 3) h = [...h].map(x => x + x).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const lumOf = h => { const [r, g, b] = hex3(h); return (.2126 * r + .7152 * g + .0722 * b) / 255; };
function adapt(c, th) {
  if (!c || c === 'auto') return th.fg;
  if (c[0] !== '#') return c;
  const [r, g, b] = hex3(c), L = lumOf(c);
  if (th.dark) { if (L < .3) { const t = .55; return toHex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t); } }
  else if (L > .66) { const f = .62 / L; return toHex(r * f, g * f, b * f); }
  return c;
}

/* ---------- نص ومسارات ---------- */
function txt(c, s, x, y, fs, col, r = 0, b = 0) {
  c.save(); c.translate(x, y); c.rotate(r); c.font = (b ? 'bold ' : '') + fs + 'px ' + FONT; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.direction = /[؀-ۿ]/.test(s) ? 'rtl' : 'ltr'; c.fillText(s, 0, 0); c.restore();
}
function path(c, pts, closed = true) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (closed) c.closePath(); }
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 7); }

/* ---------- رسم الكائنات ---------- */
function labels(p) {
  if (p.e) return [];
  const [cx0, cy0] = ctr(p), m = Math.min(p.w, p.h), f = p.fs || 1, fs = Math.max(m * .1, .2) * f, rad = m * .2 * f, t = p.t || {}, s = p.s || {}, o = k => t[k] || [0, 0], L = [], cs = corners(p);
  L.push({ k: 'no', s: p.no, x: cx0 + o('no')[0], y: cy0 + o('no')[1], r: 0, fs: fs * (p.no.length > 3 ? .85 : 1.1), b: 1, rad });
  L.push({ k: 'a', s: s.a || fmt(plotArea(p)) + 'm²', x: cx0 + o('a')[0], y: cy0 + rad + fs + o('a')[1], r: 0, fs });
  if (!p.q) {
    const a = p.rot * D2R, w = rot(0, -p.h / 2 + fs, p.rot), h = rot(-p.w / 2 + fs, 0, p.rot);
    L.push({ k: 'w', s: s.w || fmt(p.w) + 'm', x: cx0 + w[0] + o('w')[0], y: cy0 + w[1] + o('w')[1], r: a, fs, d: 1 }, { k: 'h', s: s.h || fmt(p.h) + 'm', x: cx0 + h[0] + o('h')[0], y: cy0 + h[1] + o('h')[1], r: a - PI / 2, fs, d: 1 });
  } else cs.forEach((a, i) => {
    const b = cs[(i + 1) % cs.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = dist(a, b); if (l < fs * 2) return;
    let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (r > PI / 2 || r < -PI / 2) r += PI;
    const dx = cx0 - mx, dy = cy0 - my, dl = Math.hypot(dx, dy) || 1, k = 'e' + i;
    L.push({ k, s: s[k] || fmt(l) + 'm', x: mx + dx / dl * fs * .9 + o(k)[0], y: my + dy / dl * fs * .9 + o(k)[1], r, fs, d: 1 });
  });
  return L;
}
function dRoad(c, k, o, r) {
  const th = o.th, rp = () => { c.beginPath(); r.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
  const fillc = r.c || '#4a4a4a', edge = th.dark ? 'rgba(200,205,212,.55)' : 'rgba(40,44,50,.6)';
  c.setLineDash([]); c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = edge; c.lineWidth = r.w; rp(); c.stroke();
  c.strokeStyle = fillc; c.lineWidth = Math.max(r.w - 2 * o.lw(.18), r.w * .6); rp(); c.stroke();
  if (r.d !== false) { c.save(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = Math.max(r.w * .06, .2); c.setLineDash([0, Math.max(r.w * .35, .5)]); rp(); c.stroke(); c.restore(); }
  if (o.sel && o.sel.has(r.id)) { c.save(); c.strokeStyle = th.acc; c.globalAlpha = .4; c.lineWidth = r.w + 6 / k; rp(); c.stroke(); c.restore(); }
  const i = Math.floor(r.pts.length / 2), a = r.pts[Math.max(0, i - 1)], b = r.pts[i]; let g = Math.atan2(b[1] - a[1], b[0] - a[0]); if (g > PI / 2 || g < -PI / 2) g += PI;
  txt(c, r.name, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r.w * .4, '#fff', g);
}
function dBlk(c, k, o, b) {
  const h = blkHull(b); if (!h.length) return;
  path(c, offHull(h, b.w)); c.fillStyle = b.color; c.fill(); path(c, h); c.fillStyle = o.th.bg; c.fill();
}
function dPlot(c, k, o, p) {
  const th = o.th, cs = corners(p), line = adapt(p.border || LY(p.ly).c, th);
  path(c, cs);
  if (p.fill) { c.fillStyle = p.fill; c.fill(); }
  c.setLineDash([]); c.strokeStyle = line; c.lineWidth = o.lw((p.bw || 2) / 8); c.stroke();
  const dimc = adapt(LY('DIMS').c, th), txtc = p.fill && lumOf(p.fill) > .55 ? '#222' : th.fg;
  for (const l of labels(p)) {
    if (l.k == 'no') { circ(c, l.x, l.y, l.rad); c.fillStyle = th.bg; c.fill(); c.strokeStyle = adapt(p.circle, th); c.lineWidth = o.lw(.25); c.stroke(); }
    txt(c, l.s, l.x, l.y, l.fs, l.k == 'no' ? adapt(p.circle, th) : l.d ? dimc : txtc, l.r, l.b);
  }
  if (o.sel && o.sel.has(p.id)) { path(c, cs); c.fillStyle = th.acc; c.globalAlpha = .18; c.fill(); c.globalAlpha = 1; c.strokeStyle = th.acc; c.lineWidth = 2.5 / k; c.stroke(); }
}
function dGen(c, k, o, g) {
  const th = o.th, col = adapt(g.col || LY(g.ly).c, th), lw = o.lw(g.lw || .25);
  const stroke = () => { c.setLineDash((LT[g.lt] || []).map(v => v * o.dsc)); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); c.setLineDash([]); };
  if (g.k === 'pl') {
    path(c, g.pts, g.closed); if (g.closed && g.fill) { c.fillStyle = g.fill; c.fill(); } stroke();
    if (o.sel && o.sel.has(g.id)) { path(c, g.pts, g.closed); c.save(); c.strokeStyle = th.acc; c.globalAlpha = .45; c.lineWidth = lw + 5 / k; c.stroke(); c.restore(); }
  } else {
    circ(c, g.c[0], g.c[1], g.r); if (g.fill) { c.fillStyle = g.fill; c.fill(); } stroke();
    if (o.sel && o.sel.has(g.id)) { circ(c, g.c[0], g.c[1], g.r); c.save(); c.strokeStyle = th.acc; c.globalAlpha = .45; c.lineWidth = lw + 5 / k; c.stroke(); c.restore(); }
  }
}
function dDim(c, k, o, d) {
  const th = o.th, g = dimGeo(d), col = adapt(d.col || LY(d.ly).c, th), h = g.h, s = d.off >= 0 ? 1 : -1, lw = o.lw(.18);
  c.setLineDash([]); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw;
  const gap = h * .35, ov = h * .6;
  [[d.a, g.p1], [d.b, g.p2]].forEach(([a, b]) => {
    if (Math.abs(d.off) < 1e-9) return;
    c.beginPath(); c.moveTo(a[0] + g.n[0] * gap * s, a[1] + g.n[1] * gap * s); c.lineTo(b[0] + g.n[0] * ov * s, b[1] + g.n[1] * ov * s); c.stroke();
  });
  c.beginPath(); c.moveTo(g.p1[0] - g.u[0] * h * .6, g.p1[1] - g.u[1] * h * .6); c.lineTo(g.p2[0] + g.u[0] * h * .6, g.p2[1] + g.u[1] * h * .6); c.stroke();
  const arrow = (p, dir) => { const L = h * 1.1, W = h * .22, bx = p[0] - dir[0] * L, by = p[1] - dir[1] * L; path(c, [p, [bx + dir[1] * W, by - dir[0] * W], [bx - dir[1] * W, by + dir[0] * W]]); c.fill(); };
  if (g.L > h * 2.6) { arrow(g.p1, [-g.u[0], -g.u[1]]); arrow(g.p2, g.u); }
  txt(c, g.txt, g.tp[0], g.tp[1], h, col, g.ang);
  if (o.sel && o.sel.has(d.id)) { c.save(); c.strokeStyle = th.acc; c.globalAlpha = .5; c.lineWidth = lw + 5 / k; c.beginPath(); c.moveTo(g.p1[0], g.p1[1]); c.lineTo(g.p2[0], g.p2[1]); c.stroke(); c.restore(); }
}
function dText(c, k, o, t) {
  txt(c, t.s, t.x, t.y, t.fs, adapt(t.col || LY(t.ly).c, o.th), t.rot * D2R, t.b);
  if (o.sel && o.sel.has(t.id)) { path(c, tcorn(t)); c.strokeStyle = o.th.acc; c.lineWidth = 2 / k; c.stroke(); }
}
function drawObj(c, k, o, ob) {
  switch (ob.k) { case 'road': return dRoad(c, k, o, ob); case 'plot': return dPlot(c, k, o, ob); case 'pl': case 'circle': return dGen(c, k, o, ob); case 'dim': return dDim(c, k, o, ob); case 'text': return dText(c, k, o, ob); }
}
function scene(c, k, o) {
  c.lineCap = c.lineJoin = 'round';
  const L = OBJ.filter(live);
  for (const r of L) if (r.k === 'road') dRoad(c, k, o, r);
  for (const b of BLK) dBlk(c, k, o, b);
  for (const p of L) if (p.k === 'plot') dPlot(c, k, o, p);
  for (const p of L) if (p.k === 'pl' || p.k === 'circle') dGen(c, k, o, p);
  for (const p of L) if (p.k === 'dim') dDim(c, k, o, p);
  for (const p of L) if (p.k === 'text') dText(c, k, o, p);
}
const scrOpts = (k, extra) => Object.assign({ th: theme(), lw: mm => Math.max(1.2, mm * 5) / k, dsc: 3.8 / k }, extra);

/* ---------- الإطار ولوحة العنوان (إحداثيات بالمليمتر) ---------- */
function sheetCells() {
  const [pw, ph] = pgm(), ox = PG.ox || 0, oy = PG.oy || 0, set = new Map();
  OBJ.forEach(o => { if (!live(o)) return; const b = bboxOf(o); addBox(b); });
  BLK.forEach(b => { const h = blkHull(b); if (h.length) addBox(bxo(offHull(h, b.w))); });
  function bxo(q) { return { x0: Math.min(...q.map(a => a[0])), y0: Math.min(...q.map(a => a[1])), x1: Math.max(...q.map(a => a[0])), y1: Math.max(...q.map(a => a[1])) }; }
  function addBox(b) {
    const i0 = Math.floor((b.x0 - ox) / pw), i1 = Math.floor((b.x1 - ox - 1e-9) / pw), j0 = Math.floor((b.y0 - oy) / ph), j1 = Math.floor((b.y1 - oy - 1e-9) / ph);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 2000) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) set.set(i + ',' + j, [i, j]);
  }
  return [...set.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
function sheetFrame(c, kk, th, wm, hm, info) {
  const fg = th.fg, M = 10, ink = fg;
  c.setLineDash([]); c.lineCap = c.lineJoin = 'miter';
  c.strokeStyle = ink; c.lineWidth = Math.max(.7, .7);
  c.beginPath(); c.rect(M, M, wm - 2 * M, hm - 2 * M); c.stroke();
  c.lineWidth = .25; c.beginPath(); c.rect(M - 4, M - 4, wm - 2 * M + 8, hm - 2 * M + 8); c.stroke();
  /* لوحة العنوان */
  const W = Math.min(150, wm - 2 * M - 4), rows = [11, 8, 8, 8], H = rows.reduce((a, b) => a + b, 0), x0 = M, y0 = hm - M - H;
  if (!info.scr) { c.fillStyle = th.bg; c.fillRect(x0, y0, W, H); } c.strokeStyle = ink; c.lineWidth = .5; c.beginPath(); c.rect(x0, y0, W, H); c.stroke();
  c.lineWidth = .25; let y = y0; const ys = [];
  rows.forEach((r, i) => { ys.push(y); if (i) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + W, y); c.stroke(); } y += r; });
  const cell = (i, n, j, label, val, bold) => { const w = W / n, cxm = x0 + w * (j + .5), cym = ys[i] + rows[i] / 2; if (j) { c.beginPath(); c.moveTo(x0 + w * j, ys[i]); c.lineTo(x0 + w * j, ys[i] + rows[i]); c.stroke(); } txt(c, label ? label + ' ' + (val || '—') : val, cxm, cym, bold ? 4.4 : 2.6, fg, 0, bold); };
  cell(0, 1, 0, '', MT.name || 'مخطط', 1);
  cell(1, 2, 0, 'المالك:', MT.owner); cell(1, 2, 1, 'الموقع:', MT.loc);
  cell(2, 3, 0, 'المقياس', '1:' + PG.sc); cell(2, 3, 1, 'الورقة', info.n); cell(2, 3, 2, 'التاريخ:', MT.date);
  cell(3, 2, 0, 'المصمم:', MT.by); cell(3, 2, 1, 'رقم المخطط:', MT.no);
  /* السهم الشمالي */
  if (MT.north !== false) {
    const nx_ = M + 14, ny = M + 22; c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = .4; circ(c, nx_, ny, 8); c.stroke();
    path(c, [[nx_, ny - 7], [nx_ + 3.6, ny + 5.5], [nx_, ny + 2.6], [nx_ - 3.6, ny + 5.5]]); c.fill();
    txt(c, 'N', nx_, ny - 11.5, 3.4, fg, 0, 1);
  }
  /* مسطرة المقياس */
  if (MT.bar !== false) {
    const cand = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000]; let Lm = cand[0];
    cand.forEach(v => { if (v * 1000 / PG.sc <= 62) Lm = v; });
    const Lmm = Lm * 1000 / PG.sc, bx = wm - M - 8 - Lmm, by = hm - M - 9;
    c.strokeStyle = ink; c.lineWidth = .3;
    [0, 1].forEach(i => { c.fillStyle = i ? th.bg : ink; c.fillRect(bx + i * Lmm / 2, by, Lmm / 2, 1.8); c.beginPath(); c.rect(bx + i * Lmm / 2, by, Lmm / 2, 1.8); c.stroke(); });
    txt(c, '0', bx, by - 2.2, 2.4, fg); txt(c, String(Lm / 2), bx + Lmm / 2, by - 2.2, 2.4, fg); txt(c, Lm + ' م', bx + Lmm, by - 2.2, 2.4, fg);
    txt(c, 'مقياس الرسم 1:' + PG.sc, bx + Lmm / 2, by + 5, 2.6, fg);
  }
}
const frameInfo = (cells, i, j) => { const n = cells.findIndex(a => a[0] == i && a[1] == j); return { n: n < 0 ? '—' : (n + 1) + ' / ' + cells.length + '  (' + (j + 1) + '-' + (i + 1) + ')' }; };

/* ---------- الشبكة والورقة على الشاشة ---------- */
function drawGrid(c, k, x0, y0, x1, y1, th) {
  let g = ST.gridStep; if (!(g > 0)) return; while (g * k < 11) g *= 5;
  if ((x1 - x0) / g > 600) return;
  c.lineWidth = 1 / k;
  const gx = Math.floor(x0 / g), gy = Math.floor(y0 / g);
  c.strokeStyle = th.gr; c.beginPath();
  for (let i = gx; i * g <= x1; i++) if (i % 5) { c.moveTo(i * g, y0); c.lineTo(i * g, y1); }
  for (let j = gy; j * g <= y1; j++) if (j % 5) { c.moveTo(x0, j * g); c.lineTo(x1, j * g); }
  c.stroke(); c.strokeStyle = th.grM; c.beginPath();
  for (let i = gx; i * g <= x1; i++) if (!(i % 5)) { c.moveTo(i * g, y0); c.lineTo(i * g, y1); }
  for (let j = gy; j * g <= y1; j++) if (!(j % 5)) { c.moveTo(x0, j * g); c.lineTo(x1, j * g); }
  c.stroke();
}
function drawSheets(c, k, x0, y0, x1, y1, th) {
  const [pw, ph, wm, hm] = pgm(), ox = PG.ox || 0, oy = PG.oy || 0, m = PG.sc / 1000;
  const i0 = Math.floor((x0 - ox) / pw), i1 = Math.ceil((x1 - ox) / pw), j0 = Math.floor((y0 - oy) / ph), j1 = Math.ceil((y1 - oy) / ph);
  if ((i1 - i0) * (j1 - j0) > 400) return;
  const cells = MT.frame !== false ? sheetCells() : null;
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
    c.save(); c.translate(ox + i * pw, oy + j * ph); c.scale(m, m);
    c.strokeStyle = th.acc; c.lineWidth = 1.5 / (k * m); c.setLineDash([8 / (k * m), 5 / (k * m)]); c.beginPath(); c.rect(0, 0, wm, hm); c.stroke(); c.setLineDash([]);
    if (cells) sheetFrame(c, k * m, th, wm, hm, Object.assign(frameInfo(cells, i, j), { scr: 1 }));
    else txt(c, 'ورقة ' + (j + 1) + '-' + (i + 1), 24, 6, 4, th.acc);
    c.restore();
  }
}

/* ---------- الرسم الرئيسي ---------- */
const w2s = p => [(p[0] - V.x) * V.k, (p[1] - V.y) * V.k];
const s2w = (sx, sy) => [sx / V.k + V.x, sy / V.k + V.y];
let raf = 0;
function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }
function paint() {
  const w = $('#w'), d = devicePixelRatio || 1, cw = w.clientWidth, ch = w.clientHeight; if (!cw || !ch) return;
  if (cv.width != Math.round(cw * d) || cv.height != Math.round(ch * d)) { cv.width = Math.round(cw * d); cv.height = Math.round(ch * d); }
  const th = theme(), k = V.k, x0 = V.x, y0 = V.y, x1 = V.x + cw / k, y1 = V.y + ch / k;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = th.bg; cx.fillRect(0, 0, cv.width, cv.height);
  cx.setTransform(d * k, 0, 0, d * k, -x0 * k * d, -y0 * k * d);
  if (ST.grid) drawGrid(cx, k, x0, y0, x1, y1, th);
  /* محورا الأصل */
  cx.lineWidth = 1 / k; cx.strokeStyle = 'rgba(229,72,77,.55)'; cx.beginPath(); cx.moveTo(x0, 0); cx.lineTo(x1, 0); cx.stroke();
  cx.strokeStyle = 'rgba(47,179,109,.55)'; cx.beginPath(); cx.moveTo(0, y0); cx.lineTo(0, y1); cx.stroke();
  const o = scrOpts(k, { sel: SEL }); scene(cx, k, o);
  if (ST.sheets) drawSheets(cx, k, x0, y0, x1, y1, th);
  overlay(cx, k, th, cw, ch, d);
}
function overlay(c, k, th, cw, ch, d) {
  /* قياسات دائمة */
  (typeof MEAS !== 'undefined' ? MEAS : []).forEach(m => drawMeas(c, k, th, m));
  /* مقابض التحرير */
  if (typeof drawGrips === 'function') drawGrips(c, k, th);
  /* معاينة الأداة */
  if (typeof TL !== 'undefined' && TL && TL.draw && CUR.p) { c.save(); c.lineCap = c.lineJoin = 'round'; TL.draw(c, k, th, CUR.p); c.restore(); }
  if (typeof DRAGV !== 'undefined' && DRAGV) DRAGV(c, k, th);
  /* عناصر الشاشة (بالبكسل) */
  c.setTransform(d, 0, 0, d, 0, 0);
  if (typeof BOX !== 'undefined' && BOX) { const b = BOX, win = b.x1 >= b.x0; c.fillStyle = win ? 'rgba(77,163,255,.16)' : 'rgba(79,200,120,.16)'; c.strokeStyle = win ? '#4da3ff' : '#4fc878'; c.setLineDash(win ? [] : [5, 4]); c.lineWidth = 1; const rx = Math.min(b.x0, b.x1), ry = Math.min(b.y0, b.y1); c.fillRect(rx, ry, Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); c.strokeRect(rx, ry, Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); c.setLineDash([]); }
  if (typeof CUR !== 'undefined' && CUR.p && typeof TL !== 'undefined' && TL && !TL.pick) drawCursor(c, k, th);
  /* أيقونة UCS */
  const ux = 36, uy = ch - 30; c.lineWidth = 1.6; c.lineCap = 'round';
  c.strokeStyle = '#e5484d'; c.beginPath(); c.moveTo(ux, uy); c.lineTo(ux + 22, uy); c.stroke(); txt(c, 'X', ux + 30, uy, 11, '#e5484d', 0, 1);
  c.strokeStyle = '#2fb36d'; c.beginPath(); c.moveTo(ux, uy); c.lineTo(ux, uy - 22); c.stroke(); txt(c, 'Y', ux, uy - 31, 11, '#2fb36d', 0, 1);
  c.strokeStyle = th.fg; c.globalAlpha = .6; c.strokeRect(ux - 3, uy - 3, 6, 6); c.globalAlpha = 1;
}
function drawCursor(c, k, th) {
  const s = w2s(CUR.p);
  if (CUR.mouse) { c.strokeStyle = th.fg; c.globalAlpha = .75; c.lineWidth = 1; c.beginPath(); c.moveTo(s[0] - 14, s[1]); c.lineTo(s[0] + 14, s[1]); c.moveTo(s[0], s[1] - 14); c.lineTo(s[0], s[1] + 14); c.stroke(); c.globalAlpha = 1; }
  else if (CUR.ret) { c.strokeStyle = th.acc; c.lineWidth = 1.4; circ(c, s[0], s[1], 11); c.stroke(); c.beginPath(); c.moveTo(s[0] - 18, s[1]); c.lineTo(s[0] + 18, s[1]); c.moveTo(s[0], s[1] - 18); c.lineTo(s[0], s[1] + 18); c.stroke(); }
  if (CUR.sn) {
    const t = CUR.sn.t, S = 7; c.strokeStyle = th.snap; c.lineWidth = 2; c.beginPath();
    if (t == 'end') c.rect(s[0] - S, s[1] - S, 2 * S, 2 * S);
    else if (t == 'mid') { c.moveTo(s[0], s[1] - S); c.lineTo(s[0] + S, s[1] + S * .8); c.lineTo(s[0] - S, s[1] + S * .8); c.closePath(); }
    else if (t == 'cen') c.arc(s[0], s[1], S, 0, 7);
    else if (t == 'int') { c.moveTo(s[0] - S, s[1] - S); c.lineTo(s[0] + S, s[1] + S); c.moveTo(s[0] + S, s[1] - S); c.lineTo(s[0] - S, s[1] + S); }
    else if (t == 'per') { c.moveTo(s[0] - S, s[1] - S); c.lineTo(s[0] - S, s[1] + S); c.lineTo(s[0] + S, s[1] + S); c.moveTo(s[0] - S, s[1]); c.lineTo(s[0], s[1]); c.lineTo(s[0], s[1] + S); }
    else if (t == 'nea') { c.moveTo(s[0] - S, s[1] - S); c.lineTo(s[0] + S, s[1] - S); c.lineTo(s[0] - S, s[1] + S); c.lineTo(s[0] + S, s[1] + S); c.closePath(); }
    else { c.moveTo(s[0] - S, s[1]); c.lineTo(s[0] + S, s[1]); c.moveTo(s[0], s[1] - S); c.lineTo(s[0], s[1] + S); }
    c.stroke();
    const names = { end: 'نقطة نهاية', mid: 'منتصف', cen: 'مركز', int: 'تقاطع', per: 'عمودي', nea: 'أقرب نقطة', grid: 'شبكة' };
    c.font = '11px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'left'; c.direction = 'rtl';
    const tw = c.measureText(names[t]).width + 10; c.fillStyle = 'rgba(20,24,28,.92)'; c.fillRect(s[0] + 12, s[1] + 12, tw, 18); c.strokeStyle = th.snap; c.lineWidth = 1; c.strokeRect(s[0] + 12, s[1] + 12, tw, 18); c.fillStyle = '#ffd60a'; c.fillText(names[t], s[0] + 17, s[1] + 21);
  }
  if (CUR.hud) {
    c.font = '12px ui-monospace,Consolas,monospace'; c.direction = 'ltr'; c.textAlign = 'left'; c.textBaseline = 'middle';
    const tw = c.measureText(CUR.hud).width + 12; let hx = s[0] + 16, hy = s[1] - 30; if (hx + tw > $('#w').clientWidth) hx = s[0] - tw - 16; if (hy < 4) hy = s[1] + 34;
    c.fillStyle = 'rgba(20,24,28,.92)'; c.fillRect(hx, hy, tw, 20); c.strokeStyle = th.acc; c.lineWidth = 1; c.strokeRect(hx, hy, tw, 20); c.fillStyle = '#e8eaed'; c.fillText(CUR.hud, hx + 6, hy + 10);
  }
}
function drawMeas(c, k, th, m) {
  c.save(); c.strokeStyle = '#ffb020'; c.fillStyle = '#ffb020'; c.lineWidth = 1.6 / k; c.setLineDash([6 / k, 4 / k]);
  if (m.t == 'dist') { c.beginPath(); c.moveTo(m.a[0], m.a[1]); c.lineTo(m.b[0], m.b[1]); c.stroke(); }
  if (m.t == 'area') { path(c, m.pts); c.globalAlpha = .13; c.fill(); c.globalAlpha = 1; c.stroke(); }
  if (m.t == 'ang') { c.beginPath(); c.moveTo(m.a[0], m.a[1]); c.lineTo(m.v[0], m.v[1]); c.lineTo(m.b[0], m.b[1]); c.stroke(); const r = Math.min(dist(m.v, m.a), dist(m.v, m.b)) * .3; c.setLineDash([]); c.beginPath(); let a0 = Math.atan2(m.a[1] - m.v[1], m.a[0] - m.v[0]), a1 = Math.atan2(m.b[1] - m.v[1], m.b[0] - m.v[0]); const dd = ((a1 - a0) % (2 * PI) + 3 * PI) % (2 * PI) - PI; c.arc(m.v[0], m.v[1], r, a0, a0 + dd, dd < 0); c.stroke(); }
  c.setLineDash([]); c.font = 'bold ' + (13 / k) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(m.s, m.p[0], m.p[1] - 14 / k);
  c.restore();
}
function fit(sel) {
  let b; if (sel && SEL.size) { const t = []; selO().forEach(o => { const q = bboxOf(o); t.push([q.x0, q.y0], [q.x1, q.y1]); }); b = { x0: Math.min(...t.map(a => a[0])), y0: Math.min(...t.map(a => a[1])), x1: Math.max(...t.map(a => a[0])), y1: Math.max(...t.map(a => a[1])) }; } else b = content();
  const w = $('#w'); if (!b) { V.x = -10; V.y = -10; V.k = 6; draw(); return; }
  const bw = Math.max(b.x1 - b.x0, 1), bh = Math.max(b.y1 - b.y0, 1), k = Math.min(w.clientWidth / (bw * 1.1), w.clientHeight / (bh * 1.1), 40);
  V.k = k; V.x = (b.x0 + b.x1) / 2 - w.clientWidth / k / 2; V.y = (b.y0 + b.y1) / 2 - w.clientHeight / k / 2; draw();
}
function zoomAt(f, sx, sy) {
  const r = cv.getBoundingClientRect(), wx = (sx - r.left) / V.k + V.x, wy = (sy - r.top) / V.k + V.y;
  V.k = Math.min(80, Math.max(.3, V.k * f)); V.x = wx - (sx - r.left) / V.k; V.y = wy - (sy - r.top) / V.k; draw();
}
