/**
 * UI interactions that don't depend on scroll animation:
 * header, mega menu, mobile menu, cursor, magnetic buttons, tilt,
 * spotlight cards, FAQ accordion, video modal, lazy map, misc.
 */
import { t, url } from './i18n.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
export const reduced = document.documentElement.classList.contains('reduced');

/* ---------- Header: scrolled / hide-on-scroll ---------- */
export function initHeader(lenis) {
  const header = $('#site-header');
  if (!header) return;
  let last = 0;
  const onScroll = (y) => {
    header.classList.toggle('is-scrolled', y > 20);
    const menuOpen = document.body.classList.contains('menu-open');
    const megaOpen = $('.mega.is-open');
    if (!menuOpen && !megaOpen) header.classList.toggle('is-hidden', y > 400 && y > last + 2);
    if (y < last - 2) header.classList.remove('is-hidden');
    last = y;
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
  else window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });
  onScroll(window.scrollY);

  // Signed-in hint (set by the portal) → show the account link instead of Log in / Sign up
  try {
    const s = JSON.parse(localStorage.getItem('il-session') || 'null');
    if (s) {
      $$('[data-auth-login]').forEach((a) => {
        const icon = a.querySelector('svg');
        a.href = url('/dashboard');
        a.textContent = (s.name || s.email || '').split(' ')[0] || 'Dashboard';
        if (icon) a.prepend(icon);
        a.classList.add('is-account');
      });
      $$('[data-auth-signup]').forEach((a) => { a.href = url('/dashboard'); a.querySelectorAll('.btn-label span').forEach((sp) => { sp.textContent = t('Dashboard'); }); });
    }
  } catch (e) { /* storage blocked */ }

  // Active nav link
  const page = document.body.dataset.page;
  $$(`[data-nav="${page}"]`).forEach((a) => { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); });
}

