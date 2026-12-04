/**
 * Consent-gated visitor analytics — same algorithm, storage keys and Firestore
 * documents as the live site, so Admin → Visitor Intelligence keeps working.
 *   localStorage ilg_vid (visitor id) · sessionStorage ilg_session (30-min session)
 *   visitor_sessions/{sessionId} (merge) · visitor_events (batched every 10s / on hide)
 * Loaded only after the visitor accepts analytics.
 */
import { getFirestore, doc, setDoc, collection, writeBatch, serverTimestamp } from 'firebase/firestore/lite';
import { app } from './firebase-app.js';

const db = getFirestore(app);
const W = { pageView: 1, featurePage: 5, pricingPage: 10, demoClick: 20, contactClick: 15, whatsappClick: 20, phoneClick: 20, multiplePages: 5, returningVisitor: 10, sessionOver60s: 5, sessionOver180s: 10, pricingRevisited: 10 };
const LEVEL = { MEDIUM: 20, HIGH: 40, HOT: 60 };
const level = (s) => (s >= LEVEL.HOT ? 'HOT' : s >= LEVEL.HIGH ? 'HIGH' : s >= LEVEL.MEDIUM ? 'MEDIUM' : 'LOW');
// Paths are normalised to the live site's language-less form (/pricing, /features/…)
const norm = (p) => (p.replace(/^\/(en|hi)(?=\/|$)/, '').replace(/\.html$/, '').replace(/\/index$/, '') || '/');

function score(s) {
  let e = s.pageViews * W.pageView;
  if (s.pagesVisited.some((p) => norm(p).startsWith('/features'))) e += W.featurePage;
  if (s.pagesVisited.some((p) => norm(p).startsWith('/pricing'))) e += W.pricingPage;
  if (s.pagesVisited.length > 1) e += W.multiplePages;
  if (s.isReturningVisitor) e += W.returningVisitor;
  if (s.durationSeconds > 60) e += W.sessionOver60s;
  if (s.durationSeconds > 180) e += W.sessionOver180s;
  if (s.eventNames.filter((n) => n === 'pricing_view').length > 1) e += W.pricingRevisited;
  if (s.eventNames.includes('demo_click')) e += W.demoClick;
  if (s.eventNames.includes('contact_click')) e += W.contactClick;
  if (s.eventNames.includes('whatsapp_click')) e += W.whatsappClick;
  if (s.eventNames.includes('phone_click')) e += W.phoneClick;
  return e;
}

const VID = 'ilg_vid', SES = 'ilg_session', IDLE = 30 * 60 * 1000, FLUSH = 10000, MAXP = 50;
let S = null, queue = [], timer, started = false;

function visitorId() {
  const v = localStorage.getItem(VID);
  if (v) return { id: v, existedBefore: true };
  const id = crypto.randomUUID();
  localStorage.setItem(VID, id);
  return { id, existedBefore: false };
}
const device = () => { const u = navigator.userAgent; return /ipad|tablet/i.test(u) ? 'tablet' : /mobile|android|iphone/i.test(u) ? 'mobile' : 'desktop'; };
const browser = () => { const u = navigator.userAgent; return u.includes('Edg/') ? 'Edge' : u.includes('Chrome/') ? 'Chrome' : u.includes('Firefox/') ? 'Firefox' : u.includes('Safari/') ? 'Safari' : 'Other'; };

function loadSession() {
  const raw = sessionStorage.getItem(SES), now = Date.now();
  if (raw) { try { const s = JSON.parse(raw); if (now - s.lastActivityAt < IDLE) return { session: s, isNew: false }; } catch (e) { /* */ } }
  const { id, existedBefore } = visitorId();
  const q = new URLSearchParams(location.search);
  return {
    isNew: true,
    session: {
      sessionId: crypto.randomUUID(), visitorId: id, isReturningVisitor: existedBefore, firstVisit: new Date().toISOString(), lastActivityAt: now,
      pageViews: 0, pagesVisited: [], landingPage: location.pathname, exitPage: location.pathname, referrer: document.referrer || '',
      utmSource: q.get('utm_source'), utmMedium: q.get('utm_medium'), utmCampaign: q.get('utm_campaign'),
      device: device(), browser: browser(), scrollDepthMax: 0, ctaClicks: 0, eventNames: [],
    },
  };
}
const save = () => { if (S) sessionStorage.setItem(SES, JSON.stringify(S)); };
function track(name, props = {}) { if (!S) return; S.eventNames.push(name); queue.push({ eventName: name, props, page: location.pathname }); save(); schedule(); }
function schedule() { if (!timer) timer = setTimeout(() => { timer = undefined; flush(); }, FLUSH); }

