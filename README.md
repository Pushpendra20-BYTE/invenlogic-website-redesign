# InvenLogic: Website Redesign (v2)

A complete redesign of invenlogic.com. It's a fast, static multi-page site with premium motion, built with **Vite + vanilla JS + GSAP + Lenis**.

## Run

```bash
npm install
cp .env.example .env   # then fill in the Firebase web config values
npm run dev       # http://localhost:5173 (live reload)
npm run build     # production build -> dist/
npm run preview   # serve dist/ at http://localhost:4173
```

> On this machine, Windows Application Control blocks native `.node` binaries, so `package.json` uses `overrides` to swap in the WebAssembly builds of Rollup and esbuild. On a normal machine or CI you can remove the `overrides` block for faster builds. The output is identical.

## Deploy & URL structure (same as the live site)

`npm run build` produces `dist/` in the **live site's URL layout**:

| Language | URLs | Example |
|---|---|---|
| Hindi (default) | `/`, `/about`, `/features/inventory` | `https://invenlogic.com/pricing` |
| English | `/en`, `/en/about`, `/en/features/inventory` | `https://invenlogic.com/en/pricing` |

Every page gets a canonical URL, `hreflang` alternates (hi-IN, en-IN, x-default → Hindi) and `og:url`. `dist/sitemap.xml` lists all 94 URLs, the same count as the live sitemap, and `robots.txt` points to it. Existing Google rankings and shared links keep working.

Host with clean URLs: `firebase.json` is included (`cleanUrls: true`, long cache for hashed assets and fonts), so `firebase deploy --only hosting` works as-is. `npm run preview` serves the same clean URLs locally at http://localhost:4173.

## Hindi version: how it's built

The live site's Hindi pages are the source of the translation:

1. `scripts/build-dictionary.mjs` aligned each live `/en` page with its Hindi twin and produced `content/i18n-hi.json`, about 1,700 phrases in the company's own Hindi.
2. `content/i18n-hi-manual.json` holds the remaining strings (UI labels, our own copy) plus `__patterns` (for example "InvenLogic vs X" → "InvenLogic बनाम X") and `__keep` (names that stay as-is).
3. `scripts/build-hindi.mjs` (runs inside `npm run generate`) translates every page and partial into `hi/` and `partials/hi-*`. Text, attributes, meta and JSON-LD are all covered.
4. `scripts/postbuild.mjs` moves Hindi to `/` and English to `/en`, and writes clean links, canonical, hreflang, the language-switch targets and the sitemap.

JavaScript-rendered text (pricing matrix, reviews, form messages) is translated at runtime by `src/js/i18n.js`. Hindi uses the self-hosted **Noto Sans Devanagari** font, which loads only when Devanagari characters are on the page.

To change copy, edit the English page, then add or adjust its Hindi in `content/i18n-hi-manual.json`. `npm run i18n:report` writes `content/i18n-hi-missing.json` with anything still untranslated. It currently reports **0**.
## Forms: same Firebase backend as the live site

All forms write to the **same Firebase project (`invenlogic-website`), the same collections and the same document fields** as the current invenlogic.com. Your team sees new leads where it already looks. The config is in `.env`. These are the public web keys the live site already ships to every browser.

| Form | Where it goes |
|---|---|
| "Are You Interested?" lead form (home, contact, pharmacy, features) | Firestore `early_access_leads`, with the same `source` values as the live site (`home-final-cta`, `contact-page`, `pharmacy-page`, `features-page`) and `status: "new"`, UTM, device and browser |
| Newsletter | Firestore `newsletter_subscribers` (`source: "footer"`) |
| Careers application | Resume → Storage `resumes/{uuid}/{file}` (PDF/DOC/DOCX, 10 MB max), then Firestore `jobApplications` (`stage: "applied"`) |
| Careers open roles (read) | Firestore `jobs` where `status == "open"`, ordered by `postedAt` |

The Firebase SDK loads lazily, only on form submit or the careers page, so the homepage stays light.

