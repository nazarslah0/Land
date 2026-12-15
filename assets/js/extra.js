'use strict';
/* =====================================================================
   extra.js — الصورة المرجعية + المعايرة + معالجة الزوايا + (إضافات المراحل 6–10)
   ===================================================================== */

/* ---------------------------------------------------------------------
   1) الصورة المرجعية
   --------------------------------------------------------------------- */
const REFMAX = { jpeg: 2400, png: 1800 };
function refImgs() { return OBJ.filter(o => o.k === 'img'); }
function insertImage() {
  if (window.FlutterImage) { FlutterImage.postMessage('pick'); return; }
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => window.openImage(f.name, r.result); r.readAsDataURL(f); };
  i.click();
}
/* يُستدعى من Flutter أو من المتصفح: يصغّر الصورة ويضيفها كطبقة مرجعية */
window.openImage = function (name, dataUrl, replaceId) {
  const im = new Image();
  im.onerror = () => toast('تعذر قراءة الصورة');
  im.onload = () => {
    const isPng = /^data:image\/(png|webp)/.test(dataUrl), mx = isPng ? REFMAX.png : REFMAX.jpeg, s = Math.min(1, mx / Math.max(im.naturalWidth, im.naturalHeight));
    const cv2 = document.createElement('canvas'); cv2.width = Math.max(1, Math.round(im.naturalWidth * s)); cv2.height = Math.max(1, Math.round(im.naturalHeight * s));
    cv2.getContext('2d').drawImage(im, 0, 0, cv2.width, cv2.height);
    const src = isPng ? cv2.toDataURL('image/png') : cv2.toDataURL('image/jpeg', .85), key = 'i' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    IMGS[key] = src; const asp = cv2.width / cv2.height; snapU();
    if (replaceId) {
      const o = OBJ.find(a => a.id === replaceId); if (o) { const area = o.w * o.h; o.ref = key; o.nm = name; o.w = rd(Math.sqrt(area * asp)); o.h = rd(o.w / asp); chg(); toast('تم استبدال الصورة'); return; }
    }
    const w = $('#w'), cw = w.clientWidth / V.k, c = s2w(w.clientWidth / 2, w.clientHeight / 2), W = rd(Math.min(cw * .7, (w.clientHeight / V.k) * .7 * asp));
    const o = addObj({ k: 'img', ly: 'REF', x: rd(c[0]), y: rd(c[1]), w: W, h: rd(W / asp), rot: 0, op: .6, ref: key, nm: name || 'صورة' });
    SEL = new Set([o.id]); chg(); toast('أُضيفت الصورة. استخدم «معايرة» لضبط المقياس الحقيقي');
  };
  im.src = dataUrl;
};
function refDlg(pre) {
  const L = refImgs(); if (!L.length) { insertImage(); return; }
  const sel = pre || L[0], names = L.map((o, i) => (i + 1) + '. ' + (o.nm || 'صورة'));
  const cur = o => o ? names[L.indexOf(o)] : names[0];
  ask('الصورة المرجعية', [['i', 'الصورة', cur(sel), 'sel', names], ['op', 'الشفافية (%)', Math.round((sel.op == null ? .6 : sel.op) * 100), 'number'], ['vis', 'ظاهرة', !sel.hid, 'check'], ['lk', 'مقفلة (لا تتحرك)', !!sel.lk, 'check'],
    ['act', 'إجراء', 'بدون', 'sel', ['بدون', 'تحريك وتغيير الحجم', 'معايرة بنقطتين', 'استبدال الصورة', 'حذف الصورة', 'إضافة صورة أخرى']]], v => {
    const o = L[Math.max(0, names.indexOf(v.i))]; snapU();
    o.op = Math.min(1, Math.max(.05, num(v.op, 60) / 100)); o.hid = !v.vis; o.lk = !!v.lk;
    if (o.hid || o.lk) SEL.delete(o.id);
    if (v.act === 'حذف الصورة') { OBJ = OBJ.filter(a => a !== o); SEL.delete(o.id); chg(); return; }
    chg();
    if (v.act === 'تحريك وتغيير الحجم') { imgEdit(o.id); return; }
    if (v.act === 'معايرة بنقطتين') { o.lk = false; o.hid = false; setTool(T_.calib(o)); }
    else if (v.act === 'استبدال الصورة') { REPL = o.id; pickReplace(); }
    else if (v.act === 'إضافة صورة أخرى') insertImage();
  });
}
let REPL = 0;
function pickReplace() {
  const id = REPL; REPL = 0; if (!id) return;
  const prev = window.openImage;
  window.openImage = (n, d) => { window.openImage = prev; prev(n, d, id); };
  insertImage();
}
/* معايرة: نقطتان على الصورة + المسافة الحقيقية → تحجيم الصورة وحدها */
T_.calib = img => {
  let a = null;
  return {
    name: 'معايرة الصورة', get base() { return a; }, prompt: () => a ? 'حدد النقطة الثانية على الصورة' : 'حدد النقطة الأولى على الصورة (معلومة المسافة)', enter() { endTool(); },
    click(p) {
      if (!a) { a = p; return; } const d = dist(a, p); if (d < 1e-6) return toast('النقطتان متطابقتان');
      const A = a, P = p; endTool();
      ask('معايرة — المسافة الحقيقية', [['d', 'المسافة الحقيقية بين النقطتين (م)', '', 'number']], v => {
        const real = num(v.d, 0); if (!(real > 0)) return toast('أدخل مسافة صحيحة أكبر من صفر');
        const k = real / d; snapU(); xf(img, Tscale(A, k)); chg();
        toast('تمت المعايرة: ' + fmt(d) + ' م ← ' + fmt(real) + ' م (×' + fmt(k) + ')');
      });
    },
    draw(c, k, th, p) { if (a) { dash(c, k, th); path(c, [a, p], false); c.stroke(); c.setLineDash([]); } },
    hud: p => a ? fmt(dist(a, p)) + ' م' : null
  };
};
CMD.insertimg = insertImage;
CMD.calib = () => { const o = refImgs().filter(x => !x.hid)[0]; if (!o) return toast('أضف صورة مرجعية أولاً'); setTool(T_.calib(o)); };

