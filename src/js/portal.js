/**
 * Customer portal pages: login, signup, forgot/reset password, dashboard tabs.
 * Same flows as the live site (see auth.js). Loaded only on these pages.
 */
import { url, LANG } from './i18n.js';
import * as A from './auth.js';

const $ = (id) => document.getElementById(id);
const STR = {
  en: {
    loggedIn: 'Logged in — redirecting…', created: 'Account created — redirecting…', mismatch: "Passwords don't match.",
    terms: 'Please accept the Terms of Use and Privacy Policy.', resetSent: 'If an account exists for that email, a password reset link is on its way. It can take a few minutes to arrive — check spam too.',
    resetDone: 'Your password has been reset. Redirecting to log in…', saved: 'Saved', pwUpdated: 'Password updated', photo: 'Profile photo updated',
    noNotif: 'No notifications yet.', photoType: 'Only JPEG, PNG or WebP images are allowed.', photoSize: 'Image must be under 5 MB.',
    roles: { owner: 'Owner', admin: 'Admin', manager: 'Manager', user: 'User', hr: 'HR' },
  },
  hi: {
    loggedIn: 'लॉग इन हो गया — रीडायरेक्ट हो रहा है…', created: 'खाता बन गया — रीडायरेक्ट हो रहा है…', mismatch: 'पासवर्ड मेल नहीं खाते।',
    terms: 'कृपया Terms of Use और Privacy Policy स्वीकार करें।', resetSent: 'अगर इस ईमेल से कोई खाता मौजूद है, तो पासवर्ड रीसेट लिंक भेजा जा रहा है। पहुंचने में कुछ मिनट लग सकते हैं — स्पैम फ़ोल्डर भी जांचें।',
    resetDone: 'आपका पासवर्ड रीसेट हो गया है। लॉग इन पर भेजा जा रहा है…', saved: 'सेव हो गया', pwUpdated: 'पासवर्ड अपडेट हो गया', photo: 'प्रोफाइल फ़ोटो अपडेट हो गई',
    noNotif: 'अभी कोई नोटिफिकेशन नहीं।', photoType: 'सिर्फ़ JPEG, PNG या WebP इमेज की अनुमति है।', photoSize: 'इमेज 5 MB से कम होनी चाहिए।',
    roles: { owner: 'ओनर', admin: 'एडमिन', manager: 'मैनेजर', user: 'यूज़र', hr: 'एचआर' },
  },
}[LANG];

function status(el, msg, kind) {
  if (!el) return;
  el.hidden = false;
  el.textContent = msg;
  el.className = `form-status ${kind === 'success' ? 'is-ok' : 'is-err'}`;
}
function busy(btn, on) { if (!btn) return; btn.disabled = on; btn.dataset.busy = String(on); }
const fmtDate = (v) => { if (!v) return '—'; const d = new Date(v); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN'); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const REMEMBER = 'invenlogic_remembered_email';

/* ---------- login ---------- */
function initLogin() {
  const form = $('login-form');
  if (!form) return;
  try { const r = localStorage.getItem(REMEMBER); if (r) $('li-email').value = r; } catch (e) { /* */ }
  const st = $('login-status');
  const btn = form.querySelector('[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('li-email').value.trim();
    const remember = $('li-remember').checked;
    busy(btn, true);
    try {
      const cred = await A.signIn(email, $('li-password').value, remember);
      try { remember ? localStorage.setItem(REMEMBER, email) : localStorage.removeItem(REMEMBER); } catch (e2) { /* */ }
      status(st, STR.loggedIn, 'success');
      const profile = await A.getOrCreateUserProfile(cred.user);
      const next = new URLSearchParams(location.search).get('next');
      const adminUrl = location.pathname.endsWith('.html') ? '/admin.html' : '/en/admin'; // admin is English-only, like the live site
      location.assign(profile.active && A.isStaffRole(profile.role) ? adminUrl : next && next.startsWith('/') ? next : url('/dashboard'));
    } catch (err) {
      console.error('Login failed:', err);
      status(st, A.authError(err), 'error');
      busy(btn, false);
    }
  });
}

/* ---------- signup ---------- */
function initSignup() {
  const form = $('signup-form');
  if (!form) return;
  const st = $('signup-status');
  const btn = form.querySelector('[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const pw = $('su-password').value;
    if (pw !== $('su-confirm').value) return status(st, STR.mismatch, 'error');
    if (!$('su-terms').checked) return status(st, STR.terms, 'error');
    busy(btn, true);
    try {
      await A.signUp({
        companyName: $('su-company').value.trim(), fullName: $('su-name').value.trim(), email: $('su-email').value.trim(),
        mobile: `${$('su-country').value}${$('su-mobile').value.replace(/\D/g, '')}`, state: $('su-state').value.trim(), password: pw,
      });
      status(st, STR.created, 'success');
      location.assign(url('/dashboard'));
    } catch (err) {
      console.error('Signup failed:', err);
      status(st, A.authError(err), 'error');
      busy(btn, false);
    }
  });
}

/* ---------- forgot password ---------- */
function initForgot() {
  const form = $('forgot-form');
  if (!form) return;
  const st = $('forgot-status');
  const btn = form.querySelector('[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    busy(btn, true);
    try { await A.requestPasswordReset($('fp-email').value.trim()); status(st, STR.resetSent, 'success'); form.reset(); }
    catch (err) { if (err?.code === 'auth/user-not-found') { status(st, STR.resetSent, 'success'); form.reset(); } else status(st, A.authError(err), 'error'); }
    finally { busy(btn, false); }
  });
}