**Action needed (same issue on the live site today):** reading `jobs` returns `permission-denied`. The live careers page shows "Couldn't load open roles right now" for the same reason. To show open roles publicly, add a rule like this to your Firestore rules:

```
match /jobs/{id} { allow read: if resource.data.status == "open"; }
```

Lead, newsletter and application **writes** were verified up to the network request (correct collection and fields). They were intercepted on purpose so no test data went into production. Submit one real enquiry after deploying to confirm end to end.
## Pages (all 47 live pages in Hindi + English, plus portal, admin, thank-you and 404: 125 HTML pages)

| Type | Pages | Source |
|---|---|---|
| Core | `index`, `features`, `pricing`, `pharmacy`, `about`, `contact`, `careers`, `partner` | hand-built HTML |
| Hubs & guides | `all-in-one-business-software`, `15-day-stock-challenge`, `resources`, `faq`, `team`, `customers` | hand-built HTML |
| Legal | `privacy`, `terms`, `cookie-policy` | hand-built HTML |
| Feature modules (17) | `features/<slug>.html` | **generated** from `content/features.json` |
| Industries (7) | `industries/<slug>.html` | **generated** from `content/industries.json` |
| Comparisons (6) | `compare/<slug>.html` | **generated** from `content/compare.json` |

`npm run dev` and `npm run build` run `scripts/generate-pages.mjs` first. To change a module, industry or comparison page, edit its JSON and rebuild. `scripts/extract-content.mjs` is the one-off importer that built the JSON from the live site.

Internal links are root-absolute (`/pricing.html`), so deploy at the domain root. A crawl of the build found 0 broken links, 0 missing anchors, 0 JS errors, and exactly one `<h1>` per page.

## Customer portal & staff admin (same Firebase as the live site)

| Area | Pages | What it does |
|---|---|---|
| Accounts | `login`, `signup`, `forgot-password`, `reset-password` | Firebase Auth email/password. Signup writes `users/{uid}` (`role: user`, `active: true`). "Remember me" switches between local and session persistence. Password reset links point to `/reset-password` (`/en/reset-password` for English). Error messages are the live site's own, in Hindi and English. |
| Customer dashboard | `dashboard` + `dashboard/{profile,company,notifications,security,support}` | Auth-gated. Edit profile and company, upload a photo (`profile-photos/{uid}/…`, 5 MB max), change password with re-authentication, see notifications (`notifications` where `toUid == uid`). |
| Staff admin (English only) | `/en/admin` + `visitor-intelligence`, `users`, `careers`, `careers/jobs`, `careers/applications`, `settings` | Owner, admin, manager and HR only (same `ROLE_PERMISSIONS` as live). **Leads CRM:** realtime list, KPIs, filters, sort, paging, drawer (status, assign, follow-up, notes, activity timeline), bulk actions, CSV export, add lead, `audit_logs`. **Visitor Intelligence:** sessions, intent, companies, sources, status. **Users:** role and active toggles (owner only). **Careers:** KPIs, jobs CRUD, applications (stage, rating, interview notes). **Settings:** `settings/general`. |

Staff log in through the same `/login` and are redirected to `/en/admin`, exactly like the live site. Admin and portal pages are `noindex` and stay out of the sitemap. Firebase code loads only on these pages, never on marketing pages.

**Visitor analytics:** after a visitor accepts analytics in the cookie banner (same `ilg_consent` key as live), `src/js/tracker.js` writes `visitor_sessions` and `visitor_events` with the live site's intent-score algorithm, so Admin → Visitor Intelligence keeps receiving data.

**Not verified end to end:** no staff credentials were available, so the admin panel's data operations have not been tested against production. Its layout and its access gate have been checked. Log in once with an owner account after deploying and click through each section.

## Other production details

