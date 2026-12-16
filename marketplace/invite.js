/* ═══════════════════════════════════════════════════════════════
   invite.js — shared hydrator for published invitations.

   The Worker injects window.INVITE (the couple's config) into a
   template served at /i/<slug>/ and loads this script after it.
   It personalizes the template's text, adds the guest greeting
   (?g= links), and injects the RSVP + wishes, KHQR gift, calendar
   and share features that previews don't have.

   Does nothing when window.INVITE is absent (plain previews).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  var INV = window.INVITE;
  if (!INV) return;
  // Wedding or engagement (ភ្ជាប់ពាក្យ); the Worker already swapped the
  // template's own wording, this covers the text added here.
  var ENGAGED = INV.eventType === 'engagement';
  var EVENT_EN = ENGAGED ? 'Engagement' : 'Wedding';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }
  function setText(sel, value) {
    if (!value) return;
    $$(sel).forEach(function (el) { el.textContent = value; });
  }

  // The couple's story is a real multi-paragraph text now, but templates ship
  // a single <p>. Keep their blank lines as paragraph breaks and single
  // newlines as line breaks, escaping first so typed text can't inject markup.
  function setStory(sel, value) {
    if (!value) return;
    // Spans, not <p> — the target is already a <p> and nesting one inside
    // another makes the browser close it early and leave a stray empty node.
    var html = String(value).replace(/\r\n?/g, '\n').split(/\n{2,}/)
      .map(function (para) {
        return '<span class="iv-story-p">' + para.split('\n').map(esc).join('<br>') + '</span>';
      })
      .join('');
    $$(sel).forEach(function (el) { el.innerHTML = html; });
  }

  // classic-elegance runs its own bilingual data-en/data-km system and has
  // native RSVP/wishes forms. Its script.js reads the story/schedule/photo
  // fields from window.INVITE itself; the remaining text is hydrated by
  // hydrateClassic() below, which speaks that template's markup conventions.
  var isClassic = !!document.getElementById('langToggle');

  var A = INV.coupleA || '';
  var B = INV.coupleB || '';
  var both = A && B ? A + ' & ' + B : '';

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  /* ── Couple's design choices (background, fonts, text size) ──
       Overrides the template's neutral vars only — accent colors
       (--primary, --deep, --accent, --gold…) are left untouched.
       NOTE: must be assigned before ready() runs — ready() executes
       synchronously in deferred scripts and reads FONT_PAIRS. ── */
  var FONT_PAIRS = {
    classic: null, // template default
    romantic: {
      css: 'Great+Vibes&family=Cormorant+Garamond:wght@400;500',
      heading: '"Great Vibes", cursive',
      body: '"Cormorant Garamond", serif',
    },
    modern: {
      css: 'Playfair+Display:wght@500;600&family=Montserrat:wght@300;400;500',
      heading: '"Playfair Display", serif',
      body: '"Montserrat", sans-serif',
    },
    royal: {
      css: 'Cinzel:wght@400;500&family=EB+Garamond:wght@400;500',
      heading: '"Cinzel", serif',
      body: '"EB Garamond", serif',
    },
    minimal: {
      css: 'Montserrat:wght@300;400;500;600',
      heading: '"Montserrat", sans-serif',
      body: '"Montserrat", sans-serif',
    },
  };

  // Khmer faces for bilingual templates (classic-elegance), applied by
  // overriding the template's --km (headings, names, script lines) and
  // --km-sans (body) variables. "classic" = the template's own Noto pair.
  var KM_FONTS = {
    classic: null,
    traditional: { css: 'Moul&family=Battambang:wght@400;700', heading: '"Moul"', body: '"Battambang"' },
    elegant: { css: 'Hanuman:wght@400;700', heading: '"Hanuman"', body: '"Hanuman"' },
    soft: { css: 'Bokor&family=Kantumruy+Pro:wght@400;500;600', heading: '"Bokor"', body: '"Kantumruy Pro"' },
    bold: { css: 'Koulen&family=Kantumruy+Pro:wght@400;500;600', heading: '"Koulen"', body: '"Kantumruy Pro"' },
  };

  function loadFont(id, css) {
    var link = document.getElementById(id);
    var href = 'https://fonts.googleapis.com/css2?family=' + css + '&display=swap';
    if (!link) {
      link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.href !== href) link.href = href;
  }

  function hexShade(hex, amount) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    var n = parseInt(m[1], 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function adj(v) { return Math.max(0, Math.min(255, Math.round(v + amount * 255))); }
    return '#' + ((adj(r) << 16) | (adj(g) << 8) | adj(b)).toString(16).padStart(6, '0');
  }

  function applyCustomStyle(style) {
    if (!style) return;
    document.documentElement.classList.toggle('iv-hero-simple', style.heroDecor === 'simple');
    var css = '';

    if (/^#[0-9a-f]{6}$/i.test(style.bg || '')) {
      var section = hexShade(style.bg, -0.045);
      css += ':root{--page:' + style.bg + ';--section:' + section + ';}' +
        '.invite{background:' + style.bg + ';}';
    }

    var pair = FONT_PAIRS[style.fontPair];
    if (pair) {
      loadFont('ivFontPair', pair.css);
      // These Latin faces have no Khmer glyphs, and the !important below
      // outranks a template's Khmer rules — so name the Khmer face next in
      // the stack, or Khmer text falls through to whatever the phone has.
      css += 'body,.invite,p,input,textarea,button{font-family:' + pair.body +
        ',var(--km-sans,"Noto Sans Khmer"),sans-serif;}' +
        'h1,h2,h3,.n,.names,.amp,.script,.quote,.big,.num,.time,.t,.iv-h2,.hero-date,.when' +
        '{font-family:' + pair.heading + ',var(--km,"Noto Serif Khmer") !important;}';
    }

    var km = KM_FONTS[style.kmFont];
    if (km) {
      loadFont('ivKmFont', km.css);
      css += ':root{--km:' + km.heading + ',"Noto Serif Khmer",serif;' +
        '--km-sans:' + km.body + ',"Noto Sans Khmer",sans-serif;}';
    }

    var fs = parseFloat(style.fontScale);
    if (fs && fs >= 0.85 && fs <= 1.25 && fs !== 1) {
      css += ':root{--ivfs:' + fs + ';}' +
        'h2,.iv-h2{font-size:calc(34px*var(--ivfs)) !important;}' +
        '.hero .n{font-size:calc(64px*var(--ivfs)) !important;}' +
        '.footer .names{font-size:calc(40px*var(--ivfs)) !important;}' +
        '.footer .big{font-size:calc(30px*var(--ivfs)) !important;}' +
        '.story p,.dress p,.venue .addr,.row .d,.iv-note' +
        '{font-size:calc(15px*var(--ivfs)) !important;}' +
        '.row .t{font-size:calc(23px*var(--ivfs)) !important;}' +
        '.story .quote{font-size:calc(20px*var(--ivfs)) !important;}' +
        '.clock .num{font-size:calc(42px*var(--ivfs)) !important;}';
    }

    var el = document.getElementById('ivStyleOverride');
    if (!el) {
      el = document.createElement('style');
      el.id = 'ivStyleOverride';
      document.head.appendChild(el);
    }
    el.textContent = css;
  }

  ready(function () {
    if (isClassic) hydrateClassic();
    else hydrateText();
    if (INV.heroImage) hydrateHero(INV.heroImage);
    if (INV.storyImage) hydrateStory(INV.storyImage);
    hydrateCouple();
    hydrateFront();
    hydrateVenueMap();
    if (Array.isArray(INV.schedule) && INV.schedule.length) hydrateSchedule(INV.schedule);
    if (Array.isArray(INV.gallery) && INV.gallery.length) hydrateGallery(INV.gallery);
    if (!isClassic) hydratePreWedding(INV.preWedding);
    hydrateBilingual();
    initLangToggle();
    injectStyles();
    injectMusic();
    if (!isClassic) initCurtain();
    greetGuest();
    // Guestbook, RSVP, Get in touch and the photo viewer, on templates that
    // carry their markup (sakura-romance); classic-elegance has its own.
    // Essential plan: the server sends features {rsvp:false, wishes:false}
    // (and hides the templates' own sections with CSS before paint).
    var feat = INV.features || {};
    if (!isClassic) {
      if (feat.wishes !== false) initWishWall();
      if (feat.rsvp !== false) initRsvpForm();
      renderContactCards(INV.contacts);
      initLightbox();
    }
    // Templates without their own RSVP markup get the injected RSVP + wishes
    // section (classic-elegance has #rsvpForm, sakura-romance #ivRsvpSec).
    if (feat.rsvp !== false && !document.getElementById('rsvpForm') && !document.getElementById('ivRsvpSec')) injectRsvpSection();
    applyInviteOptions();
    injectGiftSection();
    injectActionBar();
    injectViewCount();
    pointRsvpLinks();
    applyCustomStyle(INV.style);
  });

  // Live preview from the couple's editor (edit.html embeds the invitation
  // in an iframe and posts style/schedule/story/photo changes as they edit).
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin) return;
    if (!e.data) return;
    if (e.data.type === 'invitePreviewStyle') applyCustomStyle(e.data.style);
    if (e.data.type === 'invitePreviewData') applyPreviewData(e.data);
  });

  var PREVIEW_FIELDS = ['coupleA', 'coupleB', 'coupleAKm', 'coupleBKm', 'dateISO',
    'venueName', 'venueAddress', 'mapsUrl', 'hashtag'];

  // Mirrors the server's deriveDateDisplay() so the preview shows the same
  // formatting the invitation will have once the couple saves.
  function previewDateDisplay(dateISO) {
    var d = new Date(dateISO);
    if (isNaN(d.getTime())) return null;
    var pad = function (n) { return String(n).length < 2 ? '0' + n : String(n); };
    return pad(d.getDate()) + ' · ' + pad(d.getMonth() + 1) + ' · ' + d.getFullYear();
  }

  function applyPreviewData(d) {
    // Merge the in-progress edits into INV, then re-run the same hydration the
    // published page uses — so the preview matches what saving will produce.
    PREVIEW_FIELDS.forEach(function (k) {
      if (typeof d[k] === 'string') INV[k] = d[k];
    });
    ['groomImage', 'brideImage', 'animeImage', 'groomNowImage', 'brideNowImage'].forEach(function (k) {
      if (typeof d[k] === 'string') INV[k] = d[k];
    });
    if (d.galleryCaptions && typeof d.galleryCaptions === 'object') {
      INV.galleryCaptions = d.galleryCaptions;
    }
    if (typeof d.dateISO === 'string') {
      INV.dateDisplay = previewDateDisplay(d.dateISO) || INV.dateDisplay;
    }
    A = INV.coupleA || '';
    B = INV.coupleB || '';
    both = A && B ? A + ' & ' + B : '';

    if (isClassic) {
      hydrateClassic();
      // classic-elegance ships its own renderers for these; its markup doesn't
      // match the generic selectors below.
      if (d.story && window.renderStory) window.renderStory(d.story);
      if (Array.isArray(d.schedule) && d.schedule.length && window.renderSchedule) {
        window.renderSchedule(d.schedule);
      }
      if (window.renderHero) window.renderHero(d.heroImage || '');
      if (Array.isArray(d.gallery) && window.renderGallery) window.renderGallery(d.gallery);
      return;
    }

    hydrateText();
    if (d.story) setStory('.story p', d.story);
    if (Array.isArray(d.schedule) && d.schedule.length) hydrateSchedule(d.schedule);
    hydrateHero(d.heroImage || '');
    hydrateStory(d.storyImage || '');
    hydrateCouple();
    hydrateFront();
    hydrateVenueMap();
    if (Array.isArray(d.gallery)) hydrateGallery(d.gallery);
    if (Array.isArray(d.preWedding)) { INV.preWedding = d.preWedding; hydratePreWedding(d.preWedding); }
    if (Array.isArray(d.contacts)) renderContactCards(d.contacts);
    hydrateBilingual();
  }

  /* ── Order-of-the-day schedule (couple's custom event list) ──
       Templates ship 4 sample rows under .schedule .row; when the
       couple has customized their schedule, replace them wholesale. */
  // Khmer script sets much larger than Latin at the same font-size, so a
  // schedule typed in Khmer overflows the row and wraps. Tag those cells and
  // let the injected CSS bring them back down.
  // The pattern lives inside the function on purpose: ready() runs
  // synchronously from higher up in this file, before any `var` down here has
  // been assigned, so a module-level regex would still be undefined here.
  function kmClass(text) {
    return /[ក-៿]/.test(text || '') ? ' iv-km' : '';
  }

  function hydrateSchedule(items) {
    var rows = $$('.schedule .row');
    if (!rows.length) return;
    var container = rows[0].parentNode;
    // Keep the template's own timeline marker (sakura's little heart) rather
    // than an empty dot.
    var dotEl = rows[0].querySelector('.dot');
    var dot = dotEl ? dotEl.innerHTML : '';
    container.innerHTML = items.map(function (it) {
      return '<div class="row"><div class="time' + kmClass(it.time) + '">' + esc(it.time) + '</div>' +
        '<div class="body"><div class="dot">' + dot + '</div>' +
        '<div class="t' + kmClass(it.title) + '">' + esc(it.title) + '</div>' +
        '<div class="d' + kmClass(it.desc) + '">' + esc(it.desc) + '</div></div></div>';
    }).join('');
    // Bilingual templates: rows with Khmer swap along with the language switch.
    if (!isBilingual()) return;
    $$('.schedule .row').forEach(function (row, i) {
      var it = items[i] || {};
      if (!(it.timeKm || it.titleKm || it.descKm)) return;
      biSet(row.querySelector('.time'), esc(it.time), esc(it.timeKm || it.time));
      biSet(row.querySelector('.t'), esc(it.title), esc(it.titleKm || it.title));
      biSet(row.querySelector('.d'), esc(it.desc), esc(it.descKm || ''), true);
    });
  }

  /* ── Language switch for bilingual templates other than classic ──
       classic-elegance has its own (#langToggle, handled by its script.js).
       Others opt in by shipping a #ivLang button and data-en/data-km on their
       fixed copy; the couple's own text gets both languages here, after the
       generic hydration has written the English. Same rule as classic: only
       elements that really have a Khmer version carry the attributes, so
       anything else stays as typed in either language. */
  function isBilingual() {
    return !isClassic && !!document.getElementById('ivLang');
  }

  // allowEmptyKm: a blank Khmer value stays blank (an optional description)
  // instead of falling back to the English.
  function biSet(el, enHtml, kmHtml, allowEmptyKm) {
    if (!el || !enHtml) return;
    el.setAttribute('data-en', enHtml);
    el.setAttribute('data-km', kmHtml || (allowEmptyKm ? '' : enHtml));
  }

  function savedLang() {
    try { return localStorage.getItem('lang') === 'km' ? 'km' : 'en'; } catch (e) { return 'en'; }
  }

  function applyLang(lang) {
    document.documentElement.lang = lang;
    document.body.classList.toggle('km', lang === 'km');
    $$('[data-en]').forEach(function (el) {
      var v = el.getAttribute('data-' + lang);
      if (v !== null) el.innerHTML = v;
    });
    var btn = document.getElementById('ivLang');
    if (btn) btn.textContent = lang === 'km' ? 'English' : 'ខ្មែរ';
    try { localStorage.setItem('lang', lang); } catch (e) { /* private mode */ }
  }

  function hydrateBilingual() {
    if (!isBilingual()) return;
    var kmA = INV.coupleAKm || A;
    var kmB = INV.coupleBKm || B;
    var names = $$('.hero .n');
    if (names.length >= 2 && A && B) {
      biSet(names[0], esc(A), esc(kmA));
      biSet(names[1], esc(B), esc(kmB));
    }
    if (both) $$('.footer .names').forEach(function (el) { biSet(el, esc(both), esc(kmA + ' & ' + kmB)); });
    if (INV.dateDisplay) {
      $$('.hero .date, .footer .date').forEach(function (el) {
        biSet(el, esc(INV.dateDisplay), esc(toKmDigits(INV.dateDisplay)));
      });
    }
    applyLang(document.documentElement.lang === 'km' || savedLang() === 'km' ? 'km' : 'en');
  }

  function initLangToggle() {
    var btn = document.getElementById('ivLang');
    if (!btn || !isBilingual()) return;
    btn.addEventListener('click', function () {
      applyLang(document.documentElement.lang === 'km' ? 'en' : 'km');
    });
  }

  /* ── Pre-wedding photos (templates other than classic) ────────
       Same contract as classic-elegance's renderPreWedding(): #prewedding
       ships empty .pw-item frames as a "coming soon" skeleton; uploads rebuild
       it one frame per photo, and an empty list restores the skeleton. */
  var preWeddingSkeleton; // no initializer — see coverArtDefault
  function hydratePreWedding(urls) {
    var host = document.getElementById('prewedding');
    if (!host) return;
    if (preWeddingSkeleton === undefined) preWeddingSkeleton = host.innerHTML;
    var soon = $('#prewedding-sec .pw-soon');
    if (!Array.isArray(urls) || !urls.length) {
      host.innerHTML = preWeddingSkeleton;
      if (soon) soon.hidden = false;
      return;
    }
    host.innerHTML = urls.map(function (url) {
      return '<figure class="pw-item"><img src="' + esc(url).replace(/"/g, '&quot;') +
        '" alt="' + (ENGAGED ? 'Our photo' : 'Pre-wedding photo') + '" loading="lazy"></figure>';
    }).join('');
    if (soon) soon.hidden = true;
  }

  /* ── Hero + gallery photos (couple's own uploads) ──────────
       Both slots are placeholder .ph boxes with a CSS rule that
       hides the "photo" label as soon as a background-image is
       set inline — so we only ever need to touch .style. */
  // The story section's portrait frame. Templates ship it as a .ph
  // placeholder reading "your photo"; without this it stayed on screen for
  // guests, since nothing ever filled it.
  function hydrateStory(photoUrl) {
    // sakura-romance names its arched frame .frame-ph; the others use .frame.
    var frame = $('.story .frame .ph') || $('.story .frame') ||
      $('.story .frame-ph .ph') || $('.story .frame-ph');
    if (!frame) return;
    frame.style.backgroundImage = photoUrl ? 'url(' + JSON.stringify(photoUrl) + ')' : '';
    frame.style.backgroundSize = photoUrl ? 'cover' : '';
    frame.style.backgroundPosition = photoUrl ? 'center 38%' : '';
    // Placeholder frames carry a "your photo" label; hide it under a real photo.
    var label = frame.querySelector('span');
    if (label) label.style.display = photoUrl ? 'none' : '';
  }

  /* ── Venue map ────────────────────────────────────────────
       Templates ship a "map / venue photo" placeholder that nothing filled.
       Google's embed endpoint needs no API key (classic-elegance already
       uses it), so the couple's own address is enough to draw a real map. */

  // Coordinates from the couple's pasted link are the most precise thing we
  // have; fall back to the written address. Short links (maps.app.goo.gl)
  // carry no query, so they stay on the "Get directions" button instead.
  function mapQuery() {
    var link = String(INV.mapsUrl || '');
    var N = '(-?\\d+(?:\\.\\d+)?)';
    // !3d/!4d is the place's true pin; @lat,lng is only the camera centre, so
    // prefer the former. ?q=, ?ll= and a bare "lat,lng" paste also work.
    var pin = link.match(new RegExp('!3d' + N + '!4d' + N)) ||
              link.match(new RegExp('[?&](?:q|ll|daddr|destination)=' + N + '%2C' + N)) ||
              link.match(new RegExp('[?&](?:q|ll|daddr|destination)=' + N + ',' + N)) ||
              link.match(new RegExp('@' + N + ',' + N)) ||
              link.match(new RegExp('^\\s*' + N + ',\\s*' + N + '\\s*$'));
    if (pin) return pin[1] + ',' + pin[2];
    var written = [INV.venueName, INV.venueAddress].filter(Boolean).join(', ');
    written = written.replace(/\s*\n\s*/g, ', ').trim();
    return written || null;
  }

  var lastMapQuery = null;
  function hydrateVenueMap() {
    var box = $('.venue .map');
    if (!box) return;
    var q = mapQuery();
    // Leave the template's placeholder alone when there's nothing to show,
    // and don't rebuild the iframe on every keystroke in the live preview.
    if (!q || q === lastMapQuery) return;
    lastMapQuery = q;

    var frame = box.querySelector('iframe.iv-map');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.className = 'iv-map';
      frame.title = 'Venue map';
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.setAttribute('allowfullscreen', '');
      frame.style.cssText = 'width:100%;height:100%;border:0;display:block;';
      box.innerHTML = '';
      box.appendChild(frame);
    }
    frame.src = 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&output=embed';
  }

  // Single-slot photos that live in their own element (the couple section's
  // groom / bride / illustrated portrait). Untouched when no photo is set, so
  // the template's placeholder stays.
  function hydrateSlotPhoto(id, photoUrl) {
    var el = document.getElementById(id);
    if (!el || !photoUrl) return;
    el.style.backgroundImage = 'url(' + JSON.stringify(photoUrl) + ')';
  }

  // Cover copy for templates whose front page carries the couple's greeting
  // (.hero-front). Fills from their own details; the hashtag line disappears
  // when they haven't set one.
  function hydrateFront() {
    var box = $('.hero-front');
    if (!box) return;
    setText('.hero-front .fw-names', both);
    setText('.hero-front .fw-meta', INV.dateDisplay);
    var tag = box.querySelector('.fw-tag');
    if (tag) {
      var hashtag = String(INV.hashtag || '').replace(/^#/, '');
      tag.hidden = !hashtag;
      if (hashtag) tag.textContent = '#' + hashtag;
    }
  }

  // Illustrated covers (sakura-romance) draw a stand-in couple as inline SVG
  // in .l-couple. The couple's own cartoon (animeImage — ideally a PNG with a
  // transparent background, so the painted hills show around them) takes its
  // place; the original drawing is kept so removing the cartoon restores it.
  // No initializer: ready() runs before this line executes, and "= null" here
  // would wipe the drawing it had just saved.
  var coverArtDefault;
  function hydrateCoverArt() {
    var layer = $('.l-couple');
    if (!layer) return;
    if (coverArtDefault === undefined) coverArtDefault = layer.innerHTML;
    if (!INV.animeImage) {
      if (layer.querySelector('.iv-cover-art')) layer.innerHTML = coverArtDefault;
      return;
    }
    var img = layer.querySelector('.iv-cover-art');
    if (!img) {
      layer.innerHTML = '';
      img = document.createElement('img');
      img.className = 'iv-cover-art';
      img.alt = both || 'The couple';
      layer.appendChild(img);
    }
    if (img.getAttribute('src') !== INV.animeImage) img.src = INV.animeImage;
  }

  function hydrateCouple() {
    hydrateCoverArt();
    // Row 1: the two of them as babies, either side of a couple photo.
    hydrateSlotPhoto('groomPh', INV.groomImage);
    hydrateSlotPhoto('animePh', INV.animeImage);
    hydrateSlotPhoto('bridePh', INV.brideImage);
    // Row 2: the two of them today.
    hydrateSlotPhoto('groomNowPh', INV.groomNowImage);
    hydrateSlotPhoto('brideNowPh', INV.brideNowImage);
    setText('.couple .groom-name', A);
    setText('.couple .bride-name', B);
  }

  function hydrateHero(photoUrl) {
    var bg = document.getElementById('heroBg') || $('.hero-bg');
    if (bg) bg.style.backgroundImage = photoUrl ? 'url(' + JSON.stringify(photoUrl) + ')' : '';
  }
  // Tracks how many .ph tiles the template shipped with, so clearing the
  // couple's photos reverts to those placeholders instead of deleting them.
  var galleryBaseline = null;
  /* Templates lay the gallery out on fixed rows (grid-auto-rows), so a photo
     dropped into a mismatched slot gets centre-cropped — and since faces sit
     in the upper third, centre-cropping is exactly what beheads people.
     Each photo is measured once, then the tile is reshaped to match it and the
     crop is biased upward. Everything degrades to the old behaviour if the
     image can't be measured. */
  // How tall a tile of N rows actually is, read from the template's own grid
  // rather than assumed — row height and gap differ between templates.
  function slotRatio(grid, frame, span) {
    var cs = window.getComputedStyle(grid);
    var rowH = parseFloat(cs.gridAutoRows);
    var gap = parseFloat(cs.rowGap);
    var colW = frame.offsetWidth;
    if (!rowH || !colW) return null;
    return (span * rowH + (span - 1) * (gap || 0)) / colW;
  }

  function shapeFrame(grid, frame, photoUrl) {
    var probe = new Image();
    probe.onload = function () {
      var w = probe.naturalWidth, h = probe.naturalHeight;
      if (!w || !h) return;
      var ratio = h / w;

      // Pick the row span whose resulting slot is closest in shape to the
      // photo, so the crop is as shallow as possible. Compared in log space so
      // "twice as tall" and "half as tall" count as equally wrong.
      var MAX_SPAN = 3; // kept local — see the hoisting note on kmClass above
      var best = null, bestErr = Infinity;
      for (var span = 1; span <= MAX_SPAN; span++) {
        var sr = slotRatio(grid, frame, span);
        if (!sr) continue;
        var err = Math.abs(Math.log(ratio / sr));
        if (err < bestErr) { bestErr = err; best = span; }
      }
      if (best) {
        frame.style.gridRow = 'span ' + best;
        frame.classList.toggle('iv-tall', best > 1);
      }

      // Faces cluster above centre, so bias the crop upward — but only as far
      // as the leftover overflow allows, otherwise we'd pan past the subject.
      // Only steer the crop when we actually know the slot's shape. Templates
      // that lay the gallery out some other way (a timeline, say) set their own
      // focal point in CSS, and an inline value here would override it.
      var slot = best ? slotRatio(grid, frame, best) : null;
      if (slot && ratio > slot) {
        var overflow = 1 - slot / ratio;              // fraction cropped away
        var focus = Math.max(25, 50 - overflow * 100);
        frame.style.backgroundPosition = 'center ' + Math.round(focus) + '%';
      }
    };
    probe.src = photoUrl;
  }

  // A caption lives inside its own tile, so it travels with the photo however
  // the template lays the gallery out. Keyed by URL, so reordering is free.
  function setCaption(frame, text) {
    var cap = frame.querySelector('.iv-cap');
    if (!text) { if (cap) cap.remove(); return; }
    if (!cap) {
      cap = document.createElement('div');
      cap.className = 'iv-cap';
      frame.appendChild(cap);
    }
    cap.textContent = text;
  }

  function hydrateGallery(urls) {
    var grid = $('.gallery .grid');
    if (!grid) return;
    var caps = (INV.galleryCaptions && typeof INV.galleryCaptions === 'object')
      ? INV.galleryCaptions : {};
    var frames = Array.prototype.slice.call(grid.querySelectorAll('.ph'));
    if (galleryBaseline === null) galleryBaseline = frames.length;
    grid.classList.toggle('iv-shaped', urls.length > 0);
    urls.forEach(function (photoUrl, i) {
      var frame = frames[i];
      if (!frame) {
        frame = document.createElement('div');
        frame.className = 'ph';
        grid.appendChild(frame);
        frames.push(frame);
      }
      frame.style.backgroundImage = 'url(' + JSON.stringify(photoUrl) + ')';
      setCaption(frame, caps[photoUrl]);
      shapeFrame(grid, frame, photoUrl);
    });
    for (var j = urls.length; j < frames.length; j++) {
      if (j < galleryBaseline) {
        // Back to the template's own sample tile: drop everything we set.
        frames[j].style.backgroundImage = '';
        setCaption(frames[j], '');
        frames[j].style.gridRow = '';
        frames[j].style.backgroundPosition = '';
        frames[j].classList.remove('iv-tall');
      } else {
        frames[j].remove();
      }
    }
  }

  /* ── Text hydration (names, dates, venue) ─────────────────── */
  function hydrateText() {
    if (both) document.title = both + (INV.dateDisplay ? ' · ' + INV.dateDisplay : '');

    var heroNames = $$('.hero .n');
    if (heroNames.length >= 2) {
      heroNames[0].textContent = A;
      heroNames[1].textContent = B;
    }
    setText('.wreath-text .names', both);
    setText('.footer .names', both);
    setText('.hero .date', INV.dateDisplay);
    setText('.footer .date', INV.dateDisplay);
    setText('.wreath-text .when', INV.dateDisplay);
    setText('.hero-date', INV.dateDisplay);
    setText('.venue h2', INV.venueName);
    setText('.wreath-text .where', INV.venueName);
    if (INV.venueAddress) {
      $$('.venue .addr').forEach(function (el) {
        el.innerHTML = INV.venueAddress.split(/\n/).map(esc).join('<br>');
      });
    }
    if (INV.mapsUrl) {
      $$('.venue .btn').forEach(function (el) {
        el.href = INV.mapsUrl;
        el.target = '_blank';
        el.rel = 'noopener';
      });
    }
    // Cover's small place line (sakura-romance's ".place"): the last two parts
    // of the address — "Banteay Meanchey Province, Cambodia" — rather than the
    // template's sample town.
    var place = String(INV.venueAddress || '').split(/[\n,]/)
      .map(function (s) { return s.trim(); }).filter(Boolean).slice(-2).join(', ');
    setText('.hero .place', place || INV.venueName);
    if (INV.hashtag) setText('.footer .tag', '#' + String(INV.hashtag).replace(/^#/, ''));
    // The footer's "RSVP by 1 October" is sample copy; without the couple's own
    // date (and with the RSVP form switched off) it would point nowhere.
    if (INV.rsvpBy) setText('.footer .rsvp', 'RSVP by ' + INV.rsvpBy);
    // Inline style, not [hidden]: templates give .rsvp display:inline-block.
    else $$('.footer .rsvp').forEach(function (el) { el.style.display = 'none'; });
    if (INV.story) setStory('.story p', INV.story);
  }

  /* ── Text hydration for classic-elegance ──────────────────────
       This template uses its own markup conventions (.hero-names,
       .fnames) and a bilingual data-en/data-km system, so the generic
       hydrateText() above neither matches its selectors nor survives a
       language switch. Its own script.js reads only the story/schedule/
       photo fields from window.INVITE, so without this the couple's
       names, date and venue never reach the page.

       Every write sets BOTH data-en and data-km alongside the visible
       markup: setLang() re-applies innerHTML from those attributes on
       each toggle, so a plain textContent write would be wiped the
       moment a guest switches language. ── */
  // The digit table lives inside the function on purpose: ready() runs
  // synchronously from higher up in this file, before any `var` down here has
  // been assigned, so a module-level table would still be undefined at call time.
  function toKmDigits(s) {
    var digits = '០១២៣៤៥៦៧៨៩';
    return String(s).replace(/[0-9]/g, function (d) { return digits[+d]; });
  }

  // enHtml/kmHtml are trusted markup built from escaped values above.
  function setBilingual(sel, enHtml, kmHtml) {
    var el = $(sel);
    if (!el || !enHtml) return;
    var km = kmHtml || enHtml;
    el.setAttribute('data-en', enHtml);
    el.setAttribute('data-km', km);
    // script.js has already run setLang(), so honour the language on screen.
    el.innerHTML = document.documentElement.lang === 'km' ? km : enHtml;
  }

  function hydrateClassic() {
    var kmA = INV.coupleAKm || A;
    var kmB = INV.coupleBKm || B;
    var bothKm = kmA && kmB ? kmA + ' & ' + kmB : '';

    if (both) document.title = both + (INV.dateDisplay ? ' · ' + INV.dateDisplay : '');

    if (A && B) {
      setBilingual('.hero-names',
        esc(A) + '<span class="hero-amp">and</span>' + esc(B),
        esc(kmA) + '<span class="hero-amp">និង</span>' + esc(kmB));
    }
    setBilingual('.fnames', esc(both), esc(bothKm));

    // The template wraps each separator in <span class="dot"> for spacing.
    if (INV.dateDisplay) {
      var dots = function (s) { return esc(s).replace(/·/g, '<span class="dot">·</span>'); };
      setBilingual('.hero-date', dots(INV.dateDisplay), dots(toKmDigits(INV.dateDisplay)));
    }

    // Order-of-the-day heading ("Monday, 23 November"). The template ships a
    // sample weekday, which is wrong for nearly every couple — build it from
    // their own date instead.
    var day = INV.dateISO ? new Date(INV.dateISO) : null;
    if (day && !isNaN(day)) {
      var WD_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      var WD_KM = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];
      var MO_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
        'August', 'September', 'October', 'November', 'December'];
      var MO_KM = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា',
        'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
      setBilingual('#schedule h2.title',
        WD_EN[day.getDay()] + ', ' + day.getDate() + ' ' + MO_EN[day.getMonth()],
        'ថ្ងៃ' + WD_KM[day.getDay()] + ' ទី' + toKmDigits(day.getDate()) + ' ខែ' + MO_KM[day.getMonth()]);
    }

    var metaEn = [INV.dateDisplay, INV.venueName].filter(Boolean);
    if (metaEn.length) {
      var metaKm = [toKmDigits(INV.dateDisplay || ''), INV.venueName].filter(Boolean);
      setBilingual('.fmeta', metaEn.map(esc).join('&nbsp;·&nbsp;'),
        metaKm.map(esc).join('&nbsp;·&nbsp;'));
    }

    // The template ships a sample hashtag; hide the line outright when the
    // couple hasn't set one, so the placeholder never reaches a live invite.
    var tag = $('.ftag');
    if (tag) {
      var hashtag = String(INV.hashtag || '').replace(/^#/, '');
      tag.hidden = !hashtag;
      if (hashtag) setBilingual('.ftag', '#' + esc(hashtag));
    }

    // No Khmer variants are collected for the venue, so both languages
    // share one value — the same approach script.js takes for the story.
    setBilingual('.venue-info h3', esc(INV.venueName));
    if (INV.venueAddress) {
      setBilingual('.venue-info .addr', INV.venueAddress.split(/\n/).map(esc).join('<br>'));
    }

    if (INV.mapsUrl) {
      var btn = $('.venue-card a.btn-primary');
      if (btn) {
        btn.href = INV.mapsUrl;
        btn.target = '_blank';
        btn.rel = 'noopener';
      }
    }

    // classic ships its own <iframe class="map-embed">, so it only needs a
    // new src — same query rules as every other template.
    var q = mapQuery();
    var map = $('.map-embed');
    if (q && map) {
      map.src = 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&output=embed';
    }
  }

  /* ── Personalized guest greeting (?g=code) ────────────────── */
  function greetGuest() {
    var g = INV.guest;
    if (!g) return;
    if (document.getElementById('greeting')) return; // classic handles it
    if (curtainShown) return;                          // the curtain greets them

    var chip = document.createElement('div');
    chip.className = 'iv-greet';
    // Three lines: the honorific, then the guest's Khmer name on its own line,
    // then the English form. .iv-greet is a flex column, so each span is a line.
    // chip.innerHTML =
    //   (g.nameKm
    //     ? '<span class="iv-km iv-greet-lead">សូមគោរពអញ្ជើញ</span>' +
    //       '<span class="iv-km iv-greet-name">' + esc(g.nameKm) + '</span>'
    //     : '') +
    //   '<span class="iv-greet-en">Dear ' + esc(g.nameEn) + '</span>';
       chip.innerHTML =
         '<span class="iv-km iv-greet-lead">សូមគោរពអញ្ជើញ</span>' +
          '<span class="iv-km iv-greet-name">' +
            (g.prefix ? '<span class="iv-greet-prefix">' + esc(g.prefix) + '</span> ' : '') +
            esc(g.nameEn) + '</span>';
      

    // Land the greeting inside the template's own cover. The last resort used
    // to be document.body, which dropped it outside the invitation card
    // entirely on any template without .hero-title or .wreath-text.
    var front = $('.hero-front');            // covers that lead with a greeting
    var hero = $('.hero');
    var kicker = $('.hero-title .kicker');
    var wreath = $('.wreath-text');
    var heroCopy = $('.hero .hero-copy') || $('.hero');
    if (hero && $('.hero .openbtn')) hero.insertBefore(chip, $('.hero .openbtn'));
    else if (front) front.insertAdjacentElement('afterbegin', chip);
    else if (kicker) kicker.insertAdjacentElement('afterend', chip);
    else if (wreath) wreath.insertAdjacentElement('afterbegin', chip);
    else if (heroCopy) heroCopy.insertAdjacentElement('afterbegin', chip);
    else document.body.insertAdjacentElement('afterbegin', chip);
  }

  /* ── Opening curtain (personal guest links) ─────────────────
       Templates that ship #ivCurtain (sakura-romance) greet a named guest
       with "Dear" + prefix and name, then Open Invitation parts the panels
       onto the cover. classic-elegance has its own in script.js. */
  var curtainShown;   // no initializer: ready() can run before this line
  function initCurtain() {
    var cur = document.getElementById('ivCurtain');
    var g = INV.guest;
    if (!cur || !g) return;
    curtainShown = true;
    var who = esc((g.prefix ? g.prefix + ' ' : '') + g.nameEn);
    var whoKm = esc((g.prefix ? g.prefix + ' ' : '') + (g.nameKm || g.nameEn));
    setBi(document.getElementById('ivCurDear'),
      '<span class="lead">Dear</span><span class="name">' + who + '</span>',
      '<span class="lead">ជូនចំពោះ</span><span class="name">' + whoKm + '</span>');
    var couple = document.getElementById('ivCurCouple');
    if (A && B) {
      setBi(couple, esc(A) + ' &amp; ' + esc(B),
        esc(INV.coupleAKm || A) + ' និង ' + esc(INV.coupleBKm || B));
    } else couple.hidden = true;
    // The panels show the couple's cover photo, blurred, when there is one.
    if (INV.heroImage) cur.style.setProperty('--cur-img', 'url(' + JSON.stringify(INV.heroImage) + ')');
    cur.hidden = false;
    document.documentElement.classList.add('curtain-on');
    window.scrollTo(0, 0);
    document.getElementById('ivCurOpen').addEventListener('click', function () {
      cur.classList.add('opening');
      document.documentElement.classList.remove('curtain-on');
      setTimeout(function () { cur.hidden = true; }, 2000);
    }, { once: true });
  }

  /* ── Guestbook, RSVP, Get in touch, photo viewer ─────────────
       The same behaviour as classic-elegance's own script.js, for templates
       that ship the markup (ids ivWishesSec, ivRsvpSec, ivContactSec,
       ivLightbox). Text that changes with the language carries
       data-en/data-km, which applyLang() swaps. */
  function curLang() { return document.documentElement.lang === 'km' ? 'km' : 'en'; }
  function attr(s) { return esc(s).replace(/"/g, '&quot;'); }
  function kmDigits(n) { return String(n).replace(/\d/g, function (c) { return '០១២៣៤៥៦៧៨៩'[c]; }); }
  // Sets both languages on an element and shows the current one.
  function setBi(el, en, km) {
    el.setAttribute('data-en', en);
    el.setAttribute('data-km', km);
    el.innerHTML = curLang() === 'km' ? km : en;
  }
  function guestFullName() {
    var g = INV.guest;
    return g ? (g.prefix ? g.prefix + ' ' : '') + g.nameEn : '';
  }

  // "6 Nov 2026, 5:18 pm" / "៦ វិច្ឆិកា ២០២៦ · ម៉ោង ១៧:១៨", in the viewer's
  // time zone. D1 stores UTC as "YYYY-MM-DD HH:MM:SS".
  function wishWhen(at) {
    var KM_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
    var d = new Date(String(at || '').replace(' ', 'T') + 'Z');
    if (isNaN(d)) return null;
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return {
      en: d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }),
      km: kmDigits(d.getDate()) + ' ' + KM_MONTHS[d.getMonth()] + ' ' + kmDigits(d.getFullYear()) +
        ' · ម៉ោង ' + kmDigits(pad(d.getHours()) + ':' + pad(d.getMinutes())),
    };
  }

  function initWishWall() {
    var sec = document.getElementById('ivWishesSec');
    if (!sec || !INV.slug) return;
    sec.hidden = false;
    var form = document.getElementById('ivWishForm');
    var wall = document.getElementById('ivWishWall');
    var errEl = document.getElementById('ivWishErr');
    var sendBtn = document.getElementById('ivWishSend');
    var who = form.elements.who;
    // A personal link already knows who's writing.
    if (INV.guest) document.getElementById('ivWishNameField').hidden = true;

    function load() {
      fetch('/api/wishes?slug=' + encodeURIComponent(INV.slug))
        .then(function (r) { return r.json(); })
        .then(function (data) {
          var list = (data && data.wishes) || [];
          if (!list.length) {
            wall.innerHTML = '<p class="wish-empty" data-en="No wishes yet — be the first to write one!" ' +
              'data-km="នៅមិនទាន់មានពរ — សូមក្លាយជាអ្នកដំបូង!">' +
              (curLang() === 'km' ? 'នៅមិនទាន់មានពរ — សូមក្លាយជាអ្នកដំបូង!' : 'No wishes yet — be the first to write one!') + '</p>';
            return;
          }
          wall.innerHTML = list.map(function (w) {
            var t = wishWhen(w.created_at);
            return '<div class="wish-item"><p>' + esc(w.message) + '</p><div class="who">' + esc(w.who) + '</div>' +
              (t ? '<div class="when" data-en="' + attr(t.en) + '" data-km="' + attr(t.km) + '">' +
                esc(curLang() === 'km' ? t.km : t.en) + '</div>' : '') + '</div>';
          }).join('');
        })
        .catch(function () {});
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errEl.hidden = true;
      var name = INV.guest ? guestFullName() : who.value.trim();
      var message = form.elements.message.value.trim();
      if (!name || !message) {
        errEl.textContent = curLang() === 'km' ? 'សូមបញ្ចូលឈ្មោះ និងពាក្យជូនពររបស់អ្នក។' : 'Please add your name and your wish.';
        errEl.hidden = false;
        return;
      }
      sendBtn.disabled = true;
      fetch('/api/wish', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: INV.slug, who: name, message: message }),
      })
        .then(function (r) { if (!r.ok) throw new Error(); })
        .then(function () { form.reset(); load(); })
        .catch(function () {
          // Keep what they wrote so they can try again.
          errEl.textContent = curLang() === 'km'
            ? 'មិនអាចផ្ញើពរបានទេ — សូមព្យាយាមម្ដងទៀត។' : 'Sorry, your wish could not be sent — please try again.';
          errEl.hidden = false;
        })
        .then(function () { sendBtn.disabled = false; });
    });
    load();
  }

  function initRsvpForm() {
    var sec = document.getElementById('ivRsvpSec');
    if (!sec || !INV.slug) return;
    sec.hidden = false;
    var form = document.getElementById('ivRsvpForm');
    var done = document.getElementById('ivRsvpDone');
    var doneLine = document.getElementById('ivRsvpDoneLine');
    var coming = document.getElementById('ivRsvpComing');
    var countEl = document.getElementById('ivRsvpCount');
    var minus = document.getElementById('ivRsvpMinus');
    var plus = document.getElementById('ivRsvpPlus');
    var errEl = document.getElementById('ivRsvpErr');
    var sendBtn = document.getElementById('ivRsvpSend');
    var guest = INV.guest;
    var count = 1, last = null;

    if (INV.rsvpBy) {
      var by = document.getElementById('ivRsvpBy');
      setBi(by, 'Kindly reply by ' + esc(INV.rsvpBy), 'សូមឆ្លើយតបមុន ' + esc(INV.rsvpBy));
      by.hidden = false;
    }
    if (guest) document.getElementById('ivRsvpNameField').hidden = true;

    function setCount(n) {
      count = Math.min(Math.max(n, 1), 20);
      countEl.textContent = count;
      minus.disabled = count <= 1;
      plus.disabled = count >= 20;
    }
    minus.addEventListener('click', function () { setCount(count - 1); });
    plus.addEventListener('click', function () { setCount(count + 1); });
    setCount(1);

    function status() { var c = form.querySelector('input[name=status]:checked'); return c ? c.value : ''; }
    form.addEventListener('change', function (e) {
      if (e.target.name === 'status') coming.hidden = status() !== 'yes';
    });

    var PART_EN = { morning: 'the morning ceremonies', evening: 'the evening reception', both: 'the whole day' };
    var PART_KM = { morning: 'ពិធីពេលព្រឹក', evening: 'ពិធីជប់លៀងពេលល្ងាច', both: 'ពេញមួយថ្ងៃ' };
    function showDone(r) {
      var en, km;
      if (r.status === 'yes') {
        var n = r.partySize || 1;
        en = 'Thank you! We can’t wait to see you — ' + n + (n === 1 ? ' person' : ' people') +
          (r.part ? ', ' + PART_EN[r.part] : '') + '.';
        km = 'សូមអរគុណ! យើងទន្ទឹងរង់ចាំជួបអ្នក — ' + kmDigits(n) + ' នាក់' + (r.part ? ' · ' + PART_KM[r.part] : '') + '។';
      } else if (r.status === 'maybe') {
        en = 'Thank you — please let us know when you’re sure.';
        km = 'សូមអរគុណ — សូមប្រាប់យើងនៅពេលអ្នកប្រាកដ។';
      } else {
        en = 'We’ll miss you — thank you for letting us know.';
        km = 'យើងនឹងនឹកអ្នក — សូមអរគុណដែលបានប្រាប់យើង។';
      }
      setBi(doneLine, esc(en), esc(km));
      form.hidden = true;
      done.hidden = false;
    }
    function fill(r) {
      var st = form.querySelector('input[name=status][value="' + r.status + '"]');
      if (st) st.checked = true;
      coming.hidden = r.status !== 'yes';
      setCount(r.partySize || 1);
      var pt = r.part && form.querySelector('input[name=part][value="' + r.part + '"]');
      if (pt) pt.checked = true;
      form.elements.message.value = r.message || '';
    }
    document.getElementById('ivRsvpChange').addEventListener('click', function () {
      if (last) fill(last);
      done.hidden = true;
      form.hidden = false;
    });

    if (guest) {
      fetch('/api/rsvp?slug=' + encodeURIComponent(INV.slug) + '&g=' + encodeURIComponent(guest.code))
        .then(function (r) { return r.json(); })
        .then(function (d) { if (d && d.rsvp) { last = d.rsvp; showDone(d.rsvp); } })
        .catch(function () {});
    }

    function fail(en, km) { errEl.textContent = curLang() === 'km' ? km : en; errEl.hidden = false; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errEl.hidden = true;
      var st = status();
      if (!st) return fail('Please choose your answer above.', 'សូមជ្រើសរើសចម្លើយខាងលើ។');
      var name = form.elements.name.value.trim();
      if (!guest && !name) return fail('Please enter your name.', 'សូមបញ្ចូលឈ្មោះរបស់អ្នក។');
      var pt = form.querySelector('input[name=part]:checked');
      sendBtn.disabled = true;
      fetch('/api/rsvp', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: INV.slug, status: st, partySize: count, part: pt ? pt.value : null,
          message: form.elements.message.value.trim(), name: name, guestCode: guest ? guest.code : null,
        }),
      })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.ok) throw new Error(); return d; }); })
        .then(function (d) { last = d.rsvp; showDone(d.rsvp); })
        .catch(function () {
          fail('Sorry, your reply could not be sent — please try again.',
            'សូមអភ័យទោស មិនអាចផ្ញើការឆ្លើយតបបានទេ — សូមព្យាយាមម្ដងទៀត។');
        })
        .then(function () { sendBtn.disabled = false; });
    });
  }

  // Functions, not vars: ready() can run before this line is reached, and a
  // var would still be undefined then (see coverArtDefault).
  function iconPhone() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/></svg>'; }
  function iconTelegram() { return '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3l-3.3 15.5c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-4.9L18 6.6c.4-.3-.1-.5-.6-.2L7.4 12.7l-4.8-1.5c-1-.3-1-1 .2-1.5l18.7-7.2c.9-.3 1.6.2 1.3 1.8z"/></svg>'; }
  // hrefs come from the Worker already vetted (tel:/https://t.me only).
  function renderContactCards(items) {
    var sec = document.getElementById('ivContactSec');
    var host = document.getElementById('ivContacts');
    if (!sec || !host) return;
    var cards = (Array.isArray(items) ? items : []).filter(function (c) { return c && String(c.name || '').trim(); });
    sec.hidden = !cards.length;
    host.innerHTML = cards.map(function (c) {
      var name = String(c.name).trim();
      var links =
        (c.phoneHref ? '<a href="' + attr(c.phoneHref) + '" aria-label="Call ' + attr(name) + '">' + iconPhone() + '</a>' : '') +
        (c.telegramHref ? '<a href="' + attr(c.telegramHref) + '" target="_blank" rel="noopener" aria-label="Telegram">' + iconTelegram() + '</a>' : '');
      return '<div class="contact-card"><div class="avatar">' + esc(name.charAt(0).toUpperCase()) + '</div>' +
        '<h3>' + esc(name) + '</h3>' + (c.role ? '<p class="role">' + esc(c.role) + '</p>' : '') +
        (links ? '<div class="contact-links">' + links + '</div>' : '') + '</div>';
    }).join('');
  }

  // Tap a gallery or pre-wedding photo to view it large; ‹ › (or swipe /
  // arrow keys) move within the section that was tapped. The list is read at
  // tap time, since both sections are rebuilt by the editor's live preview.
  function initLightbox() {
    var box = document.getElementById('ivLightbox');
    if (!box) return;
    var img = document.getElementById('ivLbImg');
    var countEl = document.getElementById('ivLbCount');
    var list = [], idx = 0;
    function bgUrl(el) {
      var m = /url\(["']?(.*?)["']?\)/.exec(el.style.backgroundImage || '');
      return m ? m[1] : '';
    }
    function show(i) {
      if (!list.length) return;
      idx = (i + list.length) % list.length;
      img.src = list[idx];
      countEl.textContent = (idx + 1) + ' / ' + list.length;
    }
    function open(urls, i) { list = urls; box.hidden = false; show(i); }
    function close() { box.hidden = true; img.removeAttribute('src'); }

    document.addEventListener('click', function (e) {
      var tile = e.target.closest && e.target.closest('.gallery .grid .ph');
      if (tile && bgUrl(tile)) {
        var tiles = $$('.gallery .grid .ph').filter(function (t) { return bgUrl(t); });
        open(tiles.map(bgUrl), tiles.indexOf(tile));
        return;
      }
      var pw = e.target.closest && e.target.closest('.pw-item img');
      if (pw) {
        var imgs = $$('.pw-item img');
        open(imgs.map(function (x) { return x.src; }), imgs.indexOf(pw));
      }
    });
    document.getElementById('ivLbClose').addEventListener('click', close);
    document.getElementById('ivLbPrev').addEventListener('click', function () { show(idx - 1); });
    document.getElementById('ivLbNext').addEventListener('click', function () { show(idx + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'ArrowLeft') show(idx - 1);
    });
    var x0 = null;
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1));
      x0 = null;
    }, { passive: true });
  }

  /* ── Per-invitation options from the editor ────────────────
       dressCode / dressCodeKm: the couple's own attire line, replacing the
         template's default wording and its colour palette.
       rsvpParts === false: no "Which part will you join?" question (for
         weddings without separate morning and evening events).
       (style.heroDecor === "simple" is applied in applyCustomStyle, so
         the editor preview updates live.) ── */
  function applyInviteOptions() {
    var dress = String(INV.dressCode || '').trim();
    if (dress) {
      var en = esc(dress), km = esc(String(INV.dressCodeKm || '').trim()) || en;
      var custom = document.getElementById('dressCustom');
      if (custom) {
        // classic-elegance: swap the default grid for the one-line version
        var grid = document.getElementById('dressDefault');
        if (grid) grid.style.display = 'none'; // .dress-grid's display:grid beats [hidden]
        custom.hidden = false;
        setBi(document.getElementById('dressNote'), en, km);
      } else {
        var sec = document.querySelector('section.dress');
        if (sec) {
          var h = sec.querySelector('h2'), p = sec.querySelector('p'), sw = sec.querySelector('.swatches');
          if (h) setBi(h, 'Dress code', 'ក្រមស្លៀកពាក់');
          if (p) setBi(p, en, km);
          if (sw) sw.style.display = 'none';
        }
      }
    }

    if (INV.rsvpParts === false) {
      document.querySelectorAll('input[name=part]').forEach(function (inp) {
        var box = inp.closest('.fld, .field');
        if (box) box.style.display = 'none';
        inp.checked = false;
      });
    }
  }

  /* ── Injected RSVP + wishes wall ──────────────────────────── */
  function injectRsvpSection() {
    var sec = document.createElement('section');
    sec.className = 'iv-section';
    sec.id = 'iv-rsvp';
    var guestName = INV.guest ? INV.guest.nameEn : '';
    sec.innerHTML =
      '<div class="reveal">' +
      '<div class="iv-eyebrow">RSVP · សូមបញ្ជាក់ការចូលរួម</div>' +
      '<h2 class="iv-h2">Will you join us?</h2>' +
      '<form class="iv-form" id="ivRsvpForm">' +
      '<label>Your name · ឈ្មោះ<input name="name" required maxlength="120" value="' + esc(guestName) + '"></label>' +
      '<div class="iv-radios">' +
      '<label class="iv-radio"><input type="radio" name="attending" value="yes" checked><span>Joyfully accept · ចូលរួម</span></label>' +
      '<label class="iv-radio"><input type="radio" name="attending" value="no"><span>Regretfully decline · មិនអាចចូលរួម</span></label>' +
      '</div>' +
      '<label>Number of guests · ចំនួនភ្ញៀវ<input name="partySize" type="number" min="1" max="20" value="1"></label>' +
      '<label>A wish for the couple · ពរជូនកូនកំលោះកូនក្រមុំ<textarea name="message" rows="3" maxlength="1000"></textarea></label>' +
      '<button type="submit" class="iv-btn">Send · ផ្ញើ</button>' +
      '<div class="iv-thanks" hidden>Thank you — we can’t wait to celebrate with you! 💌<br><span class="iv-km">អរគុណច្រើន!</span></div>' +
      '</form>' +
      '<div class="iv-wishes-head">Wishes from loved ones · ពរជ័យពីមិត្តភ័ក្តិ</div>' +
      '<div id="ivWishes" class="iv-wishes"></div>' +
      '</div>';

    var footer = $('section.footer');
    if (footer) footer.parentNode.insertBefore(sec, footer);
    else document.body.appendChild(sec);

    var form = document.getElementById('ivRsvpForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var data = new FormData(form);
      var btn = form.querySelector('.iv-btn');
      btn.disabled = true;
      fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: INV.slug,
          guestCode: INV.guest ? INV.guest.code : null,
          name: data.get('name'),
          attending: data.get('attending') === 'yes',
          partySize: data.get('partySize'),
          message: data.get('message'),
        }),
      }).then(function (res) {
        if (!res.ok) throw new Error('rsvp failed');
        Array.prototype.forEach.call(form.elements, function (el) { el.disabled = true; });
        form.querySelector('.iv-thanks').hidden = false;
        loadWishes();
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = 'Try again · សាកម្តងទៀត';
      });
    });

    loadWishes();
  }

  function loadWishes() {
    var wall = document.getElementById('ivWishes');
    if (!wall) return;
    fetch('/api/wishes?slug=' + encodeURIComponent(INV.slug))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var list = (data && data.wishes) || [];
        if (!list.length) {
          wall.innerHTML = '<p class="iv-empty">No wishes yet — be the first! · សូមក្លាយជាអ្នកដំបូង</p>';
          return;
        }
        wall.innerHTML = list.map(function (w) {
          return '<div class="iv-wish"><p>' + esc(w.message) + '</p><div class="iv-who">— ' + esc(w.who) + '</div></div>';
        }).join('');
      })
      .catch(function () { wall.innerHTML = ''; });
  }

  /* ── Background music ──────────────────────────────────────
       Plays by default. Browsers refuse to start audio before the
       visitor has interacted with the page, so we attempt it straight
       away and then retry on the guest's taps until it really plays.
       Templates shipping their own player (classic-elegance) just get
       the couple's track. */
  function injectMusic() {
    if (!INV.musicUrl) return;
    // classic-elegance ships its own player (button + logic in its script.js);
    // it only needs the couple's track in place of its sample file.
    var own = document.getElementById('bgMusic');
    if (own) { own.src = INV.musicUrl; own.preload = 'auto'; return; }

    var audio = document.createElement('audio');
    audio.id = 'ivMusic';
    audio.loop = true;
    audio.preload = 'auto';
    audio.src = INV.musicUrl;
    document.body.appendChild(audio);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'iv-music';
    // Music note when playing, the same note struck through when off.
    var NOTE = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>';
    btn.innerHTML = '<svg class="iv-music-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + NOTE + '</svg>';
    var ico = btn.firstChild;
    // Templates with a language switch (sakura) get the button beside it at
    // the top, where guests look for it; the rest keep it bottom-right.
    var lang = document.getElementById('ivLang');
    if (lang) {
      var bar = document.createElement('div');
      bar.className = 'iv-topbar';
      lang.parentNode.insertBefore(bar, lang);
      btn.classList.add('iv-music-top');
      bar.appendChild(btn);
      bar.appendChild(lang);
    } else {
      document.body.appendChild(btn);
    }

    // `playing` only turns true once sound actually starts. audio.paused is
    // no guide: play() flips it to false at once, while the browser is still
    // deciding — on iPhone a refused attempt then made the next (allowed) tap
    // look like "already playing" and skip, and ♪ pressed in that moment
    // counted as a pause.
    var playing = false;
    function sync() {
      btn.classList.toggle('on', playing);
      btn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
      ico.innerHTML = NOTE + (playing ? '' : '<line x1="3" y1="3" x2="21" y2="21"/>');
    }
    audio.addEventListener('playing', function () { playing = true; sync(); stopListening(); });
    audio.addEventListener('pause', function () { playing = false; sync(); });
    sync();

    // Once a guest turns it off it stays off — no gesture may restart it.
    var mutedByGuest = false;

    function tryPlay() {
      if (mutedByGuest || playing) return;
      var p = audio.play();
      if (p && p.catch) p.catch(function () { /* needs a gesture; retried below */ });
    }

    btn.addEventListener('click', function () {
      if (!playing) { mutedByGuest = false; tryPlay(); }
      else { mutedByGuest = true; audio.pause(); }
    });

    // Only the gestures browsers accept for starting sound — the end of a
    // tap, a click, a key. touchstart/pointerdown/scroll never unlock audio
    // on iPhone, and a refused attempt there just gets in the way.
    var GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
    function stopListening() {
      GESTURES.forEach(function (ev) { window.removeEventListener(ev, onGesture, true); });
    }
    function onGesture() {
      if (mutedByGuest) return stopListening();
      tryPlay();
    }
    GESTURES.forEach(function (ev) {
      window.addEventListener(ev, onGesture, { passive: true, capture: true });
    });

    tryPlay(); // desktop browsers with prior engagement start here
  }

  /* ── KHQR digital gift section (ចំណងដៃ) ─────────────────────
       The couple's own KHQR (uploaded in their editor): money goes
       straight to their account, never through us. Guests can save the
       QR to scan it from their banking app's gallery, and — unless the
       couple turned it off — tell the couple what they sent, which lands
       in the couple's private gift ledger. Amounts are never shown here. */
  function injectGiftSection() {
    if (!INV.khqrImage) return;
    var canReport = INV.giftReport !== false && !/[?&]showcase=1\b/.test(location.search);
    var doneKey = 'iv-gift-' + INV.slug;
    var sec = document.createElement('section');
    sec.className = 'iv-section iv-gift';
    sec.id = 'iv-gift';
    var guestName = guestFullName();
    sec.innerHTML =
      '<div class="reveal">' +
      '<div class="iv-eyebrow">' + (ENGAGED ? 'Engagement gift · កាដូ' : 'Wedding gift · ចំណងដៃ') + '</div>' +
      '<h2 class="iv-h2">Send a gift with KHQR</h2>' +
      '<p class="iv-note">Your presence is the greatest gift. If you wish to send a token of love, scan with any banking app.<br><span class="iv-km">វត្តមានរបស់អ្នកគឺជាកាដូដ៏ធំបំផុត។ បើចង់ចងដៃ សូមស្កេន KHQR ខាងក្រោម។</span></p>' +
      '<img class="iv-khqr" src="' + attr(INV.khqrImage) + '" alt="KHQR code" loading="lazy">' +
      (INV.khqrName ? '<div class="iv-khqr-name">' + esc(INV.khqrName) + '</div>' : '') +
      '<div class="iv-gift-actions">' +
      '<a class="iv-gift-link" href="' + attr(INV.khqrImage) + '" download="khqr.jpg">Save QR · រក្សាទុក QR</a>' +
      '</div>' +
      '<p class="iv-gift-tip">On this phone? Save the QR, then in your banking app choose <b>Scan → Upload from gallery</b>.' +
      '<br><span class="iv-km">ប្រើទូរស័ព្ទនេះ? រក្សាទុក QR រួចក្នុងកម្មវិធីធនាគារ ជ្រើស ស្កេន → ពីវិចិត្រសាល។</span></p>' +
      (canReport ?
        '<button type="button" class="iv-btn iv-gift-open" id="ivGiftOpen">I’ve sent a gift · ខ្ញុំបានផ្ញើចំណងដៃ</button>' +
        '<form class="iv-form iv-gift-form" id="ivGiftForm" hidden>' +
        '<p class="iv-gift-why">Let the couple know, so they can thank you. Only they will see this.' +
        '<br><span class="iv-km">ជម្រាបដល់គូស្វាមីភរិយា ដើម្បីពួកគេអាចថ្លែងអំណរគុណ។ មានតែពួកគេទេដែលមើលឃើញ។</span></p>' +
        (guestName
          ? '<div class="iv-gift-from">From · ពី <b>' + esc(guestName) + '</b></div>'
          : '<label>Your name · ឈ្មោះ<input name="name" required maxlength="120" autocomplete="name"></label>') +
        '<div class="iv-gift-amt"><label>Amount · ចំនួន<input name="amount" required inputmode="decimal" placeholder="50"></label>' +
        '<label>Currency · រូបិយប័ណ្ណ<select name="currency"><option value="USD">USD $</option><option value="KHR">KHR ៛</option></select></label></div>' +
        '<label>Note (optional) · កំណត់ចំណាំ<input name="note" maxlength="500" placeholder="e.g. from the Sok family"></label>' +
        '<button type="submit" class="iv-btn">Send · ផ្ញើ</button>' +
        '<div class="iv-gift-err" hidden></div>' +
        '</form>' +
        '<div class="iv-thanks iv-gift-thanks" id="ivGiftThanks" hidden>Thank you for your kind gift — the couple has been told. 🎁' +
        '<br><span class="iv-km">អរគុណសម្រាប់ចំណងដៃ — យើងបានជម្រាបដល់គូស្វាមីភរិយាហើយ។</span></div>'
        : '') +
      '</div>';
    var anchor = document.getElementById('iv-rsvp') || $('section.footer');
    if (anchor) anchor.parentNode.insertBefore(sec, anchor);
    else document.body.appendChild(sec);
    if (!canReport) return;

    var openBtn = document.getElementById('ivGiftOpen');
    var form = document.getElementById('ivGiftForm');
    var thanks = document.getElementById('ivGiftThanks');
    var errEl = form.querySelector('.iv-gift-err');
    var sent = false;
    try { sent = localStorage.getItem(doneKey) === '1'; } catch (e) { /* private mode */ }
    if (sent) { openBtn.hidden = true; thanks.hidden = false; }

    openBtn.addEventListener('click', function () {
      openBtn.hidden = true;
      form.hidden = false;
      form.querySelector('input').focus();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      errEl.hidden = true;
      fetch('/api/gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: INV.slug,
          guestCode: INV.guest ? INV.guest.code : null,
          name: form.elements.namedItem('name') ? form.elements.namedItem('name').value : '',
          amount: form.amount.value,
          currency: form.currency.value,
          note: form.note.value,
        }),
      })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.ok) throw new Error(d.error || ''); }); })
        .then(function () {
          form.hidden = true;
          thanks.hidden = false;
          try { localStorage.setItem(doneKey, '1'); } catch (e2) { /* private mode */ }
        })
        .catch(function (err) {
          errEl.textContent = (err && err.message) || 'Could not send — please try again. · សូមព្យាយាមម្តងទៀត';
          errEl.hidden = false;
        })
        .then(function () { btn.disabled = false; });
    });
  }

  /* ── Visit count — the very last line of the invitation ────
       The Worker injects INV.views already including the visit being
       served, so the guest sees themselves counted rather than a number
       that looks one behind. Appended after the action bar so it sits at
       the foot of the couple's own footer, above the Weditation mark. */
  function injectViewCount() {
    var n = INV.views;
    if (typeof n !== 'number' || n < 1) return;
    var host = $('section.footer .inner') || $('section.footer .reveal') || $('section.footer');
    if (!host) return;

    var el = document.createElement('div');
    el.className = 'iv-views';
    el.innerHTML =
      'Viewed ' + esc(String(n)) + (n === 1 ? ' time' : ' times') +
      '<br><span class="iv-km">បានចូលមើល ' + esc(String(n)) + ' ដង</span>';
    host.appendChild(el);
  }

  /* ── Calendar + share actions in the footer ───────────────── */
  function injectActionBar() {
    // classic-elegance closes with a plain <footer> (the Weditation credit is
    // a separate footer.wd-credit); the chips go before its closing line.
    var classicFoot = isClassic && $('footer:not(.wd-credit)');
    var host = classicFoot || $('section.footer .inner') || $('section.footer .reveal') || $('section.footer');
    if (!host) return;

    // data-en/data-km so the language switch relabels them; start in the
    // language already showing.
    var km = document.body.classList.contains('km');
    function chip(id, en, kmText) {
      return '<a class="iv-chip" id="' + id + '" href="#" data-en="' + en + '" data-km="' + kmText + '">' +
        (km ? kmText : en) + '</a>';
    }
    var bar = document.createElement('div');
    bar.className = 'iv-actions';
    bar.innerHTML =
      chip('ivCal', '📅 Add to calendar', '📅 បញ្ចូលក្នុងប្រតិទិន') +
      chip('ivShare', '📤 Share', '📤 ចែករំលែក');
    var credit = classicFoot && classicFoot.querySelector('.credit');
    if (credit) host.insertBefore(bar, credit);
    else host.appendChild(bar);

    document.getElementById('ivCal').addEventListener('click', function (e) {
      e.preventDefault();
      var g = googleCalUrl();
      if (g) window.open(g, '_blank', 'noopener');
    });

    document.getElementById('ivShare').addEventListener('click', function (e) {
      e.preventDefault();
      var shareUrl = location.origin + '/i/' + INV.slug + '/';
      var text = both ? EVENT_EN + ' invitation — ' + both : EVENT_EN + ' invitation';
      if (navigator.share) {
        navigator.share({ title: text, url: shareUrl }).catch(function () {});
      } else {
        window.open('https://t.me/share/url?url=' + encodeURIComponent(shareUrl) +
          '&text=' + encodeURIComponent(text), '_blank', 'noopener');
      }
    });
  }

  function googleCalUrl() {
    if (!INV.dateISO) return null;
    var start = new Date(INV.dateISO);
    if (isNaN(start)) return null;
    var end = new Date(start.getTime() + 6 * 3600 * 1000);
    function fmt(d) {
      return d.toISOString().replace(/[-:]|\.\d{3}/g, '');
    }
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      '&text=' + encodeURIComponent((both ? both + ' — ' : '') + EVENT_EN) +
      '&dates=' + fmt(start) + '/' + fmt(end) +
      '&location=' + encodeURIComponent([INV.venueName, INV.venueAddress].filter(Boolean).join(', ')) +
      '&details=' + encodeURIComponent(location.origin + '/i/' + INV.slug + '/');
  }

  // Footer "RSVP by …" buttons scroll to the injected form.
  function pointRsvpLinks() {
    var target = document.getElementById('iv-rsvp') || document.getElementById('rsvp');
    if (!target) return;
    $$('.footer .rsvp, a[href="#rsvp"]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ── Styles for injected UI (inherits each template's palette
        through its CSS variables, with neutral fallbacks) ────── */
  function injectStyles() {
    var css =
      // Reshaped gallery tiles vary in row span, which leaves holes under the
      // default sparse flow; dense back-fills them. Scoped to galleries we
      // actually reshaped, so a template's own sample grid is left alone.
      '.gallery .grid.iv-shaped{grid-auto-flow:dense;}' +
      // Couple's cartoon in an illustrated cover: same footprint as the SVG
      // it replaces, standing on the hills (bottom-anchored), never wider
      // than the layer or taller than half the cover.
      '.l-couple .iv-cover-art{display:block;width:100%;max-height:52svh;object-fit:contain;' +
      'object-position:center bottom;filter:drop-shadow(0 10px 18px rgba(214,120,160,.25));}' +
      '.iv-cap{font-size:12.5px;line-height:1.6;color:var(--sub,#888);}' +
      '.iv-music{position:fixed;right:16px;bottom:16px;z-index:60;width:46px;height:46px;border-radius:50%;' +
      'display:flex;align-items:center;justify-content:center;cursor:pointer;' +
      'background:var(--page,#fff);color:var(--deep,#8a7f6a);border:1px solid var(--line,#e3ddd2);' +
      'box-shadow:0 8px 22px rgba(0,0,0,.18);transition:transform .2s ease;}' +
      '.iv-music:hover{transform:scale(1.06);}' +
      '.iv-music .iv-music-ico{width:19px;height:19px;}' +
      // Beside the language switch: one fixed bar holds both, so the music
      // button never overlaps the (variable-width) ខ្មែរ/English pill.
      '.iv-topbar{position:fixed;top:16px;right:max(16px,calc(50% - 240px + 16px));z-index:60;' +
      'display:flex;gap:8px;align-items:center;}' +
      '.iv-topbar .iv-lang{position:static;}' +
      '.iv-music.iv-music-top{position:static;width:38px;height:38px;' +
      'background:rgba(255,250,252,.85);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);' +
      'border:1px solid rgba(233,143,176,.55);box-shadow:0 6px 18px rgba(197,107,140,.18);color:var(--deep,#8a7f6a);}' +
      '.iv-music.iv-music-top .iv-music-ico{width:17px;height:17px;}' +
      '.iv-music.iv-music-top.on{background:var(--deep,#8a7f6a);color:#fff;}' +
      '.iv-music.on{background:var(--deep,#8a7f6a);color:var(--page,#fff);}' +
      '.iv-music.on .iv-music-ico{animation:ivPulse 1.6s ease-in-out infinite;}' +
      '@keyframes ivPulse{0%,100%{opacity:1;}50%{opacity:.45;}}' +
      // Paragraph spacing for the couple's longer story text.
      '.iv-story-p{display:block;}' +
      '.iv-story-p + .iv-story-p{margin-top:1em;}' +
      // Khmer runs ~30% larger than Latin at a given size and needs more line
      // height; scale the schedule's Khmer cells down so rows stay one line.
      // Khmer stacks vowels above and subscript consonants below the baseline,
      // so it needs noticeably more leading than Latin and goes illegible at
      // small sizes far sooner. The time column is the sore point: templates
      // pin it to ~74px for "10:30 AM", which a Khmer time like
      // "ម៉ោង ៧:០០ ព្រឹក" overflows and wraps mid-phrase — so widen it for
      // Khmer rows only, and leave Latin schedules exactly as they were.
      '.schedule .row .t.iv-km{font-size:18px;line-height:1.75;}' +
      '.schedule .row .d.iv-km{font-size:13px;line-height:1.9;}' +
      '.schedule .row .time.iv-km{width:96px;font-size:13px;line-height:1.75;}' +
      '.iv-greet{margin:18px auto 0;display:flex;flex-direction:column;gap:2px;align-items:center;' +
      'font-size:15px;letter-spacing:.06em;color:var(--ink,#333);}' +
      '.iv-greet-name{font-size:44px;line-height:1.3;white-space:nowrap;}' +
      // The guest-list prefix (លោក, Mr. …) sits smaller before the name.
      '.iv-greet-prefix{font-size:.6em;}' +
      '.iv-greet .iv-km{font-family:"Noto Sans Khmer","Jost",sans-serif;}' +
      '.iv-km{font-family:"Noto Sans Khmer",sans-serif;}' +
      '.iv-section{background:var(--section,#f6f3ee);padding:62px 28px;text-align:center;position:relative;}' +
      '.iv-gift{background:var(--page,#fff);}' +
      '.iv-eyebrow{letter-spacing:.34em;font-size:11px;text-transform:uppercase;color:var(--deep,#8a7f6a);margin-bottom:14px;}' +
      '.iv-h2{font-family:"Cormorant Garamond",serif;font-weight:500;font-size:32px;color:var(--ink,#333);margin:0 0 22px;}' +
      '.iv-form{max-width:340px;margin:0 auto;text-align:left;display:flex;flex-direction:column;gap:14px;}' +
      '.iv-form label{display:flex;flex-direction:column;gap:6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--sub,#888);}' +
      '.iv-form input,.iv-form textarea{font-family:inherit;font-size:15px;color:var(--ink,#333);background:var(--page,#fff);' +
      'border:1px solid var(--line,#ddd);border-radius:10px;padding:11px 13px;outline:none;}' +
      '.iv-form input:focus,.iv-form textarea:focus{border-color:var(--deep,#8a7f6a);}' +
      '.iv-radios{display:flex;flex-direction:column;gap:8px;}' +
      '.iv-radio{flex-direction:row!important;align-items:center;text-transform:none!important;letter-spacing:0!important;' +
      'font-size:14px!important;color:var(--ink,#333)!important;gap:9px!important;border:1px solid var(--line,#ddd);' +
      'border-radius:10px;padding:11px 13px;cursor:pointer;background:var(--page,#fff);}' +
      '.iv-radio input{accent-color:var(--deep,#8a7f6a);}' +
      '.iv-btn{margin-top:4px;cursor:pointer;font-family:inherit;letter-spacing:.16em;font-size:12px;text-transform:uppercase;' +
      'color:var(--ondark,#fff);background:var(--deep,#8a7f6a);border:0;border-radius:100px;padding:14px 26px;}' +
      '.iv-btn:disabled{opacity:.6;cursor:default;}' +
      '.iv-thanks{text-align:center;font-size:15px;line-height:1.7;color:var(--ink,#333);padding:8px 0;}' +
      '.iv-wishes-head{margin:44px 0 16px;letter-spacing:.2em;font-size:11px;text-transform:uppercase;color:var(--sub,#888);}' +
      '.iv-wishes{max-width:360px;margin:0 auto;display:flex;flex-direction:column;gap:10px;text-align:left;}' +
      '.iv-wish{background:var(--page,#fff);border:1px solid var(--line,#ddd);border-radius:12px;padding:13px 16px;}' +
      '.iv-wish p{margin:0 0 6px;font-size:14px;line-height:1.6;color:var(--ink,#333);}' +
      '.iv-who{font-size:12px;color:var(--sub,#888);}' +
      '.iv-empty{font-size:13px;color:var(--sub,#888);font-style:italic;}' +
      '.iv-note{max-width:300px;margin:0 auto 22px;font-weight:300;font-size:14px;line-height:1.75;color:var(--sub,#888);}' +
      '.iv-khqr{width:210px;max-width:70%;border-radius:14px;box-shadow:0 16px 40px rgba(0,0,0,.12);}' +
      '.iv-khqr-name{margin-top:12px;letter-spacing:.12em;font-size:12px;text-transform:uppercase;color:var(--ink,#333);}' +
      '.iv-gift-actions{margin-top:16px;}' +
      '.iv-gift-link{display:inline-block;font-size:12px;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;' +
      'color:var(--deep,#8a7f6a);border:1px solid var(--deep,#8a7f6a);border-radius:100px;padding:9px 18px;}' +
      '.iv-gift-tip{max-width:300px;margin:14px auto 22px;font-size:12px;line-height:1.7;color:var(--sub,#888);}' +
      '.iv-gift-why{margin:0;font-size:13px;line-height:1.7;color:var(--sub,#888);text-align:center;}' +
      '.iv-gift-from{font-size:14px;color:var(--ink,#333);text-align:center;}' +
      '.iv-gift-amt{display:flex;gap:10px;}' +
      '.iv-gift-amt label:first-child{flex:1;}' +
      '.iv-form select{font-family:inherit;font-size:15px;color:var(--ink,#333);background:var(--page,#fff);' +
      'border:1px solid var(--line,#ddd);border-radius:10px;padding:11px 10px;}' +
      '.iv-gift-err{font-size:13px;color:#b4483c;text-align:center;}' +
      '.iv-actions{display:flex;justify-content:center;gap:10px;margin-top:22px;flex-wrap:wrap;}' +
      '.iv-views{margin-top:26px;text-align:center;letter-spacing:.16em;font-size:10px;text-transform:uppercase;' +
      'color:var(--ondark,#fff);opacity:.55;line-height:2;}' +
      '.iv-views .iv-km{letter-spacing:.02em;text-transform:none;font-size:11px;}' +
      '.iv-chip{letter-spacing:.1em;font-size:11px;text-transform:uppercase;text-decoration:none;' +
      'color:var(--ondark,#fff);border:1px solid var(--ondark,#fff);border-radius:100px;padding:10px 18px;opacity:.92;}';
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    // Khmer glyph support for the injected bilingual labels.
    var font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Khmer:wght@300;400&display=swap';
    document.head.appendChild(font);
  }
})();
