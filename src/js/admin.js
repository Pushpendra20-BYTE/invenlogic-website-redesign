/**
 * Staff admin panel — same Firestore collections, fields, roles and audit trail
 * as the live invenlogic.com admin:
 *   early_access_leads (+ /activities) · audit_logs · users · settings/general
 *   visitor_sessions · visitor_events · visitor_intelligence
 *   jobs · jobApplications · interviewNotes · departments · notifications
 * Loaded only on /admin pages (English, staff roles only).
 */
import {
  getFirestore, collection, doc, query, where, orderBy, limit, onSnapshot, getDoc, setDoc, updateDoc,
  addDoc, deleteDoc, serverTimestamp, Timestamp, getCountFromServer,
} from 'firebase/firestore';
import { app } from './firebase-app.js';
import { auth, currentUser, getUserProfile, isStaffRole, can, signOutUser } from './auth.js';

const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (v) => (v?.toDate ? v.toDate().toISOString() : v);
const dt = (v) => { if (!v) return '—'; const d = new Date(v); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN'); };
const dShort = (v) => { if (!v) return '—'; const d = new Date(v); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN'); };
const LOGIN = () => (location.pathname.endsWith('.html') ? '/login.html' : '/en/login');
const ROLE = { owner: 'Owner', admin: 'Admin', manager: 'Manager', user: 'User', hr: 'HR' };
let ME = null; // { uid, email, role }

/* ---------- UI helpers ---------- */
function toast(msg, kind = 'success') {
  let host = $('toast-host');
  if (!host) { host = document.createElement('div'); host.id = 'toast-host'; document.body.appendChild(host); }
  const t = document.createElement('div');
  t.className = `toast ${kind === 'error' ? 'is-err' : 'is-ok'}`;
  t.textContent = msg;
  host.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 2600);
}
const badge = (label, tone = 'default') => `<span class="sbadge t-${tone}"><i></i>${esc(label)}</span>`;
function openPanel(id) { $(id)?.classList.add('is-open'); document.body.style.overflow = 'hidden'; }
function closePanel(id) { $(id)?.classList.remove('is-open'); document.body.style.overflow = ''; }
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-close]');
  if (c) closePanel(c.dataset.close);
  if (e.target.classList?.contains('overlay')) closePanel(e.target.id);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.overlay.is-open').forEach((o) => closePanel(o.id)); });
