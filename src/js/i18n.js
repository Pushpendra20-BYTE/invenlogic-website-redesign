/**
 * Runtime i18n for strings that JavaScript renders (pricing matrix, reviews,
 * form messages, live feed). Page copy itself is translated at build time.
 */
export const LANG = document.documentElement.lang === 'hi' ? 'hi' : 'en';
const meta = (n, d) => document.querySelector(`meta[name="${n}"]`)?.content ?? d;
const BASE = meta('il-base', '');
const EXT = meta('il-ext', '.html');

/** Build a URL for a page in the current language & environment: url('/pricing') */
export function url(page = '/') {
  const clean = page.replace(/\.html$/, '').replace(/\/index$/, '/');
  if (clean === '/' || clean === '') return EXT ? `${BASE}/index.html` : (BASE || '/');
  return `${BASE}${clean}${EXT}`;
}

const HI = {
  Previous: 'पिछला', Next: 'अगला',
  'Search questions': 'सवाल खोजें', 'No matching questions. Try another word.': 'कोई मिलता-जुलता सवाल नहीं मिला। कोई और शब्द आज़माएँ।',
  'Back to top': 'ऊपर जाएँ',
  'Billing & Sales': 'बिलिंग और सेल्स', 'Billing & POS': 'बिलिंग और POS', 'GST Billing': 'GST बिलिंग', 'Sales Management': 'सेल्स मैनेजमेंट',
  'Web & Mobile Access': 'वेब और मोबाइल एक्सेस', Inventory: 'इन्वेंटरी', 'Inventory Management': 'इन्वेंटरी मैनेजमेंट',
  'Unlimited Products / SKUs': 'अनलिमिटेड प्रोडक्ट्स / SKUs', 'Batch & Expiry Management': 'बैच और एक्सपायरी मैनेजमेंट', Purchase: 'खरीद',
  'Purchase Management': 'परचेज़ मैनेजमेंट', 'Approval Workflow': 'अप्रूवल वर्कफ़्लो', Reports: 'रिपोर्ट्स', Security: 'सिक्योरिटी',
  'User Roles & Permissions': 'यूज़र रोल्स और परमिशन', 'Multi-Company': 'मल्टी-कंपनी', 'API Access': 'API एक्सेस', 'AI Features': 'AI फ़ीचर्स',
  Support: 'सहायता', 'Priority Support': 'प्राथमिकता सहायता', Basic: 'बेसिक', Standard: 'स्टैंडर्ड', Advanced: 'एडवांस्ड', Premium: 'प्रीमियम',
  Optional: 'वैकल्पिक', Included: 'शामिल', 'Not included': 'शामिल नहीं', 'Demo Review': 'डेमो रिव्यू', Custom: 'कस्टम', '/month': '/महीना',
  'Retail — Electronics': 'रिटेल — इलेक्ट्रॉनिक्स', 'Distribution & Wholesale': 'डिस्ट्रीब्यूशन और होलसेल', 'Retail — Hardware': 'रिटेल — हार्डवेयर',
  'Automobile — Spare Parts': 'ऑटोमोबाइल — स्पेयर पार्ट्स', 'Distribution & Wholesale — FMCG': 'डिस्ट्रीब्यूशन और होलसेल — FMCG',
  'Sharma Electricals, Jaipur, Rajasthan': 'Sharma Electricals, जयपुर, राजस्थान', 'Patel Traders, Ahmedabad, Gujarat': 'Patel Traders, अहमदाबाद, गुजरात',
  'Rajasthan Hardware, Jodhpur, Rajasthan': 'Rajasthan Hardware, जोधपुर, राजस्थान', 'ABC Auto Parts, Pune, Maharashtra': 'ABC Auto Parts, पुणे, महाराष्ट्र',
  'Singh Distributors, Ludhiana, Punjab': 'Singh Distributors, लुधियाना, पंजाब',
  'Billing at the counter used to mean working out GST by hand. Now the e-invoice generates itself, and my accountant stopped calling me every month-end.': 'काउंटर पर बिलिंग का मतलब था हाथ से GST निकालना। अब ई-इनवॉइस अपने-आप बनता है, और मेरे अकाउंटेंट ने हर महीने के आख़िर में फ़ोन करना बंद कर दिया।',
  'We supply to shops across the city and could never say for sure what stock sat where. Now I can check every outlet from my phone before I promise a delivery date.': 'हम पूरे शहर की दुकानों को सप्लाई करते हैं और कभी पक्का नहीं कह पाते थे कि कौन सा स्टॉक कहाँ है। अब डिलीवरी की तारीख़ देने से पहले मैं फ़ोन से हर आउटलेट देख लेता हूँ।',
  "Reordering was always a guess — we'd run short on fast-moving items every season. Seeing real sales history finally tells us what to reorder and when.": 'रीऑर्डर हमेशा अंदाज़ा होता था — हर सीज़न तेज़ बिकने वाले आइटम कम पड़ जाते थे। असली बिक्री का इतिहास देखकर अब पता चलता है कि क्या और कब मंगाना है।',
  'Hundreds of parts that all look alike used to get mixed up at the counter. Batch tracking and barcode billing means my staff bill the right part every time.': 'एक जैसे दिखने वाले सैकड़ों पार्ट्स काउंटर पर गड़बड़ हो जाते थे। बैच ट्रैकिंग और बारकोड बिलिंग से मेरा स्टाफ़ हर बार सही पार्ट बिल करता है।',
  'GST filing week used to cost our CA a few sleepless nights chasing us for invoices. Now she pulls the GSTR export herself — nobody chases anybody.': 'GST फ़ाइलिंग वाले हफ़्ते में हमारी CA को इनवॉइस के लिए हमारे पीछे भागते हुए रातें जागनी पड़ती थीं। अब वह GSTR एक्सपोर्ट ख़ुद निकाल लेती हैं — कोई किसी के पीछे नहीं भागता।',
  "Thanks! You're on the list.": 'धन्यवाद! आप लिस्ट में जुड़ गए।', 'Could not subscribe right now. Please try again.': 'अभी सब्सक्राइब नहीं हो सका। कृपया दोबारा कोशिश करें।',
  'Something went wrong. Please try again.': 'कुछ गड़बड़ हुई। कृपया दोबारा कोशिश करें।', 'Applying for:': 'इसके लिए आवेदन:', 'Apply now': 'अभी आवेदन करें',
  'Please upload a PDF, DOC or DOCX file.': 'कृपया PDF, DOC या DOCX फ़ाइल अपलोड करें।', 'Resume must be under 10 MB.': 'रिज़्यूमे 10 MB से कम होना चाहिए।',
  'just now': 'अभी', 'INV-2042 · Gupta Kirana': 'INV-2042 · Gupta Kirana', '₹2,640 · Cash': '₹2,640 · नकद', 'PO-0188 approved': 'PO-0188 मंज़ूर',
  'Singh Distributors · 50 items': 'Singh Distributors · 50 आइटम', 'AI tagged 12 products': 'AI ने 12 प्रोडक्ट टैग किए', 'HSN suggestions ready to review': 'HSN सुझाव रिव्यू के लिए तैयार',
  'INV-2043 · Walk-in': 'INV-2043 · वॉक-इन', '₹890 · UPI': '₹890 · UPI', 'Low stock: Green tea 250g': 'कम स्टॉक: Green tea 250g', '9 units left · Outlet 1': '9 यूनिट बचे · आउटलेट 1',
  '12+': '12+', '10+': '10+', Dashboard: 'डैशबोर्ड',
};
export const t = (s) => (LANG === 'hi' ? HI[s] ?? s : s);

/** Point every language switch at this page's counterpart (dev and production URLs). */
export function initLangSwitch() {
  const p = location.pathname;
  const isHi = LANG === 'hi';
  let target;
  if (EXT) target = isHi ? (p.replace(/^\/hi(?=\/)/, '') || '/index.html') : `/hi${p === '/' ? '/index.html' : p}`;
  else target = isHi ? `/en${p === '/' ? '' : p}` : (p.replace(/^\/en(?=\/|$)/, '') || '/');
  document.querySelectorAll('[data-lang-switch]').forEach((a) => { a.href = target + location.hash; });
}
