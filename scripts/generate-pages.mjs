/**
 * Generates the templated pages from content/*.json:
 *   features/<slug>.html   (17 module pages)
 *   industries/<slug>.html (7 industry pages)
 *   compare/<slug>.html    (6 comparison pages)
 * Run: npm run generate   (also runs automatically before `npm run build`)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (n) => JSON.parse(readFileSync(join(ROOT, 'content', `${n}.json`), 'utf8'));
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SITE = 'https://invenlogic.com/en';

const FEATURE_ICON = {
  inventory: 'i-box', 'gst-billing': 'i-percent', sales: 'i-receipt', purchase: 'i-cart', accounting: 'i-book', reports: 'i-chart',
  dashboard: 'i-monitor', analytics: 'i-chart', ai: 'i-sparkles', mobile: 'i-mobile', security: 'i-shield', automation: 'i-zap',
  crm: 'i-users', payroll: 'i-receipt', attendance: 'i-calendar', manufacturing: 'i-factory', warehouse: 'i-branch',
};
const FEATURE_ORDER = ['inventory', 'gst-billing', 'sales', 'purchase', 'accounting', 'reports', 'dashboard', 'analytics', 'ai', 'mobile', 'security', 'automation', 'crm', 'warehouse', 'manufacturing', 'payroll', 'attendance'];
const INDUSTRY_ICON = { hardware: 'i-wrench', 'electrical-goods': 'i-zap', 'steel-traders': 'i-layers', 'cement-dealers': 'i-factory', 'fmcg-distributors': 'i-truck', 'retail-wholesale-traders': 'i-store', 'industrial-equipment': 'i-settings' };

function page({ title, description, canonical, pageId, source, body, jsonld = [] }) {
  return `<!doctype html>
<html lang="en" class="no-js">
<head>
  <!--@include head-->
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <link rel="canonical" href="${canonical}">
${jsonld.map((j) => `  <script type="application/ld+json">${JSON.stringify(j)}</script>`).join('\n')}
  <script type="module" src="/src/js/main.js"></script>
</head>
<body data-page="${pageId}"${source ? ` data-source="${source}"` : ''} id="top">
  <!--@include sprite-->
  <!--@include header-->
  <main id="main">
${body}
  </main>
  <!--@include footer-->
</body>
</html>
`;
}

const crumbs = (items) => `<nav class="crumbs" aria-label="Breadcrumb" data-hero-in>${items.map(([label, href], i) => (href ? `<a href="${href}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`) + (i < items.length - 1 ? '<svg><use href="#i-chevron"/></svg>' : '')).join('')}</nav>`;
const crumbLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: href ? `https://invenlogic.com${href}` : undefined })) });
const faqLd = (faqs) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
const faqBlock = (faqs, title, lead = '') => `
    <section class="section" style="padding-top:0">
      <div class="container-narrow">
        <div class="section-head center">
          <span class="eyebrow" data-reveal>FAQ</span>
          <h2 class="display display-md" data-split>${esc(title)}</h2>${lead ? `\n          <p class="lead" data-reveal>${esc(lead)}</p>` : ''}
        </div>
        <div data-faq>
${faqs.map((f, i) => `          <details class="faq-item"${i === 0 ? ' open' : ''}><summary>${esc(f.q)}<span class="faq-icon"></span></summary><div class="faq-body"><div>${esc(f.a)}</div></div></details>`).join('\n')}
        </div>
      </div>
    </section>`;

/* ===================== FEATURES ===================== */
function featurePage(f, all) {
  const live = f.items.filter((i) => i.live).length;
  const pct = Math.round((live / f.items.length) * 100);
  const icon = FEATURE_ICON[f.slug] || 'i-layers';
  const items = [['Home', '/index.html'], ['Features', '/features.html'], [f.name]];
  const related = FEATURE_ORDER.filter((s) => s !== f.slug).map((s) => all.find((x) => x.slug === s)).filter(Boolean);
  const visual = f.soon
    ? `<div class="soon-visual" data-hero-in><span class="icon-box"><svg><use href="#${icon}"/></svg></span><b>Dashboard mockup — coming soon</b><span class="small subtle">We share the roadmap honestly rather than promising a date.</span></div>`
    : `<div data-hero-in><!--@include dash-mock--></div>`;
  const body = `
    <section class="page-hero noise">
      <div class="grid-bg"></div>
      <div class="orb orb-blue" style="width:700px;height:700px;right:-250px;top:-300px"></div>
      <div class="container">
        ${crumbs(items)}
        <div class="feat-hero">
          <div>
            <div class="row" data-hero-in style="margin-top:18px">
              <span class="icon-box"><svg><use href="#${icon}"/></svg></span>
              ${f.soon ? '<span class="badge-soon" style="margin:0">Coming soon</span>' : '<span class="badge-live"><span class="dot-pulse"></span>Live today</span>'}
            </div>
            <h1 class="display display-xl" data-split>${esc(f.name)}</h1>
            <p class="lead" data-hero-in>${esc(f.tagline)}</p>
            <div class="row" data-hero-in>
              <a class="btn btn-primary btn-lg" href="${f.soon ? '/contact.html?topic=notify' : '/contact.html'}" data-magnetic><span class="btn-label"><span>${f.soon ? 'Get notified at launch' : 'Book a demo'}</span><span>${f.soon ? 'Get notified at launch' : 'Book a demo'}</span></span><svg class="arrow"><use href="#i-arrow"/></svg></a>
              <a class="btn btn-ghost btn-lg" href="/pricing.html">See pricing</a>
            </div>
          </div>
          ${visual}
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="overview card spotlight" data-reveal>
          <span class="eyebrow">Overview</span>
          <p class="overview-text">${esc(f.overview)}</p>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow" data-reveal>Benefits</span>
          <h2 class="display display-lg" data-split>Why it matters</h2>
        </div>
        <div class="grid grid-${f.benefits.length >= 3 ? 3 : f.benefits.length}" data-stagger>
${f.benefits.map((b, i) => `          <article class="card spotlight benefit" data-tilt><span class="num">0${i + 1}</span><h3 class="display-sm">${esc(b.title)}</h3><p class="muted">${esc(b.text)}</p></article>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="breakdown-head">
          <div class="section-head" style="margin-bottom:0">
            <span class="eyebrow" data-reveal>What's inside</span>
            <h2 class="display display-lg" data-split>Feature breakdown</h2>
            <p class="lead" data-reveal>Every item below is labeled honestly — live today, or on the roadmap.</p>
          </div>
          <div class="ship-meter" data-reveal>
            <div class="row" style="justify-content:space-between"><b><span>${live}</span> <span>live</span></b><span class="subtle"><span>${f.items.length - live}</span> <span>on the roadmap</span></span></div>
            <div class="bar"><i style="width:${pct}%"></i></div>
          </div>
        </div>
        <div class="breakdown" data-stagger>
${f.items.map((it) => `          <div class="bd-item ${it.live ? 'is-live' : 'is-soon'}"><span class="bd-dot"></span><span>${esc(it.name)}</span>${it.live ? '<span class="pill">Live</span>' : '<span class="pill warn">Coming soon</span>'}</div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="section-head center">
          <span class="eyebrow" data-reveal>How it works</span>
          <h2 class="display display-lg" data-split>A simple workflow</h2>
        </div>
        <ol class="flow-steps n${f.steps.length}" data-stagger>
${f.steps.map((s, i) => `          <li class="card"><span class="step-n">${i + 1}</span><p>${esc(s)}</p></li>`).join('\n')}
        </ol>
      </div>
    </section>
${faqBlock(f.faqs, `Questions about ${f.name}`)}

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow" data-reveal>Explore more</span>
          <h2 class="display display-md" data-split>Other modules in InvenLogic</h2>
        </div>
        <div class="related" data-stagger>
${related.map((r) => `          <a class="card spotlight rel" href="/features/${r.slug}.html"><span class="icon-box sm"><svg><use href="#${FEATURE_ICON[r.slug] || 'i-layers'}"/></svg></span><span><b>${esc(r.name)}</b>${r.soon ? ' <span class="badge-soon">Soon</span>' : ''}<small>${esc(r.tagline)}</small></span></a>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="cta-band" data-reveal="scale">
          <div class="grid-bg"></div>
          <h2 class="display display-lg">${esc(f.ctaTitle)}</h2>
          <div class="row">
            <a class="btn btn-white btn-lg" href="${f.soon ? '/contact.html?topic=notify' : '/contact.html'}" data-magnetic><span class="btn-label"><span>${esc(f.ctaPrimary)}</span><span>${esc(f.ctaPrimary)}</span></span><svg class="arrow"><use href="#i-arrow"/></svg></a>
            <a class="btn btn-ghost btn-lg" href="/contact.html?topic=sales">Talk to sales</a>
          </div>
        </div>
      </div>
    </section>`;
  return page({
    title: `${f.name}${f.soon ? ' (Coming soon)' : ''} — InvenLogic`,
    description: f.overview,
    canonical: `${SITE}/features/${f.slug}`,
    pageId: 'features',
    body,
    jsonld: [crumbLd(items), faqLd(f.faqs)],
  });
}

/* ===================== INDUSTRIES ===================== */
function industryPage(d, all) {
  const icon = INDUSTRY_ICON[d.slug] || 'i-store';
  const items = [['Home', '/index.html'], ['Industries', '/all-in-one-business-software.html#industries'], [d.name]];
  const others = all.filter((x) => x.slug !== d.slug);
  const body = `
    <section class="page-hero noise">
      <div class="grid-bg"></div>
      <div class="orb orb-green" style="width:700px;height:700px;right:-250px;top:-300px;opacity:.4"></div>
      <div class="container">
        ${crumbs(items)}
        <div class="feat-hero">
          <div>
            <div class="row" data-hero-in style="margin-top:18px"><span class="icon-box"><svg><use href="#${icon}"/></svg></span><span class="eyebrow" style="margin:0">${esc(d.eyebrow)}</span></div>
            <h1 class="display display-xl" data-split>${esc(d.title)}</h1>
            <p class="lead" data-hero-in>${esc(d.intro)}</p>
            <div class="row" data-hero-in>
              <a class="btn btn-primary btn-lg" href="#demo" data-magnetic><span class="btn-label"><span>Book a demo</span><span>Book a demo</span></span><svg class="arrow"><use href="#i-arrow"/></svg></a>
              <a class="btn btn-ghost btn-lg" href="/pricing.html">See pricing</a>
            </div>
          </div>
          <div data-hero-in><!--@include dash-mock--></div>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow" data-reveal>The reality</span>
          <h2 class="display display-lg" data-split>${esc(d.problemsTitle)}</h2>
        </div>
        <div class="leaks" data-stagger>
${d.problems.map((p, i) => `          <div class="card spotlight" data-tilt><span class="big">0${i + 1}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="section-head center">
          <span class="eyebrow" data-reveal>Built for this</span>
          <h2 class="display display-lg" data-split>How InvenLogic fits</h2>
        </div>
        <div class="grid grid-2" data-stagger>
${d.fits.map((p) => `          <div class="card spotlight fit"><span class="icon-box sm"><svg><use href="#i-check"/></svg></span><div><h3 class="display-sm">${esc(p.title)}</h3><p class="muted" style="margin-top:6px">${esc(p.text)}</p></div></div>`).join('\n')}
        </div>
        <p class="center muted" style="text-align:center;margin-top:24px" data-reveal>Curious how this compares to running everything separately? See how InvenLogic works as an <a class="link-arrow" style="display:inline-flex" href="/all-in-one-business-software.html">all-in-one business software</a>, or read about the <a class="link-arrow" style="display:inline-flex" href="/15-day-stock-challenge.html">15-day stock accuracy challenge</a>.</p>
      </div>
    </section>
${faqBlock(d.faqs, `FAQ: ${d.name}`)}

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="section-head"><span class="eyebrow" data-reveal>Other industries</span><h2 class="display display-md" data-split>See how InvenLogic fits other trades</h2></div>
        <div class="related" data-stagger>
${others.map((o) => `          <a class="card spotlight rel" href="/industries/${o.slug}.html"><span class="icon-box sm"><svg><use href="#${INDUSTRY_ICON[o.slug] || 'i-store'}"/></svg></span><span><b>${esc(o.name)}</b><small>${esc(o.eyebrow)}</small></span></a>`).join('\n')}
          <a class="card spotlight rel" href="/pharmacy.html"><span class="icon-box sm"><svg><use href="#i-pill"/></svg></span><span><b>Pharmacies</b><small>For pharmacy chains · 2–10 outlets</small></span></a>
        </div>
      </div>
    </section>

    <!--@include early-access-->`;
  return page({
    title: `${d.name} Inventory & GST Billing Software — InvenLogic`,
    description: d.intro,
    canonical: `${SITE}/industries/${d.slug}`,
    pageId: 'industries',
    source: `industry-${d.slug}`,
    body,
    jsonld: [crumbLd(items), faqLd(d.faqs)],
  });
}

/* ===================== COMPARE ===================== */
function comparePage(c, all) {
  const items = [['Home', '/index.html'], ['Compare', '/all-in-one-business-software.html#compare'], [c.title]];
  const others = all.filter((x) => x.slug !== c.slug);
  const body = `
    <section class="page-hero center noise">
      <div class="grid-bg"></div>
      <div class="orb orb-blue" style="width:700px;height:700px;left:50%;top:-320px;translate:-50% 0"></div>
      <div class="container">
        ${crumbs(items)}
        <div class="vs-mark" data-hero-in><span class="vs-logo"><img src="/brand/logo-mark.png" alt="" width="40" height="40"></span><span class="vs">vs</span><span class="vs-comp">${esc(c.competitor.split(' ')[0])}</span></div>
        <h1 class="display display-xl" data-split>InvenLogic vs <span class="accent">${esc(c.competitor)}</span></h1>
        <p class="lead" data-hero-in>${esc(c.intro)}</p>
      </div>
    </section>

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="notice" data-reveal><span class="icon-box sm" style="background:rgba(255,181,71,.12)"><svg style="color:var(--saffron)"><use href="#i-shield"/></svg></span><p>${esc(c.note)}</p></div>
        <div class="table-wrap vs-table" data-reveal style="margin-top:18px">
          <table class="table">
            <thead><tr><th>Feature</th><th><span class="th-brand"><img src="/brand/logo-mark.png" alt="" width="18" height="18">InvenLogic</span></th><th>${esc(c.competitor)}</th></tr></thead>
            <tbody>
${c.rows.map((r) => `              <tr><td>${esc(r.feature)}</td><td><span class="yes">✓</span> ${esc(r.invenlogic)}</td><td><span class="pill warn">Pending verification</span></td></tr>`).join('\n')}
            </tbody>
          </table>
        </div>
        <p class="muted" style="margin-top:18px" data-reveal>See the full feature set on the <a class="link-arrow" style="display:inline-flex" href="/features.html">features page</a>, or check current <a class="link-arrow" style="display:inline-flex" href="/pricing.html">pricing and plans</a>.</p>
      </div>
    </section>
${faqBlock(c.faqs, `FAQ: InvenLogic vs ${c.competitor}`)}

    <section class="section" style="padding-top:0">
      <div class="container">
        <div class="section-head"><span class="eyebrow" data-reveal>Other comparisons</span><h2 class="display display-md" data-split>Compare InvenLogic to what you use today</h2></div>
        <div class="related" data-stagger>
${others.map((o) => `          <a class="card spotlight rel" href="/compare/${o.slug}.html"><span class="icon-box sm"><svg><use href="#i-layers"/></svg></span><span><b>${esc(o.title)}</b><small>Feature-by-feature, honestly labelled</small></span></a>`).join('\n')}
        </div>
      </div>
    </section>

    <!--@include early-access-->`;
  return page({
    title: `${c.title} — Honest Feature Comparison | InvenLogic`,
    description: c.intro,
    canonical: `${SITE}/compare/${c.slug}`,
    pageId: 'compare',
    source: `compare-${c.slug}`,
    body,
    jsonld: [crumbLd(items), faqLd(c.faqs)],
  });
}

/* ===================== WRITE ===================== */
const out = (dir, slug, html) => { mkdirSync(join(ROOT, dir), { recursive: true }); writeFileSync(join(ROOT, dir, `${slug}.html`), html); };
const features = load('features');
const industries = load('industries');
const compares = load('compare');
features.forEach((f) => out('features', f.slug, featurePage(f, features)));
industries.forEach((d) => out('industries', d.slug, industryPage(d, industries)));
compares.forEach((c) => out('compare', c.slug, comparePage(c, compares)));
console.log(`generated ${features.length} feature, ${industries.length} industry, ${compares.length} compare pages`);
