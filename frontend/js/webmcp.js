/* PDF Simpler – WebMCP: registers tools for in-browser AI agents (navigator.modelContext).
 * Loaded on every page (server/seo.js adds it to rendered pages). Does nothing in browsers without WebMCP.
 * Files are never touched here: the tools describe the toolkit and open a tool page for the user. */
(function () {
  'use strict';
  var LANGS = ['de', 'en', 'fr', 'es', 'it', 'tr', 'pl', 'ar'];

  function tools() { return (window.Tools && window.Tools.TOOLS) || []; }
  function tr(key, fallback) {
    try { if (window.I18N && I18N.t) { var s = I18N.t(key); if (s && s !== key) return String(s).replace(/<[^>]*>/g, ''); } } catch (e) { /* ignore */ }
    return fallback;
  }
  function currentLang() { return (window.I18N && I18N.lang) || document.documentElement.lang || 'de'; }
  function urlFor(slug, lang) { return location.origin + '/' + slug + (lang && lang !== 'de' ? '?lang=' + lang : ''); }
  function result(obj) { return { content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }] }; }
  function find(id) {
    var list = tools();
    for (var i = 0; i < list.length; i++) if (list[i].slug === id || list[i].id === id) return list[i];
    return null;
  }

  function definitions() {
    return [
      {
        name: 'list_pdf_tools',
        description: 'List all PDF and image tools on PDF Simpler (merge, split, compress, sign, convert, OCR …) with id, name, description and URL. Files are processed locally in the browser and never uploaded.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        execute: function () {
          var lang = currentLang();
          return result(tools().map(function (x) {
            return { id: x.id, slug: x.slug, category: x.cat, name: tr('tool.' + x.id + '.name', x.id), description: tr('tool.' + x.id + '.desc', ''), url: urlFor(x.slug, lang) };
          }));
        }
      },
      {
        name: 'open_pdf_tool',
        description: 'Open one PDF Simpler tool in this tab so the user can drop in their file. Pass the slug (e.g. pdf-zusammenfuegen) or id (e.g. merge-pdf) from list_pdf_tools.',
        inputSchema: {
          type: 'object',
          properties: {
            tool: { type: 'string', description: 'Tool slug or id from list_pdf_tools.' },
            lang: { type: 'string', enum: LANGS, description: 'Interface language (default: current page language).' }
          },
          required: ['tool'],
          additionalProperties: false
        },
        execute: function (input) {
          var x = find(input && input.tool);
          if (!x) return result('Unknown tool "' + (input && input.tool) + '". Call list_pdf_tools for valid ids.');
          var url = urlFor(x.slug, (input && input.lang) || currentLang());
          setTimeout(function () { location.href = url; }, 50);
          return result('Opening ' + url);
        }
      },
      {
        name: 'get_pricing_info',
        description: 'Get PDF Simpler plan, privacy and contact information: free tier limits, Pro plan and where to see current prices.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        execute: function () {
          return result({
            free: 'All tools with a free account: up to 20 tasks per 24 hours, no watermark.',
            pro: 'Unlimited use, monthly or yearly, cancel any time. Current prices: ' + location.origin + '/pricing.html',
            privacy: 'Files are processed in the browser and never leave the device.',
            contact: { email: 'info@pdfsimpler.com', page: location.origin + '/kontakt' }
          });
        }
      }
    ];
  }

  var done = false;
  function register() {
    var mc = navigator.modelContext;
    if (done || !mc) return;
    done = true;
    var defs = definitions();
    if (typeof mc.registerTool === 'function') {
      defs.forEach(function (d) { try { mc.registerTool(d); } catch (e) { /* already registered */ } });
    } else if (typeof mc.provideContext === 'function') {
      try { mc.provideContext({ tools: defs }); } catch (e) { /* ignore */ }
    }
  }

  // Register as early as possible; tools.js and i18n are read lazily when a tool runs.
  register();
  if (!done) document.addEventListener('DOMContentLoaded', register);
})();
