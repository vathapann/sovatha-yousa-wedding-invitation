/* ═══════════════════════════════════════════════════════════════
   Yousa & Sovatha — wedding invitation interactivity
   All front-end. Guestbook & photo previews use the browser only;
   see the "BACKEND" notes to collect data for everyone.
   ═══════════════════════════════════════════════════════════════ */

// When served at /i/<slug>/ the Worker injects window.INVITE (the couple's
// config) and the APIs below store RSVPs/wishes in D1. Previews (no INVITE)
// keep the localStorage fallback so nothing breaks.
const INVITE = window.INVITE || null;

// EDIT (preview only): wedding date/time. Live invites use INVITE.dateISO.
const WEDDING_DATE = INVITE && INVITE.dateISO
  ? new Date(INVITE.dateISO)
  : new Date(2026, 10, 22, 16, 0, 0); // 22 Nov 2026, 4:00pm

// EDIT (preview only): shared photo album link. Live invites use INVITE.albumUrl.
const ALBUM_URL = (INVITE && INVITE.albumUrl) || 'https://photos.example.com/share/XXXXXXXX';

/* ─────────────────────────────────────────────
   "Our Story" intro text + order-of-day schedule
   Couple-customized via /edit; falls back to the template's
   sample copy when INVITE.story / INVITE.schedule aren't set.
   ───────────────────────────────────────────── */
function renderStory(text){
  const el = document.getElementById('storyIntro');
  if(!el || !text) return;
  // data-en/data-km are re-applied via innerHTML on every language toggle
  // (see setLang below) — escape so a couple's typed text can't inject markup.
  const safe = escapeHTML(text);
  el.setAttribute('data-en', safe);
  el.setAttribute('data-km', safe);
  el.innerHTML = safe;
}
// Rows with Khmer (timeKm/titleKm/descKm from the editor) carry data-en /
// data-km so setLang() swaps them with the rest of the page. A missing Khmer
// time or title falls back to the English; a missing Khmer description is
// simply left out in Khmer. Rows with no Khmer at all get no attributes, so
// they stay as typed in either language.
function renderSchedule(items){
  const host = document.querySelector('#schedule .timeline');
  if(!host || !items || !items.length) return;
  const isKm = document.documentElement.lang === 'km';
  const cell = (tag, cls, en, km, bilingual) => {
    const e = escapeHTML(en || ''), k = escapeHTML(km || '');
    const attrs = (cls ? ' class="' + cls + '"' : '') +
      (bilingual ? ' data-en="' + escapeAttr(en || '') + '" data-km="' + escapeAttr(km || '') + '"' : '');
    return '<' + tag + attrs + '>' + (bilingual && isKm ? k : e) + '</' + tag + '>';
  };
  host.innerHTML = items.map(it => {
    const bi = !!(it.timeKm || it.titleKm || it.descKm);
    return '<div class="t-item">' +
      cell('div', 't-when', it.time, it.timeKm || it.time, bi) +
      '<div class="t-what">' +
      cell('h3', '', it.title, it.titleKm || it.title, bi) +
      cell('p', '', it.desc, it.descKm, bi) +
      '</div></div>';
  }).join('');
}
/* ── Our journey: the couple's story milestones ────────────
   Scoped to #journey. The wedding schedule below uses identical markup and
   is scoped to "#schedule .timeline" — target either loosely and one list
   overwrites the other.

   Bilingual the same way as renderSchedule(): rows with Khmer
   (whenKm/titleKm/descKm) carry data-en/data-km built from the couple's own
   text, so setLang() swaps them; rows without Khmer get no attributes and
   stay as typed (attributes holding the template's sample text would make
   them snap back on every toggle). */
function renderJourney(items){
  const host = document.getElementById('journey');
  if(!host || !items || !items.length) return;
  const isKm = document.documentElement.lang === 'km';
  const cell = (tag, cls, en, km, bilingual) => {
    const attrs = (cls ? ' class="' + cls + '"' : '') +
      (bilingual ? ' data-en="' + escapeAttr(en || '') + '" data-km="' + escapeAttr(km || '') + '"' : '');
    return '<' + tag + attrs + '>' + escapeHTML((bilingual && isKm ? km : en) || '') + '</' + tag + '>';
  };
  host.innerHTML = items.map(it => {
    const bi = !!(it.whenKm || it.titleKm || it.descKm);
    return '<div class="t-item">' +
      cell('div', 't-when', it.when, it.whenKm || it.when, bi) +
      '<div class="t-what">' +
      cell('h3', '', it.title, it.titleKm || it.title, bi) +
      cell('p', '', it.desc, it.descKm, bi) +
      '</div></div>';
  }).join('');
}