function csv(name, rows) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([[keys.join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.appendChild(a); a.click(); a.remove();
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
function countUp(el, to) {
  const from = Number(el.textContent) || 0;
  if (from === to) return;
  const t0 = performance.now();
  const step = (t) => { const p = Math.min(1, (t - t0) / 500); el.textContent = String(Math.round(from + (to - from) * p)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
async function audit(action, targetCollection, targetId, metadata) {
  await addDoc(collection(db, 'audit_logs'), { actorUid: ME.uid, actorEmail: ME.email ?? null, action, targetCollection, targetId, metadata: metadata ?? null, createdAt: serverTimestamp() });
}

/* =========================================================
   Layout: gate, role-gated nav, notifications, logout
   ========================================================= */
async function gate() {
  const user = await currentUser();
  if (!user) { location.assign(LOGIN()); return null; }
  const p = await getUserProfile(user.uid);
  if (!p || !isStaffRole(p.role) || !p.active) { location.assign(LOGIN()); return null; }
  ME = { uid: user.uid, email: user.email, role: p.role, name: p.name };
  $('admin-gate').hidden = true;
  $('admin-app').hidden = false;
  $('admin-user-email').textContent = `${user.email ?? ''} (${ROLE[p.role] ?? p.role})`;
  $$('[data-roles]').forEach((el) => { el.hidden = !(el.dataset.roles.split(',').includes(p.role)); });
  const section = document.body.dataset.section;
  $$(`.admin-nav [data-section="${section}"]`).forEach((a) => a.classList.add('is-active'));
  $('admin-logout')?.addEventListener('click', async () => { await signOutUser(); location.assign(LOGIN()); });
  // notifications bell
  const wrap = $('admin-notif-wrap');
  $('admin-notif-trigger')?.addEventListener('click', (e) => { e.stopPropagation(); wrap.classList.toggle('is-open'); });
  document.addEventListener('click', () => wrap?.classList.remove('is-open'));
  onSnapshot(query(collection(db, 'notifications'), where('toUid', '==', user.uid), orderBy('createdAt', 'desc')), (snap) => {
    const items = snap.docs.map((d) => ({ ...d.data(), id: d.id, createdAt: iso(d.data().createdAt) }));
    $('admin-notif-dot').hidden = !items.some((n) => !n.read);
    $('admin-notif-list').innerHTML = items.length ? items.slice(0, 20).map((n) => `<button type="button" class="notif-item${n.read ? '' : ' unread'}" data-nid="${n.id}"><b>${esc(n.title)}</b><span>${esc(n.body)}</span><small>${dt(n.createdAt)}</small></button>`).join('') : '<p class="muted small" style="padding:14px;text-align:center">No notifications yet.</p>';
    $$('[data-nid]', $('admin-notif-list')).forEach((b) => b.addEventListener('click', () => { if (b.classList.contains('unread')) updateDoc(doc(db, 'notifications', b.dataset.nid), { read: true }); }));
  }, () => {});
  return ME;
}

/* =========================================================
   Leads (early_access_leads)
   ========================================================= */
const LEADS = 'early_access_leads';
const L_STATUS = { new: ['New', 'primary'], contacted: ['Contacted', 'info'], interested: ['Interested', 'primary'], demo_scheduled: ['Demo Scheduled', 'warning'], proposal_sent: ['Proposal Sent', 'warning'], negotiation: ['Negotiation', 'warning'], won: ['Converted', 'success'], lost: ['Lost', 'danger'] };
const lBadge = (s) => badge(L_STATUS[s]?.[0] ?? s ?? '—', L_STATUS[s]?.[1] ?? 'default');
async function leadActivity(id, a) { await addDoc(collection(db, LEADS, id, 'activities'), { ...a, createdAt: serverTimestamp() }); }
async function setLeadStatus(id, status) { await updateDoc(doc(db, LEADS, id), { status }); await leadActivity(id, { type: 'status_change', text: `Status changed to ${status}`, createdBy: ME.uid }); await audit('lead.status_change', LEADS, id, { status }); }
async function assignLead(id, who) { await updateDoc(doc(db, LEADS, id), { assignedTo: who }); await leadActivity(id, { type: 'note', text: `Assigned to ${who}`, createdBy: ME.uid }); await audit('lead.assign', LEADS, id, { assignedTo: who }); }
async function followUp(id, date) { await updateDoc(doc(db, LEADS, id), { nextFollowUpDate: date }); await leadActivity(id, { type: 'follow_up_set', text: `Next follow-up set to ${date}`, createdBy: ME.uid }); await audit('lead.follow_up_set', LEADS, id, { date }); }
async function addLeadNote(id, text) { await leadActivity(id, { type: 'note', text, createdBy: ME.uid }); await audit('lead.note_added', LEADS, id); }
async function deleteLeads(ids) { await Promise.all(ids.map((id) => deleteDoc(doc(db, LEADS, id)))); await Promise.all(ids.map((id) => audit('lead.delete', LEADS, id))); }

async function leadKpis() {
  const c = collection(db, LEADS);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const n = async (q) => (await getCountFromServer(q)).data().count;
  const [total, nw, contacted, converted, td, tm] = await Promise.all([
    n(query(c)), n(query(c, where('status', '==', 'new'))), n(query(c, where('status', '==', 'contacted'))), n(query(c, where('status', '==', 'won'))),
    n(query(c, where('createdAt', '>=', Timestamp.fromDate(today)))), n(query(c, where('createdAt', '>=', Timestamp.fromDate(month)))),
  ]);
  return { total, new: nw, contacted, converted, today: td, thisMonth: tm };
}

function initLeads() {
  let all = [], more = false, pageSize = 100, unsub = null, ready = false, page = 1, per = 25, sortKey = 'createdAt', sortDir = 'desc';
  const sel = new Set();
  const v = (id) => ($(id)?.value ?? '').trim();
  const refreshKpis = async () => { try { const k = await leadKpis(); Object.entries(k).forEach(([key, val]) => { const el = document.querySelector(`[data-kpi="${key}"]`); if (el) countUp(el, val); }); } catch (e) { console.error('KPI', e); } };
  const range = () => {
    const f = v('filter-date') || 'all', n = new Date();
    if (f === 'today') return { from: new Date(n.getFullYear(), n.getMonth(), n.getDate()) };
    if (f === 'yesterday') return { from: new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1), to: new Date(n.getFullYear(), n.getMonth(), n.getDate()) };
    if (f === '7d') return { from: new Date(n - 7 * 864e5) };
    if (f === '30d') return { from: new Date(n - 30 * 864e5) };
    if (f === 'custom') return { from: v('filter-date-from') ? new Date(v('filter-date-from')) : undefined, to: v('filter-date-to') ? new Date(`${v('filter-date-to')}T23:59:59`) : undefined };
    return {};
  };
  const filtered = () => {
    const q = v('lead-search').toLowerCase();
    const f = { category: v('filter-category'), businessType: v('filter-business-type'), industry: v('filter-industry'), state: v('filter-state'), numberOfOutlets: v('filter-outlets') };
    let rows = all.filter((l) => (!q || [l.fullName, l.companyName, l.phone, l.email].some((x) => (x ?? '').toLowerCase().includes(q))) && Object.entries(f).every(([k, val]) => !val || l[k] === val));
    rows = [...rows].sort((a, b) => { const r = sortKey === 'createdAt' ? new Date(a.createdAt) - new Date(b.createdAt) : String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? '')); return sortDir === 'asc' ? r : -r; });
    return rows;
  };
  const initials = (n = '') => { const p = n.trim().split(/\s+/).filter(Boolean); return (p.length > 1 ? p[0][0] + p[1][0] : p[0]?.[0] ?? '?').toUpperCase(); };
  function render() {
    const rows = filtered();
    $('lead-skeleton').hidden = ready;
    $('lead-table').hidden = !ready;
    $('lead-empty').hidden = !ready || rows.length > 0;
    const pages = Math.max(1, Math.ceil(rows.length / per));
    page = Math.min(page, pages);
    $('lead-table-body').innerHTML = rows.slice((page - 1) * per, page * per).map((l) => `
      <tr data-id="${l.id}">
        <td><input type="checkbox" class="row-select" data-id="${l.id}" ${sel.has(l.id) ? 'checked' : ''} aria-label="Select"></td>
        <td class="nowrap subtle">${dShort(l.createdAt)}</td>
        <td><span class="who"><span class="avatar xs">${esc(initials(l.fullName))}</span><b>${esc(l.fullName)}</b></span></td>
        <td>${esc(l.companyName)}</td><td>${esc(l.category) || '—'}</td><td class="nowrap">${esc(l.phone)}</td><td>${esc(l.email) || '—'}</td>
        <td>${esc(l.businessType)}</td><td>${esc(l.numberOfOutlets)}</td><td>${esc(l.state) || '—'}</td><td>${esc(l.city) || '—'}</td>
        <td>${esc(l.source) || '—'}</td><td>${lBadge(l.status)}</td><td>${esc(l.assignedTo) || '—'}</td>
        <td><button type="button" class="link-btn view-lead" data-id="${l.id}">View</button></td>
      </tr>`).join('');
    $$('.sortable', $('lead-table')).forEach((th) => { th.dataset.dir = th.dataset.sort === sortKey ? sortDir : ''; });
    const start = rows.length ? (page - 1) * per + 1 : 0;
    $('pagination-summary').textContent = `${start}–${Math.min(page * per, rows.length)} of ${rows.length}`;
    $('page-indicator').textContent = `Page ${page} of ${pages}`;
    $('page-prev').disabled = page <= 1; $('page-next').disabled = page >= pages;
    $('load-more').hidden = !more;
    bulkBar();
  }
  function bulkBar() {
    $('bulk-bar').hidden = sel.size === 0;
    $('bulk-count').textContent = `${sel.size} selected`;
    $('bulk-delete').hidden = !can(ME.role, 'delete');
  }
  function subscribe() {
    unsub?.(); ready = false; render();
    const { from, to } = range();
    const cons = [];
    if (v('filter-status')) cons.push(where('status', '==', v('filter-status')));
    if (from) cons.push(where('createdAt', '>=', Timestamp.fromDate(from)));
    if (to) cons.push(where('createdAt', '<=', Timestamp.fromDate(to)));
    cons.push(orderBy('createdAt', v('sort-by') === 'oldest' ? 'asc' : 'desc'), limit(pageSize + 1));
    unsub = onSnapshot(query(collection(db, LEADS), ...cons), (snap) => {
      const docs = snap.docs.slice(0, pageSize);
      more = snap.docs.length > pageSize;
      all = docs.map((d) => ({ id: d.id, ...d.data(), createdAt: iso(d.data().createdAt) }));
      ready = true; render(); debounce(refreshKpis, 300)();
    }, (e) => { console.error(e); toast('Could not load leads (permission?)', 'error'); ready = true; render(); });
  }
  let actUnsub = null;
  function openLead(id) {
    const l = all.find((x) => x.id === id);
    if (!l) return;
    const up = can(ME.role, 'update'), notes = up || can(ME.role, 'update:notes'), del = can(ME.role, 'delete');
    const f = (label, val) => `<div><small>${label}</small><p>${esc(val) || '—'}</p></div>`;
    $('drawer-content').innerHTML = `
      <div class="drawer-head"><span class="avatar">${esc(initials(l.fullName))}</span><div><h3 class="display-sm">${esc(l.fullName)}</h3><p class="muted small">${esc(l.companyName)}</p></div></div>
      <div class="kv-grid">${f('Phone', l.phone)}${f('Email', l.email)}${f('Category', l.category)}${f('Business type', l.businessType)}${f('Industry', l.industry)}${f('Outlets', l.numberOfOutlets)}${f('State', l.state)}${f('City', l.city)}${f('Source', l.source)}${f('Browser', l.browser)}${f('Device', l.device)}${f('UTM source', l.utmSource)}${f('UTM campaign', l.utmCampaign)}${f('Created', dt(l.createdAt))}</div>
      ${l.message ? `<div class="box"><small>Message</small><p>${esc(l.message)}</p></div>` : ''}
      <div class="box"><label for="d-status">Status</label><select class="select" id="d-status" ${up ? '' : 'disabled'}>${Object.entries(L_STATUS).map(([k, [lab]]) => `<option value="${k}" ${l.status === k ? 'selected' : ''}>${lab}</option>`).join('')}</select></div>
      <div class="box"><label for="d-assign">Assigned to</label><div class="row"><input class="input" id="d-assign" value="${esc(l.assignedTo)}" placeholder="Sales executive name" list="exec-list" ${up ? '' : 'disabled'}><button class="btn btn-primary btn-sm" id="d-assign-save" type="button" ${up ? '' : 'disabled'}>Save</button></div></div>
      <div class="box"><label for="d-follow">Next follow-up</label><div class="row"><input class="input" type="date" id="d-follow" value="${esc(l.nextFollowUpDate ?? '')}" ${up ? '' : 'disabled'}><button class="btn btn-primary btn-sm" id="d-follow-save" type="button" ${up ? '' : 'disabled'}>Save</button></div></div>
      <div class="box"><label for="d-note">Add a note</label><textarea class="textarea" id="d-note" rows="2" placeholder="Call summary, next steps…" ${notes ? '' : 'disabled'}></textarea><button class="btn btn-ghost btn-sm" id="d-note-save" type="button" style="margin-top:8px" ${notes ? '' : 'disabled'}>Add note</button></div>
      <div><small class="subtle">Activity timeline</small><div id="d-acts" class="timeline-list"><p class="muted small">Loading…</p></div></div>
      <div class="row" style="border-top:1px solid var(--line);padding-top:14px"><button class="btn btn-ghost btn-sm" id="d-export" type="button">Export lead</button>${del ? '<button class="btn btn-ghost btn-sm danger" id="d-delete" type="button">Delete lead</button>' : ''}</div>`;
    $('d-status')?.addEventListener('change', async (e) => { await setLeadStatus(l.id, e.target.value); toast('Status updated'); });
    $('d-assign-save')?.addEventListener('click', async () => { const w = $('d-assign').value.trim(); if (w) { await assignLead(l.id, w); toast('Lead assigned'); } });
    $('d-follow-save')?.addEventListener('click', async () => { const d = $('d-follow').value; if (d) { await followUp(l.id, d); toast('Follow-up saved'); } });
    $('d-note-save')?.addEventListener('click', async () => { const t = $('d-note').value.trim(); if (t) { await addLeadNote(l.id, t); $('d-note').value = ''; toast('Note added'); } });
    $('d-export')?.addEventListener('click', () => csv(`lead-${l.id}-${Date.now()}.csv`, [row(l)]));
    $('d-delete')?.addEventListener('click', async () => { if (confirm(`Delete lead "${l.fullName}"? This cannot be undone.`)) { await deleteLeads([l.id]); toast('Lead deleted'); closePanel('lead-drawer'); } });
    actUnsub?.();
    actUnsub = onSnapshot(query(collection(db, LEADS, l.id, 'activities'), orderBy('createdAt', 'desc')), (snap) => {
      const acts = snap.docs.map((d) => ({ ...d.data(), createdAt: iso(d.data().createdAt) }));
      $('d-acts').innerHTML = acts.length ? acts.map((a) => `<div class="act"><p>${esc(a.text)}</p><small>${dt(a.createdAt)}</small></div>`).join('') : '<p class="muted small">No activity yet.</p>';
    }, () => {});
    openPanel('lead-drawer');
  }
  const row = (l) => ({ Date: dShort(l.createdAt), 'Full name': l.fullName, Company: l.companyName, Category: l.category ?? '', Email: l.email ?? '', Phone: l.phone, 'Business type': l.businessType, Industry: l.industry, Outlets: l.numberOfOutlets, State: l.state ?? '', City: l.city ?? '', Status: L_STATUS[l.status]?.[0] ?? l.status, 'Assigned to': l.assignedTo ?? '', 'Next follow-up': l.nextFollowUpDate ?? '', Source: l.source, Language: l.language });

  // wire filters & actions
  const rerender = debounce(() => { page = 1; render(); }, 200);
  $('lead-search').addEventListener('input', rerender);
  ['filter-category', 'filter-business-type', 'filter-industry', 'filter-state', 'filter-outlets'].forEach((id) => $(id).addEventListener('change', () => { page = 1; render(); }));
  ['filter-status', 'filter-date', 'filter-date-from', 'filter-date-to', 'sort-by'].forEach((id) => $(id).addEventListener('change', () => { page = 1; subscribe(); }));
  $('filter-date').addEventListener('change', (e) => { $('custom-date-range').hidden = e.target.value !== 'custom'; });
  $('reset-filters').addEventListener('click', () => {
    ['lead-search', 'filter-category', 'filter-business-type', 'filter-industry', 'filter-state', 'filter-outlets', 'filter-status', 'filter-date-from', 'filter-date-to'].forEach((id) => { $(id).value = ''; });
    $('filter-date').value = 'all'; $('sort-by').value = 'newest'; $('custom-date-range').hidden = true; sortKey = 'createdAt'; sortDir = 'desc'; page = 1; subscribe();
  });
  $$('.sortable', $('lead-table')).forEach((th) => th.addEventListener('click', () => { const k = th.dataset.sort; if (sortKey === k) sortDir = sortDir === 'asc' ? 'desc' : 'asc'; else { sortKey = k; sortDir = 'asc'; } page = 1; render(); }));
  $('rows-per-page').addEventListener('change', (e) => { per = Number(e.target.value); page = 1; render(); });
  $('page-prev').addEventListener('click', () => { page = Math.max(1, page - 1); render(); });
  $('page-next').addEventListener('click', () => { page += 1; render(); });
  $('load-more').addEventListener('click', () => { pageSize += 100; subscribe(); });
  $('lead-table-body').addEventListener('click', (e) => {
    const cb = e.target.closest('.row-select');
    if (cb) { cb.checked ? sel.add(cb.dataset.id) : sel.delete(cb.dataset.id); bulkBar(); return; }
    const tr = e.target.closest('tr[data-id]');
    if (tr && !e.target.closest('input')) openLead(tr.dataset.id);
  });
  $('select-all').addEventListener('change', (e) => { e.target.checked ? filtered().forEach((l) => sel.add(l.id)) : sel.clear(); render(); });
  $('export-csv').addEventListener('click', () => { const rows = filtered(); csv(`leads-${Date.now()}.csv`, (sel.size ? rows.filter((r) => sel.has(r.id)) : rows).map(row)); });
  $('bulk-delete').addEventListener('click', async () => { if (!can(ME.role, 'delete')) return toast('Only the owner can delete leads', 'error'); if (confirm(`Delete ${sel.size} leads? This cannot be undone.`)) { await deleteLeads([...sel]); sel.clear(); toast('Leads deleted'); } });
  $('bulk-status').addEventListener('change', async (e) => { const s = e.target.value; if (!s) return; await Promise.all([...sel].map((id) => setLeadStatus(id, s))); e.target.value = ''; toast('Status updated for selected leads'); });
  $('bulk-assign-btn').addEventListener('click', async () => { const w = $('bulk-assign').value.trim(); if (!w || !sel.size) return; await Promise.all([...sel].map((id) => assignLead(id, w))); toast('Leads assigned'); });
  // add lead
  $('add-lead').addEventListener('click', () => openPanel('add-lead-modal'));
  $('add-lead-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const g = (id) => ($(id)?.value ?? '').trim();
    try {
      const ref = await addDoc(collection(db, LEADS), {
        category: g('al-category') || 'General Enquiry', fullName: g('al-fullName'), companyName: g('al-companyName'), phone: g('al-phone'), email: g('al-email') || null,
        businessType: g('al-businessType') || 'Other', industry: g('al-businessType') || 'Other', numberOfOutlets: g('al-numberOfOutlets') || '1',
        state: g('al-state') || null, city: g('al-city') || null, message: g('al-message') || null, source: 'admin-manual', language: 'en', status: 'new', assignedTo: null, createdAt: serverTimestamp(),
      });
      await audit('lead.created_manually', LEADS, ref.id);
      toast('Lead added'); closePanel('add-lead-modal'); e.target.reset();
    } catch (err) { console.error(err); toast('Could not add lead', 'error'); }
  });
  // sales executives (settings) → assign suggestions
  getDoc(doc(db, 'settings', 'general')).then((s) => { const ex = s.exists() ? s.data().salesExecutives ?? [] : []; $('exec-list').innerHTML = ex.map((x) => `<option>${esc(x)}</option>`).join(''); }).catch(() => {});
  refreshKpis();
  subscribe();
}

/* =========================================================
   Visitor Intelligence
   ========================================================= */
const V_STATUSES = ['New', 'Watching', 'High Intent', 'Contacted', 'Qualified', 'Demo Scheduled', 'Converted', 'Not Interested'];
const V_TONE = { New: 'primary', Watching: 'info', 'High Intent': 'warning', Contacted: 'warning', Qualified: 'success', 'Demo Scheduled': 'success', Converted: 'success', 'Not Interested': 'danger' };
const INTENT = { HOT: '🔥', HIGH: '🟠', MEDIUM: '🟡', LOW: '⚪' };
function initVisitors() {
  let sessions = [], intel = new Map(), filter = '';
  const source = (s) => { if (s.utmSource) return s.utmSource; if (!s.referrer) return 'Direct'; try { return new URL(s.referrer).hostname.replace(/^www\./, ''); } catch (e) { return 'Direct'; } };
  const mmss = (t) => `${Math.floor(t / 60)}m ${Math.round(t % 60)}s`;
  function aggregate() {
    const m = new Map();
    for (const s of sessions) {
      const e = m.get(s.visitorId);
      const pages = new Set([...(e?.pagesVisited ?? []), ...(s.pagesVisited ?? [])]);
      m.set(s.visitorId, {
        visitorId: s.visitorId,
        firstSeen: e && e.firstSeen < s.firstVisit ? e.firstSeen : s.firstVisit,
        lastSeen: e && e.lastSeen > s.lastVisit ? e.lastSeen : s.lastVisit,
        visitCount: (e?.visitCount ?? 0) + 1, totalTimeSeconds: (e?.totalTimeSeconds ?? 0) + (s.durationSeconds ?? 0), pagesVisited: [...pages],
        intentScore: Math.max(e?.intentScore ?? 0, s.intentScore ?? 0), intentLevel: e && e.intentScore >= (s.intentScore ?? 0) ? e.intentLevel : s.intentLevel,
        isReturningVisitor: (e?.isReturningVisitor ?? false) || s.isReturningVisitor, source: e?.source ?? source(s), landingPage: e?.landingPage ?? s.landingPage,
        intelligence: intel.get(s.visitorId),
      });
    }
    return [...m.values()].sort((a, b) => (a.lastSeen < b.lastSeen ? 1 : -1));
  }
  const top = (map, n = 5) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n);
  function render() {
    const vis = aggregate();
    const k = { total: vis.length, companies: vis.filter((x) => x.intelligence?.companyName).length, high: vis.filter((x) => ['HIGH', 'HOT'].includes(x.intentLevel)).length, hot: vis.filter((x) => x.intentLevel === 'HOT').length, returning: vis.filter((x) => x.isReturningVisitor).length };
    Object.entries(k).forEach(([key, val]) => { const el = document.querySelector(`[data-vkpi="${key}"]`); if (el) countUp(el, val); });
    const pages = new Map(); vis.forEach((x) => x.pagesVisited.forEach((p) => pages.set(p, (pages.get(p) ?? 0) + 1)));
    const srcs = new Map(); sessions.forEach((s) => { const so = source(s); srcs.set(so, (srcs.get(so) ?? 0) + 1); });
    const comps = vis.filter((x) => x.intelligence?.companyName).map((x) => [x.intelligence.companyName, x.visitCount]);
    const list = (id, rows) => { $(id).innerHTML = rows.length ? rows.map(([a, b]) => `<li><span>${esc(a)}</span><b>${b}</b></li>`).join('') : '<li class="muted small">No data yet</li>'; };
    list('top-pages', top(pages)); list('top-sources', top(srcs)); list('top-companies', top(comps));
    const rows = vis.filter((x) => !filter || (x.intelligence?.status ?? 'New') === filter);
    $('vi-empty').hidden = rows.length > 0;
    $('vi-table').hidden = rows.length === 0;
    $('vi-body').innerHTML = rows.slice(0, 300).map((x) => {
      const it = x.intelligence ?? {};
      const loc = [it.city, it.country].filter(Boolean).join(', ');
      return `<tr data-vid="${esc(x.visitorId)}"><td><b>${esc(it.companyName) || '<span class="subtle">Unknown</span>'}</b>${x.isReturningVisitor ? ' <span class="pill blue">Returning</span>' : ''}</td><td>${esc(loc) || '—'}</td><td>${x.pagesVisited.length}</td><td class="nowrap">${dt(x.lastSeen)}</td><td>${mmss(x.totalTimeSeconds)}</td><td>${INTENT[x.intentLevel] ?? ''} ${esc(x.intentLevel ?? '—')} <small class="subtle">(${x.intentScore})</small></td><td>${esc(x.source)}</td><td>${badge(it.status ?? 'New', V_TONE[it.status ?? 'New'])}</td></tr>`;
    }).join('');
  }
  $('vi-status-filter').innerHTML = `<option value="">All statuses</option>${V_STATUSES.map((s) => `<option>${s}</option>`).join('')}`;
  $('vi-status-filter').addEventListener('change', (e) => { filter = e.target.value; render(); });
  onSnapshot(query(collection(db, 'visitor_sessions'), orderBy('updatedAt', 'desc'), limit(1000)), (snap) => { sessions = snap.docs.map((d) => ({ ...d.data(), firstVisit: iso(d.data().firstVisit), lastVisit: iso(d.data().lastVisit) })); render(); }, (e) => { console.error(e); toast('Could not load visitor sessions', 'error'); });
  onSnapshot(query(collection(db, 'visitor_intelligence'), orderBy('lastSeen', 'desc'), limit(500)), (snap) => { intel = new Map(snap.docs.map((d) => [d.id, { ...d.data(), lastSeen: iso(d.data().lastSeen) }])); render(); }, () => {});
  $('vi-body').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-vid]');
    if (!tr) return;
    const vid = tr.dataset.vid;
    const x = aggregate().find((a) => a.visitorId === vid);
    const it = x.intelligence ?? {};
    $('vi-drawer-content').innerHTML = `
      <h3 class="display-sm">${esc(it.companyName) || 'Unknown visitor'}</h3><p class="muted small">${esc(vid)}</p>
      <div class="kv-grid"><div><small>First seen</small><p>${dt(x.firstSeen)}</p></div><div><small>Last seen</small><p>${dt(x.lastSeen)}</p></div><div><small>Visits</small><p>${x.visitCount}</p></div><div><small>Time on site</small><p>${mmss(x.totalTimeSeconds)}</p></div><div><small>Intent</small><p>${INTENT[x.intentLevel] ?? ''} ${esc(x.intentLevel)} (${x.intentScore})</p></div><div><small>Source</small><p>${esc(x.source)}</p></div><div><small>Landing page</small><p>${esc(x.landingPage)}</p></div></div>
      <div class="box"><label for="vi-status">Status</label><select class="select" id="vi-status">${V_STATUSES.map((s) => `<option ${s === (it.status ?? 'New') ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="box"><small>Pages visited</small><ul class="plain-list">${x.pagesVisited.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
      <div><small class="subtle">Recent events</small><div id="vi-events" class="timeline-list"><p class="muted small">Loading…</p></div></div>`;
    $('vi-status').addEventListener('change', async (ev) => {
      try { await setDoc(doc(db, 'visitor_intelligence', vid), { status: ev.target.value, updatedAt: serverTimestamp() }, { merge: true }); toast('Status updated'); } catch (err) { toast('Could not update status', 'error'); }
    });
    onSnapshot(query(collection(db, 'visitor_events'), orderBy('createdAt', 'desc'), limit(200)), (snap) => {
      const evs = snap.docs.map((d) => ({ ...d.data(), createdAt: iso(d.data().createdAt) })).filter((a) => a.visitorId === vid);
      $('vi-events').innerHTML = evs.length ? evs.map((a) => `<div class="act"><p><b>${esc(a.eventName)}</b> · ${esc(a.page)}</p><small>${dt(a.createdAt)}</small></div>`).join('') : '<p class="muted small">No events.</p>';
    }, () => {});
    openPanel('vi-drawer');
  });
}

/* =========================================================
   Users
   ========================================================= */
function initUsers() {
  const owner = can(ME.role, 'manage_users');
  $('users-owner-notice').hidden = owner;
  onSnapshot(query(collection(db, 'users'), orderBy('createdAt', 'desc')), (snap) => {
    const users = snap.docs.map((d) => ({ ...d.data(), uid: d.id, createdAt: iso(d.data().createdAt) }));
    $('users-skeleton').hidden = true;
    $('users-empty').hidden = users.length > 0;
    $('users-body').innerHTML = users.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.company)}</td><td>${esc(u.email)}</td><td>${esc(u.mobile)}</td><td>${esc(u.state)}</td>
      <td><select class="select sm role-select" data-uid="${u.uid}" ${owner ? '' : 'disabled'}>${['owner', 'admin', 'manager', 'hr', 'user'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${ROLE[r]}</option>`).join('')}</select></td>
      <td><label class="switch"><input type="checkbox" class="active-toggle" data-uid="${u.uid}" ${u.active ? 'checked' : ''} ${owner ? '' : 'disabled'}><span>${u.active ? 'Active' : 'Inactive'}</span></label></td><td class="nowrap subtle">${dShort(u.createdAt)}</td></tr>`).join('');
  }, (e) => { console.error(e); toast('Could not load users', 'error'); });
  $('users-body').addEventListener('change', async (e) => {
    const r = e.target.closest('.role-select'), a = e.target.closest('.active-toggle');
    try {
      if (r) { await updateDoc(doc(db, 'users', r.dataset.uid), { role: r.value }); await audit('user.role_change', 'users', r.dataset.uid, { role: r.value }); toast('Role updated'); }
      if (a) { await updateDoc(doc(db, 'users', a.dataset.uid), { active: a.checked }); await audit('user.active_change', 'users', a.dataset.uid, { active: a.checked }); toast(a.checked ? 'User activated' : 'User deactivated'); }
    } catch (err) { toast('Update failed', 'error'); }
  });
}

/* =========================================================
   Careers: overview, jobs, applications
   ========================================================= */
const JOBS = 'jobs', APPS = 'jobApplications', NOTES = 'interviewNotes';
const J_STATUS = { open: ['Open', 'success'], draft: ['Draft', 'default'], archived: ['Archived', 'warning'], closed: ['Closed', 'danger'] };
const A_STAGE = { applied: ['Applied', 'default'], shortlisted: ['Shortlisted', 'primary'], interview_scheduled: ['Interview Scheduled', 'info'], interview_completed: ['Interview Completed', 'info'], selected: ['Selected', 'success'], rejected: ['Rejected', 'danger'], joined: ['Joined', 'success'] };
const isoAll = (id, d) => { const o = { id, ...d }; ['postedAt', 'updatedAt', 'appliedAt', 'createdAt'].forEach((k) => { o[k] = iso(o[k]); }); return o; };

async function careersOverview() {
  const j = collection(db, JOBS), a = collection(db, APPS);
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const n = async (q) => (await getCountFromServer(q)).data().count;
  try {
    const [open, total, td, isch, icomp, rej, hired] = await Promise.all([n(query(j, where('status', '==', 'open'))), n(query(a)), n(query(a, where('appliedAt', '>=', Timestamp.fromDate(today)))), n(query(a, where('stage', '==', 'interview_scheduled'))), n(query(a, where('stage', '==', 'interview_completed'))), n(query(a, where('stage', '==', 'rejected'))), n(query(a, where('stage', '==', 'joined')))]);
    const k = { openJobs: open, totalApplications: total, todayApplications: td, interviews: isch + icomp, rejected: rej, hired };
    Object.entries(k).forEach(([key, val]) => { const el = document.querySelector(`[data-ckpi="${key}"]`); if (el) countUp(el, val); });
  } catch (e) { console.error(e); toast('Could not load careers stats', 'error'); }
}

function initJobs() {
  let jobs = [], depts = [];
  onSnapshot(query(collection(db, 'departments'), orderBy('order', 'asc')), (s) => { depts = s.docs.map((d) => isoAll(d.id, d.data())); $('jf-department').innerHTML = depts.map((d) => `<option value="${esc(d.departmentId ?? d.id)}">${esc(d.name)}</option>`).join('') || '<option value="general">General</option>'; }, () => {});
  onSnapshot(query(collection(db, JOBS), orderBy('postedAt', 'desc')), (s) => {
    jobs = s.docs.map((d) => isoAll(d.id, d.data()));
    $('jobs-skeleton').hidden = true;
    $('jobs-empty').hidden = jobs.length > 0;
    $('jobs-body').innerHTML = jobs.map((j) => `<tr><td><b>${esc(j.title)}</b></td><td>${esc(j.departmentName)}</td><td>${badge(J_STATUS[j.status]?.[0] ?? j.status, J_STATUS[j.status]?.[1])}</td><td class="nowrap subtle">${dShort(j.postedAt)}</td>
      <td class="nowrap"><button class="link-btn" data-act="edit" data-id="${j.id}">Edit</button><button class="link-btn" data-act="duplicate" data-id="${j.id}">Duplicate</button><button class="link-btn warn" data-act="archive" data-id="${j.id}">Archive</button><button class="link-btn danger" data-act="delete" data-id="${j.id}">Delete</button></td></tr>`).join('');
  }, (e) => { console.error(e); toast('Could not load jobs', 'error'); });
  const form = $('job-form');
  const fill = (j) => {
    form.reset(); form.jobId.value = j?.id ?? '';
    if (!j) return;
    ['title', 'employmentType', 'location', 'salaryDisplay', 'illustrationKey', 'status', 'description'].forEach((k) => { if (form[k]) form[k].value = j[k] ?? ''; });
    form.departmentId.value = j.departmentId ?? ''; form.experienceMin.value = j.experienceMin ?? 0; form.experienceMax.value = j.experienceMax ?? 0;
    form.skills.value = (j.skills ?? []).join(', ');
    ['responsibilities', 'requirements', 'benefits'].forEach((k) => { form[k].value = (j[k] ?? []).join('\n'); });
  };
  $('job-create-btn').addEventListener('click', () => { fill(null); $('job-modal-title').textContent = 'Create job'; openPanel('job-modal'); });
  $('jobs-body').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const j = jobs.find((x) => x.id === b.dataset.id);
    try {
      if (b.dataset.act === 'edit') { fill(j); $('job-modal-title').textContent = 'Edit job'; openPanel('job-modal'); }
      if (b.dataset.act === 'duplicate') { const { id, postedAt, updatedAt, createdBy, ...rest } = j; const r = await addDoc(collection(db, JOBS), { ...rest, title: `${j.title} (Copy)`, status: 'draft', postedAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: ME.uid }); await audit('job.duplicated', JOBS, r.id, { sourceJobId: j.id }); toast('Job duplicated'); }
      if (b.dataset.act === 'archive') { await updateDoc(doc(db, JOBS, j.id), { status: 'archived', updatedAt: serverTimestamp() }); await audit('job.archived', JOBS, j.id); toast('Job archived'); }
      if (b.dataset.act === 'delete' && confirm('Delete this job permanently?')) { await deleteDoc(doc(db, JOBS, j.id)); await audit('job.deleted', JOBS, j.id); toast('Job deleted'); }
    } catch (err) { console.error(err); toast('Could not save the job', 'error'); }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const g = (k) => String(fd.get(k) || '');
    const lines = (k) => g(k).split('\n').map((s) => s.trim()).filter(Boolean);
    const dep = depts.find((d) => (d.departmentId ?? d.id) === g('departmentId'));
    const data = {
      title: g('title'), departmentId: g('departmentId'), departmentName: dep?.name ?? '', employmentType: g('employmentType') || 'Full Time',
      experienceMin: Number(g('experienceMin') || 0), experienceMax: Number(g('experienceMax') || 0), location: g('location'), salaryDisplay: g('salaryDisplay') || 'Not disclosed',
      skills: g('skills').split(',').map((s) => s.trim()).filter(Boolean), description: g('description'), responsibilities: lines('responsibilities'), requirements: lines('requirements'), benefits: lines('benefits'),
      hiringProcess: [{ step: 'Application Received' }, { step: 'Under Review' }, { step: 'Interview' }, { step: 'Offer' }, { step: 'Joining' }],
      illustrationKey: g('illustrationKey') || 'engineering', status: g('status') || 'draft',
    };
    try {
      const id = g('jobId');
      if (id) { await updateDoc(doc(db, JOBS, id), { ...data, updatedAt: serverTimestamp() }); await audit('job.updated', JOBS, id, data); toast('Job updated'); }
      else { const r = await addDoc(collection(db, JOBS), { ...data, postedAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: ME.uid }); await audit('job.created', JOBS, r.id, { title: data.title }); toast('Job created'); }
      closePanel('job-modal');
    } catch (err) { console.error(err); toast('Could not save the job', 'error'); }
  });
}

function initApplications() {
  let apps = [], size = 100, unsub = null, page = 1, per = 25;
  const render = () => {
    const q = ($('app-search').value || '').toLowerCase();
    const rows = apps.filter((a) => !q || [a.fullName, a.email, a.phone, a.jobTitle].some((x) => (x ?? '').toLowerCase().includes(q)));
    $('apps-skeleton').hidden = true;
    $('apps-empty').hidden = rows.length > 0;
    const pages = Math.max(1, Math.ceil(rows.length / per));
    page = Math.min(page, pages);
    $('apps-body').innerHTML = rows.slice((page - 1) * per, page * per).map((a) => `<tr data-id="${a.id}"><td><b>${esc(a.fullName)}</b><br><small class="subtle">${esc(a.jobTitle)}</small></td><td>${a.resumeUrl ? `<a class="link-btn" href="${esc(a.resumeUrl)}" target="_blank" rel="noopener">Resume</a>` : '—'}</td><td class="nowrap">${esc(a.phone)}</td><td>${esc(a.email)}</td><td class="nowrap subtle">${dShort(a.appliedAt)}</td><td>${esc(a.experience)}</td><td>${badge(A_STAGE[a.stage]?.[0] ?? a.stage, A_STAGE[a.stage]?.[1])}</td><td><button class="link-btn view-app" data-id="${a.id}">View</button></td></tr>`).join('');
    $('apps-page').textContent = `Page ${page} of ${pages}`;
    $('apps-prev').disabled = page <= 1; $('apps-next').disabled = page >= pages;
    $('apps-more').hidden = !apps.more;
  };
  const sub = () => {
    unsub?.();
    const cons = [];
    if ($('app-stage').value) cons.push(where('stage', '==', $('app-stage').value));
    if ($('app-job').value) cons.push(where('jobId', '==', $('app-job').value));
    cons.push(orderBy('appliedAt', 'desc'), limit(size + 1));
    unsub = onSnapshot(query(collection(db, APPS), ...cons), (s) => { apps = s.docs.slice(0, size).map((d) => isoAll(d.id, d.data())); apps.more = s.docs.length > size; render(); }, (e) => { console.error(e); toast('Could not load applications', 'error'); });
  };
  $('app-stage').innerHTML = `<option value="">All stages</option>${Object.entries(A_STAGE).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}`;
  onSnapshot(query(collection(db, JOBS), orderBy('postedAt', 'desc')), (s) => { $('app-job').innerHTML = `<option value="">All jobs</option>${s.docs.map((d) => `<option value="${d.id}">${esc(d.data().title)}</option>`).join('')}`; }, () => {});
  ['app-stage', 'app-job'].forEach((id) => $(id).addEventListener('change', () => { page = 1; sub(); }));
  $('app-search').addEventListener('input', debounce(() => { page = 1; render(); }, 200));
  $('apps-reset').addEventListener('click', () => { $('app-stage').value = ''; $('app-job').value = ''; $('app-search').value = ''; page = 1; sub(); });
  $('apps-rows').addEventListener('change', (e) => { per = Number(e.target.value); page = 1; render(); });
  $('apps-prev').addEventListener('click', () => { page -= 1; render(); });
  $('apps-next').addEventListener('click', () => { page += 1; render(); });
  $('apps-more').addEventListener('click', () => { size += 100; sub(); });
  let nUnsub = null;
  $('apps-body').addEventListener('click', (e) => {
    const b = e.target.closest('.view-app, tr[data-id]');
    if (!b || e.target.closest('a')) return;
    const a = apps.find((x) => x.id === b.dataset.id);
    if (!a) return;
    $('app-drawer-content').innerHTML = `
      <h3 class="display-sm">${esc(a.fullName)}</h3><p class="muted small">${esc(a.jobTitle)}</p>
      <div class="kv-grid"><div><small>Email</small><p>${esc(a.email)}</p></div><div><small>Phone</small><p>${esc(a.phone)}</p></div><div><small>Experience</small><p>${esc(a.experience)}</p></div><div><small>Notice period</small><p>${esc(a.noticePeriod) || '—'}</p></div><div><small>Current company</small><p>${esc(a.currentCompany) || '—'}</p></div><div><small>Expected salary</small><p>${esc(a.expectedSalary) || '—'}</p></div><div><small>Applied</small><p>${dt(a.appliedAt)}</p></div><div><small>Links</small><p>${a.linkedinUrl ? `<a class="link-btn" target="_blank" rel="noopener" href="${esc(a.linkedinUrl)}">LinkedIn</a>` : ''} ${a.portfolioUrl ? `<a class="link-btn" target="_blank" rel="noopener" href="${esc(a.portfolioUrl)}">Portfolio</a>` : ''}</p></div></div>
      ${a.coverLetter ? `<div class="box"><small>Cover letter</small><p>${esc(a.coverLetter)}</p></div>` : ''}
      ${a.resumeUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(a.resumeUrl)}" target="_blank" rel="noopener"><svg><use href="#i-file"/></svg>Open resume (${esc(a.resumeFileName ?? 'file')})</a>` : ''}
      <div class="box"><label for="ap-stage">Stage</label><select class="select" id="ap-stage">${Object.entries(A_STAGE).map(([k, [l]]) => `<option value="${k}" ${a.stage === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="box"><label>Rating</label><div class="stars-input" id="ap-rating">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-r="${n}" class="${(a.rating ?? 0) >= n ? 'on' : ''}" aria-label="${n} stars">★</button>`).join('')}</div></div>
      <div class="box"><label for="ap-note">Interview note</label><textarea class="textarea" id="ap-note" rows="2"></textarea><button class="btn btn-ghost btn-sm" id="ap-note-save" type="button" style="margin-top:8px">Add note</button></div>
      <div><small class="subtle">Notes</small><div id="ap-notes" class="timeline-list"><p class="muted small">Loading…</p></div></div>`;
    $('ap-stage').addEventListener('change', async (ev) => {
      const stage = ev.target.value;
      await updateDoc(doc(db, APPS, a.id), { stage, updatedAt: serverTimestamp() });
      await addDoc(collection(db, NOTES), { applicationId: a.id, authorUid: ME.uid, authorName: ME.email ?? ME.uid, type: 'stage_change', text: `Stage changed to ${stage}`, createdAt: serverTimestamp() });
      await audit('application.stage_change', APPS, a.id, { stage });
      toast('Stage updated');
    });
    $('ap-rating').addEventListener('click', async (ev) => {
      const r = Number(ev.target.closest('[data-r]')?.dataset.r);
      if (!r) return;
      await updateDoc(doc(db, APPS, a.id), { rating: r, updatedAt: serverTimestamp() });
      await audit('application.rated', APPS, a.id, { rating: r });
      $$('[data-r]', $('ap-rating')).forEach((s) => s.classList.toggle('on', Number(s.dataset.r) <= r));
      toast('Rating saved');
    });
    $('ap-note-save').addEventListener('click', async () => {
      const text = $('ap-note').value.trim();
      if (!text) return;
      await addDoc(collection(db, NOTES), { applicationId: a.id, authorUid: ME.uid, authorName: ME.email ?? ME.uid, type: 'note', text, createdAt: serverTimestamp() });
      await audit('application.note_added', APPS, a.id);
      $('ap-note').value = ''; toast('Note added');
    });
    nUnsub?.();
    nUnsub = onSnapshot(query(collection(db, NOTES), where('applicationId', '==', a.id), orderBy('createdAt', 'desc')), (s) => {
      const ns = s.docs.map((d) => isoAll(d.id, d.data()));
      $('ap-notes').innerHTML = ns.length ? ns.map((n) => `<div class="act"><p>${esc(n.text)}</p><small>${esc(n.authorName)} · ${dt(n.createdAt)}</small></div>`).join('') : '<p class="muted small">No notes yet.</p>';
    }, () => {});
    openPanel('app-drawer');
  });
  sub();
}

/* =========================================================
   Settings (settings/general)
   ========================================================= */
async function initSettings() {
  const s = await getDoc(doc(db, 'settings', 'general')).catch(() => null);
  if (s?.exists()) { $('settings-executives').value = (s.data().salesExecutives ?? []).join('\n'); $('settings-sources').value = (s.data().leadSources ?? []).join('\n'); }
  $('settings-save').addEventListener('click', async () => {
    const lines = (id) => $(id).value.split('\n').map((x) => x.trim()).filter(Boolean);
    try { await setDoc(doc(db, 'settings', 'general'), { salesExecutives: lines('settings-executives'), leadSources: lines('settings-sources'), updatedBy: auth.currentUser?.uid ?? '', updatedAt: serverTimestamp() }, { merge: true }); toast('Settings saved'); }
    catch (e) { toast('Could not save settings', 'error'); }
  });
}

/* ---------- boot ---------- */
export async function initAdmin() {
  const me = await gate();
  if (!me) return;
  const section = document.body.dataset.section;
  const allowed = { careers: ['owner', 'admin', 'hr'], jobs: ['owner', 'admin', 'hr'], applications: ['owner', 'admin', 'hr'], settings: ['owner'] }[section];
  if (allowed && !allowed.includes(me.role)) { $('admin-denied').hidden = false; return; }
  ({ leads: initLeads, visitors: initVisitors, users: initUsers, careers: careersOverview, jobs: initJobs, applications: initApplications, settings: initSettings })[section]?.();
}