async function writeSession() {
  if (!S) return;
  S.lastActivityAt = Date.now();
  S.exitPage = location.pathname;
  const durationSeconds = Math.max(0, Math.round((Date.now() - new Date(S.firstVisit).getTime()) / 1000));
  const intentScore = score({ ...S, durationSeconds });
  try {
    await setDoc(doc(db, 'visitor_sessions', S.sessionId), {
      visitorId: S.visitorId, sessionId: S.sessionId, isReturningVisitor: S.isReturningVisitor, firstVisit: S.firstVisit, lastVisit: new Date().toISOString(),
      pageViews: S.pageViews, pagesVisited: S.pagesVisited.slice(0, MAXP), landingPage: S.landingPage, exitPage: S.exitPage, referrer: S.referrer,
      utmSource: S.utmSource, utmMedium: S.utmMedium, utmCampaign: S.utmCampaign, device: S.device, browser: S.browser,
      scrollDepthMax: S.scrollDepthMax, ctaClicks: S.ctaClicks, durationSeconds, intentScore, intentLevel: level(intentScore), updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (e) { /* analytics must never break the page */ }
  save();
}
async function flush() {
  if (!S) return;
  await writeSession();
  if (!queue.length) return;
  const items = queue.splice(0, queue.length);
  const b = writeBatch(db);
  for (const ev of items) b.set(doc(collection(db, 'visitor_events')), { visitorId: S.visitorId, sessionId: S.sessionId, eventName: ev.eventName, props: ev.props, page: ev.page, createdAt: serverTimestamp() });
  try { await b.commit(); } catch (e) { /* */ }
}

function pageView() {
  S.pageViews += 1;
  const p = location.pathname;
  if (!S.pagesVisited.includes(p)) { S.pagesVisited.push(p); if (S.pagesVisited.length > MAXP) S.pagesVisited.shift(); }
  track('page_view', { page: p });
  if (p.includes('/pricing')) track('pricing_view', { page: p });
  else if (p.includes('/features')) track('feature_view', { page: p, feature: p.split('/').filter(Boolean).pop()?.replace('.html', '') ?? '' });
}
const DEMO = /book\s*a?\s*demo|request\s*a\s*demo|डेमो/i;
function clicks() {
  document.addEventListener('click', (e) => {
    if (!S) return;
    const a = e.target?.closest('a,[data-cta]');
    if (!a) return;
    const href = a.getAttribute('href') ?? '', text = a.textContent ?? '';
    let hit = false;
    if (href.startsWith('tel:')) { track('phone_click', { href }); hit = true; }
    else if (href.includes('wa.me') || href.includes('api.whatsapp.com')) { track('whatsapp_click', { href }); hit = true; }
    else if (DEMO.test(text)) { track('demo_click', { href, location: a.getAttribute('data-cta') ?? '' }); hit = true; }
    else if (href.includes('/contact')) { track('contact_click', { href }); hit = true; }
    if (a.hasAttribute('data-cta')) { track('cta_click', { location: a.getAttribute('data-cta') ?? '', href }); hit = true; }
    if (hit) { S.ctaClicks += 1; save(); }
  }, { capture: true });
}
function scrollDepth() {
  const seen = new Set();
  let ticking = false;
  const check = () => {
    ticking = false;
    if (!S) return;
    const h = window.innerHeight, full = document.documentElement.scrollHeight;
    if (full <= h) return;
    const pct = Math.round(((window.scrollY + h) / full) * 100);
    for (const m of [50, 75, 90]) if (pct >= m && !seen.has(m)) { seen.add(m); S.scrollDepthMax = Math.max(S.scrollDepthMax, m); track(`scroll_${m}`, { page: location.pathname }); }
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
}

export function startTracking() {
  if (started) return;
  started = true;
  const r = loadSession();
  S = r.session;
  if (r.isNew) track('session_start');
  pageView();
  clicks();
  scrollDepth();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', () => { track('session_end'); flush(); });
  save();
  schedule();
}
