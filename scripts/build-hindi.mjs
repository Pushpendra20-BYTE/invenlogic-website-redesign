/**
 * Builds the Hindi site from the English sources.
 *   - pages:    <page>.html, features/*, industries/*, compare/*  →  hi/<same path>
 *   - partials: partials/<name>.html                               →  partials/hi-<name>.html
 * Text is translated with content/i18n-hi.json (phrases aligned from the live
 * Hindi site) plus content/i18n-hi-manual.json (our own strings; wins on conflict).
 * Run: node scripts/build-hindi.mjs [--report]
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPORT = process.argv.includes('--report');
const norm = (s) => String(s).replace(/[‘’′]/g, "'").replace(/[“”]/g, '"').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const auto = JSON.parse(readFileSync(join(ROOT, 'content/i18n-hi.json'), 'utf8'));
const manualPath = join(ROOT, 'content/i18n-hi-manual.json');
const manual = existsSync(manualPath) ? JSON.parse(readFileSync(manualPath, 'utf8')) : {};
const DICT = new Map();
for (const [k, v] of Object.entries(auto)) DICT.set(norm(k), v);
const { __keep = [], __patterns = [], ...manualPairs } = manual;
for (const [k, v] of Object.entries(manualPairs)) DICT.set(norm(k), v);
for (const k of __keep) DICT.set(norm(k), k);
// Patterns: [regex, replacement]; "⟦$1⟧" in the replacement means "translate the capture"
const PATTERNS = __patterns.map(([re, rep]) => [new RegExp(`^${re}$`), rep]);
function applyPatterns(n) {
  for (const [re, rep] of PATTERNS) {
    const m = n.match(re);
    if (!m) continue;
    let out = rep.replace(/\$(\d)/g, (_, i) => m[+i] ?? '');
    out = out.replace(/⟦([^⟧]*)⟧/g, (_, inner) => lookup(norm(inner)) ?? inner);
    return out;
  }
  return null;
}

const missing = new Map(); // phrase -> count
const hasLatin = (s) => /[A-Za-z]{2,}/.test(s);
const SKIP_PHRASE = /^(InvenLogic|GST|IRN|HSN|PAN|IFSC|GSTIN|UPI|POS|API|AI|CRM|HRMS|FMCG|DPDP|ERP|PDF|DOC|DOCX|CSV|XLSX|PO|GRN|CGST|SGST|IGST|ITC|TDS|PF|ESI|SKU|SKUs|P&L|B2B|LinkedIn|YouTube|Instagram|Facebook|WhatsApp|Tally|Vyapar|Marg ERP|Busy|myBillBook|Zoho Inventory|Google Cloud|Claude|Leadfeeder|Web3Forms|support@invenlogic\.com|app\.invenlogic\.com\/dashboard|\+91[\d ]+|INV-\d+.*|CHL-\d+.*|PO-\d+.*|[A-Z]{2,}-\d+.*)$/;

function lookup(n) {
  if (DICT.has(n)) return DICT.get(n);
  const stripped = n.replace(/[.:!?]+$/, '');
  if (stripped !== n && DICT.has(stripped)) return DICT.get(stripped) + (n.endsWith('.') ? '।' : '');
  return null;
}
function T(text) {
  const n = norm(text);
  if (!n || !hasLatin(n)) return null;
  const direct = lookup(n);
  if (direct != null) return direct;
  const pat = applyPatterns(n);
  if (pat != null) return pat;
  // segment fallback: "Accounting — InvenLogic", "Reel 1 · View on Instagram", "A | B"
  const parts = n.split(/(\s+[—|·]\s+)/);
  if (parts.length > 1) {
    let changed = false, ok = true;
    const out = parts.map((p, i) => {
      if (i % 2) return p;
      if (!hasLatin(p) || SKIP_PHRASE.test(p)) return p;
      const hi = lookup(p);
      if (hi == null) { ok = false; return p; }
      changed = true;
      return hi;
    });
    if (ok && changed) return out.join('');
  }
  if (!SKIP_PHRASE.test(n)) missing.set(n, (missing.get(n) || 0) + 1);
  return null;
}

const BLOCK = new Set(['div', 'section', 'article', 'ul', 'ol', 'table', 'thead', 'tbody', 'tr', 'form', 'header', 'footer', 'nav', 'main', 'details', 'aside', 'figure', 'select', 'datalist', 'dl']);
const NOTEXT = new Set(['script', 'style', 'svg', 'noscript', 'template', 'datalist']);

function translateTree($, root) {
  const visit = (el) => {
    const node = $(el);
    const tag = (el.tagName || '').toLowerCase();
    if (NOTEXT.has(tag)) return;
    if (node.is('[data-no-i18n]')) return;
    // whole-block match (keeps formatting loss minimal, preserves icons)
    const elementKids = node.children().toArray();
    const textKids = elementKids.filter((k) => !NOTEXT.has((k.tagName || '').toLowerCase()) && norm($(k).text()));
    const hasBlockDesc = node.find([...BLOCK].join(',')).length > 0;
    const directText = el.children.filter((c) => c.type === 'text').map((c) => c.data).join('').trim();
    if (textKids.length && directText && !hasBlockDesc && !BLOCK.has(tag)) {
      const hi = T(node.text());
      if (hi != null) {
        const icons = elementKids.filter((k) => (k.tagName || '').toLowerCase() === 'svg');
        const iconFirst = icons.length && el.children.indexOf(icons[0]) === 0;
        node.empty();
        if (iconFirst) icons.forEach((i) => node.append(i));
        node.append(document_text($, hi));
        if (!iconFirst) icons.forEach((i) => node.append(' ').append(i));
        return;
      }
      // partial: drop the miss we just recorded for the whole block (children will be tried)
      missing.delete(norm(node.text()));
    }
    el.children.forEach((c) => {
      if (c.type === 'text') {
        const hi = T(c.data);
        if (hi != null) {
          const lead = c.data.match(/^\s*/)[0];
          const trail = c.data.match(/\s*$/)[0];
          c.data = lead + hi + trail;
        }
      } else if (c.type === 'tag') visit(c);
    });
  };
  root.toArray().forEach(visit);
}
const document_text = ($, s) => $('<span></span>').text(s).html();

