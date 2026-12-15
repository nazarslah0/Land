'use strict';
/* =====================================================================
   ui.js — الشريط، اللوحات (الطبقات/الخصائص)، الحوارات، شريط الحالة، التهيئة
   ===================================================================== */
const IC = {
  select: 'M6 3l12 9-5 1 3 6-3 1-3-6-4 4z', pan: 'M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5',
  line: 'M5 19L19 5', pline: 'M4 18l5-9 5 6 6-10', rect: 'M4 6h16v12H4z', circle: 'M12 4a8 8 0 1 0 .01 0z', text: 'M5 6h14M12 6v13M9 19h6',
  dim: 'M4 7v10M20 7v10M4 12h16M4 12l3-2M4 12l3 2M20 12l-3-2M20 12l-3 2', autodim: 'M3 5h18v10H3zM3 19h18M3 17v4M21 17v4',
  dist: 'M3 15l12-12 6 6-12 12zM8 8l2 2M11 5l2 2M5 11l2 2', area: 'M5 17l3-11 10 3-2 9z', angle: 'M4 19h16M4 19L15 6M10 19a6 6 0 0 0-1.6-4', clearmeas: 'M6 6l12 12M18 6L6 18',
  move: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3', copy: 'M8 8h11v11H8zM5 15V5h10',
  rotate: 'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5', scale: 'M4 20V9h11v11zM10 14l10-10M14 4h6v6', mirror: 'M12 3v18M7 7l-4 5 4 5zM17 7l4 5-4 5z', offset: 'M4 19C4 11 10 7 20 7M4 14c0-6 5-9 12-9',
  explode: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3', join: 'M3 17l6-8 6 6 6-8', del: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', array: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  plot: 'M4 5h7v14H4zM13 5h7v14h-7z', plotpoly: 'M5 8l6-4 8 4 1 9-8 3-8-5z', road: 'M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3', sidewalk: 'M3 3h18v18H3zM8 8h8v8H8z', unwalk: 'M3 3h18v18H3zM8 8l8 8M16 8l-8 8',
  divide: 'M4 5h16v14H4zM10 5v14M15 5v14', renumber: 'M5 8l2-2v6M11 6h4l-4 6h4M19 8v6M5 18h14', coordtable: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', areatable: 'M4 5h16v14H4zM4 10h16M4 15h16M12 5v14',
  undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 8', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0 0 8', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', fitsel: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 9h6v6H9z',
  zin: 'M11 4a7 7 0 1 0 .01 0zM20 20l-4-4M8 11h6M11 8v6', zout: 'M11 4a7 7 0 1 0 .01 0zM20 20l-4-4M8 11h6', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', props: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  menu: 'M4 6h16M4 12h16M4 18h16', selall: 'M4 4h16v16H4zM8 12l3 3 5-6', selnone: 'M4 4h16v16H4z', selinv: 'M4 4h16v16H4zM4 4l16 16', selsim: 'M4 4h7v7H4zM13 13h7v7h-7zM13 4h7v7h-7z',
  rot90: 'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5M10 10h4v4h-4z', paper: 'M6 3h12v18H6z', refimg: 'M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M15 8h.01', corner: 'M5 5v14h14M5 19L19 5', calib: 'M3 17l14-14 4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  adv: 'M5 12h.01M12 12h.01M19 12h.01', palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2A4 4 0 0 0 21 11 9 9 0 0 0 12 3zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01', insertimg: 'M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M15 8h.01',
  blockroad: 'M3 8h18M3 16h18M7 8v8M17 8v8',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', win: 'M4 6h16v12H4z', multi: 'M5 5h9v9H5zM10 10h9v9h-9z', grid: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16', theme: 'M12 4a8 8 0 1 0 8 8 6 6 0 0 1-8-8z'
};
const svg = n => `<svg viewBox="0 0 24 24"><path d="${IC[n] || IC.select}"/></svg>`;
const TABS = {
  draw: ['رسم', [['select', 'تحديد'], ['line', 'خط'], ['pline', 'متعدد خطوط'], ['rect', 'مستطيل'], ['circle', 'دائرة'], ['text', 'نص'], ['dim', 'بُعد'], ['insertimg', 'صورة مرجعية']]],
  modify: ['تعديل', [['move', 'نقل'], ['copy', 'نسخ'], ['rot90', 'تدوير 90°'], ['rotate', 'تدوير حر'], ['scale', 'تحجيم'], ['mirror', 'مرآة'], ['corner', 'معالجة زاوية'], ['del', 'حذف'], ['adv', 'متقدم']]],
  land: ['الأراضي', [['plot', 'قطع'], ['plotpoly', 'قطعة بنقاط'], ['divide', 'تقسيم'], ['renumber', 'ترقيم'], ['road', 'شارع'], ['blockroad', 'شارع للبلوك'], ['sidewalk', 'رصيف'], ['unwalk', 'إلغاء رصيف'], ['areatable', 'جدول مساحات'], ['adv', 'متقدم']]],
  measure: ['قياس', [['dist', 'مسافة'], ['area', 'مساحة'], ['angle', 'زاوية'], ['clearmeas', 'مسح القياس']]],
  view: ['عرض', [['fit', 'ملاءمة'], ['fitsel', 'للمحدد'], ['zin', 'تقريب العرض'], ['zout', 'إبعاد العرض'], ['pan', 'تحريك'], ['win', 'تحديد بنافذة'], ['multi', 'تحديد متعدد'], ['paper', 'حد الورقة'], ['refimg', 'الصورة المرجعية'], ['calib', 'معايرة'], ['palette', 'الألوان'], ['theme', 'السمة']]]
};
const TIPS = { rot90: 'يدوّر المحدد 90° عكس عقارب الساعة حول مركزه', rotate: 'تدوير بزاوية حرة حول نقطة', scale: 'تغيير هندسي فعلي للأبعاد والمساحات', zin: 'تقريب العرض فقط — لا يغيّر الأبعاد', zout: 'إبعاد العرض فقط — لا يغيّر الأبعاد', corner: 'تربيع 90° أو زاوية مخصصة أو شطف مع معاينة', calib: 'ضبط مقياس الصورة بنقطتين ومسافة معلومة', paper: 'إظهار / إخفاء حد الورقة', palette: 'ألوان الرسم ووضع الطباعة أبيض/أسود', adv: 'أدوات إضافية', insertimg: 'إدراج صورة كخلفية مرجعية', refimg: 'شفافية / قفل / إخفاء / استبدال / حذف' };

