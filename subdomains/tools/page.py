"""Writes a content page with the site's partials. usage: import and call page(...)"""
import json, html
def page(path, *, site, title, desc, canonical, h1, body, crumbs, faq=None, article=True, noindex=False, date='2026-12-15'):
    ld = []
    if article:
        ld.append({"@context":"https://schema.org","@type":"Article","headline":h1,"description":desc,"inLanguage":"de","datePublished":date,"dateModified":date,
                   "author":{"@type":"Organization","name":"PDF Simpler","url":"https://pdfsimpler.com/"},"publisher":{"@id":"https://pdfsimpler.com/#organization"},"mainEntityOfPage":canonical})
    ld.append({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":u} for i,(n,u) in enumerate(crumbs)]})
    if faq:
        ld.append({"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in faq]})
    crumbhtml = ' › '.join(f'<a href="{u}">{html.escape(n)}</a>' for n,u in crumbs[:-1]) + ' › ' + html.escape(crumbs[-1][0])
    faqhtml = ''
    if faq:
        faqhtml = '<h2 id="faq">Häufige Fragen</h2><div class="faq">' + ''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q,a in faq) + '</div>'
    doc = f'''<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(desc)}">
  {'<meta name="robots" content="noindex">' if noindex else f'<link rel="canonical" href="{canonical}">'}
  <meta name="theme-color" content="#dd0000">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="{'article' if article else 'website'}">
  <meta property="og:site_name" content="PDF Simpler">
  <meta property="og:title" content="{html.escape(h1)}">
  <meta property="og:description" content="{html.escape(desc)}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="https://{site}.pdfsimpler.com/og.png">
  <meta property="og:locale" content="de_DE">
  <link rel="stylesheet" href="/css/base.css">
''' + ''.join(f'  <script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in ld) + f'''</head>
<body>
<!--@include header-->
  <main id="main" class="narrow content">
    <p class="breadcrumb">{crumbhtml}</p>
    <h1>{h1}</h1>
{body}
{faqhtml}
  </main>
<!--@include footer-->
</body>
</html>
'''
    with open(path,'w',encoding='utf-8') as f: f.write(doc)
