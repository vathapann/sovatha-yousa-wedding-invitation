const UI_TEXT = {
  preview: { en: "Preview", km: "មើលសាកល្បង" },
  contact: { en: "Contact us", km: "ទាក់ទងមកយើង" },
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

  if (visible.length === 0) {
    catalog.innerHTML = `<p class="no-results">${t("noResults")}</p>`;
    return;
  }

  catalog.innerHTML = "";
  visible.forEach((tpl) => {
    const card = document.createElement("article");
    card.className = "card";
    card.style.setProperty("--tpl", tpl.accent || "#b98b98");
    const tags = (tpl.tags || []).slice(0, 3).map((tag) => `<span class="tag">${esc(tag)}</span>`).join("");
    card.innerHTML = `
      <button class="card-stage" type="button" aria-label="${t("preview")}: ${esc(tpl.name)}">
        <span class="phone"><span class="phone-screen" data-src="${esc(tpl.previewUrl)}"></span></span>
      </button>
      <div class="card-body">
        <div class="card-title-row">
          <h2>${esc(tpl.name)}</h2>
          <span class="price">${esc(tpl.price)}</span>
        </div>
        <div class="tags">${tags}</div>
        <div class="card-actions">
          <button class="preview-btn" type="button">${t("preview")}</button>
          <a class="buy-btn" href="https://t.me/sovathapann" target="_blank" rel="noopener">${t("contact")}</a>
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
          <a class="buy-btn" id="pvContact" href="https://t.me/sovathapann" target="_blank" rel="noopener"></a>
          <a class="preview-btn" id="pvFull" target="_blank" rel="noopener"></a>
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
  document.getElementById("pvFrame").src = tpl.previewUrl;
  document.getElementById("pvName").textContent = tpl.name;
  document.getElementById("pvPrice").textContent = tpl.price;
  document.getElementById("pvDesc").textContent = desc;
  document.getElementById("pvHint").textContent = t("tapHint");
  document.getElementById("pvCount").textContent = `${previewIndex + 1} / ${previewList.length}`;
  document.getElementById("pvContact").textContent = t("contact");
  const full = document.getElementById("pvFull");
  full.href = tpl.previewUrl;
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

async function loadCatalog() {
  allTemplates = await fetch("/templates.json").then((res) => res.json());
  renderCatalog();

}

function setupSearchAndChips() {
  document.getElementById("templateSearch").addEventListener("input", (event) => {
    searchTerm = event.target.value;
    renderCatalog();
  });

  document.getElementById("chipsRow").addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    activeTag = chip.dataset.tag;
    renderCatalog();
  });
}

function setupNavHighlight() {
  const navLinks = document.querySelectorAll(".nav-link");
  const sections = ["home", "templates", "features", "reviews", "offer"]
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

applyStaticTranslations();
loadCatalog();
setupSearchAndChips();
setupNavHighlight();
setupLangToggle();
setupMobileMenu();