/* ---------- reset password ---------- */
async function initReset() {
  const wrap = $('rp-form-wrap');
  if (!wrap) return;
  const p = new URLSearchParams(location.search);
  const code = p.get('oobCode');
  const show = (id) => ['rp-verifying', 'rp-invalid', 'rp-form-wrap'].forEach((x) => { $(x).hidden = x !== id; });
  if (p.get('mode') !== 'resetPassword' || !code) return show('rp-invalid');
  try { await A.verifyResetCode(code); show('rp-form-wrap'); } catch (e) { show('rp-invalid'); return; }
  const form = $('reset-form');
  const st = $('reset-status');
  const btn = form.querySelector('[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = $('rp-password').value;
    if (pw !== $('rp-confirm').value) return status(st, STR.mismatch, 'error');
    busy(btn, true);
    try {
      await A.confirmReset(code, pw);
      status(st, STR.resetDone, 'success');
      form.querySelectorAll('input').forEach((i) => { i.disabled = true; });
      setTimeout(() => location.assign(url('/login')), 1800);
    } catch (err) { status(st, A.authError(err), 'error'); busy(btn, false); }
  });
}

/* ---------- dashboard (auth gate + tabs) ---------- */
async function initDashboard() {
  const gate = $('dashboard-gate');
  if (!gate) return;
  const user = await A.currentUser();
  if (!user) { location.assign(`${url('/login')}?next=${encodeURIComponent(location.pathname)}`); return; }
  let profile;
  try { profile = await A.getOrCreateUserProfile(user); } catch (e) { console.error(e); location.assign(url('/login')); return; }
  if (!profile.active) { await A.signOutUser(); location.assign(url('/login')); return; }
  gate.hidden = true;
  $('dashboard-app').hidden = false;

  const set = (id, v) => { const el = $(id); if (el) el.textContent = v || '—'; };
  const role = STR.roles[profile.role] ?? profile.role;
  set('dash-hello', (profile.name || user.email || '').split(' ')[0]);
  set('dash-name', profile.name || user.email); set('dash-email', profile.email || user.email); set('dash-mobile', profile.mobile);
  set('dash-state', profile.state); set('dash-role', role); set('dash-member-since', fmtDate(profile.createdAt)); set('dash-last-login', fmtDate(profile.lastLoginAt));
  set('ad-email', profile.email || user.email); set('ad-role', role); set('ad-created', fmtDate(profile.createdAt)); set('ad-last-login', fmtDate(profile.lastLoginAt));
  document.querySelectorAll('[data-avatar]').forEach((el) => {
    el.innerHTML = profile.photoURL ? `<img src="${esc(profile.photoURL)}" alt="">` : esc((profile.name || user.email || '?').trim().charAt(0).toUpperCase());
  });

  // logout
  document.querySelectorAll('[data-logout]').forEach((b) => b.addEventListener('click', async () => { await A.signOutUser(); location.assign(url('/')); }));

  // notifications (overview preview + full list)
  const preview = $('dash-notifications-preview');
  const list = $('notifications-list');
  if (preview || list) {
    let items = [];
    try { items = await A.listNotifications(user.uid); } catch (e) { console.warn('notifications unavailable:', e); }
    const row = (n) => `<div class="notif"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small>${fmtDate(n.createdAt)}</small></div>`;
    if (preview) preview.innerHTML = items.length ? items.slice(0, 3).map(row).join('') : `<p class="muted small" style="padding:14px 0;text-align:center">${STR.noNotif}</p>`;
    if (list) {
      $('notifications-skeleton')?.setAttribute('hidden', '');
      if (items.length) { list.innerHTML = items.map(row).join(''); list.hidden = false; } else $('notifications-empty').hidden = false;
    }
  }

  // profile form + photo
  const pf = $('profile-form');
  if (pf) {
    $('pf-name').value = profile.name || ''; $('pf-mobile').value = profile.mobile || ''; $('pf-state').value = profile.state || '';
    pf.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await A.saveProfile(user.uid, { name: $('pf-name').value.trim(), mobile: $('pf-mobile').value.trim(), state: $('pf-state').value.trim() }); status($('profile-save-status'), STR.saved, 'success'); A.rememberSession({ ...profile, name: $('pf-name').value.trim() }); }
      catch (err) { status($('profile-save-status'), A.authError(err), 'error'); }
    });
    $('pf-photo-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const u = await A.uploadProfilePhoto(user.uid, file);
        document.querySelectorAll('[data-avatar]').forEach((el) => { el.innerHTML = `<img src="${esc(u)}" alt="">`; });
        status($('photo-status'), STR.photo, 'success');
      } catch (err) {
        const m = err.message?.startsWith('Only') ? STR.photoType : err.message?.startsWith('Image') ? STR.photoSize : A.authError(err);
        status($('photo-status'), m, 'error');
      }
    });
  }
  const cf = $('company-form');
  if (cf) {
    $('pf-company').value = profile.company || '';
    cf.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await A.saveProfile(user.uid, { company: $('pf-company').value.trim() }); status($('company-save-status'), STR.saved, 'success'); }
      catch (err) { status($('company-save-status'), A.authError(err), 'error'); }
    });
  }
  const pw = $('password-form');
  if (pw) {
    pw.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await A.changePassword(user, $('pf-current-password').value, $('pf-new-password').value); status($('password-save-status'), STR.pwUpdated, 'success'); pw.reset(); }
      catch (err) { status($('password-save-status'), A.authError(err), 'error'); }
    });
  }
}

export function initPortal() {
  initLogin();
  initSignup();
  initForgot();
  initReset();
  initDashboard();
}
