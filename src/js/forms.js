/**
 * Lead / newsletter / careers forms, wired to the same Firebase backend
 * (collections and document shapes) as the live invenlogic.com site.
 * The Firebase SDK is loaded lazily, only when a form is submitted.
 */
import { t, url, LANG } from './i18n.js';

const WHATSAPP = '919238107037';
const loadBackend = () => import('./backend.js');

const PLAN_LABELS = {
  free: 'Free', lite: 'Lite', basic: 'Basic', starter: 'Starter', growth: 'Growth',
  professional: 'Professional', business: 'Business', enterprise: 'Enterprise',
};
// Same `source` values the live site uses for each page's lead form
const SOURCES = { home: 'home-final-cta', contact: 'contact-page', pharmacy: 'pharmacy-page', features: 'features-page', pricing: 'pricing-page', about: 'about-page' };

function validateField(field) {
  const input = field.querySelector('input, select, textarea');
  if (!input) return true;
  let ok = input.checkValidity() && !(input.required && !(input.type === 'checkbox' ? input.checked : input.value.trim()));
  if (input.name === 'phone' && input.value) ok = ok && /^[0-9]{10}$/.test(input.value.replace(/\D/g, ''));
  field.classList.toggle('has-error', !ok);
  return ok;
}

function wireValidation(form) {
  const fields = [...form.querySelectorAll('.field')];
  fields.forEach((f) => {
    const input = f.querySelector('input, select, textarea');
    if (!input) return;
    input.addEventListener('blur', () => { if (input.value) validateField(f); });
    input.addEventListener('input', () => { if (f.classList.contains('has-error')) validateField(f); });
    input.addEventListener('change', () => { if (f.classList.contains('has-error')) validateField(f); });
  });
  const phone = form.querySelector('[name="phone"]');
  if (phone) phone.addEventListener('input', () => { phone.value = phone.value.replace(/\D/g, '').slice(0, 10); });
  return () => {
    const valid = fields.map(validateField).every(Boolean);
    if (!valid) form.querySelector('.has-error input, .has-error select, .has-error textarea')?.focus();
    return valid;
  };
}

function setBusy(form, busy) {
  const btn = form.querySelector('[type="submit"]');
  if (!btn) return;
  btn.disabled = busy;
  btn.style.opacity = busy ? '.7' : '';
  btn.setAttribute('aria-busy', String(busy));
}

function prefill(form) {
  const params = new URLSearchParams(location.search);
  const plan = params.get('plan');
  const topic = params.get('topic');
  const cat = form.querySelector('[name="category"]');
  const msg = form.querySelector('[name="message"]');
  if (plan && PLAN_LABELS[plan]) {
    if (cat) cat.value = 'Software Registration';
    if (msg && !msg.value) msg.value = `I'm interested in the ${PLAN_LABELS[plan]} plan.`;
  }
  const topicMap = { partnership: 'Partnership', support: 'Support', careers: 'Hiring / Careers', marketing: 'Marketing' };
  if (topic && cat && topicMap[topic]) cat.value = topicMap[topic];
  if (document.body.dataset.page === 'pharmacy') {
    const bt = form.querySelector('[name="businessType"]');
    if (bt) bt.value = 'Pharmacy';
  }
}

function initLeadForms() {
  document.querySelectorAll('[data-lead-form]').forEach((form) => {
    prefill(form);
    const validate = wireValidation(form);
    const errorEl = form.querySelector('[data-form-error]');
    let sending = false;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (sending || !validate()) return;
      sending = true;
      setBusy(form, true);
      if (errorEl) errorEl.style.display = 'none';
      const val = (n) => (form.elements.namedItem(n)?.value || '').trim();
      const data = {
        category: val('category'), fullName: val('fullName'), companyName: val('companyName'),
        email: val('email') || undefined, phone: val('phone').replace(/\D/g, ''),
        businessType: val('businessType'), numberOfOutlets: val('numberOfOutlets'),
        state: val('state') || undefined, city: val('city') || undefined, message: val('message') || undefined,
        source: document.body.dataset.source || SOURCES[document.body.dataset.page] || 'website', language: LANG,
      };
      try {
        const { submitLead } = await loadBackend();
        await submitLead(data);
        const nameEl = form.querySelector('[data-success-name]');
        if (nameEl) nameEl.textContent = data.fullName.split(' ')[0] || 'there';
        const wa = form.querySelector('.form-success a[href*="wa.me"]');
        if (wa) {
          const text = `Hi InvenLogic, I'm ${data.fullName} from ${data.companyName}. Business: ${data.businessType}. Outlets: ${data.numberOfOutlets}. ${data.message || ''}`.trim();
          wa.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
        }
        form.classList.add('is-sent');
        // Same as the live site: go to the thank-you page (inline success shows meanwhile)
        setTimeout(() => { location.assign(url('/thank-you')); }, 900);
      } catch (err) {
        console.error('submitLead failed:', err);
        if (errorEl) errorEl.style.display = 'block';
        sending = false;
        setBusy(form, false);
      }
    });
  });
}

