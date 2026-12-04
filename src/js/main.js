import '../css/fonts.css';
import '../css/base.css';
import '../css/components.css';
import '../css/home.css';
import '../css/pages.css';

import { initMotion, refresh } from './motion.js';
import {
  reduced, initHeader, initMega, initMobileMenu, initFAQ, initVideo, initLazyFrames, initRotator, initFeed, initMisc,
  initResources, initConsent, initFeatureTabs, initCarousel, initVsSwitch, initFaqSearch, initBackToTop, initSpotlight, initSubnavEnd,
} from './ui.js';
import { initForms } from './forms.js';
import { initPricing } from './pricing.js';
import { initLangSwitch } from './i18n.js';

const html = document.documentElement;

// Native browser scrolling (no smooth-scroll library): what corporate sites use, and better for accessibility.
// The init functions still accept a scroller argument; null means "use the browser".
const lenis = null;

initLangSwitch();
initFeatureTabs();
initCarousel();
initVsSwitch();
initFaqSearch();
initBackToTop();
initSubnavEnd();
initSpotlight();
initHeader(lenis);
initMega();
initMobileMenu(lenis);
initMisc(lenis);
initForms();
initPricing();
initFAQ(() => refresh());
initVideo(lenis);
initLazyFrames();
initRotator();
initResources();
initConsent();

if (!reduced) {
  initMotion(lenis);
  initFeed();
} else {
  html.classList.add('intro-done');
}
html.classList.add('app-ready');

// Customer portal (login/signup/password/dashboard): Firebase Auth loads only here
if (document.body.hasAttribute('data-portal')) import('./portal.js').then((m) => m.initPortal());
// Staff admin panel (English only)
if (document.body.hasAttribute('data-admin')) import('./admin.js').then((m) => m.initAdmin());

// Jump to hash after layout settles
if (location.hash && location.hash.length > 1) {
  window.addEventListener('load', () => {
    const t = document.querySelector(location.hash);
    if (t) setTimeout(() => t.scrollIntoView(), 150);
  });
}
