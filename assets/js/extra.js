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
    const w = $('#w'), cw = w.clientWidth / V.k, c = s2w(w.clientWidth / 2, w.clientHeight / 2), W = rd(cw * .6);
    const o = addObj({ k: 'img', ly: 'REF', x: rd(c[0]), y: rd(c[1]), w: W, h: rd(W / asp), rot: 0, op: .6, ref: key, nm: name || 'صورة' });
    SEL = new Set([o.id]); chg(); toast('أُضيفت الصورة. استخدم «معايرة» لضبط المقياس الحقيقي');
  };
  im.src = dataUrl;
};
function refDlg() {
  const L = refImgs(); if (!L.length) { insertImage(); return; }
  const sel = selO().find(o => o.k === 'img') || L[0], names = L.map((o, i) => (i + 1) + '. ' + (o.nm || 'صورة'));
  const cur = o => o ? names[L.indexOf(o)] : names[0];
  ask('الصورة المرجعية', [['i', 'الصورة', cur(sel), 'sel', names], ['op', 'الشفافية (%)', Math.round((sel.op == null ? .6 : sel.op) * 100), 'number'], ['vis', 'ظاهرة', !sel.hid, 'check'], ['lk', 'مقفلة (لا تتحرك)', !!sel.lk, 'check'],
    ['act', 'إجراء', 'بدون', 'sel', ['بدون', 'معايرة بنقطتين', 'استبدال الصورة', 'حذف الصورة', 'إضافة صورة أخرى']]], v => {
    const o = L[Math.max(0, names.indexOf(v.i))]; snapU();
    o.op = Math.min(1, Math.max(.05, num(v.op, 60) / 100)); o.hid = !v.vis; o.lk = !!v.lk;
    if (o.hid || o.lk) SEL.delete(o.id);
    if (v.act === 'حذف الصورة') { OBJ = OBJ.filter(a => a !== o); SEL.delete(o.id); chg(); return; }
    chg();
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
CMD.refimg = refDlg; CMD.insertimg = insertImage;
CMD.calib = () => { const o = selO().find(x => x.k === 'img') || refImgs().filter(free)[0]; if (!o) return toast('أضف صورة مرجعية أولاً'); setTool(T_.calib(o)); };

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
function cornerApply(o, pts) {
  if (o.k === 'plot') { setW(o, pts); if (o.s) Object.keys(o.s).forEach(k => { if (k === 'a' || k === 'w' || k === 'h' || /^e\d+$/.test(k)) delete o.s[k]; }); o.t = {}; }
  else o.pts = pts.map(p => [rd(p[0]), rd(p[1])]);
}
T_.corner = () => {
  let sh = null, vi = -1, prm = null, res = null;
  const cands = () => { const s = selO().filter(o => free(o) && polyOf(o)); return s.length ? s : OBJ.filter(o => free(o) && polyOf(o)); };
  const dlg = () => {
    const P = polyOf(sh), cur = vAngle(P, vi), M = { 'تربيع الزاوية 90°': 'rect90', 'زاوية مخصصة': 'angle', 'شطف (Chamfer)': 'chamfer' }, MV = { 'تحريك الرأس فقط': 'vertex', 'تحريك الضلع التالي': 'next', 'تحريك الضلع السابق': 'prev' };
    const rm = v => Object.keys(M).find(k => M[k] === v), rv = v => Object.keys(MV).find(k => MV[k] === v);
    ask('معالجة الزاوية — الحالية ' + fmt(cur) + '°', [['m', 'العملية', rm(prm.mode), 'sel', Object.keys(M)], ['v', 'الزاوية المطلوبة (°)', prm.val, 'number'], ['mv', 'طريقة التعديل', rv(prm.mv), 'sel', Object.keys(MV)], ['d', 'مسافة الشطف (م)', prm.d, 'number']], v => {
      prm = { mode: M[v.m], val: num(v.v, 90), mv: MV[v.mv], d: num(v.d, 1) }; recalc();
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
      prm = { mode: 'rect90', val: 90, mv: 'vertex', d: Math.max(.5, rd(Math.min(...[1, -1].map(s => dist(polyOf(sh)[vi], polyOf(sh)[(vi + s + polyOf(sh).length) % polyOf(sh).length]))) / 4)) }; dlg();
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