function initNewsletter() {
  document.querySelectorAll('[data-newsletter]').forEach((form) => {
    let sending = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = form.querySelector('input[type="email"]');
      const ok = input.value && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
      input.style.borderColor = ok ? '' : 'var(--rose)';
      if (!ok) { input.focus(); return; }
      if (sending) return;
      sending = true;
      setBusy(form, true);
      const msg = form.parentElement.querySelector('[data-nl-msg]');
      try {
        const { submitNewsletter } = await loadBackend();
        await submitNewsletter({ email: input.value.trim(), source: 'footer', language: LANG });
        form.style.display = 'none';
        if (msg) { msg.textContent = t("Thanks! You're on the list."); msg.style.color = 'var(--green-300)'; msg.style.display = 'block'; }
      } catch (err) {
        console.error('newsletter failed:', err);
        if (msg) { msg.textContent = t('Could not subscribe right now. Please try again.'); msg.style.color = 'var(--rose)'; msg.style.display = 'block'; }
        sending = false;
        setBusy(form, false);
      }
    });
  });
}

function initCareerForm() {
  const form = document.querySelector('[data-career-form]');
  if (!form) return;
  const validate = wireValidation(form);
  const errorEl = form.querySelector('[data-form-error]');
  const progress = form.querySelector('[data-upload-progress]');
  let sending = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending || !validate()) return;
    const file = form.elements.namedItem('resume').files[0];
    sending = true;
    setBusy(form, true);
    if (errorEl) errorEl.style.display = 'none';
    if (progress) progress.style.display = 'block';
    const val = (n) => (form.elements.namedItem(n)?.value || '').trim();
    try {
      const { submitApplication } = await loadBackend();
      await submitApplication({
        jobId: val('jobId') || 'general', jobTitle: val('jobTitle') || 'General application',
        fullName: val('fullName'), email: val('email'), phone: val('phone').replace(/\D/g, ''),
        experience: val('experience'), currentCompany: val('currentCompany'), expectedSalary: val('expectedSalary'),
        noticePeriod: val('noticePeriod'), portfolioUrl: val('portfolioUrl'), linkedinUrl: val('linkedinUrl'), coverLetter: val('coverLetter'),
      }, file);
      const nameEl = form.querySelector('[data-success-name]');
      if (nameEl) nameEl.textContent = val('fullName').split(' ')[0] || 'there';
      form.classList.add('is-sent');
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      console.error('application failed:', err);
      if (errorEl) { errorEl.textContent = t(err.message || 'Something went wrong. Please try again.'); errorEl.style.display = 'block'; }
      sending = false;
      setBusy(form, false);
    } finally {
      if (progress) progress.style.display = 'none';
    }
  });
}

/* ---------- Careers: live open positions from Firestore ---------- */
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

async function initOpenRoles() {
  const list = document.querySelector('[data-open-roles]');
  if (!list) return;
  const empty = document.querySelector('[data-roles-empty]');
  const failed = document.querySelector('[data-roles-error]');
  const count = document.querySelector('[data-roles-count]');
  try {
    const { fetchOpenJobs } = await loadBackend();
    const jobs = await fetchOpenJobs();
    if (count) count.textContent = String(jobs.length);
    if (!jobs.length) { if (empty) empty.style.display = ''; return; }
    list.innerHTML = jobs.map((j) => {
      const exp = j.experienceMin != null ? `${j.experienceMin}${j.experienceMax != null ? `–${j.experienceMax}` : '+'} yrs` : '';
      const meta = [j.departmentName, j.location, j.employmentType, exp, j.salaryDisplay].filter(Boolean).map((m) => `<span class="chip">${esc(m)}</span>`).join('');
      const skills = Array.isArray(j.skills) ? j.skills.slice(0, 6).map((s) => `<span class="pill blue">${esc(s)}</span>`).join(' ') : '';
      return `<article class="card spotlight role-card"><div><h3 class="display-sm">${esc(j.title)}</h3><div class="row" style="margin-top:12px;gap:8px">${meta}</div>${skills ? `<div class="row" style="margin-top:12px;gap:6px">${skills}</div>` : ''}</div><a class="btn btn-primary btn-sm" href="#apply" data-apply-job="${esc(j.id)}" data-apply-title="${esc(j.title)}">${t('Apply now')}</a></article>`;
    }).join('');
    list.style.display = '';
    list.addEventListener('click', (e) => {
      const a = e.target.closest('[data-apply-job]');
      if (!a) return;
      const form = document.querySelector('[data-career-form]');
      form.elements.namedItem('jobId').value = a.dataset.applyJob;
      form.elements.namedItem('jobTitle').value = a.dataset.applyTitle;
      const label = form.querySelector('[data-apply-for]');
      if (label) label.textContent = `${t('Applying for:')} ${a.dataset.applyTitle}`;
    });
  } catch (err) {
    console.error('open roles failed:', err);
    if (failed) failed.style.display = '';
  }
}

export function initForms() {
  initLeadForms();
  initNewsletter();
  initCareerForm();
  initOpenRoles();
}
