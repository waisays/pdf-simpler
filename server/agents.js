/*
 * Agent-facing side of the site:
 *  - Markdown versions of pages for clients that send "Accept: text/markdown" (and /index.md)
 *  - RFC 8288 Link headers pointing at llms.txt, the Markdown alternate and the MCP server card
 *  - a small read-only MCP server at /mcp (Streamable HTTP, JSON responses, no auth)
 *  - the MCP Server Card at /.well-known/mcp/server-card.json (SEP-1649)
 * Files are never sent to the server: the MCP tools only describe the tools and hand out links.
 */
const express = require('express');
const config = require('./config');
const org = require('./org');
const seo = require('./seo');
const CONTENT = require('./seo-content');
const pkg = require('../package.json');

const { Tools, t } = seo;
const base = () => config.baseUrl;
const LANGS = ['de', 'en', 'fr', 'es', 'it', 'tr', 'pl', 'ar'];
const strip = (s) => String(s).replace(/<[^>]*>/g, '');
const toolUrl = (slug, lang) => `${base()}/${slug}${lang && lang !== 'de' ? `?lang=${lang}` : ''}`;
const addressLine = () => `${org.address.streetAddress}, ${org.address.postalCode} ${org.address.addressLocality}, Deutschland`;

// ── Markdown ──

function homeMarkdown() {
  return [
    seo.llmsText().trimEnd(),
    '',
    '## Contact',
    `- E-mail: ${org.email}`,
    org.telephone ? `- Phone: ${org.telephone}` : null,
    `- Address: ${addressLine()}`,
    `- About: ${base()}/ueber-uns`,
    `- Contact page: ${base()}/kontakt`,
    `- Imprint: ${base()}/impressum.html · Terms: ${base()}/agb.html · Privacy: ${base()}/datenschutz.html`,
    '',
    '## For agents',
    `- MCP server: ${base()}/mcp (server card: ${base()}/.well-known/mcp/server-card.json)`,
    '- In the browser the site registers WebMCP tools (navigator.modelContext): list_pdf_tools, open_pdf_tool, get_pricing_info.',
    '',
  ].filter((l) => l !== null).join('\n');
}

function toolMarkdown(x, lang) {
  const c = (CONTENT[x.id] || {})[lang === 'de' ? 'de' : 'en'] || null;
  const name = t(lang, `tool.${x.id}.name`);
  const lines = [
    `# ${name} – PDF Simpler`,
    '',
    `> ${strip(t(lang, `tool.${x.id}.desc`))} Runs in the browser – the file never leaves the device.`,
    '',
    `- Open the tool: ${toolUrl(x.slug, lang)}`,
    `- Other languages: ${LANGS.filter((l) => l !== lang).map((l) => `[${l}](${toolUrl(x.slug, l)})`).join(' ')}`,
    `- Price: free with a free account, 20 tasks per 24 hours; Pro unlimited (${base()}/pricing.html)`,
    '',
  ];
  if (c) {
    lines.push(`## ${c.kw}`, '', strip(c.intro), '');
    if (c.faq && c.faq.length) {
      lines.push('## FAQ', '');
      c.faq.forEach(([q, a]) => lines.push(`### ${strip(q)}`, '', strip(a), ''));
    }
  }
  return lines.join('\n');
}

function aboutMarkdown() {
  return [
    '# Über PDF Simpler',
    '',
    `PDF Simpler (${base()}/) bietet ${Tools.TOOLS.length} PDF- und Bildwerkzeuge im Browser: zusammenfügen, teilen, komprimieren, unterschreiben, umwandeln, OCR und mehr.`,
    '',
    '- Die Verarbeitung läuft vollständig im Browser – Dateien werden nicht hochgeladen oder gespeichert.',
    '- Kostenloses Konto: 20 Aufgaben pro 24 Stunden. Pro: unbegrenzt, monatlich kündbar.',
    '- Sprachen: Deutsch, Englisch, Französisch, Spanisch, Italienisch, Türkisch, Polnisch, Arabisch.',
    `- Betreiber mit Sitz in Deutschland (${org.address.addressLocality}). Impressum: ${base()}/impressum.html`,
    `- Kontakt: ${org.email} · ${base()}/kontakt`,
    '',
  ].join('\n');
}

