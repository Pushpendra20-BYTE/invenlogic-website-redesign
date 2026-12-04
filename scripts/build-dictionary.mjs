/**
 * One-off importer: builds an English→Hindi phrase dictionary from the live site,
 * by aligning each /en page with its Hindi twin (same template, same order).
 *   node scripts/build-dictionary.mjs <dir with en*.html and hi_*.html>
 * Output: content/i18n-hi.json  ({ "English phrase": "हिंदी वाक्य" })
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = process.argv[2];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function lines(file) {
  let h = readFileSync(file, 'utf8');
  const b = h.match(/<body[\s\S]*<\/body>/i);
  if (b) h = b[0];
  h = h.replace(/<(script|style|svg|noscript|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(h[1-6]|p|div|section|article|br|tr|td|th|li|summary|details|blockquote|figcaption|button|a|label|option|span|nav|header|footer|ul|ol|dt|dd|h)[^>]*>/gi, '\n')
    .replace(/<\/(h[1-6]|p|div|li|button|a|label|option|span|td|th|summary)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&rarr;/g, '→').replace(/&middot;/g, '·').replace(/&#8377;|&#x20b9;/gi, '₹');
  return h.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && l.length < 900);
}

const hasLatin = (s) => /[A-Za-z]{2,}/.test(s);
const hasDeva = (s) => /[ऀ-ॿ]/.test(s);

// LCS on exact-equal lines → anchors
function anchors(A, B) {
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push([i, j]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  return out;
}

const votes = new Map(); // en -> Map(hi -> count)
const digits = (s) => (s.match(/\d+/g) || []).sort().join(',');
const vote = (en, hi) => {
  if (!hasLatin(en) || !hasDeva(hi) || en === hi) return;
  // sanity filters against misalignment
  if (digits(en) !== digits(hi)) return;
  const r = hi.length / en.length;
  if (r < 0.55 || r > 2.1) return;
  if (/[.?!]$/.test(en) !== /[.?!।]$/.test(hi) && en.length > 40) return;
  if (!votes.has(en)) votes.set(en, new Map());
  const m = votes.get(en);
  m.set(hi, (m.get(hi) || 0) + 1);
};

let pagesUsed = 0, pairs = 0;
for (const f of readdirSync(SRC)) {
  if (!/^en(_.+)?\.html$/.test(f)) continue;
  const hiName = f === 'en.html' ? 'hi_home.html' : f.replace(/^en_/, 'hi_');
  if (!existsSync(join(SRC, hiName))) continue;
  const A = lines(join(SRC, f));
  const B = lines(join(SRC, hiName));
  const an = [[-1, -1], ...anchors(A, B), [A.length, B.length]];
  pagesUsed++;
  for (let k = 0; k < an.length - 1; k++) {
    const [a0, b0] = an[k], [a1, b1] = an[k + 1];
    const segA = A.slice(a0 + 1, a1), segB = B.slice(b0 + 1, b1);
    if (segA.length && segA.length === segB.length) segA.forEach((en, x) => { vote(en, segB[x]); pairs++; });
  }
}

const dict = {};
for (const [en, m] of votes) {
  const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  dict[en] = best[0];
}
writeFileSync(join(ROOT, 'content/i18n-hi.json'), JSON.stringify(dict, null, 1));
console.log(`pages aligned: ${pagesUsed} | aligned pairs: ${pairs} | dictionary entries: ${Object.keys(dict).length}`);
const sample = Object.entries(dict).filter(([k]) => k.length > 25).slice(0, 12);
sample.forEach(([k, v]) => console.log(`  ${k.slice(0, 70)}  →  ${v.slice(0, 70)}`));
