/**
 * Generates the staff admin pages (English only, noindex):
 *   admin.html (Leads) · admin/visitor-intelligence · admin/users · admin/careers
 *   admin/careers/jobs · admin/careers/applications · admin/settings
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
const CATS = ['Business / ERP Enquiry', 'Software Registration', 'Partnership', 'Marketing', 'Hiring / Careers', 'Support', 'General Enquiry'];
const TYPES = ['Retail Store', 'Wholesale / Distribution', 'Manufacturing', 'Pharmacy', 'Automobile', 'Service Business', 'Other'];
const OUTLETS = ['1', '2–5', '6–10', '10+'];
const opts = (arr, all) => `${all ? `<option value="">${all}</option>` : ''}${arr.map((x) => `<option>${x}</option>`).join('')}`;

const NAV = `
<aside class="dash-side admin-side">
  <a class="brand" href="/index.html"><img src="/brand/logo-mark.png" alt="" width="30" height="30"><span>Inven<b>Logic</b></span></a>
  <span class="badge-live" style="align-self:flex-start">Admin</span>
  <nav class="dash-nav admin-nav" aria-label="Admin">
    <a href="/admin.html" data-section="leads"><svg><use href="#i-chart"/></svg>Dashboard</a>
    <a href="/admin/visitor-intelligence.html" data-section="visitors"><svg><use href="#i-globe"/></svg>Visitor Intelligence</a>
    <a href="/admin/users.html" data-section="users"><svg><use href="#i-users"/></svg>Users</a>
    <a href="/admin/careers.html" data-section="careers" data-roles="owner,admin,hr" hidden><svg><use href="#i-rocket"/></svg>Careers</a>
    <a href="/admin/careers/jobs.html" data-section="jobs" data-roles="owner,admin,hr" hidden class="sub"><svg><use href="#i-file"/></svg>Jobs</a>
    <a href="/admin/careers/applications.html" data-section="applications" data-roles="owner,admin,hr" hidden class="sub"><svg><use href="#i-users"/></svg>Applications</a>
    <a href="/admin/settings.html" data-section="settings" data-roles="owner" hidden><svg><use href="#i-settings"/></svg>Settings</a>
  </nav>
  <div class="dash-side-foot" style="flex-direction:column;align-items:stretch">
    <small class="subtle" id="admin-user-email">—</small>
    <button class="btn btn-ghost btn-sm" type="button" id="admin-logout">Log out</button>
  </div>
</aside>`;

const page = (section, title, body, extra = '') => `<!doctype html>
<html lang="en" class="no-js">
<head>
  <!--@include head-->
  <title>${title} · Admin | InvenLogic</title>
  <meta name="robots" content="noindex, nofollow">
  <script type="module" src="/src/js/main.js"></script>
</head>
<body data-page="admin" data-section="${section}" data-admin id="top">
  <!--@include sprite-->
  <div class="dash-gate" id="admin-gate"><div class="spinner" aria-hidden="true"></div><p class="muted">Checking access…</p></div>
  <div class="dash-layout admin-layout" id="admin-app" hidden>
    ${NAV}
    <main id="main" class="dash-main">
      <header class="dash-head">
        <div><span class="eyebrow">Admin</span><h1 class="display display-md">${title}</h1></div>
        <div class="notif-wrap" id="admin-notif-wrap">
          <button class="icon-btn" type="button" id="admin-notif-trigger" aria-label="Notifications"><svg><use href="#i-bell"/></svg><i class="dot" id="admin-notif-dot" hidden></i></button>
          <div class="notif-menu" id="admin-notif-list"></div>
        </div>
      </header>
      <div class="empty-roles" id="admin-denied" hidden><h2 class="display-sm">You don't have access to this section.</h2></div>
${body}
    </main>
  </div>
${extra}
</body>
</html>
`;

const drawer = (id, title) => `
  <div class="overlay drawer-overlay" id="${id}" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="drawer"><button class="icon-btn drawer-close" type="button" data-close="${id}" aria-label="Close"><svg><use href="#i-plus"/></svg></button><div id="${id}-content" class="drawer-body"></div></div>
  </div>`;

const kpi = (attr, key, label) => `<div class="card stat-card"><b ${attr}="${key}">0</b><span>${label}</span></div>`;

const PAGES = {
  'admin.html': ['leads', 'Dashboard', `
      <p class="muted">"Are You Interested?" lead pipeline — live from Firestore.</p>
      <div class="stat-grid">${kpi('data-kpi', 'total', 'Total Leads')}${kpi('data-kpi', 'new', 'New Leads')}${kpi('data-kpi', 'contacted', 'Contacted Leads')}${kpi('data-kpi', 'converted', 'Converted Leads')}${kpi('data-kpi', 'today', "Today's Leads")}${kpi('data-kpi', 'thisMonth', "This Month's Leads")}</div>
      <section class="card toolbar">
        <input class="input" id="lead-search" type="search" placeholder="Search name, company, phone or email…" aria-label="Search leads">
        <select class="select" id="filter-category" aria-label="Category">${opts(CATS, 'Category')}</select>
        <select class="select" id="filter-business-type" aria-label="Business type">${opts(TYPES, 'Business type')}</select>
        <select class="select" id="filter-industry" aria-label="Industry">${opts(TYPES, 'Industry')}</select>
        <select class="select" id="filter-state" aria-label="State">${opts(STATES, 'State')}</select>
        <select class="select" id="filter-outlets" aria-label="Outlets">${opts(OUTLETS, 'Outlets')}</select>
        <select class="select" id="filter-date" aria-label="Date"><option value="all">All time</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="custom">Custom range…</option></select>
        <select class="select" id="filter-status" aria-label="Status"><option value="">Status</option><option value="new">New</option><option value="contacted">Contacted</option><option value="interested">Interested</option><option value="demo_scheduled">Demo Scheduled</option><option value="proposal_sent">Proposal Sent</option><option value="negotiation">Negotiation</option><option value="won">Converted</option><option value="lost">Lost</option></select>
        <select class="select" id="sort-by" aria-label="Sort"><option value="newest">Newest</option><option value="oldest">Oldest</option></select>
        <div class="row" id="custom-date-range" hidden><label class="small">From <input class="input" type="date" id="filter-date-from"></label><label class="small">To <input class="input" type="date" id="filter-date-to"></label></div>
        <div class="row" style="margin-left:auto">
          <button class="btn btn-ghost btn-sm" type="button" id="reset-filters">Reset</button>
          <button class="btn btn-ghost btn-sm" type="button" id="export-csv"><svg><use href="#i-upload"/></svg>Export</button>
          <button class="btn btn-primary btn-sm" type="button" id="add-lead"><svg><use href="#i-plus"/></svg>Add Lead</button>
        </div>
      </section>
      <div class="card bulk-bar" id="bulk-bar" hidden>
        <b id="bulk-count">0 selected</b>
        <select class="select sm" id="bulk-status" aria-label="Set status"><option value="">Set status…</option><option value="new">New</option><option value="contacted">Contacted</option><option value="interested">Interested</option><option value="demo_scheduled">Demo Scheduled</option><option value="proposal_sent">Proposal Sent</option><option value="negotiation">Negotiation</option><option value="won">Converted</option><option value="lost">Lost</option></select>
        <input class="input sm" id="bulk-assign" placeholder="Assign to…" list="exec-list"><button class="btn btn-ghost btn-sm" type="button" id="bulk-assign-btn">Assign</button>
        <button class="btn btn-ghost btn-sm danger" type="button" id="bulk-delete">Delete</button>
      </div>
      <section class="card table-card">
        <div id="lead-skeleton"><div class="spinner sm"></div></div>
        <div class="table-wrap"><table class="table admin-table" id="lead-table" hidden>
          <thead><tr><th><input type="checkbox" id="select-all" aria-label="Select all"></th><th class="sortable" data-sort="createdAt">Date</th><th class="sortable" data-sort="fullName">Name</th><th class="sortable" data-sort="companyName">Company</th><th>Category</th><th>Phone</th><th>Email</th><th>Business type</th><th>Outlets</th><th class="sortable" data-sort="state">State</th><th>City</th><th>Source</th><th class="sortable" data-sort="status">Status</th><th>Assigned to</th><th></th></tr></thead>
          <tbody id="lead-table-body"></tbody>
        </table></div>
        <p class="muted" id="lead-empty" hidden style="padding:24px;text-align:center">No leads match your filters.</p>
        <div class="table-foot"><span class="small subtle" id="pagination-summary"></span><div class="row"><label class="small">Rows per page <select class="select sm" id="rows-per-page"><option>25</option><option>50</option><option>100</option></select></label><button class="btn btn-ghost btn-sm" type="button" id="page-prev">‹</button><span class="small" id="page-indicator"></span><button class="btn btn-ghost btn-sm" type="button" id="page-next">›</button><button class="btn btn-ghost btn-sm" type="button" id="load-more" hidden>Load more</button></div></div>
      </section>
      <datalist id="exec-list"></datalist>`, `${drawer('lead-drawer', 'Lead details').replace('id="lead-drawer-content"', 'id="drawer-content"')}
  <div class="overlay modal-overlay" id="add-lead-modal" role="dialog" aria-modal="true" aria-label="Add lead">
    <form class="modal card" id="add-lead-form">
      <div class="row" style="justify-content:space-between"><h2 class="display-sm">Add lead</h2><button class="icon-btn" type="button" data-close="add-lead-modal" aria-label="Close"><svg style="transform:rotate(45deg)"><use href="#i-plus"/></svg></button></div>
      <div class="form-grid">
        <div class="field"><label for="al-fullName">Full name *</label><input class="input" id="al-fullName" required></div>
        <div class="field"><label for="al-companyName">Company name *</label><input class="input" id="al-companyName" required></div>
        <div class="field"><label for="al-phone">Mobile *</label><input class="input" id="al-phone" required></div>
        <div class="field"><label for="al-email">Email</label><input class="input" id="al-email" type="email"></div>
        <div class="field"><label for="al-category">Category</label><select class="select" id="al-category">${opts(CATS, 'Select…')}</select></div>
        <div class="field"><label for="al-businessType">Business type</label><select class="select" id="al-businessType">${opts(TYPES, 'Select…')}</select></div>
        <div class="field"><label for="al-numberOfOutlets">Outlets</label><select class="select" id="al-numberOfOutlets">${opts(OUTLETS)}</select></div>
        <div class="field"><label for="al-state">State</label><select class="select" id="al-state">${opts(STATES, 'Select…')}</select></div>
        <div class="field"><label for="al-city">City</label><input class="input" id="al-city"></div>
        <div class="field full"><label for="al-message">Message</label><textarea class="textarea" id="al-message" rows="2"></textarea></div>
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" type="button" data-close="add-lead-modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit">Add lead</button></div>
    </form>
  </div>`],
  'admin/visitor-intelligence.html': ['visitors', 'Visitor Intelligence', `
      <div class="stat-grid five">${kpi('data-vkpi', 'total', 'Total Visitors')}${kpi('data-vkpi', 'companies', 'Identified Companies')}${kpi('data-vkpi', 'high', 'High Intent')}${kpi('data-vkpi', 'hot', 'Hot Visitors')}${kpi('data-vkpi', 'returning', 'Returning Visitors')}</div>
      <div class="grid grid-3">
        <section class="card"><h2 class="display-sm">Top Pages</h2><ul class="rank" id="top-pages"></ul></section>
        <section class="card"><h2 class="display-sm">Top Companies</h2><ul class="rank" id="top-companies"></ul></section>
        <section class="card"><h2 class="display-sm">Traffic Sources</h2><ul class="rank" id="top-sources"></ul></section>
      </div>
      <section class="card table-card">
        <div class="row" style="justify-content:space-between;padding:4px 4px 12px"><b>Visitors</b><select class="select sm" id="vi-status-filter" aria-label="Status"></select></div>
        <div class="table-wrap"><table class="table admin-table" id="vi-table" hidden><thead><tr><th>Company</th><th>Location</th><th>Pages</th><th>Last Visit</th><th>Duration</th><th>Intent</th><th>Source</th><th>Status</th></tr></thead><tbody id="vi-body"></tbody></table></div>
        <div class="empty-roles" id="vi-empty" style="border:0"><h3 class="display-sm">No visitors tracked yet</h3><p class="muted">Once visitors browse the site (and accept analytics), sessions will appear here in real time.</p></div>
      </section>`, drawer('vi-drawer', 'Visitor')],
  'admin/users.html': ['users', 'Users', `
      <p class="form-status is-err" id="users-owner-notice" hidden>Only the owner can change roles or deactivate users.</p>
      <section class="card table-card">
        <div id="users-skeleton"><div class="spinner sm"></div></div>
        <div class="table-wrap"><table class="table admin-table"><thead><tr><th>Name</th><th>Company</th><th>Email</th><th>Mobile</th><th>State</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead><tbody id="users-body"></tbody></table></div>
        <p class="muted" id="users-empty" hidden style="padding:24px;text-align:center">No users yet</p>
      </section>`],
  'admin/careers.html': ['careers', 'Careers', `
      <div class="stat-grid">${kpi('data-ckpi', 'openJobs', 'Open Jobs')}${kpi('data-ckpi', 'totalApplications', 'Applications')}${kpi('data-ckpi', 'todayApplications', "Today's Applications")}${kpi('data-ckpi', 'interviews', 'Interviews')}${kpi('data-ckpi', 'rejected', 'Rejected')}${kpi('data-ckpi', 'hired', 'Hired')}</div>
      <div class="grid grid-2">
        <a class="card spotlight dash-link" href="/admin/careers/jobs.html"><span class="icon-box sm"><svg><use href="#i-file"/></svg></span><b>Manage Jobs →</b><small>Create, edit, duplicate, archive and delete openings.</small></a>
        <a class="card spotlight dash-link" href="/admin/careers/applications.html"><span class="icon-box sm"><svg><use href="#i-users"/></svg></span><b>Manage Applications →</b><small>Review candidates, move stages, rate and add notes.</small></a>
      </div>`],
  'admin/careers/jobs.html': ['jobs', 'Jobs', `
      <div class="row" style="justify-content:flex-end"><button class="btn btn-primary btn-sm" type="button" id="job-create-btn"><svg><use href="#i-plus"/></svg>Create Job</button></div>
      <section class="card table-card">
        <div id="jobs-skeleton"><div class="spinner sm"></div></div>
        <div class="table-wrap"><table class="table admin-table"><thead><tr><th>Title</th><th>Department</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody id="jobs-body"></tbody></table></div>
        <p class="muted" id="jobs-empty" hidden style="padding:24px;text-align:center">No jobs yet — create the first one.</p>
      </section>`, `
  <div class="overlay modal-overlay" id="job-modal" role="dialog" aria-modal="true" aria-label="Job">
    <form class="modal card wide" id="job-form">
      <input type="hidden" name="jobId">
      <div class="row" style="justify-content:space-between"><h2 class="display-sm" id="job-modal-title">Create job</h2><button class="icon-btn" type="button" data-close="job-modal" aria-label="Close"><svg style="transform:rotate(45deg)"><use href="#i-plus"/></svg></button></div>
      <div class="form-grid">
        <div class="field full"><label>Title *</label><input class="input" name="title" required></div>
        <div class="field"><label>Department</label><select class="select" name="departmentId" id="jf-department"></select></div>
        <div class="field"><label>Employment type</label><select class="select" name="employmentType"><option>Full Time</option><option>Part Time</option><option>Internship</option><option>Contract</option></select></div>
        <div class="field"><label>Experience min (yrs)</label><input class="input" type="number" min="0" name="experienceMin" value="0"></div>
        <div class="field"><label>Experience max (yrs)</label><input class="input" type="number" min="0" name="experienceMax" value="2"></div>
        <div class="field"><label>Location</label><input class="input" name="location" value="Indore, India"></div>
        <div class="field"><label>Salary display</label><input class="input" name="salaryDisplay" placeholder="Not disclosed"></div>
        <div class="field"><label>Illustration</label><select class="select" name="illustrationKey"><option>engineering</option><option>marketing</option><option>sales</option><option>design</option><option>hr</option><option>support</option></select></div>
        <div class="field"><label>Status</label><select class="select" name="status"><option value="draft">Draft</option><option value="open">Open</option><option value="closed">Closed</option><option value="archived">Archived</option></select></div>
        <div class="field full"><label>Skills (comma separated)</label><input class="input" name="skills"></div>
        <div class="field full"><label>Description</label><textarea class="textarea" name="description" rows="3"></textarea></div>
        <div class="field"><label>Responsibilities (one per line)</label><textarea class="textarea" name="responsibilities" rows="4"></textarea></div>
        <div class="field"><label>Requirements (one per line)</label><textarea class="textarea" name="requirements" rows="4"></textarea></div>
        <div class="field full"><label>Benefits (one per line)</label><textarea class="textarea" name="benefits" rows="3"></textarea></div>
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" type="button" data-close="job-modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit">Save job</button></div>
    </form>
  </div>`],
  'admin/careers/applications.html': ['applications', 'Applications', `
      <section class="card toolbar">
        <input class="input" id="app-search" type="search" placeholder="Search candidate, email, phone or job…" aria-label="Search applications">
        <select class="select" id="app-stage" aria-label="Stage"></select>
        <select class="select" id="app-job" aria-label="Job"></select>
        <button class="btn btn-ghost btn-sm" type="button" id="apps-reset" style="margin-left:auto">Reset</button>
      </section>
      <section class="card table-card">
        <div id="apps-skeleton"><div class="spinner sm"></div></div>
        <div class="table-wrap"><table class="table admin-table"><thead><tr><th>Candidate</th><th>Resume</th><th>Phone</th><th>Email</th><th>Applied</th><th>Experience</th><th>Stage</th><th>Actions</th></tr></thead><tbody id="apps-body"></tbody></table></div>
        <p class="muted" id="apps-empty" hidden style="padding:24px;text-align:center">No applications match your filters.</p>
        <div class="table-foot"><span></span><div class="row"><label class="small">Rows per page <select class="select sm" id="apps-rows"><option>25</option><option>50</option><option>100</option></select></label><button class="btn btn-ghost btn-sm" type="button" id="apps-prev">‹</button><span class="small" id="apps-page"></span><button class="btn btn-ghost btn-sm" type="button" id="apps-next">›</button><button class="btn btn-ghost btn-sm" type="button" id="apps-more" hidden>Load more</button></div></div>
      </section>`, drawer('app-drawer', 'Application')],
  'admin/settings.html': ['settings', 'Settings', `
      <div class="grid grid-2">
        <section class="card"><h2 class="display-sm">Sales executives</h2><p class="muted small" style="margin:6px 0 12px">One name per line — used as suggestions when assigning leads.</p><textarea class="textarea" id="settings-executives" rows="8"></textarea></section>
        <section class="card"><h2 class="display-sm">Lead sources</h2><p class="muted small" style="margin:6px 0 12px">One source per line — for reference when tagging lead origin.</p><textarea class="textarea" id="settings-sources" rows="8"></textarea></section>
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-primary" type="button" id="settings-save">Save settings</button></div>`],
};

for (const [file, [section, title, body, extra]] of Object.entries(PAGES)) {
  const out = join(ROOT, file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(section, title, body, extra));
}
console.log(`generated ${Object.keys(PAGES).length} admin pages`);
