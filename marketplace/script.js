/* Social pages: paste each page's full URL here. Icons with an empty URL
   stay hidden, so nothing broken shows before the page exists. */
const SOCIAL = {
  facebook: "https://www.facebook.com/profile.php?id=61597015568480",
  tiktok: "https://www.tiktok.com/@weditation.love",
  instagram: "",  // e.g. "https://www.instagram.com/weditation"
};

const UI_TEXT = {
  preview: { en: "Preview", km: "មើលសាកល្បង" },
  contact: { en: "Contact us", km: "ទាក់ទងមកយើង" },
  order: { en: "Order this design", km: "កុម្ម៉ង់គំរូនេះ" },
  orderShort: { en: "Order now", km: "កុម្ម៉ង់ឥឡូវ" },
  ask: { en: "Questions? Chat with us on Telegram", km: "មានសំណួរ? ជជែកជាមួយយើងតាម Telegram" },
  fullscreen: { en: "Open full screen", km: "បើកពេញអេក្រង់" },
  tapHint: { en: "Scroll and tap — it works like the real invitation", km: "អូស និងចុច — ដូចធៀបពិតៗ" },
  close: { en: "Close", km: "បិទ" },
  redirecting: { en: "Redirecting…", km: "កំពុងបញ្ជូន..." },
  checkoutError: {
    en: "Sorry, checkout couldn't start. Please try again or email us.",
    km: "សូមអភ័យទោស ការទូទាត់មិនអាចចាប់ផ្តើមបានទេ។ សូមព្យាយាមម្តងទៀត ឬផ្ញើអ៊ីមែលមកយើង។",
  },
  noResults: {
    en: "No templates match your search.",
    km: "គ្មានគំរូត្រូវនឹងការស្វែងរករបស់អ្នកទេ។",
  },
};

let currentLang = localStorage.getItem("lang") || "en";
let allTemplates = [];
let activeTag = "all";
let searchTerm = "";
// "wedding" | "engagement": same designs, the engagement wording swapped in
// by the Worker (?event=engagement on previews, eventType at checkout).
let eventMode = "wedding";
const withEvent = (url) =>
  eventMode === "wedding" ? url : `${url}${url.includes("?") ? "&" : "?"}event=${eventMode}`;
const orderUrl = (tpl) =>
  `/checkout.html?template=${encodeURIComponent(tpl.id)}&plan=premium` +
  (eventMode === "wedding" ? "" : `&event=${eventMode}`);
const PAGE_SIZE = 6;
let currentPage = 1;

function t(key) {
  return UI_TEXT[key][currentLang];
}

function matchesFilter(tpl) {
  const tagOk = activeTag === "all" || (tpl.tags || []).includes(activeTag);
  const term = searchTerm.trim().toLowerCase();
  const textOk =
    !term ||
    tpl.name.toLowerCase().includes(term) ||
    tpl.description.toLowerCase().includes(term);
  return tagOk && textOk;
}

