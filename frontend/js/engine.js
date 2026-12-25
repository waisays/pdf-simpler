/* PDF Simpler – processing engine.
 * Everything runs in the browser: files never leave the user's device.
 * Libraries: pdf-lib (cantoo fork, with encryption), pdf.js, JSZip, mammoth, tesseract.js.
 */
(function () {
  const JS_BASE = new URL('.', document.currentScript.src).href;
  const VENDOR = new URL('../vendor/', JS_BASE).href;
  const { PDFDocument, degrees, rgb, StandardFonts } = PDFLib;

  // ── Generic helpers ─────────────────────────────────────────────
  const MM = 72 / 25.4;
  const A4 = [595.28, 841.89];
  const LETTER = [612, 792];

  class UserError extends Error {
    constructor(key, vars) { super(key); this.key = key; this.vars = vars; }
  }

  async function bytesOf(file) { return new Uint8Array(await file.arrayBuffer()); }
  function baseName(name) { return name.replace(/\.[^.]+$/, '') || 'datei'; }
  function isPdf(file) { return file.type === 'application/pdf' || /\.pdf$/i.test(file.name); }
  function isImage(file) { return /^image\//.test(file.type) || /\.(jpe?g|png|gif|webp|bmp)$/i.test(file.name); }
  function pdfBlob(bytes) { return new Blob([bytes], { type: 'application/pdf' }); }
  const tick = () => new Promise((r) => setTimeout(r, 0));

  async function loadPdf(file, password) {
    const bytes = await bytesOf(file);
    try {
      if (password != null) return await PDFDocument.load(bytes, { password });
      return await PDFDocument.load(bytes);
    } catch (e) {
      const msg = String(e && e.message || e).toLowerCase();
      if (password != null && (msg.includes('password') || msg.includes('decrypt'))) throw new UserError('err.wrongPassword');
      if (msg.includes('encrypt') || msg.includes('password')) throw new UserError('err.encrypted', { name: file.name });
      throw new UserError('err.badPdf', { name: file.name });
    }
  }

  async function savePdf(doc) { return doc.save({ useObjectStreams: true }); }

  /** "1-3, 5, 8-" → zero-based sorted unique indices. Empty → all pages. */
  function parseRanges(str, total) {
    str = (str || '').trim();
    if (!str) return [...Array(total).keys()];
    const out = new Set();
    for (const part of str.split(/[,;\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
      if (m) {
        let a = m[1] ? parseInt(m[1], 10) : 1;
        let b = m[2] ? parseInt(m[2], 10) : total;
        if (a > b) [a, b] = [b, a];
        for (let i = Math.max(1, a); i <= Math.min(total, b); i++) out.add(i - 1);
      } else if (/^\d+$/.test(part)) {
        const n = parseInt(part, 10);
        if (n >= 1 && n <= total) out.add(n - 1);
      } else {
        throw new UserError('err.badRange', { range: part });
      }
    }
    if (!out.size) throw new UserError('err.noPagesInRange');
    return [...out].sort((a, b) => a - b);
  }

  /** Splits "1-3, 4-6" into groups (keeps the order the user typed). */
  function parseRangeGroups(str, total) {
    const groups = (str || '').split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
    if (!groups.length) throw new UserError('err.noPagesInRange');
    return groups.map((g) => ({ label: g.replace(/\s+/g, ''), pages: parseRanges(g, total) }));
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((res) => canvas.toBlob(res, type, quality));
  }

  async function blobBytes(blob) { return new Uint8Array(await blob.arrayBuffer()); }

  async function loadImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return img;
    } catch (e) {
      throw new UserError('err.badImage', { name: file.name });
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  function imageToCanvas(img, w, h, background) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w || img.naturalWidth));
    c.height = Math.max(1, Math.round(h || img.naturalHeight));
    const ctx = c.getContext('2d');
    if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  /** Embeds any browser-readable image file into a pdf-lib document. */
  async function embedImageFile(doc, file) {
    const bytes = await bytesOf(file);
    if (/png$/i.test(file.type) || /\.png$/i.test(file.name)) {
      try { return await doc.embedPng(bytes); } catch (e) { /* fall through to canvas */ }
    }
    if (/jpe?g$/i.test(file.type) || /\.jpe?g$/i.test(file.name)) {
      try { return await doc.embedJpg(bytes); } catch (e) { /* fall through */ }
    }
    const img = await loadImage(file);
    const c = imageToCanvas(img);
    return doc.embedPng(await blobBytes(await canvasToBlob(c, 'image/png')));
  }

  async function zipFiles(files, zipName) {
    const zip = new JSZip();
    const used = new Set();
    for (const f of files) {
      let n = f.name, i = 1;
      while (used.has(n)) n = f.name.replace(/(\.[^.]+)?$/, `-${i++}$1`);
      used.add(n);
      zip.file(n, f.blob);
    }
    return { blob: await zip.generateAsync({ type: 'blob' }), name: zipName };
  }

  function hexToRgb(hex) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || '#000000') || [0, '00', '00', '00'];
    return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255);
  }

  // ── pdf.js (lazy ES module) ─────────────────────────────────────
  let pdfjsPromise = null;
  function pdfjs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(VENDOR + 'pdf.min.mjs').then((lib) => {
        lib.GlobalWorkerOptions.workerSrc = VENDOR + 'pdf.worker.min.mjs';
        return lib;
      });
    }
    return pdfjsPromise;
  }

  async function openPdfjs(file, password) {
    const lib = await pdfjs();
    const data = await bytesOf(file);
    try {
      return await lib.getDocument({ data, password: password || undefined, isEvalSupported: false }).promise;
    } catch (e) {
      if (e && e.name === 'PasswordException') throw new UserError(password ? 'err.wrongPassword' : 'err.encrypted', { name: file.name });
      throw new UserError('err.badPdf', { name: file.name });
    }
  }

  async function renderPage(pdf, pageNo, scale, rotation) {
    const page = await pdf.getPage(pageNo);
    const viewport = page.getViewport({ scale, rotation: ((page.rotate + (rotation || 0)) % 360 + 360) % 360 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    page.cleanup();
    return canvas;
  }

  // ── Unicode font (DejaVu Sans) for text tools ───────────────────
  const fontCache = {};
  async function fontBytes(bold) {
    const key = bold ? 'b' : 'r';
    if (!fontCache[key]) {
      fontCache[key] = fetch(VENDOR + (bold ? 'fonts/DejaVuSans-Bold.ttf' : 'fonts/DejaVuSans.ttf')).then((r) => r.arrayBuffer());
    }
    return fontCache[key];
  }
  async function embedUnicodeFont(doc, bold) {
    doc.registerFontkit(fontkit);
    return doc.embedFont(await fontBytes(bold), { subset: true });
  }

  /** Simple flowing text writer with word wrap and automatic page breaks. */
  class TextWriter {
    constructor(doc, fonts, opts) {
      this.doc = doc; this.fonts = fonts;
      this.size = opts.pageSize || A4;
      this.margin = opts.margin != null ? opts.margin : 56;
      this.page = null; this.y = 0;
    }
    get width() { return this.size[0] - 2 * this.margin; }
    newPage() { this.page = this.doc.addPage(this.size); this.y = this.size[1] - this.margin; }
    ensure(h) { if (!this.page || this.y - h < this.margin) this.newPage(); }
    wrap(text, font, size, maxW) {
      const lines = [];
      for (const para of String(text).replace(/\t/g, '    ').split(/\r?\n/)) {
        if (!para) { lines.push(''); continue; }
        let line = '';
        for (const word of para.split(/(\s+)/)) {
          const test = line + word;
          if (font.widthOfTextAtSize(test, size) <= maxW) { line = test; continue; }
          if (line.trim()) lines.push(line.trimEnd());
          line = word.trimStart();
          while (line && font.widthOfTextAtSize(line, size) > maxW) { // very long word
            let i = line.length;
            while (i > 1 && font.widthOfTextAtSize(line.slice(0, i), size) > maxW) i--;
            lines.push(line.slice(0, i));
            line = line.slice(i);
          }
        }
        lines.push(line.trimEnd());
      }
      return lines;
    }
    safe(font, text) {
      // drop characters the font cannot encode instead of crashing
      try { font.encodeText(text); return text; } catch (e) {
        return Array.from(text).map((ch) => { try { font.encodeText(ch); return ch; } catch (_) { return '?'; } }).join('');
      }
    }
    text(text, { size = 11, bold = false, gapBefore = 0, gapAfter = 4, indent = 0, color } = {}) {
      const font = bold ? this.fonts.bold : this.fonts.regular;
      const lh = size * 1.35;
      if (this.page && gapBefore) this.y -= gapBefore;
      for (const line of this.wrap(text, font, size, this.width - indent)) {
        this.ensure(lh);
        this.y -= lh;
        if (line) this.page.drawText(this.safe(font, line), { x: this.margin + indent, y: this.y + size * 0.25, size, font, color: color || rgb(0.1, 0.1, 0.12) });
      }
      this.y -= gapAfter;
    }
    image(img) {
      let w = Math.min(img.width, this.width), h = img.height * (w / img.width);
      const maxH = this.size[1] - 2 * this.margin;
      if (h > maxH) { w *= maxH / h; h = maxH; }
      this.ensure(h + 6);
      this.y -= h + 6;
      this.page.drawImage(img, { x: this.margin, y: this.y, width: w, height: h });
    }
    finish() { if (!this.page) this.newPage(); }
  }

  /** Renders (possibly non-Latin) text to a transparent PNG – used for watermarks. */
  function textToPng(text, { fontSize = 48, color = '#000000', angle = 0, bold = true } = {}) {
    const scale = 3;
    const font = `${bold ? '700 ' : ''}${fontSize * scale}px "DejaVu Sans", Arial, sans-serif`;
    const m = document.createElement('canvas').getContext('2d');
    m.font = font;
    const lines = String(text).split(/\r?\n/);
    const lh = fontSize * scale * 1.2;
    const tw = Math.max(...lines.map((l) => m.measureText(l).width), 1);
    const th = lh * lines.length;
    const rad = (angle * Math.PI) / 180;
    const W = Math.ceil(Math.abs(tw * Math.cos(rad)) + Math.abs(th * Math.sin(rad))) + 4;
    const H = Math.ceil(Math.abs(tw * Math.sin(rad)) + Math.abs(th * Math.cos(rad))) + 4;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-rad);
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * lh));
    return { canvas: c, width: W / scale, height: H / scale };
  }

  // ── Tool implementations ────────────────────────────────────────
  // Each returns { files: [{blob, name}], text?, note? }

  const ops = {};

  ops.merge = async (files, o, p) => {
    if (files.length < 2) throw new UserError('err.needTwo');
    const out = await PDFDocument.create();
    for (let i = 0; i < files.length; i++) {
      p(i / files.length, files[i].name);
      const f = files[i];
      if (isImage(f)) {
        const img = await embedImageFile(out, f);
        out.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        continue;
      }
      const src = await loadPdf(f);
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach((pg) => out.addPage(pg));
    }
    return { files: [{ blob: pdfBlob(await savePdf(out)), name: `${t('file.merged')}.pdf` }] };
  };

  async function copySubset(src, indices) {
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, indices);
    pages.forEach((pg) => out.addPage(pg));
    return out;
  }

  ops.split = async ([file], o, p) => {
    const src = await loadPdf(file);
    const total = src.getPageCount();
    let groups = [];
    if (o.mode === 'all') groups = [...Array(total).keys()].map((i) => ({ label: String(i + 1), pages: [i] }));
    else if (o.mode === 'every') {
      const n = Math.max(1, parseInt(o.every, 10) || 1);
      for (let i = 0; i < total; i += n) {
        const pages = [...Array(Math.min(n, total - i)).keys()].map((k) => i + k);
        groups.push({ label: pages.length > 1 ? `${i + 1}-${i + pages.length}` : String(i + 1), pages });
      }
    } else groups = parseRangeGroups(o.ranges, total);
    const name = baseName(file.name);
    const out = [];
    for (let i = 0; i < groups.length; i++) {
      p(i / groups.length);
      const doc = await copySubset(src, groups[i].pages);
      out.push({ blob: pdfBlob(await savePdf(doc)), name: `${name}_${t('file.pages')}_${groups[i].label}.pdf` });
    }
    return { files: out };
  };

  ops.compress = async ([file], o, p) => {
    const original = await bytesOf(file);
    let bytes;
    if (o.level === 'low') {
      const doc = await loadPdf(file);
      bytes = await savePdf(doc);
    } else {
      const settings = o.level === 'high' ? { scale: 1.0, q: 0.45 } : { scale: 1.5, q: 0.65 };
      const pdf = await openPdfjs(file);
      const out = await PDFDocument.create();
      for (let i = 1; i <= pdf.numPages; i++) {
        p((i - 1) / pdf.numPages, `${i}/${pdf.numPages}`);
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: 1 });
        const canvas = await renderPage(pdf, i, settings.scale);
        const jpg = await out.embedJpg(await blobBytes(await canvasToBlob(canvas, 'image/jpeg', settings.q)));
        out.addPage([vp.width, vp.height]).drawImage(jpg, { x: 0, y: 0, width: vp.width, height: vp.height });
        canvas.width = canvas.height = 0;
      }
      bytes = await savePdf(out);
    }
    const better = bytes.length < original.length;
    return {
      files: [{ blob: pdfBlob(better ? bytes : original), name: `${baseName(file.name)}_${t('file.compressed')}.pdf` }],
      stats: { before: original.length, after: better ? bytes.length : original.length },
      note: better ? null : t('note.alreadySmall'),
    };
  };

  ops.rotate = async ([file], o) => {
    const doc = await loadPdf(file);
    const angle = parseInt(o.angle, 10) || 90;
    const idx = parseRanges(o.pages, doc.getPageCount());
    idx.forEach((i) => {
      const pg = doc.getPage(i);
      pg.setRotation(degrees((pg.getRotation().angle + angle) % 360));
    });
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.rotated')}.pdf` }] };
  };

  // pages = [{ index, rotation }] from the page grid
  ops.organize = async ([file], o) => {
    const src = await loadPdf(file);
    const list = o.__pages;
    if (!list || !list.length) throw new UserError('err.noPagesLeft');
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, list.map((x) => x.index));
    copied.forEach((pg, i) => {
      if (list[i].rotation) pg.setRotation(degrees((pg.getRotation().angle + list[i].rotation) % 360));
      out.addPage(pg);
    });
    return { files: [{ blob: pdfBlob(await savePdf(out)), name: `${baseName(file.name)}_${t('file.organized')}.pdf` }] };
  };

  ops.deletePages = async ([file], o) => {
    const src = await loadPdf(file);
    const total = src.getPageCount();
    const remove = new Set(o.__selected && o.__selected.length ? o.__selected : (o.pages ? parseRanges(o.pages, total) : []));
    if (!remove.size) throw new UserError('err.selectPages');
    const keep = [...Array(total).keys()].filter((i) => !remove.has(i));
    if (!keep.length) throw new UserError('err.noPagesLeft');
    const doc = await copySubset(src, keep);
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.edited')}.pdf` }] };
  };

  ops.extractPages = async ([file], o) => {
    const src = await loadPdf(file);
    const total = src.getPageCount();
    const pick = o.__selected && o.__selected.length ? [...o.__selected].sort((a, b) => a - b) : (o.pages ? parseRanges(o.pages, total) : []);
    if (!pick.length) throw new UserError('err.selectPages');
    if (o.separate === 'yes') {
      const out = [];
      for (const i of pick) out.push({ blob: pdfBlob(await savePdf(await copySubset(src, [i]))), name: `${baseName(file.name)}_${t('file.page')}_${i + 1}.pdf` });
      return { files: out };
    }
    const doc = await copySubset(src, pick);
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.extracted')}.pdf` }] };
  };

  ops.crop = async ([file], o) => {
    const doc = await loadPdf(file);
    const [t_, r, b, l] = ['top', 'right', 'bottom', 'left'].map((k) => Math.max(0, parseFloat(o[k]) || 0) * MM);
    const idx = parseRanges(o.pages, doc.getPageCount());
    for (const i of idx) {
      const pg = doc.getPage(i);
      const box = pg.getMediaBox();
      const w = box.width - l - r, h = box.height - t_ - b;
      if (w < 10 || h < 10) throw new UserError('err.cropTooLarge');
      pg.setCropBox(box.x + l, box.y + b, w, h);
      pg.setMediaBox(box.x + l, box.y + b, w, h);
    }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.cropped')}.pdf` }] };
  };

  ops.pageNumbers = async ([file], o) => {
    const doc = await loadPdf(file);
    const font = await embedUnicodeFont(doc, false);
    const size = Math.max(6, Math.min(48, parseInt(o.fontSize, 10) || 11));
    const start = parseInt(o.start, 10) || 1;
    const pages = doc.getPages();
    const total = pages.length + start - 1;
    const margin = 28;
    pages.forEach((pg, i) => {
      const n = i + start;
      const label = o.format === 'n' ? String(n)
        : o.format === 'n_of_total' ? `${n} / ${total}`
          : t('fmt.pageXofY', { n, total });
      const txt = (() => { try { font.encodeText(label); return label; } catch (e) { return `${n} / ${total}`; } })();
      const w = font.widthOfTextAtSize(txt, size);
      const { width, height, x: bx, y: by } = pg.getCropBox();
      const [v, h] = o.position.split('-');
      const x = bx + (h === 'left' ? margin : h === 'right' ? width - margin - w : (width - w) / 2);
      const y = by + (v === 'top' ? height - margin - size : margin);
      const rot = pg.getRotation().angle;
      if (rot) { // keep numbers upright on rotated pages
        const cx = bx + width / 2, cy = by + height / 2;
        const rad = (rot * Math.PI) / 180;
        const dx = x - cx, dy = y - cy;
        pg.drawText(txt, { x: cx + dx * Math.cos(rad) - dy * Math.sin(rad), y: cy + dx * Math.sin(rad) + dy * Math.cos(rad), size, font, color: rgb(0.2, 0.2, 0.2), rotate: degrees(rot) });
      } else pg.drawText(txt, { x, y, size, font, color: rgb(0.2, 0.2, 0.2) });
    });
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.numbered')}.pdf` }] };
  };

  ops.watermark = async ([file], o) => {
    if (!o.text || !o.text.trim()) throw new UserError('err.enterText');
    const doc = await loadPdf(file);
    const angle = o.rotation === 'diagonal' ? 45 : 0;
    const { canvas, width, height } = textToPng(o.text, { fontSize: parseInt(o.fontSize, 10) || 48, color: o.color, angle });
    const png = await doc.embedPng(await blobBytes(await canvasToBlob(canvas, 'image/png')));
    const opacity = Math.max(0.05, Math.min(1, (parseInt(o.opacity, 10) || 30) / 100));
    for (const i of parseRanges(o.pages, doc.getPageCount())) {
      const pg = doc.getPage(i);
      const box = pg.getCropBox();
      let w = width, h = height;
      const maxW = box.width * 0.9;
      if (w > maxW) { h *= maxW / w; w = maxW; }
      pg.drawImage(png, { x: box.x + (box.width - w) / 2, y: box.y + (box.height - h) / 2, width: w, height: h, opacity });
    }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.watermarked')}.pdf` }] };
  };

  /** Places an image/text at a point the user clicked (fractions of the visible page). */
  function placementPages(doc, o) {
    const total = doc.getPageCount();
    if (o.applyTo === 'all') return [...Array(total).keys()];
    return [Math.min(total - 1, Math.max(0, (o.__place && o.__place.page) || 0))];
  }

  // Converts a point given as fractions of the *displayed* (rotated) page into PDF user space.
  function fracToPdf(pg, fx, fy) {
    const box = pg.getCropBox();
    const rot = ((pg.getRotation().angle % 360) + 360) % 360;
    let ux, uy;
    if (rot === 90) { ux = fy; uy = fx; }
    else if (rot === 180) { ux = 1 - fx; uy = fy; }
    else if (rot === 270) { ux = 1 - fy; uy = 1 - fx; }
    else { ux = fx; uy = 1 - fy; }
    return { x: box.x + ux * box.width, y: box.y + uy * box.height, rot, box };
  }

  ops.sign = async ([file], o) => {
    if (!o.__signature) throw new UserError('err.noSignature');
    if (!o.__place) throw new UserError('err.placeFirst');
    const doc = await loadPdf(file);
    const png = await doc.embedPng(o.__signature);
    for (const i of placementPages(doc, o)) {
      const pg = doc.getPage(i);
      const { x, y, rot, box } = fracToPdf(pg, o.__place.x, o.__place.y);
      const shown = rot % 180 ? box.height : box.width;
      const w = shown * Math.max(0.05, Math.min(0.9, (parseInt(o.size, 10) || 25) / 100));
      const h = w * (png.height / png.width);
      // centre on the clicked point, upright in the displayed orientation
      const rad = (rot * Math.PI) / 180;
      const cx = x - (w / 2) * Math.cos(rad) + (h / 2) * Math.sin(rad);
      const cy = y - (w / 2) * Math.sin(rad) - (h / 2) * Math.cos(rad);
      pg.drawImage(png, { x: cx, y: cy, width: w, height: h, rotate: degrees(rot) });
    }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.signed')}.pdf` }] };
  };

  ops.addText = async ([file], o) => {
    if (!o.text || !o.text.trim()) throw new UserError('err.enterText');
    if (!o.__place) throw new UserError('err.placeFirst');
    const doc = await loadPdf(file);
    const font = await embedUnicodeFont(doc, o.bold === 'yes');
    const size = Math.max(4, Math.min(144, parseInt(o.fontSize, 10) || 14));
    const lines = o.text.split(/\r?\n/);
    const safe = (s) => Array.from(s).map((ch) => { try { font.encodeText(ch); return ch; } catch (_) { return '?'; } }).join('');
    for (const i of placementPages(doc, o)) {
      const pg = doc.getPage(i);
      const { x, y, rot } = fracToPdf(pg, o.__place.x, o.__place.y);
      const rad = (rot * Math.PI) / 180;
      lines.forEach((line, k) => {
        const off = size * 0.8 + k * size * 1.25; // first baseline just below the click point
        pg.drawText(safe(line), { x: x + off * Math.sin(rad), y: y - off * Math.cos(rad), size, font, color: hexToRgb(o.color), rotate: degrees(rot) });
      });
    }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.edited')}.pdf` }] };
  };

  // ── Editing existing text like Acrobat: the original glyphs are removed from the page's content
  //    stream (lines, boxes and comb marks around them stay untouched), then the new text is drawn. ──
  const mulM = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
  const ptM = (m) => [m[4], m[5]];

  /** Tokenises a content stream (latin1 string). Yields operand / operator tokens with offsets. */
  function* csTokens(s) {
    const n = s.length;
    let i = 0;
    const ws = (c) => c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0;
    const delim = (c) => c === 40 || c === 41 || c === 60 || c === 62 || c === 91 || c === 93 || c === 123 || c === 125 || c === 47 || c === 37;
    while (i < n) {
      const c = s.charCodeAt(i);
      if (ws(c)) { i++; continue; }
      if (c === 37) { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; } // comment
      const start = i;
      if (c === 40) { // literal string
        let depth = 0, out = '';
        i++;
        for (; i < n; i++) {
          const ch = s[i];
          if (ch === '\\') {
            const nx = s[++i];
            const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
            if (nx in map) out += map[nx];
            else if (/[0-7]/.test(nx)) { let o = nx; while (o.length < 3 && /[0-7]/.test(s[i + 1])) o += s[++i]; out += String.fromCharCode(parseInt(o, 8) & 255); }
            else if (nx === '\r') { if (s[i + 1] === '\n') i++; }
            else if (nx !== '\n') out += nx;
          } else if (ch === '(') { depth++; out += ch; }
          else if (ch === ')') { if (depth === 0) { i++; break; } depth--; out += ch; }
          else out += ch;
        }
        yield { t: 'str', v: out, start, end: i };
        continue;
      }
      if (c === 60 && s[i + 1] === '<') { i += 2; yield { t: 'dictOpen', start, end: i }; continue; }
      if (c === 62 && s[i + 1] === '>') { i += 2; yield { t: 'dictClose', start, end: i }; continue; }
      if (c === 60) { // hex string
        const j = s.indexOf('>', i);
        let hex = s.slice(i + 1, j < 0 ? n : j).replace(/[^0-9a-fA-F]/g, '');
        if (hex.length % 2) hex += '0';
        let out = '';
        for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt(hex.slice(k, k + 2), 16));
        i = j < 0 ? n : j + 1;
        yield { t: 'str', v: out, start, end: i };
        continue;
      }
      if (c === 91) { i++; yield { t: 'arrOpen', start, end: i }; continue; }
      if (c === 93) { i++; yield { t: 'arrClose', start, end: i }; continue; }
      if (c === 123 || c === 125) { i++; continue; }
      if (c === 47) { i++; while (i < n && !ws(s.charCodeAt(i)) && !delim(s.charCodeAt(i))) i++; yield { t: 'name', v: s.slice(start, i), start, end: i }; continue; }
      while (i < n && !ws(s.charCodeAt(i)) && !delim(s.charCodeAt(i))) i++;
      if (i === start) { i++; continue; }
      const word = s.slice(start, i);
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) { yield { t: 'num', v: parseFloat(word), start, end: i }; continue; }
      if (word === 'true' || word === 'false' || word === 'null') { yield { t: 'val', v: word, start, end: i }; continue; }
      if (word === 'ID') { // inline image data: skip to EI
        const m = /\sEI(?=[\s]|$)/g;
        m.lastIndex = i;
        const r = m.exec(s);
        i = r ? r.index + r[0].length : n;
        yield { t: 'op', v: 'EI', start, end: i };
        continue;
      }
      yield { t: 'op', v: word, start, end: i };
    }
  }

  /** Width tables of the page's fonts (glyph space, 1/1000 em). exact=false when the PDF has none. */
  function fontMetrics(pg, name) {
    const { PDFName, PDFDict, PDFArray, PDFNumber } = PDFLib;
    const num = (o) => (o instanceof PDFNumber ? o.asNumber() : null);
    try {
      const res = pg.node.Resources();
      const fonts = res && res.lookupMaybe(PDFName.of('Font'), PDFDict);
      const fd = fonts && fonts.lookupMaybe(PDFName.of(name.slice(1)), PDFDict);
      if (!fd) return { bytes: 1, w: () => 500, exact: false };
      const sub = fd.lookupMaybe(PDFName.of('Subtype'), PDFName);
      if (sub && sub.asString() === '/Type0') {
        const desc = fd.lookup(PDFName.of('DescendantFonts'), PDFArray).lookup(0, PDFDict);
        const dw = num(desc.lookupMaybe(PDFName.of('DW'), PDFNumber)) || 1000;
        const map = new Map();
        const W = desc.lookupMaybe(PDFName.of('W'), PDFArray);
        if (W) {
          const a = W.asArray().map((x) => W.context.lookup(x));
          for (let k = 0; k < a.length;) {
            const c0 = num(a[k]);
            if (a[k + 1] instanceof PDFArray) { a[k + 1].asArray().forEach((x, j) => map.set(c0 + j, num(a[k + 1].context.lookup(x)) || 0)); k += 2; }
            else { const c1 = num(a[k + 1]), w = num(a[k + 2]); for (let c = c0; c <= c1 && c - c0 < 65536; c++) map.set(c, w); k += 3; }
          }
        }
        return { bytes: 2, w: (code) => (map.has(code) ? map.get(code) : dw), exact: true };
      }
      if (sub && sub.asString() === '/Type3') return { bytes: 1, w: () => 500, exact: false };
      const widths = fd.lookupMaybe(PDFName.of('Widths'), PDFArray);
      if (!widths) {
        const base = (fd.lookupMaybe(PDFName.of('BaseFont'), PDFName) || { asString: () => '' }).asString();
        return { bytes: 1, w: () => (/Courier/i.test(base) ? 600 : 500), exact: false };
      }
      const first = num(fd.lookupMaybe(PDFName.of('FirstChar'), PDFNumber)) || 0;
      const fdesc = fd.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict);
      const missing = (fdesc && num(fdesc.lookupMaybe(PDFName.of('MissingWidth'), PDFNumber))) || 0;
      const arr = widths.asArray().map((x) => num(widths.context.lookup(x)) || 0);
      return { bytes: 1, w: (code) => (code >= first && code - first < arr.length ? arr[code - first] : missing), exact: true };
    } catch (e) {
      return { bytes: 1, w: () => 500, exact: false };
    }
  }

  function pageContent(pg) {
    const { PDFArray, PDFRawStream } = PDFLib;
    const c = pg.node.Contents();
    if (!c) return '';
    const list = c instanceof PDFArray ? c.asArray().map((r) => pg.doc.context.lookup(r)) : [c];
    const parts = list.map((st) => {
      let bytes;
      if (st instanceof PDFRawStream) bytes = PDFLib.decodePDFRawStream(st).decode();
      else if (st && st.getUnencodedContents) bytes = st.getUnencodedContents();
      else bytes = new Uint8Array(0);
      let out = '';
      for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return out;
    });
    return parts.join('\n');
  }

  /**
   * Removes the text drawn inside the given rectangles (PDF user space) from a page.
   * Returns, per rectangle, how many text operations were removed and the text colour found.
   */
  function removeTextInRects(pg, rects) {
    const src = pageContent(pg);
    const result = rects.map(() => ({ count: 0, color: null }));
    if (!src) return result;
    const edits = [];
    const stack = [];
    let gs = { ctm: [1, 0, 0, 1, 0, 0], fill: null };
    let ts = { font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0, tr: 0 };
    let tm = [1, 0, 0, 1, 0, 0], tlm = [1, 0, 0, 1, 0, 0];
    const metrics = {};
    let operands = [];
    let arr = null;
    let opStart = -1;
    const inside = (r, p, pad) => p[0] >= r.x0 - pad && p[0] <= r.x1 + pad && p[1] >= r.y0 - pad && p[1] <= r.y1 + pad;
    const show = (op, items, start, end, pre) => {
      const fm = ts.font ? (metrics[ts.font] || (metrics[ts.font] = fontMetrics(pg, ts.font))) : { bytes: 1, w: () => 500, exact: false };
      const trm0 = mulM(tm, gs.ctm);
      const p0 = ptM(trm0);
      let adv = 0; // text space units
      for (const it of items) {
        if (typeof it === 'number') { adv += (-it / 1000) * ts.size * ts.th; continue; }
        for (let k = 0; k + fm.bytes <= it.length; k += fm.bytes) {
          const code = fm.bytes === 2 ? (it.charCodeAt(k) << 8) | it.charCodeAt(k + 1) : it.charCodeAt(k);
          const sp = fm.bytes === 1 && code === 32 ? ts.tw : 0;
          adv += ((fm.w(code) / 1000) * ts.size + ts.tc + sp) * ts.th;
        }
      }
      tm = mulM([1, 0, 0, 1, adv, 0], tm);
      const p1 = ptM(mulM(tm, gs.ctm));
      const scale = Math.hypot(trm0[2], trm0[3]) || 1;
      const pad = Math.max(1, ts.size * scale * 0.35);
      rects.forEach((r, ri) => {
        if (!inside(r, p0, pad) || !inside(r, p1, pad)) return;
        result[ri].count++;
        if (!result[ri].color && gs.fill) result[ri].color = gs.fill;
        let rep;
        if (fm.exact && ts.size && ts.th) rep = `[${(-(adv / (ts.size * ts.th)) * 1000).toFixed(3)}] TJ`;
        else rep = `3 Tr ${s(start, end)} ${ts.tr} Tr`;
        edits.push({ start, end, text: (pre || '') + rep });
      });
    };
    const s = (a, b) => src.slice(a, b);
    for (const tk of csTokens(src)) {
      if (opStart < 0) opStart = tk.start;
      if (tk.t === 'arrOpen') { arr = []; continue; }
      if (tk.t === 'arrClose') { operands.push(arr || []); arr = null; continue; }
      if (tk.t !== 'op') {
        if (arr) arr.push(tk.t === 'num' ? tk.v : tk.t === 'str' ? tk.v : null);
        else operands.push(tk.t === 'num' || tk.t === 'str' || tk.t === 'name' ? tk.v : null);
        continue;
      }
      const o = operands;
      const start = opStart, end = tk.end;
      operands = []; opStart = -1; arr = null;
      switch (tk.v) {
        case 'q': stack.push({ gs: { ...gs }, ts: { ...ts } }); break;
        case 'Q': { const p = stack.pop(); if (p) { gs = p.gs; ts = Object.assign(ts, { font: p.ts.font, size: p.ts.size, tc: p.ts.tc, tw: p.ts.tw, th: p.ts.th, tl: p.ts.tl, tr: p.ts.tr }); } break; }
        case 'cm': if (o.length >= 6) gs.ctm = mulM(o.slice(-6), gs.ctm); break;
        case 'rg': if (o.length >= 3) gs.fill = o.slice(-3); break;
        case 'g': if (o.length >= 1) gs.fill = [o[o.length - 1], o[o.length - 1], o[o.length - 1]]; break;
        case 'k': if (o.length >= 4) { const [c, m, y, kk] = o.slice(-4); gs.fill = [(1 - c) * (1 - kk), (1 - m) * (1 - kk), (1 - y) * (1 - kk)]; } break;
        case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = [1, 0, 0, 1, 0, 0]; break;
        case 'Tf': ts.font = o[o.length - 2]; ts.size = o[o.length - 1] || 0; break;
        case 'Tc': ts.tc = o[0] || 0; break;
        case 'Tw': ts.tw = o[0] || 0; break;
        case 'Tz': ts.th = (o[0] == null ? 100 : o[0]) / 100; break;
        case 'TL': ts.tl = o[0] || 0; break;
        case 'Tr': ts.tr = o[0] || 0; break;
        case 'Td': tlm = mulM([1, 0, 0, 1, o[0] || 0, o[1] || 0], tlm); tm = tlm.slice(); break;
        case 'TD': ts.tl = -(o[1] || 0); tlm = mulM([1, 0, 0, 1, o[0] || 0, o[1] || 0], tlm); tm = tlm.slice(); break;
        case 'Tm': if (o.length >= 6) { tlm = o.slice(-6); tm = tlm.slice(); } break;
        case 'T*': tlm = mulM([1, 0, 0, 1, 0, -ts.tl], tlm); tm = tlm.slice(); break;
        case 'Tj': if (typeof o[0] === 'string') show('Tj', [o[0]], start, end); break;
        case 'TJ': if (Array.isArray(o[0])) show('TJ', o[0].filter((x) => x != null), start, end); break;
        case "'": tlm = mulM([1, 0, 0, 1, 0, -ts.tl], tlm); tm = tlm.slice(); if (typeof o[0] === 'string') show("'", [o[0]], start, end, 'T* '); break;
        case '"': ts.tw = o[0] || 0; ts.tc = o[1] || 0; tlm = mulM([1, 0, 0, 1, 0, -ts.tl], tlm); tm = tlm.slice(); if (typeof o[2] === 'string') show('"', [o[2]], start, end, `${ts.tw} Tw ${ts.tc} Tc T* `); break;
        default: break;
      }
    }
    if (!edits.length) return result;
    // apply edits (non-overlapping, in order)
    edits.sort((a, b) => a.start - b.start);
    let out = '', pos = 0;
    for (const e of edits) { if (e.start < pos) continue; out += src.slice(pos, e.start) + e.text; pos = e.end; }
    out += src.slice(pos);
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    const ctx = pg.doc.context;
    pg.node.set(PDFLib.PDFName.of('Contents'), ctx.register(ctx.flateStream(bytes)));
    return result;
  }

  /** Rectangles (page fractions as displayed) → user space boxes for removeTextInRects. */
  function fracRectToUser(pg, r) {
    const a = fracToPdf(pg, r.x, r.y), b = fracToPdf(pg, r.x + r.w, r.y + r.h);
    return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
  }

  /** Editor preview: renders a page with the given text areas removed. */
  ops.renderWithoutText = async (file, src, rot, rects, scale) => {
    const doc = await loadPdf(file);
    const keep = doc.getPage(src);
    for (let i = doc.getPageCount() - 1; i >= 0; i--) if (i !== src) doc.removePage(i);
    if (rot) keep.setRotation(degrees((keep.getRotation().angle + rot) % 360));
    const res = removeTextInRects(keep, rects.map((r) => fracRectToUser(keep, r)));
    const pjs = await openPdfjs(new Blob([await doc.save({ useObjectStreams: false })], { type: 'application/pdf' }));
    const canvas = await renderPage(pjs, 1, scale, 0);
    return { canvas, found: res.map((r) => r.count > 0), colors: res.map((r) => r.color) };
  };

  // ── PDF editor (Acrobat-style): text, edited text, marks, drawing, shapes, highlight, white-out,
  //    real redaction, images / signatures, sticky notes, form fields and page tools ──
  /** Lists the fillable form fields of a PDF (AcroForm) with their positions, for the editor. */
  ops.readEditorForm = async (file) => {
    let doc;
    try { doc = await loadPdf(file); } catch (e) { return { __form: [] }; }
    const pages = doc.getPages();
    const refNo = (r) => (r && r.objectNumber != null ? r.objectNumber : -1);
    const pageOf = (w) => {
      const p = w.P && w.P();
      if (p) { const i = pages.findIndex((pg) => refNo(pg.ref) === refNo(p)); if (i >= 0) return i; }
      const ref = doc.context.getObjectRef(w.dict);
      if (!ref) return -1;
      return pages.findIndex((pg) => { const a = pg.node.Annots(); return !!a && a.asArray().some((x) => refNo(x) === ref.objectNumber); });
    };
    const out = [];
    let fields = [];
    try { fields = doc.getForm().getFields(); } catch (e) { fields = []; }
    for (const f of fields.slice(0, 300)) {
      const name = f.getName();
      try {
        let o = null;
        if (f instanceof PDFLib.PDFTextField) {
          const max = f.getMaxLength();
          o = { name, type: 'text', value: f.getText() || '', multiline: f.isMultiline(), max: max || 0, comb: !!(max && f.isCombed()) };
        } else if (f instanceof PDFLib.PDFCheckBox) o = { name, type: 'check', value: f.isChecked() };
        else if (f instanceof PDFLib.PDFRadioGroup) o = { name, type: 'radio', value: f.getSelected() || '', options: f.getOptions() };
        else if (f instanceof PDFLib.PDFDropdown || f instanceof PDFLib.PDFOptionList) o = { name, type: 'choice', value: (f.getSelected() || [])[0] || '', options: f.getOptions() };
        if (!o || f.isReadOnly()) continue;
        // widget rectangles as page fractions (top-left origin), only for upright pages
        o.widgets = [];
        f.acroField.getWidgets().forEach((w, k) => {
          const pi = pageOf(w);
          if (pi < 0 || pages[pi].getRotation().angle % 360) return;
          const box = pages[pi].getCropBox();
          const r = w.getRectangle();
          o.widgets.push({ page: pi, k, x: (r.x - box.x) / box.width, y: 1 - (r.y + r.height - box.y) / box.height, w: r.width / box.width, h: r.height / box.height, hPt: r.height });
        });
        out.push(o);
      } catch (e) { /* skip broken field */ }
    }
    return { __form: out };
  };

  ops.editPdf = async ([file], o) => {
    const items = (o.__items || []).filter((it) => {
      if (it.type === 'text') return String(it.text || '').trim() || it.bg;
      if (it.type === 'note') return String(it.text || '').trim();
      return true;
    });
    const changes = (o.__form || []).filter((f) => f.changed);
    const pagesIn = o.__pages || null;
    const pageChanged = !!pagesIn && pagesIn.some((p) => p.del || p.rot || p.src == null);
    if (!items.length && !changes.length && !pageChanged) throw new UserError('err.nothingToEdit');
    const doc = await loadPdf(file);
    // 1. form fields first, so new content lands on top of them
    if (changes.length) {
      const form = doc.getForm();
      const font = await embedUnicodeFont(doc, false);
      for (const c of changes) {
        let f;
        try { f = form.getField(c.name); } catch (e) { continue; }
        try {
          if (f instanceof PDFLib.PDFTextField) {
            const max = f.getMaxLength();
            f.setText(max ? String(c.value).slice(0, max) : String(c.value));
            // "auto" (0 Tf) or oversized fonts overflow small or combed boxes: pick a size that fits the box
            const da = (f.acroField.getDefaultAppearance && f.acroField.getDefaultAppearance()) || '';
            const m = /([\d.]+)\s+Tf/.exec(da);
            const w = f.acroField.getWidgets()[0];
            const h = w ? w.getRectangle().height : 14;
            if (!m || Number(m[1]) === 0 || (!f.isMultiline() && Number(m[1]) > h * 0.8)) {
              try { f.setFontSize(Math.max(6, Math.min(12, f.isMultiline() ? 10 : h * 0.62))); } catch (e) { /* keep auto */ }
            }
          }
          else if (f instanceof PDFLib.PDFCheckBox) { if (c.value) f.check(); else f.uncheck(); }
          else if (f instanceof PDFLib.PDFRadioGroup) { if (c.value) f.select(c.value); else f.clear(); }
          else if (f instanceof PDFLib.PDFDropdown || f instanceof PDFLib.PDFOptionList) { if (c.value) f.select(c.value); else f.clear(); }
        } catch (e) { /* value not allowed for this field – leave it */ }
      }
      try { form.updateFieldAppearances(font); } catch (e) { /* keep the viewer's own appearance */ }
      if (o.flatten === 'yes') { try { form.flatten(); } catch (e) { /* some forms cannot be flattened */ } }
    }
    // 2. page list: original pages (maybe rotated / deleted) plus inserted blank pages
    const orig = doc.getPages();
    const entries = pagesIn ? pagesIn.map((p) => ({ ...p })) : orig.map((_, i) => ({ key: i, src: i, rot: 0, del: false }));
    if (!entries.some((en) => !en.del)) throw new UserError('err.allPagesDeleted');
    let idx = 0;
    for (const en of entries) {
      if (en.src == null) en.pg = doc.insertPage(idx, [en.w || 595.28, en.h || 841.89]);
      else en.pg = orig[en.src];
      idx++;
    }
    for (const en of entries) if (en.rot) en.pg.setRotation(degrees((en.pg.getRotation().angle + en.rot) % 360));
    // 3. real redaction: pages with blacked-out areas are rasterised, so the text underneath is gone
    const redactKeys = new Set(items.filter((it) => it.type === 'redact').map((it) => it.page));
    if (redactKeys.size) {
      const pjs = await openPdfjs(file);
      const S = 2.5;
      for (const en of entries) {
        if (!redactKeys.has(en.key) || en.src == null || en.del) continue;
        const canvas = await renderPage(pjs, en.src + 1, S, en.rot);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000';
        items.filter((it) => it.type === 'redact' && it.page === en.key)
          .forEach((it) => ctx.fillRect(it.x * canvas.width, it.y * canvas.height, it.w * canvas.width, it.h * canvas.height));
        const jpg = await doc.embedJpg(await blobBytes(await canvasToBlob(canvas, 'image/jpeg', 0.9)));
        const W = canvas.width / S, H = canvas.height / S;
        const at = doc.getPages().indexOf(en.pg);
        const np = doc.insertPage(at, [W, H]);
        np.drawImage(jpg, { x: 0, y: 0, width: W, height: H });
        doc.removePage(at + 1);
        en.pg = np;
        canvas.width = canvas.height = 0;
      }
    }
    // 4. edited text: remove the original glyphs (like Acrobat), keeping lines and boxes around them
    const hidden = new Map();
    for (const en of entries) {
      if (en.del) continue;
      const list = items.filter((it) => it.type === 'text' && it.hide && it.page === en.key);
      if (!list.length) continue;
      let res;
      try { res = removeTextInRects(en.pg, list.map((it) => fracRectToUser(en.pg, it.hide))); } catch (e) { res = list.map(() => ({ count: 0, color: null })); }
      list.forEach((it, k) => hidden.set(it, res[k]));
    }
    // 5. draw the items
    const byKey = new Map(entries.map((en) => [en.key, en]));
    const fonts = {};
    const fontFor = async (bold) => (fonts[bold ? 'b' : 'r'] || (fonts[bold ? 'b' : 'r'] = await embedUnicodeFont(doc, bold)));
    const images = {};
    const imageFor = async (id) => {
      if (images[id]) return images[id];
      const src = (o.__images || {})[id];
      if (!src) return null;
      return (images[id] = src.type === 'jpg' ? await doc.embedJpg(src.bytes) : await doc.embedPng(src.bytes));
    };
    const { BlendMode, LineCapStyle, PDFHexString } = PDFLib;
    for (const it of items) {
      const en = byKey.get(it.page);
      if (!en || en.del) continue;
      const pg = en.pg;
      const P = (x, y) => fracToPdf(pg, x, y);
      const box = pg.getCropBox();
      const rot = ((pg.getRotation().angle % 360) + 360) % 360;
      const dispW = rot % 180 ? box.height : box.width;
      const dispH = rot % 180 ? box.width : box.height;
      const rectOf = (x, y, w, h) => {
        const a = P(x, y), b = P(x + w, y + h);
        return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
      };
      let color = hexToRgb(it.color || '#111111');
      const lw = Math.max(0.25, Math.min(40, Number(it.width) || 2));
      switch (it.type) {
        case 'cover':
        case 'redact':
          pg.drawRectangle({ ...rectOf(it.x, it.y, it.w, it.h), color: hexToRgb(it.type === 'redact' ? '#000000' : it.color || '#ffffff'), borderWidth: 0 });
          break;
        case 'highlight':
          pg.drawRectangle({ ...rectOf(it.x, it.y, it.w, it.h), color: hexToRgb(it.color || '#ffeb3b'), opacity: 0.4, blendMode: BlendMode.Multiply, borderWidth: 0 });
          break;
        case 'rect':
          pg.drawRectangle({ ...rectOf(it.x, it.y, it.w, it.h), borderColor: color, borderWidth: lw, ...(it.fill ? { color: hexToRgb(it.fill) } : {}) });
          break;
        case 'ellipse': {
          const c = P(it.x + it.w / 2, it.y + it.h / 2);
          const rx = (it.w * dispW) / 2, ry = (it.h * dispH) / 2;
          pg.drawEllipse({ x: c.x, y: c.y, xScale: rot % 180 ? ry : rx, yScale: rot % 180 ? rx : ry, borderColor: color, borderWidth: lw, ...(it.fill ? { color: hexToRgb(it.fill) } : {}) });
          break;
        }
        case 'line':
        case 'arrow': {
          const a = P(it.x1, it.y1), b = P(it.x2, it.y2);
          pg.drawLine({ start: { x: a.x, y: a.y }, end: { x: b.x, y: b.y }, thickness: lw, color, lineCap: LineCapStyle.Round });
          if (it.type === 'arrow') {
            const ang = Math.atan2(b.y - a.y, b.x - a.x);
            const len = Math.max(8, lw * 4);
            [Math.PI * 0.85, -Math.PI * 0.85].forEach((d) => pg.drawLine({ start: { x: b.x, y: b.y }, end: { x: b.x + len * Math.cos(ang + d), y: b.y + len * Math.sin(ang + d) }, thickness: lw, color, lineCap: LineCapStyle.Round }));
          }
          break;
        }
        case 'ink': {
          const pts = (it.pts || []).map(([x, y]) => P(x, y));
          if (pts.length < 2) break;
          const d = pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(2)} ${(-q.y).toFixed(2)}`).join(' ');
          pg.drawSvgPath(d, { x: 0, y: 0, borderColor: color, borderWidth: lw, borderLineCap: LineCapStyle.Round });
          break;
        }
        case 'image': {
          const img = await imageFor(it.img);
          if (!img) break;
          const org = P(it.x, it.y + it.h); // bottom-left corner as displayed
          pg.drawImage(img, { x: org.x, y: org.y, width: it.w * dispW, height: it.h * dispH, rotate: degrees(rot) });
          break;
        }
        case 'note': {
          const a = P(it.x, it.y);
          const c = hexToRgb(it.color || '#ffcc00');
          const annot = doc.context.obj({
            Type: 'Annot', Subtype: 'Text', Rect: [a.x, a.y - 20, a.x + 20, a.y], Contents: PDFHexString.fromText(String(it.text)),
            T: PDFHexString.fromText('PDF Simpler'), Name: 'Comment', C: [c.red, c.green, c.blue], F: 4, Open: false,
            M: PDFHexString.fromText(new Date().toISOString()),
          });
          pg.node.addAnnot(doc.context.register(annot));
          break;
        }
        case 'text': {
          if (it.bg) pg.drawRectangle({ ...rectOf(it.bg.x, it.bg.y, it.bg.w, it.bg.h), color: hexToRgb(it.bg.color || '#ffffff'), borderWidth: 0 });
          if (it.hide) {
            const h = hidden.get(it);
            if (!h || !h.count) pg.drawRectangle({ ...rectOf(it.hide.x, it.hide.y, it.hide.w, it.hide.h), color: rgb(1, 1, 1), borderWidth: 0 }); // fallback: cover
            else if (it.autoColor && h.color) color = rgb(...h.color.map((v) => Math.max(0, Math.min(1, v))));
          }
          if (!String(it.text || '').trim()) break;
          const font = await fontFor(!!it.bold);
          const size = Math.max(4, Math.min(144, Number(it.size) || 12));
          const safe = (str) => Array.from(str).map((ch) => { try { font.encodeText(ch); return ch; } catch (_) { return '?'; } }).join('');
          const { x, y } = P(it.x, it.y);
          const rad = (rot * Math.PI) / 180;
          const pitch = Number(it.pitch) || 0; // comb text: one character per cell, as in the original
          // edited line: squeeze the replacement font so the original line length is kept
          let squeeze = 100;
          if (!pitch && it.orig && it.origW) {
            const w = font.widthOfTextAtSize(safe(String(it.orig)), size);
            if (w > 0) squeeze = Math.max(60, Math.min(100, (it.origW / w) * 100));
          }
          if (squeeze < 99.5) pg.pushOperators(PDFLib.pushGraphicsState(), PDFLib.setCharacterSqueeze(squeeze));
          String(it.text).split(/\r?\n/).forEach((line, k) => {
            const off = size * 0.8 + k * size * 1.25; // first baseline just below the top-left corner
            const bx = x + off * Math.sin(rad), by = y - off * Math.cos(rad);
            if (pitch) Array.from(safe(line)).forEach((ch, j) => pg.drawText(ch, { x: bx + j * pitch * Math.cos(rad), y: by + j * pitch * Math.sin(rad), size, font, color, rotate: degrees(rot) }));
            else pg.drawText(safe(line), { x: bx, y: by, size, font, color, rotate: degrees(rot) });
          });
          if (squeeze < 99.5) pg.pushOperators(PDFLib.popGraphicsState());
          break;
        }
        default: break;
      }
    }
    // 6. remove deleted pages
    for (const en of entries.filter((e) => e.del)) {
      const at = doc.getPages().indexOf(en.pg);
      if (at >= 0) doc.removePage(at);
    }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.edited')}.pdf` }] };
  };

  ops.protect = async ([file], o) => {
    if (!o.password || o.password.length < 4) throw new UserError('err.passwordShort');
    if (o.password !== o.password2) throw new UserError('err.passwordMismatch');
    const doc = await loadPdf(file);
    doc.encrypt({ userPassword: o.password, ownerPassword: o.password, permissions: { printing: 'highResolution', modifying: false, copying: true } });
    return { files: [{ blob: pdfBlob(await doc.save()), name: `${baseName(file.name)}_${t('file.protected')}.pdf` }] };
  };

  ops.unlock = async ([file], o) => {
    const src = await loadPdf(file, o.password || '');
    // copy into a fresh document so no encryption dictionary is carried over
    const doc = await copySubset(src, src.getPageIndices());
    ['Title', 'Author', 'Subject', 'Keywords'].forEach((k) => { try { const v = src[`get${k}`](); if (v) doc[`set${k}`](k === 'Keywords' ? v.split(/\s*[,;]\s*/) : v); } catch (e) { /* ignore */ } });
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.unlocked')}.pdf` }] };
  };

  ops.metadata = async ([file], o) => {
    const doc = await loadPdf(file);
    doc.setTitle(o.title || '');
    doc.setAuthor(o.author || '');
    doc.setSubject(o.subject || '');
    doc.setKeywords((o.keywords || '').split(',').map((s) => s.trim()).filter(Boolean));
    doc.setProducer('PDF Simpler');
    doc.setModificationDate(new Date());
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: file.name }] };
  };

  ops.readMetadata = async (file) => {
    try {
      const doc = await PDFDocument.load(await bytesOf(file), { updateMetadata: false });
      return { title: doc.getTitle() || '', author: doc.getAuthor() || '', subject: doc.getSubject() || '', keywords: doc.getKeywords() || '' };
    } catch (e) { return {}; }
  };

  // ── Fillable forms (AcroForm) ───────────────────────────────────
  /** Opens a form PDF. Owner-protected official forms (empty user password, form filling allowed) open too. */
  async function loadFormPdf(file) {
    const bytes = await bytesOf(file);
    try { return await PDFDocument.load(bytes); } catch (e) {
      try { return await PDFDocument.load(bytes, { password: '' }); } catch (e2) {
        const msg = String(e2 && e2.message || e2).toLowerCase();
        if (msg.includes('encrypt') || msg.includes('password') || msg.includes('decrypt')) throw new UserError('err.encrypted', { name: file.name });
        throw new UserError('err.badPdf', { name: file.name });
      }
    }
  }
  const PL = () => PDFLib;
  function fieldKind(f) {
    const L = PL();
    if (f instanceof L.PDFTextField) return 'text';
    if (f instanceof L.PDFCheckBox) return 'check';
    if (f instanceof L.PDFRadioGroup) return 'radio';
    if (f instanceof L.PDFDropdown) return 'select';
    if (f instanceof L.PDFOptionList) return 'list';
    return null; // buttons, signatures
  }
  function fieldLabel(f) {
    let tu = '';
    try { const v = f.acroField.dict.lookup(PL().PDFName.of('TU')); if (v) tu = v.decodeText ? v.decodeText() : String(v); } catch (e) { /* none */ }
    tu = (tu || '').replace(/\s+/g, ' ').trim();
    if (tu) return tu;
    const last = f.getName().split('.').pop().replace(/\[\d+\]/g, '');
    return last.replace(/^(txtf|txt|chbx|cb|rb|date|num|dd)(?=[A-Z])/, '').replace(/([a-zäöü])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim() || f.getName();
  }
  async function sha16(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /** Reads all fillable fields: [{name, kind, label, value, options, multiline, maxLength, page}] + a stable fingerprint. */
  ops.readForm = async (file) => {
    const doc = await loadFormPdf(file);
    const form = doc.getForm();
    const pageOf = new Map();
    doc.getPages().forEach((pg, i) => {
      const annots = pg.node.Annots && pg.node.Annots();
      if (annots) for (let k = 0; k < annots.size(); k++) { const r = annots.get(k); if (r) pageOf.set(String(r), i); }
    });
    const fields = [];
    for (const f of form.getFields()) {
      const kind = fieldKind(f);
      if (!kind) continue;
      let ro = false; try { ro = f.isReadOnly(); } catch (e) { /* */ }
      if (ro) continue;
      let page = 0;
      try {
        const w = f.acroField.getWidgets()[0];
        const ref = w && doc.context.getObjectRef(w.dict);
        if (ref && pageOf.has(String(ref))) page = pageOf.get(String(ref));
        else if (w && w.P()) { const pr = String(w.P()); doc.getPages().forEach((pg, i) => { if (String(pg.ref) === pr) page = i; }); }
      } catch (e) { /* */ }
      const item = { name: f.getName(), kind, label: fieldLabel(f), page };
      try {
        if (kind === 'text') { item.value = f.getText() || ''; item.multiline = f.isMultiline(); const m = f.getMaxLength(); if (m) item.maxLength = m; }
        else if (kind === 'check') item.value = f.isChecked();
        else if (kind === 'radio') { item.options = f.getOptions(); item.value = f.getSelected() || ''; }
        else { item.options = f.getOptions(); item.value = (f.getSelected() || [])[0] || ''; }
      } catch (e) { item.value = kind === 'check' ? false : ''; }
      fields.push(item);
    }
    fields.sort((a, b) => a.page - b.page);
    const fingerprint = fields.length ? await sha16(fields.map((x) => `${x.kind}:${x.name}`).sort().join('|')) : '';
    return { fields, fingerprint, pages: doc.getPageCount(), title: doc.getTitle() || '' };
  };

  /** Writes the values into the form; o.flatten === 'yes' makes the result non-editable. */
  ops.fillForm = async ([file], o, p) => {
    const doc = await loadFormPdf(file);
    const form = doc.getForm();
    const values = (o.__form && o.__form.values) || {};
    p(0.2, t('progress.working'));
    for (const f of form.getFields()) {
      const kind = fieldKind(f);
      const name = f.getName();
      if (!kind || !(name in values)) continue;
      const v = values[name];
      try {
        if (kind === 'text') {
          let s = String(v == null ? '' : v);
          const m = f.getMaxLength(); if (m && s.length > m) s = s.slice(0, m);
          f.setText(s);
        } else if (kind === 'check') { if (v === true || v === 'true') f.check(); else f.uncheck(); }
        else if (kind === 'radio') { if (v) f.select(v); else f.clear(); }
        else if (kind === 'select') { if (v) f.select(v, true); else f.clear(); }
        else if (kind === 'list') { if (v) f.select(v); else f.clear(); }
      } catch (e) { console.warn('field', name, e && e.message); }
    }
    p(0.5);
    // Unicode font so ä ö ü ß – and Turkish/Polish/Cyrillic letters – show in every viewer.
    try { form.updateFieldAppearances(await embedUnicodeFont(doc)); } catch (e) { console.warn('appearances', e && e.message); }
    // Our appearance streams carry the Unicode font, so viewers must not regenerate them (NeedAppearances off).
    try { form.acroForm.dict.delete(PL().PDFName.of('NeedAppearances')); } catch (e) { /* */ }
    if (o.flatten === 'yes') {
      try { form.flatten({ updateFieldAppearances: false }); } catch (e) { console.warn('flatten', e && e.message); }
    }
    p(0.85);
    doc.setProducer('PDF Simpler');
    doc.setModificationDate(new Date());
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.filled')}.pdf` }] };
  };

  ops.pdfToImages = async ([file], o, p, format) => {
    const pdf = await openPdfjs(file);
    const scale = (parseInt(o.dpi, 10) || 150) / 72;
    const type = format === 'png' ? 'image/png' : 'image/jpeg';
    const out = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      p((i - 1) / pdf.numPages, `${i}/${pdf.numPages}`);
      const c = await renderPage(pdf, i, scale);
      out.push({ blob: await canvasToBlob(c, type, 0.9), name: `${baseName(file.name)}_${t('file.page')}_${i}.${format}` });
      c.width = c.height = 0;
    }
    return { files: out };
  };

  /** Groups pdf.js text items into lines and paragraphs. */
  async function pdfParagraphs(file) {
    const pdf = await openPdfjs(file);
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      const lines = [];
      let cur = null;
      for (const it of tc.items) {
        if (!('str' in it)) continue;
        const y = it.transform[5], size = Math.abs(it.transform[3]) || 10;
        if (!cur || Math.abs(cur.y - y) > size * 0.5) {
          cur = { y, size, text: '' };
          lines.push(cur);
        }
        cur.text += it.str;
        if (it.hasEOL) cur = null;
      }
      const paras = [];
      let prev = null;
      for (const l of lines) {
        const txt = l.text.replace(/\s+/g, ' ').trim();
        if (!txt) { prev = null; continue; }
        const gap = prev ? prev.y - l.y : 0;
        if (prev && gap > 0 && gap < prev.size * 1.8 && Math.abs(prev.size - l.size) < 1.5) {
          const last = paras[paras.length - 1];
          last.text = last.text.endsWith('-') ? last.text.slice(0, -1) + txt : last.text + ' ' + txt;
        } else paras.push({ text: txt, size: l.size });
        prev = l;
      }
      pages.push(paras);
    }
    return pages;
  }

  ops.pdfToText = async ([file], o, p) => {
    p(0.2);
    const pages = await pdfParagraphs(file);
    const text = pages.map((paras, i) => `--- ${t('file.page')} ${i + 1} ---\n\n` + paras.map((x) => x.text).join('\n\n')).join('\n\n');
    if (!text.replace(/---.*---/g, '').trim()) return { files: [], text: '', note: t('note.noTextLayer') };
    return { files: [{ blob: new Blob([text], { type: 'text/plain;charset=utf-8' }), name: `${baseName(file.name)}.txt` }], text };
  };

  const xmlEsc = (s) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  async function buildDocx(pages) {
    const body = [];
    let sizes = pages.flat().map((x) => x.size).sort((a, b) => a - b);
    const median = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 11;
    pages.forEach((paras, pi) => {
      paras.forEach((para) => {
        const heading = para.size > median * 1.25 && para.text.length < 200;
        const sz = Math.round(Math.max(16, Math.min(72, (heading ? para.size : median) * 2)));
        body.push(`<w:p>${heading ? '<w:pPr><w:spacing w:before="200" w:after="120"/></w:pPr>' : ''}<w:r><w:rPr>${heading ? '<w:b/>' : ''}<w:sz w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${xmlEsc(para.text)}</w:t></w:r></w:p>`);
      });
      if (pi < pages.length - 1) body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    });
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  ops.pdfToWord = async ([file], o, p) => {
    p(0.2);
    const pages = await pdfParagraphs(file);
    if (!pages.flat().length) throw new UserError('err.noTextLayer');
    p(0.8);
    return { files: [{ blob: await buildDocx(pages), name: `${baseName(file.name)}.docx` }], note: t('note.wordLayout') };
  };

  ops.imagesToPdf = async (files, o, p) => {
    const out = await PDFDocument.create();
    const margin = o.margin === 'large' ? 40 : o.margin === 'small' ? 20 : 0;
    for (let i = 0; i < files.length; i++) {
      p(i / files.length, files[i].name);
      const img = await embedImageFile(out, files[i]);
      let size;
      if (o.pageSize === 'fit') size = [img.width + 2 * margin, img.height + 2 * margin];
      else {
        size = (o.pageSize === 'letter' ? LETTER : A4).slice();
        const landscape = o.orientation === 'landscape' || (o.orientation === 'auto' && img.width > img.height);
        if (landscape) size = [size[1], size[0]];
      }
      const pg = out.addPage(size);
      const maxW = size[0] - 2 * margin, maxH = size[1] - 2 * margin;
      const s = Math.min(maxW / img.width, maxH / img.height, o.pageSize === 'fit' ? 1 : Infinity);
      const w = img.width * s, h = img.height * s;
      pg.drawImage(img, { x: (size[0] - w) / 2, y: (size[1] - h) / 2, width: w, height: h });
    }
    const name = files.length === 1 ? `${baseName(files[0].name)}.pdf` : `${t('file.images')}.pdf`;
    return { files: [{ blob: pdfBlob(await savePdf(out)), name }] };
  };

  async function writerFor(doc) {
    const [regular, bold] = await Promise.all([embedUnicodeFont(doc, false), embedUnicodeFont(doc, true)]);
    return new TextWriter(doc, { regular, bold }, { pageSize: A4, margin: 56 });
  }

  ops.wordToPdf = async ([file], o, p) => {
    if (!/\.docx$/i.test(file.name)) throw new UserError('err.docxOnly');
    p(0.1);
    const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    p(0.4);
    const doc = await PDFDocument.create();
    const w = await writerFor(doc);
    const dom = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild;
    const HS = { H1: 22, H2: 18, H3: 15, H4: 13, H5: 12, H6: 11 };
    const walk = async (el, depth) => {
      for (const node of el.children) {
        const tag = node.tagName;
        if (HS[tag]) w.text(node.textContent, { size: HS[tag], bold: true, gapBefore: 10, gapAfter: 6 });
        else if (tag === 'P') {
          for (const img of node.querySelectorAll('img')) {
            const m = /^data:image\/(png|jpe?g);base64,(.*)$/.exec(img.getAttribute('src') || '');
            if (m) {
              const b = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
              try { w.image(m[1] === 'png' ? await doc.embedPng(b) : await doc.embedJpg(b)); } catch (e) { /* skip broken image */ }
            }
          }
          const txt = node.textContent;
          if (txt.trim()) w.text(txt, { size: 11, bold: !!node.querySelector('strong') && node.textContent === node.querySelector('strong').textContent, gapAfter: 6 });
        } else if (tag === 'UL' || tag === 'OL') {
          let n = 1;
          for (const li of node.children) {
            const own = Array.from(li.childNodes).filter((c) => !(c.tagName === 'UL' || c.tagName === 'OL')).map((c) => c.textContent).join('');
            w.text(`${tag === 'OL' ? n++ + '.' : '•'} ${own}`, { size: 11, indent: 14 + depth * 14, gapAfter: 2 });
            await walk(li, depth + 1);
          }
          w.y -= 4;
        } else if (tag === 'TABLE') {
          for (const tr of node.querySelectorAll('tr')) {
            w.text(Array.from(tr.children).map((c) => c.textContent.trim()).join('   |   '), { size: 10, gapAfter: 2 });
          }
          w.y -= 6;
        } else if (node.children.length) await walk(node, depth);
        else if (node.textContent.trim()) w.text(node.textContent, { size: 11, gapAfter: 6 });
      }
    };
    await walk(dom, 0);
    w.finish();
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}.pdf` }], note: t('note.wordLayout') };
  };

  ops.textToPdf = async (files, o) => {
    let text = o.text || '';
    let name = t('file.text');
    if (files[0]) { text = await files[0].text(); name = baseName(files[0].name); }
    if (!text.trim()) throw new UserError('err.enterText');
    const doc = await PDFDocument.create();
    const w = await writerFor(doc);
    w.text(text, { size: Math.max(6, Math.min(36, parseInt(o.fontSize, 10) || 11)), gapAfter: 0 });
    w.finish();
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${name}.pdf` }] };
  };

  // ── OCR (tesseract.js) ──────────────────────────────────────────
  const LOCAL_TESSDATA = ['deu', 'eng'];
  /** German + English data ship with the site; other languages load from the jsDelivr CDN on demand. */
  function makeOcrWorker(langs, p) {
    const local = langs.split('+').every((l) => LOCAL_TESSDATA.includes(l));
    const opts = {
      workerPath: VENDOR + 'tesseract/worker.min.js',
      corePath: VENDOR + 'tesseract/',
      gzip: true,
      logger: (m) => { if (m.status === 'recognizing text' && p) p(null, null, m.progress); },
    };
    if (local) opts.langPath = VENDOR + 'tessdata';
    return Tesseract.createWorker(langs, 1, opts);
  }

  ops.imageToText = async (files, o, p) => {
    p(0.02, t('progress.loadingOcr'));
    const worker = await makeOcrWorker(o.ocrLang || 'deu', (a, b, sub) => p(sub, t('progress.recognizing')));
    try {
      const texts = [];
      for (let i = 0; i < files.length; i++) {
        const { data } = await worker.recognize(files[i]);
        texts.push(files.length > 1 ? `--- ${files[i].name} ---\n${data.text}` : data.text);
      }
      const text = texts.join('\n\n').trim();
      return { files: [{ blob: new Blob([text], { type: 'text/plain;charset=utf-8' }), name: `${files.length === 1 ? baseName(files[0].name) : t('file.text')}.txt` }], text };
    } finally { await worker.terminate(); }
  };

  ops.ocrPdf = async ([file], o, p) => {
    p(0.02, t('progress.loadingOcr'));
    const pdf = await openPdfjs(file);
    const n = pdf.numPages;
    let page = 1;
    const worker = await makeOcrWorker(o.ocrLang || 'deu', (a, b, sub) => p((page - 1 + (sub || 0)) / n, `${t('progress.recognizing')} ${page}/${n}`));
    try {
      const out = await PDFDocument.create();
      const texts = [];
      for (page = 1; page <= n; page++) {
        const canvas = await renderPage(pdf, page, 2);
        const { data } = await worker.recognize(canvas, { pdfTitle: file.name }, { pdf: o.output !== 'text', text: true });
        texts.push(data.text);
        if (o.output !== 'text') {
          const one = await PDFDocument.load(new Uint8Array(data.pdf));
          const [pg] = await out.copyPages(one, [0]);
          const orig = (await pdf.getPage(page)).getViewport({ scale: 1 });
          pg.scale(orig.width / pg.getWidth(), orig.height / pg.getHeight());
          out.addPage(pg);
        }
        canvas.width = canvas.height = 0;
      }
      const text = texts.map((x, i) => `--- ${t('file.page')} ${i + 1} ---\n${x}`).join('\n');
      if (o.output === 'text') return { files: [{ blob: new Blob([text], { type: 'text/plain;charset=utf-8' }), name: `${baseName(file.name)}.txt` }], text };
      return { files: [{ blob: pdfBlob(await savePdf(out)), name: `${baseName(file.name)}_OCR.pdf` }], text };
    } finally { await worker.terminate(); }
  };

  // ── Acrobat-style extras: Office export/import, compare, redact, flatten, header/footer … ──
  const OOXML = (body) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${body}`;

  /** Text items of one pdf.js page, in PDF user space. */
  async function pageItems(pdf, i) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const items = [];
    for (const it of tc.items) {
      if (!('str' in it) || !it.str) continue;
      items.push({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || Math.abs(it.transform[0]) || 10 });
    }
    return { page, items };
  }

  /** Groups items into rows (same baseline) and rows into cells (big horizontal gaps). */
  function itemsToRows(items) {
    const list = items.filter((it) => it.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const it of list) {
      const r = rows.find((row) => Math.abs(row.y - it.y) < Math.max(2, it.h * 0.45));
      if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      const cells = [];
      for (const it of r.items) {
        const last = cells[cells.length - 1];
        const gap = last ? it.x - (last.x + last.w) : Infinity;
        if (last && gap < it.h * 0.9) {
          last.s += (gap > it.h * 0.12 && !/\s$/.test(last.s) && !/^\s/.test(it.s) ? ' ' : '') + it.s;
          last.w = Math.max(last.w, it.x + it.w - last.x);
        } else cells.push({ ...it });
      }
      r.cells = cells.map((c) => ({ ...c, s: c.s.replace(/\s+/g, ' ').trim() })).filter((c) => c.s);
    }
    return rows.filter((r) => r.cells.length);
  }

  /** Assigns cells to shared columns (clustered left edges) → array of string rows. */
  function rowsToGrid(rows) {
    const xs = rows.flatMap((r) => r.cells.map((c) => c.x)).sort((a, b) => a - b);
    const cols = [];
    for (const x of xs) {
      const c = cols[cols.length - 1];
      if (c && x - c.max < 10) c.max = x; else cols.push({ min: x, max: x });
    }
    return rows.map((r) => {
      const out = [];
      for (const c of r.cells) {
        let k = cols.findIndex((col) => c.x >= col.min - 0.5 && c.x <= col.max + 0.5);
        if (k < 0) k = 0;
        while (out[k] !== undefined) k++;
        out[k] = c.s;
      }
      return out;
    });
  }

  /** "1.234,50" / "1234.5" / "42" → number; anything else stays text (IDs with leading zeros too). */
  function cellValue(s) {
    const v = String(s).trim();
    if (/^0\d/.test(v)) return v;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(v) || /^-?\d+,\d+$/.test(v)) return parseFloat(v.replace(/\./g, '').replace(',', '.'));
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) return parseFloat(v.replace(/,/g, ''));
    if (/^-?\d+(\.\d+)?$/.test(v) && v.length < 16) return parseFloat(v);
    return v;
  }

  const colName = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

  /** Minimal XLSX writer: [{ name, rows: [[string|number]] }] → Blob. */
  async function buildXlsx(sheets) {
    const zip = new JSZip();
    const strings = [], sIdx = new Map();
    const si = (s) => { if (!sIdx.has(s)) { sIdx.set(s, strings.length); strings.push(s); } return sIdx.get(s); };
    const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const names = new Set();
    sheets.forEach((sh, n) => {
      const widths = [];
      const rowsXml = sh.rows.map((row, r) => {
        const cells = [];
        for (let c = 0; c < row.length; c++) {
          const v = row[c];
          if (v == null || v === '') continue;
          const ref = colName(c) + (r + 1);
          widths[c] = Math.max(widths[c] || 0, String(v).length);
          cells.push(typeof v === 'number' && isFinite(v) ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="s"><v>${si(String(v))}</v></c>`);
        }
        return `<row r="${r + 1}">${cells.join('')}</row>`;
      }).join('');
      const cols = widths.length ? `<cols>${Array.from(widths, (w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(60, Math.max(8, (w || 0) + 2))}" customWidth="1"/>`).join('')}</cols>` : '';
      zip.file(`xl/worksheets/sheet${n + 1}.xml`, OOXML(`<worksheet xmlns="${NS}">${cols}<sheetData>${rowsXml}</sheetData></worksheet>`));
      let name = (sh.name || `Sheet${n + 1}`).replace(/[[\]:*?/\\]/g, ' ').slice(0, 31);
      while (names.has(name)) name = `${name.slice(0, 28)}_${n + 1}`;
      names.add(name);
      sh.safeName = name;
    });
    zip.file('[Content_Types].xml', OOXML(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>${sheets.map((s, n) => `<Override PartName="/xl/worksheets/sheet${n + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`));
    zip.file('_rels/.rels', OOXML(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`));
    zip.file('xl/workbook.xml', OOXML(`<workbook xmlns="${NS}" xmlns:r="${RNS}"><sheets>${sheets.map((s, n) => `<sheet name="${xmlEsc(s.safeName)}" sheetId="${n + 1}" r:id="rId${n + 1}"/>`).join('')}</sheets></workbook>`));
    zip.file('xl/_rels/workbook.xml.rels', OOXML(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, n) => `<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`));
    zip.file('xl/sharedStrings.xml', OOXML(`<sst xmlns="${NS}" count="${strings.length}" uniqueCount="${strings.length}">${strings.map((s) => `<si><t xml:space="preserve">${xmlEsc(s)}</t></si>`).join('')}</sst>`));
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  ops.pdfToExcel = async ([file], o, p) => {
    const pdf = await openPdfjs(file);
    const sheets = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      p((i - 1) / pdf.numPages, `${i}/${pdf.numPages}`);
      const { items } = await pageItems(pdf, i);
      const grid = rowsToGrid(itemsToRows(items)).map((r) => Array.from(r, (v) => (v == null ? '' : cellValue(v))));
      sheets.push({ name: `${t('file.page')} ${i}`, rows: grid });
    }
    if (!sheets.some((s) => s.rows.length)) throw new UserError('err.noTextLayer');
    let out = sheets;
    if (o.sheets === 'one') out = [{ name: baseName(file.name), rows: sheets.flatMap((s, i) => (i ? [[], ...s.rows] : s.rows)) }];
    return { files: [{ blob: await buildXlsx(out), name: `${baseName(file.name)}.xlsx` }], note: t('note.excelLayout') };
  };

  // ── PowerPoint (PPTX) export: one slide per page ──
  const PPT_THEME = OOXML('<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="PDF Simpler"><a:themeElements><a:clrScheme name="PDF Simpler"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F1F1F"/></a:dk2><a:lt2><a:srgbClr val="EEEEEE"/></a:lt2><a:accent1><a:srgbClr val="DD0000"/></a:accent1><a:accent2><a:srgbClr val="FFCC00"/></a:accent2><a:accent3><a:srgbClr val="000000"/></a:accent3><a:accent4><a:srgbClr val="2563EB"/></a:accent4><a:accent5><a:srgbClr val="16A34A"/></a:accent5><a:accent6><a:srgbClr val="7C3AED"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="PDF Simpler"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="PDF Simpler"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>');
  const P_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const EMPTY_TREE = '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>';
  const REL = (items) => OOXML(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([id, type, target]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`).join('')}</Relationships>`);

  async function buildPptx(slides, cx, cy) {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', OOXML(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slides.map((s, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}</Types>`));
    zip.file('_rels/.rels', REL([['rId1', 'officeDocument', 'ppt/presentation.xml']]));
    zip.file('ppt/presentation.xml', OOXML(`<p:presentation ${P_NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((s, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${cx}" cy="${cy}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`));
    zip.file('ppt/_rels/presentation.xml.rels', REL([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'theme', 'theme/theme1.xml'], ...slides.map((s, i) => [`rId${i + 3}`, 'slide', `slides/slide${i + 1}.xml`])]));
    zip.file('ppt/theme/theme1.xml', PPT_THEME);
    zip.file('ppt/slideMasters/slideMaster1.xml', OOXML(`<p:sldMaster ${P_NS}>${EMPTY_TREE}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`));
    zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', REL([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']]));
    zip.file('ppt/slideLayouts/slideLayout1.xml', OOXML(`<p:sldLayout ${P_NS} type="blank" preserve="1">${EMPTY_TREE}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`));
    zip.file('ppt/slideLayouts/_rels/slideLayout1.xml.rels', REL([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]));
    slides.forEach((s, i) => {
      const n = i + 1;
      zip.file(`ppt/media/page${n}.jpeg`, s.jpeg);
      const texts = (s.texts || []).map((tb, k) => `<p:sp><p:nvSpPr><p:cNvPr id="${k + 3}" name="Text ${k + 1}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${tb.x}" y="${tb.y}"/><a:ext cx="${tb.w}" cy="${tb.h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr lang="de-DE" sz="${tb.sz}" dirty="0"><a:noFill/></a:rPr><a:t>${xmlEsc(tb.s)}</a:t></a:r></a:p></p:txBody></p:sp>`).join('');
      zip.file(`ppt/slides/slide${n}.xml`, OOXML(`<p:sld ${P_NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:pic><p:nvPicPr><p:cNvPr id="2" name="Page ${n}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${s.x}" y="${s.y}"/><a:ext cx="${s.w}" cy="${s.h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>${texts}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`));
      zip.file(`ppt/slides/_rels/slide${n}.xml.rels`, REL([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'image', `../media/page${n}.jpeg`]]));
    });
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  }

  ops.pdfToPpt = async ([file], o, p) => {
    const pdf = await openPdfjs(file);
    const EMU = 12700;
    const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
    const cx = Math.round(first.width * EMU), cy = Math.round(first.height * EMU);
    const slides = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      p((i - 1) / pdf.numPages, `${i}/${pdf.numPages}`);
      const canvas = await renderPage(pdf, i, 2);
      const page = await pdf.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const s = Math.min(cx / (vp.width * EMU), cy / (vp.height * EMU));
      const w = Math.round(vp.width * EMU * s), h = Math.round(vp.height * EMU * s);
      const slide = { jpeg: await blobBytes(await canvasToBlob(canvas, 'image/jpeg', 0.88)), x: Math.round((cx - w) / 2), y: Math.round((cy - h) / 2), w, h, texts: [] };
      // invisible text layer: the slide stays searchable and the text can be copied
      const tc = await page.getTextContent();
      for (const it of tc.items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const [x0, y0] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
        const fh = Math.abs(it.transform[3]) || 10;
        slide.texts.push({ s: it.str, x: slide.x + Math.round(x0 * EMU * s), y: slide.y + Math.round((y0 - fh) * EMU * s), w: Math.max(1, Math.round(it.width * EMU * s)), h: Math.max(1, Math.round(fh * EMU * s)), sz: Math.max(100, Math.min(400000, Math.round(fh * s * 100))) });
      }
      slides.push(slide);
      canvas.width = canvas.height = 0;
    }
    return { files: [{ blob: await buildPptx(slides, cx, cy), name: `${baseName(file.name)}.pptx` }], note: t('note.pptLayout') };
  };

  // ── Excel / CSV → PDF ──
  const xmlDoc = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const kids = (el, name) => Array.from(el ? el.children : []).filter((c) => c.localName === name);
  const kid = (el, name) => kids(el, name)[0] || null;
  const desc = (el, name) => (el ? Array.from(el.getElementsByTagNameNS('*', name)) : []);

  function parseCsv(text) {
    const first = text.split(/\r?\n/)[0] || '';
    const delim = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  const resolvePath = (base, target) => {
    if (target.startsWith('/')) return target.slice(1);
    const parts = base.split('/').slice(0, -1);
    for (const seg of target.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); }
    return parts.join('/');
  };
  async function relsOf(zip, partPath) {
    const dir = partPath.split('/').slice(0, -1).join('/');
    const f = zip.file(`${dir ? dir + '/' : ''}_rels/${partPath.split('/').pop()}.rels`);
    const map = {};
    if (!f) return map;
    for (const r of desc(xmlDoc(await f.async('string')), 'Relationship')) map[r.getAttribute('Id')] = resolvePath(partPath, r.getAttribute('Target'));
    return map;
  }

  const excelDate = (serial) => {
    const d = new Date(Math.round((serial - 25569) * 86400000));
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
  };

  async function readXlsx(file) {
    let zip;
    try { zip = await JSZip.loadAsync(await file.arrayBuffer()); } catch (e) { throw new UserError('err.badOffice', { name: file.name }); }
    const wbPath = 'xl/workbook.xml';
    if (!zip.file(wbPath)) throw new UserError('err.badOffice', { name: file.name });
    const rels = await relsOf(zip, wbPath);
    const strings = [];
    if (zip.file('xl/sharedStrings.xml')) {
      for (const s of desc(xmlDoc(await zip.file('xl/sharedStrings.xml').async('string')), 'si')) strings.push(desc(s, 't').map((x) => x.textContent).join(''));
    }
    const dateStyles = new Set();
    if (zip.file('xl/styles.xml')) {
      const st = xmlDoc(await zip.file('xl/styles.xml').async('string'));
      const custom = {};
      for (const f of desc(st, 'numFmt')) custom[f.getAttribute('numFmtId')] = f.getAttribute('formatCode') || '';
      const xfs = kid(desc(st, 'cellXfs')[0], 'xf') ? kids(desc(st, 'cellXfs')[0], 'xf') : [];
      xfs.forEach((xf, i) => {
        const id = parseInt(xf.getAttribute('numFmtId') || '0', 10);
        const code = (custom[id] || '').replace(/"[^"]*"|\[[^\]]*\]/g, '');
        if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || /[dy]/i.test(code)) dateStyles.add(i);
      });
    }
    const sheets = [];
    for (const sh of desc(xmlDoc(await zip.file(wbPath).async('string')), 'sheet')) {
      const rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const path = rels[rid];
      if (!path || !zip.file(path)) continue;
      const doc = xmlDoc(await zip.file(path).async('string'));
      const rows = [];
      for (const r of desc(doc, 'row')) {
        const ri = parseInt(r.getAttribute('r'), 10) - 1;
        const row = rows[ri >= 0 ? ri : rows.length] = [];
        let ci = 0;
        for (const c of kids(r, 'c')) {
          const ref = c.getAttribute('r');
          if (ref) { const letters = ref.replace(/\d+/g, ''); ci = letters.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; }
          const type = c.getAttribute('t');
          const v = kid(c, 'v');
          let val = '';
          if (type === 's' && v) val = strings[parseInt(v.textContent, 10)] || '';
          else if (type === 'inlineStr') val = desc(c, 't').map((x) => x.textContent).join('');
          else if (type === 'b' && v) val = v.textContent === '1' ? 'TRUE' : 'FALSE';
          else if (v) {
            val = v.textContent;
            const num = parseFloat(val);
            if (type !== 'str' && type !== 'e' && isFinite(num)) {
              val = dateStyles.has(parseInt(c.getAttribute('s') || '-1', 10)) && num > 0 && num < 2958466 ? excelDate(num)
                : (Math.round(num * 1e6) / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 6 });
            }
          }
          row[ci++] = val;
        }
      }
      sheets.push({ name: sh.getAttribute('name') || `Sheet${sheets.length + 1}`, rows: Array.from(rows, (r) => Array.from(r || [], (x) => x || '')) });
    }
    return sheets;
  }

  /** Draws spreadsheet tables onto PDF pages (columns shrink to fit; long tables continue on new pages). */
  async function tablesToPdf(sheets, o) {
    const doc = await PDFDocument.create();
    const [font, bold] = await Promise.all([embedUnicodeFont(doc, false), embedUnicodeFont(doc, true)]);
    const safe = (f, s) => { try { f.encodeText(s); return s; } catch (e) { return Array.from(s).map((ch) => { try { f.encodeText(ch); return ch; } catch (_) { return '?'; } }).join(''); } };
    let any = false;
    for (const sh of sheets) {
      const rows = sh.rows.filter((r) => r.some((c) => String(c).trim()));
      if (!rows.length) continue;
      any = true;
      const ncol = Math.max(...rows.map((r) => r.length));
      const base = 9;
      const widths = Array.from({ length: ncol }, (_, c) => Math.min(220, Math.max(18, ...rows.map((r, ri) => { const f = ri === 0 && o.headerRow !== 'no' ? bold : font; return f.widthOfTextAtSize(safe(f, String(r[c] == null ? '' : r[c])), base) + 8; }))));
      const total = widths.reduce((a, b) => a + b, 0);
      const landscape = o.orientation === 'landscape' || (o.orientation !== 'portrait' && total > A4[0] - 60);
      const size = landscape ? [A4[1], A4[0]] : A4;
      const M = 30;
      const scale = Math.min(1, (size[0] - 2 * M) / total);
      const fs = Math.max(4, base * scale);
      const ws = widths.map((w) => w * scale);
      const rh = fs * 1.6;
      let pg = null, y = 0;
      const header = (cont) => {
        pg = doc.addPage(size);
        y = size[1] - M;
        const title = safe(bold, cont ? `${sh.name} (${t('fmt.continued')})` : sh.name);
        pg.drawText(title, { x: M, y: y - 11, size: 11, font: bold, color: rgb(0.1, 0.1, 0.12) });
        y -= 20;
      };
      header(false);
      rows.forEach((r, ri) => {
        if (y - rh < M) header(true);
        let x = M;
        if (ri === 0 && o.headerRow !== 'no') pg.drawRectangle({ x: M, y: y - rh, width: ws.reduce((a, b) => a + b, 0), height: rh, color: rgb(0.94, 0.94, 0.95) });
        for (let c = 0; c < ncol; c++) {
          pg.drawRectangle({ x, y: y - rh, width: ws[c], height: rh, borderColor: rgb(0.75, 0.75, 0.78), borderWidth: 0.4 });
          let s = safe(font, String(r[c] == null ? '' : r[c]));
          const f = ri === 0 && o.headerRow !== 'no' ? bold : font;
          while (s && f.widthOfTextAtSize(s, fs) > ws[c] - 4) s = s.slice(0, -1);
          const numeric = /^-?[\d.,]+%?$/.test(s);
          const tw = f.widthOfTextAtSize(s, fs);
          if (s) pg.drawText(s, { x: numeric ? x + ws[c] - 2 - tw : x + 2, y: y - rh + fs * 0.5, size: fs, font: f, color: rgb(0.1, 0.1, 0.12) });
          x += ws[c];
        }
        y -= rh;
      });
    }
    if (!any) throw new UserError('err.emptyFile');
    return doc;
  }

  ops.excelToPdf = async ([file], o, p) => {
    p(0.1);
    const sheets = /\.(csv|txt)$/i.test(file.name) ? [{ name: baseName(file.name), rows: parseCsv(await file.text()) }] : await readXlsx(file);
    p(0.5);
    const doc = await tablesToPdf(sheets, o);
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}.pdf` }] };
  };

  // ── PowerPoint (PPTX) → PDF ──
  ops.pptToPdf = async ([file], o, p) => {
    let zip;
    try { zip = await JSZip.loadAsync(await file.arrayBuffer()); } catch (e) { throw new UserError('err.badOffice', { name: file.name }); }
    const presPath = 'ppt/presentation.xml';
    if (!zip.file(presPath)) throw new UserError('err.badOffice', { name: file.name });
    const pres = xmlDoc(await zip.file(presPath).async('string'));
    const sz = desc(pres, 'sldSz')[0];
    const EMU = 12700;
    const W = sz ? parseInt(sz.getAttribute('cx'), 10) / EMU : 720, H = sz ? parseInt(sz.getAttribute('cy'), 10) / EMU : 405;
    const presRels = await relsOf(zip, presPath);
    const slidePaths = desc(pres, 'sldId').map((s) => presRels[s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')]).filter((x) => x && zip.file(x));
    if (!slidePaths.length) throw new UserError('err.emptyFile');
    const doc = await PDFDocument.create();
    const [font, bold] = await Promise.all([embedUnicodeFont(doc, false), embedUnicodeFont(doc, true)]);
    const safe = (f, s) => { try { f.encodeText(s); return s; } catch (e) { return Array.from(s).map((ch) => { try { f.encodeText(ch); return ch; } catch (_) { return '?'; } }).join(''); } };
    const xfrmOf = (el) => {
      const holder = kid(el, 'spPr') || kid(el, 'grpSpPr');
      const x = (holder && kid(holder, 'xfrm')) || kid(el, 'xfrm');
      if (!x) return null;
      const off = kid(x, 'off'), ext = kid(x, 'ext');
      if (!off || !ext) return null;
      const r = { x: +off.getAttribute('x'), y: +off.getAttribute('y'), w: +ext.getAttribute('cx'), h: +ext.getAttribute('cy') };
      const ch = kid(x, 'chOff'), che = kid(x, 'chExt');
      if (ch && che) Object.assign(r, { cx: +ch.getAttribute('x'), cy: +ch.getAttribute('y'), cw: +che.getAttribute('cx') || 1, chh: +che.getAttribute('cy') || 1 });
      return r;
    };
    const phKey = (el) => { const ph = desc(el, 'ph')[0]; return ph ? { type: ph.getAttribute('type') || 'body', idx: ph.getAttribute('idx') } : null; };
    async function placeholders(path) {
      const map = { byIdx: {}, byType: {} };
      if (!path || !zip.file(path)) return map;
      for (const sp of desc(xmlDoc(await zip.file(path).async('string')), 'sp')) {
        const k = phKey(sp), xf = xfrmOf(sp);
        if (!k || !xf) continue;
        if (k.idx != null) map.byIdx[k.idx] = xf;
        if (!map.byType[k.type]) map.byType[k.type] = xf;
      }
      return map;
    }
    const colorOf = (rPr) => {
      const c = rPr && desc(rPr, 'srgbClr')[0];
      return c ? hexToRgb('#' + c.getAttribute('val')) : rgb(0.1, 0.1, 0.12);
    };
    for (let si = 0; si < slidePaths.length; si++) {
      p(si / slidePaths.length, `${si + 1}/${slidePaths.length}`);
      const path = slidePaths[si];
      const sx = xmlDoc(await zip.file(path).async('string'));
      const rels = await relsOf(zip, path);
      const layoutPath = Object.values(rels).find((x) => /slideLayouts\//.test(x));
      const layout = await placeholders(layoutPath);
      const masterPath = layoutPath ? Object.values(await relsOf(zip, layoutPath)).find((x) => /slideMasters\//.test(x)) : null;
      const master = await placeholders(masterPath);
      const pg = doc.addPage([W, H]);
      const bg = desc(desc(sx, 'bg')[0], 'srgbClr')[0];
      if (bg) pg.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hexToRgb('#' + bg.getAttribute('val')) });
      const walk = async (tree, tf) => {
        for (const el of Array.from(tree.children)) {
          const name = el.localName;
          if (name === 'grpSp') {
            const g = xfrmOf(el);
            const inner = g && g.cw ? (r) => tf({ x: g.x + (r.x - g.cx) * g.w / g.cw, y: g.y + (r.y - g.cy) * g.h / g.chh, w: r.w * g.w / g.cw, h: r.h * g.h / g.chh }) : tf;
            await walk(el, inner);
            continue;
          }
          if (!['sp', 'pic', 'graphicFrame', 'cxnSp'].includes(name)) continue;
          let xf = xfrmOf(el);
          const ph = phKey(el);
          if (!xf && ph) xf = (ph.idx != null && (layout.byIdx[ph.idx] || master.byIdx[ph.idx])) || layout.byType[ph.type] || master.byType[ph.type] || (ph.type === 'title' || ph.type === 'ctrTitle' ? master.byType.title : master.byType.body);
          if (!xf) continue;
          const r = tf(xf);
          const box = { x: r.x / EMU, y: H - (r.y + r.h) / EMU, w: r.w / EMU, h: r.h / EMU };
          if (name === 'pic') {
            const blip = desc(el, 'blip')[0];
            const target = blip && rels[blip.getAttribute('r:embed') || blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed')];
            if (target && zip.file(target)) {
              const bytes = await zip.file(target).async('uint8array');
              try {
                const img = /\.png$/i.test(target) ? await doc.embedPng(bytes) : /\.jpe?g$/i.test(target) ? await doc.embedJpg(bytes) : null;
                if (img) pg.drawImage(img, { x: box.x, y: box.y, width: box.w, height: box.h });
              } catch (e) { /* unsupported image */ }
            }
            continue;
          }
          if (name === 'sp') {
            const fill = kid(kid(el, 'spPr'), 'solidFill');
            const fc = fill && desc(fill, 'srgbClr')[0];
            if (fc) pg.drawRectangle({ ...box, color: hexToRgb('#' + fc.getAttribute('val')) });
          }
          if (name === 'graphicFrame') {
            const tbl = desc(el, 'tbl')[0];
            if (!tbl) continue;
            const trs = desc(tbl, 'tr');
            const ncol = Math.max(1, ...trs.map((tr) => kids(tr, 'tc').length));
            const rh = box.h / Math.max(1, trs.length), cw = box.w / ncol;
            const fs = Math.max(5, Math.min(14, rh * 0.45));
            trs.forEach((tr, ri) => kids(tr, 'tc').forEach((tc, ci) => {
              const cx = box.x + ci * cw, cy = box.y + box.h - (ri + 1) * rh;
              pg.drawRectangle({ x: cx, y: cy, width: cw, height: rh, borderColor: rgb(0.6, 0.6, 0.65), borderWidth: 0.5 });
              let s = safe(font, desc(tc, 't').map((x) => x.textContent).join(' '));
              while (s && font.widthOfTextAtSize(s, fs) > cw - 6) s = s.slice(0, -1);
              if (s) pg.drawText(s, { x: cx + 3, y: cy + rh / 2 - fs * 0.35, size: fs, font, color: rgb(0.1, 0.1, 0.12) });
            }));
            continue;
          }
          const body = kid(el, 'txBody');
          if (!body) continue;
          const isTitle = ph && (ph.type === 'title' || ph.type === 'ctrTitle');
          const paras = kids(body, 'p').map((pEl) => {
            const runs = [...kids(pEl, 'r'), ...kids(pEl, 'fld')];
            const text = runs.map((rn) => desc(rn, 't').map((x) => x.textContent).join('')).join('');
            const rPr = runs.map((rn) => kid(rn, 'rPr')).find(Boolean) || kid(kid(pEl, 'pPr'), 'defRPr');
            const pPr = kid(pEl, 'pPr');
            const lvl = parseInt((pPr && pPr.getAttribute('lvl')) || '0', 10);
            const algn = pPr && pPr.getAttribute('algn');
            const szAttr = rPr && rPr.getAttribute('sz');
            return { text, lvl, algn, size: szAttr ? parseInt(szAttr, 10) / 100 : isTitle ? 36 : ph ? 22 : 18, bold: isTitle || (rPr && rPr.getAttribute('b') === '1'), color: colorOf(rPr), bullet: ph && !isTitle && ph.type !== 'subTitle' && !desc(pPr, 'buNone').length };
          });
          const autofit = desc(body, 'normAutofit')[0];
          const fscale = autofit && autofit.getAttribute('fontScale') ? parseInt(autofit.getAttribute('fontScale'), 10) / 100000 : 1;
          const lines = [];
          for (const para of paras) {
            const f = para.bold ? bold : font;
            const s = Math.max(5, para.size * fscale);
            const indent = para.lvl * s * 1.2 + (para.bullet && para.text ? s * 1.1 : 0);
            const words = safe(f, para.text).split(/(\s+)/);
            let line = '';
            const push = (txt, first) => lines.push({ txt, f, s, indent, bullet: first && para.bullet && para.text, algn: para.algn, color: para.color, lvl: para.lvl });
            let first = true;
            for (const wd of words) {
              if (f.widthOfTextAtSize(line + wd, s) <= box.w - indent - 8 || !line.trim()) line += wd;
              else { push(line.trimEnd(), first); first = false; line = wd.trimStart(); }
            }
            push(line.trimEnd(), first);
          }
          const totalH = lines.reduce((a, l) => a + l.s * 1.2, 0);
          const anchor = (kid(body, 'bodyPr') && kid(body, 'bodyPr').getAttribute('anchor')) || (isTitle ? 'ctr' : 't');
          let y = box.y + box.h - 4 - (anchor === 'ctr' ? Math.max(0, (box.h - 8 - totalH) / 2) : anchor === 'b' ? Math.max(0, box.h - 8 - totalH) : 0);
          for (const l of lines) {
            y -= l.s * 1.2;
            if (y < box.y - l.s * 2) break;
            const tw = l.f.widthOfTextAtSize(l.txt, l.s);
            const x = l.algn === 'ctr' ? box.x + (box.w - tw) / 2 : l.algn === 'r' ? box.x + box.w - 4 - tw : box.x + 4 + l.indent;
            if (l.bullet) pg.drawText('•', { x: box.x + 4 + l.lvl * l.s * 1.2, y: y + l.s * 0.2, size: l.s, font, color: l.color });
            if (l.txt) pg.drawText(l.txt, { x, y: y + l.s * 0.2, size: l.s, font: l.f, color: l.color });
          }
        }
      };
      const tree = desc(sx, 'spTree')[0];
      if (tree) await walk(tree, (r) => r);
    }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}.pdf` }], note: t('note.pptImport') };
  };

  // ── HTML file → PDF ──
  ops.htmlToPdf = async ([file], o, p) => {
    p(0.1);
    const html = await file.text();
    const dom = new DOMParser().parseFromString(html, 'text/html');
    dom.querySelectorAll('script,style,noscript,template,svg,nav,iframe').forEach((n) => n.remove());
    const doc = await PDFDocument.create();
    const w = await writerFor(doc);
    const title = (dom.querySelector('title') || {}).textContent;
    if (title && title.trim()) w.text(title.trim(), { size: 20, bold: true, gapAfter: 10 });
    const HS = { H1: 22, H2: 18, H3: 15, H4: 13, H5: 12, H6: 11 };
    const BLOCK = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'ASIDE', 'BLOCKQUOTE', 'PRE', 'FIGURE', 'FIGCAPTION', 'ADDRESS', 'DL', 'DT', 'DD', 'FORM', 'FIELDSET']);
    const walk = async (el, depth) => {
      for (const node of el.childNodes) {
        if (node.nodeType === 3) { const s = node.textContent.replace(/\s+/g, ' ').trim(); if (s) w.text(s, { size: 11, gapAfter: 4 }); continue; }
        if (node.nodeType !== 1) continue;
        const tag = node.tagName;
        if (HS[tag]) w.text(node.textContent.replace(/\s+/g, ' ').trim(), { size: HS[tag], bold: true, gapBefore: 10, gapAfter: 6 });
        else if (tag === 'IMG') {
          const m = /^data:image\/(png|jpe?g);base64,(.*)$/.exec(node.getAttribute('src') || '');
          if (m) { try { const b = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)); w.image(m[1] === 'png' ? await doc.embedPng(b) : await doc.embedJpg(b)); } catch (e) { /* skip */ } }
        } else if (tag === 'UL' || tag === 'OL') {
          let n = 1;
          for (const li of node.children) {
            const own = Array.from(li.childNodes).filter((c) => !(c.tagName === 'UL' || c.tagName === 'OL')).map((c) => c.textContent).join('').replace(/\s+/g, ' ').trim();
            if (own) w.text(`${tag === 'OL' ? n++ + '.' : '•'} ${own}`, { size: 11, indent: 14 + depth * 14, gapAfter: 2 });
            for (const sub of li.children) if (sub.tagName === 'UL' || sub.tagName === 'OL') await walk({ childNodes: [sub] }, depth + 1);
          }
          w.y -= 4;
        } else if (tag === 'TABLE') {
          for (const tr of node.querySelectorAll('tr')) w.text(Array.from(tr.children).map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join('   |   '), { size: 10, gapAfter: 2 });
          w.y -= 6;
        } else if (tag === 'PRE') w.text(node.textContent, { size: 9, gapAfter: 6 });
        else if (tag === 'BR' || tag === 'HR') w.y -= 6;
        else if (BLOCK.has(tag) || tag === 'BODY' || node.querySelector('p,div,h1,h2,h3,h4,ul,ol,table,img')) await walk(node, depth);
        else { const s = node.textContent.replace(/\s+/g, ' ').trim(); if (s) w.text(s, { size: 11, bold: tag === 'STRONG' || tag === 'B', gapAfter: 4 }); }
      }
    };
    await walk(dom.body, 0);
    if (!w.page) throw new UserError('err.emptyFile');
    w.finish();
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}.pdf` }], note: t('note.htmlLayout') };
  };

  // ── Flatten (forms and annotations become part of the page) ──
  ops.flatten = async ([file], o, p) => {
    if (o.mode === 'raster') {
      const pdf = await openPdfjs(file);
      const out = await PDFDocument.create();
      const S = (parseInt(o.dpi, 10) || 200) / 72;
      for (let i = 1; i <= pdf.numPages; i++) {
        p((i - 1) / pdf.numPages, `${i}/${pdf.numPages}`);
        const c = await renderPage(pdf, i, S);
        const img = await out.embedJpg(await blobBytes(await canvasToBlob(c, 'image/jpeg', 0.9)));
        const pg = out.addPage([c.width / S, c.height / S]);
        pg.drawImage(img, { x: 0, y: 0, width: c.width / S, height: c.height / S });
        c.width = c.height = 0;
      }
      return { files: [{ blob: pdfBlob(await savePdf(out)), name: `${baseName(file.name)}_${t('file.flattened')}.pdf` }] };
    }
    const doc = await loadPdf(file);
    let fields = 0;
    try {
      const form = doc.getForm();
      fields = form.getFields().length;
      if (fields) { try { form.updateFieldAppearances(await embedUnicodeFont(doc, false)); } catch (e) { /* keep existing appearances */ } form.flatten(); }
    } catch (e) { /* no form */ }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.flattened')}.pdf` }], note: fields ? null : t('note.noFormFields') };
  };

  // ── Insert pages of a second PDF (or images) after page N ──
  ops.insertPages = async (files, o, p) => {
    if (files.length < 2) throw new UserError('err.needTwo');
    const doc = await loadPdf(files[0]);
    let at = Math.max(0, Math.min(doc.getPageCount(), parseInt(o.after, 10) || 0));
    for (let i = 1; i < files.length; i++) {
      p(i / files.length, files[i].name);
      if (isPdf(files[i])) {
        const src = await loadPdf(files[i]);
        const pages = await doc.copyPages(src, src.getPageIndices());
        for (const pg of pages) doc.insertPage(at++, pg);
      } else {
        const img = await embedImageFile(doc, files[i]);
        const size = img.width > img.height ? [A4[1], A4[0]] : A4;
        const s = Math.min((size[0] - 40) / img.width, (size[1] - 40) / img.height, 1);
        const pg = doc.insertPage(at++, size);
        pg.drawImage(img, { x: (size[0] - img.width * s) / 2, y: (size[1] - img.height * s) / 2, width: img.width * s, height: img.height * s });
      }
    }
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(files[0].name)}_${t('file.combined')}.pdf` }] };
  };

  // ── Header & footer / Bates numbering ──
  function stampText(pg, txt, slot, font, size, color, margin) {
    const { width, height, x: bx, y: by } = pg.getCropBox();
    const w = font.widthOfTextAtSize(txt, size);
    const [v, h] = slot;
    const x = bx + (h === 'left' ? margin : h === 'right' ? width - margin - w : (width - w) / 2);
    const y = by + (v === 'top' ? height - margin - size : margin);
    const rot = pg.getRotation().angle;
    if (rot) {
      const cx = bx + width / 2, cy = by + height / 2, rad = (rot * Math.PI) / 180, dx = x - cx, dy = y - cy;
      pg.drawText(txt, { x: cx + dx * Math.cos(rad) - dy * Math.sin(rad), y: cy + dx * Math.sin(rad) + dy * Math.cos(rad), size, font, color, rotate: degrees(rot) });
    } else pg.drawText(txt, { x, y, size, font, color });
  }
  const fontSafe = (font, s) => { try { font.encodeText(s); return s; } catch (e) { return Array.from(s).map((ch) => { try { font.encodeText(ch); return ch; } catch (_) { return '?'; } }).join(''); } };

  ops.headerFooter = async ([file], o) => {
    const doc = await loadPdf(file);
    const font = await embedUnicodeFont(doc, false);
    const size = Math.max(5, Math.min(36, parseInt(o.fontSize, 10) || 9));
    const margin = Math.max(2, parseFloat(o.margin) || 10) * MM;
    const color = hexToRgb(o.color || '#333333');
    const pages = doc.getPages();
    const idx = new Set(parseRanges(o.pages, pages.length));
    const date = new Date().toLocaleDateString(I18N.lang || 'de');
    const slots = { headerLeft: ['top', 'left'], headerCenter: ['top', 'center'], headerRight: ['top', 'right'], footerLeft: ['bottom', 'left'], footerCenter: ['bottom', 'center'], footerRight: ['bottom', 'right'] };
    if (!Object.keys(slots).some((k) => (o[k] || '').trim())) throw new UserError('err.enterText');
    pages.forEach((pg, i) => {
      if (!idx.has(i)) return;
      for (const [k, slot] of Object.entries(slots)) {
        const raw = (o[k] || '').trim();
        if (!raw) continue;
        const txt = raw.replace(/\{page\}/g, String(i + 1)).replace(/\{pages\}/g, String(pages.length)).replace(/\{date\}/g, date).replace(/\{file\}/g, baseName(file.name));
        stampText(pg, fontSafe(font, txt), slot, font, size, color, margin);
      }
    });
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.stamped')}.pdf` }] };
  };

  ops.bates = async (files, o, p) => {
    let n = Math.max(0, parseInt(o.start, 10) || 1);
    const digits = Math.max(1, Math.min(12, parseInt(o.digits, 10) || 6));
    const size = Math.max(5, Math.min(36, parseInt(o.fontSize, 10) || 9));
    const slot = (o.position || 'bottom-right').split('-');
    const out = [];
    for (let fi = 0; fi < files.length; fi++) {
      p(fi / files.length, files[fi].name);
      const doc = await loadPdf(files[fi]);
      const font = await embedUnicodeFont(doc, false);
      const first = n;
      for (const pg of doc.getPages()) {
        const label = fontSafe(font, `${o.prefix || ''}${String(n++).padStart(digits, '0')}${o.suffix || ''}`);
        stampText(pg, label, slot, font, size, rgb(0.1, 0.1, 0.12), 10 * MM);
      }
      out.push({ blob: pdfBlob(await savePdf(doc)), name: `${baseName(files[fi].name)}_${o.prefix || ''}${String(first).padStart(digits, '0')}.pdf` });
    }
    if (out.length === 1) return { files: out };
    const label = (k) => `${o.prefix || ''}${String(k).padStart(digits, '0')}${o.suffix || ''}`;
    return { files: [await zipFiles(out, `${t('file.bates')}.zip`)], note: t('note.batesRange', { from: label(Math.max(0, parseInt(o.start, 10) || 1)), to: label(n - 1) }) };
  };

  // ── Rasterising helpers (grayscale, scan, redaction) ──
  function filterCanvas(c, mode) {
    if (mode === 'color') return c;
    const ctx = c.getContext('2d');
    const im = ctx.getImageData(0, 0, c.width, c.height);
    const d = im.data;
    let lo = 255, hi = 0;
    if (mode === 'bw' || mode === 'document') {
      const hist = new Uint32Array(256);
      for (let i = 0; i < d.length; i += 4) hist[(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0]++;
      const total = d.length / 4;
      let acc = 0;
      for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > total * 0.02) { lo = v; break; } }
      acc = 0;
      for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > total * 0.3) { hi = v; break; } }
      if (hi - lo < 30) { lo = 0; hi = 255; }
    }
    for (let i = 0; i < d.length; i += 4) {
      let g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      if (mode === 'document') g = Math.max(0, Math.min(255, ((g - lo) * 255) / (hi - lo)));
      if (mode === 'bw') g = (g - lo) / (hi - lo) > 0.55 ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = g;
    }
    ctx.putImageData(im, 0, 0);
    return c;
  }

  ops.grayscale = async ([file], o, p) => {
    const pdf = await openPdfjs(file);
    const out = await PDFDocument.create();
    const S = (parseInt(o.dpi, 10) || 150) / 72;
    for (let i = 1; i <= pdf.numPages; i++) {
      p((i - 1) / pdf.numPages, `${i}/${pdf.numPages}`);
      const c = filterCanvas(await renderPage(pdf, i, S), 'gray');
      const img = await out.embedJpg(await blobBytes(await canvasToBlob(c, 'image/jpeg', 0.85)));
      const pg = out.addPage([c.width / S, c.height / S]);
      pg.drawImage(img, { x: 0, y: 0, width: c.width / S, height: c.height / S });
      c.width = c.height = 0;
    }
    return { files: [{ blob: pdfBlob(await savePdf(out)), name: `${baseName(file.name)}_${t('file.grayscale')}.pdf` }], note: t('note.rasterized') };
  };

  ops.scanToPdf = async (files, o, p) => {
    const out = await PDFDocument.create();
    for (let i = 0; i < files.length; i++) {
      p(i / files.length, files[i].name);
      const img = await loadImage(files[i]);
      const s = Math.min(1, 2480 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = filterCanvas(imageToCanvas(img, img.naturalWidth * s, img.naturalHeight * s, '#fff'), o.filter || 'document');
      const em = await out.embedJpg(await blobBytes(await canvasToBlob(c, 'image/jpeg', o.filter === 'bw' ? 0.7 : 0.82)));
      let size = A4.slice();
      if (c.width > c.height) size = [size[1], size[0]];
      if (o.pageSize === 'fit') size = [c.width * 0.36, c.height * 0.36];
      const sc = Math.min(size[0] / em.width, size[1] / em.height);
      const pg = out.addPage(size);
      pg.drawImage(em, { x: (size[0] - em.width * sc) / 2, y: (size[1] - em.height * sc) / 2, width: em.width * sc, height: em.height * sc });
      c.width = c.height = 0;
      await tick();
    }
    return { files: [{ blob: pdfBlob(await savePdf(out)), name: `${files.length === 1 ? baseName(files[0].name) : t('file.scan')}.pdf` }] };
  };

  // ── Redact by search term / pattern ──
  const REDACT_PATTERNS = {
    emails: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    phones: /(?:\+|\b00)\d[\d ()/-]{6,}\d|\b0\d{2,5}[ /-]?\d[\d -]{4,}\d\b/g,
    ibans: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}\b/g,
  };

  /** Finds matches on one page; returns rectangles in PDF user space. */
  function findOnPage(items, regexes) {
    let text = '';
    const map = [];
    let prev = null;
    for (const it of items) {
      if (prev && (Math.abs(prev.y - it.y) > it.h * 0.5 || it.x - (prev.x + prev.w) > it.h * 0.15) && !/\s$/.test(text)) { text += ' '; map.push(null); }
      for (let k = 0; k < it.s.length; k++) { text += it.s[k]; map.push({ it, k }); }
      prev = it;
    }
    const rects = [];
    for (const re of regexes) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        if (!m[0]) { re.lastIndex++; continue; }
        const byItem = new Map();
        for (let i = m.index; i < m.index + m[0].length; i++) {
          const e = map[i];
          if (!e) continue;
          const r = byItem.get(e.it) || { a: e.k, b: e.k };
          r.a = Math.min(r.a, e.k); r.b = Math.max(r.b, e.k);
          byItem.set(e.it, r);
        }
        for (const [it, r] of byItem) {
          const cw = it.w / Math.max(1, it.s.length);
          rects.push({ x: it.x + r.a * cw - 1, y: it.y - it.h * 0.25, w: (r.b - r.a + 1) * cw + 2, h: it.h * 1.2 });
        }
      }
    }
    return rects;
  }

  ops.redact = async ([file], o, p) => {
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const terms = (o.terms || '').split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
    const flags = o.caseSensitive === 'yes' ? 'g' : 'gi';
    const regexes = terms.map((s) => new RegExp(esc(s).replace(/\s+/g, '\\s*'), flags));
    for (const k of Object.keys(REDACT_PATTERNS)) if (o[k] === 'yes') regexes.push(new RegExp(REDACT_PATTERNS[k].source, 'g'));
    if (!regexes.length) throw new UserError('err.enterTerms');
    const pdf = await openPdfjs(file);
    const doc = await loadPdf(file);
    let count = 0, pagesHit = 0;
    const S = 2.5;
    for (let i = 1; i <= pdf.numPages; i++) {
      p((i - 1) / pdf.numPages, `${i}/${pdf.numPages}`);
      const { page, items } = await pageItems(pdf, i);
      const rects = findOnPage(items, regexes);
      if (!rects.length) continue;
      count += rects.length; pagesHit++;
      const canvas = await renderPage(pdf, i, S);
      const vp = page.getViewport({ scale: S });
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000';
      for (const r of rects) {
        const [x1, y1, x2, y2] = vp.convertToViewportRectangle([r.x, r.y, r.x + r.w, r.y + r.h]);
        ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      }
      const jpg = await doc.embedJpg(await blobBytes(await canvasToBlob(canvas, 'image/jpeg', 0.9)));
      const W = canvas.width / S, H = canvas.height / S;
      const np = doc.insertPage(i - 1, [W, H]);
      np.drawImage(jpg, { x: 0, y: 0, width: W, height: H });
      doc.removePage(i);
      canvas.width = canvas.height = 0;
    }
    if (!count) throw new UserError('err.noMatches');
    doc.setTitle(baseName(file.name));
    return { files: [{ blob: pdfBlob(await savePdf(doc)), name: `${baseName(file.name)}_${t('file.redacted')}.pdf` }], note: t('note.redacted', { n: count, pages: pagesHit }) };
  };

  // ── Compare two PDFs ──
  async function docWords(file) {
    const pdf = await openPdfjs(file);
    const lines = [], sizes = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const { page, items } = await pageItems(pdf, i);
      const vp = page.getViewport({ scale: 1 });
      sizes.push([vp.width, vp.height]);
      const rows = [];
      for (const it of items.sort((a, b) => b.y - a.y || a.x - b.x)) {
        const r = rows.find((row) => Math.abs(row.y - it.y) < Math.max(2, it.h * 0.45));
        if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) {
        const words = [];
        for (const it of r.items.sort((a, b) => a.x - b.x)) {
          const cw = it.w / Math.max(1, it.s.length);
          let off = 0;
          for (const tok of it.s.split(/(\s+)/)) {
            if (tok && !/^\s+$/.test(tok)) words.push({ t: tok, page: i - 1, x: it.x + off * cw, y: it.y, w: tok.length * cw, h: it.h });
            off += tok.length;
          }
        }
        if (words.length) lines.push({ key: words.map((w) => w.t).join(' '), words });
      }
    }
    return { lines, sizes, count: pdf.numPages };
  }

  /** Myers-free LCS diff on short sequences (DP); returns [['=',a,b] | ['-',a] | ['+',b]]. */
  function lcsDiff(A, B, eq) {
    const n = A.length, m = B.length;
    if (n * m > 4e6) return [...A.map((a) => ['-', a]), ...B.map((b) => ['+', b])];
    const dp = new Uint32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * (m + 1) + j] = eq(A[i], B[j]) ? dp[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (eq(A[i], B[j])) { out.push(['=', A[i++], B[j++]]); } else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) out.push(['-', A[i++]]); else out.push(['+', B[j++]]);
    }
    while (i < n) out.push(['-', A[i++]]);
    while (j < m) out.push(['+', B[j++]]);
    return out;
  }

  /** Line-level diff (anchored on unique equal lines), then word-level inside changed blocks. */
  function diffDocs(A, B) {
    let lines = lcsDiff(A.lines, B.lines, (x, y) => x.key === y.key);
    const removed = [], added = [];
    let i = 0;
    while (i < lines.length) {
      if (lines[i][0] === '=') { i++; continue; }
      const del = [], ins = [];
      while (i < lines.length && lines[i][0] !== '=') { (lines[i][0] === '-' ? del : ins).push(lines[i][1]); i++; }
      const words = lcsDiff(del.flatMap((l) => l.words), ins.flatMap((l) => l.words), (x, y) => x.t === y.t);
      for (const w of words) { if (w[0] === '-') removed.push(w[1]); else if (w[0] === '+') added.push(w[1]); }
    }
    return { removed, added };
  }

  ops.compare = async (files, o, p) => {
    if (files.length !== 2) throw new UserError('err.needExactlyTwo');
    p(0.05, files[0].name);
    const A = await docWords(files[0]);
    p(0.3, files[1].name);
    const B = await docWords(files[1]);
    if (!A.lines.length && !B.lines.length) throw new UserError('err.noTextLayer');
    p(0.5, t('progress.comparing'));
    const { removed, added } = diffDocs(A, B);
    const out = await PDFDocument.create();
    const [font, bold] = await Promise.all([embedUnicodeFont(out, false), embedUnicodeFont(out, true)]);
    // summary page
    const w = new TextWriter(out, { regular: font, bold }, { pageSize: A4, margin: 50 });
    w.text(t('cmp.title'), { size: 20, bold: true, gapAfter: 10 });
    w.text(`${t('cmp.original')}: ${files[0].name} (${A.count} ${t('cmp.pages')})`, { size: 10 });
    w.text(`${t('cmp.changed')}: ${files[1].name} (${B.count} ${t('cmp.pages')})`, { size: 10, gapAfter: 10 });
    w.text(removed.length || added.length ? t('cmp.summary', { removed: removed.length, added: added.length }) : t('cmp.identical'), { size: 13, bold: true, gapAfter: 8 });
    w.text(t('cmp.legend'), { size: 9, gapAfter: 10, color: rgb(0.35, 0.35, 0.4) });
    const groups = [];
    const pushGroup = (kind, list) => {
      for (const wd of list) {
        const g = groups[groups.length - 1];
        if (g && g.kind === kind && g.page === wd.page && Math.abs(g.y - wd.y) < wd.h * 2) { g.words.push(wd.t); g.y = wd.y; } else groups.push({ kind, page: wd.page, y: wd.y, words: [wd.t] });
      }
    };
    pushGroup('-', removed); pushGroup('+', added);
    groups.sort((a, b) => a.page - b.page || b.y - a.y || (a.kind === '-' ? -1 : 1));
    for (const g of groups.slice(0, 300)) {
      w.text(`${g.kind === '-' ? '−' : '+'} ${t('file.page')} ${g.page + 1}: ${g.words.join(' ').slice(0, 300)}`, { size: 9, gapAfter: 2, color: g.kind === '-' ? rgb(0.75, 0.05, 0.05) : rgb(0.05, 0.5, 0.15) });
    }
    if (groups.length > 300) w.text(t('cmp.more', { n: groups.length - 300 }), { size: 9 });
    w.finish();
    // side-by-side pages with highlights
    p(0.7, t('progress.comparing'));
    const srcA = await loadPdf(files[0]), srcB = await loadPdf(files[1]);
    const n = Math.max(A.count, B.count);
    const GAP = 24, HEAD = 26;
    for (let i = 0; i < n; i++) {
      const ea = i < A.count ? await out.embedPage(srcA.getPage(i)) : null;
      const eb = i < B.count ? await out.embedPage(srcB.getPage(i)) : null;
      const [wa, ha] = ea ? [ea.width, ea.height] : [0, 0];
      const [wb, hb] = eb ? [eb.width, eb.height] : [0, 0];
      const W = (wa || wb) + (wb || wa) + GAP * 3, H = Math.max(ha, hb) + HEAD + GAP * 2;
      const pg = out.addPage([W, H]);
      const top = H - HEAD - GAP;
      const label = (txt, x) => pg.drawText(fontSafe(bold, txt), { x, y: H - GAP - 8, size: 10, font: bold, color: rgb(0.2, 0.2, 0.25) });
      const xa = GAP, xb = GAP * 2 + (wa || wb);
      label(`${t('cmp.original')} – ${t('file.page')} ${i + 1}`, xa);
      label(`${t('cmp.changed')} – ${t('file.page')} ${i + 1}`, xb);
      if (ea) { pg.drawPage(ea, { x: xa, y: top - ha }); pg.drawRectangle({ x: xa, y: top - ha, width: wa, height: ha, borderColor: rgb(0.8, 0.8, 0.82), borderWidth: 0.6 }); }
      if (eb) { pg.drawPage(eb, { x: xb, y: top - hb }); pg.drawRectangle({ x: xb, y: top - hb, width: wb, height: hb, borderColor: rgb(0.8, 0.8, 0.82), borderWidth: 0.6 }); }
      const box = srcA.getPageCount() > i ? srcA.getPage(i).getMediaBox() : { x: 0, y: 0 };
      const boxB = srcB.getPageCount() > i ? srcB.getPage(i).getMediaBox() : { x: 0, y: 0 };
      for (const wd of removed) if (wd.page === i) pg.drawRectangle({ x: xa + wd.x - box.x, y: top - ha + wd.y - box.y - wd.h * 0.25, width: wd.w, height: wd.h * 1.2, color: rgb(1, 0.2, 0.2), opacity: 0.35 });
      for (const wd of added) if (wd.page === i) pg.drawRectangle({ x: xb + wd.x - boxB.x, y: top - hb + wd.y - boxB.y - wd.h * 0.25, width: wd.w, height: wd.h * 1.2, color: rgb(0.1, 0.8, 0.3), opacity: 0.35 });
    }
    return {
      files: [{ blob: pdfBlob(await savePdf(out)), name: `${t('file.comparison')}_${baseName(files[0].name)}.pdf` }],
      note: removed.length || added.length ? t('cmp.summary', { removed: removed.length, added: added.length }) : t('cmp.identical'),
    };
  };

  // ── Image tools ─────────────────────────────────────────────────
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  async function processImages(files, p, fn) {
    const out = [];
    for (let i = 0; i < files.length; i++) {
      p(i / files.length, files[i].name);
      const img = await loadImage(files[i]);
      out.push(await fn(img, files[i]));
      await tick();
    }
    return { files: out };
  }

  ops.compressImage = (files, o, p) => processImages(files, p, async (img, f) => {
    const maxW = parseInt(o.maxWidth, 10) || 0;
    const s = maxW && img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    const type = o.format === 'webp' ? 'image/webp' : 'image/jpeg';
    const c = imageToCanvas(img, img.naturalWidth * s, img.naturalHeight * s, type === 'image/jpeg' ? '#fff' : null);
    let blob = await canvasToBlob(c, type, (parseInt(o.quality, 10) || 70) / 100);
    if (blob.size >= f.size && s === 1 && type === (f.type === 'image/jpg' ? 'image/jpeg' : f.type)) blob = f; // never make it bigger
    return { blob, name: `${baseName(f.name)}_${t('file.compressed')}.${EXT[blob.type] || EXT[type]}` };
  });

  ops.convertImage = (files, o, p) => processImages(files, p, async (img, f) => {
    const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[o.format] || 'image/png';
    const c = imageToCanvas(img, 0, 0, type === 'image/jpeg' ? '#fff' : null);
    return { blob: await canvasToBlob(c, type, 0.92), name: `${baseName(f.name)}.${EXT[type]}` };
  });

  ops.resizeImage = (files, o, p) => processImages(files, p, async (img, f) => {
    let w, h;
    if (o.mode === 'percent') {
      const s = Math.max(1, parseInt(o.percent, 10) || 50) / 100;
      w = img.naturalWidth * s; h = img.naturalHeight * s;
    } else {
      w = parseInt(o.width, 10) || 0; h = parseInt(o.height, 10) || 0;
      if (!w && !h) throw new UserError('err.enterSize');
      if (o.keepRatio !== 'no') {
        const r = img.naturalWidth / img.naturalHeight;
        if (w && h) { if (w / h > r) w = h * r; else h = w / r; }
        else if (w) h = w / r; else w = h * r;
      } else { w = w || img.naturalWidth; h = h || img.naturalHeight; }
    }
    const type = /png|webp/.test(f.type) ? f.type : 'image/jpeg';
    const c = imageToCanvas(img, w, h, type === 'image/jpeg' ? '#fff' : null);
    return { blob: await canvasToBlob(c, type, 0.92), name: `${baseName(f.name)}_${Math.round(w)}x${Math.round(h)}.${EXT[type]}` };
  });

  window.Engine = { ops, UserError, openPdfjs, renderPage, zipFiles, bytesOf, isPdf, isImage, textToPng, canvasToBlob, blobBytes, VENDOR };
})();