- `public/og-image.png`: a 1200×630 share image for WhatsApp, LinkedIn and X previews.
- `404.html`: bilingual, served by Firebase Hosting for unknown URLs.
- Accessibility: axe-core (WCAG 2.1 A/AA) reports 0 violations on the key Hindi and English pages.
- Performance: English pages never download the Devanagari font (the rupee sign was removed from its unicode-range). `content-visibility` skips rendering of below-the-fold sections. Marketing pages transfer about 180–210 KB.
## Structure

```
*.html                      Hand-built pages
features/ industries/ compare/   Generated pages (do not edit by hand, edit content/*.json)
content/                    Page data (features, industries, compare)
scripts/                    generate-pages.mjs, extract-content.mjs
partials/                   head, header (mega menu), footer (+ cookie consent), sprite,
                            lead-form, early-access, faq-list, dash-mock
src/css/                    fonts, base (tokens), components, home, pages
src/js/main.js              entry: wires everything
src/js/motion.js            GSAP: intro, split text, reveals (IntersectionObserver),
                            pinned "5 tools → 1", horizontal features, steps line
src/js/ui.js                header, menus, cursor, magnetic, tilt, spotlight, FAQ, video,
                            lazy map, live feed, resources filter, cookie consent
src/js/hero-gl.js           ~3 KB WebGL aurora shader (lazy, paused off-screen)
src/js/pricing.js           plans, real feature matrix, business-type picker, plan finder
src/js/forms.js             validation + submission (lazy-loads backend.js)
src/js/backend.js           Firebase: leads, newsletter, applications, open jobs
public/                     logo, founder photo, self-hosted fonts
```
## Performance decisions

- About 190 KB total transfer: JS 59 KB gzip, CSS 15 KB gzip, self-hosted variable fonts with preload.
- WebGL loads after the `load` event, is skipped on software renderers and low-memory devices, runs at 30fps on phones, and pauses off-screen.
- Entrance reveals use IntersectionObserver. ScrollTrigger is used only for scrubbed and pinned effects. Below-the-fold motion is wired up after first paint.
- Only transforms and opacity are animated. `content-visibility: auto` is set on below-fold sections. CLS is 0.
- Respects `prefers-reduced-motion`. Smooth scroll is desktop only. A fail-safe shows content if the JS bundle is blocked.

## Content: matches the live site

All page copy is taken verbatim from the live English site (/en): headings, descriptions, FAQ answers, testimonials, About story, vision, mission, founder note, pharmacy, careers, partner, pricing feature matrix and add-ons. Mock UI data (invoice INV-2041, expiry batches, AI suggestion, dashboard figures) also matches the live site.

The live site has these inconsistencies of its own. They are kept as-is because the brief was "same as live". Please decide whether to fix them:
- The home/contact FAQ says paid plans start at **₹1,499** and **Business = unlimited outlets**. The pricing page says paid plans start at **₹299** and Business = 12 users / 10 companies.
- The Free plan is "1 user, 1 company, 100 transactions" on the pricing cards, and "1 user, 1 outlet, 100 SKUs, 50 invoices" in the FAQs.
- About lists **Camera & Staff Tracking** and **Employee Management** as live, while the roadmap lists Employee Management as coming soon.
- Testimonials are labelled *Demo Review / sample*, exactly like the live site.

**Terms of Service:** the live English terms page is broken (it shows untranslated keys like `termsPage.aboutHeading`). `terms.html` is a faithful English translation of the complete 29-section Hindi terms from the live site.
- **Privacy Policy** is verbatim from the live site. It says form submissions go through Web3Forms, but the live site's code actually writes to Firestore, and so does this build. Update the policy text to match.
- **Compare pages:** the competitor column is shown as *Pending verification*, because the live site itself publishes it as an unverified placeholder.
- **Cookie banner** stores the visitor's choice. No analytics or Leadfeeder script is loaded yet. Hook them to the consent:change event when ready.

Team member photos weren't available on the live site, so initials avatars are used. The founder photo comes from the live site. The site is fully bilingual: Hindi at `/` and English at `/en`, both built from the same templates.