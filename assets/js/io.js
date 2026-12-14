'use strict';
/* =====================================================================
   io.js — التصدير والاستيراد: PDF (متجهي، بدون مكتبات)، DXF، PNG، CSV، ملف المشروع
   ===================================================================== */
const safeName = s => (String(s || 'drawing').replace(/[^\p{L}\p{N} ._-]/gu, '_').trim() || 'drawing');
const u8 = d => d instanceof Uint8Array ? d : d instanceof ArrayBuffer ? new Uint8Array(d) : new TextEncoder().encode(d);
function b64(u) { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(t); }
async function out(name, data, mime) {
  const u = u8(data);
  if (window.FlutterSave) { FlutterSave.postMessage(JSON.stringify({ name, b64: b64(u) })); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: mime || 'application/octet-stream' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

/* ================= مولّد PDF ================= */
async function deflate(u) {
  if (typeof CompressionStream === 'undefined') return null;
  const cs = new CompressionStream('deflate'), w = cs.writable.getWriter(); w.write(u); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
const pf = v => { const r = Math.round(v * 1000) / 1000; return Object.is(r, -0) ? '0' : String(r); };
function pcol(v) {
  if (v[0] == '#') { const h = hex3(v); return [h[0], h[1], h[2], 1]; }
  const m = v.match(/[\d.]+/g); return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]];
}
class PDFW {
  constructor() { this.pages = []; this.imgs = []; this.gsm = new Map(); this.imc = new Map(); }
  newPage(w, h) { const pg = { w, h, ops: [], gs: new Set(), im: new Set() }; this.pages.push(pg); return pg; }
  gs(a, pg) { const key = Math.round(a * 100) / 100; if (!this.gsm.has(key)) this.gsm.set(key, 'G' + this.gsm.size); pg.gs.add(key); return this.gsm.get(key); }
  async build() {
    const enc = new TextEncoder(), chunks = [], offs = []; let off = 0;
    const put = d => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); off += b.length; };
    const stream = async (n, dict, bytes, z) => { const zz = z === false ? null : await deflate(bytes), data = zz || bytes; offs[n] = off; put(`${n} 0 obj\n<<${dict}${zz ? ' /Filter /FlateDecode' : ''} /Length ${data.length}>>\nstream\n`); put(data); put('\nendstream\nendobj\n'); };
    const objS = (n, s) => { offs[n] = off; put(`${n} 0 obj\n${s}\nendobj\n`); };
    put(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    let n = 3; const imN = this.imgs.map(() => { const r = n; n += 2; return r; });
    for (let i = 0; i < this.imgs.length; i++) {
      const im = this.imgs[i], rgb = new Uint8Array(im.w * im.h * 3); for (let j = 0; j < im.w * im.h; j++) { rgb[j * 3] = im.rgb[0]; rgb[j * 3 + 1] = im.rgb[1]; rgb[j * 3 + 2] = im.rgb[2]; }
      await stream(imN[i], `/Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceGray /BitsPerComponent 8`, im.alpha);
      await stream(imN[i] + 1, `/Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask ${imN[i]} 0 R`, rgb);
    }
    const kids = [], M = 72 / 25.4;
    for (const pg of this.pages) {
      const cn = n++, pn = n++, Hp = pg.h * M, body = `q ${pf(M)} 0 0 ${pf(-M)} 0 ${pf(Hp)} cm\n` + pg.ops.join('') + 'Q\n';
      await stream(cn, '', enc.encode(body));
      const gs = [...pg.gs].map(a => `/${this.gsm.get(a)} << /ca ${a} /CA ${a} >>`).join(' '), xo = [...pg.im].map(i => `/I${i} ${imN[i] + 1} 0 R`).join(' ');
      objS(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pf(pg.w * M)} ${pf(Hp)}] /Contents ${cn} 0 R /Resources << /ExtGState << ${gs} >> /XObject << ${xo} >> >> >>`);
      kids.push(pn + ' 0 R');
    }
    objS(1, '<< /Type /Catalog /Pages 2 0 R >>'); objS(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`);
    const xo = off; put(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i = 1; i < n; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
    put(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xo}\n%%EOF`);
    const all = new Uint8Array(off); let p = 0; chunks.forEach(c => { all.set(c, p); p += c.length; }); return all;
  }
}
/* واجهة تحاكي سياق Canvas وتكتب أوامر PDF (الإحداثيات بالمليمتر) */
class PC {
  constructor(pdf, pg, s, x0, y0) { this.pdf = pdf; this.pg = pg; this.m = [s, 0, 0, s, -x0 * s, -y0 * s]; this.st = []; this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineWidth = 1; this.lineCap = 'butt'; this.lineJoin = 'miter'; this.font = '10px sans-serif'; this.direction = 'ltr'; this.globalAlpha = 1; this.textAlign = 'center'; this.textBaseline = 'middle'; this.dash = []; this.p = []; }
  save() { this.st.push({ m: [...this.m], f: this.fillStyle, s: this.strokeStyle, w: this.lineWidth, c: this.lineCap, j: this.lineJoin, fo: this.font, di: this.direction, da: this.dash, ga: this.globalAlpha }); }
  restore() { const o = this.st.pop(); this.m = o.m; this.fillStyle = o.f; this.strokeStyle = o.s; this.lineWidth = o.w; this.lineCap = o.c; this.lineJoin = o.j; this.font = o.fo; this.direction = o.di; this.dash = o.da; this.globalAlpha = o.ga; }
  translate(x, y) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  scale(sx, sy) { const m = this.m; m[0] *= sx; m[1] *= sx; m[2] *= sy; m[3] *= sy; }
  rotate(t) { const m = this.m, c = Math.cos(t), s = Math.sin(t), [a, b, cc, d] = m; m[0] = a * c + cc * s; m[1] = b * c + d * s; m[2] = -a * s + cc * c; m[3] = -b * s + d * c; }
  get sc() { return Math.hypot(this.m[0], this.m[1]); }
  P(x, y) { const m = this.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  beginPath() { this.p = []; }
  moveTo(x, y) { const q = this.P(x, y); this.p.push(pf(q[0]) + ' ' + pf(q[1]) + ' m'); }
  lineTo(x, y) { const q = this.P(x, y); this.p.push(pf(q[0]) + ' ' + pf(q[1]) + ' l'); }
  closePath() { this.p.push('h'); }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  arc(x, y, r) {
    const q = this.P(x, y), R = r * this.sc, k = .5523 * R, X = q[0], Y = q[1];
    this.p.push(`${pf(X + R)} ${pf(Y)} m`, `${pf(X + R)} ${pf(Y + k)} ${pf(X + k)} ${pf(Y + R)} ${pf(X)} ${pf(Y + R)} c`, `${pf(X - k)} ${pf(Y + R)} ${pf(X - R)} ${pf(Y + k)} ${pf(X - R)} ${pf(Y)} c`,
      `${pf(X - R)} ${pf(Y - k)} ${pf(X - k)} ${pf(Y - R)} ${pf(X)} ${pf(Y - R)} c`, `${pf(X + k)} ${pf(Y - R)} ${pf(X + R)} ${pf(Y - k)} ${pf(X + R)} ${pf(Y)} c`, 'h');
  }
  setLineDash(a) { this.dash = a; }
  fill() { this.paint(1); } stroke() { this.paint(0); }
  fillRect(x, y, w, h) { const sv = this.p; this.beginPath(); this.rect(x, y, w, h); this.fill(); this.p = sv; }
  strokeRect(x, y, w, h) { const sv = this.p; this.beginPath(); this.rect(x, y, w, h); this.stroke(); this.p = sv; }
  paint(f) {
    if (!this.p.length) return; const col = pcol(f ? this.fillStyle : this.strokeStyle), a = col[3] * this.globalAlpha, pg = this.pg; let s = 'q ';
    if (a < .995) s += `/${this.pdf.gs(a, pg)} gs `;
    if (f) s += `${pf(col[0] / 255)} ${pf(col[1] / 255)} ${pf(col[2] / 255)} rg `;
    else { const sc = this.sc, cap = { butt: 0, round: 1, square: 2 }[this.lineCap] || 0, jn = { miter: 0, round: 1, bevel: 2 }[this.lineJoin] || 0; s += `${pf(col[0] / 255)} ${pf(col[1] / 255)} ${pf(col[2] / 255)} RG ${pf(Math.max(this.lineWidth * sc, .02))} w ${cap} J ${jn} j [${this.dash.map(v => pf(v * sc)).join(' ')}] 0 d `; }
    s += this.p.join(' ') + (f ? ' f' : ' S') + ' Q\n'; pg.ops.push(s);
  }
  fillText(s) {
    const fs = parseFloat(this.font.match(/([\d.]+)px/)[1]) * this.sc, p = this.P(0, 0), ang = Math.atan2(this.m[1], this.m[0]), bold = /bold/.test(this.font), col = pcol(this.fillStyle);
    const PX = 24, key = [s, fs.toFixed(3), ang.toFixed(3), this.fillStyle, bold, this.direction].join('|'); let e = this.pdf.imc.get(key);
    if (!e) {
      const px = Math.max(4, fs * PX), f = (bold ? 'bold ' : '') + px + 'px ' + FONT, c = document.createElement('canvas'), g = c.getContext('2d'); g.font = f; const tw = g.measureText(s).width + 2, th = px * 1.5;
      const W = Math.ceil(Math.abs(tw * Math.cos(ang)) + Math.abs(th * Math.sin(ang))) + 4, H = Math.ceil(Math.abs(tw * Math.sin(ang)) + Math.abs(th * Math.cos(ang))) + 4;
      c.width = W; c.height = H; g.translate(W / 2, H / 2); g.rotate(ang); g.font = f; g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = this.direction; g.fillText(s, 0, 0);
      const d = g.getImageData(0, 0, W, H).data, alpha = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) alpha[i] = d[i * 4 + 3];
      this.pdf.imgs.push({ w: W, h: H, rgb: [col[0], col[1], col[2]], alpha }); e = { i: this.pdf.imgs.length - 1, w: W / PX, h: H / PX }; this.pdf.imc.set(key, e);
    }
    const a = col[3] * this.globalAlpha; this.pg.im.add(e.i);
    this.pg.ops.push(`q ${a < .995 ? '/' + this.pdf.gs(a, this.pg) + ' gs ' : ''}${pf(e.w)} 0 0 ${pf(-e.h)} ${pf(p[0] - e.w / 2)} ${pf(p[1] + e.h / 2)} cm /I${e.i} Do Q\n`);
  }
}
async function expPdf() {
  const cells = sheetCells(); if (!cells.length) return toast('لا يوجد رسم للتصدير');
  if (cells.length > 40) return toast('عدد الأوراق ' + cells.length + ' كبير، كبّر مقياس الرسم');
  busy('جارٍ إنشاء PDF...'); await new Promise(r => setTimeout(r, 30));
  try {
    const [pw, ph, wm, hm] = pgm(), ox = PG.ox || 0, oy = PG.oy || 0, s = wm / pw, pdf = new PDFW(), th = ST.printBW ? TH.bw : TH.print;
    cells.forEach(([i, j]) => {
      const pg = pdf.newPage(wm, hm), x0 = ox + i * pw, y0 = oy + j * ph, c = new PC(pdf, pg, s, x0, y0);
      scene(c, s, { th, sel: null, lw: mm => mm * PG.sc / 1000, dsc: PG.sc / 1000 });
      if (MT.frame !== false) sheetFrame(new PC(pdf, pg, 1, 0, 0), 1, th, wm, hm, frameInfo(cells, i, j));
    });
    await out(safeName(MT.name) + '.pdf', await pdf.build(), 'application/pdf');
  } catch (e) { toast('تعذر إنشاء PDF: ' + e.message); console.error(e); }
  busy(false);
}

/* ================= PNG ================= */
async function expPng() {
  const b = content(); if (!b) return toast('لا يوجد رسم'); busy('جارٍ إنشاء الصورة...'); await new Promise(r => setTimeout(r, 30));
  const pad = Math.max(b.x1 - b.x0, b.y1 - b.y0) * .03 + 2, x0 = b.x0 - pad, y0 = b.y0 - pad, bw = b.x1 - b.x0 + 2 * pad, bh = b.y1 - b.y0 + 2 * pad, k = Math.min(4096 / bw, 4096 / bh, 60);
  const c = document.createElement('canvas'); c.width = Math.ceil(bw * k); c.height = Math.ceil(bh * k); const g = c.getContext('2d'), th = ST.printBW ? TH.bw : TH.print;
  g.fillStyle = th.bg; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  scene(g, k, { th, sel: null, lw: mm => Math.max(1.2, mm * 5) / k, dsc: 3.8 / k });
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); await out(safeName(MT.name) + '.png', await blob.arrayBuffer(), 'image/png'); busy(false);
}

/* ================= DXF ================= */
const ACI = { 1: [255, 0, 0], 2: [255, 255, 0], 3: [0, 255, 0], 4: [0, 255, 255], 5: [0, 0, 255], 6: [255, 0, 255], 7: [255, 255, 255], 8: [128, 128, 128], 9: [192, 192, 192], 30: [255, 127, 0], 40: [255, 191, 0], 94: [76, 153, 0], 140: [0, 127, 255], 200: [191, 0, 255] };
function aci(c) { if (!c || c === 'auto') return 7; const [r, g, b] = hex3(c); let best = 7, bd = 1e9; for (const k in ACI) { const a = ACI[k], d = (a[0] - r) ** 2 + (a[1] - g) ** 2 + (a[2] - b) ** 2; if (d < bd) { bd = d; best = +k; } } return best; }
function aciHex(i) {
  if (ACI[i]) { const a = ACI[i]; return i == 7 ? 'auto' : toHex(a[0], a[1], a[2]); }
  if (i >= 250) { const v = [51, 91, 132, 173, 214, 255][i - 250] || 128; return toHex(v, v, v); }
  if (i >= 10 && i <= 249) { const h = Math.floor((i - 10) / 10) * 15, j = (i - 10) % 10, sat = j % 2 ? .35 : 1, val = [1, 1, .74, .74, .51, .51, .41, .41, .31, .31][j]; const f = (n) => { const k = (n + h / 60) % 6; return val * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1))); }; return toHex(f(5) * 255, f(3) * 255, f(1) * 255); }
  return '#888888';
}
function dxf() {
  const o = [], g = (c, v) => o.push(c, v), e = s => [...s].map(ch => ch.charCodeAt(0) > 127 ? '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') : ch).join('');
  const lay = LAY.map(l => ({ n: l.n, c: aci(l.c) })).concat([{ n: 'NUMBERS', c: 1 }, { n: 'CIRCLES', c: 1 }, { n: 'AREAS', c: 7 }, { n: 'ROAD_NAMES', c: 7 }]);
  g(0, 'SECTION'); g(2, 'HEADER'); g(9, '$ACADVER'); g(1, 'AC1009'); g(9, '$INSUNITS'); g(70, 6); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES'); g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1); g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0); g(0, 'ENDTAB');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, lay.length); lay.forEach(l => { g(0, 'LAYER'); g(2, l.n); g(70, 0); g(62, l.c); g(6, 'CONTINUOUS'); }); g(0, 'ENDTAB'); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  const cc = (x) => x ? (g(62, aci(x))) : 0;
  const poly = (pts, l, closed, col) => { g(0, 'POLYLINE'); g(8, l); cc(col); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, closed ? 1 : 0); pts.forEach(p => { g(0, 'VERTEX'); g(8, l); g(10, p[0]); g(20, -p[1]); g(30, 0); }); g(0, 'SEQEND'); g(8, l); },
    line = (a, b, l, col) => { g(0, 'LINE'); g(8, l); cc(col); g(10, a[0]); g(20, -a[1]); g(30, 0); g(11, b[0]); g(21, -b[1]); g(31, 0); },
    txt = (s, x, y, h, r, l, col) => { g(0, 'TEXT'); g(8, l); cc(col); g(10, x); g(20, -y); g(30, 0); g(40, h); g(1, e(s)); g(50, rd(mod360(r))); g(72, 1); g(11, x); g(21, -y); g(31, 0); g(73, 2); },
    circle = (c, r, l, col) => { g(0, 'CIRCLE'); g(8, l); cc(col); g(10, c[0]); g(20, -c[1]); g(30, 0); g(40, r); },
    solid = (a, b, c_, l, col) => { g(0, 'SOLID'); g(8, l); cc(col); [a, b, c_, c_].forEach((p, i) => { g(10 + i, p[0]); g(20 + i, -p[1]); g(30 + i, 0); }); };
  for (const ob of OBJ) {
    if (!live(ob)) continue; const L = ob.ly;
    if (ob.k === 'road') {
      for (let i = 0; i < ob.pts.length - 1; i++) { const a = ob.pts[i], b = ob.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (!l) continue; const nx_ = dy / l * ob.w / 2, ny = -dx / l * ob.w / 2; line([a[0] + nx_, a[1] + ny], [b[0] + nx_, b[1] + ny], L); line([a[0] - nx_, a[1] - ny], [b[0] - nx_, b[1] - ny], L); }
      const i = Math.floor(ob.pts.length / 2), a = ob.pts[Math.max(0, i - 1)], b = ob.pts[i]; let q = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * R2D; if (q > 90 || q < -90) q += 180; txt(ob.name, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ob.w * .4, q, 'ROAD_NAMES');
    } else if (ob.k === 'plot') {
      poly(corners(ob), L, true, ob.border); if (ob.e) continue;
      const m = Math.min(ob.w, ob.h), rad = m * .2 * (ob.fs || 1), fs = Math.min(2, Math.max(.3, m * .1)) * (ob.fs || 1), c = ctr(ob), cs = corners(ob), wp_ = (a, b) => { const [r, s] = rot(a, b, ob.rot); return [c[0] + r, c[1] + s]; }, s = ob.s || {};
      circle(c, rad, 'CIRCLES'); txt(ob.no, c[0], c[1], rad * .7, 0, 'NUMBERS');
      if (!ob.q) { let q = wp_(0, -ob.h / 2 + fs); txt(s.w || fmt(ob.w) + 'm', q[0], q[1], fs, -ob.rot, 'DIMS'); q = wp_(-ob.w / 2 + fs, 0); txt(s.h || fmt(ob.h) + 'm', q[0], q[1], fs, -ob.rot + 90, 'DIMS'); }
      else cs.forEach((a, i) => { const b = cs[(i + 1) % cs.length], l = dist(a, b); if (l > fs * 2) { let r = angOf(a, b); if (r > 90 || r < -90) r += 180; txt(s['e' + i] || fmt(l) + 'm', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, fs, r, 'DIMS'); } });
      txt(s.a || fmt(plotArea(ob)) + 'm2', c[0], c[1] + rad + fs, fs, 0, 'AREAS');
    } else if (ob.k === 'pl') { if (ob.pts.length == 2 && !ob.closed) line(ob.pts[0], ob.pts[1], L, ob.col); else poly(ob.pts, L, ob.closed, ob.col); }
    else if (ob.k === 'circle') circle(ob.c, ob.r, L, ob.col);
    else if (ob.k === 'text') txt(ob.s, ob.x, ob.y, ob.fs, -ob.rot, L, ob.col);
    else if (ob.k === 'dim') {
      const d = dimGeo(ob), h = d.h, s = ob.off >= 0 ? 1 : -1;
      [[ob.a, d.p1], [ob.b, d.p2]].forEach(([a, b]) => { if (Math.abs(ob.off) > 1e-9) line([a[0] + d.n[0] * h * .35 * s, a[1] + d.n[1] * h * .35 * s], [b[0] + d.n[0] * h * .6 * s, b[1] + d.n[1] * h * .6 * s], L, ob.col); });
      line([d.p1[0] - d.u[0] * h * .6, d.p1[1] - d.u[1] * h * .6], [d.p2[0] + d.u[0] * h * .6, d.p2[1] + d.u[1] * h * .6], L, ob.col);
      const ar = (p, dir) => { const Ll = h * 1.1, W = h * .22, bx = p[0] - dir[0] * Ll, by = p[1] - dir[1] * Ll; solid(p, [bx + dir[1] * W, by - dir[0] * W], [bx - dir[1] * W, by + dir[0] * W], L, ob.col); };
      if (d.L > h * 2.6) { ar(d.p1, [-d.u[0], -d.u[1]]); ar(d.p2, d.u); }
      txt(d.txt, d.tp[0], d.tp[1], h, -d.ang * R2D, L, ob.col);
    }
  }
  for (const b of BLK) { const h = blkHull(b); if (h.length) { poly(offHull(h, b.w), 'SIDEWALK', true); poly(h, 'SIDEWALK', true); } }
  g(0, 'ENDSEC'); g(0, 'EOF'); return o.join('\n');
}
function expDxf() { if (!OBJ.length) return toast('لا يوجد رسم'); out(safeName(MT.name) + '.dxf', dxf(), 'application/dxf'); }

function parseDXF(text, f, add) {
  const Ls = text.split(/\r?\n/), pr = []; for (let i = 0; i + 1 < Ls.length; i += 2) pr.push([parseInt(Ls[i]), Ls[i + 1].trim()]);
  let sec = '', ent = null; const ents = [], lcol = {};
  const flush = () => { if (ent && sec === 'ENTITIES') ents.push(ent); if (ent && sec === 'TABLES' && ent.t === 'LAYER') { const nm = ent.g.find(x => x[0] === 2), c = ent.g.find(x => x[0] === 62); if (nm) lcol[nm[1]] = c ? Math.abs(+c[1]) : 7; } ent = null; };
  for (const [c, v] of pr) {
    if (c === 0) { flush(); if (v === 'SECTION') { sec = ''; ent = null; continue; } if (v === 'ENDSEC') { sec = ''; continue; } ent = { t: v, g: [] }; continue; }
    if (c === 2 && ent && ent.t === 'SECTION') { } if (!ent && c === 2) { sec = v; continue; }
    if (ent) ent.g.push([c, v]);
  }
  flush();
  const get = (e, c) => { const x = e.g.find(a => a[0] === c); return x ? x[1] : undefined; }, gn = (e, c, d = 0) => { const v = get(e, c); return v === undefined ? d : parseFloat(v); };
  const P = (x, y) => [rd(x * f), rd(-y * f)], made = []; let skipped = 0, curPoly = null;
  const lyOf = e => { let n = get(e, 8) || '0'; const safe = n.replace(/[^A-Za-z0-9_$-]/g, '_'); if (!LAY.find(l => l.n === safe)) LAY.push({ n: safe, ar: n, c: aciHex(lcol[n] || 7), v: 1, l: 0 }); return safe; };
  const colOf_ = e => { const c = get(e, 62); return c !== undefined && +c > 0 && +c < 256 ? aciHex(+c) : ''; };
  for (const e of ents) {
    if (e.t === 'VERTEX' && curPoly) { curPoly.pts.push(P(gn(e, 10), gn(e, 20))); continue; }
    if (e.t === 'SEQEND') { if (curPoly && curPoly.pts.length > 1) made.push(mkPl(curPoly.pts, curPoly.closed, { ly: curPoly.ly, col: curPoly.col })); curPoly = null; continue; }
    switch (e.t) {
      case 'LINE': made.push(mkPl([P(gn(e, 10), gn(e, 20)), P(gn(e, 11), gn(e, 21))], false, { ly: lyOf(e), col: colOf_(e) })); break;
      case 'POLYLINE': curPoly = { pts: [], closed: (gn(e, 70) & 1) === 1, ly: lyOf(e), col: colOf_(e) }; break;
      case 'LWPOLYLINE': { const pts = []; e.g.forEach(([c, v]) => { if (c === 10) pts.push([parseFloat(v), 0]); else if (c === 20 && pts.length) pts[pts.length - 1][1] = parseFloat(v); }); if (pts.length > 1) made.push(mkPl(pts.map(p => P(p[0], p[1])), (gn(e, 70) & 1) === 1, { ly: lyOf(e), col: colOf_(e) })); break; }
      case 'CIRCLE': made.push(addObj({ k: 'circle', c: P(gn(e, 10), gn(e, 20)), r: rd(gn(e, 40) * f), ly: lyOf(e), col: colOf_(e) })); break;
      case 'ARC': { let a0 = gn(e, 50), a1 = gn(e, 51); if (a1 <= a0) a1 += 360; const cxx = gn(e, 10), cyy = gn(e, 20), r = gn(e, 40), n = Math.max(4, Math.ceil((a1 - a0) / 4)), pts = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * D2R; pts.push(P(cxx + r * Math.cos(a), cyy + r * Math.sin(a))); } made.push(mkPl(pts, false, { ly: lyOf(e), col: colOf_(e) })); break; }
      case 'TEXT': case 'MTEXT': {
        let s = e.t === 'MTEXT' ? e.g.filter(a => a[0] === 3).map(a => a[1]).join('') + (get(e, 1) || '') : (get(e, 1) || '');
        s = s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\P/g, ' ').replace(/\\[A-Za-z][^;]*;/g, '').replace(/[{}]/g, '');
        if (s.trim()) made.push(mkText(s, rd(gn(e, 10) * f), rd(-gn(e, 20) * f), Math.max(.05, rd(gn(e, 40, 2.5) * f)), { ly: lyOf(e), col: colOf_(e), rot: mod360(-gn(e, 50, 0)) })); break;
      }
      default: if (e.t === 'INSERT' || e.t === 'HATCH' || e.t === 'DIMENSION' || e.t === 'SPLINE' || e.t === 'ELLIPSE') skipped++;
    }
  }
  return { made, skipped };
}
function importDXF(text) {
  ask('استيراد DXF', [['u', 'وحدة الرسم في الملف', 'متر', 'sel', ['متر', 'سنتيمتر', 'ملّيمتر']], ['m', 'دمج مع الرسم الحالي', true, 'check']], v => {
    const f = { 'متر': 1, 'سنتيمتر': .01, 'ملّيمتر': .001 }[v.u]; snapU(); if (!v.m) { OBJ = []; BLK = []; LAY = L0(); }
    try { const r = parseDXF(text, f); SEL = new Set(r.made.map(o => o.id)); chg(); fit(); toast('تم استيراد ' + r.made.length + ' عنصر' + (r.skipped ? ' (تم تجاهل ' + r.skipped + ' عنصر غير مدعوم)' : '')); } catch (e) { toast('ملف DXF غير صالح'); console.error(e); }
  });
}

/* ================= CSV ================= */
function expCsv() {
  const L = OBJ.filter(o => o.k === 'plot' && !o.e && live(o)); if (!L.length) return toast('لا توجد قطع');
  L.sort((a, b) => (parseFloat(a.no) || 0) - (parseFloat(b.no) || 0));
  const rows = [['رقم القطعة', 'المساحة م2', 'المساحة دونم', 'المساحة اولك', 'المحيط م', 'الاحداثيات (X;Y)']]; let tot = 0;
  L.forEach(p => { const a = plotArea(p), cs = corners(p); tot += a; rows.push([p.no, a.toFixed(2), (a / 2500).toFixed(4), (a / 625).toFixed(3), perim(cs).toFixed(2), cs.map(q => q[0].toFixed(2) + ';' + (-q[1]).toFixed(2)).join(' | ')]); });
  rows.push(['المجموع', tot.toFixed(2), (tot / 2500).toFixed(4), (tot / 625).toFixed(3), '', '']);
  out(safeName(MT.name) + ' - جدول القطع.csv', '﻿' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n'), 'text/csv');
}

/* ================= ملف المشروع ================= */
function saveProject() { out(safeName(MT.name) + '.lmap', dump(true), 'application/json'); toast('تم حفظ نسخة المشروع'); }
function openProjectText(name, text) {
  try {
    if (/^\s*0\s*\r?\n\s*SECTION/i.test(text) || /\.dxf$/i.test(name)) { importDXF(text); return; }
    const j = JSON.parse(text); if (!(j.v === 2 || j.P || j.R)) throw 0;
    snapU(); load(j); MT.name = MT.name || name.replace(/\.[^.]+$/, ''); fit(); chg(); toast('تم فتح المشروع');
  } catch (e) { toast('تعذر فتح الملف'); }
}
window.openFile = (name, text) => openProjectText(name, text);
function openDialog() {
  if (window.FlutterOpen) { FlutterOpen.postMessage('open'); return; }
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.lmap,.json,.dxf'; i.onchange = () => { const f = i.files[0]; if (f) f.text().then(t => openProjectText(f.name, t)); }; i.click();
}
function newProject() {
  ask('مشروع جديد', [['ok', 'سيتم مسح الرسم الحالي (يمكن التراجع). متابعة؟', true, 'check']], v => { if (!v.ok) return; snapU(); OBJ = []; BLK = []; LAY = L0(); MT = MT0(); SEL.clear(); nid = 0; MEAS = []; ST.cur = '0'; chg(); fit(); });
}
