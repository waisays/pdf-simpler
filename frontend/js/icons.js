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
  const TOOL = {
    'merge-pdf': 'merge', 'split-pdf': 'split', 'organize-pdf': 'organize', 'rotate-pdf': 'rotate',
    'delete-pages': 'trash', 'extract-pages': 'extract', 'compress-pdf': 'compress', 'sign-pdf': 'sign',
    'add-text': 'text', 'watermark-pdf': 'drop', 'page-numbers': 'hash', 'crop-pdf': 'crop',
    'edit-metadata': 'tag', 'protect-pdf': 'lock', 'unlock-pdf': 'unlock', 'pdf-to-word': 'word',
    'pdf-to-jpg': 'image', 'pdf-to-png': 'image', 'pdf-to-text': 'textfile', 'jpg-to-pdf': 'image',
    'word-to-pdf': 'word', 'text-to-pdf': 'textfile', 'ocr-pdf': 'scan', 'image-to-text': 'eye',
    'compress-image': 'compress', 'convert-image': 'convert', 'resize-image': 'resize',
  };
  function svg(name, size = 24, sw = 1.8) {
    return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.textfile}</svg>`;
  }
  const tool = (id, size, sw) => svg(TOOL[id] || 'textfile', size, sw);
  function fill(root = document) {
    root.querySelectorAll('[data-icon]').forEach((n) => { if (!n.firstElementChild) n.innerHTML = svg(n.dataset.icon, +n.dataset.size || 24); });
  }
  window.Icons = { svg, tool, fill };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => fill());
  else fill();
})();