/* ---------------------------------------------------------------------
   2) معالجة الزوايا (تربيع 90° / زاوية مخصصة / شطف)
   --------------------------------------------------------------------- */
const polyOf = o => o.k === 'plot' ? corners(o) : (o.k === 'pl' && o.closed ? o.pts : null);
function polySelfX(P) {
  const n = P.length, cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (j === i + 1 || (i === 0 && j === n - 1)) continue;
    const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n];
    if (cr(a, b, c) * cr(a, b, d) < -1e-12 && cr(c, d, a) * cr(c, d, b) < -1e-12) return true;
  } return false;
}
const unit = (a, b) => { const d = dist(a, b) || 1e-9; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
function vAngle(P, i) { const n = P.length, V = P[i], a = unit(V, P[(i + n - 1) % n]), b = unit(V, P[(i + 1) % n]); return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) * R2D; }
/* يعيد { pts } أو { err } — لا يعدّل الأصل */
function cornerCalc(P0, i, prm) {
  const n = P0.length, P = P0.map(a => a.slice()), V = P[i], ip = (i + n - 1) % n, inx = (i + 1) % n, Pp = P[ip], N = P[inx];
  const lp = dist(V, Pp), ln = dist(V, N); let out;
  if (prm.mode === 'fillet') return filletCalc(P0, prm.all ? null : [i], prm.r);
  if (prm.mode === 'chamfer') {
    const d = prm.d; if (!(d > 0)) return { err: 'أدخل مسافة شطف أكبر من صفر' };
    if (d >= lp - 1e-6 || d >= ln - 1e-6) return { err: 'مسافة الشطف أكبر من أو تساوي طول أحد الضلعين (' + fmt(Math.min(lp, ln)) + ' م)' };
    const up = unit(V, Pp), un = unit(V, N), A = [V[0] + up[0] * d, V[1] + up[1] * d], B = [V[0] + un[0] * d, V[1] + un[1] * d];
    out = P.slice(0, i).concat([A, B], P.slice(i + 1));
  } else {
    const th = prm.mode === 'rect90' ? 90 : prm.val; if (!(th > 1 && th < 179)) return { err: 'الزاوية يجب أن تكون بين 1° و179°' };
    const t = th * D2R;
    if (prm.mv === 'vertex') {
      const M = [(Pp[0] + N[0]) / 2, (Pp[1] + N[1]) / 2], d = dist(Pp, N); if (d < 1e-6) return { err: 'الرأسان المجاوران متطابقان' };
      let nx = [(N[1] - Pp[1]) / d, -(N[0] - Pp[0]) / d]; /* عمودي على الوتر */
      if (((V[0] - M[0]) * nx[0] + (V[1] - M[1]) * nx[1]) < 0) nx = [-nx[0], -nx[1]];
      const R = d / (2 * Math.sin(t)), C = [M[0] + nx[0] * R * Math.cos(t), M[1] + nx[1] * R * Math.cos(t)];
      let u = unit(C, V); if (dist(C, V) < 1e-9) u = nx; let W = [C[0] + u[0] * R, C[1] + u[1] * R];
      if (((W[0] - M[0]) * nx[0] + (W[1] - M[1]) * nx[1]) <= 1e-9) W = [C[0] + nx[0] * R, C[1] + nx[1] * R];
      P[i] = W;
    } else {
      const up = unit(V, Pp), un = unit(V, N), s = Math.sign(up[0] * un[1] - up[1] * un[0]) || 1;
      if (prm.mv === 'next') { const [rx, ry] = rot(up[0], up[1], s * th); P[inx] = [V[0] + rx * ln, V[1] + ry * ln]; }
      else { const [rx, ry] = rot(un[0], un[1], -s * th); P[ip] = [V[0] + rx * lp, V[1] + ry * lp]; }
    }
    out = P;
  }
  for (let k = 0; k < out.length; k++) if (dist(out[k], out[(k + 1) % out.length]) < 1e-4) return { err: 'ينتج عن ذلك ضلع بطول صفر' };
  if (polySelfX(out)) return { err: 'النتيجة تُسبب تقاطع أضلاع القطعة مع نفسها' };
  return { pts: out };
}
/* تدوير زوايا (Fillet) على مضلع مغلق. idx = null → كل الزوايا */
function filletCalc(P, idx, r) {
  const n = P.length; if (!(r > 0)) return { err: 'أدخل نصف قطر أكبر من صفر' };
  const T = new Array(n).fill(0), info = {}; const want = idx || P.map((_, i) => i);
  want.forEach(i => {
    const V = P[i], a = P[(i + n - 1) % n], b = P[(i + 1) % n], up = unit(V, a), un = unit(V, b), cs = up[0] * un[0] + up[1] * un[1], al = Math.acos(Math.max(-1, Math.min(1, cs)));
    if (al > 3.1 || al < .02) { if (idx) info.err = 'الزاوية مستقيمة تقريباً — لا حاجة لتدويرها'; return; }
    const t = r / Math.tan(al / 2), bs = [up[0] + un[0], up[1] + un[1]], bl = Math.hypot(...bs) || 1, h = r / Math.sin(al / 2);
    T[i] = t; info[i] = { al, C: [V[0] + bs[0] / bl * h, V[1] + bs[1] / bl * h], A: [V[0] + up[0] * t, V[1] + up[1] * t], B: [V[0] + un[0] * t, V[1] + un[1] * t] };
  });
  if (info.err) return { err: info.err };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = dist(P[i], P[j]); if (T[i] + T[j] > l - 1e-6) return { err: 'نصف القطر كبير: لا يتسع على الضلع (' + fmt(l) + ' م). جرّب قيمة أصغر' }; }
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = info[i]; if (!f) { out.push(P[i]); continue; }
    let a0 = Math.atan2(f.A[1] - f.C[1], f.A[0] - f.C[0]), a1 = Math.atan2(f.B[1] - f.C[1], f.B[0] - f.C[0]), d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const st = Math.max(3, Math.ceil(Math.abs(d) / (Math.PI / 18)));
    for (let j = 0; j <= st; j++) { const q = a0 + d * j / st; out.push([f.C[0] + Math.cos(q) * r, f.C[1] + Math.sin(q) * r]); }
  }
  if (polySelfX(out)) return { err: 'النتيجة تُسبب تقاطع أضلاع الشكل مع نفسه' };
  return { pts: out };
}
function cornerApply(o, pts) {
  if (o.k === 'plot') { setW(o, pts); if (o.s) Object.keys(o.s).forEach(k => { if (k === 'a' || k === 'w' || k === 'h' || /^e\d+$/.test(k)) delete o.s[k]; }); o.t = {}; }
  else o.pts = pts.map(p => [rd(p[0]), rd(p[1])]);
}
T_.corner = () => {
  let sh = null, vi = -1, prm = null, res = null;
  const cands = () => { const s = selO().filter(o => free(o) && polyOf(o)); return s.length ? s : OBJ.filter(o => free(o) && polyOf(o)); };
  const dlg = () => {
    const P = polyOf(sh), cur = vAngle(P, vi), M = { 'تربيع الزاوية 90°': 'rect90', 'زاوية مخصصة': 'angle', 'شطف (Chamfer)': 'chamfer', 'تدوير الزاوية (قوس)': 'fillet' }, MV = { 'تحريك الرأس فقط': 'vertex', 'تحريك الضلع التالي': 'next', 'تحريك الضلع السابق': 'prev' };
    const rm = v => Object.keys(M).find(k => M[k] === v), rv = v => Object.keys(MV).find(k => MV[k] === v);
    ask('معالجة الزاوية — الحالية ' + fmt(cur) + '°', [['m', 'العملية', rm(prm.mode), 'sel', Object.keys(M)], ['v', 'الزاوية المطلوبة (°)', prm.val, 'number'], ['mv', 'طريقة التعديل', rv(prm.mv), 'sel', Object.keys(MV)], ['d', 'مسافة الشطف (م)', prm.d, 'number'], ['r', 'نصف قطر التدوير (م)', prm.r, 'number'], ['all', 'تطبيق على كل زوايا الشكل (للتدوير)', !!prm.all, 'check']], v => {
      prm = { mode: M[v.m], val: num(v.v, 90), mv: MV[v.mv], d: num(v.d, 1), r: num(v.r, 3), all: !!v.all }; recalc();
    }, 'معاينة');
  };
  const recalc = () => { res = cornerCalc(polyOf(sh), vi, prm); if (res.err) toast(res.err); ui(); draw(); };
  const apply = () => {
    if (!res || res.err) return toast(res && res.err ? res.err : 'لا توجد معاينة');
    const a0 = sh.k === 'plot' ? plotArea(sh) : polyArea(sh.pts); snapU(); cornerApply(sh, res.pts); const a1 = sh.k === 'plot' ? plotArea(sh) : polyArea(sh.pts); chg();
    toast('تم. المساحة: ' + fmt(a0) + ' ← ' + fmt(a1) + ' م²'); endTool();
  };
  return {
    name: 'معالجة زاوية', prompt: () => sh ? 'راجع المعاينة ثم اضغط «تطبيق»' : 'انقر قرب رأس (زاوية) القطعة', enter() { if (sh) apply(); else endTool(); },
    click(p) {
      if (sh) return; let best = null, bd = 30 / V.k;
      cands().forEach(o => polyOf(o).forEach((v, i) => { const d = dist(v, p); if (d < bd) { bd = d; best = [o, i]; } }));
      if (!best) return toast('انقر قرب زاوية قطعة أو متعدد مغلق'); sh = best[0]; vi = best[1]; SEL = new Set([sh.id]);
      prm = { mode: 'rect90', val: 90, mv: 'vertex', r: 3, all: false, d: Math.max(.5, rd(Math.min(...[1, -1].map(s => dist(polyOf(sh)[vi], polyOf(sh)[(vi + s + polyOf(sh).length) % polyOf(sh).length]))) / 4)) }; dlg();
    },
    get actions() { return sh ? [['تطبيق ✓', apply], ['تعديل المعاملات', dlg], ['إلغاء', () => endTool()]] : [['إلغاء', () => endTool()]]; },
    draw(c, k, th) {
      if (!sh) return; const P = polyOf(sh);
      c.save(); c.fillStyle = th.acc; c.beginPath(); c.arc(P[vi][0], P[vi][1], 6 / k, 0, 7); c.fill();
      if (res && res.pts) { c.strokeStyle = '#f59e0b'; c.lineWidth = 2.5 / k; c.setLineDash([]); path(c, res.pts, true); c.stroke(); res.pts.forEach((q, i) => { c.beginPath(); c.arc(q[0], q[1], 3.5 / k, 0, 7); c.fillStyle = '#f59e0b'; c.fill(); }); const ni = prm.mode === 'chamfer' ? vi : vi; txt(c, fmt(vAngle(res.pts, Math.min(ni, res.pts.length - 1))) + '°', res.pts[ni][0], res.pts[ni][1] - 14 / k, 12 / k, '#f59e0b', 0, 1); }
      c.restore();
    }
  };
};
CMD.corner = () => setTool(T_.corner());

