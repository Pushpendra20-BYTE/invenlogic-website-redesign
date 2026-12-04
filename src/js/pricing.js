/** Pricing data (source: invenlogic.com/pricing) + interactive plan finder. */
import { t, url } from './i18n.js';
export const PLANS = [
  { id: 'free', name: 'Free', price: 0, users: 1, companies: 1, tx: 100 },
  { id: 'lite', name: 'Lite', price: 299, users: 1, companies: 1, tx: 500 },
  { id: 'basic', name: 'Basic', price: 499, users: 2, companies: 1, tx: 1500 },
  { id: 'starter', name: 'Starter', price: 999, users: 3, companies: 2, tx: 4000 },
  { id: 'growth', name: 'Growth', price: 1999, users: 5, companies: 3, tx: 10000 },
  { id: 'professional', name: 'Professional', price: 3499, users: 8, companies: 5, tx: 25000 },
  { id: 'business', name: 'Business', price: 4999, users: 12, companies: 10, tx: 50000 },
  { id: 'enterprise', name: 'Enterprise', price: null, users: Infinity, companies: Infinity, tx: Infinity },
];

const fmt = new Intl.NumberFormat('en-IN');
// Transaction slider uses a stepped scale for usability
const TX_STEPS = [100, 250, 500, 1000, 1500, 2500, 4000, 6000, 10000, 15000, 25000, 35000, 50000, 75000];

// Real feature matrix (from the live pricing page data-values)
const MATRIX = [
  ['Billing & Sales'],
  ['Billing & POS', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['GST Billing', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Sales Management', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Web & Mobile Access', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Inventory'],
  ['Inventory Management', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Unlimited Products / SKUs', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Batch & Expiry Management', 'no', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Purchase'],
  ['Purchase Management', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Approval Workflow', 'no', 'no', 'no', 'yes', 'yes', 'yes', 'yes'],
  ['Reports'],
  ['Reports', 'Basic', 'Basic', 'Standard', 'Advanced', 'Advanced', 'Premium', 'Premium'],
  ['Security'],
  ['User Roles & Permissions', 'no', 'no', 'yes', 'yes', 'yes', 'yes', 'yes'],
  ['Multi-Company', '1', '1', '1', '2', '3', '5', '10'],
  ['API Access', 'no', 'no', 'no', 'no', 'optional', 'yes', 'yes'],
  ['AI'],
  ['AI Features', 'no', 'no', 'no', 'optional', 'yes', 'yes', 'yes'],
  ['Support'],
  ['Priority Support', 'no', 'no', 'no', 'no', 'yes', 'yes', 'yes'],
];
const cell = (v) => v === 'yes' ? `<span class="yes" aria-label="${t('Included')}">✓</span>`
  : v === 'no' ? `<span class="subtle" aria-label="${t('Not included')}">—</span>`
  : v === 'optional' ? `<span class="pill warn">${t('Optional')}</span>` : `<b style="color:#fff">${t(v)}</b>`;

const REVIEWS = [
  ['RS', 'Ramesh Sharma', 'Retail — Electronics', 'Sharma Electricals, Jaipur, Rajasthan', 'Billing at the counter used to mean working out GST by hand. Now the e-invoice generates itself, and my accountant stopped calling me every month-end.'],
  ['NP', 'Nilesh Patel', 'Distribution & Wholesale', 'Patel Traders, Ahmedabad, Gujarat', 'We supply to shops across the city and could never say for sure what stock sat where. Now I can check every outlet from my phone before I promise a delivery date.'],
  ['VC', 'Vikram Chouhan', 'Retail — Hardware', 'Rajasthan Hardware, Jodhpur, Rajasthan', "Reordering was always a guess — we'd run short on fast-moving items every season. Seeing real sales history finally tells us what to reorder and when."],
  ['AD', 'Arjun Deshmukh', 'Automobile — Spare Parts', 'ABC Auto Parts, Pune, Maharashtra', 'Hundreds of parts that all look alike used to get mixed up at the counter. Batch tracking and barcode billing means my staff bill the right part every time.'],
  ['HS', 'Harpreet Singh', 'Distribution & Wholesale — FMCG', 'Singh Distributors, Ludhiana, Punjab', 'GST filing week used to cost our CA a few sleepless nights chasing us for invoices. Now she pulls the GSTR export herself — nobody chases anybody.'],
];

function highlightPlan(id) {
  document.querySelectorAll('[data-plan]').forEach((card) => card.classList.toggle('is-match', card.dataset.plan === id));
}

export function initPricing() {
  const tbody = document.querySelector('[data-matrix]');
  if (tbody) {
    tbody.innerHTML = MATRIX.map((row) => row.length === 1
      ? `<tr class="group"><td colspan="8">${t(row[0]).replace('&', '&amp;')}</td></tr>`
      : `<tr><td>${t(row[0]).replace('&', '&amp;')}</td>${row.slice(1).map((v) => `<td>${cell(v)}</td>`).join('')}</tr>`).join('');
  }
  document.querySelectorAll('[data-reviews]').forEach((track) => {
    track.innerHTML = REVIEWS.map(([ini, name, ind, biz, q]) => `<figure class="tcard"><span class="pill warn" style="float:right">${t('Demo Review')}</span><div class="stars">${'<svg><use href="#i-star"/></svg>'.repeat(5)}</div><blockquote>"${t(q)}"</blockquote><figcaption class="who"><span class="avatar">${ini}</span><span><b>${name}</b><small>${t(ind)} · ${t(biz)}</small></span></figcaption></figure>`).join('');
  });
  const bizBtns = document.querySelectorAll('[data-tier]');
  bizBtns.forEach((b) => b.addEventListener('click', () => {
    bizBtns.forEach((x) => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.classList.toggle('is-on', on); });
    highlightPlan(b.dataset.tier);
    const card = document.querySelector(`[data-plan="${b.dataset.tier}"]`);
    card && card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));

  const finder = document.querySelector('[data-finder]');
  if (!finder) return;
  const u = finder.querySelector('[name="users"]');
  const c = finder.querySelector('[name="companies"]');
  const txIn = finder.querySelector('[name="tx"]');
  const out = {
    users: finder.querySelector('[data-out="users"]'),
    companies: finder.querySelector('[data-out="companies"]'),
    tx: finder.querySelector('[data-out="tx"]'),
    plan: finder.querySelector('[data-out="plan"]'),
    price: finder.querySelector('[data-out="price"]'),
    cta: finder.querySelector('[data-out="cta"]'),
  };
  txIn.max = TX_STEPS.length - 1;

  const paint = (input) => {
    const p = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty('--p', `${p}%`);
  };

  const update = () => {
    const users = +u.value;
    const companies = +c.value;
    const tx = TX_STEPS[+txIn.value];
    out.users.textContent = users >= 13 ? '12+' : users;
    out.companies.textContent = companies >= 11 ? '10+' : companies;
    out.tx.textContent = tx > 50000 ? '50,000+' : fmt.format(tx);
    const plan = PLANS.find((p) => users <= p.users && companies <= p.companies && tx <= p.tx) || PLANS[PLANS.length - 1];
    out.plan.textContent = plan.name;
    out.price.innerHTML = plan.price === null ? t('Custom') : `₹${fmt.format(plan.price)}<small>${t('/month')}</small>`;
    out.cta.href = `${url('/contact')}?plan=${plan.id}`;
    if (!first) highlightPlan(plan.id);
    [u, c, txIn].forEach(paint);
  };
  let first = true;
  [u, c, txIn].forEach((i) => i.addEventListener('input', update));
  update();
  first = false;
}
