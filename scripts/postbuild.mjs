/**
 * Post-build: reshape dist/ to mirror the live site's URL structure.
 *   Hindi  (default) → /            /about        /features/inventory
 *   English          → /en          /en/about     /en/features/inventory
 * Clean URLs (no .html), canonical + hreflang + og:url per page, language switch
 * targets, sitemap.xml and robots.txt. Host with clean URLs enabled
 * (firebase.json `cleanUrls: true` is provided).
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const SITE = 'https://invenlogic.com';

const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) { if (n !== 'assets') walk(f); } else if (n.endsWith('.html')) files.push(f); } })(DIST);

// page key = clean path without language, e.g. "/", "/about", "/features/inventory"
const keyOf = (relPath) => { const p = '/' + relPath.replace(/\\/g, '/').replace(/\.html$/, ''); return p === '/index' ? '/' : p.replace(/\/index$/, '/'); };
const urlFor = (lang, key) => (lang === 'en' ? (key === '/' ? '/en' : `/en${key}`) : key);

const pages = files.map((f) => {
  const rel = relative(DIST, f).replace(/\\/g, '/');
  const isHi = rel.startsWith('hi/');
  const key = keyOf(isHi ? rel.slice(3) : rel);
  return { src: f, lang: isHi ? 'hi' : 'en', key, html: readFileSync(f, 'utf8') };
});

const out = [];
for (const p of pages) {
  let h = p.html;
  // Hindi sources link with /hi/... ; English sources link with /... → both become clean
  // on Hindi pages every link was rewritten to /hi/…, so a remaining plain link is an explicit English link
  h = h.replace(/href="(\/(?!hi\/)[\w\-/]*?\.html)([?#][^"]*)?"/g, (m, path, rest = '') => `href="${urlFor('en', keyOf(path.slice(1)))}${rest}"`);
  h = h.replace(/href="\/hi(\/[\w\-/]*?\.html)([?#][^"]*)?"/g, (m, path, rest = '') => `href="${urlFor('hi', keyOf(path.slice(1)))}${rest}"`);
  const self = urlFor(p.lang, p.key);
  const other = urlFor(p.lang === 'hi' ? 'en' : 'hi', p.key);
  // language switch → counterpart page
  h = h.replace(/(<a[^>]*?)href="[^"]*"([^>]*data-lang-switch)/g, `$1href="${other}"$2`);
  // runtime URL helpers
  h = h.replace(/<meta name="il-base" content="[^"]*">/, `<meta name="il-base" content="${p.lang === 'en' ? '/en' : ''}">`).replace(/<meta name="il-ext" content="[^"]*">/, '<meta name="il-ext" content="">');
  // canonical, hreflang, og:url
  const canonical = `${SITE}${self === '/' ? '/' : self}`;
  const hiUrl = `${SITE}${urlFor('hi', p.key)}`;
  const enUrl = `${SITE}${urlFor('en', p.key)}`;
  h = h.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${canonical}">`);
  const alt = `<link rel="alternate" hreflang="hi-IN" href="${hiUrl}">\n<link rel="alternate" hreflang="en-IN" href="${enUrl}">\n<link rel="alternate" hreflang="x-default" href="${hiUrl}">\n<meta property="og:url" content="${canonical}">\n<meta property="og:locale" content="${p.lang === 'hi' ? 'hi_IN' : 'en_IN'}">`;
  // admin is English-only and internal: no language alternates
  if (!/data-admin/.test(h)) h = h.replace('</head>', `${alt}\n</head>`);
  out.push({ ...p, html: h, dest: join(DIST, p.lang === 'en' ? 'en' : '', p.key === '/' ? 'index.html' : `${p.key.slice(1)}.html`) });
}

// move: delete old html files, then write the new layout
for (const p of pages) rmSync(p.src, { force: true });
rmSync(join(DIST, 'hi'), { recursive: true, force: true });
for (const p of out) { mkdirSync(dirname(p.dest), { recursive: true }); writeFileSync(p.dest, p.html); }

// sitemap + robots
const today = new Date().toISOString().slice(0, 10);
const indexable = out.filter((p) => !/noindex/.test(p.html));
const keys = [...new Set(indexable.map((p) => p.key))].sort();
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${keys.flatMap((k) => ['hi', 'en'].map((lang) => `  <url><loc>${SITE}${urlFor(lang, k)}</loc><lastmod>${today}</lastmod><xhtml:link rel="alternate" hreflang="hi-IN" href="${SITE}${urlFor('hi', k)}"/><xhtml:link rel="alternate" hreflang="en-IN" href="${SITE}${urlFor('en', k)}"/></url>`)).join('\n')}
</urlset>
`;
writeFileSync(join(DIST, 'sitemap.xml'), xml);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`postbuild: ${out.filter((p) => p.lang === 'hi').length} Hindi pages at /, ${out.filter((p) => p.lang === 'en').length} English pages at /en, sitemap ${keys.length * 2} URLs`);