/* ---------------------------------------------------------------------
   3) وضع تحرير الصورة: تحريك + تغيير الحجم من الزوايا + تدوير + شفافية
      (الصورة خارج التحديد دائماً، فلا تُنسخ ولا تُحدَّد مع القطع)
   --------------------------------------------------------------------- */
const imgObj = () => OBJ.find(o => o.id === IMGEDIT);
function imgEdit(id) {
  const o = OBJ.find(a => a.id === id); if (!o) return;
  endTool(); SEL.clear(); o.hid = false; o.lk = false; IMGEDIT = id; ui(); draw();
}
function imgDone() { IMGEDIT = 0; ui(); draw(); }
function imgGrab(m) {
  const o = imgObj(); if (!o) return null; const cs = imgCorners(o), T = 24 / V.k; let best = null;
  cs.forEach((p, i) => { const d = dist(p, m); if (d < T && (!best || d < best.d)) best = { t: 'c', i, d }; });
  if (best) return best; return pip(m, cs) ? { t: 'mv' } : null;
}
function imgDrag(d, m) {
  const o = imgObj(); if (!o) return;
  if (!d.go) { snapU(); d.go = 1; d.idx = OBJ.indexOf(o); d.orig = cl(o); }
  const q = cl(d.orig);
  if (d.img.t === 'mv') xf(q, Tmove(m[0] - d.m0[0], m[1] - d.m0[1]));
  else { const cs = imgCorners(d.orig), O = cs[(d.img.i + 2) % 4], f = Math.min(60, Math.max(.02, dist(O, m) / (dist(O, cs[d.img.i]) || 1))); xf(q, Tscale(O, f)); }
  OBJ[d.idx] = q; draw();
}
function drawImgEdit(c, k, th) {
  const o = imgObj(); if (!o) return; const cs = imgCorners(o), P = pal(th);
  c.save(); c.setLineDash([8 / k, 5 / k]); c.lineWidth = 1.6 / k; c.strokeStyle = P.sel; path(c, cs, true); c.stroke(); c.setLineDash([]);
  cs.forEach(p => { const r = 8 / k; c.fillStyle = P.sel; c.strokeStyle = '#fff'; c.lineWidth = 1.5 / k; c.beginPath(); c.rect(p[0] - r, p[1] - r, 2 * r, 2 * r); c.fill(); c.stroke(); });
  const ce = [o.x, o.y], r = 7 / k; c.strokeStyle = P.sel; c.lineWidth = 1.5 / k; c.beginPath(); c.moveTo(ce[0] - r, ce[1]); c.lineTo(ce[0] + r, ce[1]); c.moveTo(ce[0], ce[1] - r); c.lineTo(ce[0], ce[1] + r); c.stroke();
  txt(c, fmt(o.w) + ' × ' + fmt(o.h) + ' م', o.x, o.y - o.h / 2 - 14 / k, 12 / k, P.sel, 0, 1);
  c.restore();
}
function imgOp(f) { const o = imgObj(); if (!o) return; snapU(); f(o); chg(); }
function renderImgBar() {
  let e = $('#imgbar');
  if (!IMGEDIT) { if (e) e.hidden = true; return; }
  if (!e) { e = document.createElement('div'); e.id = 'imgbar'; $('#w').append(e); e.onclick = ev => { const b = ev.target.closest('button'); if (b && IMGACT[b.dataset.a]) IMGACT[b.dataset.a](); }; }
  if (e.dataset.built !== '1') {
    const B = [['big', 'تكبير', 'M12 5v14M5 12h14'], ['small', 'تصغير', 'M5 12h14'], ['r90', 'تدوير 90°', 'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5'], ['rl', 'ميل −', 'M9 5l-5 7 5 7M4 12h16'], ['rr', 'ميل +', 'M15 5l5 7-5 7M20 12H4'], ['om', 'شفافية −', 'M12 3v18M12 3a9 9 0 0 0 0 18'], ['op', 'شفافية +', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'], ['fit', 'ملاءمة', 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'], ['cal', 'معايرة', 'M3 17l14-14 4 4L7 21z'], ['set', 'إعدادات', 'M4 6h16M4 12h16M4 18h16']];
    e.innerHTML = '<span class="ttl">تحرير الصورة</span>' + B.map(([a, l, d]) => `<button data-a="${a}" title="${l}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg><span>${l}</span></button>`).join('') + '<button class="ok" data-a="done"><span>✓ تم</span></button>';
    e.dataset.built = '1';
  }
  e.hidden = false;
}
const IMGACT = {
  big: () => imgOp(o => xf(o, Tscale([o.x, o.y], 1.1))), small: () => imgOp(o => xf(o, Tscale([o.x, o.y], 1 / 1.1))),
  r90: () => imgOp(o => xf(o, Trot([o.x, o.y], -90))), rl: () => imgOp(o => xf(o, Trot([o.x, o.y], 1))), rr: () => imgOp(o => xf(o, Trot([o.x, o.y], -1))),
  om: () => imgOp(o => o.op = Math.max(.05, (o.op == null ? .6 : o.op) - .1)), op: () => imgOp(o => o.op = Math.min(1, (o.op == null ? .6 : o.op) + .1)),
  fit: () => { const o = imgObj(); if (!o) return; const cs = imgCorners(o), xs = cs.map(p => p[0]), ys = cs.map(p => p[1]); const w = $('#w'), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), kk = Math.min(w.clientWidth / ((x1 - x0) * 1.15 || 1), w.clientHeight * .74 / ((y1 - y0) * 1.15 || 1), 60); V.k = kk; V.x = (x0 + x1) / 2 - w.clientWidth / kk / 2; V.y = (y0 + y1) / 2 - w.clientHeight * .43 / kk; draw(); },
  cal: () => { const o = imgObj(); IMGEDIT = 0; setTool(T_.calib(o)); }, set: () => { const o = imgObj(); IMGEDIT = 0; ui(); SEL = new Set(); refDlg(o); },
  done: imgDone
};
CMD.imgedit = () => { const L = refImgs(); if (!L.length) return insertImage(); imgEdit(L[0].id); };
CMD.refimg = CMD.imgedit;
/* بعد الإدراج: تحرير مباشر */
const _oi = window.openImage;
window.openImage = function (name, dataUrl, replaceId) {
  const n0 = OBJ.length; _oi(name, dataUrl, replaceId);
  let tries = 0; const w = () => { const o = OBJ.filter(a => a.k === 'img').pop(); if (!replaceId && o && OBJ.length > n0) { SEL.clear(); imgEdit(o.id); toast('اسحب الزوايا لتغيير الحجم، واسحب الداخل للتحريك'); } else if (!replaceId && ++tries < 40) setTimeout(w, 80); };
  setTimeout(w, 80);
};