function contactMarkdown() {
  return [
    '# Kontakt – PDF Simpler',
    '',
    `- E-Mail: ${org.email}`,
    org.telephone ? `- Telefon: ${org.telephone}` : null,
    `- Anschrift: ${addressLine()}`,
    `- Impressum: ${base()}/impressum.html`,
    `- Verträge kündigen: ${base()}/kuendigen.html`,
    '',
  ].filter((l) => l !== null).join('\n');
}

/** Markdown for a request path, or null when the page has no Markdown version. */
function markdownFor(pathName, lang) {
  const p = pathName.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (p === '/' || p === '/index' || p === '/index.md') return homeMarkdown();
  if (p === '/ueber-uns') return aboutMarkdown();
  if (p === '/kontakt') return contactMarkdown();
  const x = Tools.bySlug(p.slice(1));
  return x ? toolMarkdown(x, lang) : null;
}

const wantsMarkdown = (req) => /text\/markdown/i.test(req.get('Accept') || '')
  && req.accepts(['text/markdown', 'text/html']) === 'text/markdown';

function linkHeader(pathName) {
  const md = pathName === '/' ? '/index.md' : pathName;
  return [
    `<${base()}/llms.txt>; rel="describedby"; type="text/plain"`,
    `<${base()}${md}>; rel="alternate"; type="text/markdown"`,
    `<${base()}/.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"`,
    `<${base()}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
  ].join(', ');
}

/** Runs before the HTML routes: answers Markdown requests and adds Link headers to pages. */
function negotiate(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const p = req.path;
  if (p.startsWith('/api') || p.startsWith('/js/') || p.startsWith('/css/') || p.startsWith('/vendor/') || p.startsWith('/.well-known/')) return next();
  const lang = LANGS.includes(req.query.lang) ? req.query.lang : 'de';
  const md = markdownFor(p, lang);
  if (md === null) return next();
  res.vary('Accept');
  res.set('Link', linkHeader(p));
  if (p === '/index.md' || wantsMarkdown(req)) {
    res.set('Cache-Control', 'no-cache');
    return res.type('text/markdown; charset=utf-8').send(md);
  }
  next();
}

// ── MCP server ──

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER_INFO = { name: 'pdfsimpler', title: 'PDF Simpler', version: pkg.version };
const INSTRUCTIONS = 'PDF Simpler processes PDFs locally in the user\'s browser, so files are never sent to this server. '
  + 'Use these tools to find the right tool and give the user its link; the user opens it and drops in their file.';

const TOOL_DEFS = [
  {
    name: 'list_pdf_tools',
    title: 'List PDF tools',
    description: 'List all PDF and image tools of PDF Simpler with id, name, description, category and URL.',
    inputSchema: {
      type: 'object',
      properties: { lang: { type: 'string', enum: LANGS, description: 'Language of names and links (default de).' } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_tool_url',
    title: 'Get tool link',
    description: 'Get the link to one PDF Simpler tool, e.g. pdf-zusammenfuegen (merge PDF) or pdf-komprimieren (compress PDF). Accepts the slug or the English id such as merge-pdf.',
    inputSchema: {
      type: 'object',
      properties: {
        tool: { type: 'string', description: 'Tool slug or id from list_pdf_tools.' },
        lang: { type: 'string', enum: LANGS, description: 'Interface language (default de).' },
      },
      required: ['tool'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_pricing_info',
    title: 'Pricing and privacy',
    description: 'Free tier limits, Pro plan, privacy model and business contact details of PDF Simpler.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const textResult = (obj) => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }] });

function callTool(name, args = {}) {
  const lang = LANGS.includes(args.lang) ? args.lang : 'de';
  if (name === 'list_pdf_tools') {
    return textResult(Tools.TOOLS.map((x) => ({
      id: x.id, slug: x.slug, category: x.cat,
      name: strip(t(lang, `tool.${x.id}.name`)), description: strip(t(lang, `tool.${x.id}.desc`)), url: toolUrl(x.slug, lang),
    })));
  }
  if (name === 'get_tool_url') {
    const x = Tools.bySlug(String(args.tool || '')) || Tools.byId(String(args.tool || ''));
    if (!x) return { ...textResult(`Unknown tool "${args.tool}". Call list_pdf_tools for valid ids.`), isError: true };
    return textResult({ id: x.id, name: strip(t(lang, `tool.${x.id}.name`)), url: toolUrl(x.slug, lang) });
  }
  if (name === 'get_pricing_info') {
    return textResult({
      free: `All tools with a free account, ${config.freeLimit} tasks per ${config.windowHours} hours, no watermark.`,
      pro: `Unlimited, ${(config.priceMonthly / 100).toFixed(2)} ${config.currency.toUpperCase()} per month or ${(config.priceYearly / 100).toFixed(2)} per year, cancel any time.`,
      pricingPage: `${base()}/pricing.html`,
      privacy: 'Files are processed in the browser and are never uploaded or stored.',
      contact: { email: org.email, telephone: org.telephone || undefined, address: addressLine(), page: `${base()}/kontakt` },
    });
  }
  return null;
}

const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

function handleRpc(msg) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcError(msg && msg.id, -32600, 'Invalid Request');
  const isNotification = msg.id === undefined || msg.id === null;
  const ok = (result) => (isNotification ? null : { jsonrpc: '2.0', id: msg.id, result });
  const params = msg.params || {};
  switch (msg.method) {
    case 'initialize': {
      const v = PROTOCOL_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOL_VERSIONS[0];
      return ok({ protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOL_DEFS });
    case 'tools/call': {
      const r = callTool(params.name, params.arguments || {});
      if (!r) return isNotification ? null : rpcError(msg.id, -32602, `Unknown tool: ${params.name}`);
      return ok(r);
    }
    default:
      if (msg.method.startsWith('notifications/')) return null;
      return isNotification ? null : rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

function mcpPost(req, res) {
  const body = req.body;
  if (!req.is('json') || body == null || typeof body !== 'object') return res.status(400).json(rpcError(null, -32700, 'Parse error'));
  const replies = (Array.isArray(body) ? body : [body]).map(handleRpc).filter(Boolean);
  if (!replies.length) return res.status(202).end();
  res.json(Array.isArray(body) ? replies : replies[0]);
}

function serverCard() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: '1.0',
    protocolVersion: PROTOCOL_VERSIONS[0],
    name: SERVER_INFO.name,
    title: SERVER_INFO.title,
    serverInfo: SERVER_INFO,
    description: `Find the right PDF Simpler tool (${Tools.TOOLS.length} browser-based PDF and image tools) and get its link, plus pricing and contact details. Read-only; files are never sent to the server.`,
    websiteUrl: `${base()}/`,
    documentationUrl: `${base()}/llms.txt`,
    iconUrl: `${base()}/favicon.svg`,
    endpoint: `${base()}/mcp`,
    transport: { type: 'streamable-http', endpoint: `${base()}/mcp` },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    instructions: INSTRUCTIONS,
    tools: TOOL_DEFS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema })),
    contact: { email: org.email, url: `${base()}/kontakt` },
  };
}

const cors = (req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
};

function mount(app) {
  app.use(negotiate);
  app.get('/.well-known/mcp/server-card.json', cors, (req, res) => {
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(serverCard());
  });
  app.options('/mcp', cors);
  app.post('/mcp', cors, express.json({ limit: '64kb' }), mcpPost,
    // eslint-disable-next-line no-unused-vars
    (err, req, res, next) => res.status(400).json(rpcError(null, -32700, 'Parse error')));
  app.get('/mcp', cors, (req, res) => res.status(405).set('Allow', 'POST').json(rpcError(null, -32000, 'Use POST with JSON-RPC (MCP Streamable HTTP). Server card: /.well-known/mcp/server-card.json')));
}

module.exports = { mount, markdownFor, serverCard, handleRpc };
