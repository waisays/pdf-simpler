/* PDF Simpler – tool registry.
 * Names, descriptions and option labels come from the language files:
 *   tool.<id>.name / tool.<id>.desc / tool.<id>.steps, opt.<key>, choice.<value>
 */
(function () {
  const PDF = '.pdf,application/pdf';
  const IMG = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp';
  const pages = { key: 'pages', type: 'text', placeholder: 'ph.pagesAll', help: 'help.pages' };

  const CATEGORIES = ['organize', 'edit', 'security', 'convert_from', 'convert_to', 'ocr', 'image'];

  const TOOLS = [
    // ── Organize ──
    { id: 'merge-pdf', slug: 'pdf-zusammenfuegen', cat: 'organize', icon: '🧩', color: '#e11d48', accept: PDF + ',' + IMG, multiple: true, sortable: true, op: 'merge', popular: true },
    { id: 'split-pdf', slug: 'pdf-teilen', cat: 'organize', icon: '✂️', color: '#e11d48', accept: PDF, op: 'split', popular: true,
      options: [
        { key: 'mode', type: 'select', choices: ['ranges', 'every', 'all'], default: 'ranges' },
        { key: 'ranges', type: 'text', default: '1-2, 3-', placeholder: 'ph.ranges', help: 'help.ranges', showIf: { mode: 'ranges' } },
        { key: 'every', type: 'number', default: 1, min: 1, showIf: { mode: 'every' } },
      ] },
    { id: 'organize-pdf', slug: 'pdf-sortieren', cat: 'organize', icon: '🗂️', color: '#e11d48', accept: PDF, op: 'organize', pageGrid: 'organize' },
    { id: 'rotate-pdf', slug: 'pdf-drehen', cat: 'organize', icon: '🔄', color: '#e11d48', accept: PDF, op: 'rotate',
      options: [{ key: 'angle', type: 'select', choices: ['90', '180', '270'], default: '90' }, pages] },
    { id: 'delete-pages', slug: 'pdf-seiten-loeschen', cat: 'organize', icon: '🗑️', color: '#e11d48', accept: PDF, op: 'deletePages', pageGrid: 'select' },
    { id: 'extract-pages', slug: 'pdf-seiten-extrahieren', cat: 'organize', icon: '📤', color: '#e11d48', accept: PDF, op: 'extractPages', pageGrid: 'select',
      options: [{ key: 'separate', type: 'select', choices: ['no', 'yes'], default: 'no' }] },

    // ── Edit ──
    { id: 'compress-pdf', slug: 'pdf-komprimieren', cat: 'edit', icon: '🗜️', color: '#16a34a', accept: PDF, op: 'compress', popular: true,
      options: [{ key: 'level', type: 'select', choices: ['low', 'medium', 'high'], default: 'medium', help: 'help.compress' }] },
    { id: 'sign-pdf', slug: 'pdf-unterschreiben', cat: 'edit', icon: '✍️', color: '#16a34a', accept: PDF, op: 'sign', placer: 'signature', popular: true,
      options: [
        { key: 'size', type: 'range', min: 5, max: 60, default: 25, unit: '%' },
        { key: 'applyTo', type: 'select', choices: ['this', 'all'], default: 'this' },
      ] },
    { id: 'edit-pdf', slug: 'pdf-bearbeiten', cat: 'edit', icon: '✏️', color: '#16a34a', accept: PDF, op: 'editPdf', editor: true, prefill: 'readForm', popular: true,
      options: [
        { key: 'flatten', type: 'select', choices: ['no', 'yes'], default: 'no', help: 'help.flatten' },
      ] },
    { id: 'add-text', slug: 'text-in-pdf-einfuegen', cat: 'edit', icon: '🔤', color: '#16a34a', accept: PDF, op: 'addText', placer: 'text',
      options: [
        { key: 'text', type: 'textarea', default: '' , placeholder: 'ph.text' },
        { key: 'fontSize', type: 'number', default: 14, min: 4, max: 144 },
        { key: 'color', type: 'color', default: '#111111' },
        { key: 'bold', type: 'select', choices: ['no', 'yes'], default: 'no' },
        { key: 'applyTo', type: 'select', choices: ['this', 'all'], default: 'this' },
      ] },
    { id: 'watermark-pdf', slug: 'pdf-wasserzeichen', cat: 'edit', icon: '💧', color: '#16a34a', accept: PDF, op: 'watermark',
      options: [
        { key: 'text', type: 'text', default: 'VERTRAULICH', i18nDefault: 'default.watermark' },
        { key: 'fontSize', type: 'number', default: 60, min: 8, max: 200 },
        { key: 'opacity', type: 'range', min: 5, max: 100, default: 25, unit: '%' },
        { key: 'rotation', type: 'select', choices: ['diagonal', 'horizontal'], default: 'diagonal' },
        { key: 'color', type: 'color', default: '#d11a2a' },
        pages,
      ] },
    { id: 'page-numbers', slug: 'pdf-seitenzahlen', cat: 'edit', icon: '🔢', color: '#16a34a', accept: PDF, op: 'pageNumbers',
      options: [
        { key: 'position', type: 'select', choices: ['bottom-center', 'bottom-right', 'bottom-left', 'top-center', 'top-right', 'top-left'], default: 'bottom-center' },
        { key: 'format', type: 'select', choices: ['n', 'n_of_total', 'page_n_of_total'], default: 'page_n_of_total' },
        { key: 'start', type: 'number', default: 1, min: 0 },
        { key: 'fontSize', type: 'number', default: 11, min: 6, max: 48 },
      ] },
    { id: 'crop-pdf', slug: 'pdf-zuschneiden', cat: 'edit', icon: '📐', color: '#16a34a', accept: PDF, op: 'crop',
      options: [
        { key: 'top', type: 'number', default: 10, min: 0, unit: 'mm' },
        { key: 'right', type: 'number', default: 10, min: 0, unit: 'mm' },
        { key: 'bottom', type: 'number', default: 10, min: 0, unit: 'mm' },
        { key: 'left', type: 'number', default: 10, min: 0, unit: 'mm' },
        pages,
      ] },
    { id: 'edit-metadata', slug: 'pdf-metadaten-bearbeiten', cat: 'edit', icon: '🏷️', color: '#16a34a', accept: PDF, op: 'metadata', prefill: 'readMetadata',
      options: [
        { key: 'title', type: 'text', default: '' },
        { key: 'author', type: 'text', default: '' },
        { key: 'subject', type: 'text', default: '' },
        { key: 'keywords', type: 'text', default: '', placeholder: 'ph.keywords' },
      ] },

    // ── Security ──
    { id: 'protect-pdf', slug: 'pdf-passwort-schuetzen', cat: 'security', icon: '🔒', color: '#7c3aed', accept: PDF, op: 'protect',
      options: [
        { key: 'password', type: 'password', default: '' },
        { key: 'password2', type: 'password', default: '' },
      ] },
    { id: 'unlock-pdf', slug: 'pdf-entsperren', cat: 'security', icon: '🔓', color: '#7c3aed', accept: PDF, op: 'unlock',
      options: [{ key: 'password', type: 'password', default: '', help: 'help.unlock' }] },

    // ── Convert from PDF ──
    { id: 'pdf-to-word', slug: 'pdf-in-word', cat: 'convert_from', icon: '📝', color: '#2563eb', accept: PDF, op: 'pdfToWord', popular: true },
    { id: 'pdf-to-jpg', slug: 'pdf-in-jpg', cat: 'convert_from', icon: '🖼️', color: '#2563eb', accept: PDF, op: 'pdfToImages', format: 'jpg', popular: true,
      options: [{ key: 'dpi', type: 'select', choices: ['72', '150', '300'], default: '150' }] },
    { id: 'pdf-to-png', slug: 'pdf-in-png', cat: 'convert_from', icon: '🌄', color: '#2563eb', accept: PDF, op: 'pdfToImages', format: 'png',
      options: [{ key: 'dpi', type: 'select', choices: ['72', '150', '300'], default: '150' }] },
    { id: 'pdf-to-text', slug: 'pdf-in-text', cat: 'convert_from', icon: '📄', color: '#2563eb', accept: PDF, op: 'pdfToText' },

    // ── Convert to PDF ──
    { id: 'jpg-to-pdf', slug: 'jpg-in-pdf', cat: 'convert_to', icon: '🏞️', color: '#ea580c', accept: IMG, multiple: true, sortable: true, op: 'imagesToPdf', popular: true,
      options: [
        { key: 'pageSize', type: 'select', choices: ['a4', 'letter', 'fit'], default: 'a4' },
        { key: 'orientation', type: 'select', choices: ['auto', 'portrait', 'landscape'], default: 'auto', showIf: { pageSize: ['a4', 'letter'] } },
        { key: 'margin', type: 'select', choices: ['none', 'small', 'large'], default: 'small' },
      ] },
    { id: 'word-to-pdf', slug: 'word-in-pdf', cat: 'convert_to', icon: '📃', color: '#ea580c', accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', op: 'wordToPdf', popular: true },
    { id: 'text-to-pdf', slug: 'text-in-pdf', cat: 'convert_to', icon: '🗒️', color: '#ea580c', accept: '.txt,.md,.csv,text/plain', op: 'textToPdf', optionalFile: true,
      options: [
        { key: 'text', type: 'textarea', default: '', placeholder: 'ph.pasteText' },
        { key: 'fontSize', type: 'number', default: 11, min: 6, max: 36 },
      ] },

    // ── OCR ──
    { id: 'ocr-pdf', slug: 'ocr-pdf', cat: 'ocr', icon: '🔍', color: '#0891b2', accept: PDF, op: 'ocrPdf',
      options: [
        { key: 'ocrLang', type: 'select', choices: ['deu', 'eng', 'deu+eng', 'fra', 'spa', 'ita', 'tur', 'pol', 'ara', 'rus', 'ukr'], default: 'deu', help: 'help.ocrLang' },
        { key: 'output', type: 'select', choices: ['pdf', 'text'], default: 'pdf' },
      ] },
    { id: 'image-to-text', slug: 'bild-in-text', cat: 'ocr', icon: '👁️', color: '#0891b2', accept: IMG, multiple: true, op: 'imageToText',
      options: [{ key: 'ocrLang', type: 'select', choices: ['deu', 'eng', 'deu+eng', 'fra', 'spa', 'ita', 'tur', 'pol', 'ara', 'rus', 'ukr'], default: 'deu', help: 'help.ocrLang' }] },

    // ── Images ──
    { id: 'compress-image', slug: 'bild-komprimieren', cat: 'image', icon: '📉', color: '#ca8a04', accept: IMG, multiple: true, op: 'compressImage',
      options: [
        { key: 'quality', type: 'range', min: 10, max: 95, default: 70, unit: '%' },
        { key: 'maxWidth', type: 'number', default: 1920, min: 0, unit: 'px', help: 'help.maxWidth' },
        { key: 'format', type: 'select', choices: ['jpeg', 'webp'], default: 'jpeg' },
      ] },
    { id: 'convert-image', slug: 'bild-umwandeln', cat: 'image', icon: '🔁', color: '#ca8a04', accept: IMG, multiple: true, op: 'convertImage',
      options: [{ key: 'format', type: 'select', choices: ['jpg', 'png', 'webp'], default: 'png' }] },
    { id: 'resize-image', slug: 'bildgroesse-aendern', cat: 'image', icon: '↔️', color: '#ca8a04', accept: IMG, multiple: true, op: 'resizeImage',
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