/* ---------------------------------------------------------------------
   4) شارع للبلوك: يُبنى ملاصقاً لحافة الرصيف (أو القطع إن لم يوجد رصيف)
   --------------------------------------------------------------------- */
function blockHullOf(ids) {
  const b = BLK.find(x => x.ids.some(i => ids.includes(i)));
  const t = []; OBJ.forEach(p => { if (p.k === 'plot' && ids.includes(p.id)) t.push(...corners(p)); });
  return { h: t.length >= 3 ? hull(t) : [], gap: b ? b.w : 0 };
}
T_.blockroad = ids => {
  const { h, gap } = blockHullOf(ids); let hi = -1;
  const edgeAt = p => { let bi = -1, bd = 1e18; h.forEach((a, i) => { const d = nearSeg(p, a, h[(i + 1) % h.length]).d; if (d < bd) { bd = d; bi = i; } }); return bi; };
  const dlg = edge => {
    const cls = plotClusters(ids), multi = cls.length > 1 && edge < 0;
    ask(edge < 0 ? (multi ? 'شارع حول ' + cls.length + ' بلوكات وبينها' : 'شارع حول البلوك كاملاً') : 'شارع على جهة البلوك', [['w', 'عرض الشارع (م)', '12', 'number'], ['n', 'الاسم', 'طريق عام 12 متر'], ['g', 'الفاصل عن القطع = عرض الرصيف (م)', String(gap), 'number'], ['x', 'تمديد الشارع من الطرفين (م)', '0', 'number'], ['rr', 'نصف قطر زوايا الشارع (للحلقة الكاملة)', '0', 'number'], ['d', 'نقاط وسط الشارع', true, 'check']].concat(multi ? [['mid', 'شارع في الوسط بين البلوكات', true, 'check'], ['adj', 'ضبط المسافة بين البلوكات = عرض الشارع (يُحرَّك البلوك الأبعد)', true, 'check']] : []), v => {
      const w = num(v.w, 12), g = Math.max(0, num(v.g, gap)), dd = g + w / 2, ext = num(v.x, 0); let road;
      let extra = [];
      if (edge < 0) {
        if (multi && (v.mid || v.adj)) {
          snapU(); const br = betweenStreets(cls, w, !!v.adj, !!v.mid);
          if (br === null) toast('ترتيب البلوكات غير منتظم — أُنشئت الحلقة الخارجية فقط'); else if (br.length) extra = br; else if (br.moved && br.moved.some(Math.abs)) toast('تم ضبط المسافة بين البلوكات');
          const t = []; OBJ.forEach(p => { if (p.k === 'plot' && ids.includes(p.id)) t.push(...corners(p)); }); h.splice(0, h.length, ...hull(t));
        }
        let pts = offHull(h, dd); const rr = num(v.rr, 0);
        if (rr > 0) { const f = filletCalc(pts, null, rr); if (f.err) return toast(f.err); pts = f.pts; }
        road = { k: 'road', ly: 'ROADS', pts: pts.map(q => [rd(q[0]), rd(q[1])]), closed: true, w, name: v.n, c: '', d: v.d, sn: true };
      } else {
        const a = h[edge], b = h[(edge + 1) % h.length], u = unit(a, b), c0 = centroid(h); let nn = [u[1], -u[0]]; if (nn[0] * (a[0] - c0[0]) + nn[1] * (a[1] - c0[1]) < 0) nn = [-nn[0], -nn[1]];
        const p1 = [a[0] + nn[0] * dd - u[0] * ext, a[1] + nn[1] * dd - u[1] * ext], p2 = [b[0] + nn[0] * dd + u[0] * ext, b[1] + nn[1] * dd + u[1] * ext];
        road = { k: 'road', ly: 'ROADS', pts: [p1, p2].map(q => [rd(q[0]), rd(q[1])]), w, name: v.n, c: '', d: v.d, sn: true };
      }
      if (!extra.length) snapU(); const o = addObj(road);
      extra.forEach(pp => { const ex2 = Math.max(0, dd), O = extra.axisDir, p0 = [pp[0][0] - O[0] * ex2, pp[0][1] - O[1] * ex2], p1 = [pp[1][0] + O[0] * ex2, pp[1][1] + O[1] * ex2]; addObj({ k: 'road', ly: 'ROADS', pts: [p0, p1].map(q => [rd(q[0]), rd(q[1])]), w, name: v.n, c: '', d: v.d, sn: true }); });
      chg(); endTool(); toast(extra.length ? 'تم إنشاء الشارع الخارجي وشارع الوسط ملاصقَين للأرصفة' : 'تم إنشاء الشارع ملاصقاً للرصيف');
    });
  };
  return {
    name: 'شارع للبلوك', prompt: () => 'انقر على الجهة التي تريد الشارع عندها، أو اختر «حلقة كاملة»',
    get actions() { return [['حلقة كاملة حول البلوك', () => dlg(-1)], ['إلغاء', () => endTool()]]; },
    click(p) { if (h.length < 3) { toast('حدد قطع البلوك (3 قطع أو قطعة واحدة على الأقل)'); return endTool(); } hi = edgeAt(p); dlg(hi); },
    draw(c, k, th, p) {
      if (h.length < 3) return; const e = edgeAt(p), a = h[e], b = h[(e + 1) % h.length]; c.save(); c.strokeStyle = pal(th).sel; c.lineWidth = 4 / k; c.setLineDash([]);
      path(c, offHull(h, gap), true); c.globalAlpha = .35; c.stroke(); c.globalAlpha = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.restore();
    }
  };
};
CMD.blockroad = () => { const ids = selO().filter(o => o.k === 'plot' && free(o)).map(o => o.id); if (!ids.length) return toast('حدد قطع البلوك أولاً'); setTool(T_.blockroad(ids)); };

