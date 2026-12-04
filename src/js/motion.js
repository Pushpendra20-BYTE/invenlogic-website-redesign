/**
 * Scroll & entrance motion (GSAP + ScrollTrigger). Corporate, medium-intensity:
 * fade-up reveals, counters, chart draw, two pinned story sections.
 *
 * Performance architecture:
 *  - Entrance reveals use IntersectionObserver (zero layout reads) instead of
 *    one ScrollTrigger per element.
 *  - ScrollTrigger is reserved for scrubbed / pinned effects only.
 *  - All DOM mutations (word splitting) are batched before any measurement.
 *  - Only the hero animates immediately; everything below the fold is wired up
 *    after first paint, during idle time.
 *  - Every effect animates transform/opacity only (GPU friendly).
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
// One motion system: a single smooth deceleration curve and a small set of durations
const EASE = 'power3.out';
const DUR = 0.8;
const MASK_HIDDEN = 'inset(0% 0% 100% 0%)';   // heading hidden below its own bottom edge
const MASK_SHOWN = 'inset(0% 0% -12% 0%)';    // fully shown (negative bottom keeps descenders)
const FRAME_HIDDEN = 'inset(5% 5% 5% 5% round 18px)';
const FRAME_SHOWN = 'inset(0% 0% 0% 0% round 0px)';
const idle = (fn, timeout = 700) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 60));

/* ---------- Visibility helper (IntersectionObserver, fires once) ---------- */
const ioCallbacks = new WeakMap();
const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const cbs = ioCallbacks.get(en.target) || [];
    io.unobserve(en.target);
    ioCallbacks.delete(en.target);
    cbs.forEach((cb) => cb(en.target));
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
// Several effects may watch the same element, so callbacks are kept as a list
function onVisible(el, cb) {
  const list = ioCallbacks.get(el);
  if (list) list.push(cb); else { ioCallbacks.set(el, [cb]); io.observe(el); }
}

/* ---------- Hero entrance (runs immediately) ---------- */
function heroEntrance(delay) {
  const tl = gsap.timeline({ delay });
  const title = $('.hero [data-split], .page-hero [data-split]');
  // Heading rises out of a mask (Apple / Stripe style)
  if (title) tl.fromTo(title, { y: 36, clipPath: MASK_HIDDEN }, { y: 0, clipPath: MASK_SHOWN, duration: 1.1, ease: 'power4.out', clearProps: 'clipPath' }, 0);
  const ins = $$('[data-hero-in]');
  if (ins.length) tl.from(ins, { y: 18, opacity: 0, duration: DUR, ease: EASE, stagger: 0.07 }, 0.25);
  const stage = $('[data-hero-stage]');
  if (stage) {
    // Product screen opens from a slightly cropped frame, then the floating cards settle in
    tl.fromTo($('.hero-screen', stage), { y: 40, opacity: 0, clipPath: FRAME_HIDDEN }, { y: 0, opacity: 1, clipPath: FRAME_SHOWN, duration: 1.2, ease: 'power4.out', clearProps: 'clipPath' }, 0.3)
      .from($$('.float-card', stage), { opacity: 0, y: 18, scale: 0.96, duration: DUR, ease: EASE, stagger: 0.15 }, 0.9);
  }
  // Hero counters / chart draw
  $$('.hero [data-count]').forEach((el) => countUp(el, 1.1 + delay));
  $$('.hero [data-draw]').forEach((p) => drawPath(p, 1.1 + delay));
  $$('.hero [data-grow]').forEach((g) => gsap.from(g, { scaleX: 0, duration: 1.4, ease: EASE, delay: 1.5 + delay }));
}

/* ---------- Primitive effects ---------- */
const fmt = new Intl.NumberFormat('en-IN');
function countUp(el, delay = 0) {
  const target = parseFloat(el.dataset.count);
  const obj = { v: 0 };
  const render = () => { el.textContent = fmt.format(Math.round(obj.v)); };
  render();
  gsap.to(obj, { v: target, duration: 1.8, ease: 'power3.out', delay, onUpdate: render });
}
function drawPath(path, delay = 0) {
  const len = path.getTotalLength();
  gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut', delay });
}

