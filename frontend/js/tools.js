/* PDF Simpler – tool registry.
 * Names, descriptions and option labels come from the language files:
 *   tool.<id>.name / tool.<id>.desc / tool.<id>.steps, opt.<key>, choice.<value>
 */
(function () {
  const PDF = '.pdf,application/pdf';
  const IMG = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp';
  const pages = { key: 'pages', type: 'text', placeholder: 'ph.pagesAll', help: 'help.pages' };
  const XLSX = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
  const PPTX = '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation';
  const yesNo = (key, def) => ({ key, type: 'select', choices: ['no', 'yes'], default: def || 'no' });

  const CATEGORIES = ['organize', 'edit', 'security', 'convert_from', 'convert_to', 'ocr', 'image'];

  const TOOLS = [
    // ── Organize ──
    { id: 'merge-pdf', slug: 'pdf-zusammenfuegen', cat: 'organize', icon: '🧩', color: '#e11d48', accept: PDF + ',' + IMG, multiple: true, sortable: true, op: 'merge', popular: true },
    { id: 'split-pdf', slug: 'pdf-teilen', cat: 'organize', icon: '✂️', color: '#ea580c', accept: PDF, op: 'split', popular: true,
      options: [
        { key: 'mode', type: 'select', choices: ['ranges', 'every', 'all'], default: 'ranges' },
        { key: 'ranges', type: 'text', default: '1-2, 3-', placeholder: 'ph.ranges', help: 'help.ranges', showIf: { mode: 'ranges' } },
        { key: 'every', type: 'number', default: 1, min: 1, showIf: { mode: 'every' } },
      ] },
    { id: 'organize-pdf', slug: 'pdf-sortieren', cat: 'organize', icon: '🗂️', color: '#7c3aed', accept: PDF, op: 'organize', pageGrid: 'organize' },
    { id: 'rotate-pdf', slug: 'pdf-drehen', cat: 'organize', icon: '🔄', color: '#0284c7', accept: PDF, op: 'rotate',
      options: [{ key: 'angle', type: 'select', choices: ['90', '180', '270'], default: '90' }, pages] },
    { id: 'delete-pages', slug: 'pdf-seiten-loeschen', cat: 'organize', icon: '🗑️', color: '#b91c1c', accept: PDF, op: 'deletePages', pageGrid: 'select' },
    { id: 'extract-pages', slug: 'pdf-seiten-extrahieren', cat: 'organize', icon: '📤', color: '#0d9488', accept: PDF, op: 'extractPages', pageGrid: 'select',
      options: [{ key: 'separate', type: 'select', choices: ['no', 'yes'], default: 'no' }] },
    { id: 'insert-pages', slug: 'pdf-seiten-einfuegen', cat: 'organize', icon: '➕', color: '#e11d48', accept: PDF + ',' + IMG, multiple: true, sortable: true, op: 'insertPages',
      options: [{ key: 'after', type: 'number', default: 1, min: 0, help: 'help.insertAfter' }] },
    { id: 'compare-pdf', slug: 'pdf-vergleichen', cat: 'organize', icon: '🆚', color: '#e11d48', accept: PDF, multiple: true, sortable: true, op: 'compare', popular: true },

    // ── Edit ──
    { id: 'compress-pdf', slug: 'pdf-komprimieren', cat: 'edit', icon: '🗜️', color: '#16a34a', accept: PDF, op: 'compress', popular: true,
      options: [{ key: 'level', type: 'select', choices: ['low', 'medium', 'high'], default: 'medium', help: 'help.compress' }] },
    { id: 'sign-pdf', slug: 'pdf-unterschreiben', cat: 'edit', icon: '✍️', color: '#1d4ed8', accept: PDF, op: 'sign', placer: 'signature', popular: true,
      options: [
        { key: 'size', type: 'range', min: 5, max: 60, default: 25, unit: '%' },
        { key: 'applyTo', type: 'select', choices: ['this', 'all'], default: 'this' },
      ] },
    { id: 'fill-form', slug: 'pdf-formular-ausfuellen', cat: 'edit', icon: '📋', color: '#4f46e5', accept: PDF, op: 'fillForm', formFill: true, popular: true,
      options: [{ key: 'flatten', type: 'select', choices: ['no', 'yes'], default: 'no', help: 'help.flatten' }] },
    { id: 'edit-pdf', slug: 'pdf-bearbeiten', cat: 'edit', icon: '✏️', color: '#7e22ce', accept: PDF, op: 'editPdf', editor: true, prefill: 'readEditorForm', popular: true,
      options: [
        { key: 'flatten', type: 'select', choices: ['no', 'yes'], default: 'no', help: 'help.flatten' },
      ] },
    { id: 'add-text', slug: 'text-in-pdf-einfuegen', cat: 'edit', icon: '🔤', color: '#9333ea', accept: PDF, op: 'addText', placer: 'text',
      options: [
        { key: 'text', type: 'textarea', default: '' , placeholder: 'ph.text' },
        { key: 'fontSize', type: 'number', default: 14, min: 4, max: 144 },
        { key: 'color', type: 'color', default: '#111111' },
        { key: 'bold', type: 'select', choices: ['no', 'yes'], default: 'no' },
        { key: 'applyTo', type: 'select', choices: ['this', 'all'], default: 'this' },
      ] },
    { id: 'watermark-pdf', slug: 'pdf-wasserzeichen', cat: 'edit', icon: '💧', color: '#0891b2', accept: PDF, op: 'watermark',
      options: [
        { key: 'text', type: 'text', default: 'VERTRAULICH', i18nDefault: 'default.watermark' },
        { key: 'fontSize', type: 'number', default: 60, min: 8, max: 200 },
        { key: 'opacity', type: 'range', min: 5, max: 100, default: 25, unit: '%' },
        { key: 'rotation', type: 'select', choices: ['diagonal', 'horizontal'], default: 'diagonal' },
        { key: 'color', type: 'color', default: '#d11a2a' },
        pages,
      ] },
    { id: 'page-numbers', slug: 'pdf-seitenzahlen', cat: 'edit', icon: '🔢', color: '#a16207', accept: PDF, op: 'pageNumbers',
      options: [
        { key: 'position', type: 'select', choices: ['bottom-center', 'bottom-right', 'bottom-left', 'top-center', 'top-right', 'top-left'], default: 'bottom-center' },
        { key: 'format', type: 'select', choices: ['n', 'n_of_total', 'page_n_of_total'], default: 'page_n_of_total' },
        { key: 'start', type: 'number', default: 1, min: 0 },
        { key: 'fontSize', type: 'number', default: 11, min: 6, max: 48 },
      ] },
    { id: 'crop-pdf', slug: 'pdf-zuschneiden', cat: 'edit', icon: '📐', color: '#db2777', accept: PDF, op: 'crop',
      options: [
        { key: 'top', type: 'number', default: 10, min: 0, unit: 'mm' },
        { key: 'right', type: 'number', default: 10, min: 0, unit: 'mm' },
        { key: 'bottom', type: 'number', default: 10, min: 0, unit: 'mm' },
        { key: 'left', type: 'number', default: 10, min: 0, unit: 'mm' },
        pages,
      ] },
    { id: 'edit-metadata', slug: 'pdf-metadaten-bearbeiten', cat: 'edit', icon: '🏷️', color: '#475569', accept: PDF, op: 'metadata', prefill: 'readMetadata',
      options: [
        { key: 'title', type: 'text', default: '' },
        { key: 'author', type: 'text', default: '' },
        { key: 'subject', type: 'text', default: '' },
        { key: 'keywords', type: 'text', default: '', placeholder: 'ph.keywords' },
      ] },
    { id: 'fill-sign', slug: 'pdf-ausfuellen', cat: 'edit', icon: '🖊️', color: '#16a34a', accept: PDF, op: 'editPdf', editor: true, prefill: 'readEditorForm',
      options: [
        { key: 'flatten', type: 'select', choices: ['no', 'yes'], default: 'no', help: 'help.flatten' },
      ] },
    { id: 'header-footer', slug: 'pdf-kopfzeile-fusszeile', cat: 'edit', icon: '📑', color: '#16a34a', accept: PDF, op: 'headerFooter',
      options: [
        { key: 'headerLeft', type: 'text', default: '', placeholder: 'ph.stamp', help: 'help.stamp' },
        { key: 'headerCenter', type: 'text', default: '' },
        { key: 'headerRight', type: 'text', default: '{date}' },
        { key: 'footerLeft', type: 'text', default: '{file}' },
        { key: 'footerCenter', type: 'text', default: '' },
        { key: 'footerRight', type: 'text', default: '{page} / {pages}' },
        { key: 'fontSize', type: 'number', default: 9, min: 5, max: 36 },
        { key: 'margin', type: 'number', default: 10, min: 2, max: 50, unit: 'mm' },
        { key: 'color', type: 'color', default: '#333333' },
        pages,
      ] },
    { id: 'bates-numbering', slug: 'bates-nummerierung', cat: 'edit', icon: '#️⃣', color: '#16a34a', accept: PDF, multiple: true, sortable: true, op: 'bates',
      options: [
        { key: 'prefix', type: 'text', default: 'DOK-' },
        { key: 'start', type: 'number', default: 1, min: 0 },
        { key: 'digits', type: 'number', default: 6, min: 1, max: 12 },
        { key: 'suffix', type: 'text', default: '' },
        { key: 'position', type: 'select', choices: ['bottom-right', 'bottom-center', 'bottom-left', 'top-right', 'top-center', 'top-left'], default: 'bottom-right' },
        { key: 'fontSize', type: 'number', default: 9, min: 5, max: 36 },
      ] },
    { id: 'flatten-pdf', slug: 'pdf-flatten', cat: 'edit', icon: '🧱', color: '#16a34a', accept: PDF, op: 'flatten',
      options: [
        { key: 'mode', type: 'select', choices: ['forms', 'raster'], default: 'forms', help: 'help.flattenMode' },
        { key: 'dpi', type: 'select', choices: ['150', '200', '300'], default: '200', showIf: { mode: 'raster' } },
      ] },
    { id: 'grayscale-pdf', slug: 'pdf-graustufen', cat: 'edit', icon: '🌗', color: '#16a34a', accept: PDF, op: 'grayscale',
      options: [{ key: 'dpi', type: 'select', choices: ['150', '200', '300'], default: '200' }] },

    // ── Security ──
    { id: 'protect-pdf', slug: 'pdf-passwort-schuetzen', cat: 'security', icon: '🔒', color: '#1e293b', accept: PDF, op: 'protect',
      options: [
        { key: 'password', type: 'password', default: '' },
        { key: 'password2', type: 'password', default: '' },
      ] },
    { id: 'unlock-pdf', slug: 'pdf-entsperren', cat: 'security', icon: '🔓', color: '#c2410c', accept: PDF, op: 'unlock',
      options: [{ key: 'password', type: 'password', default: '', help: 'help.unlock' }] },
    { id: 'redact-pdf', slug: 'pdf-schwaerzen', cat: 'security', icon: '⬛', color: '#7c3aed', accept: PDF, op: 'redact', popular: true,
      options: [
        { key: 'terms', type: 'textarea', default: '', placeholder: 'ph.terms', help: 'help.terms' },
        yesNo('emails'), yesNo('phones'), yesNo('ibans'), yesNo('caseSensitive'),
      ] },

    // ── Convert from PDF ──
    { id: 'pdf-to-word', slug: 'pdf-in-word', cat: 'convert_from', icon: '📝', color: '#2b579a', accept: PDF, op: 'pdfToWord', popular: true },
    { id: 'pdf-to-excel', slug: 'pdf-in-excel', cat: 'convert_from', icon: '📊', color: '#15803d', accept: PDF, op: 'pdfToExcel', popular: true,
      options: [{ key: 'sheets', type: 'select', choices: ['page', 'one'], default: 'page' }] },
    { id: 'pdf-to-ppt', slug: 'pdf-in-powerpoint', cat: 'convert_from', icon: '📽️', color: '#c2410c', accept: PDF, op: 'pdfToPpt' },
    { id: 'pdf-to-jpg', slug: 'pdf-in-jpg', cat: 'convert_from', icon: '🖼️', color: '#d97706', accept: PDF, op: 'pdfToImages', format: 'jpg', popular: true,
      options: [{ key: 'dpi', type: 'select', choices: ['72', '150', '300'], default: '150' }] },
    { id: 'pdf-to-png', slug: 'pdf-in-png', cat: 'convert_from', icon: '🌄', color: '#059669', accept: PDF, op: 'pdfToImages', format: 'png',
      options: [{ key: 'dpi', type: 'select', choices: ['72', '150', '300'], default: '150' }] },
    { id: 'pdf-to-text', slug: 'pdf-in-text', cat: 'convert_from', icon: '📄', color: '#334155', accept: PDF, op: 'pdfToText' },

    // ── Convert to PDF ──
    { id: 'jpg-to-pdf', slug: 'jpg-in-pdf', cat: 'convert_to', icon: '🏞️', color: '#e8590c', accept: IMG, multiple: true, sortable: true, op: 'imagesToPdf', popular: true,
      options: [
        { key: 'pageSize', type: 'select', choices: ['a4', 'letter', 'fit'], default: 'a4' },
        { key: 'orientation', type: 'select', choices: ['auto', 'portrait', 'landscape'], default: 'auto', showIf: { pageSize: ['a4', 'letter'] } },
        { key: 'margin', type: 'select', choices: ['none', 'small', 'large'], default: 'small' },
      ] },
    { id: 'word-to-pdf', slug: 'word-in-pdf', cat: 'convert_to', icon: '📃', color: '#1e40af', accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', op: 'wordToPdf', popular: true },
    { id: 'excel-to-pdf', slug: 'excel-in-pdf', cat: 'convert_to', icon: '📈', color: '#166534', accept: XLSX, op: 'excelToPdf', popular: true,
      options: [
        { key: 'orientation', type: 'select', choices: ['auto', 'portrait', 'landscape'], default: 'auto' },
        { key: 'headerRow', type: 'select', choices: ['yes', 'no'], default: 'yes' },
      ] },
    { id: 'ppt-to-pdf', slug: 'powerpoint-in-pdf', cat: 'convert_to', icon: '🎞️', color: '#b45309', accept: PPTX, op: 'pptToPdf' },
    { id: 'html-to-pdf', slug: 'html-in-pdf', cat: 'convert_to', icon: '🌐', color: '#0e7490', accept: '.html,.htm,text/html', op: 'htmlToPdf' },
    { id: 'scan-to-pdf', slug: 'scan-in-pdf', cat: 'convert_to', icon: '📷', color: '#4338ca', accept: IMG, multiple: true, sortable: true, op: 'scanToPdf',
      options: [
        { key: 'filter', type: 'select', choices: ['document', 'color', 'gray', 'bw'], default: 'document' },
        { key: 'pageSize', type: 'select', choices: ['a4', 'fit'], default: 'a4' },
      ] },
    { id: 'text-to-pdf', slug: 'text-in-pdf', cat: 'convert_to', icon: '🗒️', color: '#6d28d9', accept: '.txt,.md,.csv,text/plain', op: 'textToPdf', optionalFile: true,
      options: [
        { key: 'text', type: 'textarea', default: '', placeholder: 'ph.pasteText' },
        { key: 'fontSize', type: 'number', default: 11, min: 6, max: 36 },
      ] },

    // ── OCR ──
    { id: 'ocr-pdf', slug: 'ocr-pdf', cat: 'ocr', icon: '🔍', color: '#0f766e', accept: PDF, op: 'ocrPdf',
      options: [
        { key: 'ocrLang', type: 'select', choices: ['deu', 'eng', 'deu+eng', 'fra', 'spa', 'ita', 'tur', 'pol', 'ara', 'rus', 'ukr'], default: 'deu', help: 'help.ocrLang' },
        { key: 'output', type: 'select', choices: ['pdf', 'text'], default: 'pdf' },
      ] },
    { id: 'image-to-text', slug: 'bild-in-text', cat: 'ocr', icon: '👁️', color: '#a21caf', accept: IMG, multiple: true, op: 'imageToText',
      options: [{ key: 'ocrLang', type: 'select', choices: ['deu', 'eng', 'deu+eng', 'fra', 'spa', 'ita', 'tur', 'pol', 'ara', 'rus', 'ukr'], default: 'deu', help: 'help.ocrLang' }] },

    // ── Images ──
    { id: 'compress-image', slug: 'bild-komprimieren', cat: 'image', icon: '📉', color: '#4d7c0f', accept: IMG, multiple: true, op: 'compressImage',
      options: [
        { key: 'quality', type: 'range', min: 10, max: 95, default: 70, unit: '%' },
        { key: 'maxWidth', type: 'number', default: 1920, min: 0, unit: 'px', help: 'help.maxWidth' },
        { key: 'format', type: 'select', choices: ['jpeg', 'webp'], default: 'jpeg' },
      ] },
    { id: 'convert-image', slug: 'bild-umwandeln', cat: 'image', icon: '🔁', color: '#be185d', accept: IMG, multiple: true, op: 'convertImage',
      options: [{ key: 'format', type: 'select', choices: ['jpg', 'png', 'webp'], default: 'png' }] },
    { id: 'resize-image', slug: 'bildgroesse-aendern', cat: 'image', icon: '↔️', color: '#0369a1', accept: IMG, multiple: true, op: 'resizeImage',
      options: [
        { key: 'mode', type: 'select', choices: ['percent', 'pixels'], default: 'percent' },
        { key: 'percent', type: 'range', min: 5, max: 200, default: 50, unit: '%', showIf: { mode: 'percent' } },
        { key: 'width', type: 'number', default: 1280, min: 1, unit: 'px', showIf: { mode: 'pixels' } },
        { key: 'height', type: 'number', default: '', min: 1, unit: 'px', showIf: { mode: 'pixels' } },
        { key: 'keepRatio', type: 'select', choices: ['yes', 'no'], default: 'yes', showIf: { mode: 'pixels' } },
      ] },
  ];

  const byId = (id) => TOOLS.find((x) => x.id === id);
  /** Clean German URL of a tool, e.g. /pdf-zusammenfuegen (good for search engines). */
  const url = (id) => `/${(byId(id) || TOOLS[0]).slug}`;
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.Tools = { CATEGORIES, TOOLS, byId, url, bySlug: (slug) => TOOLS.find((x) => x.slug === slug) };
})();