/* ---------------------------------------------------------------------
   5) لوحة التحريك الدقيق + إلغاء التحديد (قابلة للسحب)
   --------------------------------------------------------------------- */
const PADSTEPS = [.05, .1, .25, .5, 1, 5]; let padI = 1, padLast = 0;
try { const v = +localStorage.getItem('lm_padstep'); if (v) padI = Math.max(0, PADSTEPS.indexOf(v)); } catch (e) { }
function padMove(dx, dy) {
  const L = selO().filter(free); if (!L.length) return; const now = Date.now(); if (now - padLast > 1500) snapU(); padLast = now;
  L.forEach(o => xf(o, Tmove(dx, dy))); chg();
}
function renderPad() {
  let e = $('#pad'); const show = SEL.size && !TL && !IMGEDIT && selO().some(free);
  if (!show) { if (e) e.hidden = true; return; }
  if (!e) {
    e = document.createElement('div'); e.id = 'pad';
    e.innerHTML = '<button class="h" data-a="drag" title="اسحب لتحريك اللوحة">⠿ ⠿ ⠿</button><button></button><button data-a="u" title="أعلى">▲</button><button class="st" data-a="step" title="طول الخطوة"></button><button data-a="l" title="يسار">◀</button><button class="x" data-a="x" title="إلغاء التحديد">✕</button><button data-a="r" title="يمين">▶</button><button></button><button data-a="d" title="أسفل">▼</button><button></button>';
    $('#w').append(e); let pos = null; try { pos = JSON.parse(localStorage.getItem('lm_padpos')); } catch (er) { }
    const w = $('#w'); if (pos) { e.style.left = Math.min(pos[0], w.clientWidth - 140) + 'px'; e.style.top = Math.min(pos[1], w.clientHeight - 170) + 'px'; } else { e.style.right = '10px'; e.style.top = '30%'; }
    let rep = null, hold = null;
    const act = a => { const s = PADSTEPS[padI]; if (a === 'u') padMove(0, -s); else if (a === 'd') padMove(0, s); else if (a === 'l') padMove(-s, 0); else if (a === 'r') padMove(s, 0); };
    e.addEventListener('pointerdown', ev => {
      const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.a; ev.stopPropagation();
      if (a === 'drag') { const r = e.getBoundingClientRect(), w0 = $('#w').getBoundingClientRect(); hold = { x: ev.clientX - r.left, y: ev.clientY - r.top, w0 }; b.setPointerCapture(ev.pointerId); return; }
      if (a === 'x') { SEL.clear(); ui(); draw(); return; }
      if (a === 'step') { padI = (padI + 1) % PADSTEPS.length; try { localStorage.setItem('lm_padstep', PADSTEPS[padI]); } catch (er) { } renderPad(); return; }
      if (a) { act(a); clearTimeout(rep); rep = setTimeout(function f() { act(a); rep = setTimeout(f, 70); }, 380); }
    });
    e.addEventListener('pointermove', ev => { if (!hold) return; const w0 = $('#w').getBoundingClientRect(); const x = Math.max(0, Math.min(w0.width - e.offsetWidth, ev.clientX - w0.left - hold.x)), y = Math.max(0, Math.min(w0.height - e.offsetHeight, ev.clientY - w0.top - hold.y)); e.style.right = 'auto'; e.style.left = x + 'px'; e.style.top = y + 'px'; });
    const up = () => { clearTimeout(rep); if (hold) { hold = null; try { localStorage.setItem('lm_padpos', JSON.stringify([parseFloat(e.style.left), parseFloat(e.style.top)])); } catch (er) { } } };
    e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('pointerleave', () => clearTimeout(rep));
  }
  e.querySelector('.st').textContent = PADSTEPS[padI] + 'م'; e.hidden = false;
}

