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
