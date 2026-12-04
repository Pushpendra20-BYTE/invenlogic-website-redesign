/**
 * Backend: same Firebase project and same Firestore collections / document
 * shapes as the live invenlogic.com site, so leads, newsletter signups and job
 * applications land exactly where the team already reads them.
 *
 *   early_access_leads      ← "Are you interested?" lead form
 *   newsletter_subscribers  ← footer / office newsletter
 *   jobApplications         ← careers form (resume → Storage: resumes/{uuid}/{file})
 *   jobs (read)             ← open positions (status == "open")
 *
 * This module is only imported on demand (form submit / careers page),
 * so it adds nothing to the initial page load.
 */
import {
  getFirestore, collection, addDoc, serverTimestamp, query, where, orderBy, getDocs,
} from 'firebase/firestore/lite';
import { app } from './firebase-app.js';

const db = getFirestore(app);

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function utm() {
  const p = new URLSearchParams(location.search);
  return { utmSource: p.get('utm_source') || undefined, utmMedium: p.get('utm_medium') || undefined, utmCampaign: p.get('utm_campaign') || undefined };
}
function client() {
  const ua = navigator.userAgent;
  const device = /Mobi|Android/i.test(ua) ? 'mobile' : /Tablet|iPad/i.test(ua) ? 'tablet' : 'desktop';
  let browser = 'other';
  if (ua.includes('Edg/')) browser = 'edge';
  else if (ua.includes('Chrome/')) browser = 'chrome';
  else if (ua.includes('Firefox/')) browser = 'firefox';
  else if (ua.includes('Safari/')) browser = 'safari';
  return { device, browser };
}

/** Same document shape as the live site's submitLead(). */
export async function submitLead(e) {
  const doc = {
    category: e.category,
    fullName: e.fullName,
    companyName: e.companyName,
    email: e.email || null,
    phone: e.phone,
    businessType: e.businessType,
    industry: e.businessType,
    numberOfOutlets: e.numberOfOutlets,
    state: e.state || null,
    city: e.city || null,
    message: e.message || null,
    source: e.source,
    language: e.language || 'en',
    status: 'new',
    assignedTo: null,
    ...utm(),
    ...client(),
    createdAt: serverTimestamp(),
  };
  return (await addDoc(collection(db, 'early_access_leads'), clean(doc))).id;
}

/** Same shape as the live site's submitNewsletterSignup(). */
export async function submitNewsletter({ email, source = 'footer', language = 'en' }) {
  return (await addDoc(collection(db, 'newsletter_subscribers'), { email, language, source, status: 'subscribed', createdAt: serverTimestamp() })).id;
}

const RESUME_TYPES = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const RESUME_MAX = 10 * 1024 * 1024;

async function uploadResume(file) {
  if (!RESUME_TYPES.includes(file.type)) throw new Error('Please upload a PDF, DOC or DOCX file.');
  if (file.size > RESUME_MAX) throw new Error('Resume must be under 10 MB.');
  const { getStorage, ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
  const r = ref(getStorage(app), `resumes/${crypto.randomUUID()}/${file.name}`);
  await uploadBytes(r, file, { contentType: file.type });
  return { url: await getDownloadURL(r), fileName: file.name };
}

/** Same flow and shape as the live site's careers application. */
export async function submitApplication(e, resumeFile) {
  const { url, fileName } = await uploadResume(resumeFile);
  const doc = {
    jobId: e.jobId, jobTitle: e.jobTitle,
    fullName: e.fullName, email: e.email, phone: e.phone,
    resumeUrl: url, resumeFileName: fileName,
    experience: e.experience,
    currentCompany: e.currentCompany || undefined,
    expectedSalary: e.expectedSalary || undefined,
    noticePeriod: e.noticePeriod || undefined,
    portfolioUrl: e.portfolioUrl || undefined,
    linkedinUrl: e.linkedinUrl || undefined,
    coverLetter: e.coverLetter || undefined,
    agreedToTerms: true,
    stage: 'applied',
    appliedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  return (await addDoc(collection(db, 'jobApplications'), clean(doc))).id;
}

/** Open positions, same query as the live site. */
export async function fetchOpenJobs() {
  const snap = await getDocs(query(collection(db, 'jobs'), where('status', '==', 'open'), orderBy('postedAt', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