function renderCatalog() {
  const catalog = document.getElementById("catalog");
  const resultCount = document.getElementById("resultCount");
  const visible = allTemplates.filter(matchesFilter);

  resultCount.textContent =
    currentLang === "km"
      ? `${visible.length} នៃ ${allTemplates.length}`
      : `${visible.length} of ${allTemplates.length}`;

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  currentPage = Math.min(Math.max(1, currentPage), pages);
  renderPager(pages);

  if (visible.length === 0) {
    catalog.innerHTML = `<p class="no-results">${t("noResults")}</p>`;
    return;
  }

  catalog.innerHTML = "";
  // Only this page's cards; the preview popup still steps through every
  // matching template, so Next can go past the end of the page.
  visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).forEach((tpl) => {
    const card = document.createElement("article");
    card.className = "card";
    card.style.setProperty("--tpl", tpl.accent || "#b98b98");
    // "khmer-classic" is a filter category only; the card already shows "khmer".
    const tags = (tpl.tags || []).filter((tag) => tag !== "khmer-classic").slice(0, 3).map((tag) => `<span class="tag">${esc(tag)}</span>`).join("");
    card.innerHTML = `
      <button class="card-stage" type="button" aria-label="${t("preview")}: ${esc(tpl.name)}">
        <span class="phone"><span class="phone-screen" data-src="${esc(withEvent(tpl.previewUrl))}"></span></span>
      </button>
      <div class="card-body">
        <h2>${esc(tpl.name)}</h2>
        <div class="tags">${tags}</div>
        <div class="card-actions">
          <button class="preview-btn" type="button">${t("preview")}</button>
          <a class="buy-btn" href="${esc(orderUrl(tpl))}">${t("orderShort")}</a>
        </div>
      </div>
    `;
    const open = () => openPreview(allTemplates.indexOf(tpl), visible);
    card.querySelector(".card-stage").addEventListener("click", open);
    card.querySelector(".preview-btn").addEventListener("click", open);
    catalog.appendChild(card);
    thumbObserver.observe(card.querySelector(".phone-screen"));
  });
}

/* ---- Pagination: 6 templates per page ---- */
function renderPager(pages) {
  const pager = document.getElementById("pager");
  if (!pager) return;
  pager.hidden = pages < 2;
  if (pages < 2) { pager.innerHTML = ""; return; }
  const km = currentLang === "km";
  let html = `<button class="pager-btn pager-step" type="button" data-page="${currentPage - 1}" ${currentPage === 1 ? "disabled" : ""} aria-label="${km ? "មុន" : "Previous page"}">‹ <span>${km ? "មុន" : "Prev"}</span></button>`;
  for (let p = 1; p <= pages; p++) {
    html += `<button class="pager-btn${p === currentPage ? " is-current" : ""}" type="button" data-page="${p}" ${p === currentPage ? 'aria-current="page"' : ""}>${p}</button>`;
  }
  html += `<button class="pager-btn pager-step" type="button" data-page="${currentPage + 1}" ${currentPage === pages ? "disabled" : ""} aria-label="${km ? "បន្ទាប់" : "Next page"}"><span>${km ? "បន្ទាប់" : "Next"}</span> ›</button>`;
  pager.innerHTML = html;
}

function goToPage(page) {
  currentPage = page;
  renderCatalog();
  const section = document.getElementById("templates");
  if (section && section.getBoundingClientRect().top < 0) section.scrollIntoView({ behavior: "smooth" });
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/* ---- Live mini previews ----
   Each card shows the template's real cover in a phone. The iframe renders at
   a phone's size (390px wide) and is scaled down to fit, and is only created
   when the card comes near the screen, so the page doesn't load 16 pages at once. */
const PHONE_W = 390;
const PHONE_H = 780;

function fitScreen(screen) {
  const w = screen.clientWidth;
  if (w) screen.style.setProperty("--scale", (w / PHONE_W).toFixed(4));
}
const screenResize = new ResizeObserver((entries) => entries.forEach((e) => fitScreen(e.target)));

const thumbObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const screen = entry.target;
    thumbObserver.unobserve(screen);
    const frame = document.createElement("iframe");
    frame.src = screen.dataset.src;
    frame.title = "";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("scrolling", "no");
    frame.addEventListener("load", () => {
      screen.classList.add("loaded");
      // Many covers wait for a first tap before their lettering animates in;
      // give the thumbnail that tap so it shows the finished cover.
      try {
        ["pointerdown", "click"].forEach((type) => frame.contentWindow.dispatchEvent(new Event(type)));
      } catch (e) { /* not same-origin — leave it as it is */ }
    });
    screen.appendChild(frame);
    fitScreen(screen);
    screenResize.observe(screen);
  });
}, { rootMargin: "300px 0px" });

/* ---- Full-size preview in a popup ---- */
let previewList = [];
let previewIndex = 0;