function translateAttrs($) {
  $('[placeholder],[aria-label],[alt],[title]').each((_, el) => {
    for (const a of ['placeholder', 'aria-label', 'alt', 'title']) {
      const v = $(el).attr(a);
      if (v) { const hi = T(v); if (hi != null) $(el).attr(a, hi); }
    }
  });
  $('meta[name="description"],meta[property="og:title"],meta[property="og:description"]').each((_, el) => {
    const v = $(el).attr('content');
    const hi = v && T(v);
    if (hi) $(el).attr('content', hi);
  });
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).html());
      const walk = (o) => {
        if (Array.isArray(o)) return o.map(walk);
        if (o && typeof o === 'object') { for (const k of Object.keys(o)) o[k] = (typeof o[k] === 'string' && !/^(@|https?:)/.test(o[k]) && !['@type', '@context'].includes(k)) ? (T(o[k]) ?? o[k]) : walk(o[k]); return o; }
        return o;
      };
      $(el).text(JSON.stringify(walk(data)));
    } catch (e) { /* leave as-is */ }
  });
}

function relink($) {
  $('a[href]').each((_, el) => {
    if ($(el).closest('[data-no-i18n]').length) return; // explicit-language links stay as authored
    const h = $(el).attr('href');
    if (/^\/(?!hi\/|brand\/|fonts\/|team\/|src\/)[\w\-/]*\.html([?#].*)?$/.test(h)) $(el).attr('href', '/hi' + h);
  });
}
const rePartials = (html) => html.replace(/<!--@include\s+([\w-]+)\s*-->/g, (_, n) => (n.startsWith('hi-') ? `<!--@include ${n}-->` : `<!--@include hi-${n}-->`));

function processDoc(html, { fragment }) {
  const $ = cheerio.load(html, { decodeEntities: false }, !fragment);
  if (!fragment) {
    $('html').attr('lang', 'hi');
    const canon = $('link[rel="canonical"]').attr('href');
    if (canon) $('link[rel="canonical"]').attr('href', canon.replace('https://invenlogic.com/en/', 'https://invenlogic.com/').replace('https://invenlogic.com/en', 'https://invenlogic.com/'));
    translateTree($, $('head title'));
    translateTree($, $('body'));
  } else {
    translateTree($, $.root().children());
  }
  translateAttrs($);
  relink($);
  // language switch: on Hindi pages it offers English
  $('[data-lang-switch]').each((_, el) => {
    $(el).attr('lang', 'en').attr('hreflang', 'en');
    el.children.forEach((c) => { if (c.type === 'text' && c.data.includes('हिंदी')) c.data = c.data.replace('हिंदी', 'English'); });
  });
  let out = fragment ? $.html() : $.html();
  out = rePartials(out);
  return out;
}

// ---- pages ----
const SKIPDIR = new Set(['node_modules', 'dist', 'partials', 'public', 'src', 'scripts', 'content', 'hi', 'admin', '.git']);
const pages = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const f = join(d, n);
    if (statSync(f).isDirectory()) { if (!SKIPDIR.has(n)) walk(f); } else if (n.endsWith('.html') && n !== 'admin.html') pages.push(f);
  }
})(ROOT);

rmSync(join(ROOT, 'hi'), { recursive: true, force: true });
for (const f of pages) {
  const rel = relative(ROOT, f);
  const out = join(ROOT, 'hi', rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, processDoc(readFileSync(f, 'utf8'), { fragment: false }));
}
// ---- partials ----
for (const n of readdirSync(join(ROOT, 'partials'))) {
  if (!n.endsWith('.html') || n.startsWith('hi-')) continue;
  let html = readFileSync(join(ROOT, 'partials', n), 'utf8');
  if (n === 'head.html') {
    html = html.replace('<meta name="il-base" content="">', '<meta name="il-base" content="/hi">').replace('<link rel="preload" href="/fonts/geist-latin.woff2"', '<link rel="preload" href="/fonts/noto-devanagari.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="/fonts/geist-latin.woff2"');
    writeFileSync(join(ROOT, 'partials', `hi-${n}`), html);
    continue;
  }
  writeFileSync(join(ROOT, 'partials', `hi-${n}`), processDoc(html, { fragment: true }));
}

const total = [...missing.values()].reduce((a, b) => a + b, 0);
console.log(`hindi: ${pages.length} pages + partials | untranslated phrases: ${missing.size} (occurrences ${total})`);
if (REPORT) writeFileSync(join(ROOT, 'content/i18n-hi-missing.json'), JSON.stringify(Object.fromEntries([...missing.entries()].sort((a, b) => b[1] - a[1])), null, 1));
