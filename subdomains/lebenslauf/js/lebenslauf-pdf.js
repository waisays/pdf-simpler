/* PDF Simpler Lebenslauf – CV, cover letter (DIN 5008), cover sheet and the complete application PDF.
 * Three CV designs: modern (sidebar), klassisch (serif, date column), kompakt (dense, sans).
 */
(function (root) {
  'use strict';
  const K = root.DocKit;
  const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const LEVELS = ['Muttersprache', 'C2 – annähernd muttersprachlich', 'C1 – fließend', 'B2 – sehr gut', 'B1 – gut', 'A2 – Grundkenntnisse', 'A1 – Anfänger'];
  const has = (v) => String(v == null ? '' : v).trim() !== '';

  // ── helpers ──
  /** "2021-03", "03/2021", "3.2021", "2021" → "03/2021" / "2021" */
  function monthText(v) {
    const s = String(v || '').trim();
    let m = /^(\d{4})-(\d{1,2})$/.exec(s); if (m) return `${m[2].padStart(2, '0')}/${m[1]}`;
    m = /^(\d{1,2})[./-](\d{4})$/.exec(s); if (m) return `${m[1].padStart(2, '0')}/${m[2]}`;
    return s;
  }
  function period(e) {
    const a = monthText(e.from); const b = e.current ? 'heute' : monthText(e.to);
    if (a && b) return `${a} – ${b}`;
    if (a && e.current) return `seit ${a}`;
    return a || b || '';
  }
  function longDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${Number(m[3])}. ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : String(iso || '');
  }
  const fullName = (p) => [p.firstName, p.lastName].filter(has).join(' ').trim();
  const lines = (text) => String(text || '').split('\n').map((l) => l.replace(/^\s*[-•*–]\s*/, '').trim()).filter(Boolean);
  function mix(c, k) { // lighten an rgb colour towards white
    return root.PDFLib.rgb(c.red + (1 - c.red) * k, c.green + (1 - c.green) * k, c.blue + (1 - c.blue) * k);
  }

  /** Cuts a photo to 3:4 portrait (face usually in the upper part). Returns a JPEG data URL. */
  function cropPortrait(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const ratio = 3 / 4; let w = img.width; let h = img.height; let sx = 0; let sy = 0;
        if (w / h > ratio) { const nw = h * ratio; sx = (w - nw) / 2; w = nw; } else { const nh = w / ratio; sy = Math.max(0, (h - nh) * 0.25); h = nh; }
        const c = document.createElement('canvas'); c.width = 600; c.height = 800;
        c.getContext('2d').drawImage(img, sx, sy, w, h, 0, 0, 600, 800);
        resolve(c.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  /** A column that flows over pages. */
  class Column {
    constructor(ctx, x, width, top, bottom, onNewPage) { Object.assign(this, { ctx, x, width, top, bottom, onNewPage }); this.page = 0; this.y = top(0); }
    get p() { return this.ctx.page(this.page); }
    ensure(h) {
      if (this.y - h < this.bottom) { this.page += 1; this.ctx.page(this.page); this.y = this.top(this.page); if (this.onNewPage) this.onNewPage(this); return true; }
      return false;
    }
    text(str, { size = 10, font, color, x = 0, width, gap = 1.35, align = 'left' } = {}) {
      const f = font || this.ctx.f.R; const w = width || this.width - x;
      for (const l of K.wrap(str, f, size, w)) {
        this.ensure(size * gap);
        const tx = align === 'right' ? this.x + x + w - f.widthOfTextAtSize(l, size) : this.x + x;
        this.p.drawText(l, { x: tx, y: this.y - size, size, font: f, color: color || this.ctx.ink });
        this.y -= size * gap;
      }
    }
    space(h) { this.y -= h; }
  }

  function makeCtx(doc, fonts, accent) {
    const pages = [];
    const ctx = {
      doc, f: fonts, accent, pages, ink: root.PDFLib.rgb(0.1, 0.1, 0.12), muted: root.PDFLib.rgb(0.38, 0.4, 0.45), line: root.PDFLib.rgb(0.84, 0.85, 0.88),
      decorate: null,
      page(i) { while (pages.length <= i) { const p = doc.addPage(K.A4); pages.push(p); if (ctx.decorate) ctx.decorate(p, pages.length - 1); } return pages[i]; },
    };
    return ctx;
  }

  async function newDoc(cv) {
    const { PDFDocument } = root.PDFLib;
    const doc = await PDFDocument.create({ updateMetadata: false });
    const serif = cv.template === 'klassisch';
    const f = await K.embedFonts(doc, serif ? ['sans', 'sansBold', 'serif', 'serifBold'] : ['sans', 'sansBold']);
    return { doc, fonts: { R: f.sans, B: f.sansBold, HR: serif ? f.serif : f.sans, HB: serif ? f.serifBold : f.sansBold } };
  }

  // ── CV ──
  async function buildCv(cv) {
    const { doc, fonts } = await newDoc(cv);
    await drawCv(doc, fonts, cv);
    await K.makePdfA(doc, { title: `Lebenslauf ${fullName(cv.person || {})}`.trim(), author: fullName(cv.person || {}), subject: 'Lebenslauf', keywords: ['Lebenslauf', 'Bewerbung'], creator: 'PDF Simpler Lebenslauf (lebenslauf.pdfsimpler.com)' });
    return doc.save({ useObjectStreams: false });
  }

  async function drawCv(doc, fonts, cv) {
    const p = cv.person || {};
    const accent = K.hexColor(cv.color || '#0f4c5c');
    const ctx = makeCtx(doc, fonts, accent);
    const photo = cv.showPhoto !== false && p.photo ? await K.embedImage(doc, p.photo) : null;
    const signature = cv.showSignature && cv.signature ? await K.embedImage(doc, cv.signature) : null;
    const mm = K.MM; const [W, H] = K.A4;
    const tpl = cv.template || 'modern';
    const contact = [
      [p.street, [p.zip, p.city].filter(has).join(' ')].filter(has).join(', '),
      p.phone, p.email, p.web, p.linkedin,
    ].filter(has);
    const personal = [
      has(p.birth) ? ['Geboren', [p.birth, has(p.birthPlace) ? 'in ' + p.birthPlace : ''].filter(has).join(' ')] : null,
      has(p.nationality) ? ['Staatsangehörigkeit', p.nationality] : null,
      has(p.family) ? ['Familienstand', p.family] : null,
    ].filter(Boolean);
    const langs = (cv.languages || []).filter((l) => has(l.name));
    const skills = (cv.skills || []).filter((s) => has(s.name));
    const ex = cv.extras || {};
    const pageNumbers = () => { if (ctx.pages.length > 1) ctx.pages.forEach((pg, i) => { const t = `${fullName(p)} · Lebenslauf · Seite ${i + 1} von ${ctx.pages.length}`; pg.drawText(K.safe(t, fonts.R), { x: W - 18 * mm - fonts.R.widthOfTextAtSize(K.safe(t, fonts.R), 7), y: 9 * mm, size: 7, font: fonts.R, color: ctx.muted }); }); };

    function section(col, title, { color = accent, size = 11.5, rule = true } = {}) {
      col.ensure(size * 3.2);
      col.space(tpl === 'kompakt' ? 6 : 10);
      const t = K.safe(tpl === 'klassisch' ? title.toUpperCase() : title, fonts.HB);
      col.p.drawText(t, { x: col.x, y: col.y - size, size, font: fonts.HB, color, ...(tpl === 'klassisch' ? {} : {}) });
      col.y -= size + 4;
      if (rule) { col.p.drawLine({ start: { x: col.x, y: col.y }, end: { x: col.x + col.width, y: col.y }, thickness: tpl === 'kompakt' ? 1.2 : 0.6, color: tpl === 'kompakt' ? color : ctx.line }); col.y -= 7; }
    }
    /** an entry with the period in a left column (klassisch, kompakt) or above (modern) */
    function entry(col, e, kind, dateCol) {
      const title = kind === 'edu' ? e.degree : kind === 'train' ? e.title : e.position;
      const org = kind === 'edu' ? e.school : kind === 'train' ? e.provider : e.company;
      const sub = [org, e.place].filter(has).join(', ');
      const when = kind === 'train' ? monthText(e.date) : period(e);
      const tasks = lines(kind === 'edu' ? [has(e.grade) ? 'Abschlussnote: ' + e.grade : '', e.details].filter(has).join('\n') : e.tasks);
      const s = tpl === 'kompakt' ? 9.2 : 10;
      const need = s * 2.6 + (tasks.length ? s * 1.4 : 0);
      col.ensure(need);
      const startPage = col.page; const y0 = col.y;
      if (dateCol) {
        col.p.drawText(K.safe(when, fonts.R), { x: col.x, y: col.y - s, size: s - 0.8, font: fonts.R, color: ctx.muted });
        const x = dateCol;
        if (has(title)) col.text(title, { size: s, font: fonts.B, x });
        if (has(sub)) col.text(sub, { size: s - 0.8, color: ctx.muted, x });
        tasks.forEach((t) => { col.ensure(s * 1.4); col.p.drawText('•', { x: col.x + x + 1, y: col.y - s + 0.5, size: s - 1, font: fonts.R, color: accent }); col.text(t, { size: s - 0.6, x: x + 9 }); });
      } else {
        if (has(when)) col.text(when, { size: s - 1.5, font: fonts.B, color: accent });
        if (has(title)) col.text(title, { size: s + 0.5, font: fonts.B });
        if (has(sub)) col.text(sub, { size: s - 0.8, color: ctx.muted });
        tasks.forEach((t) => { col.ensure(s * 1.4); col.p.drawText('•', { x: col.x + 1, y: col.y - s + 0.5, size: s - 1, font: fonts.R, color: accent }); col.text(t, { size: s - 0.6, x: 9 }); });
      }
      if (col.page === startPage && col.y > y0 - s * 1.6) col.y = y0 - s * 1.6;
      col.space(tpl === 'kompakt' ? 5 : 8);
    }
    function closing(col) {
      if (!has(cv.place) && !has(cv.date) && !signature) return;
      col.ensure(signature ? 70 : 30);
      col.space(14);
      const pd = [cv.place, has(cv.date) ? longDate(cv.date) : ''].filter(has).join(', ');
      if (pd) col.text(pd, { size: 9.5 });
      if (signature) {
        const k = Math.min(55 * mm / signature.width, 18 * mm / signature.height);
        col.ensure(signature.height * k + 4);
        col.p.drawImage(signature, { x: col.x, y: col.y - signature.height * k, width: signature.width * k, height: signature.height * k });
        col.y -= signature.height * k + 2;
        col.text(fullName(p), { size: 9, color: ctx.muted });
      }
    }
    const level = (lv) => (has(lv) ? String(lv).split(' – ')[0] : '');

    if (tpl === 'modern') {
      const side = 64 * mm; const pad = 7 * mm;
      ctx.decorate = (pg) => { pg.drawRectangle({ x: 0, y: 0, width: side, height: H, color: accent }); };
      const white = root.PDFLib.rgb(1, 1, 1); const soft = mix(accent, 0.75);
      const sb = new Column(ctx, pad, side - 2 * pad, () => H - 14 * mm, 14 * mm);
      const main = new Column(ctx, side + 9 * mm, W - side - 9 * mm - 16 * mm, () => H - 16 * mm, 16 * mm);
      ctx.page(0);
      // sidebar
      if (photo) {
        const w = side - 2 * pad; const h = w * 4 / 3;
        sb.p.drawRectangle({ x: sb.x - 2, y: sb.y - h - 2, width: w + 4, height: h + 4, color: white });
        sb.p.drawImage(photo, { x: sb.x, y: sb.y - h, width: w, height: h }); sb.y -= h + 16;
      }
      const sideHead = (t) => { sb.ensure(28); sb.space(6); sb.text(t.toUpperCase(), { size: 9.5, font: fonts.B, color: white }); sb.p.drawLine({ start: { x: sb.x, y: sb.y - 1 }, end: { x: sb.x + 18 * mm, y: sb.y - 1 }, thickness: 1.5, color: soft }); sb.space(9); };
      if (contact.length) { sideHead('Kontakt'); contact.forEach((c) => { sb.text(c, { size: 8.6, color: white }); sb.space(3); }); }
      if (personal.length) { sideHead('Persönliches'); personal.forEach(([k, v]) => { sb.text(k, { size: 7.6, color: soft }); sb.text(v, { size: 8.6, color: white }); sb.space(3); }); }
      if (langs.length) { sideHead('Sprachen'); langs.forEach((l) => { sb.text(l.name, { size: 8.8, font: fonts.B, color: white }); if (has(l.level)) sb.text(l.level, { size: 7.8, color: soft }); sb.space(4); }); }
      if (skills.length) {
        sideHead('Kenntnisse');
        skills.forEach((s) => {
          sb.text(s.name, { size: 8.6, color: white });
          const lv = Math.max(0, Math.min(5, Number(s.level) || 0));
          if (lv) { sb.ensure(8); const bw = sb.width; sb.p.drawRectangle({ x: sb.x, y: sb.y - 3, width: bw, height: 3, color: mix(accent, 0.35) }); sb.p.drawRectangle({ x: sb.x, y: sb.y - 3, width: bw * lv / 5, height: 3, color: white }); sb.y -= 8; }
          sb.space(3);
        });
      }
      if (has(ex.license)) { sideHead('Führerschein'); sb.text(ex.license, { size: 8.6, color: white }); }
      if (has(ex.interests)) { sideHead('Interessen'); sb.text(ex.interests, { size: 8.6, color: white }); }
      // main
      main.text(fullName(p) || 'Ihr Name', { size: 24, font: fonts.HB, color: ctx.ink, gap: 1.15 });
      if (has(p.title)) { main.space(2); main.text(p.title, { size: 12, color: accent, font: fonts.B }); }
      main.space(4);
      if (has(cv.profile)) { section(main, 'Profil'); main.text(cv.profile, { size: 9.8, gap: 1.45 }); }
      const exp = (cv.experience || []).filter((e) => has(e.position) || has(e.company));
      if (exp.length) { section(main, 'Berufserfahrung'); exp.forEach((e) => entry(main, e, 'exp')); }
      const edu = (cv.education || []).filter((e) => has(e.degree) || has(e.school));
      if (edu.length) { section(main, 'Ausbildung'); edu.forEach((e) => entry(main, e, 'edu')); }
      const tr = (cv.training || []).filter((e) => has(e.title));
      if (tr.length) { section(main, 'Weiterbildung'); tr.forEach((e) => entry(main, e, 'train')); }
      if (has(ex.volunteer)) { section(main, 'Ehrenamt'); main.text(ex.volunteer, { size: 9.8 }); }
      if (has(ex.other)) { section(main, 'Sonstiges'); main.text(ex.other, { size: 9.8 }); }
      closing(main);
    } else {
      const kompakt = tpl === 'kompakt';
      const left = 20 * mm; const width = W - 40 * mm;
      const col = new Column(ctx, left, width, (i) => H - (i === 0 ? 18 : 18) * mm, 16 * mm);
      ctx.page(0);
      // header
      const photoW = kompakt ? 28 * mm : 34 * mm; const photoH = photoW * 4 / 3;
      const textW = photo ? width - photoW - 8 * mm : width;
      const y0 = col.y;
      if (photo) col.p.drawImage(photo, { x: left + width - photoW, y: y0 - photoH, width: photoW, height: photoH });
      col.text(fullName(p) || 'Ihr Name', { size: kompakt ? 21 : 25, font: fonts.HB, color: kompakt ? accent : ctx.ink, width: textW, gap: 1.15 });
      if (has(p.title)) { col.space(2); col.text(p.title, { size: kompakt ? 11 : 12.5, color: kompakt ? ctx.ink : accent, font: fonts.HR, width: textW }); }
      col.space(6);
      contact.forEach((c) => col.text(c, { size: 9, color: ctx.muted, width: textW, gap: 1.4 }));
      if (personal.length) { col.space(3); col.text(personal.map(([k, v]) => `${k}: ${v}`).join(' · '), { size: 8.6, color: ctx.muted, width: textW }); }
      if (photo) col.y = Math.min(col.y, y0 - photoH - 4);
      if (!kompakt) { col.space(6); col.p.drawRectangle({ x: left, y: col.y, width, height: 2.2, color: accent }); col.space(4); }
      const dateCol = (kompakt ? 32 : 40) * mm;
      if (has(cv.profile)) { section(col, 'Profil'); col.text(cv.profile, { size: kompakt ? 9.2 : 10, gap: 1.45 }); }
      const exp = (cv.experience || []).filter((e) => has(e.position) || has(e.company));
      if (exp.length) { section(col, 'Berufserfahrung'); exp.forEach((e) => entry(col, e, 'exp', dateCol)); }
      const edu = (cv.education || []).filter((e) => has(e.degree) || has(e.school));
      if (edu.length) { section(col, 'Ausbildung'); edu.forEach((e) => entry(col, e, 'edu', dateCol)); }
      const tr = (cv.training || []).filter((e) => has(e.title));
      if (tr.length) { section(col, 'Weiterbildung'); tr.forEach((e) => entry(col, e, 'train', dateCol)); }
      const kv = [];
      if (langs.length) kv.push(['Sprachen', langs.map((l) => l.name + (has(l.level) ? ` (${level(l.level)})` : '')).join(', ')]);
      if (skills.length) kv.push(['Kenntnisse', skills.map((s) => s.name).join(', ')]);
      if (has(ex.license)) kv.push(['Führerschein', ex.license]);
      if (kv.length) {
        section(col, 'Kenntnisse');
        kv.forEach(([k, v]) => { col.ensure(14); const y = col.y; col.p.drawText(K.safe(k, fonts.R), { x: left, y: y - 9.5, size: 9.2, font: fonts.R, color: ctx.muted }); col.text(v, { size: kompakt ? 9.2 : 9.8, x: dateCol }); col.space(4); });
      }
      const more = [has(ex.volunteer) ? ['Ehrenamt', ex.volunteer] : null, has(ex.interests) ? ['Interessen', ex.interests] : null, has(ex.other) ? ['Sonstiges', ex.other] : null].filter(Boolean);
      if (more.length) {
        section(col, 'Weiteres');
        more.forEach(([k, v]) => { col.ensure(14); const y = col.y; col.p.drawText(K.safe(k, fonts.R), { x: left, y: y - 9.5, size: 9.2, font: fonts.R, color: ctx.muted }); col.text(v, { size: kompakt ? 9.2 : 9.8, x: dateCol }); col.space(4); });
      }
      closing(col);
    }
    pageNumbers();
    return ctx.pages.length;
  }

  // ── cover letter (DIN 5008, form B) ──
  function salutation(l) {
    const n = String(l.contactName || '').trim();
    if (l.contactSalutation === 'Frau' && n) return `Sehr geehrte Frau ${n},`;
    if (l.contactSalutation === 'Herr' && n) return `Sehr geehrter Herr ${n},`;
    if (l.contactSalutation === 'neutral' && n) return `Guten Tag ${n},`;
    return 'Sehr geehrte Damen und Herren,';
  }
  function subject(l) {
    return [`Bewerbung als ${String(l.position || '').trim() || '…'}`, has(l.reference) ? `Kennziffer ${l.reference}` : ''].filter(has).join(' – ');
  }
  async function drawLetter(doc, fonts, cv) {
    const p = cv.person || {}; const l = cv.letter || {};
    const accent = K.hexColor(cv.color || '#0f4c5c');
    const ctx = makeCtx(doc, fonts, accent);
    const mm = K.MM; const [W, H] = K.A4; const left = 25 * mm; const width = W - left - 20 * mm;
    const signature = cv.showSignature && cv.signature ? await K.embedImage(doc, cv.signature) : null;
    const pg = ctx.page(0);
    // letterhead
    const name = fullName(p) || 'Ihr Name';
    pg.drawText(K.safe(name, fonts.HB), { x: left, y: H - 20 * mm, size: 17, font: fonts.HB, color: ctx.ink });
    const contact = [[p.street, [p.zip, p.city].filter(has).join(' ')].filter(has).join(', '), p.phone, p.email].filter(has).join('  ·  ');
    K.wrap(contact, fonts.R, 8.6, width).forEach((t, i) => pg.drawText(t, { x: left, y: H - 26.5 * mm - i * 11, size: 8.6, font: fonts.R, color: ctx.muted }));
    pg.drawRectangle({ x: left, y: H - 31 * mm, width, height: 1.6, color: accent });
    // address field (form B: 45 mm from top; 12.7 mm notes zone, then 27.3 mm address zone)
    const back = [name, p.street, [p.zip, p.city].filter(has).join(' ')].filter(has).join(' · ');
    pg.drawText(K.wrap(back, fonts.R, 7, 85 * mm)[0] || '', { x: left, y: H - 52 * mm, size: 7, font: fonts.R, color: ctx.muted });
    const contactLine = has(l.contactName) ? (l.contactSalutation === 'Frau' ? 'Frau ' : l.contactSalutation === 'Herr' ? 'Herrn ' : '') + l.contactName : '';
    const addr = [l.company, l.department, contactLine, l.street, [l.zip, l.city].filter(has).join(' ')].filter(has);
    let ay = H - 62 * mm;
    addr.slice(0, 6).forEach((a) => { pg.drawText(K.wrap(a, fonts.R, 10.5, 85 * mm)[0], { x: left, y: ay, size: 10.5, font: fonts.R, color: ctx.ink }); ay -= 13; });
    // date (right)
    const dateTxt = [l.place || p.city, longDate(l.date)].filter(has).join(', ');
    const dw = fonts.R.widthOfTextAtSize(K.safe(dateTxt, fonts.R), 10.5);
    pg.drawText(K.safe(dateTxt, fonts.R), { x: left + width - dw, y: H - 98 * mm, size: 10.5, font: fonts.R, color: ctx.ink });
    const col = new Column(ctx, left, width, (i) => (i === 0 ? H - 106 * mm : H - 25 * mm), 22 * mm);
    col.text(subject(l), { size: 11.5, font: fonts.B });
    col.space(14);
    col.text(salutation(l), { size: 10.5 });
    col.space(8);
    String(l.body || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).forEach((para) => { col.text(para.replace(/\n/g, ' '), { size: 10.5, gap: 1.42 }); col.space(8); });
    col.space(2);
    col.text(l.closing || 'Mit freundlichen Grüßen', { size: 10.5 });
    if (signature) {
      const k = Math.min(55 * mm / signature.width, 17 * mm / signature.height);
      col.ensure(signature.height * k + 16);
      col.space(4); col.p.drawImage(signature, { x: col.x, y: col.y - signature.height * k, width: signature.width * k, height: signature.height * k }); col.y -= signature.height * k + 2;
    } else col.space(22);
    col.text(name, { size: 10.5 });
    const att = lines(l.attachments);
    if (att.length) { col.space(16); col.text('Anlagen', { size: 10, font: fonts.B }); att.forEach((a) => col.text('– ' + a, { size: 9.5 })); }
    return ctx.pages.length;
  }
  async function buildLetter(cv) {
    const { doc, fonts } = await newDoc(cv);
    await drawLetter(doc, fonts, cv);
    await K.makePdfA(doc, { title: subject(cv.letter || {}), author: fullName(cv.person || {}), subject: 'Anschreiben', keywords: ['Anschreiben', 'Bewerbung'], creator: 'PDF Simpler Lebenslauf (lebenslauf.pdfsimpler.com)' });
    return doc.save({ useObjectStreams: false });
  }

  // ── cover sheet ──
  async function drawCover(doc, fonts, cv) {
    const p = cv.person || {}; const l = cv.letter || {};
    const accent = K.hexColor(cv.color || '#0f4c5c');
    const mm = K.MM; const [W, H] = K.A4;
    const pg = doc.addPage(K.A4);
    pg.drawRectangle({ x: 0, y: H - 12 * mm, width: W, height: 12 * mm, color: accent });
    const center = (t, y, size, font, color) => { const s = K.safe(t, font); const w = font.widthOfTextAtSize(s, size); pg.drawText(s, { x: (W - w) / 2, y, size, font, color }); };
    const ink = root.PDFLib.rgb(0.1, 0.1, 0.12); const muted = root.PDFLib.rgb(0.38, 0.4, 0.45);
    center('BEWERBUNG', H - 50 * mm, 13, fonts.B, accent);
    let y = H - 64 * mm;
    K.wrap(`als ${String(l.position || '').trim() || '…'}`, fonts.HB, 22, W - 50 * mm).forEach((t) => { center(t, y, 22, fonts.HB, ink); y -= 28; });
    if (has(l.company)) { center(`bei ${l.company}`, y, 13, fonts.R, muted); y -= 20; }
    const photo = cv.showPhoto !== false && p.photo ? await K.embedImage(doc, p.photo) : null;
    if (photo) { const w = 55 * mm; const h = w * 4 / 3; y -= 12; pg.drawImage(photo, { x: (W - w) / 2, y: y - h, width: w, height: h }); y -= h + 34; } else y -= 40;
    center(fullName(p) || 'Ihr Name', y, 20, fonts.HB, ink); y -= 22;
    [[p.street, [p.zip, p.city].filter(has).join(' ')].filter(has).join(', '), p.phone, p.email].filter(has).forEach((t) => { center(t, y, 10.5, fonts.R, muted); y -= 15; });
    const att = [...new Set(['Anschreiben', 'Lebenslauf', ...lines(l.attachments)])];
    let ay = 50 * mm;
    pg.drawText('Inhalt', { x: 30 * mm, y: ay, size: 10.5, font: fonts.B, color: ink }); ay -= 15;
    att.slice(0, 8).forEach((a) => { pg.drawText(K.safe('– ' + a, fonts.R), { x: 30 * mm, y: ay, size: 9.5, font: fonts.R, color: muted }); ay -= 13; });
    pg.drawRectangle({ x: 0, y: 0, width: W, height: 4 * mm, color: accent });
  }

  // ── complete application ──
  /** parts: { letter, cover, cv } booleans; attachments: [{ name, type, bytes }] */
  async function buildApplication(cv, parts, attachments) {
    const { doc, fonts } = await newDoc(cv);
    if (parts.letter) await drawLetter(doc, fonts, cv);
    if (parts.cover) await drawCover(doc, fonts, cv);
    if (parts.cv) await drawCv(doc, fonts, cv);
    const problems = [];
    for (const a of attachments || []) {
      try {
        if (a.type === 'application/pdf') {
          const src = await root.PDFLib.PDFDocument.load(a.bytes, { ignoreEncryption: false, updateMetadata: false });
          const copied = await doc.copyPages(src, src.getPageIndices());
          copied.forEach((pg) => doc.addPage(pg));
        } else {
          const img = /png/.test(a.type) ? await doc.embedPng(a.bytes) : await doc.embedJpg(a.bytes);
          const [W, H] = K.A4; const m = 12 * K.MM;
          const k = Math.min((W - 2 * m) / img.width, (H - 2 * m) / img.height);
          const pg = doc.addPage(K.A4);
          pg.drawImage(img, { x: (W - img.width * k) / 2, y: (H - img.height * k) / 2, width: img.width * k, height: img.height * k });
        }
      } catch (e) {
        problems.push(`${a.name}: ${/encrypt/i.test(e.message) ? 'Die PDF ist passwortgeschützt und kann nicht angehängt werden.' : 'Datei konnte nicht gelesen werden.'}`);
      }
    }
    const name = fullName(cv.person || {});
    doc.setTitle(`Bewerbung ${name}`.trim(), { showInWindowTitleBar: true }); doc.setAuthor(name); doc.setSubject(subject(cv.letter || {}));
    doc.setCreator('PDF Simpler Lebenslauf (lebenslauf.pdfsimpler.com)'); doc.setProducer('PDF Simpler (pdf-lib)');
    const now = new Date(); doc.setCreationDate(now); doc.setModificationDate(now); doc.setLanguage('de-DE');
    return { bytes: await doc.save(), problems, pages: doc.getPageCount() };
  }

  async function buildCover(cv) {
    const { doc, fonts } = await newDoc(cv);
    await drawCover(doc, fonts, cv);
    await K.makePdfA(doc, { title: `Deckblatt ${fullName(cv.person || {})}`.trim(), author: fullName(cv.person || {}), subject: 'Deckblatt', creator: 'PDF Simpler Lebenslauf (lebenslauf.pdfsimpler.com)' });
    return doc.save({ useObjectStreams: false });
  }

  root.LebenslaufPdf = { buildCv, buildLetter, buildCover, buildApplication, cropPortrait, salutation, subject, monthText, period, longDate, fullName, LEVELS };
})(typeof self !== 'undefined' ? self : this);