function buildPreviewModal() {
  const modal = document.createElement("div");
  modal.className = "pv-modal";
  modal.id = "pvModal";
  modal.hidden = true;
  modal.innerHTML = `
    <div class="pv-backdrop" data-close></div>
    <div class="pv-dialog" role="dialog" aria-modal="true" aria-labelledby="pvName">
      <button class="pv-close" type="button" data-close aria-label="Close">✕</button>
      <button class="pv-nav pv-prev" type="button" aria-label="Previous">‹</button>
      <div class="pv-device"><iframe id="pvFrame" title="Template preview"></iframe></div>
      <button class="pv-nav pv-next" type="button" aria-label="Next">›</button>
      <aside class="pv-info">
        <p class="pv-count" id="pvCount"></p>
        <h2 id="pvName"></h2>
        <p class="pv-price" id="pvPrice"></p>
        <p class="pv-desc" id="pvDesc"></p>
        <p class="pv-hint" id="pvHint"></p>
        <div class="pv-actions">
          <a class="buy-btn" id="pvOrder" href="/checkout.html"></a>
          <a class="preview-btn" id="pvFull" target="_blank" rel="noopener"></a>
          <a class="pv-ask" id="pvContact" href="https://t.me/weditation_support" target="_blank" rel="noopener"></a>
        </div>
      </aside>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closePreview(); });
  modal.querySelector(".pv-prev").addEventListener("click", () => stepPreview(-1));
  modal.querySelector(".pv-next").addEventListener("click", () => stepPreview(1));
  document.addEventListener("keydown", (e) => {
    if (modal.hidden) return;
    if (e.key === "Escape") closePreview();
    if (e.key === "ArrowLeft") stepPreview(-1);
    if (e.key === "ArrowRight") stepPreview(1);
  });
  return modal;
}

function showPreview() {
  const tpl = previewList[previewIndex];
  const modal = document.getElementById("pvModal") || buildPreviewModal();
  const desc = currentLang === "km" ? tpl.descriptionKm || tpl.description : tpl.description;
  document.getElementById("pvFrame").src = withEvent(tpl.previewUrl);
  document.getElementById("pvName").textContent = tpl.name;
  document.getElementById("pvPrice").textContent = planPrices();
  document.getElementById("pvDesc").textContent = desc;
  document.getElementById("pvHint").textContent = t("tapHint");
  document.getElementById("pvCount").textContent = `${previewIndex + 1} / ${previewList.length}`;
  // Self-checkout with Premium preselected (Essential is one tap away there);
  // Telegram stays for questions and the done-for-you Super Premium.
  const order = document.getElementById("pvOrder");
  order.href = orderUrl(tpl);
  order.textContent = t("order");
  document.getElementById("pvContact").textContent = t("ask");
  const full = document.getElementById("pvFull");
  full.href = withEvent(tpl.previewUrl);
  full.textContent = t("fullscreen");
  modal.querySelector(".pv-close").setAttribute("aria-label", t("close"));
  modal.style.setProperty("--tpl", tpl.accent || "#b98b98");
  modal.querySelectorAll(".pv-nav").forEach((b) => { b.hidden = previewList.length < 2; });
  if (modal.hidden) {
    modal.hidden = false;
    document.documentElement.classList.add("pv-open");
    modal.querySelector(".pv-close").focus();
  }
}

// The popup's price line comes from the Pricing section, so it stays in step.
function planPrices() {
  const price = (plan) => (document.querySelector(`[data-plan-price="${plan}"]`) || {}).textContent || "";
  return `Essential ${price("essential")} · Premium ${price("premium")} · Super Premium ${price("super")}`;
}

function openPreview(index, list) {
  previewList = list;
  previewIndex = Math.max(0, list.indexOf(allTemplates[index]));
  showPreview();
}

function stepPreview(dir) {
  previewIndex = (previewIndex + dir + previewList.length) % previewList.length;
  showPreview();
}

function closePreview() {
  const modal = document.getElementById("pvModal");
  if (!modal) return;
  modal.hidden = true;
  document.getElementById("pvFrame").src = "about:blank"; // stop its music and motion
  document.documentElement.classList.remove("pv-open");
}

/* ---- "See it in action" feature slideshow ----
   Tabs + arrows + swipe; plays itself every few seconds while on screen and
   pauses while the visitor hovers or touches it. */
function setupTour() {
  const box = document.getElementById("tourBox");
  if (!box) return;
  const tabs = [...box.querySelectorAll(".tour-tab")];
  const slides = [...box.querySelectorAll(".tour-slide")];
  const DURATION = 6000;
  let index = 0;
  let timer = null;
  let visible = false;
  let paused = false;

  function show(i) {
    index = (i + slides.length) % slides.length;
    slides.forEach((s, n) => s.classList.toggle("is-active", n === index));
    tabs.forEach((t, n) => {
      t.classList.toggle("is-active", n === index);
      t.setAttribute("aria-selected", String(n === index));
    });
    // keep the active tab in view when the tab row scrolls on phones
    const tab = tabs[index];
    const row = tab.parentElement;
    row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
    restart();
  }

  function restart() {
    clearTimeout(timer);
    // restart the progress bar animation on the active tab
    box.classList.remove("tour-playing");
    void box.offsetWidth;
    if (!visible || paused) return;
    box.classList.add("tour-playing");
    box.style.setProperty("--tour-ms", DURATION + "ms");
    timer = setTimeout(() => show(index + 1), DURATION);
  }

  tabs.forEach((t, n) => t.addEventListener("click", () => show(n)));
  box.querySelectorAll("[data-step]").forEach((b) =>
    b.addEventListener("click", () => show(index + Number(b.dataset.step))));

  box.addEventListener("mouseenter", () => { paused = true; restart(); });
  box.addEventListener("mouseleave", () => { paused = false; restart(); });

  let startX = null;
  box.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; paused = true; restart(); }, { passive: true });
  box.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - (startX ?? 0);
    paused = false;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1)); else restart();
    startX = null;
  }, { passive: true });

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    restart();
  }, { threshold: 0.35 }).observe(box);
}

/* ---- Past invitations ----
   Listed in /showcase.json. Each entry:
   { "couple": "A & B", "coupleKm": "…", "date": "2026-11-23", "place": "Pursat",
     "placeKm": "…", "template": "angkor-royal", "url": "/i/slug",
     "image": "/assets/past/slug.jpg" (optional — a screenshot instead of the live page) }
   The section and its menu link stay hidden while the list is empty. */
let pastItems = [];

async function loadPast() {
  try {
    pastItems = await fetch("/showcase.json").then((r) => (r.ok ? r.json() : []));
  } catch (e) {
    pastItems = [];
  }
  renderPast();
}

function renderPast() {
  const section = document.getElementById("past");
  const grid = document.getElementById("pastGrid");
  if (!section || !grid) return;
  const has = Array.isArray(pastItems) && pastItems.length > 0;
  section.hidden = !has;
  document.querySelectorAll('[data-nav="past"]').forEach((a) => { a.hidden = !has; });
  if (!has) return;

  const km = currentLang === "km";
  grid.innerHTML = "";
  pastItems.forEach((item) => {
    const tpl = allTemplates.find((t) => t.id === item.template);
    const when = item.date
      ? new Date(item.date + "T12:00:00").toLocaleDateString(km ? "km-KH" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
      : "";
    const place = (km && item.placeKm) || item.place || "";
    const sep = item.url.includes("?") ? "&" : "?";
    const card = document.createElement("a");
    card.className = "past-card";
    card.href = item.url;
    card.target = "_blank";
    card.rel = "noopener";
    card.style.setProperty("--tpl", (tpl && tpl.accent) || "#b98b98");
    card.innerHTML = `
      <span class="past-stage">
        <span class="phone"><span class="phone-screen${item.image ? " loaded" : ""}" ${item.image ? "" : `data-src="${esc(item.url + sep + "showcase=1")}"`}>
          ${item.image ? `<img src="${esc(item.image)}" alt="" loading="lazy">` : ""}
        </span></span>
      </span>
      <span class="past-body">
        <strong class="past-names">${esc((km && item.coupleKm) || item.couple)}</strong>
        <span class="past-meta">${esc([when, place].filter(Boolean).join(" · "))}</span>
        ${tpl ? `<span class="past-tpl">${esc(tpl.name)}</span>` : ""}
        <span class="past-link">${km ? "មើលធៀប" : "View invitation"} →</span>
      </span>`;
    grid.appendChild(card);
    if (!item.image) thumbObserver.observe(card.querySelector(".phone-screen"));
  });
}

async function loadCatalog() {
  allTemplates = await fetch("/templates.json").then((res) => res.json());
  renderCatalog();
  loadPast();

}

function setupSearchAndChips() {
  document.getElementById("templateSearch").addEventListener("input", (event) => {
    searchTerm = event.target.value;
    currentPage = 1;
    renderCatalog();
  });

  document.getElementById("eventToggle").addEventListener("click", (event) => {
    const btn = event.target.closest(".event-btn");
    if (!btn || btn.dataset.event === eventMode) return;
    eventMode = btn.dataset.event;
    document.querySelectorAll(".event-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderCatalog();
  });

  document.getElementById("chipsRow").addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeTag = chip.dataset.tag;
    currentPage = 1;
    renderCatalog();
  });

  document.getElementById("pager").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-page]");
    if (btn && !btn.disabled) goToPage(Number(btn.dataset.page));
  });

  // Footer "Invitation Types" links jump to the templates, filtered by that tag.
  document.querySelectorAll("[data-filter]").forEach((link) => {
    link.addEventListener("click", () => {
      activeTag = link.dataset.filter;
      currentPage = 1;
      document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.tag === activeTag));
      renderCatalog();
    });
  });
  const year = document.getElementById("ftYear");
  if (year) year.textContent = new Date().getFullYear();
}

function setupNavHighlight() {
  const navLinks = document.querySelectorAll(".nav-link");
  const sections = ["home", "past", "tour", "pricing", "templates", "features", "reviews", "compare"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          link.classList.toggle("active", link.dataset.nav === entry.target.id);
        });
      });
    },
    { rootMargin: "-40% 0px -50% 0px" }
  );

  sections.forEach((section) => io.observe(section));
}

function applyStaticTranslations() {
  document.documentElement.lang = currentLang;
  document.body.classList.toggle("km", currentLang === "km");

  document.querySelectorAll("[data-en]").forEach((el) => {
    const value = el.getAttribute(`data-${currentLang}`);
    if (value !== null) el.innerHTML = value;
  });

  document.querySelectorAll("[data-en-placeholder]").forEach((el) => {
    const value = el.getAttribute(`data-${currentLang}-placeholder`);
    if (value !== null) el.placeholder = value;
  });
}

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem("lang", lang);
  applyStaticTranslations();
  if (allTemplates.length) renderCatalog();
  renderPast();
}

function setupLangToggle() {
  document.getElementById("langToggle").addEventListener("click", () => {
    setLang(currentLang === "en" ? "km" : "en");
  });
}

function setupMobileMenu() {
  const topbar = document.querySelector(".topbar");
  const menuBtn = document.getElementById("menuBtn");

  menuBtn.addEventListener("click", () => {
    const open = topbar.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });

  // Navigating closes the menu.
  topbar.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      topbar.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    });
  });
}

function setupSocialLinks() {
  document.querySelectorAll("[data-social]").forEach((a) => {
    const href = SOCIAL[a.dataset.social];
    a.hidden = !href;
    if (href) a.href = href;
  });
}

applyStaticTranslations();
setupSocialLinks();
loadCatalog();
setupSearchAndChips();
setupNavHighlight();
setupLangToggle();
setupMobileMenu();
setupTour();
