/* PDF Simpler – shared helpers for the document apps (rechnung., lebenslauf.):
 * Unicode fonts, text wrapping, PDF/A metadata, preview with pdf.js, downloads, local storage.
 * Everything runs in the browser; nothing is uploaded.
 */
(function (root) {
  'use strict';
  const VENDOR = '/vendor/';
  const MM = 72 / 25.4;
  const A4 = [595.28, 841.89];

  // ── fonts ────────────────────────────────────────────────────────
  const fontFiles = {
    sans: 'fonts/DejaVuSans.ttf', sansBold: 'fonts/DejaVuSans-Bold.ttf',
    serif: 'fonts/DejaVuSerif.ttf', serifBold: 'fonts/DejaVuSerif-Bold.ttf',
  };
  const fontCache = {};
  function fontBytes(name) {
    if (!fontCache[name]) {
      fontCache[name] = fetch(VENDOR + fontFiles[name]).then((r) => {
        if (!r.ok) throw new Error('Schrift konnte nicht geladen werden');
        return r.arrayBuffer();
      });
    }
    return fontCache[name];
  }
  /** Embeds the named fonts (subset, so the PDF stays small). Returns { name: PDFFont }. */
  async function embedFonts(doc, names) {
    doc.registerFontkit(root.fontkit);
    const out = {};
    for (const n of names) out[n] = await doc.embedFont(await fontBytes(n), { subset: true });
    return out;
  }

  // ── text ─────────────────────────────────────────────────────────
  /** Characters DejaVu Sans cannot show are replaced so pdf-lib does not throw. */
  function safe(text, font) {
    const s = String(text == null ? '' : text).replace(/\r/g, '').replace(/\t/g, '    ');
    if (!font || !font.getCharacterSet) return s;
    if (!font.__chars) font.__chars = new Set(font.getCharacterSet());
    let out = '';
    for (const ch of s) out += ch === '\n' || font.__chars.has(ch.codePointAt(0)) ? ch : '?';
    return out;
  }
  /** Word wrap to a width; long words are broken. Keeps blank lines. */
  function wrap(text, font, size, maxW) {
    const lines = [];
    for (const para of safe(text, font).split('\n')) {
      if (!para.trim()) { lines.push(''); continue; }
      let line = '';
      for (const word of para.split(/ +/)) {
        const cand = line ? line + ' ' + word : word;
        if (font.widthOfTextAtSize(cand, size) <= maxW) { line = cand; continue; }
        if (line) lines.push(line);
        if (font.widthOfTextAtSize(word, size) <= maxW) { line = word; continue; }
        let part = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(part + ch, size) > maxW && part) { lines.push(part); part = ch; } else part += ch;
        }
        line = part;
      }
      lines.push(line);
    }
    return lines;
  }
  function hexColor(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    const n = m ? parseInt(m[1], 16) : 0;
    return root.PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }

  // ── images ───────────────────────────────────────────────────────
  function dataUrlBytes(dataUrl) {
    const b64 = String(dataUrl).split(',')[1] || '';
    const bin = atob(b64); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  async function embedImage(doc, dataUrl) {
    if (!dataUrl) return null;
    const bytes = dataUrlBytes(dataUrl);
    try {
      return /^data:image\/png/.test(dataUrl) ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    } catch (e) { return null; }
  }
  /** Reads an image file, scales it down (max side px) and returns a JPEG or PNG data URL. */
  function readImage(file, maxSide = 1200, keepPng = false) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('Bitte eine Bilddatei (JPG oder PNG) wählen.')); return; }
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Bild konnte nicht geöffnet werden.'));
        img.onload = () => {
          const k = Math.min(1, maxSide / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          const ctx = c.getContext('2d');
          const png = keepPng && /png|svg|webp|gif/.test(file.type);
          if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  // ── PDF/A-3 ──────────────────────────────────────────────────────
  const xmlEsc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function isoDate(d) { return d.toISOString().replace(/\.\d{3}Z$/, 'Z'); }
  function randomHex(n) {
    const a = new Uint8Array(n); (root.crypto || {}).getRandomValues ? root.crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); });
    return [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  let iccPromise = null;
  const iccBytes = () => iccPromise || (iccPromise = fetch(VENDOR + 'icc/sRGB-v2-micro.icc').then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)));

  /**
   * Turns a pdf-lib document into PDF/A-3b: info dictionary and XMP in step, sRGB output intent,
   * document ID, language. extraXmp: more rdf:Description blocks (e.g. the Factur-X schema).
   * The document must be created with { updateMetadata: false } and use only embedded fonts.
   */
  async function makePdfA(doc, meta, extraXmp = '') {
    const { PDFName, PDFString, PDFHexString } = root.PDFLib;
    const now = new Date(Math.floor(Date.now() / 1000) * 1000);
    const producer = 'PDF Simpler (pdf-lib)';
    doc.setTitle(meta.title || 'Dokument', { showInWindowTitleBar: true });
    doc.setAuthor(meta.author || '');
    doc.setSubject(meta.subject || '');
    doc.setKeywords(meta.keywords || []);
    doc.setCreator(meta.creator || 'PDF Simpler');
    doc.setProducer(producer);
    doc.setCreationDate(now);
    doc.setModificationDate(now);
    doc.setLanguage(meta.lang || 'de-DE');

    const xmp = '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n'
      + '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
      + '<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>'
      + `<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(meta.title || 'Dokument')}</rdf:li></rdf:Alt></dc:title>`
      + (meta.author ? `<dc:creator><rdf:Seq><rdf:li>${xmlEsc(meta.author)}</rdf:li></rdf:Seq></dc:creator>` : '')
      + (meta.subject ? `<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(meta.subject)}</rdf:li></rdf:Alt></dc:description>` : '')
      + '</rdf:Description>'
      + `<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>${xmlEsc(producer)}</pdf:Producer>${(meta.keywords || []).length ? `<pdf:Keywords>${xmlEsc(meta.keywords.join(' '))}</pdf:Keywords>` : ''}</rdf:Description>`
      + `<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>${xmlEsc(meta.creator || 'PDF Simpler')}</xmp:CreatorTool><xmp:CreateDate>${isoDate(now)}</xmp:CreateDate><xmp:ModifyDate>${isoDate(now)}</xmp:ModifyDate><xmp:MetadataDate>${isoDate(now)}</xmp:MetadataDate></rdf:Description>`
      + extraXmp
      + '</rdf:RDF></x:xmpmeta>\n' + ' '.repeat(2000) + '\n<?xpacket end="w"?>';
    const metaStream = doc.context.stream(new TextEncoder().encode(xmp), { Type: 'Metadata', Subtype: 'XML' });
    doc.catalog.set(PDFName.of('Metadata'), doc.context.register(metaStream));

    const icc = doc.context.flateStream(await iccBytes(), { N: 3 });
    const intent = doc.context.obj({
      Type: 'OutputIntent', S: 'GTS_PDFA1',
      OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'), Info: PDFString.of('sRGB IEC61966-2.1'),
      RegistryName: PDFString.of('http://www.color.org'), DestOutputProfile: doc.context.register(icc),
    });
    doc.catalog.set(PDFName.of('OutputIntents'), doc.context.obj([doc.context.register(intent)]));
    const id = PDFHexString.of(randomHex(16));
    doc.context.trailerInfo.ID = doc.context.obj([id, id]);
    // Show the document title, not the file name.
    doc.catalog.set(PDFName.of('ViewerPreferences'), doc.context.obj({ DisplayDocTitle: true }));
    return now;
  }

  // ── preview (pdf.js) ─────────────────────────────────────────────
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
  /** Renders every page of the PDF bytes as canvases into the container. */
  async function renderPreview(bytes, container, maxPages = 6) {
    const lib = await pdfjs();
    const pdf = await lib.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
    const width = Math.max(240, Math.min(container.clientWidth || 600, 900));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const frag = document.createDocumentFragment();
    for (let i = 1; i <= Math.min(pdf.numPages, maxPages); i++) {
      const page = await pdf.getPage(i);
      const vp1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (width / vp1.width) * dpr });
      const c = document.createElement('canvas');
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      c.style.width = '100%'; c.className = 'preview-page';
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Vorschau Seite ${i} von ${pdf.numPages}`);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      frag.append(c);
    }
    container.replaceChildren(frag);
    const n = pdf.numPages; pdf.destroy();
    return n;
  }

  // ── files ────────────────────────────────────────────────────────
  function download(bytes, name, type) {
    const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const fileSafe = (s) => String(s || 'dokument').replace(/[ÄäÖöÜü]/g, (c) => ({ Ä: 'Ae', ä: 'ae', Ö: 'Oe', ö: 'oe', Ü: 'Ue', ü: 'ue' }[c])).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'dokument';
  function formatBytes(n) { return n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'; }

  // ── storage ──────────────────────────────────────────────────────
  const store = {
    get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } },
    del(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } },
  };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

  root.DocKit = {
    MM, A4, embedFonts, wrap, safe, hexColor, embedImage, readImage, dataUrlBytes, makePdfA, xmlEsc,
    renderPreview, download, fileSafe, formatBytes, store, debounce, today,
  };
})(typeof self !== 'undefined' ? self : this);