/* ── Get in touch ──────────────────────────────────────────
   hrefs come from the Worker as phoneHref/telegramHref, already vetted
   there — escapeHTML() escapes < > & but not the quote character, so it is
   not enough on its own to close an attribute safely. A link whose href the
   Worker rejected is simply left out. */
const CT_ICON_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/></svg>';
const CT_ICON_TG = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3l-3.3 15.5c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-4.9L18 6.6c.4-.3-.1-.5-.6-.2L7.4 12.7l-4.8-1.5c-1-.3-1-1 .2-1.5l18.7-7.2c.9-.3 1.6.2 1.3 1.8z"/></svg>';

function escapeAttr(s){ return escapeHTML(s).replace(/"/g, '&quot;'); }

function renderContacts(items){
  const host = document.querySelector('.contact-grid');
  if(!host || !items || !items.length) return;
  host.innerHTML = items.map(c => {
    const name = String(c.name || '').trim();
    if(!name) return '';
    const links =
      (c.phoneHref ? '<a href="' + escapeAttr(c.phoneHref) + '" aria-label="Call ' + escapeAttr(name) + '">' + CT_ICON_PHONE + '</a>' : '') +
      (c.telegramHref ? '<a href="' + escapeAttr(c.telegramHref) + '" target="_blank" rel="noopener" aria-label="Telegram">' + CT_ICON_TG + '</a>' : '');
    return '<div class="contact-card">' +
      '<div class="avatar">' + escapeHTML(name.charAt(0).toUpperCase()) + '</div>' +
      '<h3>' + escapeHTML(name) + '</h3>' +
      (c.role ? '<p class="role">' + escapeHTML(c.role) + '</p>' : '') +
      (links ? '<div class="contact-links">' + links + '</div>' : '') +
      '</div>';
  }).join('');
}

/* ── Hero + gallery photos (couple's own uploads) ─────────── */
function renderHero(url){
  let el = document.getElementById('ivHeroOverride');
  if(!url){
    if(el) el.textContent = '';
    return;
  }
  if(!el){
    el = document.createElement('style');
    el.id = 'ivHeroOverride';
    document.head.appendChild(el);
  }
  el.textContent = '.hero::before{background-image:url("' + url.replace(/["\\]/g, '\\$&') + '") !important;}';
}
// Remembers each slot's original picsum placeholder so removing all of the
// couple's photos restores the template's sample gallery instead of breaking it.
let galleryDefaults = null;
function renderGallery(urls){
  const host = document.getElementById('gallery');
  if(!host) return;
  const imgs = Array.from(host.querySelectorAll('img'));
  if(galleryDefaults === null) galleryDefaults = imgs.map(img => img.src);
  urls.forEach((url, i) => {
    let img = imgs[i];
    if(!img){
      const figure = document.createElement('figure');
      figure.className = 'gallery-item';
      img = document.createElement('img');
      img.loading = 'lazy';
      img.alt = 'Couple photo';
      figure.appendChild(img);
      host.appendChild(figure);
      imgs.push(img);
    }
    img.src = url;
  });
  for(let j = urls.length; j < imgs.length; j++){
    if(j < galleryDefaults.length) imgs[j].src = galleryDefaults[j];
    else { const fig = imgs[j].closest('.gallery-item'); if(fig) fig.remove(); }
  }
}

/* ── Pre-wedding photos ─────────────────────────────────────
   The section ships four empty frames as a "coming soon" skeleton. Once the
   couple uploads, the frames are rebuilt one per photo, in upload order;
   styles.css shapes them by position (arch, two portraits, one wide…), so the
   layout follows however many photos there are. An empty list restores the
   skeleton, so removing every photo in the editor previews correctly. */
let preWeddingSkeleton = null;
function renderPreWedding(urls){
  const host = document.getElementById('prewedding');
  if(!host) return;
  if(preWeddingSkeleton === null) preWeddingSkeleton = host.innerHTML;
  const soon = document.querySelector('#prewedding-sec .pw-soon');
  if(!urls || !urls.length){
    host.innerHTML = preWeddingSkeleton;
    if(soon) soon.hidden = false;
    return;
  }
  host.innerHTML = urls.map(url =>
    '<figure class="pw-item"><img src="' + escapeAttr(url) + '" alt="Pre-wedding photo" loading="lazy" /></figure>'
  ).join('');
  if(soon) soon.hidden = true;
}

if(INVITE && INVITE.story) renderStory(INVITE.story);
if(INVITE && Array.isArray(INVITE.schedule) && INVITE.schedule.length) renderSchedule(INVITE.schedule);
if(INVITE && Array.isArray(INVITE.journey) && INVITE.journey.length) renderJourney(INVITE.journey);
if(INVITE && Array.isArray(INVITE.contacts) && INVITE.contacts.length) renderContacts(INVITE.contacts);
if(INVITE && INVITE.heroImage) renderHero(INVITE.heroImage);
if(INVITE && Array.isArray(INVITE.gallery) && INVITE.gallery.length) renderGallery(INVITE.gallery);
if(INVITE && Array.isArray(INVITE.preWedding) && INVITE.preWedding.length) renderPreWedding(INVITE.preWedding);

// Live preview from the couple's editor (edit.html embeds this page in an
// iframe and posts schedule/story/photo changes as they edit).
window.addEventListener('message', (e) => {
  if(e.origin !== location.origin) return;
  if(!e.data || e.data.type !== 'invitePreviewData') return;
  if(e.data.story) renderStory(e.data.story);
  if(Array.isArray(e.data.schedule) && e.data.schedule.length) renderSchedule(e.data.schedule);
  if(Array.isArray(e.data.journey) && e.data.journey.length) renderJourney(e.data.journey);
  // The editor posts raw typed values; the vetted hrefs only exist after a
  // save, so derive provisional ones here just for the preview.
  if(Array.isArray(e.data.contacts)) renderContacts(e.data.contacts.map(c => ({
    name: c.name, role: c.role,
    phoneHref: /^\+?[\d\s-]{5,}$/.test(c.phone || '') ? 'tel:' + String(c.phone).replace(/[^\d+]/g, '') : '',
    telegramHref: (String(c.telegram || '').match(/(?:^|t\.me\/|telegram\.me\/)@?([A-Za-z0-9_]{3,32})$/) || [])[1]
      ? 'https://t.me/' + String(c.telegram).match(/(?:^|t\.me\/|telegram\.me\/)@?([A-Za-z0-9_]{3,32})$/)[1] : '',
  })));
  renderHero(e.data.heroImage || '');
  if(Array.isArray(e.data.gallery)) renderGallery(e.data.gallery);
  if(Array.isArray(e.data.preWedding)) renderPreWedding(e.data.preWedding);
});

/* ─────────────────────────────────────────────
   Language toggle (EN / KM)
   ───────────────────────────────────────────── */
const COUNTDOWN_DONE = { en: 'Today is the day 💙', km: 'ថ្ងៃនេះគឺជាថ្ងៃពិសេស 💙' };
let currentLang = localStorage.getItem('lang') || 'en';

function setLang(lang){
  currentLang = lang;
  document.documentElement.lang = lang;
  document.body.classList.toggle('km', lang === 'km');
  document.querySelectorAll('[data-en]').forEach(el => {
    const v = el.getAttribute('data-' + lang);
    if(v !== null) el.innerHTML = v;
  });
  document.getElementById('langToggle').textContent = lang === 'en' ? 'ខ្មែរ' : 'English';
  localStorage.setItem('lang', lang);
}

document.getElementById('langToggle').addEventListener('click', () => {
  setLang(currentLang === 'en' ? 'km' : 'en');
});

/* ─────────────────────────────────────────────
   Personalized greeting (?g=ID)
   ───────────────────────────────────────────── */
// EDIT: add your guests, or wire this to a Google Sheet CSV (see previous version).
const GUESTS = {
  'a3f9': { en: 'Dear Sophea Family', km: 'ជូនចំពោះ គ្រួសារ សុភា' },
  'b1c7': { en: 'Dear Dara & Lin',    km: 'ជូនចំពោះ ដារ៉ា និង លីន' },
};
function applyGreeting(){
  const el = document.getElementById('greeting');
  if(!el) return;
  // Live invites: the Worker resolves the guest link against the guest list
  // in D1 — prefix (column A of the spreadsheet: លោក, Mr. …) + name. Escaped,
  // since setLang() writes these back as HTML.
  const gi = INVITE && INVITE.guest;
  const pre = gi && gi.prefix ? gi.prefix + ' ' : '';
  const g = gi
    ? { en: escapeHTML('Dear ' + pre + gi.nameEn),
        // The guest-list upload only fills one name column, so Khmer mode
        // falls back to that name rather than an English "Dear …".
        km: escapeHTML('ជូនចំពោះ ' + pre + (gi.nameKm || gi.nameEn)) }
    : GUESTS[new URLSearchParams(location.search).get('g')];
  if(!g) return;
  el.setAttribute('data-en', g.en);
  el.setAttribute('data-km', g.km || g.en);
  el.innerHTML = g[currentLang] || g.en;
  el.hidden = false;
  if(gi) initCurtain(gi);
}

/* ─────────────────────────────────────────────
   Opening curtain — personal guest links only
   ───────────────────────────────────────────── */
// The greeting moves from the cover onto the curtain; tapping Open
// Invitation parts the panels onto the cover (and, being a tap, lets the
// music start on phones).
function initCurtain(gi){
  const curtain = document.getElementById('curtain');
  if(!curtain) return;
  document.getElementById('greeting').hidden = true;

  // Two lines: "Dear" on its own, then prefix + name.
  const who = escapeHTML((gi.prefix ? gi.prefix + ' ' : '') + gi.nameEn);
  const whoKm = escapeHTML((gi.prefix ? gi.prefix + ' ' : '') + (gi.nameKm || gi.nameEn));
  const dear = document.getElementById('curtainDear');
  dear.setAttribute('data-en', '<span class="curtain-lead">Dear</span><span class="curtain-name">' + who + '</span>');
  dear.setAttribute('data-km', '<span class="curtain-lead">ជូនចំពោះ</span><span class="curtain-name">' + whoKm + '</span>');
  const couple = document.getElementById('curtainCouple');
  const a = INVITE.coupleA || '', b = INVITE.coupleB || '';
  if(a && b){
    couple.setAttribute('data-en', escapeHTML(a + ' & ' + b));
    couple.setAttribute('data-km', escapeHTML((INVITE.coupleAKm || a) + ' និង ' + (INVITE.coupleBKm || b)));
  } else couple.hidden = true;

  // The panels show the couple's cover photo, blurred.
  if(INVITE.heroImage) curtain.style.setProperty('--curtain-img', 'url("' + INVITE.heroImage.replace(/["\\]/g, '\\$&') + '")');
  else curtain.style.setProperty('--curtain-img', 'url("assets/hero.webp")');

  curtain.hidden = false;
  document.documentElement.classList.add('curtain-on');
  window.scrollTo(0, 0);

  document.getElementById('curtainOpen').addEventListener('click', () => {
    curtain.classList.add('opening');
    document.documentElement.classList.remove('curtain-on'); // cover animations play as it parts
    setTimeout(() => { curtain.hidden = true; }, 2000);
  }, { once: true });
}

/* ─────────────────────────────────────────────
   Open Invitation button — scroll into the invitation
   ───────────────────────────────────────────── */
const openBtn = document.getElementById('openInvitation');
if(openBtn) openBtn.addEventListener('click', () => {
  const first = document.querySelector('.hero + section') || document.querySelector('section');
  if(first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

applyGreeting();
setLang(currentLang);

/* ─────────────────────────────────────────────
   Countdown timer
   ───────────────────────────────────────────── */
const pad = n => String(n).padStart(2, '0');
let timer;
function tick(){
  const diff = WEDDING_DATE - new Date();
  if(diff <= 0){
    document.getElementById('countdown').innerHTML =
      '<p class="script" style="font-size:2rem;">' + COUNTDOWN_DONE[currentLang] + '</p>';
    return clearInterval(timer);
  }
  document.getElementById('cd-days').textContent  = Math.floor(diff / 86400000);
  document.getElementById('cd-hours').textContent = pad(Math.floor(diff % 86400000 / 3600000));
  document.getElementById('cd-mins').textContent  = pad(Math.floor(diff % 3600000 / 60000));
  document.getElementById('cd-secs').textContent  = pad(Math.floor(diff % 60000 / 1000));
}
tick();
timer = setInterval(tick, 1000);

/* ─────────────────────────────────────────────
   Scroll reveal
   ───────────────────────────────────────────── */
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => { if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

/* ─────────────────────────────────────────────
   Background music (with mute toggle)
   ───────────────────────────────────────────── */
const music = document.getElementById('bgMusic');
const musicBtn = document.getElementById('musicBtn');
const musicIcon = document.getElementById('musicIcon');
const ICON_ON  = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>';
const ICON_OFF = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><line x1="2" y1="2" x2="22" y2="22"/>';
// The button follows the audio's real state: `playing` only turns true once
// sound actually starts. (play() flips audio.paused at once, before iPhone
// decides — trusting that made a refused start look like playing, and the
// guest's first press on the button then switched the music off.)
let playing = false;
let mutedByGuest = false;

function showMusic(){
  musicBtn.classList.toggle('playing', playing);
  musicIcon.innerHTML = playing ? ICON_ON : ICON_OFF;
  musicBtn.setAttribute('aria-label', playing ? 'Mute music' : 'Play music');
}
function tryPlay(){
  if(mutedByGuest || playing || !music.getAttribute('src')) return;
  music.play().catch(() => {}); // refused until a tap; retried below
}
if(musicBtn){
  music.addEventListener('playing', () => { playing = true; showMusic(); stopListening(); });
  music.addEventListener('pause', () => { playing = false; showMusic(); });
  musicBtn.addEventListener('click', () => {
    if(playing){ mutedByGuest = true; music.pause(); }
    else { mutedByGuest = false; tryPlay(); }
  });
  // Start on the guest's first tap anywhere. Only the end of a tap, a click
  // or a key unlocks sound on iPhone — not pointerdown/touchstart — so
  // listen for those, and keep trying until it really plays.
  var GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
  function onGesture(){ if(mutedByGuest) stopListening(); else tryPlay(); }
  function stopListening(){
    GESTURES.forEach(ev => window.removeEventListener(ev, onGesture, true));
  }
  GESTURES.forEach(ev => window.addEventListener(ev, onGesture, { passive: true, capture: true }));
  // On by default: try as soon as the track can play, without waiting for a
  // tap. Browsers that allow autoplay (e.g. desktop Chrome on a site the
  // visitor has used before) start here; the rest refuse quietly and the
  // first tap above starts it instead. The couple's track is set by
  // invite.js after this runs, hence waiting for canplay.
  music.addEventListener('canplay', tryPlay, { once: true });
}

/* ─────────────────────────────────────────────
   Photo gallery lightbox
   ───────────────────────────────────────────── */
// Serves both the heart gallery and the pre-wedding frames. Both are rebuilt
// after load (couple's photos, live editor preview), so the image list is read
// at click time from whichever section was tapped — prev/next then stay
// within that section.
const LB_SECTIONS = '#gallery, #prewedding';
const lightbox = document.getElementById('lightbox');
const lbImg = document.getElementById('lbImg');
let lbImgs = [];
let lbIndex = 0;

function openLightbox(i){
  if(!lbImgs.length) return;
  lbIndex = (i + lbImgs.length) % lbImgs.length;
  lbImg.src = lbImgs[lbIndex].src;
  lbImg.alt = lbImgs[lbIndex].alt;
  lightbox.classList.add('open');
  lightbox.setAttribute('aria-hidden', 'false');
}
function closeLightbox(){ lightbox.classList.remove('open'); lightbox.setAttribute('aria-hidden', 'true'); }

document.addEventListener('click', e => {
  const img = e.target.closest('img');
  const section = img && img.closest(LB_SECTIONS);
  if(!section) return;
  lbImgs = Array.from(section.querySelectorAll('img'));
  openLightbox(lbImgs.indexOf(img));
});
document.getElementById('lbClose').addEventListener('click', closeLightbox);
document.getElementById('lbPrev').addEventListener('click', () => openLightbox(lbIndex - 1));
document.getElementById('lbNext').addEventListener('click', () => openLightbox(lbIndex + 1));
lightbox.addEventListener('click', e => { if(e.target === lightbox) closeLightbox(); });
document.addEventListener('keydown', e => {
  if(!lightbox.classList.contains('open')) return;
  if(e.key === 'Escape') closeLightbox();
  if(e.key === 'ArrowRight') openLightbox(lbIndex + 1);
  if(e.key === 'ArrowLeft') openLightbox(lbIndex - 1);
});

/* ─────────────────────────────────────────────
   Guestbook / wishes
   BACKEND: swap the localStorage calls for a Worker route
   (/api/wishes GET+POST → D1) so every guest sees the same wall.
   ───────────────────────────────────────────── */
const wishForm = document.getElementById('wishForm');
const wishesEl = document.getElementById('wishes');

function loadWishes(){ return JSON.parse(localStorage.getItem('wishes') || '[]'); }
function saveWishes(list){ localStorage.setItem('wishes', JSON.stringify(list)); }
function escapeHTML(s){ const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

// Live invites read the shared wall from D1 so every guest sees it.
async function fetchWishes(){
  try {
    const res = await fetch('/api/wishes?slug=' + encodeURIComponent(INVITE.slug));
    const data = await res.json();
    renderWishList((data.wishes || []).map(w => ({ who: w.who, message: w.message, at: w.created_at })));
  } catch(err){ console.error('wishes failed', err); }
}

// When a wish was written, in the guest's own time zone. D1 stores UTC as
// "YYYY-MM-DD HH:MM:SS"; local preview wishes carry a millisecond timestamp.
// Both languages go in data-en/data-km so the language switch relabels it.
function wishTime(at){
  if(!at) return '';
  const d = typeof at === 'number' ? new Date(at) : new Date(String(at).replace(' ', 'T') + 'Z');
  if(isNaN(d)) return '';
  const opts = { day:'numeric', month:'short', year:'numeric', hour:'numeric', minute:'2-digit' };
  const en = d.toLocaleString('en-GB', Object.assign({ hour12:true }, opts));
  // Browsers' own "km-KH" output falls back to Latin month names, so Khmer
  // is spelled out by hand: "៦ វិច្ឆិកា ២០២៦ · ម៉ោង ១៧:១៨".
  const KM_MONTHS = ['មករា','កុម្ភៈ','មីនា','មេសា','ឧសភា','មិថុនា','កក្កដា','សីហា','កញ្ញា','តុលា','វិច្ឆិកា','ធ្នូ'];
  const kmDigits = n => String(n).replace(/\d/g, c => '០១២៣៤៥៦៧៨៩'[c]);
  const pad = n => String(n).padStart(2, '0');
  const km = kmDigits(d.getDate()) + ' ' + KM_MONTHS[d.getMonth()] + ' ' + kmDigits(d.getFullYear()) +
    ' · ម៉ោង ' + kmDigits(pad(d.getHours()) + ':' + pad(d.getMinutes()));
  return '<div class="when" data-en="' + escapeHTML(en) + '" data-km="' + escapeHTML(km) + '">' +
    escapeHTML(currentLang === 'km' ? km : en) + '</div>';
}

function renderWishList(list){
  if(!list.length){
    const empty = currentLang === 'km' ? 'នៅមិនទាន់មានពរ — សូមក្លាយជាអ្នកដំបូង!' : 'No wishes yet — be the first to write one!';
    wishesEl.innerHTML = '<p class="wishes-empty">' + empty + '</p>';
    return;
  }
  wishesEl.innerHTML = list.map(w =>
    '<div class="wish"><p>' + escapeHTML(w.message) + '</p><div class="who">' + escapeHTML(w.who) + '</div>' +
    wishTime(w.at) + '</div>'
  ).join('');
}

function renderWishes(){
  if(INVITE) return fetchWishes();
  renderWishList(loadWishes().slice().reverse()); // newest first
}

if(wishForm){
  // A personal guest link already knows who's writing: sign the wish with
  // their prefix + name and hide the name field. The bare link still asks.
  const knownGuest = INVITE && INVITE.guest;
  const whoInput = wishForm.elements.who;
  function fillWho(){
    whoInput.value = (knownGuest.prefix ? knownGuest.prefix + ' ' : '') + knownGuest.nameEn;
  }
  if(knownGuest){
    fillWho();
    whoInput.closest('.field').style.display = 'none';
  }
  wishForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if(!wishForm.reportValidity()) return;
    const data = Object.fromEntries(new FormData(wishForm).entries());
    if(INVITE){
      // Keep the guest's words in the form if saving fails, so they can retry.
      let ok = false;
      try {
        const res = await fetch('/api/wish', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ slug: INVITE.slug, who: data.who.trim(), message: data.message.trim() }),
        });
        ok = res.ok;
      } catch(err){ console.error('wish failed', err); }
      if(!ok){
        alert(currentLang === 'km'
          ? 'មិនអាចផ្ញើពរបានទេ — សូមព្យាយាមម្ដងទៀត។'
          : 'Sorry, your wish could not be sent — please try again.');
        return;
      }
    } else {
      const list = loadWishes();
      list.push({ who: data.who.trim(), message: data.message.trim(), at: Date.now() });
      saveWishes(list);
    }
    wishForm.reset();
    if(knownGuest) fillWho(); // reset() clears the hidden name too
    renderWishes();
    wishesEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  renderWishes();
}

/* ─────────────────────────────────────────────
   Guest photo sharing (local previews)
   BACKEND: to collect photos for everyone, upload each file to an
   R2 bucket via a Worker (/api/upload) or point guests to ALBUM_URL.
   ───────────────────────────────────────────── */
const albumLink = document.getElementById('albumLink');
if(albumLink) albumLink.href = ALBUM_URL;

const shareDrop = document.getElementById('shareDrop');
const shareInput = document.getElementById('shareInput');
const sharePreview = document.getElementById('sharePreview');

function addPhotos(files){
  Array.from(files).filter(f => f.type.startsWith('image/')).forEach(file => {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.alt = 'Shared photo';
    img.onload = () => URL.revokeObjectURL(img.src);
    sharePreview.appendChild(img);
    // BACKEND: send `file` to your Worker here, e.g.
    // fetch('/api/upload', { method:'POST', body:file });
  });
}
if(shareDrop){
  shareDrop.addEventListener('click', () => shareInput.click());
  shareDrop.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); shareInput.click(); } });
  shareInput.addEventListener('change', () => addPhotos(shareInput.files));
  ['dragover', 'dragenter'].forEach(ev => shareDrop.addEventListener(ev, e => { e.preventDefault(); shareDrop.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => shareDrop.addEventListener(ev, e => { e.preventDefault(); shareDrop.classList.remove('drag'); }));
  shareDrop.addEventListener('drop', e => { if(e.dataTransfer) addPhotos(e.dataTransfer.files); });
}

/* ─────────────────────────────────────────────
   RSVP — live invites only
   ───────────────────────────────────────────── */
// Three answers; "how many" and "which part" only for guests who are coming.
// On a personal link the guest list supplies the name and an earlier reply
// is shown (with Change) instead of an empty form; replying again updates it.
(function initRsvp(){
  const sec = document.getElementById('rsvp');
  if(!sec || !INVITE) return;
  sec.hidden = false;

  const form = document.getElementById('rsvpForm');
  const done = document.getElementById('rsvpDone');
  const doneLine = document.getElementById('rsvpDoneLine');
  const coming = document.getElementById('rsvpComing');
  const countEl = document.getElementById('rsvpCount');
  const minus = document.getElementById('rsvpMinus');
  const plus = document.getElementById('rsvpPlus');
  const errEl = document.getElementById('rsvpErr');
  const sendBtn = document.getElementById('rsvpSend');
  const guest = INVITE.guest;
  let count = 1;

  if(INVITE.rsvpBy){
    const by = document.getElementById('rsvpBy');
    by.setAttribute('data-en', 'Kindly reply by ' + escapeHTML(INVITE.rsvpBy));
    by.setAttribute('data-km', 'សូមឆ្លើយតបមុន ' + escapeHTML(INVITE.rsvpBy));
    by.innerHTML = by.getAttribute('data-' + currentLang);
    by.hidden = false;
  }
  if(guest) document.getElementById('rsvpNameField').hidden = true;

  function setCount(n){
    count = Math.min(Math.max(n, 1), 20);
    countEl.textContent = count;
    minus.disabled = count <= 1;
    plus.disabled = count >= 20;
  }
  minus.addEventListener('click', () => setCount(count - 1));
  plus.addEventListener('click', () => setCount(count + 1));
  setCount(1);

  const status = () => (form.querySelector('input[name=status]:checked') || {}).value;
  form.addEventListener('change', e => {
    if(e.target.name === 'status') coming.hidden = status() !== 'yes';
  });

  // The thank-you line, in both languages so the language switch can swap it.
  const PART_EN = { morning:'the morning ceremonies', evening:'the evening reception', both:'the whole day' };
  const PART_KM = { morning:'ពិធីពេលព្រឹក', evening:'ពិធីជប់លៀងពេលល្ងាច', both:'ពេញមួយថ្ងៃ' };
  const kmNum = n => String(n).replace(/\d/g, c => '០១២៣៤៥៦៧៨៩'[c]);
  function showDone(r){
    let en, km;
    if(r.status === 'yes'){
      const n = r.partySize || 1;
      en = 'Thank you! We can’t wait to see you — ' + n + (n === 1 ? ' person' : ' people') +
        (r.part ? ', ' + PART_EN[r.part] : '') + '.';
      km = 'សូមអរគុណ! យើងទន្ទឹងរង់ចាំជួបអ្នក — ' + kmNum(n) + ' នាក់' +
        (r.part ? ' · ' + PART_KM[r.part] : '') + '។';
    } else if(r.status === 'maybe'){
      en = 'Thank you — please let us know when you’re sure.';
      km = 'សូមអរគុណ — សូមប្រាប់យើងនៅពេលអ្នកប្រាកដ។';
    } else {
      en = 'We’ll miss you — thank you for letting us know.';
      km = 'យើងនឹងនឹកអ្នក — សូមអរគុណដែលបានប្រាប់យើង។';
    }
    doneLine.setAttribute('data-en', escapeHTML(en));
    doneLine.setAttribute('data-km', escapeHTML(km));
    doneLine.innerHTML = doneLine.getAttribute('data-' + currentLang);
    form.hidden = true;
    done.hidden = false;
  }

  // Put an earlier reply back into the form, for Change.
  function fill(r){
    const st = form.querySelector('input[name=status][value="' + r.status + '"]');
    if(st) st.checked = true;
    coming.hidden = r.status !== 'yes';
    setCount(r.partySize || 1);
    const pt = r.part && form.querySelector('input[name=part][value="' + r.part + '"]');
    if(pt) pt.checked = true;
    form.elements.message.value = r.message || '';
  }

  let last = null;
  document.getElementById('rsvpChange').addEventListener('click', () => {
    if(last) fill(last);
    done.hidden = true;
    form.hidden = false;
  });

  if(guest){
    fetch('/api/rsvp?slug=' + encodeURIComponent(INVITE.slug) + '&g=' + encodeURIComponent(guest.code))
      .then(r => r.json())
      .then(d => { if(d.rsvp){ last = d.rsvp; showDone(d.rsvp); } })
      .catch(() => {});
  }

  function fail(en, km){
    errEl.textContent = currentLang === 'km' ? km : en;
    errEl.hidden = false;
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    errEl.hidden = true;
    const st = status();
    if(!st) return fail('Please choose your answer above.', 'សូមជ្រើសរើសចម្លើយខាងលើ។');
    const name = form.elements.name.value.trim();
    if(!guest && !name) return fail('Please enter your name.', 'សូមបញ្ចូលឈ្មោះរបស់អ្នក។');
    const part = (form.querySelector('input[name=part]:checked') || {}).value || null;
    const body = {
      slug: INVITE.slug, status: st, partySize: count, part,
      message: form.elements.message.value.trim(),
      name, guestCode: guest ? guest.code : null,
    };
    sendBtn.disabled = true;
    try {
      const res = await fetch('/api/rsvp', {
        method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body),
      });
      const d = await res.json();
      if(!res.ok || !d.ok) throw new Error(d.error);
      last = d.rsvp;
      showDone(d.rsvp);
    } catch(err){
      fail('Sorry, your reply could not be sent — please try again.',
        'សូមអភ័យទោស មិនអាចផ្ញើការឆ្លើយតបបានទេ — សូមព្យាយាមម្ដងទៀត។');
    } finally {
      sendBtn.disabled = false;
    }
  });
})();

// Re-render language-sensitive dynamic bits when the language changes.
document.getElementById('langToggle').addEventListener('click', () => { if(wishForm) renderWishes(); });
