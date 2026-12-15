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
    ask(edge < 0 ? 'شارع حول البلوك كاملاً' : 'شارع على جهة البلوك', [['w', 'عرض الشارع (م)', '12', 'number'], ['n', 'الاسم', 'طريق عام 12 متر'], ['g', 'الفاصل عن القطع = عرض الرصيف (م)', String(gap), 'number'], ['x', 'تمديد الشارع من الطرفين (م)', '0', 'number'], ['rr', 'نصف قطر زوايا الشارع (للحلقة الكاملة)', '0', 'number'], ['d', 'نقاط وسط الشارع', true, 'check']], v => {
      const w = num(v.w, 12), g = Math.max(0, num(v.g, gap)), dd = g + w / 2, ext = num(v.x, 0); let road;
      if (edge < 0) {
        let pts = offHull(h, dd); const rr = num(v.rr, 0);
        if (rr > 0) { const f = filletCalc(pts, null, rr); if (f.err) return toast(f.err); pts = f.pts; }
        road = { k: 'road', ly: 'ROADS', pts: pts.map(q => [rd(q[0]), rd(q[1])]), closed: true, w, name: v.n, c: '', d: v.d, sn: true };
      } else {
        const a = h[edge], b = h[(edge + 1) % h.length], u = unit(a, b), c0 = centroid(h); let nn = [u[1], -u[0]]; if (nn[0] * (a[0] - c0[0]) + nn[1] * (a[1] - c0[1]) < 0) nn = [-nn[0], -nn[1]];
        const p1 = [a[0] + nn[0] * dd - u[0] * ext, a[1] + nn[1] * dd - u[1] * ext], p2 = [b[0] + nn[0] * dd + u[0] * ext, b[1] + nn[1] * dd + u[1] * ext];
        road = { k: 'road', ly: 'ROADS', pts: [p1, p2].map(q => [rd(q[0]), rd(q[1])]), w, name: v.n, c: '', d: v.d, sn: true };
      }
      snapU(); const o = addObj(road); chg(); endTool(); toast('تم إنشاء الشارع ملاصقاً للرصيف');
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