/* ---------------------------------------------------------------------
   6) فتح الأقفال
   --------------------------------------------------------------------- */
function unlockAll() { const n = LAY.filter(l => l.l).length; if (!n) return toast('لا توجد طبقات مقفلة'); snapU(); LAY.forEach(l => l.l = 0); chg(); toast('تم فتح ' + n + ' طبقة'); }
CMD.unlockall = unlockAll;
function lockBadge() {
  let e = $('#lk'); const n = LAY.filter(l => l.l).length;
  if (!e) { const sv = $('#sv'); if (!sv) return; e = document.createElement('span'); e.id = 'lk'; e.title = 'اضغط لفتح كل الطبقات المقفلة'; e.onclick = unlockAll; sv.before(e); }
  e.hidden = !n; e.textContent = '🔒 ' + n + ' مقفلة — اضغط للفتح';
}

/* ---------------------------------------------------------------------
   7) التصاق الرصيف بالشارع عند التحريك
   --------------------------------------------------------------------- */
function sideSegs(bs) {
  const o = []; bs.forEach(b => { const h = blkHull(b); if (h.length < 3) return; const c = centroid(h), oh = offHull(h, b.w); oh.forEach((v, i) => { const w2 = oh[(i + 1) % oh.length], u = unit(v, w2); let n = [u[1], -u[0]]; const m = [(v[0] + w2[0]) / 2, (v[1] + w2[1]) / 2]; if (n[0] * (m[0] - c[0]) + n[1] * (m[1] - c[1]) < 0) n = [-n[0], -n[1]]; o.push({ a: v, b: w2, n }); }); }); return o;
}
function roadEdges(rs) {
  const o = []; rs.forEach(r => { const P = r.pts, nn = P.length, cnt = r.closed ? nn : nn - 1; for (let i = 0; i < cnt; i++) { const a = P[i], b = P[(i + 1) % nn]; if (dist(a, b) < 1e-6) continue; const u = unit(a, b), n = [u[1], -u[0]]; [1, -1].forEach(s => o.push({ a: [a[0] + n[0] * s * r.w / 2, a[1] + n[1] * s * r.w / 2], b: [b[0] + n[0] * s * r.w / 2, b[1] + n[1] * s * r.w / 2], n: [n[0] * s, n[1] * s] })); } }); return o;
}
function stickMoved(ex) {
  if (ST.stickRoad === false || !ex || !ex.size) return;
  const tol = Math.max(.6, 28 / V.k), mB = BLK.filter(b => b.ids.length && b.ids.every(i => ex.has(i))), sB = BLK.filter(b => !b.ids.some(i => ex.has(i)));
  const mR = OBJ.filter(o => o.k === 'road' && ex.has(o.id)), sR = OBJ.filter(o => o.k === 'road' && live(o) && !ex.has(o.id));
  const pairs = [[sideSegs(mB), roadEdges(sR)], [roadEdges(mR), sideSegs(sB)]]; let best = null;
  pairs.forEach(([A, B]) => A.forEach(a => B.forEach(b => {
    if (a.n[0] * b.n[0] + a.n[1] * b.n[1] > -.98) return; /* متقابلان ومتوازيان */
    const ub = unit(b.a, b.b), d = (a.a[0] - b.a[0]) * b.n[0] + (a.a[1] - b.a[1]) * b.n[1]; if (Math.abs(d) > tol) return;
    const pa = (a.a[0] - b.a[0]) * ub[0] + (a.a[1] - b.a[1]) * ub[1], pb = (a.b[0] - b.a[0]) * ub[0] + (a.b[1] - b.a[1]) * ub[1], lb = dist(b.a, b.b), ov = Math.min(Math.max(pa, pb), lb) - Math.max(Math.min(pa, pb), 0);
    if (ov < Math.min(.5, lb * .2)) return; if (!best || Math.abs(d) < Math.abs(best.d)) best = { d, n: b.n, mv: A === pairs[0][0] || A.length && pairs[0][0] === A };
  })));
  if (!best || Math.abs(best.d) < 1e-4) return;
  OBJ.filter(o => ex.has(o.id)).forEach(o => xf(o, Tmove(-best.d * best.n[0], -best.d * best.n[1]))); toast('الْتصق الرصيف بالشارع');
}

