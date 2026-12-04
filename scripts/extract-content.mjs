/**
 * One-off importer: turns the text extracted from the live invenlogic.com /en pages
 * into structured JSON under content/. Usage:
 *   node scripts/extract-content.mjs <dir-with-en_*.txt>
 * The generated JSON is the source of truth afterwards (edit it directly).
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = process.argv[2];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(ROOT, 'content'), { recursive: true });
const read = (n) => readFileSync(join(SRC, `${n}.txt`), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
const STOP = ['Early access', 'Curious how', 'See the full feature set'];
const idx = (L, pred, from = 0) => { for (let i = from; i < L.length; i++) if (pred(L[i])) return i; return -1; };

/* ---------------- Features ---------------- */
function parseFeature(slug) {
  const L = read(`en_features_${slug}`);
  const h1 = idx(L, (l) => l.startsWith('# '));
  const soon = L.slice(0, h1).includes('Coming soon');
  const name = L[h1].slice(2);
  const tagline = L[h1 + 1];
  const ov = idx(L, (l) => l === '## Overview');
  const overview = L[ov + 1];
  const why = idx(L, (l) => l === '## Why it matters');
  const benefits = [];
  let i = why + 1;
  while (L[i] && L[i].startsWith('### ')) { benefits.push({ title: L[i].slice(4), text: L[i + 1] }); i += 2; }
  const fb = idx(L, (l) => l === '## Feature breakdown');
  const items = [];
  i = fb + 2;
  while (L[i] && L[i] !== 'How it works' && !L[i].startsWith('## ')) {
    if (/ Coming soon$/.test(L[i])) { items.push({ name: L[i].replace(/ Coming soon$/, ''), live: false }); i += 1; }
    else if (L[i + 1] === 'Live') { items.push({ name: L[i], live: true }); i += 2; }
    else i += 1;
  }
  const wf = idx(L, (l) => l === '## A simple workflow');
  const steps = [];
  i = wf + 1;
  while (L[i] && /^- \d+$/.test(L[i])) { steps.push(L[i + 1]); i += 2; }
  const fq = idx(L, (l) => l.startsWith('## Questions about'));
  const faqs = [];
  i = fq + 1;
  while (L[i] && !L[i].startsWith('## ')) { faqs.push({ q: L[i], a: L[i + 1] }); i += 2; }
  const ctaTitle = (L[i] || '').replace(/^## /, '');
  const ctaPrimary = L[i + 1] || 'Book a demo';
  return { slug, name, soon, tagline, overview, benefits, items, steps, faqs, ctaTitle, ctaPrimary };
}

/* ---------------- Industries ---------------- */
function parseIndustry(slug) {
  const L = read(`en_industries_${slug}`);
  const h1 = idx(L, (l) => l.startsWith('# '));
  const crumb = L[h1 - 2];
  const eyebrow = L[h1 - 1];
  const title = L[h1].slice(2);
  const intro = L[h1 + 1];
  const pr = idx(L, (l) => l.startsWith('## Three problems'));
  const problemsTitle = L[pr].slice(3);
  const problems = [];
  let i = pr + 1;
  while (L[i] && L[i].startsWith('## ') && !L[i].startsWith('## How InvenLogic')) { problems.push({ title: L[i].slice(3), text: L[i + 1] }); i += 2; }
  const fit = idx(L, (l) => l === '## How InvenLogic fits');
  const fits = [];
  i = fit + 1;
  while (L[i] && L[i].startsWith('## ')) { fits.push({ title: L[i].slice(3), text: L[i + 1] }); i += 2; }
  const fq = idx(L, (l) => l.startsWith('## FAQ'));
  const faqs = [];
  i = fq + 1;
  while (L[i] && !STOP.some((s) => L[i].startsWith(s)) && !L[i].startsWith('## ')) { faqs.push({ q: L[i], a: L[i + 1] }); i += 2; }
  return { slug, name: crumb, eyebrow, title, intro, problemsTitle, problems, fits, faqs };
}

/* ---------------- Compare ---------------- */
function parseCompare(slug) {
  const L = read(`en_compare_${slug}`);
  const h1 = idx(L, (l) => l.startsWith('# '));
  const title = L[h1].slice(2);
  const competitor = title.replace(/^InvenLogic vs /, '');
  const intro = L[h1 + 1];
  const note = L[h1 + 2];
  // Table rows come from the HTML cells (the text dump merges columns)
  const html = readFileSync(join(SRC, `en_compare_${slug}.html`), 'utf8');
  const table = (html.match(/<table[\s\S]*?<\/table>/) || [''])[0];
  const clean = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  const rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)].slice(1).map((m) => {
    const c = [...m[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((x) => clean(x[1]));
    return { feature: c[0], invenlogic: c[1], competitor: c[2] };
  });
  let i;
  const fq = idx(L, (l) => l.startsWith('## FAQ'));
  const faqs = [];
  i = fq + 1;
  while (L[i] && !STOP.some((s) => L[i].startsWith(s)) && !L[i].startsWith('## ')) { faqs.push({ q: L[i], a: L[i + 1] }); i += 2; }
  return { slug, competitor, title, intro, note, rows, faqs };
}

const list = (prefix) => readdirSync(SRC).filter((f) => f.startsWith(prefix) && f.endsWith('.txt')).map((f) => f.slice(prefix.length, -4));
const features = list('en_features_').map(parseFeature);
const industries = list('en_industries_').map(parseIndustry);
const compares = list('en_compare_').map(parseCompare);
writeFileSync(join(ROOT, 'content/features.json'), JSON.stringify(features, null, 2));
writeFileSync(join(ROOT, 'content/industries.json'), JSON.stringify(industries, null, 2));
writeFileSync(join(ROOT, 'content/compare.json'), JSON.stringify(compares, null, 2));
for (const f of features) console.log(`feature  ${f.slug.padEnd(14)} soon=${String(f.soon).padEnd(5)} benefits=${f.benefits.length} items=${f.items.length} steps=${f.steps.length} faqs=${f.faqs.length}`);
for (const f of industries) console.log(`industry ${f.slug.padEnd(26)} problems=${f.problems.length} fits=${f.fits.length} faqs=${f.faqs.length}`);
for (const f of compares) console.log(`compare  ${f.slug.padEnd(16)} rows=${f.rows.length} faqs=${f.faqs.length}`);