/* ---------- Below-the-fold reveals (IntersectionObserver) ---------- */
function reveals() {
  // 1) Batch all DOM mutations + initial states first
  const splits = $$('[data-split]').filter((el) => !el.closest('.hero, .page-hero'));
  gsap.set(splits, { y: 32, clipPath: MASK_HIDDEN });
  // Screens / large visuals marked data-reveal="scale" open from a cropped frame
  const frames = $$('[data-reveal="scale"]');
  gsap.set(frames, { clipPath: FRAME_HIDDEN });
  const groups = $$('[data-stagger]');
  groups.forEach((g) => gsap.set(g.children, { y: 28, opacity: 0 }));
  const counters = $$('[data-count]').filter((el) => !el.closest('.hero'));
  counters.forEach((el) => { el.textContent = '0'; });
  const paths = $$('[data-draw]').filter((p) => !p.closest('.hero'));
  paths.forEach((p) => { const l = p.getTotalLength(); gsap.set(p, { strokeDasharray: l, strokeDashoffset: l }); });
  const bars = $$('[data-bars]');
  bars.forEach((b) => gsap.set(b.children, { scaleY: 0 }));

  // 2) Observe
  // A fully masked heading counts as "not visible" to IntersectionObserver, so watch its container
  splits.forEach((el) => onVisible(el.parentElement || el, () => gsap.to(el, { y: 0, clipPath: MASK_SHOWN, duration: 1, ease: 'power4.out', clearProps: 'clipPath,transform' })));
  frames.forEach((el) => onVisible(el, () => gsap.to(el, { opacity: 1, y: 0, clipPath: FRAME_SHOWN, duration: 1.2, ease: 'power4.out', clearProps: 'clipPath,transform' })));
  $$('[data-reveal]:not([data-reveal="scale"])').forEach((el) => onVisible(el, () => gsap.to(el, { opacity: 1, x: 0, y: 0, scale: 1, duration: DUR, ease: EASE })));
  groups.forEach((g) => onVisible(g, () => gsap.to(g.children, { y: 0, opacity: 1, duration: DUR, ease: EASE, stagger: 0.08, clearProps: 'transform' })));
  // Section labels: the small blue line draws in when the label scrolls into view
  $$('.eyebrow').forEach((el) => onVisible(el, () => el.classList.add('is-in')));
  counters.forEach((el) => onVisible(el, () => countUp(el)));
  paths.forEach((p) => onVisible(p, () => gsap.to(p, { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut' })));
  bars.forEach((b) => onVisible(b, () => gsap.to(b.children, { scaleY: 1, duration: 1.1, ease: EASE, stagger: 0.05 })));
  $$('.step').forEach((s) => {
    const parts = s.querySelectorAll('h3, p');
    gsap.set(parts, { y: 14, opacity: 0 });
    onVisible(s, () => gsap.to(parts, { y: 0, opacity: 1, duration: DUR, ease: EASE, stagger: 0.07 }));
  });
}

/* ---------- Story animations: play once when visible (no scroll pinning) ---------- */
function converge() {
  const sec = $('[data-converge]');
  if (!sec) return;
  const tools = $$('[data-tool]', sec);
  const core = $('[data-core]', sec);
  const tag = $('[data-core-tag]', sec);
  const stage = $('.converge-stage', sec);
  const scale = innerWidth < 700 ? innerWidth / 1500 : Math.min(1, innerWidth / 1000);
  gsap.set(core, { scale: 0.7, opacity: 0 });
  gsap.set(tag, { opacity: 0, y: 10 });
  tools.forEach((t, i) => {
    const cs = getComputedStyle(t);
    gsap.set(t, { x: parseFloat(cs.getPropertyValue('--x')) * scale, y: parseFloat(cs.getPropertyValue('--y')) * (innerWidth < 700 ? 0.9 : 1), rotate: (i % 2 ? 1 : -1) * (3 + i), opacity: 0 });
  });
  onVisible(stage, () => {
    gsap.timeline({ delay: 0.15 })
      .to(tools, { opacity: 1, duration: 0.45, ease: EASE, stagger: 0.08 })
      .to(tools, { x: 0, y: 0, rotate: 0, scale: 0.4, opacity: 0, duration: 0.8, ease: 'power2.inOut', stagger: 0.06 }, '+=0.7')
      .to(core, { opacity: 1, scale: 1, duration: 0.6, ease: 'power3.out' }, '-=0.35')
      .to(tag, { opacity: 1, y: 0, duration: 0.5, ease: EASE }, '-=0.2');
  });
}

function stepsLine() {
  $$('[data-steps]').forEach((wrap) => {
    const line = $('[data-steps-line]', wrap);
    const items = $$('.step', wrap);
    // Steps light up one after another once the grid is on screen
    // ...and the timeline line fills from left to right in step with them
    onVisible(wrap, () => {
      items.forEach((s, i) => setTimeout(() => s.classList.add('is-on'), 250 + i * 180));
      if (line) gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.25 + items.length * 0.18, ease: 'none', delay: 0.25 });
    });
  });
}

/* Hero depth: the product screen drifts up slightly slower than the page (40px over the hero) */
function heroDepth() {
  const stage = $('[data-hero-stage]');
  if (!stage || innerWidth < 1000) return;
  gsap.to(stage, { y: -40, ease: 'none', scrollTrigger: { trigger: stage.closest('section'), start: 'top top', end: 'bottom top', scrub: 0.6 } });
}

function ambient() {
  const bar = $('.scroll-progress');
  if (bar) ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => { bar.style.transform = `scaleX(${self.progress})`; } });
}

export async function initMotion(lenis) {
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  ScrollTrigger.config({ ignoreMobileResize: true });

  document.documentElement.classList.add('intro-done');
  heroEntrance(0);

  // Everything else after first paint
  requestAnimationFrame(() => idle(() => {
    reveals();
    converge();
    heroDepth();
    stepsLine();
    ambient();
    ScrollTrigger.refresh();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  }));
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

export const refresh = () => ScrollTrigger.refresh();
export { gsap, ScrollTrigger };