/* ---------- Mega menu ---------- */
export function initMega() {
  const trigger = $('[data-mega]');
  const mega = $('#mega-solutions');
  if (!trigger || !mega) return;
  let closeT;
  let openedAt = 0;
  const open = () => {
    clearTimeout(closeT);
    if (!mega.classList.contains('is-open')) openedAt = Date.now();
    mega.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  };
  const close = () => { closeT = setTimeout(() => { mega.classList.remove('is-open'); trigger.setAttribute('aria-expanded', 'false'); }, 160); };
  trigger.addEventListener('click', () => {
    // A click that follows a hover-open must not immediately close the menu again
    const justOpened = Date.now() - openedAt < 600;
    if (mega.classList.contains('is-open') && !justOpened) {
      clearTimeout(closeT);
      mega.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
    } else open();
  });
  if (finePointer) {
    [trigger, mega].forEach((el) => { el.addEventListener('mouseenter', open); el.addEventListener('mouseleave', close); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { mega.classList.remove('is-open'); trigger.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('click', (e) => { if (!mega.contains(e.target) && !trigger.contains(e.target)) { mega.classList.remove('is-open'); trigger.setAttribute('aria-expanded', 'false'); } });
  $$('a', mega).forEach((a) => a.addEventListener('click', () => mega.classList.remove('is-open')));
}

/* ---------- Mobile menu ---------- */
export function initMobileMenu(lenis) {
  const burger = $('.burger');
  const menu = $('#mobile-menu');
  if (!burger || !menu) return;
  const set = (on) => {
    document.body.classList.toggle('menu-open', on);
    burger.setAttribute('aria-expanded', String(on));
    burger.setAttribute('aria-label', on ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', String(!on));
    if (lenis) on ? lenis.stop() : lenis.start();
    document.documentElement.style.overflow = on ? 'hidden' : '';
  };
  burger.addEventListener('click', () => set(!document.body.classList.contains('menu-open')));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
}

/* ---------- Custom cursor ---------- */
export function initCursor() {
  if (!finePointer || reduced) return;
  const ring = $('.cursor');
  const dot = $('.cursor-dot');
  if (!ring || !dot) return;
  const label = $('.cursor-label', ring);
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringPos = { ...pos };
  let shown = false;
  let raf = 0;

  const tick = () => {
    ringPos.x += (pos.x - ringPos.x) * 0.18;
    ringPos.y += (pos.y - ringPos.y) * 0.18;
    ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
    dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    raf = Math.abs(pos.x - ringPos.x) + Math.abs(pos.y - ringPos.y) > 0.1 ? requestAnimationFrame(tick) : 0;
  };
  window.addEventListener('pointermove', (e) => {
    pos.x = e.clientX; pos.y = e.clientY;
    if (!shown) { shown = true; document.body.classList.add('has-cursor'); }
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });
  document.addEventListener('mouseleave', () => { document.body.classList.remove('has-cursor'); shown = false; });

  document.addEventListener('pointerover', (e) => {
    const labelled = e.target.closest('[data-cursor]');
    const interactive = e.target.closest('a, button, summary, input, select, textarea, [data-tilt]');
    ring.classList.toggle('is-label', !!labelled);
    ring.classList.toggle('is-hover', !labelled && !!interactive);
    if (labelled) label.textContent = labelled.dataset.cursor;
  });
}

/* ---------- Magnetic buttons ---------- */
export function initMagnetic() {
  if (!finePointer || reduced) return;
  $$('[data-magnetic]').forEach((el) => {
    const strength = 0.28;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * strength;
      const y = (e.clientY - r.top - r.height / 2) * strength;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/* ---------- Tilt cards ---------- */
export function initTilt() {
  if (!finePointer || reduced) return;
  $$('[data-tilt]').forEach((el) => {
    el.style.transformStyle = 'preserve-3d';
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.transition = 'transform .15s ease-out, border-color .4s';
      el.style.transform = `perspective(900px) rotateX(${-py * 7}deg) rotateY(${px * 9}deg) translateZ(0)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transition = 'transform .8s cubic-bezier(.16,1,.3,1), border-color .4s';
      el.style.transform = '';
    });
  });
}

/* ---------- Spotlight (cursor-follow glow on cards) ---------- */
export function initSpotlight() {
  if (!finePointer) return;
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.spotlight');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

/* ---------- FAQ accordion with smooth height ---------- */
export function initFAQ(onResize) {
  $$('.faq-item').forEach((item) => {
    const summary = $('summary', item);
    const body = $('.faq-body', item);
    summary.addEventListener('click', (e) => {
      if (reduced) return;
      e.preventDefault();
      const opening = !item.open;
      if (opening) {
        item.open = true;
        const h = body.scrollHeight;
        body.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = onResize;
      } else {
        const h = body.scrollHeight;
        const a = body.animate([{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 350, easing: 'cubic-bezier(.16,1,.3,1)' });
        a.onfinish = () => { item.open = false; onResize && onResize(); };
      }
    });
  });
}

/* ---------- Video modal (YouTube, loaded only on demand) ---------- */
export function initVideo(lenis) {
  const modal = $('[data-vmodal]');
  if (!modal) return;
  const box = $('[data-vbox]', modal);
  let lastFocus = null;
  const close = () => {
    modal.classList.remove('is-open');
    setTimeout(() => { box.innerHTML = ''; }, 400);
    lenis && lenis.start();
    lastFocus && lastFocus.focus();
  };
  $$('[data-video]').forEach((btn) => btn.addEventListener('click', () => {
    lastFocus = btn;
    box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${btn.dataset.video}?autoplay=1&rel=0" title="InvenLogic product tour" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    modal.classList.add('is-open');
    lenis && lenis.stop();
    $('[data-vclose]', modal).focus();
  }));
  $('[data-vclose]', modal).addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('is-open')) close(); });
}

/* ---------- Lazy iframes (maps) ---------- */
export function initLazyFrames() {
  const frames = $$('iframe[data-src]');
  if (!frames.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.src = en.target.dataset.src; io.unobserve(en.target); }
    });
  }, { rootMargin: '400px' });
  frames.forEach((f) => io.observe(f));
}

/* ---------- Hero word rotator ---------- */
export function initRotator() {
  $$('.rotator').forEach((rot) => {
    const items = $$('span', rot);
    if (items.length < 2) return;
    // Size the container to the widest word to avoid layout shift
    const w = Math.max(...items.map((i) => i.getBoundingClientRect().width));
    rot.style.width = `${Math.ceil(w)}px`;
    rot.style.textAlign = 'left';
    let i = 0;
    items.forEach((el, k) => { el.style.transition = 'transform .7s cubic-bezier(.16,1,.3,1)'; if (k) el.style.transform = 'translateY(105%)'; });
    if (reduced) return;
    setInterval(() => {
      if (document.hidden) return;
      const cur = items[i];
      i = (i + 1) % items.length;
      const next = items[i];
      cur.style.transform = 'translateY(-105%)';
      next.style.transition = 'none';
      next.style.transform = 'translateY(105%)';
      next.offsetWidth; // reflow
      next.style.transition = 'transform .7s cubic-bezier(.16,1,.3,1)';
      next.style.transform = 'translateY(0)';
      cur.classList.remove('is-active'); next.classList.add('is-active');
    }, 2200);
  });
}

/* ---------- Live activity feed (home dashboard) ---------- */
export function initFeed() {
  const feed = $('[data-feed]');
  if (!feed || reduced) return;
  const extra = [
    ['b', 'i-receipt', 'INV-2042 · Gupta Kirana', '₹2,640 · Cash'],
    ['', 'i-cart', 'PO-0188 approved', 'Singh Distributors · 50 items'],
    ['b', 'i-sparkles', 'AI tagged 12 products', 'HSN suggestions ready to review'],
    ['b', 'i-receipt', 'INV-2043 · Walk-in', '₹890 · UPI'],
    ['r', 'i-box', 'Low stock: Green tea 250g', '9 units left · Outlet 1'],
  ];
  let k = 0;
  let visible = false;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(feed);
  setInterval(() => {
    if (!visible || document.hidden) return;
    const [c, icon, title, sub] = extra[k++ % extra.length];
    const row = document.createElement('div');
    row.className = 'alert-row';
    row.innerHTML = `<span class="a-ic ${c}"><svg><use href="#${icon}"/></svg></span><div><b>${t(title)}</b><small>${t(sub)} · ${t('just now')}</small></div>`;
    feed.prepend(row);
    row.animate([{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' });
    const rows = feed.children;
    if (rows.length > 5) rows[rows.length - 1].remove();
  }, 3200);
}

/* ---------- Resources: filter tabs + search ---------- */
export function initResources() {
  const root = $('[data-resources]');
  if (!root) return;
  const cards = $$('[data-cat]', root);
  const btns = $$('[data-filter]', root);
  const search = $('[data-res-search]', root);
  const empty = $('[data-res-empty]', root);
  let cat = 'All';
  const apply = () => {
    const q = (search?.value || '').trim().toLowerCase();
    let shown = 0;
    cards.forEach((c) => {
      const ok = (cat === 'All' || c.dataset.cat === cat) && (!q || c.textContent.toLowerCase().includes(q));
      c.hidden = !ok;
      if (ok) shown++;
    });
    if (empty) empty.hidden = shown > 0;
  };
  btns.forEach((b) => b.addEventListener('click', () => {
    cat = b.dataset.filter;
    btns.forEach((x) => x.classList.toggle('is-on', x === b));
    apply();
  }));
  search?.addEventListener('input', apply);
}

/* ---------- Cookie consent (Essential / Analytics / Marketing) ---------- */
export function initConsent() {
  const bar = $('[data-consent]');
  if (!bar) return;
  // Same storage key / shape / event as the live site, so existing visitors keep their choice
  const KEY = 'ilg_consent';
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.decidedAt ? v : null; } catch (e) { return null; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify({ essential: true, analytics: !!v.analytics, marketing: !!v.marketing, decidedAt: new Date().toISOString() })); } catch (e) { /* storage blocked */ } };
  const startIfAllowed = (v) => { if (v?.analytics) import('./tracker.js').then((m) => m.startTracking()).catch(() => {}); };
  const an = $('[data-consent-analytics]', bar);
  const mk = $('[data-consent-marketing]', bar);
  const save = $('[data-consent-save]', bar);
  const open = () => {
    const cur = read();
    if (cur) { an.checked = !!cur.analytics; mk.checked = !!cur.marketing; }
    bar.classList.add('is-open');
  };
  const close = (v) => { write(v); bar.classList.remove('is-open', 'show-prefs'); save.style.display = 'none'; document.dispatchEvent(new CustomEvent('ilg:consent-changed', { detail: v })); startIfAllowed(v); };
  $('[data-consent-accept]', bar).addEventListener('click', () => close({ analytics: true, marketing: true }));
  $('[data-consent-reject]', bar).addEventListener('click', () => close({ analytics: false, marketing: false }));
  $('[data-consent-manage]', bar).addEventListener('click', () => { bar.classList.toggle('show-prefs'); save.style.display = bar.classList.contains('show-prefs') ? '' : 'none'; });
  save.addEventListener('click', () => close({ analytics: an.checked, marketing: mk.checked }));
  $$('[data-consent-open]').forEach((b) => b.addEventListener('click', open));
  const current = read();
  if (!current) setTimeout(open, 1800);
  else if (!document.body.hasAttribute('data-admin')) {
    // returning visitor who already allowed analytics: start after the page is idle
    const go = () => startIfAllowed(current);
    'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 2000);
  }
}

/* ---------- Misc ---------- */
export function initMisc(lenis) {
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  $$('[data-top]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    lenis ? lenis.scrollTo(0, { duration: 1.6 }) : window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  // Dashboard: active tab
  const tab = document.body.dataset.tab;
  if (tab) $$(`.dash-nav [data-tab="${tab}"]`).forEach((a) => { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); });
  // Password show/hide
  $$('[data-pw-toggle]').forEach((b) => b.addEventListener('click', () => {
    const inp = b.parentElement.querySelector('input');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    b.classList.toggle('is-on', inp.type === 'text');
  }));
  // File input label
  $$('input[type="file"]').forEach((inp) => inp.addEventListener('change', () => {
    const lbl = inp.closest('.file-input')?.querySelector('[data-file-label]');
    if (lbl && inp.files[0]) { lbl.textContent = inp.files[0].name; lbl.style.color = '#fff'; }
  }));
  // Sub-nav active section
  const subnav = $('[data-subnav]');
  if (subnav) {
    const links = $$('a', subnav);
    const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((l) => l.classList.remove('is-active'));
        const a = map.get(en.target.id);
        if (a) {
          a.classList.add('is-active');
          const inner = a.parentElement;
          inner.scrollTo({ left: a.offsetLeft - inner.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }
  // Smooth in-page anchors via Lenis
  if (lenis) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href*="#"]');
      if (!a) return;
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash || url.hash === '#top') return;
      const target = document.querySelector(url.hash);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -90, duration: 1.4 });
      history.replaceState(null, '', url.hash);
    });
  }
}

/* ---------- Feature tabs (home "Everything your business needs") ----------
   Builds the tab list from each panel's own label, so the Hindi build's translated
   text is reused and no new copy is needed. Without JS every panel stays visible. */
const TAB_ICONS = ['i-receipt', 'i-box', 'i-percent', 'i-cart', 'i-chart', 'i-book', 'i-sparkles', 'i-shield', 'i-zap'];
const KEEP_CAPS = new Set(['AI', 'GST', 'POS', 'HR', 'CRM']);
const tidyLabel = (txt) => txt.replace(/^\s*\d+\s*·\s*/, '').trim().split(/\s+/)
  .map((w) => (KEEP_CAPS.has(w) || !/^[A-Z&]+$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(' ');

export function initFeatureTabs() {
  $$('[data-ftabs]').forEach((root) => {
    const list = $('[data-ftabs-list]', root);
    const panels = $$('.fpanel', root);
    if (!list || !panels.length) return;
    const tabs = panels.map((panel, i) => {
      const idx = $('.f-idx', panel);
      const next = idx && idx.nextElementSibling;
      const badge = idx && ($('.badge-soon', idx) || (next && next.classList.contains('badge-soon') ? next : null));
      const raw = idx ? [...idx.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ') : '';
      const id = `ftab-${i + 1}`;
      panel.id = `${id}-panel`;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', id);
      panel.tabIndex = 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ftab';
      btn.id = id;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-controls', panel.id);
      btn.innerHTML = `<span class="ftab-ic"><svg><use href="#${TAB_ICONS[i] || 'i-check'}"/></svg></span><span class="ftab-label"></span>`;
      $('.ftab-label', btn).textContent = tidyLabel(raw) || String(i + 1).padStart(2, '0');
      if (badge) btn.appendChild(badge.cloneNode(true));
      list.appendChild(btn);
      return btn;
    });
    const select = (n, focus) => {
      tabs.forEach((b, i) => {
        const on = i === n;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        b.classList.toggle('is-active', on);
        panels[i].classList.toggle('is-active', on);
        panels[i].hidden = !on;
      });
      if (focus) tabs[n].focus();
    };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => select(i));
      b.addEventListener('keydown', (e) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (step) { e.preventDefault(); select((i + step + tabs.length) % tabs.length, true); }
        if (e.key === 'Home') { e.preventDefault(); select(0, true); }
        if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
      });
    });
    root.classList.add('is-ready');
    select(0);
  });
}

/* ---------- Testimonials slider: scroll-snap row with previous / next buttons ---------- */
export function initCarousel() {
  $$('[data-carousel]').forEach((wrap) => {
    const track = $('.marquee-track', wrap);
    if (!track) return;
    // The second, aria-hidden copy only existed for the old endless scroll
    $$('.marquee-track[aria-hidden="true"]', wrap).forEach((copy) => { copy.hidden = true; });
    wrap.classList.add('is-carousel');
    const nav = document.createElement('div');
    nav.className = 'carousel-nav';
    nav.innerHTML = `<button type="button" class="carousel-btn" data-dir="-1" aria-label="${t('Previous')}"><svg style="transform:rotate(180deg)"><use href="#i-arrow"/></svg></button>`
      + `<button type="button" class="carousel-btn" data-dir="1" aria-label="${t('Next')}"><svg><use href="#i-arrow"/></svg></button>`;
    wrap.after(nav);
    const btns = $$('.carousel-btn', nav);
    const update = () => {
      btns[0].disabled = track.scrollLeft < 8;
      btns[1].disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 8;
    };
    btns.forEach((b) => b.addEventListener('click', () => {
      const card = track.firstElementChild;
      const stepPx = card ? card.getBoundingClientRect().width + 20 : track.clientWidth * 0.8;
      track.scrollBy({ left: stepPx * Number(b.dataset.dir), behavior: reduced ? 'auto' : 'smooth' });
    }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  });
}

/* ---------- "Old way / InvenLogic way" switch ----------
   Without JS both lists show side by side; with JS one list shows and the switch toggles. */
export function initVsSwitch() {
  $$('[data-vs]').forEach((root) => {
    const btns = $$('[data-vs-btn]', root);
    const panels = $$('[data-vs-panel]', root);
    const show = (key, focus) => {
      btns.forEach((b) => {
        const on = b.dataset.vsBtn === key;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      panels.forEach((pn) => { const on = pn.dataset.vsPanel === key; pn.hidden = !on; pn.classList.toggle('is-active', on); });
      root.dataset.state = key;
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => show(b.dataset.vsBtn));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        show(btns[(i + 1) % btns.length].dataset.vsBtn, true);
      });
    });
    root.classList.add('is-ready');
    show('new');
  });
}

/* ---------- FAQ search: filters questions as you type ---------- */
export function initFaqSearch() {
  $$('.faq-wrap').forEach((wrap) => {
    const list = $('[data-faq]', wrap);
    if (!list) return;
    const items = $$('.faq-item', list);
    const box = document.createElement('div');
    box.className = 'faq-search';
    box.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" autocomplete="off">';
    const input = $('input', box);
    input.placeholder = t('Search questions');
    input.setAttribute('aria-label', t('Search questions'));
    const empty = document.createElement('p');
    empty.className = 'faq-empty';
    empty.textContent = t('No matching questions. Try another word.');
    empty.hidden = true;
    list.before(box);
    list.after(empty);
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      let shown = 0;
      items.forEach((it) => {
        const hit = !q || it.textContent.toLowerCase().includes(q);
        it.hidden = !hit;
        if (hit) shown++;
      });
      empty.hidden = shown > 0;
    });
  });
}

/* ---------- Section menu: fade out once the reader is past its last linked section ---------- */
export function initSubnavEnd() {
  $$('nav.subnav').forEach((nav) => {
    const links = $$('a[href^="#"]', nav);
    const last = links.length && document.getElementById(links[links.length - 1].getAttribute('href').slice(1));
    if (!last) return;
    const update = () => nav.classList.toggle('is-away', last.getBoundingClientRect().bottom < 140);
    window.addEventListener('scroll', update, { passive: true });
    update();
  });
}

/* ---------- Back-to-top button (appears after the first screen) ---------- */
export function initBackToTop() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', t('Back to top'));
  btn.innerHTML = '<svg style="transform:rotate(-90deg)"><use href="#i-arrow"/></svg>';
  document.body.appendChild(btn);
  const update = () => btn.classList.toggle('is-shown', window.scrollY > window.innerHeight * 1.2);
  window.addEventListener('scroll', update, { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
  update();
}
