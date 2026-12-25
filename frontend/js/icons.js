/* PDF Simpler – line icon set (own drawings, 24×24, stroke = currentColor).
 * Icons.svg(name) returns markup; Icons.tool(id) picks the icon for a tool;
 * any element with data-icon="name" is filled automatically. */
(function () {
  const DOC = '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>';
  const P = {
    merge: '<rect x="3" y="3" width="7.5" height="9" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="9" rx="1.5"/><path d="M6.75 12v2.5a2 2 0 0 0 2 2h6.5a2 2 0 0 0 2-2V12M12 16.5V21M9.5 18.5 12 21l2.5-2.5"/>',
    split: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
    organize: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    rotate: '<path d="M20.5 13a8.5 8.5 0 1 1-2.6-6.9L21 9"/><path d="M21 3.5V9h-5.5"/>',
    trash: '<path d="M3 6h18M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6M6 6l1 13.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 6M10 10.5v6M14 10.5v6"/>',
    extract: DOC + '<path d="M9 16.5l5.5-5.5M10.5 11h4v4"/>',
    compress: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
    sign: '<path d="M3 21h18"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4z"/>',
    text: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
    drop: '<path d="M12 2.7s6.5 6.6 6.5 11.8a6.5 6.5 0 0 1-13 0C5.5 9.3 12 2.7 12 2.7z"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
    tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.75-1.4"/>',
    word: DOC + '<path d="M8 12l1.3 5.5L11 13l1.7 4.5L14 12"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    textfile: DOC + '<path d="M8.5 13h7M8.5 17h4.5"/>',
    scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 9h10M7 12h10M7 15h6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    convert: '<path d="M3.5 11a8.5 8.5 0 0 1 14.4-5L21 9M21 3.5V9h-5.5M20.5 13a8.5 8.5 0 0 1-14.4 5L3 15M3 20.5V15h5.5"/>',
    resize: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    // UI
    upload: '<path d="M12 15V4M7 8.5 12 4l5 4.5M4 15v3.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V15"/>',
    shield: '<path d="M12 22s8-3.6 8-10V5.2L12 2 4 5.2V12c0 6.4 8 10 8 10z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    device: '<rect x="2" y="4" width="14" height="11" rx="1.5"/><path d="M6 19h6M9 15v4"/><rect x="17" y="8" width="5" height="12" rx="1.2"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.6 4 6 4 9.5s-1.4 6.9-4 9.5c-2.6-2.6-4-6-4-9.5s1.4-6.9 4-9.5z"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13M12 8S10.5 3 7.5 3a2.5 2.5 0 0 0 0 5M12 8s1.5-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  };
  // ── Tool icons: one distinct picture per tool (duotone, readable at a glance) ──
  const F = ' fill="currentColor" fill-opacity=".2"';
  const T = (x, y, size, str) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="800" text-anchor="middle" fill="var(--c,currentColor)" stroke="none" font-family="Inter,Arial,Helvetica,sans-serif" letter-spacing="-.2">${str}</text>`;
  const TW = (x, y, size, str) => T(x, y, size, str).replace('fill="var(--c,currentColor)"', 'fill="currentColor"');
  const BACK = {
    pdf: '<path d="M4.6 6h4.8M4.6 8.5h4.8M4.6 11h3"/>',
    image: '<circle cx="9.3" cy="5.4" r="1"/><path d="M3 12.2 5.8 9.4l2 2 1.4-1.4 2.3 2.3"/>',
    word: '<path d="M3.8 5.4 5.1 11l1.9-4.3L8.9 11l1.3-5.6"/>',
    text: '<path d="M4.2 5.2h5.6M7 5.2v6.4"/>',
  };
  // back card = source, white front sheet with label = target format
  const conv = (from, label) => `<rect x="1.8" y="1.8" width="10" height="12" rx="1.6"${F}/>${BACK[from]}` +
    '<path d="M14.4 4.4h5.6M17.6 2 20 4.4l-2.4 2.4"/>' +
    '<path d="M17.5 8h-8a2 2 0 0 0-2 2v10.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V13z" fill="#fff"/><path d="M17.5 8v5h5"/>' +
    T(15, 20.3, 6.2, label);
  const PIC = '<circle cx="15" cy="9.5" r="1.4"/><path d="m6.5 17 4-4 2.6 2.6 1.6-1.6 2.8 2.8"/>';
  const TP = {
    'merge-pdf': `<rect x="2.5" y="3" width="6" height="7.5" rx="1.2"${F}/><rect x="2.5" y="13.5" width="6" height="7.5" rx="1.2"${F}/><rect x="15" y="6.5" width="6.5" height="11" rx="1.4"/><path d="M8.5 6.75c3.5 0 2.5 5.25 6 5.25M8.5 17.25c3.5 0 2.5-5.25 6-5.25"/><path d="M12.9 10.4 14.5 12l-1.6 1.6"/>`,
    'split-pdf': `<rect x="2.5" y="6.5" width="6.5" height="11" rx="1.4"${F}/><rect x="15.5" y="3" width="6" height="7.5" rx="1.2"/><rect x="15.5" y="13.5" width="6" height="7.5" rx="1.2"/><path d="M9.5 12c3.5 0 2.5-5.25 5.5-5.25M9.5 12c3.5 0 2.5 5.25 5.5 5.25"/>`,
    'organize-pdf': `<rect x="3" y="3" width="7" height="7" rx="1.5"${F}/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"${F}/><path d="M10.5 6.5h3M12.2 5l1.5 1.5-1.5 1.5M13.5 17.5h-3M11.8 16l-1.5 1.5 1.5 1.5"/>`,
    'rotate-pdf': `<rect x="8.5" y="8" width="7" height="8.5" rx="1.2"${F}/><path d="M20.5 13a8.5 8.5 0 1 1-2.6-6.9L21 9"/><path d="M21 3.5V9h-5.5"/>`,
    'delete-pages': `<path d="M6 6l1 13.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 6z"${F}/><path d="M3 6h18M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6M10 10.5v6M14 10.5v6"/>`,
    'extract-pages': `<path d="M13 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21H12"/><path d="M13 3l4 4v3"/><rect x="13" y="12.5" width="8" height="9" rx="1.3"${F}/><path d="M9 10.5h4M9 14h2"/><path d="M15 17h4M17.4 15l2 2-2 2"/>`,
    'compress-pdf': `<rect x="2.5" y="8.3" width="19" height="7.4" rx="1.5"${F}/><path d="M12 1.8V6.3M9.6 4 12 6.4 14.4 4M12 22.2v-4.5M9.6 20 12 17.6l2.4 2.4"/>` + TW(12, 14.2, 6, 'PDF'),
    'sign-pdf': `<path d="M3 20.5c1.6-2.4 2.6-2.4 3.4 0 .8 2.3 2 2.3 3.6-.3"/><path d="M15.5 3.5a2.12 2.12 0 0 1 3 3L9 16l-3.5 1 1-3.5z"${F}/><path d="M13.5 5.5l3 3M13 21h8"/>`,
    'fill-form': `<path d="M15 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7"/><path d="M15 3l4 4v4"/><rect x="7" y="7.5" width="3" height="3" rx=".6"${F}/><path d="m7.6 9 .9.9 1.4-1.6M12 9h4M7 14h6M7 17.5h4"/><path d="M19.6 13.4a1.5 1.5 0 0 1 2.1 2.1L17 20.2l-2.8.7.7-2.8z"${F}/>`,
    'add-text': `<rect x="2.5" y="4" width="19" height="16" rx="2" stroke-dasharray="2.4 2.2"/><path d="M6.5 8h8M10.5 8v9"/><path d="M17 9v8M15.6 9h2.8M15.6 17h2.8"/>`,
    'watermark-pdf': `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 9.5s3.3 3.4 3.3 6a3.3 3.3 0 0 1-6.6 0c0-2.6 3.3-6 3.3-6z"${F}/>`,
    'page-numbers': `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 10.5h7"/>` + TW(12, 18.6, 6.4, '123'),
    'crop-pdf': `<rect x="8" y="6" width="10" height="10"${F} stroke="none"/><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>`,
    'edit-metadata': `<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"${F}/><circle cx="7.5" cy="7.5" r="1.5"/>`,
    'protect-pdf': `<rect x="4" y="11" width="16" height="10" rx="2"${F}/><path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2.5"/><circle cx="12" cy="15" r=".6"/>`,
    'unlock-pdf': `<rect x="4" y="11" width="16" height="10" rx="2"${F}/><path d="M8 11V7a4 4 0 0 1 7.75-1.4M12 15v2.5"/><circle cx="12" cy="15" r=".6"/>`,
    'pdf-to-word': conv('pdf', 'DOC'),
    'pdf-to-jpg': conv('pdf', 'JPG'),
    'pdf-to-png': conv('pdf', 'PNG'),
    'pdf-to-text': conv('pdf', 'TXT'),
    'jpg-to-pdf': conv('image', 'PDF'),
    'word-to-pdf': conv('word', 'PDF'),
    'text-to-pdf': conv('text', 'PDF'),
    'ocr-pdf': '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M4 12h16" stroke-opacity=".45"/>' + TW(12, 15.2, 8, 'Aa'),
    'image-to-text': conv('image', 'TXT'),
    'compress-image': `<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"${F}/><circle cx="14.3" cy="9.7" r="1"/><path d="m7 16 3-3 2.4 2.4 1.4-1.4 3.2 3.2"/><path d="M2.5 2.5 6 6M3 6h3V3M21.5 2.5 18 6M21 6h-3V3M2.5 21.5 6 18M3 18h3v3M21.5 21.5 18 18M21 18h-3v3"/>`,
    'convert-image': `<rect x="3" y="3" width="11" height="9" rx="1.5"${F}/><path d="m3.5 11 3-3 2 2 1.4-1.4 3.4 3.4"/><rect x="10" y="12" width="11" height="9" rx="1.5"/><path d="M17.5 3.5h1A2.5 2.5 0 0 1 21 6v2.5M19.3 7l1.7 1.7L22.7 7M6.5 20.5h-1A2.5 2.5 0 0 1 3 18v-2.5M4.7 17 3 15.3 1.3 17"/>` + T(15.5, 18.6, 4.8, 'PNG'),
    'resize-image': `<rect x="3" y="9" width="12" height="12" rx="1.6"${F}/><path d="m3.5 19.5 3.5-3.5 2.5 2.5 1.5-1.5 3.5 3.5"/><path d="M13 3h8v8" stroke-dasharray="2 2"/><path d="M14 10l6-6M16.5 4H20v3.5"/>`,
  };
  function svg(name, size = 24, sw = 1.8) {
    return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.textfile}</svg>`;
  }
  const tool = (id, size = 24, sw = 1.8) => TP[id] ? `<svg class="ic ic-tool" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TP[id]}</svg>` : svg('textfile', size, sw);
  function fill(root = document) {
    root.querySelectorAll('[data-icon]').forEach((n) => { if (!n.firstElementChild) n.innerHTML = svg(n.dataset.icon, +n.dataset.size || 24); });
  }
  window.Icons = { svg, tool, fill };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => fill());
  else fill();
})();