/* ---------------------------------------------------------------------
   8) شارع لعدة بلوكات: حول الكل + في الوسط، مع ضبط المسافة
   --------------------------------------------------------------------- */
function plotClusters(ids) {
  const P = ids.map(id => OBJ.find(o => o.id === id)).filter(o => o && o.k === 'plot'), par = P.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i]));
  const bb = P.map(p => bboxOf(p)), tol = .6;
  const near = (a, b) => { const A = corners(a), B = corners(b); const t = (X, Y) => X.some(v => Y.some((w, j) => nearSeg(v, w, Y[(j + 1) % Y.length]).d < tol)); return t(A, B) || t(B, A); };
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { if (bb[i].x1 + tol < bb[j].x0 || bb[j].x1 + tol < bb[i].x0 || bb[i].y1 + tol < bb[j].y0 || bb[j].y1 + tol < bb[i].y0) continue; if (near(P[i], P[j])) par[f(i)] = f(j); }
  const g = {}; P.forEach((p, i) => (g[f(i)] = g[f(i)] || []).push(p));
  return Object.values(g).map(pl => { const ids2 = pl.map(p => p.id), b = BLK.find(x => x.ids.some(i => ids2.includes(i))); return { pl, ids: ids2, gap: b ? b.w : 0 }; });
}
const clExt = (c, U, N) => { let u0 = 1e18, u1 = -1e18, n0 = 1e18, n1 = -1e18; c.pl.forEach(p => corners(p).forEach(q => { const u = q[0] * U[0] + q[1] * U[1], n = q[0] * N[0] + q[1] * N[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); n0 = Math.min(n0, n); n1 = Math.max(n1, n); })); return { u0, u1, n0, n1 }; };
/* يضبط المسافة بين البلوكات = عرض الشارع (بتحريك البلوك الأبعد وما بعده) ويُرجع خطوط الشوارع الوسطى */
function betweenStreets(cls, w, adjust, wantRoad, mk) {
  if (cls.length < 2) return [];
  const th = (cls[0].pl[0].rot || 0), U = rot(1, 0, th), N = rot(0, 1, th), roads = [];
  const ov = (a, b, lo, hi) => Math.min(a[hi], b[hi]) - Math.max(a[lo], b[lo]);
  let ex = cls.map(c => clExt(c, U, N)), axis = null;
  const stacked = ax => { const o = ax === 'n' ? [...cls.keys()].sort((i, j) => ex[i].n0 - ex[j].n0) : [...cls.keys()].sort((i, j) => ex[i].u0 - ex[j].u0); return o.every((v, k) => k === 0 || (ax === 'n' ? ov(ex[o[k - 1]], ex[v], 'u0', 'u1') > 0 : ov(ex[o[k - 1]], ex[v], 'n0', 'n1') > 0)) ? o : null; };
  let ord = stacked('n'); if (ord) axis = 'n'; else { ord = stacked('u'); if (ord) axis = 'u'; }
  if (!axis) return null;
  const D = axis === 'n' ? N : U, lo = axis === 'n' ? 'n0' : 'u0', hi = axis === 'n' ? 'n1' : 'u1', ol = axis === 'n' ? 'u0' : 'n0', oh = axis === 'n' ? 'u1' : 'n1';
  let shift = 0; const mvd = [];
  for (let k = 1; k < ord.length; k++) {
    const A = cls[ord[k - 1]], B = cls[ord[k]]; ex = cls.map(c => clExt(c, U, N));
    const free0 = ex[ord[k]][lo] - ex[ord[k - 1]][hi] - A.gap - B.gap, delta = adjust ? w - free0 : 0;
    if (Math.abs(delta) > 1e-6) for (let j = k; j < ord.length; j++) cls[ord[j]].pl.forEach(p => xf(p, Tmove(D[0] * delta, D[1] * delta)));
    mvd.push(Math.abs(delta) > 1e-6 ? delta : 0);
  }
  ex = cls.map(c => clExt(c, U, N)); const lo2 = Math.min(...ex.map(e => e[ol])), hi2 = Math.max(...ex.map(e => e[oh])), O = axis === 'n' ? U : N;
  for (let k = 1; k < ord.length && wantRoad; k++) {
    const A = cls[ord[k - 1]], c = ex[ord[k - 1]][hi] + A.gap + w / 2;
    roads.push([lo2, hi2].map(t => [D[0] * c + O[0] * t, D[1] * c + O[1] * t]));
  }
  roads.moved = mvd; roads.axisDir = O; roads.span = [lo2, hi2]; return roads;
}