CMD.pan = () => { panHold = !panHold; ui(); };
CMD.win = () => { winMode = !winMode; ui(); };
CMD.multi = () => { multi = !multi; ui(); };
let TAB = 'draw', PANEL = null, RIBHIDE = false;

/* ---------- أدوات واجهة ---------- */
function toast(t) { const e = $('#ts'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', 2600); }
function busy(m) { const e = $('#busy'); if (m) { e.firstChild.textContent = m; e.hidden = false; } else e.hidden = true; }
function ask(t, f, ok, okLabel) {
  const m = document.createElement('div'); m.className = 'md';
  m.innerHTML = `<form class="bx"><h3>${esc(t)}</h3><div class="bd">${f.map(([k, l, v, ty, op]) => {
    if (ty == 'sel') return `<div class="fr"><label>${l}</label><select name="${k}">${op.map(x => `<option ${x == v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
    if (ty == 'check') return `<div class="fr"><label>${l}</label><input type="checkbox" name="${k}" ${v ? 'checked' : ''}></div>`;
    return `<div class="fr"><label>${l}</label><input name="${k}" type="${ty || 'text'}" value="${esc(v)}" ${ty == 'number' ? 'step="any" inputmode="decimal"' : ''}></div>`;
  }).join('')}</div><div class="r"><button type="button" class="btn c">إلغاء</button><button class="btn p">${okLabel || 'موافق'}</button></div></form>`;
  document.body.append(m); const fm = m.firstChild;
  fm.onsubmit = e => { e.preventDefault(); const o = {}; f.forEach(([k, , , ty]) => o[k] = ty == 'check' ? fm[k].checked : fm[k].value); m.remove(); ok(o); };
  m.querySelector('.c').onclick = () => m.remove(); m.onpointerdown = e => { if (e.target === m) m.remove(); };
  const first = fm.querySelector('input:not([type=checkbox]):not([type=color])'); if (first && matchMedia('(pointer:fine)').matches) first.focus();
}
function applyTheme() { document.documentElement.dataset.theme = ST.theme; }

/* ---------- الشريط العلوي والتبويبات ---------- */
function buildBar() {
  $('#bar').innerHTML = `<button class="ib" data-m="menu" title="ملف">${svg('menu')}</button><div class="ttl" id="ttl"></div>
  <button class="ib" data-c="undo" title="تراجع">${svg('undo')}</button><button class="ib" data-c="redo" title="إعادة">${svg('redo')}</button><span class="sep"></span>
  <button class="ib" data-c="fit" title="ملاءمة">${svg('fit')}</button><button class="ib" data-c="layers" title="الطبقات">${svg('layers')}</button><button class="ib" data-c="props" title="الخصائص">${svg('props')}</button>`;
  $('#bar').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) toggleMenu(); else run(b.dataset.c); };
  $('#ttl').onclick = infoDlg;
}
function buildTabs() {
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-t="${k}">${v[0]}</button>`).join('');
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (TAB === b.dataset.t) RIBHIDE = !RIBHIDE; else { TAB = b.dataset.t; RIBHIDE = false; } buildRib(); ui(); };
  buildRib();
}
function buildRib() {
  const r = $('#rib'); r.classList.toggle('hide', RIBHIDE);
  r.innerHTML = TABS[TAB][1].map(([c, l]) => `<button class="rb" data-c="${c}" title="${l}${TIPS[c] ? ' — ' + TIPS[c] : ''}">${svg(c)}<span>${l}</span></button>`).join('');
  r.onclick = e => { const b = e.target.closest('button'); if (b) { run(b.dataset.c); } };
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === TAB && !RIBHIDE));
}
function buildStatus() {
  const T = [['grid', 'GRID'], ['snap', 'SNAP'], ['osnap', 'OSNAP'], ['ortho', 'ORTHO'], ['polar', 'POLAR'], ['sheets', 'SHEET']];
  $('#tgs').innerHTML = T.map(([c, l]) => `<button data-c="${c}" title="${c}">${l}</button>`).join('');
  $('#tgs').onclick = e => { const b = e.target.closest('button'); if (b) run(b.dataset.c); };
}
function toggleMenu() {
  const m = $('#menu'); if (!m.hidden) { m.hidden = true; return; }
  const it = (l, f) => `<button data-f="${f}">${l}</button>`;
  m.innerHTML = `<div class="lb">ملف</div>${it('مشروع جديد', 'newProject')}${it('فتح مشروع / DXF', 'openDialog')}${it('حفظ نسخة (.lmap)', 'saveProject')}<hr><div class="lb">تصدير</div>${it('PDF — أوراق الطباعة', 'expPdf')}${it('DXF — لـ AutoCAD', 'expDxf')}${it('صورة PNG', 'expPng')}${it('جدول القطع CSV', 'expCsv')}${it('جدول الإحداثيات (إدراج)', 'coordTbl')}<hr><div class="lb">المشروع</div>${it('بيانات المشروع ولوحة العنوان', 'infoDlg')}${it('إعداد الورقة والمقياس', 'pageSet')}${it('الإعدادات العامة', 'settingsDlg')}${it('الألوان ووضع الطباعة', 'paletteDlg')}${it('فتح كل الطبقات المقفلة', 'unlockall')}${it('تبديل السمة (داكن / فاتح)', 'theme')}<hr>${it('الأوامر المختصرة', 'helpDlg')}`;
  m.hidden = false; m.onclick = e => { const b = e.target.closest('button'); if (!b) return; m.hidden = true; const f = b.dataset.f; if (f === 'theme') run('theme'); else window[f] && window[f](); };
}
document.addEventListener('pointerdown', e => { const m = $('#menu'); if (!m.hidden && !m.contains(e.target) && !e.target.closest('[data-m]')) m.hidden = true; }, true);

/* ---------- حوارات المشروع ---------- */
function infoDlg() {
  ask('بيانات المشروع (لوحة العنوان)', [['name', 'اسم المشروع', MT.name], ['owner', 'المالك', MT.owner], ['loc', 'الموقع', MT.loc], ['no', 'رقم المخطط', MT.no], ['by', 'المصمم', MT.by], ['date', 'التاريخ', MT.date], ['frame', 'حد الورقة', MT.frame !== false, 'check'], ['tb', 'لوحة العنوان (جدول)', MT.tb === true, 'check'], ['north', 'سهم الشمال', MT.north === true, 'check'], ['bar', 'مسطرة المقياس', MT.bar === true, 'check']],
    v => { snapU(); Object.assign(MT, v); chg(); });
}
function pageSet() {
  ask('إعداد الورقة', [['s', 'حجم الورقة', PG.s, 'sel', Object.keys(SZ)], ['o', 'الاتجاه', PG.o == 'l' ? 'أفقي' : 'عمودي', 'sel', ['أفقي', 'عمودي']], ['sc', 'مقياس الرسم 1 :', PG.sc, 'number'], ['ox', 'إزاحة الورقة X (م)', PG.ox || 0, 'number'], ['oy', 'إزاحة الورقة Y (م)', PG.oy || 0, 'number'], ['al', 'محاذاة الورقة مع زاوية الرسم العلوية', false, 'check']],
    o => { snapU(); PG = { s: o.s, o: o.o == 'أفقي' ? 'l' : 'p', sc: Math.max(1, num(o.sc, 1000)), ox: num(o.ox, 0), oy: num(o.oy, 0) }; if (o.al) { const b = content(); if (b) { PG.ox = rd(b.x0 - 12 * PG.sc / 1000); PG.oy = rd(b.y0 - 12 * PG.sc / 1000); } } chg(); });
}
function settingsDlg() {
  ask('الإعدادات العامة', [['gridStep', 'مسافة الشبكة (م)', ST.gridStep, 'number'], ['snapStep', 'خطوة التثبيت (م)', ST.snapStep, 'number'], ['prec', 'عدد الخانات العشرية', ST.prec, 'number'], ['dimH', 'ارتفاع نص الأبعاد (مم على الورق)', ST.dimH, 'number'], ['tol', 'نصف قطر الالتقاط (بكسل)', ST.tol, 'number'], ['sn', 'إظهار أسماء الشوارع', ST.streetNames !== false, 'check'], ['sk', 'التصاق الرصيف بالشارع عند التحريك', ST.stickRoad !== false, 'check']],
    v => { ST.gridStep = Math.max(.01, num(v.gridStep, 10)); ST.snapStep = Math.max(0, num(v.snapStep, .5)); ST.prec = Math.min(4, Math.max(0, Math.round(num(v.prec, 2)))); ST.dimH = Math.max(.5, num(v.dimH, 2.5)); ST.tol = Math.min(40, Math.max(6, num(v.tol, 14))); ST.streetNames = !!v.sn; ST.stickRoad = !!v.sk; chg(); });
}
function helpDlg() {
  const rows = [['L', 'خط'], ['PL', 'متعدد خطوط'], ['REC', 'مستطيل (عرض,طول)'], ['C', 'دائرة'], ['T', 'نص'], ['DIM', 'بُعد'], ['DI', 'قياس مسافة'], ['AA', 'قياس مساحة'], ['M', 'نقل'], ['CO', 'نسخ'], ['RO', 'تدوير'], ['SC', 'تحجيم'], ['MI', 'مرآة'], ['O', 'إزاحة'], ['X', 'تفكيك'], ['J', 'دمج'], ['E', 'حذف'], ['U', 'تراجع'], ['Z', 'ملاءمة'], ['F3 F7 F8 F9 F10', 'التقاط / شبكة / تعامد / تثبيت / قطبي'], ['10', 'طول مباشر باتجاه المؤشر'], ['10<45', 'طول وزاوية'], ['@5,3', 'إحداثي نسبي'], ['100,50', 'إحداثي مطلق (Y للأعلى)'], ['↵ / Esc', 'إنهاء / إلغاء']];
  const m = document.createElement('div'); m.className = 'md'; m.innerHTML = `<div class="bx"><h3>الأوامر المختصرة</h3><div class="bd"><table class="hl">${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table><div class="dim">الزوايا موجبة عكس عقارب الساعة. وحدات المساحة: م² ، دونم = 2500 م² ، أولك = 625 م² ، مشارة = 100 م².</div></div><div class="r"><button class="btn p">إغلاق</button></div></div>`;
  document.body.append(m); m.onpointerdown = e => { if (e.target === m || e.target.closest('.btn')) m.remove(); };
}

/* ---------- اللوحات ---------- */
function panel(n) { PANEL = (PANEL === n) ? null : n; renderPanel(); ui(); setTimeout(draw, 30); }
function renderPanel() {
  const s = $('#side'); s.classList.toggle('open', !!PANEL); if (!PANEL) { s.innerHTML = ''; return; }
  s.innerHTML = ''; const head = (t) => { const h = document.createElement('div'); h.className = 'ph'; h.innerHTML = `<span>${t}</span><button>✕</button>`; h.querySelector('button').onclick = () => panel(null); s.append(h); };
  if (PANEL === 'layers') { head('الطبقات'); layersPanel(s); } else { head('الخصائص'); propsPanel(s); }
}
function sec(s, title) { const d = document.createElement('div'); d.className = 'sec'; if (title) d.innerHTML = `<h4>${title}</h4>`; s.append(d); return d; }
function fld(box, label, type, val, onch, opts) {
  const r = document.createElement('div'); r.className = 'fr'; const id = 'f' + Math.random().toString(36).slice(2, 7);
  let inner;
  if (type === 'sel') inner = `<select id="${id}">${opts.map(o => `<option value="${esc(o[0])}" ${o[0] == val ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  else if (type === 'check') inner = `<input id="${id}" type="checkbox" ${val ? 'checked' : ''}>`;
  else inner = `<input id="${id}" type="${type}" value="${esc(val)}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''}>`;
  r.innerHTML = `<label for="${id}">${label}</label>${inner}`; box.append(r);
  r.querySelector('#' + id).onchange = e => onch(type === 'check' ? e.target.checked : e.target.value);
}
function layersPanel(s) {
  const b = sec(s, 'الطبقة الحالية');
  fld(b, 'الرسم على', 'sel', ST.cur, v => { ST.cur = v; save(); ui(); }, LAY.map(l => [l.n, l.ar || l.n]));
  const lb = sec(s, 'الطبقات'); lb.style.gap = '2px';
  LAY.forEach(l => {
    const r = document.createElement('div'); r.className = 'lyr' + (l.n === ST.cur ? ' cur' : ''); const cnt = OBJ.filter(o => o.ly === l.n).length;
    r.innerHTML = `<button class="ib ${l.v ? 'on' : ''}" data-a="v" title="إظهار">${l.v ? '◉' : '○'}</button><button class="ib ${l.l ? 'on' : ''}" data-a="l" title="قفل">${l.l ? '🔒︎' : '🔓︎'}</button><input type="color" class="sw" value="${l.c === 'auto' ? '#ffffff' : l.c}" style="padding:0;width:22px;height:22px;border-radius:2px"><button class="nm" data-a="c">${esc(l.ar || l.n)} <span class="dim mono">${cnt}</span></button><button class="ib" data-a="e" title="تعديل">✎︎</button>`;
    r.onclick = e => {
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'v') { snapU(); l.v = l.v ? 0 : 1; if (!l.v) SEL = new Set([...SEL].filter(i => !(getO(i) && getO(i).ly === l.n))); chg(); } else if (k === 'l') { snapU(); l.l = l.l ? 0 : 1; chg(); } else if (k === 'c') { ST.cur = l.n; chg(); }
      else if (k === 'e') ask('تعديل الطبقة', [['ar', 'الاسم', l.ar || l.n], ['del', 'حذف الطبقة (تنتقل عناصرها إلى 0)', false, 'check']], v => { snapU(); if (v.del && l.n !== '0') { OBJ.forEach(o => { if (o.ly === l.n) o.ly = '0'; }); LAY = LAY.filter(x => x !== l); if (ST.cur === l.n) ST.cur = '0'; } else l.ar = v.ar || l.ar; chg(); });
    };
    r.querySelector('input').onchange = e => { snapU(); l.c = e.target.value; chg(); };
    lb.append(r);
  });
  const ab = sec(s); ab.innerHTML = `<button class="btn" id="addL">+ طبقة جديدة</button><button class="btn" id="mvL">نقل المحدد إلى الطبقة الحالية</button>`;
  $('#addL').onclick = () => ask('طبقة جديدة', [['ar', 'الاسم', ''], ['c', 'اللون', '#e8873a', 'color']], v => { if (!v.ar) return; let n = v.ar.replace(/[^A-Za-z0-9_$-]/g, ''); if (!n || LAY.find(l => l.n === n)) n = 'L' + (LAY.length + 1) + '_' + n; snapU(); LAY.push({ n, ar: v.ar, c: v.c, v: 1, l: 0 }); ST.cur = n; chg(); });
  $('#mvL').onclick = () => { if (!SEL.size) return toast('حدد عناصر أولاً'); snapU(); selO().forEach(o => o.ly = ST.cur); chg(); };
}
function propsPanel(s) {
  const L = selO();
  if (!L.length) {
    const b = sec(s, 'الرسم'); fld(b, 'مسافة الشبكة (م)', 'number', ST.gridStep, v => { ST.gridStep = Math.max(.01, num(v, 10)); chg(); }); fld(b, 'خطوة التثبيت (م)', 'number', ST.snapStep, v => { ST.snapStep = Math.max(0, num(v, .5)); chg(); });
    const b2 = sec(s, 'المشروع'); b2.innerHTML += `<div>${esc(MT.name)}</div><div class="dim">الورقة ${PG.s} ${PG.o == 'l' ? 'أفقي' : 'عمودي'} — 1:${PG.sc}</div><div class="dim">عدد العناصر: ${OBJ.length}</div><button class="btn" id="pi">بيانات المشروع</button><button class="btn" id="pp">إعداد الورقة</button>`;
    $('#pi').onclick = infoDlg; $('#pp').onclick = pageSet; return;
  }
  const kinds = [...new Set(L.map(o => o.k))], KN = { plot: 'قطعة', road: 'شارع', pl: 'خط / مضلع', circle: 'دائرة', dim: 'بُعد', text: 'نص', img: 'صورة مرجعية' };
  const sm = sec(s, 'ملخص'); let h = `<div>${L.length} عنصر — ${kinds.map(k => KN[k]).join('، ')}</div>`;
  const areas = L.map(o => o.k === 'plot' ? plotArea(o) : (o.k === 'pl' && o.closed ? polyArea(o.pts) : o.k === 'circle' ? PI * o.r * o.r : 0)).reduce((a, b) => a + b, 0);
  const lens = L.map(o => o.k === 'pl' ? perim(o.pts, o.closed) : o.k === 'circle' ? 2 * PI * o.r : o.k === 'plot' ? perim(corners(o)) : o.k === 'road' ? perim(o.pts, false) : 0).reduce((a, b) => a + b, 0);
  if (areas) h += `<div class="mono">${AREA_U(areas)}</div>`; if (lens) h += `<div class="dim">الطول/المحيط: <span class="mono">${fmt(lens)} م</span></div>`; sm.innerHTML += h;
  const ap = fn => v => { snapU(); L.forEach(o => fn(o, v)); chg(); };
  const g = sec(s, 'عام');
  fld(g, 'الطبقة', 'sel', L[0].ly, ap((o, v) => o.ly = v), LAY.map(l => [l.n, l.ar || l.n]));
  const colK = o => o.k === 'road' ? 'c' : 'col';
  fld(g, 'اللون', 'color', (L[0][colK(L[0])] || (LY(L[0].ly).c === 'auto' ? '#ffffff' : LY(L[0].ly).c)), ap((o, v) => { o[colK(o)] = v; }));
  const bl = document.createElement('div'); bl.className = 'fr'; bl.innerHTML = '<label></label><button class="btn">حسب الطبقة</button>'; bl.lastChild.onclick = () => { snapU(); L.forEach(o => { if (o.k !== 'road') o[colK(o)] = ''; }); chg(); }; g.append(bl);
  if (L.some(o => o.k === 'pl' || o.k === 'circle' || o.k === 'dim')) { fld(g, 'سمك الخط (مم)', 'sel', L[0].lw || .25, ap((o, v) => o.lw = +v), LWS.map(w => [w, w])); fld(g, 'نوع الخط', 'sel', L[0].lt || 'cont', ap((o, v) => o.lt = v), Object.keys(LT).map(k => [k, LTN[k]])); }
  if (kinds.length > 1) return; const o = L[0], one = L.length === 1, k = o.k;
  const d = sec(s, KN[k]);
  if (k === 'plot') {
    if (!o.e) { if (one) fld(d, 'رقم القطعة', 'text', o.no, ap((q, v) => q.no = v)); fld(d, 'حجم النص والدائرة', 'number', o.fs || 1, ap((q, v) => q.fs = Math.max(.2, num(v, 1)))); fld(d, 'لون الدائرة', 'color', o.circle, ap((q, v) => q.circle = v)); }
    if (one && !o.e) {
      const num2 = t => { const v = parseFloat(String(t == null ? '' : t).replace(/[^0-9.\-]/g, '')); return isFinite(v) ? v : ''; }, ss = o.s || {};
      const lab = (key, suf) => (q, v) => { const n = num(v, NaN); q.s = q.s || {}; if (isFinite(n)) q.s[key] = fmt(n) + suf; else delete q.s[key]; };
      if (!o.q) { fld(d, 'رقم العرض (للعرض على المخطط فقط)', 'number', num2(ss.w) === '' ? fmt(o.w) : num2(ss.w), ap(lab('w', 'm'))); fld(d, 'رقم الطول (للعرض على المخطط فقط)', 'number', num2(ss.h) === '' ? fmt(o.h) : num2(ss.h), ap(lab('h', 'm'))); }
      fld(d, 'رقم المساحة (للعرض على المخطط فقط)', 'number', num2(ss.a) === '' ? fmt(plotArea(o)) : num2(ss.a), ap(lab('a', 'm²')));
      const ro = (l, v) => { const r = document.createElement('div'); r.className = 'fr'; r.innerHTML = `<label>${l}</label><span class="mono">${v}</span>`; d.append(r); };
      if (!o.q) { ro('العرض الفعلي', fmt(o.w) + ' م'); ro('الطول الفعلي', fmt(o.h) + ' م'); }
      ro('المساحة الفعلية (من الشكل)', fmt(plotArea(o)) + ' م²');
      const rs = document.createElement('div'); rs.className = 'fr'; rs.innerHTML = '<label></label><button class="btn">إرجاع الأرقام للقيم الفعلية</button>'; rs.lastChild.onclick = () => { snapU(); delete o.s; chg(); }; d.append(rs);
      if (!o.q) fld(d, 'الزاوية (°)', 'number', fmt(mod360(-o.rot)), ap((q, v) => q.rot = mod360(-num(v, 0))));
    }
    fld(d, 'تعبئة', 'color', o.fill && o.fill[0] == '#' ? o.fill : '#ffffff', ap((q, v) => q.fill = v)); const nf = document.createElement('div'); nf.className = 'fr'; nf.innerHTML = '<label></label><button class="btn">بدون تعبئة</button>'; nf.lastChild.onclick = () => { snapU(); L.forEach(q => q.fill = ''); chg(); }; d.append(nf);
    fld(d, 'سمك الحدود (1-12)', 'number', o.bw || 2, ap((q, v) => q.bw = Math.min(12, Math.max(.5, num(v, 2)))));
  } else if (k === 'road') { fld(d, 'الاسم', 'text', o.name, ap((q, v) => q.name = v)); fld(d, 'العرض (م)', 'number', o.w, ap((q, v) => q.w = Math.max(.1, num(v, q.w)))); fld(d, 'نقاط وسط الشارع', 'check', o.d !== false, ap((q, v) => q.d = v)); fld(d, 'إظهار اسم الشارع', 'check', o.sn !== false, ap((q, v) => q.sn = v)); }
  else if (k === 'text') { fld(d, 'النص', 'text', o.s, ap((q, v) => q.s = v || q.s)); fld(d, 'الارتفاع (م)', 'number', o.fs, ap((q, v) => q.fs = Math.max(.05, num(v, q.fs)))); fld(d, 'الزاوية (°)', 'number', fmt(mod360(-o.rot)), ap((q, v) => q.rot = mod360(-num(v, 0)))); fld(d, 'عريض', 'check', !!o.b, ap((q, v) => q.b = v ? 1 : 0)); }
  else if (k === 'img') { fld(d, 'الشفافية (%)', 'number', Math.round((o.op == null ? .6 : o.op) * 100), ap((q, v) => q.op = Math.min(1, Math.max(.05, num(v, 60) / 100)))); fld(d, 'العرض (م)', 'number', o.w, ap((q, v) => { const f = Math.max(.01, num(v, q.w)) / q.w; q.w = rd(q.w * f); q.h = rd(q.h * f); })); fld(d, 'مقفلة', 'check', !!o.lk, ap((q, v) => { q.lk = v; if (v) SEL.delete(q.id); })); fld(d, 'ظاهرة', 'check', !o.hid, ap((q, v) => { q.hid = !v; if (!v) SEL.delete(q.id); })); }
  else if (k === 'circle' && one) { fld(d, 'نصف القطر (م)', 'number', o.r, ap((q, v) => q.r = Math.max(.01, num(v, q.r)))); }
  else if (k === 'pl') { fld(d, 'مغلق', 'check', !!o.closed, ap((q, v) => { if (q.pts.length > 2) q.closed = v; })); fld(d, 'تعبئة', 'color', o.fill && o.fill[0] == '#' ? o.fill : '#808080', ap((q, v) => q.fill = v + '55')); }
  else if (k === 'dim') { fld(d, 'إزاحة الخط (م)', 'number', o.off, ap((q, v) => q.off = num(v, 0))); fld(d, 'ارتفاع النص (م)', 'number', o.h, ap((q, v) => q.h = Math.max(.05, num(v, q.h)))); }
}

/* ---------- تحديث الواجهة ---------- */
function hint() {
  $('#prompt').textContent = TL ? (TL.name ? TL.name + ' ▸ ' : '') + (TL.prompt ? TL.prompt() : '') : 'أمر:';
  const a = $('#acts'); a.innerHTML = ''; if (TL && TL.actions) TL.actions.forEach(([l, f]) => { const b = document.createElement('button'); b.textContent = l; b.onclick = f; a.append(b); });
}
function ui() {
  hint();
  $$('#rib .rb').forEach(b => { const c = b.dataset.c; b.classList.toggle('on', (TL && TL.cmd === c) || (c === 'pan' && panHold) || (c === 'win' && winMode) || (c === 'multi' && multi) || (c === 'select' && !TL && !panHold)); });
  $$('#tgs button').forEach(b => b.classList.toggle('on', !!ST[b.dataset.c]));
  $$('#bar button[data-c]').forEach(b => { const c = b.dataset.c; if (c === 'undo') b.disabled = !UNDO.length; if (c === 'redo') b.disabled = !REDO.length; b.classList.toggle('on', (c === 'layers' && PANEL === 'layers') || (c === 'props' && PANEL === 'props')); });
  $('#ttl').innerHTML = esc(MT.name) + `<small>1:${PG.sc} ${PG.s}</small>`;
  const L = selO(), a = L.reduce((s, o) => s + (o.k === 'plot' ? plotArea(o) : 0), 0), ly = LY(ST.cur);
  $('#info').textContent = (L.length ? `المحدد ${L.length}` + (a ? ' • ' + fmt(a) + ' م²' : '') + ' • ' : '') + 'طبقة: ' + (ly.ar || ly.n);
  renderSelBar();
  if (PANEL && !document.activeElement.closest('#side')) renderPanel();
  else if (PANEL === 'props') renderPanel();
}

/* ---------- شريط إجراءات العنصر المحدد ---------- */
function lockSel() {
  const L = selO(); if (!L.length) return; snapU(); const names = new Set(L.map(o => o.ly));
  LAY.forEach(l => { if (names.has(l.n)) l.l = 1; }); SEL.clear(); chg(); toast('تم قفل الطبقات: ' + [...names].map(n => LY(n).ar || n).join('، ') + ' (يمكن فتحها من الطبقات)');
}
CMD.lock = lockSel;
function renderSelBar() {
  const e = $('#selbar'), L = selO(); if (!e) return;
  if (typeof renderImgBar === 'function') { renderImgBar(); renderPad(); lockBadge(); }
  if (!L.length || TL || (typeof IMGEDIT !== 'undefined' && IMGEDIT)) { e.hidden = true; return; }
  const only = k => L.every(o => k.includes(o.k)), A = [['props', 'خصائص'], ['copy', 'نسخ'], ['move', 'نقل'], ['rot90', 'تدوير 90°'], ['rotate', 'تدوير حر']];
  if (!only(['dim'])) A.push(['scale', 'تحجيم']); if (!only(['text', 'dim'])) A.push(['mirror', 'مرآة']); if (L.length === 1 && (L[0].k === 'plot' || (L[0].k === 'pl' && L[0].closed))) A.push(['corner', 'زاوية']); A.push(['lock', 'قفل الطبقة'], ['del', 'حذف']);
  e.innerHTML = `<span class="cnt">${L.length}</span>` + A.map(([c, l]) => `<button data-c="${c}" title="${l}">${svg(c)}<span>${l}</span></button>`).join('');
  e.hidden = false; e.onclick = ev => { const b = ev.target.closest('button'); if (b) run(b.dataset.c); };
}
/* ---------- ربط سطر الأوامر والتهيئة ---------- */
$('#cmd').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const v = e.target.value; e.target.value = ''; cmdEnter(v); } });
$('#enter').onclick = () => { const i = $('#cmd'), v = i.value; i.value = ''; cmdEnter(v); };
$('#esc').onclick = () => { $('#cmd').value = ''; onBack(); };
addEventListener('resize', () => draw());
window.restore = s => { try { load(s); chg(); fit(); } catch (e) { console.error(e); } };
(function init() {
  try { const t = localStorage.getItem('lm_theme'); if (t) ST.theme = t; } catch (e) { }
  buildBar(); buildTabs(); buildStatus(); applyTheme();
  try { const s = localStorage.getItem('lm_proj'); if (s) { load(s); } } catch (e) { }
  ui(); draw(); setTimeout(() => { if (OBJ.length) fit(); else { const w = $('#w'); V.k = 6; V.x = -w.clientWidth / 12; V.y = -w.clientHeight / 12; draw(); } }, 60);
})();

/* ---------- الألوان ---------- */
const PAL_N = [['ws', 'خلفية مساحة العمل'], ['paper', 'حد الورقة'], ['plotF', 'تعبئة القطع'], ['plotB', 'حدود القطع'], ['stF', 'تعبئة الشوارع'], ['stB', 'حدود الشوارع'], ['swF', 'تعبئة الأرصفة'], ['swB', 'حدود الأرصفة'], ['text', 'النصوص'], ['sel', 'التحديد'], ['warn', 'التحذير']];
function paletteDlg() {
  const u = ST.pal || {};
  ask('الألوان (الافتراضية للعناصر التي لم تُلوَّن يدوياً)', PAL_N.map(([k, l]) => [k, l, (u[k] || PAL0[k]), 'color']).concat([['bw', 'الطباعة والتصدير بالأبيض والأسود', !!ST.printBW, 'check'], ['rs', 'إعادة الألوان الافتراضية', false, 'check']]), v => {
    snapU(); if (v.rs) delete ST.pal; else { ST.pal = {}; PAL_N.forEach(([k]) => { if (v[k].toLowerCase() !== PAL0[k].toLowerCase()) ST.pal[k] = v[k]; });}
    ST.printBW = !!v.bw; chg();
  });
}
CMD.palette = paletteDlg;
function coordTbl() { run('coordtable'); }
function advMenu() {
  const items = [['offset', 'إزاحة'], ['array', 'مصفوفة'], ['explode', 'تفكيك'], ['join', 'دمج'], ['autodim', 'أبعاد تلقائية'], ['coordtable', 'جدول إحداثيات'], ['areatable', 'جدول مساحات'], ['selall', 'تحديد الكل'], ['selinv', 'عكس التحديد'], ['selsim', 'تحديد المتشابه'], ['selnone', 'إلغاء التحديد'], ['lock', 'قفل طبقة المحدد'], ['unlockall', 'فتح كل الأقفال']];
  const m = document.createElement('div'); m.className = 'md'; m.innerHTML = `<div class="bx"><h3>أدوات متقدمة</h3><div class="bd adv">${items.map(([c, l]) => `<button class="btn" data-c="${c}">${svg(c)}<span>${l}</span></button>`).join('')}</div><div class="r"><button class="btn c">إغلاق</button></div></div>`;
  document.body.append(m); m.onclick = e => { const b = e.target.closest('button'); if (e.target === m || (b && b.classList.contains('c'))) return m.remove(); if (b) { m.remove(); run(b.dataset.c); } };
}
CMD.adv = advMenu;
