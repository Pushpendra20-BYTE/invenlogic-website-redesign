/**
 * Generates the customer dashboard pages (same tabs as the live site):
 * dashboard.html + dashboard/{profile,company,notifications,security,support}.html
 * Run as part of `npm run generate`.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const shell = (tab, title, body) => `<!doctype html>
<html lang="en" class="no-js">
<head>
  <!--@include head-->
  <title>${title} | InvenLogic</title>
  <meta name="description" content="Your InvenLogic account.">
  <meta name="robots" content="noindex">
  <link rel="canonical" href="https://invenlogic.com/en/dashboard${tab === 'overview' ? '' : '/' + tab}">
  <script type="module" src="/src/js/main.js"></script>
</head>
<body data-page="dashboard" data-tab="${tab}" data-portal id="top">
  <!--@include sprite-->
  <div class="dash-gate" id="dashboard-gate"><div class="spinner" aria-hidden="true"></div><p class="muted">Checking access…</p></div>
  <div class="dash-layout" id="dashboard-app" hidden>
    <!--@include dash-nav-->
    <main id="main" class="dash-main">
${body}
    </main>
  </div>
</body>
</html>
`;

const PAGES = {
  overview: ['Overview', `
      <header class="dash-head"><div><span class="eyebrow">Overview</span><h1 class="display display-md">Namaste, <span id="dash-hello">—</span></h1></div></header>
      <div class="dash-grid">
        <section class="card">
          <div class="row" style="justify-content:space-between"><h2 class="display-sm">Profile</h2><a class="link-arrow" href="/dashboard/profile.html">Edit profile <svg><use href="#i-arrow"/></svg></a></div>
          <dl class="kv">
            <dt>Email</dt><dd id="dash-email">—</dd>
            <dt>Mobile</dt><dd id="dash-mobile">—</dd>
            <dt>State</dt><dd id="dash-state">—</dd>
            <dt>Member since</dt><dd id="dash-member-since">—</dd>
            <dt>Last login</dt><dd id="dash-last-login">—</dd>
          </dl>
        </section>
        <section class="card">
          <div class="row" style="justify-content:space-between"><h2 class="display-sm">Notifications</h2><a class="link-arrow" href="/dashboard/notifications.html">View all <svg><use href="#i-arrow"/></svg></a></div>
          <div id="dash-notifications-preview"><div class="spinner sm" aria-hidden="true"></div></div>
        </section>
      </div>
      <div class="grid grid-4" style="margin-top:16px">
        <a class="card spotlight dash-link" href="/dashboard/company.html"><span class="icon-box sm"><svg><use href="#i-store"/></svg></span><b>Company</b><small>Business name on file</small></a>
        <a class="card spotlight dash-link" href="/dashboard/notifications.html"><span class="icon-box sm"><svg><use href="#i-bell"/></svg></span><b>Notifications</b><small>Alerts sent to your account</small></a>
        <a class="card spotlight dash-link" href="/dashboard/security.html"><span class="icon-box sm"><svg><use href="#i-shield"/></svg></span><b>Security</b><small>Password &amp; account safety</small></a>
        <a class="card spotlight dash-link" href="/dashboard/support.html"><span class="icon-box sm"><svg><use href="#i-headset"/></svg></span><b>Support</b><small>Reach the InvenLogic team</small></a>
      </div>
      <section class="card soon-card" style="margin-top:16px">
        <span class="badge-soon" style="margin:0">Coming soon</span>
        <h2 class="display-sm" style="margin-top:10px">More modules coming soon</h2>
        <p class="muted">Inventory, billing, and GST tools will appear here once your account is upgraded to the full InvenLogic product.</p>
      </section>`],
  profile: ['My Profile', `
      <header class="dash-head"><div><span class="eyebrow">Account</span><h1 class="display display-md">My Profile</h1></div></header>
      <div class="dash-grid">
        <section class="card">
          <div class="photo-row">
            <span class="avatar xl" data-avatar>?</span>
            <div>
              <label class="btn btn-ghost btn-sm" for="pf-photo-input"><svg><use href="#i-upload"/></svg>Upload photo</label>
              <input id="pf-photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
              <p class="tiny subtle" style="margin-top:8px">JPEG, PNG or WebP, up to 5 MB.</p>
              <p class="form-status" id="photo-status" hidden></p>
            </div>
          </div>
          <form id="profile-form" class="stack" style="margin-top:18px">
            <div class="field"><label for="pf-name">Full name</label><input class="input" id="pf-name" autocomplete="name"></div>
            <div class="field"><label for="pf-mobile">Mobile</label><input class="input" id="pf-mobile" type="tel" autocomplete="tel"></div>
            <div class="field"><label for="pf-state">State</label><input class="input" id="pf-state" autocomplete="address-level1"></div>
            <div class="row"><button class="btn btn-primary btn-sm" type="submit">Save changes</button><p class="form-status" id="profile-save-status" hidden></p></div>
          </form>
        </section>
        <section class="card">
          <h2 class="display-sm">Account details</h2>
          <dl class="kv">
            <dt>Email</dt><dd id="ad-email">—</dd>
            <dt>Role</dt><dd id="ad-role">—</dd>
            <dt>Member since</dt><dd id="ad-created">—</dd>
            <dt>Last login</dt><dd id="ad-last-login">—</dd>
          </dl>
        </section>
      </div>`],
  company: ['Company', `
      <header class="dash-head"><div><span class="eyebrow">Account</span><h1 class="display display-md">Company</h1></div></header>
      <div class="dash-grid">
        <section class="card">
          <form id="company-form" class="stack">
            <div class="field"><label for="pf-company">Company name</label><input class="input" id="pf-company" autocomplete="organization"></div>
            <div class="row"><button class="btn btn-primary btn-sm" type="submit">Save company</button><p class="form-status" id="company-save-status" hidden></p></div>
          </form>
        </section>
        <section class="card soon-card">
          <span class="badge-soon" style="margin:0">Coming soon</span>
          <p class="muted" style="margin-top:10px">GST number, registered address, and multi-branch management aren't available yet — they'll appear here once InvenLogic's business-account features ship.</p>
        </section>
      </div>`],
  notifications: ['Notifications', `
      <header class="dash-head"><div><span class="eyebrow">Account</span><h1 class="display display-md">Notifications</h1></div></header>
      <section class="card">
        <div id="notifications-skeleton"><div class="spinner sm" aria-hidden="true"></div></div>
        <div id="notifications-list" hidden></div>
        <div id="notifications-empty" class="empty-roles" hidden style="border:0">
          <div class="icon-box"><svg style="width:26px;height:26px"><use href="#i-bell"/></svg></div>
          <h2 class="display-sm">No notifications yet</h2>
          <p class="muted" style="margin-top:6px">Expiry alerts, low-stock warnings, and account updates will show up here.</p>
        </div>
      </section>`],
  security: ['Security', `
      <header class="dash-head"><div><span class="eyebrow">Account</span><h1 class="display display-md">Security</h1></div></header>
      <div class="dash-grid">
        <section class="card">
          <h2 class="display-sm">Change password</h2>
          <form id="password-form" class="stack" style="margin-top:14px">
            <div class="field"><label for="pf-current-password">Current password</label><input class="input" id="pf-current-password" type="password" autocomplete="current-password" required></div>
            <div class="field"><label for="pf-new-password">New password</label><input class="input" id="pf-new-password" type="password" autocomplete="new-password" minlength="8" required></div>
            <div class="row"><button class="btn btn-primary btn-sm" type="submit">Update password</button><p class="form-status" id="password-save-status" hidden></p></div>
          </form>
        </section>
        <section class="card soon-card">
          <span class="badge-soon" style="margin:0">Coming soon</span>
          <p class="muted" style="margin-top:10px">A list of your active sessions, with the ability to sign out of other devices, isn't available yet.</p>
        </section>
      </div>`],
  support: ['Support', `
      <header class="dash-head"><div><span class="eyebrow">Account</span><h1 class="display display-md">Support</h1></div></header>
      <div class="dash-grid">
        <section class="card">
          <span class="icon-box"><svg><use href="#i-mail"/></svg></span>
          <h2 class="display-sm" style="margin-top:12px">Email us</h2>
          <p class="muted" style="margin-top:6px">We onboard our first customers ourselves — a real person reads and answers every email.</p>
          <a class="link-arrow" style="margin-top:12px" href="mailto:support@invenlogic.com">support@invenlogic.com <svg><use href="#i-arrow"/></svg></a>
        </section>
        <section class="card">
          <span class="icon-box"><svg><use href="#i-file"/></svg></span>
          <h2 class="display-sm" style="margin-top:12px">Contact form</h2>
          <p class="muted" style="margin-top:6px">Prefer a form? Send us your question or issue and we'll follow up by email.</p>
          <a class="btn btn-ghost btn-sm" style="margin-top:12px" href="/contact.html?topic=support">Go to contact page</a>
        </section>
        <section class="card">
          <span class="icon-box" style="background:rgba(37,211,102,.15)"><svg style="color:#25d366"><use href="#i-whatsapp"/></svg></span>
          <h2 class="display-sm" style="margin-top:12px">WhatsApp Us</h2>
          <p class="muted" style="margin-top:6px">Mon–Sat, 9 AM to 6 PM.</p>
          <a class="btn btn-ghost btn-sm" style="margin-top:12px" href="https://wa.me/919238107037" target="_blank" rel="noopener">Chat on WhatsApp now</a>
        </section>
      </div>`],
};

mkdirSync(join(ROOT, 'dashboard'), { recursive: true });
for (const [tab, [title, body]] of Object.entries(PAGES)) {
  const out = tab === 'overview' ? join(ROOT, 'dashboard.html') : join(ROOT, 'dashboard', `${tab}.html`);
  writeFileSync(out, shell(tab, title, body));
}
console.log(`generated ${Object.keys(PAGES).length} dashboard pages`);
