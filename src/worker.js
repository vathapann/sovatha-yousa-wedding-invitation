const STRIPE_API = "https://api.stripe.com/v1";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    // Published invitations: /i/<slug>/ (+ template assets under the same path)
    if (pathname.startsWith("/i/")) {
      return serveInvite(request, env, ctx, url);
    }

    // Couple dashboard: /dash/<slug>?key=<dash_key>
    if (pathname.startsWith("/dash/")) {
      return serveDashboard(request, env, url);
    }

    // Couple-uploaded hero/gallery photos, stored in R2.
    if (pathname.startsWith("/photos/")) {
      return servePhoto(request, env, pathname);
    }

    if (request.method === "POST" && pathname === "/api/create-checkout-session") {
      return createCheckoutSession(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/stripe-webhook") {
      return handleStripeWebhook(request, env, ctx);
    }
    if (request.method === "POST" && pathname === "/api/orders") {
      return createOrder(request, env, ctx, url);
    }
    if (request.method === "POST" && pathname === "/api/orders/slip") {
      return uploadSlip(request, env, ctx);
    }
    if (request.method === "GET" && pathname === "/api/orders/khqr") {
      return orderKhqr(env, ctx, url);
    }
    if (request.method === "POST" && pathname === "/api/orders/check") {
      return orderCheck(request, env, ctx);
    }
    if (request.method === "GET" && pathname === "/api/access") {
      return accessLookup(env, url);
    }
    if (request.method === "POST" && pathname === "/api/auth/start") {
      return authStart(request, env, ctx, url);
    }
    if (request.method === "GET" && pathname === "/api/auth/link-status") {
      return authLinkStatus(request, env, ctx, url);
    }
    if (request.method === "POST" && pathname === "/api/auth/verify") {
      return authVerify(request, env, url);
    }
    if (request.method === "GET" && pathname === "/api/auth/me") {
      return authMe(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/auth/logout") {
      return authLogout(url);
    }
    if (request.method === "POST" && pathname === "/api/account/login/start") {
      return accountLoginStart(request, env, url);
    }
    if (request.method === "GET" && pathname === "/api/account/login/status") {
      return accountLoginStatus(env, url);
    }
    if (request.method === "POST" && pathname === "/api/account/login/resend") {
      return accountLoginResend(request, env);
    }
    if (request.method === "POST" && pathname === "/api/account/login/verify") {
      return accountLoginVerify(request, env, url);
    }
    if (request.method === "GET" && pathname === "/api/account") {
      return accountGet(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/account/open") {
      return accountOpen(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/account/claim") {
      return accountClaim(request, env);
    }
    if (request.method === "POST" && pathname === "/api/tg-webhook") {
      return tgWebhook(request, env, ctx);
    }
    if (request.method === "GET" && pathname === "/api/my-invite") {
      return myInviteGet(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/my-invite") {
      return myInvitePost(request, env, ctx, url);
    }
    if (request.method === "POST" && pathname === "/api/my-invite/upgrade") {
      return myInviteUpgrade(request, env, ctx);
    }
    if (request.method === "POST" && pathname === "/api/my-invite/photo") {
      return myInvitePhotoUpload(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/my-invite/photo/delete") {
      return myInvitePhotoDelete(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/my-invite/photo/order") {
      return myInvitePhotoOrder(request, env);
    }
    if (request.method === "GET" && pathname === "/api/my-invite/wishes") {
      return myInviteWishes(request, env);
    }
    if (request.method === "POST" && pathname === "/api/my-invite/wish/delete") {
      return myInviteWishDelete(request, env);
    }
    if (request.method === "POST" && pathname === "/api/dash/wish/delete") {
      return dashWishDelete(request, env);
    }
    if (request.method === "POST" && pathname === "/api/dash/rsvp/delete") {
      return dashRsvpDelete(request, env);
    }
    if (request.method === "POST" && pathname === "/api/gift") {
      return handleGift(request, env, ctx);
    }
    if (request.method === "POST" && pathname === "/api/dash/gift") {
      return dashGift(request, env);
    }
    if (request.method === "POST" && pathname === "/api/guests") {
      return coupleAddGuests(request, env, url);
    }
    if (request.method === "POST" && pathname === "/api/rsvp") {
      return handleRsvp(request, env, ctx);
    }
    if (request.method === "GET" && pathname === "/api/rsvp") {
      return getGuestRsvp(env, url);
    }
    if (request.method === "POST" && pathname === "/api/wish") {
      return handleWish(request, env, ctx);
    }
    if (request.method === "GET" && pathname === "/api/wishes") {
      return listWishes(env, url);
    }
    if (request.method === "GET" && pathname === "/api/order") {
      return getOrderStatus(env, url);
    }
    if (request.method === "POST" && pathname === "/api/intake") {
      return handleIntake(request, env, ctx);
    }
    if (request.method === "POST" && pathname === "/api/dev/skip-payment") {
      return devSkipPayment(request, env, url);
    }
    if (pathname.startsWith("/api/admin/")) {
      return handleAdmin(request, env, url);
    }

    // Custom domains: a mapped hostname serves its invitation at the root
    // (/ → invitation, /<invitee-name> → personalized, anything else → assets).
    if (!pathname.startsWith("/api/")) {
      const slug = await domainSlug(env, url.hostname);
      if (slug) {
        const invite = await getInvite(env, slug);
        if (invite && invite.status === "live") {
          return serveInviteCore(env, ctx, request, url, invite, pathname === "" ? "/" : pathname);
        }
      }
    }

    if (request.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
      return countStoreVisit(request, env, ctx, url, await env.ASSETS.fetch(request));
    }

    if (/^\/templates\/[a-z0-9-]+\/(index\.html|animated\.html)?$/.test(pathname)) {
      // Fetched without the browser's cache headers: a 304 passed through
      // would keep showing the browser's older copy of the page.
      return samplePreview(await env.ASSETS.fetch(new Request(url.toString())), url.searchParams.get("event"));
    }

    return env.ASSETS.fetch(request);
  },

  // Cron (wrangler.jsonc "triggers"): every 15 minutes, a backup Bakong check
  // for customers who paid and then closed the pay page.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(bakongSweep(env, ctx));
  },
};

// ---- Store visit sources ----
// Which platform sends visitors to the store. Share links carry ?ref=<source>
// (e.g. weditation.love/?ref=tiktok); without one, the referring site decides.
// One count per visitor per 30 minutes (a short-lived "wd_seen" cookie), so
// reloads and browsing back to the home page don't inflate the numbers.
const REFERRER_SOURCES = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(t\.me|telegram\.org|telegram\.me)$/, "telegram"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
];

function visitSource(request, url) {
  const tagged = url.searchParams.get("ref") || url.searchParams.get("utm_source");
  if (tagged) return tagged.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || "other";
  const referer = request.headers.get("referer");
  if (!referer) return "direct";
  let host;
  try { host = new URL(referer).hostname.toLowerCase(); } catch { return "other"; }
  if (host === url.hostname) return null; // moving around the store itself
  for (const [re, name] of REFERRER_SOURCES) if (re.test(host)) return name;
  return "other";
}

function countStoreVisit(request, env, ctx, url, res) {
  if (!res.ok) return res;
  const ua = request.headers.get("user-agent") || "";
  const seen = /(?:^|;\s*)wd_seen=1/.test(request.headers.get("cookie") || "");
  const source = seen || !ua || CRAWLER_UA.test(ua) ? null : visitSource(request, url);
  if (!source) return res;
  const day = new Date().toISOString().slice(0, 10);
  ctx.waitUntil(env.DB.prepare(
    `INSERT INTO store_visits (day, source, visits) VALUES (?, ?, 1)
     ON CONFLICT(day, source) DO UPDATE SET visits = visits + 1`
  ).bind(day, source).run().catch(() => { /* a failed count must never cost a page view */ }));
  const out = new Response(res.body, res);
  out.headers.append("Set-Cookie", "wd_seen=1; Max-Age=1800; Path=/; SameSite=Lax; Secure");
  return out;
}

// Plain template previews (the store's thumbnails, popup and "open full
// screen") show generic sample names instead of the names written in the
// template files. Real invitations read the files through serveInvite and
// fill in the couple's own names, so they are untouched by this.
const SAMPLE_GROOM = "កូនកម្លោះ";
const SAMPLE_BRIDE = "កូនក្រមុំ";
const SAMPLE_NAMES = [
  [/#SovathaMeetsYousa|#YousaAndSovatha|#DaraAndSophea/g, "#ថ្ងៃមង្គលការ"],
  [/Sovatha|SOVATHA|សុវត្ថា|\bDara\b/g, SAMPLE_GROOM],
  [/Yousa|YOUSA|យូសា|\bSophea\b/g, SAMPLE_BRIDE],
];
// The template's name styles are Latin script faces sized for short Latin
// names; the Khmer sample names get Moul at a smaller size so they fit.
const SAMPLE_STYLE =
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Moul&display=swap">' +
  '<style>.iv-sample{font-family:"Moul","Noto Serif Khmer",serif;font-size:.6em;line-height:1.6;' +
  "letter-spacing:0;text-transform:none;font-style:normal;font-weight:400;}</style>";

function swapSampleNames(text, wrap) {
  for (const [re, to] of SAMPLE_NAMES) {
    text = text.replace(re, wrap && !to.startsWith("#") ? `<span class="iv-sample">${to}</span>` : to);
  }
  return text;
}

async function samplePreview(res, eventType) {
  if (!res.ok || !(res.headers.get("Content-Type") || "").includes("text/html")) return res;
  let body = applyEventWording(await res.text(), eventType);
  // Visible text gets the styled span; titles, meta tags and attributes get
  // plain text. Case-sensitive, so the licence comment's contact is kept.
  const at = body.indexOf("<body");
  if (at > 0) {
    body = body.slice(0, at) +
      body.slice(at).replace(/>([^<]+)</g, (m, text) => ">" + swapSampleNames(text, true) + "<");
  }
  body = swapSampleNames(body, false).replace("</head>", SAMPLE_STYLE + "</head>");
  if (eventType === "engagement") body = body.split("#ថ្ងៃមង្គលការ").join("#ថ្ងៃភ្ជាប់ពាក្យ");
  const headers = new Headers(res.headers);
  headers.delete("Content-Length");
  headers.delete("ETag");
  return new Response(body, { status: res.status, headers });
}

/* ────────────────────────────────────────────────────────────
   Event types
   Every template is written for a wedding. An engagement (ភ្ជាប់ពាក្យ)
   invitation uses the same designs with these phrases swapped — the full
   list of wedding wording in the templates' own text, attributes and meta
   tags. Longest first, so "ពិធីមង្គលការ" wins over a shorter match. The
   footer's "Khmer wedding e-invitations" line is the Weditation brand and
   stays as it is.
   ──────────────────────────────────────────────────────────── */

const EVENT_TYPES = ["wedding", "engagement"];
const ENGAGEMENT_WORDING = [
  ["The wedding celebration of", "The engagement celebration of"],
  ["celebrate their wedding", "celebrate their engagement"],
  ["for the wedding of", "for the engagement of"],
  ["Wedding Celebration", "Engagement Celebration"],
  ["— wedding invitation", "— engagement invitation"],
  ["To The Wedding", "To The Engagement"],
  ["Pre-wedding photo", "Our photo"],
  ["Pre-wedding", "Our photos"],
  ["We marry", "We get engaged"],
  ["The bride", "The bride-to-be"],
  ["The groom", "The groom-to-be"],
  ["រូបថតមុនថ្ងៃរៀបការ", "រូបថតរបស់យើង"],
  ["សិរីមង្គលអាពាហ៍ពិពាហ៍", "ពិធីភ្ជាប់ពាក្យ"],
  ["ពិធីមង្គលការ", "ពិធីភ្ជាប់ពាក្យ"],
  ["យើងរៀបការ", "យើងភ្ជាប់ពាក្យ"],
  ["សិរីមង្គល<br>អាពាហ៍ពិពាហ៍", "ពិធី<br>ភ្ជាប់ពាក្យ"],
];

function applyEventWording(html, eventType) {
  if (eventType !== "engagement") return html;
  for (const [from, to] of ENGAGEMENT_WORDING) html = html.split(from).join(to);
  return html;
}

/* ────────────────────────────────────────────────────────────
   Helpers
   ──────────────────────────────────────────────────────────── */

function json(data, status = 200) {
  return Response.json(data, { status });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function randHex(bytes) {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function slugify(s) {
  return String(s).toLowerCase().normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

// Owner notifications via Telegram. No-op unless both secrets are set.
function notifyTelegram(env, ctx, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const send = fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }),
  }).catch((err) => console.log("Telegram notify failed:", err));
  if (ctx) ctx.waitUntil(send);
}

// Real-time Telegram alerts to the couple themselves (RSVPs and wishes), sent
// to the Telegram chat linked to their order or account. On by default; the
// couple can switch it off in the editor (config.tgNotify === false). Runs in
// the background so it never slows the guest's reply.
function notifyCouple(env, ctx, invite, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !ctx) return;
  ctx.waitUntil((async () => {
    try {
      const config = JSON.parse(invite.config_json || "{}");
      if (config.tgNotify === false) return;
      const row = await coupleChat(env, invite.slug);
      const chat = row && row.chat;
      // The owner already gets every alert through notifyTelegram.
      if (!chat || String(chat) === String(env.TELEGRAM_CHAT_ID)) return;
      await sendTelegram(env, chat, text);
    } catch (err) {
      console.log("Couple notify failed:", err);
    }
  })());
}

async function coupleChat(env, slug) {
  try {
    // The account's chat first (customers, migration 0007), else the order's.
    return await env.DB.prepare(
      `SELECT COALESCE(c.tg_chat_id, o.tg_chat_id) AS chat FROM invites i
       JOIN orders o ON o.id = i.order_id
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE i.slug = ?`
    ).bind(slug).first();
  } catch {
    return env.DB.prepare(
      "SELECT o.tg_chat_id AS chat FROM invites i JOIN orders o ON o.id = i.order_id WHERE i.slug = ?"
    ).bind(slug).first();
  }
}

async function getInvite(env, slug) {
  return env.DB.prepare(
    `SELECT i.slug, i.template_id, i.config_json, i.dash_key, i.status, i.order_id, o.plan
       FROM invites i LEFT JOIN orders o ON o.id = i.order_id WHERE i.slug = ?`
  ).bind(slug).first();
}

// Every request runs through the Worker (run_worker_first), so cache the
// hostname → slug mapping per isolate to avoid a D1 query per asset.
const domainCache = new Map();
async function domainSlug(env, hostname) {
  const hit = domainCache.get(hostname);
  if (hit && hit.exp > Date.now()) return hit.slug;
  const row = await env.DB.prepare("SELECT slug FROM domains WHERE hostname = ?")
    .bind(hostname).first();
  const slug = row ? row.slug : null;
  domainCache.set(hostname, { slug, exp: Date.now() + 60_000 });
  return slug;
}

/* ────────────────────────────────────────────────────────────
   Published invitations: /i/<slug>/
   The Worker fetches the template's static HTML, injects the
   couple's config as window.INVITE plus the shared hydrator
   (/invite.js), and proxies the template's relative assets.
   ──────────────────────────────────────────────────────────── */

async function serveInvite(request, env, ctx, url) {
  const match = url.pathname.match(/^\/i\/([a-z0-9-]+)(\/.*)?$/);
  if (!match) return new Response("Not found", { status: 404 });
  const [, slug, rest] = match;

  const invite = await getInvite(env, slug);
  if (!invite || invite.status !== "live") {
    return new Response("This invitation is not available.", { status: 404 });
  }

  // /i/slug → /i/slug/ so the template's relative asset URLs resolve here.
  if (!rest) {
    return Response.redirect(`${url.origin}/i/${slug}/${url.search}`, 301);
  }

  return serveInviteCore(env, ctx, request, url, invite, rest);
}

/* ────────────────────────────────────────────────────────────
   Page-view counter
   ──────────────────────────────────────────────────────────── */

// Link-preview crawlers fetch every invitation that gets shared in a chat —
// the OG tags in inviteMetaTags() exist precisely to invite them. Left
// uncounted for, a single forward into a family group would register a dozen
// "visits" before a human ever opened the page. "bot" alone catches
// TelegramBot, Googlebot, bingbot, Twitterbot, LinkedInBot, Discordbot and
// Applebot; the rest name themselves differently.
const CRAWLER_UA = /(bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|embedly|skypeuripreview)/i;

// Counts one page view. Called only for real page renders (asset proxying
// returns earlier), and always through ctx.waitUntil so the D1 write never
// delays the invitation itself — a failed count must never cost a page view.
// Returns whether this request counted, so the page can show a total that
// includes the visit currently being served.
function recordVisit(env, ctx, request, slug) {
  const ua = request.headers.get("user-agent") || "";
  if (!ua || CRAWLER_UA.test(ua)) return false;

  const day = new Date().toISOString().slice(0, 10);
  const write = env.DB.prepare(
    `INSERT INTO invite_visits (slug, day, views) VALUES (?, ?, 1)
     ON CONFLICT(slug, day) DO UPDATE SET views = views + 1`
  ).bind(slug, day).run().catch(() => { /* never break the page over a counter */ });

  if (ctx && ctx.waitUntil) ctx.waitUntil(write);
  return true;
}

// Total views so far, for display on the invitation itself. The counter write
// above is deliberately fire-and-forget, so this reads the total *before* this
// visit; the caller adds the current one back on.
async function totalVisits(env, slug) {
  try {
    const row = await env.DB.prepare(
      "SELECT COALESCE(SUM(views), 0) AS total FROM invite_visits WHERE slug = ?"
    ).bind(slug).first();
    return (row && row.total) || 0;
  } catch {
    return 0; // a missing counter must never take the invitation down
  }
}

// Shared by /i/<slug>/… and custom domains. `rest` is the path after the
// invitation root: "/" for the page itself, "/<invitee-name>" for a
// personalized page, anything else proxies the template's assets.
function escapeAttr(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Title, description and preview image for an invitation, built from the
// couple's own config so shared links show them rather than the template's
// sample couple.
function inviteMetaTags(config, url) {
  const a = String(config.coupleA || "").trim();
  const b = String(config.coupleB || "").trim();
  const both = a && b ? `${a} & ${b}` : a || b || "Our wedding";
  const title = both + (config.dateDisplay ? ` · ${config.dateDisplay}` : "");
  const description = [both, config.dateDisplay, config.venueName]
    .filter(Boolean).join(" · ") || both;

  // Whichever photo they've actually uploaded — a preview card with no image
  // is a much weaker share than one with their own picture.
  let image = config.heroImage || config.animeImage || config.storyImage ||
    (Array.isArray(config.gallery) && config.gallery[0]) || null;

  // Photo URLs carry whatever origin they were uploaded under, so an
  // invitation served from a custom domain would advertise a preview image on
  // workers.dev. Same-origin keeps previewers (and the couple) from seeing a
  // stranger's hostname on their own invitation.
  if (image) {
    try {
      const p = new URL(image, url.origin).pathname;
      if (p.startsWith("/photos/")) image = `${url.origin}${p}`;
    } catch { /* leave a non-URL value alone */ }
  }
  const pageUrl = `${url.origin}${url.pathname}`;

  const t = escapeAttr(title);
  const d = escapeAttr(description);
  const tags =
    `<meta name="description" content="${d}">` +
    `<meta property="og:type" content="website">` +
    `<meta property="og:site_name" content="${escapeAttr(both)}">` +
    `<meta property="og:title" content="${t}">` +
    `<meta property="og:description" content="${d}">` +
    `<meta property="og:url" content="${escapeAttr(pageUrl)}">` +
    (image ? `<meta property="og:image" content="${escapeAttr(image)}">` +
             `<meta property="og:image:alt" content="${t}">` : "") +
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">` +
    `<meta name="twitter:title" content="${t}">` +
    `<meta name="twitter:description" content="${d}">` +
    (image ? `<meta name="twitter:image" content="${escapeAttr(image)}">` : "");

  return { title, description, image, tags };
}

const ESSENTIAL_HIDE = "<style>#rsvp,#ivRsvpSec,#ivWishesSec,#iv-rsvp,#musicBtn,section:has(#wishForm)," +
  ".footer .rsvp,a[href=\"#rsvp\"]{display:none!important}</style>";

async function serveInviteCore(env, ctx, request, url, invite, rest) {
  const slug = invite.slug;
  let guest = null;

  // /<invitee-name>/ → /<invitee-name> so relative assets resolve at the root.
  const slashed = rest.match(/^\/([a-z0-9-]+)\/$/);
  if (slashed) {
    const prefix = url.pathname.startsWith("/i/") ? `/i/${slug}` : "";
    return Response.redirect(`${url.origin}${prefix}/${slashed[1]}${url.search}`, 301);
  }

  // Personalized invitee URL: a single extension-less path segment.
  const nameMatch = rest.match(/^\/([a-z0-9-]+)$/);
  if (rest !== "/" && nameMatch) {
    const row = await env.DB.prepare(
      "SELECT code, prefix, name_en, name_km FROM guests WHERE slug = ? AND name_slug = ?"
    ).bind(slug, nameMatch[1]).first();
    if (row) guest = { code: row.code, prefix: row.prefix, nameEn: row.name_en, nameKm: row.name_km };
  }

  // Not the page and not a known invitee → template asset proxy, falling
  // back to root assets (e.g. /invite.js on a custom domain).
  if (rest !== "/" && !guest) {
    const res = await env.ASSETS.fetch(new URL(`/templates/${invite.template_id}${rest}`, url));
    if (res.status !== 404) return res;
    return env.ASSETS.fetch(new URL(rest, url));
  }

  // Past the asset-proxy branch above, so this is a real page render: the
  // invitation root or a personalized invitee page, never CSS/JS/photos.
  //
  // Read the running total alongside the template (so it costs no extra
  // latency), and only *then* record this visit. Issuing the write first would
  // race the read — when the write won, the visit landed in priorViews and the
  // +1 below counted it a second time.
  const [tplRes, priorViews] = await Promise.all([
    env.ASSETS.fetch(new URL(`/templates/${invite.template_id}/index.html`, url)),
    totalVisits(env, slug),
  ]);
  // The store's "past invitations" thumbnails load with ?showcase=1; those
  // aren't real visits, so they don't count toward the couple's views.
  const showcase = url.searchParams.get("showcase") === "1";
  const counted = showcase ? false : recordVisit(env, ctx, request, slug);
  const views = priorViews + (counted ? 1 : 0);

  if (!tplRes.ok) return new Response("Template missing", { status: 500 });
  let html = applyEventWording(await tplRes.text(), JSON.parse(invite.config_json).eventType);

  // ?g=<code> links still work alongside invitee-name URLs.
  const code = url.searchParams.get("g");
  if (!guest && code) {
    const row = await env.DB.prepare(
      "SELECT code, prefix, name_en, name_km FROM guests WHERE code = ? AND slug = ?"
    ).bind(code, slug).first();
    if (row) guest = { code: row.code, prefix: row.prefix, nameEn: row.name_en, nameKm: row.name_km };
  }

  const config = JSON.parse(invite.config_json);
  const payload = { slug, ...config, guest, views };
  // Showcase thumbnails are silent: no couple's track, and any player the
  // template ships is stopped before it can start.
  if (showcase) delete payload.musicUrl;
  // Essential: no music, RSVP, wishes or gift section. The data stays, so an
  // upgrade brings everything back at once.
  const features = planFeatures(invite.plan);
  if (!features.premium) {
    delete payload.musicUrl;
    delete payload.khqrImage;
    payload.features = { music: false, rsvp: false, wishes: false, gift: false };
  }

  // Link previews are built by crawlers that never run JavaScript, so the
  // couple's details have to be in the HTML we serve. invite.js sets
  // document.title too, but that is far too late for Telegram or Messenger —
  // without this every shared invitation shows the template's placeholder pair.
  const meta = inviteMetaTags(config, url);
  // Set on <html> server-side (not by the deferred invite.js) so a simple
  // cover never flashes the template's decorations before they're hidden.
  if (config.style && config.style.heroDecor === "simple") {
    html = html.replace(/<html\b/i, '<html class="iv-hero-simple"');
  }
  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`)
    .replace(/<meta\s+name=["']description["'][^>]*>/gi, "");

  const inject =
    meta.tags +
    `<script>window.INVITE=${JSON.stringify(payload).replace(/</g, "\\u003c")}</script>` +
    `<script defer src="/invite.js"></script>`;
  html = html.includes("</head>") ? html.replace("</head>", inject + "</head>") : inject + html;
  if (showcase) html = html.replace(/<head\b[^>]*>/i, (m) => m + SHOWCASE_SILENCE);
  if (!features.premium) {
    // Templates' own RSVP / guestbook / music player (classic-elegance ships
    // a sample track) — hidden before first paint, the player emptied.
    html = html.replace(/(<audio\b[^>]*\bid="bgMusic"[^>]*?)\s+src="[^"]*"/i, "$1")
      .replace(/<head\b[^>]*>/i, (m) => m + ESSENTIAL_HIDE);
  }

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// Placed first in <head> so it runs before any template script: every
// audio/video element stays muted and play() is a no-op.
const SHOWCASE_SILENCE =
  "<script>(function(){var M=HTMLMediaElement.prototype;" +
  "M.play=function(){this.muted=true;try{this.pause()}catch(e){}return Promise.resolve()};" +
  "Object.defineProperty(M,'autoplay',{set:function(){},get:function(){return false},configurable:true});" +
  "})()</script>";

/* ────────────────────────────────────────────────────────────
   Couple-uploaded hero/gallery photos (R2)
   Keys are "<slug>/hero-<id>.<ext>" and "<slug>/gallery/<id>.<ext>",
   served back at /photos/<key> so templates can reference them
   as plain absolute URLs regardless of custom domain.
   ──────────────────────────────────────────────────────────── */

// Honours Range requests: iOS Safari only plays <audio> (the couple's music)
// from a server that answers byte ranges with 206, and silently refuses
// otherwise.
async function servePhoto(request, env, pathname) {
  const key = decodeURIComponent(pathname.slice("/photos/".length));
  if (!key) return new Response("Not found", { status: 404 });
  let ranged = /^bytes=\d*-\d*$/.test(request.headers.get("Range") || "");
  let obj;
  try {
    obj = await env.PHOTOS.get(key, ranged ? { range: request.headers } : undefined);
  } catch {
    // Malformed or unsatisfiable range: fall back to the whole file.
    ranged = false;
    obj = await env.PHOTOS.get(key);
  }
  if (!obj) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  // "audio/x-m4a" (what some phones label .m4a uploads) isn't a type every
  // browser trusts; audio/mp4 is the standard name for the same file.
  if (headers.get("Content-Type") === "audio/x-m4a") headers.set("Content-Type", "audio/mp4");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("ETag", obj.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  if (ranged && obj.range && obj.body) {
    const offset = obj.range.offset ?? (obj.range.suffix != null ? obj.size - obj.range.suffix : 0);
    const length = obj.range.length ?? obj.size - offset;
    headers.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    headers.set("Content-Length", String(length));
    return new Response(obj.body, { status: 206, headers });
  }
  return new Response(obj.body, { headers });
}

// Recovers the R2 key from a /photos/ URL previously handed to the couple —
// used to delete the right object without trusting a raw key from the client.
function photoUrlToKey(origin, photoUrl) {
  try {
    const u = new URL(String(photoUrl), origin);
    if (!u.pathname.startsWith("/photos/")) return null;
    return decodeURIComponent(u.pathname.slice("/photos/".length));
  } catch {
    return null;
  }
}

/* ────────────────────────────────────────────────────────────
   Guest-facing APIs: RSVP + wishes
   ──────────────────────────────────────────────────────────── */

const RSVP_STATUS = { yes: "attending", maybe: "not sure yet", no: "can't come" };
const RSVP_STATUS_COUPLE = {
  yes: "✅ attending · នឹងមកចូលរួម",
  maybe: "🤔 not sure yet · មិនទាន់ប្រាកដ",
  no: "❌ can't come · មិនអាចមកបាន",
};
const RSVP_PART = { morning: "morning only", evening: "evening only", both: "morning + evening" };

// The guest behind a personal link's code, if it belongs to this invitation.
async function guestByCode(env, slug, code) {
  if (!code) return null;
  return env.DB.prepare("SELECT code, prefix, name_en FROM guests WHERE code = ? AND slug = ?")
    .bind(String(code).slice(0, 16), slug).first();
}

// POST /api/rsvp — { slug, status: yes|maybe|no, partySize, part, message,
// name, guestCode }. From a personal link (guestCode) the name comes from the
// guest list and a later reply replaces the earlier one; from the bare link
// every reply is a new row and the typed name is required. The note goes to
// the couple only (dashboard + Telegram), never onto the public wishes wall.
async function handleRsvp(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  const slug = String(body.slug || "");
  const invite = await getInvite(env, slug);
  if (!invite) return json({ error: "Unknown invitation" }, 404);
  if (!planFeatures(invite.plan).rsvp) return json({ error: "RSVP is not open for this invitation" }, 403);

  // Older clients sent only `attending`; map it onto the three answers.
  const status = RSVP_STATUS[body.status] ? body.status : (body.attending ? "yes" : "no");
  const coming = status === "yes";
  const partySize = coming ? Math.min(Math.max(parseInt(body.partySize, 10) || 1, 1), 20) : 1;
  const part = coming && RSVP_PART[body.part] ? body.part : null;
  const message = String(body.message || "").trim().slice(0, 1000) || null;

  const guest = await guestByCode(env, slug, body.guestCode);
  const name = guest
    ? `${guest.prefix ? guest.prefix + " " : ""}${guest.name_en}`
    : String(body.name || "").trim().slice(0, 120);
  if (!name) return json({ error: "Name required" }, 400);

  const prior = guest && await env.DB.prepare(
    "SELECT id FROM rsvps WHERE slug = ? AND guest_code = ? ORDER BY id DESC LIMIT 1"
  ).bind(slug, guest.code).first();
  if (prior) {
    await env.DB.prepare(
      "UPDATE rsvps SET name = ?, status = ?, attending = ?, party_size = ?, part = ?, message = ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(name, status, coming ? 1 : 0, partySize, part, message, prior.id).run();
  } else {
    await env.DB.prepare(
      "INSERT INTO rsvps (slug, guest_code, name, status, attending, party_size, part, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(slug, guest ? guest.code : null, name, status, coming ? 1 : 0, partySize, part, message).run();
  }

  notifyCouple(env, ctx, invite,
    `💌 New RSVP · ការឆ្លើយតបថ្មី\n\n${name} — ${RSVP_STATUS_COUPLE[status]}` +
    (coming ? `\n👥 ${partySize} ${partySize > 1 ? "guests · នាក់" : "guest · នាក់"}${part ? ` · ${RSVP_PART[part]}` : ""}` : "") +
    (prior ? "\n(changed their reply · បានប្តូរការឆ្លើយតប)" : "") +
    (message ? `\n\n“${message.slice(0, 300)}”` : ""));

  notifyTelegram(env, ctx,
    `💌 RSVP for ${slug}: ${name} — ${RSVP_STATUS[status]}` +
    (coming ? ` (${partySize}${part ? `, ${RSVP_PART[part]}` : ""})` : "") +
    (prior ? " · changed reply" : "") +
    (message ? ` — “${message.slice(0, 200)}”` : ""));

  return json({ ok: true, rsvp: { status, partySize, part, message } });
}

// GET /api/rsvp?slug=…&g=<guest code> — a personal link's earlier reply, so
// the invitation can show it instead of an empty form. The code is the
// guest's own link, so it only ever reveals that guest's answer.
async function getGuestRsvp(env, url) {
  const slug = url.searchParams.get("slug") || "";
  const guest = await guestByCode(env, slug, url.searchParams.get("g"));
  if (!guest) return json({ rsvp: null });
  const r = await env.DB.prepare(
    "SELECT status, attending, party_size, part, message FROM rsvps WHERE slug = ? AND guest_code = ? ORDER BY id DESC LIMIT 1"
  ).bind(slug, guest.code).first();
  if (!r) return json({ rsvp: null });
  return json({ rsvp: {
    status: r.status || (r.attending ? "yes" : "no"),
    partySize: r.party_size, part: r.part, message: r.message,
  } });
}

async function handleWish(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  const slug = String(body.slug || "");
  const who = String(body.who || "").trim().slice(0, 120);
  const message = String(body.message || "").trim().slice(0, 1000);
  if (!who || !message) return json({ error: "Name and message required" }, 400);

  const invite = await getInvite(env, slug);
  if (!invite) return json({ error: "Unknown invitation" }, 404);
  if (!planFeatures(invite.plan).wishes) return json({ error: "Wishes are not open for this invitation" }, 403);

  await env.DB.prepare("INSERT INTO wishes (slug, who, message) VALUES (?, ?, ?)")
    .bind(slug, who, message).run();

  notifyCouple(env, ctx, invite, `💬 New wish · ពាក្យជូនពរថ្មី\n\n${who}:\n“${message.slice(0, 500)}”`);
  notifyTelegram(env, ctx, `💬 Wish for ${slug} from ${who}: “${message.slice(0, 200)}”`);
  return json({ ok: true });
}

async function listWishes(env, url) {
  const slug = url.searchParams.get("slug") || "";
  const invite = await getInvite(env, slug);
  if (!invite || !planFeatures(invite.plan).wishes) return json({ wishes: [] });
  const { results } = await env.DB.prepare(
    "SELECT who, message, created_at FROM wishes WHERE slug = ? AND approved = 1 ORDER BY id DESC LIMIT 100"
  ).bind(slug).all();
  return json({ wishes: results });
}

/* ────────────────────────────────────────────────────────────
   Manual ABA/KHQR checkout pipeline
   pending_payment → slip_uploaded → paid (owner verifies)
   → intake_received → published (auto, returns access code)
   ──────────────────────────────────────────────────────────── */

function newAccessCode() {
  // Unambiguous alphabet (no 0/O, 1/I/L) — easy to read over the phone.
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const buf = crypto.getRandomValues(new Uint8Array(8));
  return [...buf].map((b) => alphabet[b % alphabet.length]).join("");
}

async function createOrder(request, env, ctx, url) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  const templatesRes = await env.ASSETS.fetch(new URL("/templates.json", url));
  const templates = await templatesRes.json();
  const template = templates.find((t) => t.id === body.templateId);
  if (!template) return json({ error: "Unknown template" }, 400);

  const phone = String(body.phone || "").trim().slice(0, 40);
  const email = String(body.email || "").trim().slice(0, 120);
  const weddingDate = String(body.weddingDate || "").trim().slice(0, 40);
  if (!phone && !email) return json({ error: "Phone number or email required" }, 400);
  if (!body.agree) return json({ error: "Please agree to the terms of service" }, 400);

  const plan = PLANS[body.plan] ? body.plan : "premium";
  const orderId = `ord_${randHex(6)}`;
  await env.DB.prepare(
    "INSERT INTO orders (id, email, phone, template_id, wedding_date, agreed_at, status, plan, amount_total, currency) VALUES (?, ?, ?, ?, ?, datetime('now'), 'pending_payment', ?, ?, 'USD')"
  ).bind(orderId, email || null, phone || null, template.id, weddingDate || null, plan, PLANS[plan].cents).run();
  // Buying while signed in = the order joins that account straight away.
  const eventType = EVENT_TYPES.includes(body.eventType) ? body.eventType : "wedding";
  if (eventType !== "wedding") {
    try {
      await env.DB.prepare("UPDATE orders SET event_type = ? WHERE id = ?").bind(eventType, orderId).run();
    } catch { /* pre-0011 schema */ }
  }
  const customerId = await readAcctSession(env, request);
  if (customerId) {
    await env.DB.prepare("UPDATE orders SET customer_id = ? WHERE id = ?").bind(customerId, orderId).run();
  }

  notifyTelegram(env, ctx, `🛍 New order started: ${template.name} · ${PLANS[plan].name} ${usd(PLANS[plan].cents)}` +
    `${eventType === "engagement" ? " · 💐 engagement" : ""} — ${phone || email}`);
  return json({ ok: true, orderId, plan, price: usd(PLANS[plan].cents), templateName: template.name });
}

async function uploadSlip(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  const orderId = String(body.orderId || "");
  const mime = String(body.mime || "");
  const dataB64 = String(body.dataB64 || "");
  if (!mime.startsWith("image/")) return json({ error: "Please upload an image" }, 400);
  if (!dataB64 || dataB64.length > 1_400_000) {
    return json({ error: "Image too large — please upload a screenshot under 1 MB" }, 400);
  }

  const order = await env.DB.prepare("SELECT id, status, template_id, phone, email FROM orders WHERE id = ?")
    .bind(orderId).first();
  if (!order) return json({ error: "Order not found" }, 404);
  if (!["pending_payment", "slip_uploaded"].includes(order.status)) {
    return json({ error: "This order's payment is already confirmed" }, 400);
  }

  await env.DB.prepare(
    "INSERT OR REPLACE INTO slips (order_id, mime, data_b64, uploaded_at) VALUES (?, ?, ?, datetime('now'))"
  ).bind(orderId, mime, dataB64).run();
  await env.DB.prepare("UPDATE orders SET status = 'slip_uploaded' WHERE id = ?").bind(orderId).run();

  // Send the slip to the owner's Telegram with one-tap Approve / Reject buttons.
  const bytes = Uint8Array.from(atob(dataB64), (c) => c.charCodeAt(0));
  sendSlipForReview(env, ctx, order, bytes, mime);
  return json({ ok: true });
}

// Short, human-friendly payment reference derived from the order id — shown to
// the customer and echoed to the owner, so a slip is easy to match to an order.
function paymentRef(orderId) {
  return "MK-" + String(orderId).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase();
}

// Send the uploaded slip photo to the owner with inline Approve / Reject buttons.
function sendSlipForReview(env, ctx, order, bytes, mime) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const caption =
    "🧾 Payment slip — please review\n" +
    `Order: ${order.id}  (${paymentRef(order.id)})\n` +
    `Template: ${order.template_id}\n` +
    `From: ${order.phone || order.email || "—"}`;
  const form = new FormData();
  form.append("chat_id", String(env.TELEGRAM_CHAT_ID));
  form.append("caption", caption);
  form.append("reply_markup", JSON.stringify({
    inline_keyboard: [[
      { text: "✅ Approve", callback_data: `pay:ok:${order.id}` },
      { text: "❌ Reject", callback_data: `pay:no:${order.id}` },
    ]],
  }));
  form.append("photo", new Blob([bytes], { type: mime || "image/jpeg" }), "slip.jpg");
  const send = fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
    method: "POST", body: form,
  }).catch((e) => console.log("Telegram slip send failed:", e));
  if (ctx) ctx.waitUntil(send);
}

// Dev-only escape hatch (wrangler dev): marks an order 'paid' without a slip,
// so the checkout → intake → publish flow can be tested end-to-end locally.
// Refuses on any non-localhost hostname so it can never fire in production.
async function devSkipPayment(request, env, url) {
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
    return json({ error: "Not found" }, 404);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const result = await markOrderPaid(env, String(body.orderId || ""), "dev");
  return json(result, result.ok ? 200 : 400);
}

// Move an order to 'paid' — shared by the admin endpoint and the Telegram button.
async function markOrderPaid(env, orderId, via = "slip") {
  const order = await env.DB.prepare("SELECT id, status FROM orders WHERE id = ?").bind(orderId).first();
  if (!order) return { ok: false, error: "Order not found" };
  if (!["pending_payment", "slip_uploaded"].includes(order.status)) {
    return { ok: false, error: `Order is already '${order.status}'` };
  }
  // Conditional, so a Bakong check and a Telegram approval landing together
  // can't both "win" (and both send the paid alert).
  const res = await env.DB.prepare(
    "UPDATE orders SET status = 'paid' WHERE id = ? AND status IN ('pending_payment', 'slip_uploaded')"
  ).bind(orderId).run();
  if (!res.meta.changes) return { ok: false, error: "Order is already paid" };
  // Separate and forgiving: before migration 0010 the column doesn't exist,
  // and that must not stop a payment from being approved.
  try {
    await env.DB.prepare("UPDATE orders SET paid_via = ? WHERE id = ?").bind(via, orderId).run();
  } catch { /* pre-0010 schema */ }
  // An upgrade order: its invitation becomes Premium.
  let upgradeOf = null;
  try {
    const row = await env.DB.prepare("SELECT upgrade_of FROM orders WHERE id = ?").bind(orderId).first();
    upgradeOf = row && row.upgrade_of;
    if (upgradeOf) {
      await env.DB.prepare("UPDATE orders SET plan = 'premium' WHERE id = ? AND plan = 'essential'").bind(upgradeOf).run();
    }
  } catch { /* pre-0012 schema */ }
  return { ok: true, orderId, status: "paid", upgradeOf };
}

/* ────────────────────────────────────────────────────────────
   Automatic payment confirmation — Bakong Open API
   Each order gets its own KHQR with the exact amount built in (EMVCo /
   KHQR format, built here). Bakong identifies a payment by the MD5 of that
   QR string, so asking check_transaction_by_md5 tells us whether *this*
   order's QR was paid. Money goes straight to BAKONG_ACCOUNT_ID.

   The token allows ~100 requests a day and has no "check many at once", so
   every request is budgeted: the open pay page asks at most every 20 s
   (45 s after the first 3 minutes) for 20 minutes, the cron asks at most
   every 15 minutes for 3 hours, and below BAKONG_RESERVE requests left the
   page falls back to the slip upload. Env: BAKONG_TOKEN (secret),
   BAKONG_ACCOUNT_ID (e.g. name@aclb), BAKONG_MERCHANT_NAME (optional).
   ──────────────────────────────────────────────────────────────────── */

// Self-checkout plans (Super Premium is quoted and arranged on Telegram).
const PLANS = {
  essential: { name: "Essential", cents: 2999 },
  premium: { name: "Premium", cents: 4999 },
};
const usd = (cents) => `$${(cents / 100).toFixed(2)}`;

// Essential → Premium for the difference, paid like an order (see
// myInviteUpgrade). Not in PLANS, so checkout can never sell it.
const UPGRADE = { name: "Upgrade to Premium", cents: PLANS.premium.cents - PLANS.essential.cents };
const ESSENTIAL_GUEST_LIMIT = 20;
function planInfo(plan) { return plan === "upgrade" ? UPGRADE : PLANS[plan] || null; }

// What an invitation's plan includes (the store's pricing cards). Orders
// from before plans existed (no plan) and invitations without an order
// count as Premium, so nothing already sold loses a feature.
function planFeatures(plan) {
  const premium = plan !== "essential";
  return { premium, music: premium, rsvp: premium, wishes: premium, gift: premium,
    guestLimit: premium ? null : ESSENTIAL_GUEST_LIMIT };
}

const BAKONG_API = "https://api-bakong.nbc.gov.kh/v1";
const BAKONG_DAILY_LIMIT = 100;
const BAKONG_RESERVE = 12;              // left for the cron / tomorrow's first payers
const KHQR_TTL_MS = 30 * 60 * 1000;     // a QR stays valid for 30 minutes
const PAGE_CHECK_WINDOW_MS = 20 * 60 * 1000;
const SWEEP_WINDOW_MS = 3 * 60 * 60 * 1000;

function emvTlv(tag, value) {
  const v = String(value);
  return tag + String(v.length).padStart(2, "0") + v;
}

// CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) — the EMV QR checksum.
function crc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// An individual-account KHQR (tag 29) with amount, bill number and expiry.
function buildKhqr({ accountId, name, city, cents, bill, createdMs, expiresMs }) {
  const ascii = (v, max) => String(v).normalize("NFKD").replace(/[^\x20-\x7E]/g, "").trim().slice(0, max);
  let qr =
    emvTlv("00", "01") +
    emvTlv("01", "12") +                                   // dynamic: one amount, one payment
    emvTlv("29", emvTlv("00", accountId)) +
    emvTlv("52", "5999") +
    emvTlv("53", "840") +                                  // USD
    emvTlv("54", (cents / 100).toFixed(2)) +
    emvTlv("58", "KH") +
    emvTlv("59", ascii(name, 25) || "Weditation") +
    emvTlv("60", ascii(city, 15) || "Phnom Penh") +
    emvTlv("62", emvTlv("01", ascii(bill, 25))) +
    emvTlv("99", emvTlv("00", String(createdMs)) + emvTlv("01", String(expiresMs))) +
    "6304";
  return qr + crc16(qr);
}

async function md5Hex(text) {
  const buf = await crypto.subtle.digest("MD5", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Bakong's daily limit resets at midnight; count in Cambodia time (UTC+7).
function bakongDay() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

async function bakongBudgetLeft(env) {
  const row = await env.DB.prepare("SELECT requests FROM bakong_usage WHERE day = ?").bind(bakongDay()).first();
  return BAKONG_DAILY_LIMIT - (row ? row.requests : 0);
}

// One counted request to check_transaction_by_md5. Returns
// { paid, tx } | { paid: false } | { error }.
async function bakongCheck(env, ctx, md5) {
  if (!env.BAKONG_TOKEN) return { error: "not configured" };
  const day = bakongDay();
  await env.DB.prepare(
    "INSERT INTO bakong_usage (day, requests) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET requests = requests + 1"
  ).bind(day).run();
  let res, data;
  // Bakong limits requests per source IP, and Workers share IPs with everyone
  // else — so when a relay (relay/bakong-relay.py on our own VPS) is set up,
  // ask through it and the daily quota is ours alone.
  const relay = env.BAKONG_RELAY_URL ? String(env.BAKONG_RELAY_URL).replace(/\/+$/, "") : "";
  const headers = { Authorization: `Bearer ${env.BAKONG_TOKEN}`, "Content-Type": "application/json" };
  if (relay) headers["X-Relay-Key"] = env.BAKONG_RELAY_KEY || "";
  try {
    res = await fetch(`${relay || BAKONG_API}/check_transaction_by_md5`, {
      method: "POST",
      headers,
      body: JSON.stringify({ md5 }),
    });
    data = await res.json().catch(() => null);
  } catch (e) {
    return { error: String(e) };
  }
  if (res.status === 401 || res.status === 403) {
    // Expired / revoked token: tell the owner once a day, keep slips working.
    await bakongAlertOnce(env, ctx, day, `⚠️ Bakong refused the API token (HTTP ${res.status}). Automatic payment checks are off — ` +
      `renew the token on the Bakong API site, then run: npx wrangler secret put BAKONG_TOKEN`);
    return { error: `HTTP ${res.status}` };
  }
  if (data && data.responseCode === 0 && data.data) return { paid: true, tx: data.data };
  // errorCode 1 = "Transaction could not be found" — the only real "not paid yet".
  if (data && data.errorCode === 1) return { paid: false };

  const why = data ? `${data.errorCode ?? "?"}: ${data.responseMessage || "no message"}` : `HTTP ${res.status}, not JSON`;
  if (data && (data.errorCode === 19 || /limit/i.test(data.responseMessage || ""))) {
    // Bakong counts its 100/day per source IP, and Workers share IPs with
    // other users — so the quota can run out no matter how little we use.
    // Stop asking for the rest of the day; payers fall back to the slip.
    await env.DB.prepare("UPDATE bakong_usage SET requests = MAX(requests, ?) WHERE day = ?")
      .bind(BAKONG_DAILY_LIMIT, day).run();
    await bakongAlertOnce(env, ctx, day, `⚠️ Bakong daily request limit reached (${why}). Automatic payment checks are paused until tomorrow — ` +
      `customers will be asked to upload a slip; approve those in Telegram as usual.`);
    return { error: why, quota: true };
  }
  console.log(`Bakong check ${md5}: unexpected response ${why}`);
  await bakongAlertOnce(env, ctx, day, `⚠️ Bakong gave an unexpected answer (${why}). Automatic payment checks may be missing payments today — ` +
    `please watch for slips.`);
  return { error: why };
}

// One Telegram alert per Cambodia day about Bakong trouble.
async function bakongAlertOnce(env, ctx, day, text) {
  const row = await env.DB.prepare(
    "UPDATE bakong_usage SET alerted = 1 WHERE day = ? AND alerted = 0"
  ).bind(day).run();
  if (row.meta.changes) notifyTelegram(env, ctx, text);
}

// The order's current QR, making a new one when there is none or it expired.
async function ensureOrderKhqr(env, order) {
  const now = Date.now();
  if (order.khqr && order.khqr_expires > now) return order;
  const cents = chargeCents(env, order);
  const createdMs = now, expiresMs = now + KHQR_TTL_MS;
  const khqr = buildKhqr({
    accountId: env.BAKONG_ACCOUNT_ID,
    name: env.BAKONG_MERCHANT_NAME || "Weditation",
    city: "Phnom Penh",
    cents,
    bill: paymentRef(order.id),
    createdMs, expiresMs,
  });
  const md5 = await md5Hex(khqr);
  await env.DB.prepare(
    "UPDATE orders SET khqr = ?, khqr_md5 = ?, khqr_created = ?, khqr_expires = ? WHERE id = ?"
  ).bind(khqr, md5, createdMs, expiresMs, order.id).run();
  return { ...order, khqr, khqr_md5: md5, khqr_created: createdMs, khqr_expires: expiresMs };
}

// What the QR charges. BAKONG_TEST_CENTS (set only in .dev.vars, never in
// wrangler.jsonc) makes a real end-to-end test cost a cent instead.
function chargeCents(env, order) {
  const test = parseInt(env.BAKONG_TEST_CENTS, 10);
  return test > 0 ? test : orderCents(order);
}

// Older orders have no plan/amount: fall back to Premium.
function orderCents(order) {
  if (order.amount_total > 0) return order.amount_total;
  const p = planInfo(order.plan);
  return p ? p.cents : PLANS.premium.cents;
}

const ORDER_PAY_COLUMNS =
  "id, status, template_id, phone, email, plan, amount_total, khqr, khqr_md5, khqr_created, khqr_expires, bakong_checks, bakong_last_check";

// GET /api/orders/khqr?order=… — the QR to show on the pay page.
async function orderKhqr(env, ctx, url) {
  if (!env.BAKONG_ACCOUNT_ID) return json({ enabled: false });
  let order = await env.DB.prepare(`SELECT ${ORDER_PAY_COLUMNS} FROM orders WHERE id = ?`)
    .bind(url.searchParams.get("order") || "").first();
  if (!order) return json({ error: "Order not found" }, 404);
  const base = { enabled: !!env.BAKONG_TOKEN, status: order.status, amount: usd(chargeCents(env, order)),
    plan: planInfo(order.plan) ? planInfo(order.plan).name : null, upgrade: order.plan === "upgrade",
    ref: paymentRef(order.id) };
  if (!["pending_payment", "slip_uploaded"].includes(order.status)) return json(base);
  // Before an expired QR is replaced, one last look: a payment made just
  // before it expired would otherwise only be found through the slip.
  if (order.khqr && order.khqr_expires <= Date.now() && env.BAKONG_TOKEN) {
    const r = await checkOrderPayment(env, ctx, order, 0, BAKONG_RESERVE);
    if (r.paid) return json({ ...base, status: "paid" });
  }
  order = await ensureOrderKhqr(env, order);
  return json({ ...base, qr: order.khqr, expiresAt: order.khqr_expires, account: env.BAKONG_ACCOUNT_ID });
}

// Asks Bakong about one order if it's due and the budget allows; marks it
// paid on a match. `minGapMs` is how long since this order's last check.
async function checkOrderPayment(env, ctx, order, minGapMs, reserve) {
  const now = Date.now();
  if (!order.khqr_md5 || !["pending_payment", "slip_uploaded"].includes(order.status)) return { checked: false };
  if (order.bakong_last_check && now - order.bakong_last_check < minGapMs) return { checked: false };
  if ((await bakongBudgetLeft(env)) <= reserve) return { checked: false, lowBudget: true };
  await env.DB.prepare(
    "UPDATE orders SET bakong_checks = bakong_checks + 1, bakong_last_check = ? WHERE id = ?"
  ).bind(now, order.id).run();
  const r = await bakongCheck(env, ctx, order.khqr_md5);
  if (r.error) return { checked: true, error: r.error, lowBudget: !!r.quota };
  if (!r.paid) return { checked: true, paid: false };

  // The MD5 is unique to this order's QR; still make sure the money went to
  // our account and covers the price before unlocking the order.
  const tx = r.tx || {};
  const want = chargeCents(env, order) / 100;
  const okAccount = !tx.toAccountId || tx.toAccountId === env.BAKONG_ACCOUNT_ID;
  const okAmount = tx.amount === undefined || (String(tx.currency || "USD").toUpperCase() === "USD" && Number(tx.amount) + 0.001 >= want);
  if (!okAccount || !okAmount) {
    notifyTelegram(env, ctx, `⚠️ Bakong payment for ${order.id} (${paymentRef(order.id)}) doesn't match — ` +
      `${tx.amount} ${tx.currency} to ${tx.toAccountId}. Please check it by hand.`);
    return { checked: true, paid: false, mismatch: true };
  }
  const res = await markOrderPaid(env, order.id, "bakong");
  if (res.ok) {
    try {
      await env.DB.prepare("UPDATE orders SET bakong_hash = ? WHERE id = ?").bind(String(tx.hash || "").slice(0, 100), order.id).run();
    } catch { /* ignore */ }
    notifyTelegram(env, ctx, `💰 Paid automatically (Bakong): ${order.id} (${paymentRef(order.id)})\n` +
      `${order.template_id}${order.plan ? ` · ${order.plan}` : ""} · ${usd(orderCents(order))}\n` +
      `From: ${tx.fromAccountId || "—"} · ${order.phone || order.email || ""}`);
  }
  return { checked: true, paid: true };
}

// POST /api/orders/check { orderId, now } — the pay page asks every ~10 s;
// Bakong is only asked when this order is due. `now: true` (the "I've paid"
// button) shortens the gap to 10 s.
async function orderCheck(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const order = await env.DB.prepare(`SELECT ${ORDER_PAY_COLUMNS} FROM orders WHERE id = ?`)
    .bind(String(body.orderId || "")).first();
  if (!order) return json({ error: "Order not found" }, 404);
  const pending = ["pending_payment", "slip_uploaded"].includes(order.status);
  if (!pending || !env.BAKONG_TOKEN || !order.khqr_created) return json({ status: order.status, auto: pending && !!env.BAKONG_TOKEN });

  const age = Date.now() - order.khqr_created;
  if (age > PAGE_CHECK_WINDOW_MS && !body.now) return json({ status: order.status, auto: false });
  const gap = body.now ? 10 * 1000 : age < 3 * 60 * 1000 ? 20 * 1000 : 45 * 1000;
  const r = await checkOrderPayment(env, ctx, order, gap, BAKONG_RESERVE);
  return json({ status: r.paid ? "paid" : order.status, auto: !r.lowBudget, checked: r.checked });
}

// Cron: orders whose QR was made in the last 3 hours and are still unpaid,
// each asked at most every 15 minutes — for customers who closed the page.
async function bakongSweep(env, ctx) {
  if (!env.BAKONG_TOKEN) return;
  const since = Date.now() - SWEEP_WINDOW_MS;
  let rows;
  try {
    ({ results: rows } = await env.DB.prepare(
      `SELECT ${ORDER_PAY_COLUMNS} FROM orders WHERE status IN ('pending_payment', 'slip_uploaded') AND khqr_created > ? ORDER BY khqr_created DESC LIMIT 10`
    ).bind(since).all());
  } catch {
    return; // migration 0010 not applied yet
  }
  for (const order of rows) {
    await checkOrderPayment(env, ctx, order, 14 * 60 * 1000, 4);
  }
}

// Reject a slip → back to 'pending_payment' so the customer can re-pay / re-upload.
async function rejectOrderPayment(env, orderId) {
  const order = await env.DB.prepare("SELECT id, status FROM orders WHERE id = ?").bind(orderId).first();
  if (!order) return { ok: false, error: "Order not found" };
  if (!["slip_uploaded", "pending_payment"].includes(order.status)) {
    return { ok: false, error: `Order is '${order.status}'` };
  }
  await env.DB.prepare("UPDATE orders SET status = 'pending_payment' WHERE id = ?").bind(orderId).run();
  return { ok: true, orderId, status: "pending_payment" };
}

// One sanitizer for every path that accepts couple-submitted wedding details
// (intake form and the customer editor), so the field rules can't drift.
function sanitizeIntake(body) {
  return {
    coupleA: String(body.coupleA || "").trim().slice(0, 80),
    coupleB: String(body.coupleB || "").trim().slice(0, 80),
    coupleAKm: String(body.coupleAKm || "").trim().slice(0, 80),
    coupleBKm: String(body.coupleBKm || "").trim().slice(0, 80),
    dateISO: String(body.dateISO || "").trim().slice(0, 40),
    venueName: String(body.venueName || "").trim().slice(0, 120),
    venueAddress: String(body.venueAddress || "").trim().slice(0, 300),
    mapsUrl: String(body.mapsUrl || "").trim().slice(0, 500),
    hashtag: String(body.hashtag || "").trim().slice(0, 80),
    contact: String(body.contact || "").trim().slice(0, 120),
    notes: String(body.notes || "").trim().slice(0, 2000),
  };
}

// Couple's design choices from the editor. Whitelisted so arbitrary CSS/JS
// can never reach the invitation page.
function sanitizeStyle(raw) {
  if (!raw || typeof raw !== "object") return null;
  const style = {};
  if (/^#[0-9a-fA-F]{6}$/.test(raw.bg || "")) style.bg = raw.bg.toLowerCase();
  if (["classic", "romantic", "modern", "royal", "minimal"].includes(raw.fontPair)) {
    style.fontPair = raw.fontPair;
  }
  // Khmer face pairing (bilingual templates); "classic" is the template default.
  if (["traditional", "elegant", "soft", "bold"].includes(raw.kmFont)) {
    style.kmFont = raw.kmFont;
  }
  const fs = parseFloat(raw.fontScale);
  if (!isNaN(fs)) style.fontScale = Math.min(1.25, Math.max(0.85, fs));
  // "simple" drops the template's cover decorations (sakura-romance).
  if (raw.heroDecor === "simple") style.heroDecor = "simple";
  return Object.keys(style).length ? style : null;
}

// Gallery captions, keyed by photo URL rather than by position — a caption
// then survives the couple deleting or reordering their photos. Keys that no
// longer match a photo are simply ignored when rendering.
function sanitizeCaptions(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [url, text] of Object.entries(raw).slice(0, 40)) {
    const caption = String(text == null ? "" : text).trim().slice(0, 180);
    if (caption && typeof url === "string" && url.length <= 500) out[url] = caption;
  }
  return out;
}

// Couple's custom order-of-day (from the /edit editor's sample dropdown +
// their own add/edit/delete/reorder). Rows without a title are dropped.
// The *Km fields are optional Khmer versions for bilingual templates
// (classic-elegance); they are only stored when filled in.
function sanitizeSchedule(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).map((item) => {
    const row = {
      time: String((item && item.time) || "").trim().slice(0, 40),
      title: String((item && item.title) || "").trim().slice(0, 80),
      desc: String((item && item.desc) || "").trim().slice(0, 200),
    };
    const km = {
      timeKm: String((item && item.timeKm) || "").trim().slice(0, 40),
      titleKm: String((item && item.titleKm) || "").trim().slice(0, 120),
      descKm: String((item && item.descKm) || "").trim().slice(0, 300),
    };
    for (const [k, v] of Object.entries(km)) if (v) row[k] = v;
    return row;
  }).filter((item) => item.title);
}

// Couple's story milestones. Same shape as the schedule but keyed by year
// rather than clock time — kept separate so editing one can never disturb
// the other. Rows without a title are dropped.
// Same shape as sanitizeSchedule: optional Khmer (whenKm/titleKm/descKm)
// is kept only when filled in.
function sanitizeJourney(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).map((item) => {
    const row = {
      when: String((item && item.when) || "").trim().slice(0, 40),
      title: String((item && item.title) || "").trim().slice(0, 80),
      desc: String((item && item.desc) || "").trim().slice(0, 200),
    };
    const km = {
      whenKm: String((item && item.whenKm) || "").trim().slice(0, 40),
      titleKm: String((item && item.titleKm) || "").trim().slice(0, 120),
      descKm: String((item && item.descKm) || "").trim().slice(0, 300),
    };
    for (const [k, v] of Object.entries(km)) if (v) row[k] = v;
    return row;
  }).filter((item) => item.title);
}

// Phone and Telegram become href attributes, so escaping the text is not
// enough — a "javascript:" typed into either would survive HTML-escaping and
// still run. Build the URL ourselves from the parts we recognize instead of
// trusting what was typed.
function safeTelHref(raw) {
  const digits = String(raw || "").replace(/[^\d+]/g, "").slice(0, 20);
  return /^\+?\d{5,}$/.test(digits) ? "tel:" + digits : "";
}
function safeTelegramHref(raw) {
  const v = String(raw || "").trim();
  if (!v) return "";
  // Accept "@name", "name", "t.me/name" or a full https://t.me/name link.
  const m = v.match(/(?:^|t\.me\/|telegram\.me\/)@?([A-Za-z0-9_]{3,32})$/);
  return m ? "https://t.me/" + m[1] : "";
}

function sanitizeContacts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 4).map((c) => ({
    name: String((c && c.name) || "").trim().slice(0, 80),
    role: String((c && c.role) || "").trim().slice(0, 60),
    // Keep what they typed for the editor to show, plus the vetted href the
    // invitation actually links to.
    phone: String((c && c.phone) || "").trim().slice(0, 40),
    telegram: String((c && c.telegram) || "").trim().slice(0, 120),
    phoneHref: safeTelHref(c && c.phone),
    telegramHref: safeTelegramHref(c && c.telegram),
  })).filter((c) => c.name);
}

function deriveDateDisplay(dateISO) {
  const d = new Date(dateISO);
  if (isNaN(d)) return null;
  return `${String(d.getDate()).padStart(2, "0")} · ${String(d.getMonth() + 1).padStart(2, "0")} · ${d.getFullYear()}`;
}

// Merges new couple-submitted fields into a live invitation's config.
// The slug never changes — distributed guest links and QRs must keep working.
async function updateInviteConfig(env, invite, fields) {
  const config = { ...JSON.parse(invite.config_json), ...fields };
  delete config.contact;
  delete config.notes;
  if (config.dateISO) {
    config.dateDisplay = deriveDateDisplay(config.dateISO) || config.dateDisplay;
  }
  await env.DB.prepare("UPDATE invites SET config_json = ? WHERE slug = ?")
    .bind(JSON.stringify(config), invite.slug).run();
  return config;
}

// Publishes an order's invitation from its intake data (+ overrides) and
// issues the customer access code. Used by intake auto-publish and admin.
async function publishOrder(env, order, overrides, origin) {
  const intake = order.intake_json ? JSON.parse(order.intake_json) : {};
  const config = { ...intake, ...(overrides || {}) };
  delete config.contact;
  delete config.notes;
  if (!config.dateDisplay && config.dateISO) {
    config.dateDisplay = deriveDateDisplay(config.dateISO);
  }
  if (!config.eventType) {
    try {
      const row = await env.DB.prepare("SELECT event_type FROM orders WHERE id = ?").bind(order.id).first();
      if (row && EVENT_TYPES.includes(row.event_type)) config.eventType = row.event_type;
    } catch { /* pre-0011 schema */ }
  }

  let slug = slugify(overrides?.slug || `${config.coupleA}-${config.coupleB}`);
  delete config.slug;
  if (!slug) return { error: "Could not derive a slug" };
  const taken = await getInvite(env, slug);
  if (taken) slug = `${slug}-${randHex(2)}`;

  const dashKey = randHex(12);
  await env.DB.prepare(
    "INSERT INTO invites (slug, order_id, template_id, config_json, dash_key) VALUES (?, ?, ?, ?, ?)"
  ).bind(slug, order.id, order.template_id, JSON.stringify(config), dashKey).run();

  const accessCode = order.access_code || newAccessCode();
  await env.DB.prepare("UPDATE orders SET status = 'published', access_code = ? WHERE id = ?")
    .bind(accessCode, order.id).run();

  return {
    slug,
    accessCode,
    inviteUrl: `${origin}/i/${slug}/`,
    dashboardUrl: `${origin}/dash/${slug}?key=${dashKey}`,
  };
}

// Customer portal existence check: access code → order status only.
// Sensitive links are NOT returned here — they require Telegram OTP (/api/auth/*).
async function accessLookup(env, url) {
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  if (!code) return json({ error: "Code required" }, 400);

  const order = await env.DB.prepare(
    "SELECT id, status FROM orders WHERE access_code = ?"
  ).bind(code).first();
  if (!order) return json({ found: false });

  return json({ found: true, status: order.status, orderId: order.id });
}

/* ────────────────────────────────────────────────────────────
   Telegram-OTP login for the customer portal
   Flow:  access code  →  (link Telegram once)  →  OTP  →  30-day session
   ──────────────────────────────────────────────────────────── */

// A per-isolate cache of the bot's @username (used to build the t.me deep link).
let BOT_USERNAME = null;
async function botUsername(env) {
  if (BOT_USERNAME) return BOT_USERNAME;
  if (!env.TELEGRAM_BOT_TOKEN) return null;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getMe`);
    const d = await r.json();
    if (d.ok) BOT_USERNAME = d.result.username;
  } catch { /* leave null — caller handles */ }
  return BOT_USERNAME;
}

function clientIp(request) { return request.headers.get("CF-Connecting-IP") || "0.0.0.0"; }

// Fixed-window rate limiter backed by D1. Returns true when the caller is over the limit.
async function overLimit(env, key, max, windowSec) {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare("SELECT count, reset_at FROM auth_throttle WHERE key = ?").bind(key).first();
  if (!row || row.reset_at < now) {
    await env.DB.prepare("INSERT OR REPLACE INTO auth_throttle (key, count, reset_at) VALUES (?, 1, ?)")
      .bind(key, now + windowSec).run();
    return false;
  }
  if (row.count >= max) return true;
  await env.DB.prepare("UPDATE auth_throttle SET count = count + 1 WHERE key = ?").bind(key).run();
  return false;
}

// Session cookie: HMAC-signed "orderId.exp.sig" — no DB row needed.
function sessionKey(env) { return env.SESSION_SECRET || env.TELEGRAM_BOT_TOKEN || "insecure-dev-key"; }

async function hmacB64(keyStr, msg) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(keyStr), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

async function makeSession(env, orderId) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = `${orderId}.${exp}`;
  return `${payload}.${await hmacB64(sessionKey(env), payload)}`;
}

async function readSession(env, request) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)mi_sess=([^;]+)/);
  if (!m) return null;
  const parts = decodeURIComponent(m[1]).split(".");
  if (parts.length !== 3) return null;
  const [orderId, exp, sig] = parts;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return null;
  const good = await hmacB64(sessionKey(env), `${orderId}.${exp}`);
  return good === sig ? orderId : null;
}

// `Secure` only over https — otherwise browsers won't set/clear the cookie on
// a local http dev server, which breaks sign-in and sign-out during testing.
function cookieSecure(url) { return url && url.protocol === "https:" ? "; Secure" : ""; }
function sessionCookie(token, url) {
  return `mi_sess=${encodeURIComponent(token)}; HttpOnly${cookieSecure(url)}; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}`;
}
function clearSessionCookie(url) {
  return `mi_sess=; HttpOnly${cookieSecure(url)}; SameSite=Lax; Path=/; Max-Age=0`;
}
function jsonCookie(data, cookie, status = 200) {
  const headers = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store" });
  for (const c of [].concat(cookie || [])) headers.append("Set-Cookie", c);
  return new Response(JSON.stringify(data), { status, headers });
}

/* Account session (mi_acct): which customer is signed in. Separate from
   mi_sess, which still names the one order edit.html works on — so the
   editor and every /api/my-invite endpoint are unchanged. The payload is
   prefixed "acct:" so the two cookie values can never be swapped. */
async function makeAcctSession(env, customerId) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = `acct:${customerId}.${exp}`;
  return `${customerId}.${exp}.${await hmacB64(sessionKey(env), payload)}`;
}
async function readAcctSession(env, request) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)mi_acct=([^;]+)/);
  if (!m) return null;
  const parts = decodeURIComponent(m[1]).split(".");
  if (parts.length !== 3) return null;
  const [customerId, exp, sig] = parts;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return null;
  const good = await hmacB64(sessionKey(env), `acct:${customerId}.${exp}`);
  return good === sig ? customerId : null;
}
function acctCookie(token, url) {
  return `mi_acct=${encodeURIComponent(token)}; HttpOnly${cookieSecure(url)}; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}`;
}
function clearAcctCookie(url) {
  return `mi_acct=; HttpOnly${cookieSecure(url)}; SameSite=Lax; Path=/; Max-Age=0`;
}

// The account for a Telegram chat, created on first sight. Orders already
// linked to that chat (old access-code logins) are attached if unclaimed.
async function customerForChat(env, chatId, name) {
  chatId = String(chatId);
  let row = await env.DB.prepare("SELECT id FROM customers WHERE tg_chat_id = ?").bind(chatId).first();
  if (!row) {
    const id = `cus_${randHex(8)}`;
    await env.DB.prepare("INSERT OR IGNORE INTO customers (id, tg_chat_id, tg_name) VALUES (?, ?, ?)")
      .bind(id, chatId, name || null).run();
    row = await env.DB.prepare("SELECT id FROM customers WHERE tg_chat_id = ?").bind(chatId).first();
  } else if (name) {
    await env.DB.prepare("UPDATE customers SET tg_name = ? WHERE id = ?").bind(name, row.id).run();
  }
  await env.DB.prepare("UPDATE orders SET customer_id = ? WHERE tg_chat_id = ? AND customer_id IS NULL")
    .bind(row.id, chatId).run();
  return row.id;
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function otpHash(env, orderId, otp) { return sha256Hex(`${orderId}:${otp}:${sessionKey(env)}`); }

async function sendTelegram(env, chatId, text) {
  if (!env.TELEGRAM_BOT_TOKEN) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    return r.ok;
  } catch { return false; }
}

// Create + store + deliver a 6-digit OTP to a linked order. Reuses a code < 30s old.
async function issueOtp(env, order) {
  const now = Math.floor(Date.now() / 1000);
  const existing = await env.DB.prepare("SELECT sent_at FROM auth_otps WHERE order_id = ?").bind(order.id).first();
  if (existing && now - existing.sent_at < 30) return true; // just sent one — don't spam
  const otp = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
  await env.DB.prepare(
    "INSERT OR REPLACE INTO auth_otps (order_id, code_hash, expires_at, attempts, sent_at) VALUES (?, ?, ?, 0, ?)"
  ).bind(order.id, await otpHash(env, order.id, otp), now + 300, now).run();
  return sendTelegram(env, order.tg_chat_id,
    `🔐 Your Weditation login code is: ${otp}\n\n` +
    `👉 Go back to the website and type this code to sign in.\n` +
    `សូមត្រឡប់ទៅគេហទំព័រវិញ ហើយបញ្ចូលលេខកូដនេះ ដើម្បីចូលគណនី។\n\nIt expires in 5 minutes. Never share it with anyone — we will never ask you for it. If you didn't request it, you can ignore this message.`);
}

// Build the status-appropriate portal links for a signed-in order.
async function portalLinks(env, url, orderId) {
  const order = await env.DB.prepare("SELECT id, status FROM orders WHERE id = ?").bind(orderId).first();
  if (!order) return { status: null };
  const invite = await env.DB.prepare(
    "SELECT slug, dash_key FROM invites WHERE order_id = ? ORDER BY created_at DESC LIMIT 1"
  ).bind(orderId).first();
  return {
    status: order.status,
    orderId: order.id,
    inviteUrl: invite ? `${url.origin}/i/${invite.slug}/` : null,
    dashboardUrl: invite ? `${url.origin}/dash/${invite.slug}?key=${invite.dash_key}` : null,
  };
}

// POST /api/auth/start { code } → { step:"otp" } (linked) or { step:"link", linkUrl } (needs linking)
async function authStart(request, env, ctx, url) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const code = String(body.code || "").trim().toUpperCase();
  if (!code) return json({ error: "Code required" }, 400);

  if (await overLimit(env, `start:ip:${clientIp(request)}`, 12, 600)) {
    return json({ error: "Too many attempts — please wait a few minutes and try again." }, 429);
  }

  const order = await env.DB.prepare(
    "SELECT id, status, tg_chat_id FROM orders WHERE access_code = ?"
  ).bind(code).first();
  if (!order) return json({ found: false, error: "Code not found — please check it and try again." }, 404);

  if (!env.TELEGRAM_BOT_TOKEN) {
    return json({ error: "Sign-in is temporarily unavailable. Please contact us on Telegram." }, 503);
  }

  // Local dev: Telegram delivers /start to the bot's registered webhook, which
  // points at production — it can never reach localhost, so the deep-link
  // handshake would hang forever. Link straight to the owner's chat instead;
  // outbound OTP sends still work from wrangler dev, so login proceeds normally.
  if (!order.tg_chat_id && env.TELEGRAM_CHAT_ID &&
      ["localhost", "127.0.0.1"].includes(url.hostname)) {
    await env.DB.prepare("UPDATE orders SET tg_chat_id = ? WHERE id = ?")
      .bind(String(env.TELEGRAM_CHAT_ID), order.id).run();
    order.tg_chat_id = String(env.TELEGRAM_CHAT_ID);
  }

  if (order.tg_chat_id) {
    if (await overLimit(env, `otp:${order.id}`, 5, 600)) {
      return json({ error: "Too many code requests — please wait a few minutes." }, 429);
    }
    if (!(await issueOtp(env, order))) {
      return json({ error: "Couldn't send your code via Telegram. Please contact us." }, 502);
    }
    return json({ step: "otp", orderId: order.id });
  }

  // Not linked yet — mint a one-time token for the t.me deep link.
  const token = randHex(16);
  await env.DB.prepare("UPDATE orders SET link_token = ? WHERE id = ?").bind(token, order.id).run();
  const uname = await botUsername(env);
  return json({
    step: "link",
    orderId: order.id,
    botUsername: uname,
    linkToken: token,
    linkUrl: uname ? `https://t.me/${uname}?start=${token}` : null,
  });
}

// GET /api/auth/link-status?token=... → polled after the user opens Telegram.
// Once the webhook has captured their chat_id, this sends the OTP.
async function authLinkStatus(request, env, ctx, url) {
  const token = String(url.searchParams.get("token") || "");
  if (!token) return json({ error: "token required" }, 400);
  const order = await env.DB.prepare(
    "SELECT id, status, tg_chat_id FROM orders WHERE link_token = ?"
  ).bind(token).first();
  if (!order) return json({ linked: false, found: false });
  if (!order.tg_chat_id) return json({ linked: false });
  if (!(await overLimit(env, `otp:${order.id}`, 5, 600))) await issueOtp(env, order);
  return json({ linked: true, orderId: order.id });
}

// POST /api/auth/verify { orderId, otp } → sets the session cookie + returns links.
async function authVerify(request, env, url) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const orderId = String(body.orderId || "");
  const otp = String(body.otp || "").trim();
  if (!orderId || !otp) return json({ error: "Enter the 6-digit code." }, 400);

  const row = await env.DB.prepare(
    "SELECT code_hash, expires_at, attempts FROM auth_otps WHERE order_id = ?"
  ).bind(orderId).first();
  if (!row) return json({ error: "No active code — request a new one." }, 400);
  const now = Math.floor(Date.now() / 1000);
  if (row.expires_at < now) {
    await env.DB.prepare("DELETE FROM auth_otps WHERE order_id = ?").bind(orderId).run();
    return json({ error: "That code expired — request a new one." }, 400);
  }
  if (row.attempts >= 5) {
    await env.DB.prepare("DELETE FROM auth_otps WHERE order_id = ?").bind(orderId).run();
    return json({ error: "Too many wrong tries — request a new code." }, 429);
  }
  if ((await otpHash(env, orderId, otp)) !== row.code_hash) {
    await env.DB.prepare("UPDATE auth_otps SET attempts = attempts + 1 WHERE order_id = ?").bind(orderId).run();
    return json({ error: "Incorrect code — please try again." }, 401);
  }

  await env.DB.prepare("DELETE FROM auth_otps WHERE order_id = ?").bind(orderId).run();
  await env.DB.prepare("UPDATE orders SET link_token = NULL WHERE id = ?").bind(orderId).run();
  const links = await portalLinks(env, url, orderId);
  const cookies = [sessionCookie(await makeSession(env, orderId), url)];
  // An access-code login also signs in to the account of the Telegram chat
  // that received the code, so the couple lands on all their invitations.
  const order = await env.DB.prepare("SELECT tg_chat_id FROM orders WHERE id = ?").bind(orderId).first();
  if (order && order.tg_chat_id) {
    const customerId = await customerForChat(env, order.tg_chat_id);
    await env.DB.prepare("UPDATE customers SET last_login_at = datetime('now') WHERE id = ?").bind(customerId).run();
    cookies.push(acctCookie(await makeAcctSession(env, customerId), url));
  }
  return jsonCookie(Object.assign({ ok: true }, links), cookies);
}

// GET /api/auth/me → links for the current session (returning visitors skip the code).
async function authMe(request, env, url) {
  const orderId = await readSession(env, request);
  const body = orderId ? Object.assign({ ok: true }, await portalLinks(env, url, orderId)) : { ok: false };
  return new Response(JSON.stringify(body), {
    status: orderId ? 200 : 401,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// POST /api/auth/logout
function authLogout(url) { return jsonCookie({ ok: true }, [clearSessionCookie(url), clearAcctCookie(url)]); }

/* ────────────────────────────────────────────────────────────
   Customer accounts
   Log in:  "Continue with Telegram" → t.me/<bot>?start=login_<token>
            → bot sends a 6-digit code → code typed here → mi_acct cookie.
   The account page lists every order the customer owns; opening one sets
   the per-order mi_sess cookie that edit.html already uses. An access code
   from before accounts existed claims that order into the account.
   ──────────────────────────────────────────────────────────── */

const LOGIN_TOKEN_TTL = 600; // 10 minutes to press Start and type the code

// Shared OTP check for account logins (auth_otps is keyed by customer id here).
async function checkOtp(env, key, otp) {
  const row = await env.DB.prepare(
    "SELECT code_hash, expires_at, attempts FROM auth_otps WHERE order_id = ?"
  ).bind(key).first();
  if (!row) return { error: "No active code — tap Resend.", status: 400 };
  const now = Math.floor(Date.now() / 1000);
  if (row.expires_at < now || row.attempts >= 5) {
    await env.DB.prepare("DELETE FROM auth_otps WHERE order_id = ?").bind(key).run();
    return row.attempts >= 5
      ? { error: "Too many wrong tries — tap Resend for a new code.", status: 429 }
      : { error: "That code expired — tap Resend for a new one.", status: 400 };
  }
  if ((await otpHash(env, key, otp)) !== row.code_hash) {
    await env.DB.prepare("UPDATE auth_otps SET attempts = attempts + 1 WHERE order_id = ?").bind(key).run();
    return { error: "Incorrect code — please try again.", status: 401 };
  }
  await env.DB.prepare("DELETE FROM auth_otps WHERE order_id = ?").bind(key).run();
  return null;
}

async function loginToken(env, token) {
  if (!/^[0-9a-f]{32}$/.test(token || "")) return null;
  const row = await env.DB.prepare("SELECT token, created_at, customer_id FROM login_tokens WHERE token = ?")
    .bind(token).first();
  if (!row || row.created_at < Math.floor(Date.now() / 1000) - LOGIN_TOKEN_TTL) return null;
  return row;
}

async function sendLoginCode(env, customerId) {
  if (await overLimit(env, `otp:${customerId}`, 5, 600)) return "limit";
  const c = await env.DB.prepare("SELECT tg_chat_id FROM customers WHERE id = ?").bind(customerId).first();
  if (!c || !c.tg_chat_id) return "nochat";
  return (await issueOtp(env, { id: customerId, tg_chat_id: c.tg_chat_id })) ? "sent" : "failed";
}

// POST /api/account/login/start → { token, linkUrl }
async function accountLoginStart(request, env, url) {
  if (await overLimit(env, `start:ip:${clientIp(request)}`, 12, 600)) {
    return json({ error: "Too many attempts — please wait a few minutes and try again." }, 429);
  }
  if (!env.TELEGRAM_BOT_TOKEN) {
    return json({ error: "Sign-in is temporarily unavailable. Please contact us on Telegram." }, 503);
  }
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare("DELETE FROM login_tokens WHERE created_at < ?").bind(now - LOGIN_TOKEN_TTL).run();
  const token = randHex(16);
  await env.DB.prepare("INSERT INTO login_tokens (token, created_at) VALUES (?, ?)").bind(token, now).run();

  // Local dev: Telegram's /start goes to the production webhook and never
  // reaches localhost, so sign in as the owner's chat straight away.
  if (env.TELEGRAM_CHAT_ID && ["localhost", "127.0.0.1"].includes(url.hostname)) {
    const customerId = await customerForChat(env, env.TELEGRAM_CHAT_ID);
    await env.DB.prepare("UPDATE login_tokens SET customer_id = ? WHERE token = ?").bind(customerId, token).run();
    await sendLoginCode(env, customerId);
  }

  const uname = await botUsername(env);
  return json({ ok: true, token, linkUrl: uname ? `https://t.me/${uname}?start=login_${token}` : null });
}

// Bot side of the login: /start login_<token> from the customer's Telegram.
async function tgLoginStart(env, ctx, msg, token) {
  const chatId = msg.chat.id;
  const row = await loginToken(env, token);
  if (!row) {
    ctx.waitUntil(sendTelegram(env, chatId,
      "This login link has expired. Go back to the website and tap “Continue with Telegram” again."));
    return json({ ok: true });
  }
  const name = msg.from && msg.from.first_name ? String(msg.from.first_name).slice(0, 60) : null;
  const customerId = await customerForChat(env, chatId, name);
  await env.DB.prepare("UPDATE login_tokens SET customer_id = ? WHERE token = ?").bind(customerId, token).run();
  await sendLoginCode(env, customerId);
  return json({ ok: true });
}

// GET /api/account/login/status?token= → { ready } once Start was pressed.
async function accountLoginStatus(env, url) {
  const row = await loginToken(env, String(url.searchParams.get("token") || ""));
  if (!row) return json({ expired: true });
  return json({ ready: !!row.customer_id });
}

// POST /api/account/login/resend { token }
async function accountLoginResend(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const row = await loginToken(env, String(body.token || ""));
  if (!row || !row.customer_id) return json({ error: "This login has expired — start again." }, 400);
  const r = await sendLoginCode(env, row.customer_id);
  if (r === "limit") return json({ error: "Too many code requests — please wait a few minutes." }, 429);
  if (r !== "sent") return json({ error: "Couldn't send your code via Telegram. Please contact us." }, 502);
  return json({ ok: true });
}

// POST /api/account/login/verify { token, otp } → sets mi_acct.
async function accountLoginVerify(request, env, url) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const otp = String(body.otp || "").trim();
  const row = await loginToken(env, String(body.token || ""));
  if (!row || !row.customer_id) return json({ error: "This login has expired — start again." }, 400);
  if (!otp) return json({ error: "Enter the 6-digit code." }, 400);
  const bad = await checkOtp(env, row.customer_id, otp);
  if (bad) return json({ error: bad.error }, bad.status);
  await env.DB.prepare("DELETE FROM login_tokens WHERE token = ?").bind(row.token).run();
  await env.DB.prepare("UPDATE customers SET last_login_at = datetime('now') WHERE id = ?").bind(row.customer_id).run();
  return jsonCookie({ ok: true }, acctCookie(await makeAcctSession(env, row.customer_id), url));
}

// GET /api/account → the signed-in customer and every invitation they own.
async function accountGet(request, env, url) {
  const customerId = await readAcctSession(env, request);
  if (!customerId) return json({ ok: false }, 401);
  const customer = await env.DB.prepare("SELECT id, tg_name FROM customers WHERE id = ?").bind(customerId).first();
  if (!customer) return jsonCookie({ ok: false }, clearAcctCookie(url), 401);

  const { results } = await env.DB.prepare(
    `SELECT o.id, o.status, o.template_id, o.intake_json, o.created_at,
            i.slug, i.dash_key, i.config_json
       FROM orders o LEFT JOIN invites i ON i.order_id = o.id
      WHERE o.customer_id = ? AND o.upgrade_of IS NULL
      ORDER BY o.created_at DESC, i.created_at DESC`
  ).bind(customerId).all();

  let names = {};
  try {
    const tpl = await (await env.ASSETS.fetch(new URL("/templates.json", url))).json();
    tpl.forEach((t) => { names[t.id] = t.name; });
  } catch { /* names are cosmetic */ }

  const seen = new Set();
  const invitations = [];
  for (const r of results || []) {
    if (seen.has(r.id)) continue; // an order with several invites: newest only
    seen.add(r.id);
    let cfg = {};
    try { cfg = JSON.parse(r.config_json || r.intake_json || "{}"); } catch { /* keep empty */ }
    invitations.push({
      orderId: r.id,
      status: r.status,
      templateName: names[r.template_id] || r.template_id,
      couple: cfg.coupleA && cfg.coupleB ? `${cfg.coupleA} & ${cfg.coupleB}` : "",
      date: cfg.dateDisplay || cfg.dateISO || "",
      inviteUrl: r.slug ? `${url.origin}/i/${r.slug}/` : null,
      dashboardUrl: r.slug ? `${url.origin}/dash/${r.slug}?key=${r.dash_key}` : null,
    });
  }
  return json({ ok: true, name: customer.tg_name || "", invitations });
}

async function ownedOrder(env, request, orderId) {
  const customerId = await readAcctSession(env, request);
  if (!customerId) return { status: 401 };
  const order = await env.DB.prepare("SELECT id FROM orders WHERE id = ? AND customer_id = ?")
    .bind(String(orderId || ""), customerId).first();
  return order ? { order } : { status: 404 };
}

// POST /api/account/open { orderId } → mi_sess for that order (edit.html).
async function accountOpen(request, env, url) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const { order, status } = await ownedOrder(env, request, body.orderId);
  if (!order) return json({ error: status === 401 ? "Please sign in again." : "Invitation not found" }, status);
  return jsonCookie(Object.assign({ ok: true }, await portalLinks(env, url, order.id)),
    sessionCookie(await makeSession(env, order.id), url));
}

// POST /api/account/claim { code } → adds an order bought before accounts
// existed (or while signed out) to this account, using its access code.
async function accountClaim(request, env) {
  const customerId = await readAcctSession(env, request);
  if (!customerId) return json({ error: "Please sign in again." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const code = String(body.code || "").trim().toUpperCase();
  if (!code) return json({ error: "Enter the access code." }, 400);
  if (await overLimit(env, `claim:${customerId}`, 10, 600) ||
      await overLimit(env, `start:ip:${clientIp(request)}`, 12, 600)) {
    return json({ error: "Too many attempts — please wait a few minutes and try again." }, 429);
  }
  const order = await env.DB.prepare("SELECT id, customer_id FROM orders WHERE access_code = ?").bind(code).first();
  if (!order) return json({ error: "Code not found — please check it and try again." }, 404);
  if (order.customer_id && order.customer_id !== customerId) {
    return json({ error: "This invitation already belongs to another account. Please contact us." }, 409);
  }
  await env.DB.prepare("UPDATE orders SET customer_id = ? WHERE id = ?").bind(customerId, order.id).run();
  return json({ ok: true, orderId: order.id });
}

// POST /api/tg-webhook — Telegram delivers updates here. Handles /start <token> linking.
async function tgWebhook(request, env, ctx) {
  if (env.TELEGRAM_WEBHOOK_SECRET &&
      request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.TELEGRAM_WEBHOOK_SECRET) {
    return new Response("forbidden", { status: 403 });
  }
  let update;
  try { update = await request.json(); } catch { return json({ ok: true }); }

  // Owner tapped an inline Approve / Reject button on a payment slip.
  if (update.callback_query) {
    return handlePaymentDecision(env, ctx, update.callback_query);
  }

  const msg = update.message || update.edited_message;
  const chatId = msg && msg.chat ? msg.chat.id : null;
  const text = msg && msg.text ? msg.text.trim() : "";

  if (chatId && text.startsWith("/start")) {
    const payload = text.split(/\s+/)[1];
    if (payload && payload.startsWith("login_")) {
      return tgLoginStart(env, ctx, msg, payload.slice(6));
    }
    if (payload) {
      const order = await env.DB.prepare(
        "SELECT id, tg_chat_id FROM orders WHERE link_token = ?"
      ).bind(payload).first();
      if (order && !order.tg_chat_id) {
        await env.DB.prepare("UPDATE orders SET tg_chat_id = ? WHERE id = ?").bind(String(chatId), order.id).run();
        ctx.waitUntil(sendTelegram(env, chatId,
          "✅ Linked! Your login codes will be sent here. Head back to the website and continue."));
        return json({ ok: true });
      }
      if (order && order.tg_chat_id) {
        ctx.waitUntil(sendTelegram(env, chatId, "This invitation is already linked to a Telegram account."));
        return json({ ok: true });
      }
    }
    ctx.waitUntil(sendTelegram(env, chatId,
      "👋 Welcome! To connect your invitation, tap the “Connect Telegram” button on the My-Invitation page."));
  }
  return json({ ok: true });
}

// Handle the owner's Approve / Reject tap on a slip review message.
async function handlePaymentDecision(env, ctx, cq) {
  const answer = (t) => tgAnswerCallback(env, cq.id, t);

  // Only the configured owner chat may approve/reject payments.
  if (!env.TELEGRAM_CHAT_ID || String(cq.from && cq.from.id) !== String(env.TELEGRAM_CHAT_ID)) {
    ctx.waitUntil(answer("Not authorized."));
    return json({ ok: true });
  }

  const m = String(cq.data || "").match(/^pay:(ok|no):(.+)$/);
  if (!m) { ctx.waitUntil(answer("")); return json({ ok: true }); }
  const [, action, orderId] = m;

  const result = action === "ok"
    ? await markOrderPaid(env, orderId)
    : await rejectOrderPayment(env, orderId);
  const label = action === "ok" ? "✅ Approved" : "❌ Rejected";
  const toast = result.ok ? label : (result.error || "Failed");
  ctx.waitUntil(answer(toast));

  // Reflect the outcome on the message and remove the buttons.
  if (cq.message) {
    const base = cq.message.caption || cq.message.text || "";
    const stamp = new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";
    const line = result.ok ? `${label} · ${stamp}` : `⚠️ ${toast}`;
    ctx.waitUntil(tgEditCaption(env, cq.message.chat.id, cq.message.message_id, `${base}\n\n${line}`));
  }
  return json({ ok: true });
}

function tgAnswerCallback(env, callbackId, text) {
  return fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackId, text: text || "" }),
  }).catch(() => {});
}

// Edit a photo message's caption and clear its inline keyboard.
function tgEditCaption(env, chatId, messageId, caption) {
  return fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/editMessageCaption`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId, message_id: messageId, caption,
      reply_markup: { inline_keyboard: [] },
    }),
  }).catch(() => {});
}

// Customer editor: resolve an order id to its order + latest invite.
async function orderById(env, orderId) {
  if (!orderId) return {};
  const order = await env.DB.prepare(
    "SELECT id, status, template_id, access_code, intake_json, plan FROM orders WHERE id = ?"
  ).bind(orderId).first();
  if (!order) return {};
  const invite = await env.DB.prepare(
    "SELECT slug, dash_key, config_json FROM invites WHERE order_id = ? ORDER BY created_at DESC LIMIT 1"
  ).bind(order.id).first();
  return { order, invite };
}

// GET /api/my-invite — current details for the editor page (session-authenticated).
async function myInviteGet(request, env, url) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  const { order, invite } = await orderById(env, orderId);
  if (!order || !invite) return json({ error: "Invitation not found" }, 404);
  const guestRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM guests WHERE slug = ?").bind(invite.slug).first();
  return json({
    ok: true,
    status: order.status,
    templateId: order.template_id,
    plan: order.plan || null,
    features: planFeatures(order.plan),
    guestCount: guestRow ? guestRow.n : 0,
    upgradePrice: usd(UPGRADE.cents),
    config: JSON.parse(invite.config_json),
    inviteUrl: `${url.origin}/i/${invite.slug}/`,
    dashboardUrl: `${url.origin}/dash/${invite.slug}?key=${invite.dash_key}`,
  });
}

// POST /api/my-invite/upgrade — Essential → Premium. Makes (or reuses) an
// upgrade order for the difference; the editor sends the couple to /pay.
async function myInviteUpgrade(request, env, ctx) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  const order = await env.DB.prepare(
    "SELECT id, plan, template_id, phone, email, customer_id FROM orders WHERE id = ?"
  ).bind(orderId).first();
  if (!order) return json({ error: "Invitation not found" }, 404);
  if (order.plan !== "essential") return json({ error: "Your invitation already has every Premium feature." }, 400);
  const open = await env.DB.prepare(
    "SELECT id FROM orders WHERE upgrade_of = ? AND status IN ('pending_payment', 'slip_uploaded') ORDER BY created_at DESC LIMIT 1"
  ).bind(order.id).first();
  if (open) return json({ ok: true, orderId: open.id });
  const id = `ord_${randHex(6)}`;
  await env.DB.prepare(
    `INSERT INTO orders (id, email, phone, template_id, agreed_at, status, plan, amount_total, currency, upgrade_of, customer_id)
     VALUES (?, ?, ?, ?, datetime('now'), 'pending_payment', 'upgrade', ?, 'USD', ?, ?)`
  ).bind(id, order.email, order.phone, order.template_id, UPGRADE.cents, order.id, order.customer_id).run();
  notifyTelegram(env, ctx, `⬆️ Upgrade started: ${order.id} → Premium ${usd(UPGRADE.cents)} — ${order.phone || order.email || ""}`);
  return json({ ok: true, orderId: id });
}

// POST /api/my-invite — couple edits their live invitation (session-authenticated).
async function myInvitePost(request, env, ctx, url) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  const { order, invite } = await orderById(env, orderId);
  if (!order || !invite) return json({ error: "Invitation not found" }, 404);

  const fields = sanitizeIntake(body);
  if (!fields.coupleA || !fields.coupleB || !fields.dateISO) {
    return json({ error: "Both names and the wedding date are required" }, 400);
  }
  // Always overwrite: empty style/schedule/story means "back to template defaults".
  fields.style = sanitizeStyle(body.style) || {};
  fields.schedule = sanitizeSchedule(body.schedule);
  fields.journey = sanitizeJourney(body.journey);
  fields.contacts = sanitizeContacts(body.contacts);
  fields.story = String(body.story || "").trim().slice(0, 4000);
  fields.galleryCaptions = sanitizeCaptions(body.galleryCaptions);
  // Empty dress code = the template's own attire text and palette.
  fields.dressCode = String(body.dressCode || "").trim().slice(0, 300);
  fields.dressCodeKm = String(body.dressCodeKm || "").trim().slice(0, 300);
  // Only an explicit false hides "Which part will you join?" on the RSVP.
  fields.rsvpParts = body.rsvpParts !== false;
  // Telegram alerts to the couple for each RSVP / wish; on unless switched off.
  fields.tgNotify = body.tgNotify !== false;
  // Wedding or engagement: swaps the templates' wedding wording.
  fields.eventType = EVENT_TYPES.includes(body.eventType) ? body.eventType : "wedding";
  // Gift section: the name under the couple's KHQR, and whether guests may
  // tell the couple what they sent (the gift ledger). The QR image itself is
  // an upload slot ("khqr").
  fields.khqrName = String(body.khqrName || "").trim().slice(0, 80);
  fields.giftReport = body.giftReport !== false;

  await updateInviteConfig(env, invite, fields);
  await env.DB.prepare("UPDATE orders SET intake_json = ? WHERE id = ?")
    .bind(JSON.stringify(fields), order.id).run();

  notifyTelegram(env, ctx,
    `✏️ Couple edited ${invite.slug}: ${fields.coupleA} & ${fields.coupleB} — ${fields.dateISO}\n${fields.venueName}`);

  return json({ ok: true, inviteUrl: `${url.origin}/i/${invite.slug}/` });
}

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB — generous for a phone camera shot
const MAX_MUSIC_BYTES = 8 * 1024 * 1024;  // 8 MB — a few minutes of compressed audio
const MAX_GALLERY_PHOTOS = 20;

// Multi-photo slots: upload slot → config key, R2 folder and size cap.
const PHOTO_LISTS = {
  gallery: { key: "gallery", dir: "gallery", max: MAX_GALLERY_PHOTOS, label: "Gallery" },
  prewedding: { key: "preWedding", dir: "prewedding", max: 10, label: "Pre-wedding" },
};

// POST /api/my-invite/photo — multipart upload: { slot: "hero"|"gallery", file }
// (session-authenticated). Stores the photo in R2 and appends/overwrites the
// couple's config so it shows up immediately on their live invitation.
async function myInvitePhotoUpload(request, env, url) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  const { order, invite } = await orderById(env, orderId);
  if (!order || !invite) return json({ error: "Invitation not found" }, 404);

  let form;
  try { form = await request.formData(); } catch { return json({ error: "Bad upload" }, 400); }
  const slot = String(form.get("slot") || "");
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "No file uploaded" }, 400);
  if (!["hero", "story", "groom", "bride", "anime", "groomnow", "bridenow", "music", "khqr"].includes(slot) &&
      !PHOTO_LISTS[slot]) {
    return json({ error: "Unknown upload slot" }, 400);
  }
  if ((slot === "music" || slot === "khqr") && !planFeatures(order.plan).premium) {
    return json({ error: "Music and the gift section are Premium features — upgrade to add them." }, 403);
  }

  // Music is the one audio slot; everything else must be an image.
  const isMusic = slot === "music";
  if (isMusic) {
    if (!file.type.startsWith("audio/")) {
      return json({ error: "Please upload an audio file (mp3, m4a or ogg)" }, 400);
    }
    if (file.size > MAX_MUSIC_BYTES) {
      return json({ error: "Track too large — please upload one under 8 MB" }, 400);
    }
  } else {
    if (!file.type.startsWith("image/")) return json({ error: "Please upload an image" }, 400);
    if (file.size > MAX_PHOTO_BYTES) {
      return json({ error: "Photo too large — please upload one under 10 MB" }, 400);
    }
  }

  const config = JSON.parse(invite.config_json);

  // Optional `replace`: the URL of a photo already in this list slot, swapped
  // in place for the new upload (the editor's re-crop) so it keeps its
  // position and caption.
  const replace = String(form.get("replace") || "");
  if (replace) {
    const current = PHOTO_LISTS[slot] && config[PHOTO_LISTS[slot].key];
    if (!Array.isArray(current) || !current.includes(replace)) {
      return json({ error: "That photo is no longer in your invitation — reload and try again." }, 400);
    }
  }

  // Common audio subtypes don't match their file extensions.
  const AUDIO_EXT = { mpeg: "mp3", "x-m4a": "m4a", mp4: "m4a", "x-wav": "wav" };
  const subtype = file.type.split("/")[1] || "";
  const ext = ((isMusic && AUDIO_EXT[subtype]) || subtype || (isMusic ? "mp3" : "jpg"))
    .replace(/[^a-z0-9]/gi, "").slice(0, 8) || (isMusic ? "mp3" : "jpg");
  // Single-file slots share one shape: fresh key each upload, old object
  // dropped. /photos/ is served `immutable`, so reusing a fixed key left
  // browsers showing the previous file forever.
  const SINGLE = {
    hero: "heroImage", story: "storyImage", music: "musicUrl",
    groom: "groomImage", bride: "brideImage", anime: "animeImage",
    groomnow: "groomNowImage", bridenow: "brideNowImage",
    khqr: "khqrImage",
  };
  let key;

  if (SINGLE[slot]) {
    key = `${invite.slug}/${slot}-${randHex(6)}.${ext}`;
    await deletePhotoUnlessShared(env, url.origin, invite.slug, config[SINGLE[slot]]);
  } else {
    const list = PHOTO_LISTS[slot];
    const photos = Array.isArray(config[list.key]) ? config[list.key] : [];
    if (!replace && photos.length >= list.max) {
      return json({ error: `${list.label} is full (${list.max} photos max) — remove one first.` }, 400);
    }
    key = `${invite.slug}/${list.dir}/${randHex(6)}.${ext}`;
  }

  await env.PHOTOS.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  const photoUrl = `${url.origin}/photos/${key}`;

  if (SINGLE[slot]) {
    config[SINGLE[slot]] = photoUrl;
  } else if (replace) {
    const listKey = PHOTO_LISTS[slot].key;
    config[listKey] = config[listKey].map((u) => (u === replace ? photoUrl : u));
    if (config.galleryCaptions && config.galleryCaptions[replace]) {
      config.galleryCaptions[photoUrl] = config.galleryCaptions[replace];
      delete config.galleryCaptions[replace];
    }
  } else {
    const listKey = PHOTO_LISTS[slot].key;
    config[listKey] = [...(Array.isArray(config[listKey]) ? config[listKey] : []), photoUrl];
  }
  await env.DB.prepare("UPDATE invites SET config_json = ? WHERE slug = ?")
    .bind(JSON.stringify(config), invite.slug).run();
  // After the config write, so a failed write never leaves it pointing at a
  // deleted file.
  if (replace) await deletePhotoUnlessShared(env, url.origin, invite.slug, replace);

  return json({ ok: true, url: photoUrl, config });
}

// Drops a photo's R2 object unless another invitation still shows it — a
// cloned invitation (clone-invite.sh, e.g. one per wedding date) shares its
// photos with the original.
async function deletePhotoUnlessShared(env, origin, slug, photoUrl) {
  const key = photoUrlToKey(origin, photoUrl);
  if (!key) return;
  const shared = await env.DB.prepare(
    "SELECT 1 FROM invites WHERE slug != ? AND instr(config_json, ?) > 0 LIMIT 1"
  ).bind(slug, photoUrl).first();
  if (!shared) await env.PHOTOS.delete(key).catch(() => {});
}

// POST /api/my-invite/photo/order — { slot: "gallery"|"prewedding", urls }.
// Saves a new order for a photo list. `urls` must be exactly the photos
// already in the list, just rearranged — never a way to add or drop one.
async function myInvitePhotoOrder(request, env) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  const { order, invite } = await orderById(env, orderId);
  if (!order || !invite) return json({ error: "Invitation not found" }, 404);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const list = PHOTO_LISTS[String(body.slot || "")];
  if (!list) return json({ error: "Unknown photo list" }, 400);

  const config = JSON.parse(invite.config_json);
  const current = Array.isArray(config[list.key]) ? config[list.key] : [];
  const urls = Array.isArray(body.urls) ? body.urls.map(String) : [];
  const same = urls.length === current.length && new Set(urls).size === urls.length &&
    urls.every((u) => current.includes(u));
  if (!same) return json({ error: "Your photos changed — reload and try again." }, 409);

  config[list.key] = urls;
  await env.DB.prepare("UPDATE invites SET config_json = ? WHERE slug = ?")
    .bind(JSON.stringify(config), invite.slug).run();
  return json({ ok: true });
}

// GET /api/my-invite/wishes — every wish on the signed-in couple's
// invitation, newest first, with ids so the editor can remove them.
async function myInviteWishes(request, env) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  const { invite } = await orderById(env, orderId);
  if (!invite) return json({ error: "Invitation not found" }, 404);
  const { results } = await env.DB.prepare(
    "SELECT id, who, message, created_at FROM wishes WHERE slug = ? ORDER BY id DESC LIMIT 500"
  ).bind(invite.slug).all();
  return json({ ok: true, wishes: results });
}

// POST /api/my-invite/wish/delete — { id }. Permanently removes one wish;
// the slug in the WHERE keeps a couple to their own invitation's wishes.
async function myInviteWishDelete(request, env) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  const { invite } = await orderById(env, orderId);
  if (!invite) return json({ error: "Invitation not found" }, 404);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const id = parseInt(body.id, 10);
  if (!id) return json({ error: "Which wish?" }, 400);
  const res = await env.DB.prepare("DELETE FROM wishes WHERE id = ? AND slug = ?")
    .bind(id, invite.slug).run();
  if (!res.meta.changes) return json({ error: "That wish was already removed." }, 404);
  return json({ ok: true });
}

// POST /api/my-invite/photo/delete — { url } (session-authenticated).
// Removes a hero/gallery photo from both R2 and the invite's config.
async function myInvitePhotoDelete(request, env, url) {
  const orderId = await readSession(env, request);
  if (!orderId) return json({ error: "Please sign in again." }, 401);
  const { order, invite } = await orderById(env, orderId);
  if (!order || !invite) return json({ error: "Invitation not found" }, 404);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const photoUrl = String(body.url || "");
  const key = photoUrlToKey(url.origin, photoUrl);
  const config = JSON.parse(invite.config_json);

  // Ownership is "this URL is in your own config", not "the R2 key starts with
  // your slug". Photos keep the key they were uploaded under, so a renamed
  // invitation would otherwise be unable to delete anything it already had.
  const owned = [
    config.heroImage, config.storyImage, config.musicUrl,
    config.groomImage, config.brideImage, config.animeImage,
    config.groomNowImage, config.brideNowImage, config.khqrImage,
  ].concat(Array.isArray(config.gallery) ? config.gallery : [],
    Array.isArray(config.preWedding) ? config.preWedding : []);
  if (!key || !owned.includes(photoUrl)) return json({ error: "Invalid photo" }, 400);

  if (config.heroImage === photoUrl) {
    delete config.heroImage;
  } else if (config.storyImage === photoUrl) {
    delete config.storyImage;
  } else if (config.musicUrl === photoUrl) {
    delete config.musicUrl;
  } else if (config.groomImage === photoUrl) {
    delete config.groomImage;
  } else if (config.brideImage === photoUrl) {
    delete config.brideImage;
  } else if (config.animeImage === photoUrl) {
    delete config.animeImage;
  } else if (config.groomNowImage === photoUrl) {
    delete config.groomNowImage;
  } else if (config.brideNowImage === photoUrl) {
    delete config.brideNowImage;
  } else if (config.khqrImage === photoUrl) {
    delete config.khqrImage;
  } else if (Array.isArray(config.preWedding) && config.preWedding.includes(photoUrl)) {
    config.preWedding = config.preWedding.filter((u) => u !== photoUrl);
  } else if (Array.isArray(config.gallery)) {
    config.gallery = config.gallery.filter((u) => u !== photoUrl);
    if (config.galleryCaptions) delete config.galleryCaptions[photoUrl];
  }

  await deletePhotoUnlessShared(env, url.origin, invite.slug, photoUrl);
  await env.DB.prepare("UPDATE invites SET config_json = ? WHERE slug = ?")
    .bind(JSON.stringify(config), invite.slug).run();

  return json({ ok: true, config });
}

// Shared guest-list insert (admin API + couple dashboard upload).
// Gives every guest a short code AND a pretty name URL (/i/<slug>/<name-slug>).
// `keep` (optional) maps a lower-cased name to the code + link that name had
// in the previous upload, so a re-uploaded guest keeps both — their link
// keeps working and their RSVP (tied to the code) stays theirs. Two guests
// with the same name are matched in order.
async function addGuestList(env, slug, guests, origin, keep) {
  const created = [];
  // Returning guests go in first, so they hold their old links before any new
  // guest is given a link (a new name that slugifies the same, e.g. "Sok-Dara"
  // next to "Sok Dara", then gets a suffix instead of taking theirs).
  if (keep) {
    const returning = [], fresh = [];
    const seen = new Map();
    for (const g of guests) {
      const k = String(g.nameEn || "").trim().slice(0, 120).toLowerCase();
      const n = seen.get(k) || 0;
      seen.set(k, n + 1);
      const list = keep.get(k);
      (list && n < list.length && list[n].nameSlug ? returning : fresh).push(g);
    }
    guests = returning.concat(fresh);
  }
  for (const g of guests) {
    const nameEn = String(g.nameEn || "").trim().slice(0, 120);
    if (!nameEn) continue;
    const nameKm = String(g.nameKm || "").trim().slice(0, 120) || null;
    // "លោក", "Mr.", "គ្រួសារ" … — shown before the name, never in the link.
    const prefix = String(g.prefix || "").trim().slice(0, 60) || null;

    const kept = keep && (keep.get(nameEn.toLowerCase()) || []).shift();
    if (kept && kept.nameSlug) {   // (very old rows had no name link)
      const res = await env.DB.prepare(
        "INSERT OR IGNORE INTO guests (code, slug, prefix, name_en, name_km, name_slug) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(kept.code, slug, prefix, nameEn, nameKm, kept.nameSlug).run();
      if (res.meta.changes > 0) {
        created.push({ code: kept.code, prefix, nameEn, nameKm, nameSlug: kept.nameSlug,
          link: `${origin}/i/${slug}/${kept.nameSlug}` });
        continue;
      }
    }

    let nameSlug = slugify(nameEn) || `guest-${randHex(2)}`;
    const clash = await env.DB.prepare(
      "SELECT code FROM guests WHERE slug = ? AND name_slug = ?"
    ).bind(slug, nameSlug).first();
    if (clash) nameSlug = `${nameSlug}-${randHex(1)}`;

    let code;
    for (let attempt = 0; attempt < 3; attempt++) {
      code = randHex(3 + attempt);
      const res = await env.DB.prepare(
        "INSERT OR IGNORE INTO guests (code, slug, prefix, name_en, name_km, name_slug) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(code, slug, prefix, nameEn, nameKm, nameSlug).run();
      if (res.meta.changes > 0) break;
      code = null;
    }
    if (!code) continue;
    created.push({ code, prefix, nameEn, nameKm, nameSlug, link: `${origin}/i/${slug}/${nameSlug}` });
  }
  return created;
}

// Couples remove a guest's wish from the dashboard (X-Dash-Key auth):
// { slug, id }. The slug in the WHERE keeps a key to its own invitation.
async function dashWishDelete(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const slug = String(body.slug || "");
  const invite = await getInvite(env, slug);
  const key = request.headers.get("X-Dash-Key") || "";
  if (!invite || !key || key !== invite.dash_key) return json({ error: "Unauthorized" }, 401);
  const id = parseInt(body.id, 10);
  if (!id) return json({ error: "Which wish?" }, 400);
  const res = await env.DB.prepare("DELETE FROM wishes WHERE id = ? AND slug = ?").bind(id, slug).run();
  if (!res.meta.changes) return json({ error: "That wish was already removed." }, 404);
  return json({ ok: true });
}

// Couples remove an RSVP from the dashboard (X-Dash-Key auth): { slug, id }.
async function dashRsvpDelete(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const slug = String(body.slug || "");
  const invite = await getInvite(env, slug);
  const key = request.headers.get("X-Dash-Key") || "";
  if (!invite || !key || key !== invite.dash_key) return json({ error: "Unauthorized" }, 401);
  const id = parseInt(body.id, 10);
  if (!id) return json({ error: "Which reply?" }, 400);
  const res = await env.DB.prepare("DELETE FROM rsvps WHERE id = ? AND slug = ?").bind(id, slug).run();
  if (!res.meta.changes) return json({ error: "That reply was already removed." }, 404);
  return json({ ok: true });
}

/* ────────────────────────────────────────────────────────────
   Gift ledger (ចំណងដៃ)
   Guests send money straight to the couple's own KHQR — it never passes
   through us — and may then say what they sent. The couple (or family at
   the gift table) adds cash envelopes from the dashboard and ticks off
   each entry once they've checked it. Amounts are private to the couple:
   nothing here is ever shown on the invitation.
   ──────────────────────────────────────────────────────────────────── */

const GIFT_CURRENCIES = { USD: 2, KHR: 0 }; // currency → decimals kept
const GIFT_METHODS = { khqr: "KHQR", cash: "Cash", other: "Other" };

// The amount as a positive number in the currency's precision, or null.
function giftAmount(value, currency) {
  const n = Number(String(value ?? "").replace(/[,\s៛$]/g, ""));
  if (!Number.isFinite(n) || n <= 0 || n > 1e9) return null;
  const f = 10 ** GIFT_CURRENCIES[currency];
  return Math.round(n * f) / f;
}

function formatGift(amount, currency) {
  return currency === "KHR"
    ? `${Math.round(amount).toLocaleString("en-US")} ៛`
    : `$${Number(amount).toLocaleString("en-US", {
      minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

// POST /api/gift — a guest reports a gift: { slug, guestCode, name, amount,
// currency, note }. From a personal link the name comes from the guest list.
async function handleGift(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const slug = String(body.slug || "");
  const invite = await getInvite(env, slug);
  if (!invite) return json({ error: "Unknown invitation" }, 404);
  const config = JSON.parse(invite.config_json);
  if (!planFeatures(invite.plan).gift || !config.khqrImage || config.giftReport === false) {
    return json({ error: "Gifts are not open" }, 400);
  }
  if (await overLimit(env, `gift:${clientIp(request)}`, 10, 3600)) {
    return json({ error: "Too many tries — please wait a little." }, 429);
  }

  const currency = GIFT_CURRENCIES[body.currency] !== undefined ? body.currency : "USD";
  const amount = giftAmount(body.amount, currency);
  if (!amount) return json({ error: "Please enter the amount" }, 400);
  const guest = await guestByCode(env, slug, body.guestCode);
  const name = guest
    ? `${guest.prefix ? guest.prefix + " " : ""}${guest.name_en}`
    : String(body.name || "").trim().slice(0, 120);
  if (!name) return json({ error: "Name required" }, 400);
  const note = String(body.note || "").trim().slice(0, 500) || null;

  await env.DB.prepare(
    "INSERT INTO gifts (slug, guest_code, name, amount, currency, method, note, source) VALUES (?, ?, ?, ?, ?, 'khqr', ?, 'guest')"
  ).bind(slug, guest ? guest.code : null, name, amount, currency, note).run();

  notifyCouple(env, ctx, invite,
    `🎁 New gift · ចំណងដៃថ្មី\n\n${name} — ${formatGift(amount, currency)} by KHQR` +
    (note ? `\n“${note.slice(0, 300)}”` : "") +
    `\n\nPlease check it in your bank app, then tick it in your dashboard.` +
    `\nសូមពិនិត្យក្នុងកម្មវិធីធនាគារ រួចគូសបញ្ជាក់ក្នុងផ្ទាំងគ្រប់គ្រង។`);
  return json({ ok: true });
}

// POST /api/dash/gift (X-Dash-Key) — the couple's ledger edits:
//   { slug, action: "add", name, amount, currency, method, note }
//   { slug, action: "confirm", id, confirmed }
//   { slug, action: "delete", id }
async function dashGift(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const slug = String(body.slug || "");
  const invite = await getInvite(env, slug);
  const key = request.headers.get("X-Dash-Key") || "";
  if (!invite || !key || key !== invite.dash_key) return json({ error: "Unauthorized" }, 401);
  if (!planFeatures(invite.plan).gift) {
    return json({ error: "The gift ledger is a Premium feature — upgrade in your editor." }, 403);
  }

  if (body.action === "add") {
    const currency = GIFT_CURRENCIES[body.currency] !== undefined ? body.currency : "USD";
    const amount = giftAmount(body.amount, currency);
    let name = String(body.name || "").trim().slice(0, 120);
    if (!name) return json({ error: "Who gave it?" }, 400);
    if (!amount) return json({ error: "Please enter the amount" }, 400);
    const method = GIFT_METHODS[body.method] ? body.method : "cash";
    const note = String(body.note || "").trim().slice(0, 500) || null;
    // Match a guest-list name so the entry links to that guest.
    const guest = await env.DB.prepare(
      "SELECT code, prefix, name_en FROM guests WHERE slug = ? AND lower(name_en) = lower(?) LIMIT 1"
    ).bind(slug, name).first();
    if (guest) name = `${guest.prefix ? guest.prefix + " " : ""}${guest.name_en}`;
    await env.DB.prepare(
      "INSERT INTO gifts (slug, guest_code, name, amount, currency, method, note, source, confirmed) VALUES (?, ?, ?, ?, ?, ?, ?, 'couple', 1)"
    ).bind(slug, guest ? guest.code : null, name, amount, currency, method, note).run();
    return json({ ok: true });
  }

  const id = parseInt(body.id, 10);
  if (!id) return json({ error: "Which gift?" }, 400);
  let res;
  if (body.action === "confirm") {
    res = await env.DB.prepare("UPDATE gifts SET confirmed = ? WHERE id = ? AND slug = ?")
      .bind(body.confirmed ? 1 : 0, id, slug).run();
  } else if (body.action === "delete") {
    res = await env.DB.prepare("DELETE FROM gifts WHERE id = ? AND slug = ?").bind(id, slug).run();
  } else {
    return json({ error: "Unknown action" }, 400);
  }
  if (!res.meta.changes) return json({ error: "That entry was already removed." }, 404);
  return json({ ok: true });
}

// The ledger for the dashboard; empty when the gifts table isn't migrated yet
// (a missing table must not take the couple's RSVPs down with it).
async function listGifts(env, slug) {
  try {
    const { results } = await env.DB.prepare(
      "SELECT id, guest_code, name, amount, currency, method, note, source, confirmed, created_at FROM gifts WHERE slug = ? ORDER BY id DESC"
    ).bind(slug).all();
    return results;
  } catch {
    return [];
  }
}

// Couples add their own guest list from the dashboard (X-Dash-Key auth).
async function coupleAddGuests(request, env, url) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  const slug = String(body.slug || "");
  const invite = await getInvite(env, slug);
  const key = request.headers.get("X-Dash-Key") || "";
  if (!invite || !key || key !== invite.dash_key) return json({ error: "Unauthorized" }, 401);

  const guests = Array.isArray(body.guests) ? body.guests.slice(0, 500) : [];
  if (!guests.length) return json({ error: "guests[] required" }, 400);
  const limit = planFeatures(invite.plan).guestLimit;
  if (limit && guests.length > limit) {
    return json({ error: `Your Essential plan includes up to ${limit} guests, and this list has ${guests.length}. ` +
      `Shorten the list, or upgrade to Premium in your editor for unlimited guests.` }, 400);
  }

  // Each upload is the complete list, so the previous one is cleared first.
  // Re-uploading a corrected spreadsheet otherwise piled duplicates on top,
  // and every clash gained a "-a3" suffix that broke the tidy name links.
  // Guests still on the list keep their code and link (matched by name), so
  // links already sent keep working and RSVPs stay attached to their guest;
  // RSVPs and wishes themselves are never touched here.
  const { results: priorRows } = await env.DB.prepare(
    "SELECT code, name_en, name_slug FROM guests WHERE slug = ? ORDER BY rowid"
  ).bind(slug).all();
  const keep = new Map();
  for (const r of priorRows) {
    const k = String(r.name_en || "").trim().toLowerCase();
    if (!keep.has(k)) keep.set(k, []);
    keep.get(k).push({ code: r.code, nameSlug: r.name_slug });
  }
  await env.DB.prepare("DELETE FROM guests WHERE slug = ?").bind(slug).run();

  const created = await addGuestList(env, slug, guests, url.origin, keep);
  return json({ ok: true, replaced: priorRows.length, guests: created });
}

/* ────────────────────────────────────────────────────────────
   Stripe checkout (kept as an optional card-payment path)
   ──────────────────────────────────────────────────────────── */

async function createCheckoutSession(request, env, url) {
  const { templateId } = await request.json();

  const templatesRes = await env.ASSETS.fetch(new URL("/templates.json", url));
  const templates = await templatesRes.json();
  const template = templates.find((t) => t.id === templateId);

  if (!template) {
    return new Response("Unknown template", { status: 400 });
  }

  const body = new URLSearchParams({
    mode: "payment",
    "line_items[0][price]": template.stripePriceId,
    "line_items[0][quantity]": "1",
    success_url: `${url.origin}/success.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${url.origin}/cancel.html`,
    "metadata[templateId]": template.id,
  });

  const stripeRes = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!stripeRes.ok) {
    const err = await stripeRes.text();
    return new Response(`Stripe error: ${err}`, { status: 502 });
  }

  const session = await stripeRes.json();
  return Response.json({ url: session.url });
}

async function handleStripeWebhook(request, env, ctx) {
  const signatureHeader = request.headers.get("Stripe-Signature") ?? "";
  const rawBody = await request.text();

  const valid = await verifyStripeSignature(rawBody, signatureHeader, env.STRIPE_WEBHOOK_SECRET);
  if (!valid) {
    return new Response("Invalid signature", { status: 400 });
  }

  const event = JSON.parse(rawBody);

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const email = session.customer_details?.email ?? null;
    const templateId = session.metadata?.templateId ?? "unknown";

    await env.DB.prepare(
      "INSERT OR IGNORE INTO orders (id, email, template_id, amount_total, currency) VALUES (?, ?, ?, ?, ?)"
    ).bind(session.id, email, templateId, session.amount_total ?? null, session.currency ?? null).run();

    notifyTelegram(env, ctx, `🛒 New order: ${templateId} — ${email ?? "no email"}\nOrder id: ${session.id}`);
  }

  return new Response("ok", { status: 200 });
}

// Lets success.html/intake.html confirm the order exists before showing the form.
async function getOrderStatus(env, url) {
  const id = url.searchParams.get("session_id") || "";
  const order = await env.DB.prepare(
    "SELECT id, template_id, status FROM orders WHERE id = ?"
  ).bind(id).first();
  if (!order) return json({ found: false });
  return json({ found: true, templateId: order.template_id, status: order.status });
}

async function handleIntake(request, env, ctx) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

  const orderId = String(body.orderId || "");
  const order = await env.DB.prepare(
    "SELECT id, status, template_id, access_code, intake_json, plan FROM orders WHERE id = ?"
  ).bind(orderId).first();
  if (!order) return json({ error: "Order not found — payment may still be processing. Try again in a minute." }, 404);
  if (order.status === "pending_payment" || order.status === "slip_uploaded") {
    return json({ error: "Your payment hasn't been confirmed yet — we verify slips within a few hours. Please try again soon." }, 403);
  }

  const intake = sanitizeIntake(body);
  if (!intake.coupleA || !intake.coupleB || !intake.dateISO) {
    return json({ error: "Both names and the wedding date are required" }, 400);
  }

  await env.DB.prepare("UPDATE orders SET intake_json = ?, status = 'intake_received' WHERE id = ?")
    .bind(JSON.stringify(intake), orderId).run();

  // Already published (details resubmitted): update the live config in place.
  const existing = await env.DB.prepare(
    "SELECT slug, dash_key, config_json FROM invites WHERE order_id = ? ORDER BY created_at DESC LIMIT 1"
  ).bind(orderId).first();

  const origin = new URL(request.url).origin;
  let result;
  if (existing) {
    await updateInviteConfig(env, existing, intake);
    await env.DB.prepare("UPDATE orders SET status = 'published' WHERE id = ?").bind(orderId).run();
    result = {
      slug: existing.slug,
      accessCode: order.access_code,
      inviteUrl: `${origin}/i/${existing.slug}/`,
      dashboardUrl: `${origin}/dash/${existing.slug}?key=${existing.dash_key}`,
    };
  } else {
    // First submission: publish immediately — the couple gets their live
    // link and access code without waiting on the owner.
    result = await publishOrder(env, { ...order, intake_json: JSON.stringify(intake) }, null, origin);
    if (result.error) return json({ error: result.error }, 400);
  }

  notifyTelegram(env, ctx,
    `📝 Intake for ${orderId}: ${intake.coupleA} & ${intake.coupleB} — ${intake.dateISO}\n` +
    `${intake.venueName}\nLive: ${result.inviteUrl}`);

  return json({ ok: true, ...result });
}

/* ────────────────────────────────────────────────────────────
   Admin API (X-Admin-Key: env.ADMIN_KEY)
   ──────────────────────────────────────────────────────────── */

async function handleAdmin(request, env, url) {
  if (!env.ADMIN_KEY || request.headers.get("X-Admin-Key") !== env.ADMIN_KEY) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (request.method === "GET" && url.pathname === "/api/admin/orders") {
    const { results } = await env.DB.prepare(
      "SELECT id, email, template_id, status, intake_json, created_at FROM orders ORDER BY created_at DESC LIMIT 100"
    ).all();
    return json({ orders: results });
  }

  // Store visits by source: /api/admin/sources?days=30
  if (request.method === "GET" && url.pathname === "/api/admin/sources") {
    const days = Math.min(Math.max(parseInt(url.searchParams.get("days") || "30", 10) || 30, 1), 365);
    const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    const totals = await env.DB.prepare(
      "SELECT source, SUM(visits) AS visits FROM store_visits WHERE day >= ? GROUP BY source ORDER BY visits DESC"
    ).bind(since).all();
    const daily = await env.DB.prepare(
      "SELECT day, source, visits FROM store_visits WHERE day >= ? ORDER BY day DESC, visits DESC"
    ).bind(since).all();
    return json({ since, days, sources: totals.results, daily: daily.results });
  }

  if (request.method === "GET" && url.pathname === "/api/admin/invites") {
    const { results } = await env.DB.prepare(
      "SELECT slug, template_id, status, dash_key, created_at FROM invites ORDER BY created_at DESC LIMIT 100"
    ).all();
    return json({ invites: results });
  }

  // Confirm a manually verified ABA/KHQR payment: { orderId }
  if (request.method === "POST" && url.pathname === "/api/admin/verify-payment") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
    const res = await markOrderPaid(env, String(body.orderId || ""));
    return res.ok ? json(res) : json({ error: res.error }, 400);
  }

  // View an uploaded payment slip: /api/admin/slip?orderId=…
  if (request.method === "GET" && url.pathname === "/api/admin/slip") {
    const slip = await env.DB.prepare("SELECT mime, data_b64 FROM slips WHERE order_id = ?")
      .bind(url.searchParams.get("orderId") || "").first();
    if (!slip) return json({ error: "No slip uploaded" }, 404);
    const bin = Uint8Array.from(atob(slip.data_b64), (c) => c.charCodeAt(0));
    return new Response(bin, { headers: { "Content-Type": slip.mime } });
  }

  // Publish an order as a live invitation. Config = intake fields + overrides.
  if (request.method === "POST" && url.pathname === "/api/admin/publish") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

    const order = await env.DB.prepare(
      "SELECT id, template_id, intake_json, access_code FROM orders WHERE id = ?"
    ).bind(String(body.orderId || "")).first();
    if (!order) return json({ error: "Order not found" }, 404);

    const result = await publishOrder(env, order, { ...(body.config || {}), slug: body.slug }, url.origin);
    if (result.error) return json({ error: result.error }, 400);
    return json({ ok: true, ...result });
  }

  // Bulk-add personalized guest links: { slug, guests: [{ prefix?, nameEn, nameKm? }] }
  if (request.method === "POST" && url.pathname === "/api/admin/guests") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }

    const slug = String(body.slug || "");
    const invite = await getInvite(env, slug);
    if (!invite) return json({ error: "Unknown invitation" }, 404);
    const guests = Array.isArray(body.guests) ? body.guests.slice(0, 500) : [];
    if (!guests.length) return json({ error: "guests[] required" }, 400);

    const created = await addGuestList(env, slug, guests, url.origin);
    return json({ ok: true, guests: created });
  }

  // Map a custom domain to an invitation: { hostname, slug }
  if (request.method === "POST" && url.pathname === "/api/admin/domains") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400); }
    const hostname = String(body.hostname || "").trim().toLowerCase();
    const slug = String(body.slug || "");
    if (!hostname || !(await getInvite(env, slug))) return json({ error: "hostname and valid slug required" }, 400);
    await env.DB.prepare("INSERT OR REPLACE INTO domains (hostname, slug) VALUES (?, ?)")
      .bind(hostname, slug).run();
    return json({ ok: true, hostname, slug });
  }
  if (request.method === "GET" && url.pathname === "/api/admin/domains") {
    const { results } = await env.DB.prepare("SELECT hostname, slug, created_at FROM domains").all();
    return json({ domains: results });
  }

  return json({ error: "Not found" }, 404);
}

/* ────────────────────────────────────────────────────────────
   Couple dashboard: /dash/<slug>?key=<dash_key>
   ──────────────────────────────────────────────────────────── */

async function serveDashboard(request, env, url) {
  const match = url.pathname.match(/^\/dash\/([a-z0-9-]+)(?:\/(rsvps|gifts)\.csv)?$/);
  if (!match) return new Response("Not found", { status: 404 });
  const [, slug, csvKind] = match;
  const wantsCsv = csvKind === "rsvps";

  const invite = await getInvite(env, slug);
  const key = url.searchParams.get("key") || "";
  if (!invite || !key || key !== invite.dash_key) {
    return new Response("Not found", { status: 404 });
  }
  const feat = planFeatures(invite.plan);

  // totalVisits() swallows its own errors: the counter is the newest table
  // here, and a dashboard that 500s because a migration hasn't been applied
  // yet would cost the couple their RSVPs, guest links and wishes over a
  // number. Everything else is load-bearing and is allowed to fail loudly.
  const [{ results: rsvps }, { results: wishes }, { results: guests }, totalViews, gifts] = await Promise.all([
    env.DB.prepare("SELECT id, name, status, attending, party_size, part, message, guest_code, created_at, updated_at FROM rsvps WHERE slug = ? ORDER BY COALESCE(updated_at, created_at) DESC").bind(slug).all(),
    env.DB.prepare("SELECT id, who, message, created_at FROM wishes WHERE slug = ? ORDER BY id DESC LIMIT 200").bind(slug).all(),
    env.DB.prepare("SELECT code, prefix, name_en, name_km, name_slug FROM guests WHERE slug = ? ORDER BY name_en").bind(slug).all(),
    totalVisits(env, slug),
    listGifts(env, slug),
  ]);

  if (csvKind === "gifts") {
    const csvEsc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = ["name,amount,currency,method,checked,added_by,note,date"];
    for (const g of gifts) {
      lines.push([csvEsc(g.name), g.amount, g.currency, GIFT_METHODS[g.method] || g.method,
        g.confirmed ? "yes" : "no", g.source === "guest" ? "guest" : "you",
        csvEsc(g.note), g.created_at].join(","));
    }
    // BOM so Excel opens the Khmer names as UTF-8.
    return new Response("\ufeff" + lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-gifts.csv"`,
      },
    });
  }

  // Rows from before the three-answer RSVP have no status; read `attending`.
  for (const r of rsvps) r.status = r.status || (r.attending ? "yes" : "no");

  if (wantsCsv) {
    const csvEsc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = ["name,reply,people,part,message,replied_at"];
    for (const r of rsvps) {
      lines.push([csvEsc(r.name), r.status, r.status === "yes" ? r.party_size : "",
        r.part || "", csvEsc(r.message), r.updated_at || r.created_at].join(","));
    }
    return new Response(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-rsvps.csv"`,
      },
    });
  }

  const config = JSON.parse(invite.config_json);
  const accepted = rsvps.filter((r) => r.status === "yes");
  const maybe = rsvps.filter((r) => r.status === "maybe");
  const declined = rsvps.filter((r) => r.status === "no");
  const people = (rows) => rows.reduce((n, r) => n + (r.party_size || 1), 0);
  const headcount = people(accepted);
  // Per part of the day; "both" counts towards each. Replies that didn't say
  // which part are left out of both, so these can add up to less than headcount.
  const morningCount = people(accepted.filter((r) => r.part === "morning" || r.part === "both"));
  const eveningCount = people(accepted.filter((r) => r.part === "evening" || r.part === "both"));
  const repliedCodes = new Set(rsvps.map((r) => r.guest_code).filter(Boolean));
  const notReplied = guests.filter((g) => !repliedCodes.has(g.code));
  const inviteUrl = `${url.origin}/i/${slug}/`;
  const qr = (data, size) =>
    `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;

  const guestLink = (g) => g.name_slug ? `${inviteUrl}${g.name_slug}` : `${inviteUrl}?g=${g.code}`;
  const guestRows = guests.map((g) => `
      <tr>
        <td>${g.prefix ? `${esc(g.prefix)} ` : ""}${esc(g.name_en)}${g.name_km ? `<br><span class="km">${esc(g.name_km)}</span>` : ""}</td>
        <td><code>${esc(guestLink(g))}</code></td>
        <td><button onclick="navigator.clipboard.writeText('${esc(guestLink(g))}');this.textContent='✓'">Copy</button>
            <a href="${qr(guestLink(g), 300)}" target="_blank">QR</a></td>
      </tr>`).join("");

  const REPLY = { yes: "💍 Attending", maybe: "🤔 Not sure", no: "🙏 Can't come" };
  const PART = { morning: "Morning", evening: "Evening", both: "Both" };
  const rsvpRows = rsvps.map((r) => `
      <tr class="${r.status}" data-id="${Number(r.id)}">
        <td>${esc(r.name)}</td>
        <td>${REPLY[r.status] || esc(r.status)}</td>
        <td>${r.status === "yes" ? r.party_size : "—"}</td>
        <td>${r.status === "yes" ? (PART[r.part] || "—") : "—"}</td>
        <td>${esc(r.message ?? "")}</td>
        <td class="dim"><span class="when" data-at="${esc(r.updated_at || r.created_at)}"></span></td>
        <td><button class="rsvp-del" type="button">Delete</button></td>
      </tr>`).join("");
  const notRepliedList = notReplied.map((g) =>
    `<li>${g.prefix ? `${esc(g.prefix)} ` : ""}${esc(g.name_en)}</li>`).join("");

  // Gift ledger totals: per currency, and the part not yet ticked off.
  const giftTotal = (cur, onlyChecked) => gifts
    .filter((g) => g.currency === cur && (!onlyChecked || g.confirmed))
    .reduce((n, g) => n + Number(g.amount), 0);
  const usdTotal = giftTotal("USD"), khrTotal = giftTotal("KHR");
  const toCheck = gifts.filter((g) => !g.confirmed).length;
  const giftRows = gifts.map((g) => `
      <tr class="${g.confirmed ? "" : "unchecked"}" data-id="${Number(g.id)}">
        <td>${esc(g.name)}${g.note ? `<div class="dim">“${esc(g.note)}”</div>` : ""}</td>
        <td class="amt">${esc(formatGift(g.amount, g.currency))}</td>
        <td>${GIFT_METHODS[g.method] || esc(g.method)}<div class="dim">${g.source === "guest" ? "told by guest" : "added by you"}</div></td>
        <td><label class="chk"><input type="checkbox" class="gift-ok"${g.confirmed ? " checked" : ""}> Checked</label></td>
        <td class="dim"><span class="when" data-at="${esc(g.created_at)}"></span></td>
        <td><button class="gift-del" type="button">Delete</button></td>
      </tr>`).join("");
  const guestNameOptions = guests.map((g) => `<option value="${esc(g.name_en)}">`).join("");

  const wishItems = wishes.map((w) => `
      <div class="wish" data-id="${Number(w.id)}"><button class="wish-del" type="button">Delete · លុប</button>
        <p>${esc(w.message)}</p><div class="who">— ${esc(w.who)} · <span class="when" data-at="${esc(w.created_at)}"></span></div></div>`).join("");

  const html = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(config.coupleA)} &amp; ${esc(config.coupleB)} — Wedding dashboard</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=Jost:wght@300;400;500&family=Noto+Sans+Khmer:wght@400&display=swap" rel="stylesheet">
<style>
  :root{--ink:#37505e;--sub:#728a97;--deep:#7fa8c2;--page:#f3f8fb;--line:#d6e3ec;}
  *{box-sizing:border-box}body{margin:0;font-family:'Jost',sans-serif;background:var(--page);color:var(--ink);}
  .km{font-family:'Noto Sans Khmer',sans-serif;color:var(--sub);font-size:13px;}
  .wrap{max-width:860px;margin:0 auto;padding:32px 20px 80px;}
  h1{font-family:'Cormorant Garamond',serif;font-weight:500;font-size:34px;margin:0 0 4px;}
  h2{font-family:'Cormorant Garamond',serif;font-weight:500;font-size:24px;margin:40px 0 14px;}
  .sub{color:var(--sub);margin-bottom:26px;}
  .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;}
  .tile{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;text-align:center;}
  .tile .n{font-family:'Cormorant Garamond',serif;font-size:36px;color:var(--deep);}
  .tile .l{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--sub);}
  .sharebox{display:flex;gap:18px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;flex-wrap:wrap;}
  .sharebox img{border-radius:8px;}
  .sharebox code{word-break:break-all;}
  table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;font-size:14px;}
  th,td{padding:10px 12px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top;}
  th{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--sub);background:#fafcfe;}
  tr.no td{opacity:.6;}
  tr.maybe td{background:#fffaf0;}
  .rsvp-del,.gift-del{padding:4px 10px;font-size:11px;color:#b4483c;border-color:#e3b7b0;}
  .rsvp-del:hover,.gift-del:hover{background:#b4483c;color:#fff;}
  .pending{margin-top:12px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 16px;}
  .pending summary{cursor:pointer;color:var(--sub);}
  .pending ul{margin:10px 0 0;padding-left:20px;columns:2;font-size:14px;}
  td code{font-size:12px;}
  .dim{color:var(--sub);font-size:12px;white-space:nowrap;}
  button{cursor:pointer;border:1px solid var(--deep);background:#fff;color:var(--deep);border-radius:100px;padding:4px 12px;font-family:inherit;}
  a{color:var(--deep);}
  .wish{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin-bottom:10px;}
  .wish p{margin:0 0 6px;}
  .wish .who{color:var(--sub);font-size:13px;}
  .wish{position:relative;padding-right:96px;}
  .wish .wish-del{position:absolute;top:12px;right:12px;margin:0;padding:5px 11px;font-size:11px;
    background:#fff;color:#b4483c;border:1px solid #e3b7b0;border-radius:100px;cursor:pointer;}
  .wish .wish-del:hover{background:#b4483c;color:#fff;}
  .wish .wish-del:disabled{opacity:.5;}
  .empty{color:var(--sub);font-style:italic;}
  .scroll{overflow-x:auto;}
  .gift-add{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px;}
  .gift-add input,.gift-add select{font:inherit;font-size:14px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);}
  .gift-add input[name=name]{flex:1 1 170px;}.gift-add input[name=amount]{width:110px;}.gift-add input[name=note]{flex:1 1 150px;}
  .gift-add button{padding:7px 16px;}
  td.amt{font-weight:500;white-space:nowrap;}
  tr.unchecked td{background:#fffaf0;}
  .chk{display:flex;gap:6px;align-items:center;white-space:nowrap;cursor:pointer;}
  .upsell{background:#fff8ec;border:1px solid #f0dcb4;border-radius:12px;padding:14px 16px;line-height:1.6;font-size:14px;margin:4px 0 6px;}
  .upsell a{display:inline-block;margin-top:4px;font-weight:500;}
  .upsell .km{display:block;color:var(--sub);font-size:13px;margin-top:4px;}
</style></head><body><div class="wrap">
  <h1>${esc(config.coupleA)} &amp; ${esc(config.coupleB)}</h1>
  <div class="sub">${esc(config.dateDisplay || config.dateISO || "")} · ${esc(config.venueName || "")}</div>

  <div class="tiles">
    <div class="tile"><div class="n">${totalViews}</div><div class="l">Times opened</div></div>
    ${feat.premium ? "" : `<div class="tile"><div class="n">${guests.length} / ${feat.guestLimit}</div><div class="l">Guests</div></div>`}
    ${!feat.premium ? "" : `<div class="tile"><div class="n">${headcount}</div><div class="l">People coming</div></div>
    ${config.rsvpParts === false ? "" : `<div class="tile"><div class="n">${morningCount}</div><div class="l">Morning</div></div>
    <div class="tile"><div class="n">${eveningCount}</div><div class="l">Evening</div></div>`}
    <div class="tile"><div class="n">${accepted.length}</div><div class="l">Attending replies</div></div>
    <div class="tile"><div class="n">${maybe.length}</div><div class="l">Not sure</div></div>
    <div class="tile"><div class="n">${declined.length}</div><div class="l">Can't come</div></div>
    ${guests.length ? `<div class="tile"><div class="n">${notReplied.length}</div><div class="l">Not replied</div></div>` : ""}
    <div class="tile"><div class="n">${wishes.length}</div><div class="l">Wishes</div></div>
    ${gifts.length ? `<div class="tile"><div class="n">${gifts.length}</div><div class="l">Gifts</div></div>` : ""}`}
  </div>
  ${feat.premium ? "" : `<div class="upsell">
    <b>You're on the Essential plan</b> — up to ${feat.guestLimit} personalized guest links.
    RSVP replies, guest wishes, background music and the KHQR gift section come with Premium.
    <a href="/edit.html">Upgrade for ${esc(usd(UPGRADE.cents))} in your editor →</a>
    <span class="km">គម្រោង Essential — ភ្ញៀវរហូតដល់ ${feat.guestLimit} នាក់។ ដំឡើងទៅ Premium ដើម្បីទទួលការឆ្លើយតប ពរ តន្ត្រី និងចំណងដៃ។</span>
  </div>`}

  <h2>Share your invitation</h2>
  <div class="sharebox">
    <img src="${qr(inviteUrl, 140)}" width="140" height="140" alt="QR code">
    <div>
      <div><code>${esc(inviteUrl)}</code></div>
      <p style="margin:10px 0 0"><button onclick="navigator.clipboard.writeText('${esc(inviteUrl)}');this.textContent='Copied ✓'">Copy link</button>
      <a href="${qr(inviteUrl, 600)}" target="_blank">Download large QR</a> — perfect for printed cards.</p>
    </div>
  </div>

  ${!feat.premium ? "" : `<h2>RSVPs (${rsvps.length}) — <a href="/dash/${esc(slug)}/rsvps.csv?key=${esc(key)}">export CSV</a></h2>
  <div class="scroll">
  ${rsvps.length ? `<table><tr><th>Name</th><th>Reply</th><th>People</th><th>Part</th><th>Note</th><th>When</th><th></th></tr>${rsvpRows}</table>` : `<p class="empty">No RSVPs yet — share your link!</p>`}
  </div>
  ${notReplied.length ? `<details class="pending"><summary>Not replied yet (${notReplied.length}) — guests from your list</summary>
    <ul>${notRepliedList}</ul></details>` : ""}`}

  <h2>Personalized guest links (${guests.length}${feat.guestLimit ? ` / ${feat.guestLimit}` : ""})</h2>
  <div class="sharebox" style="display:block">
    <p style="margin:0 0 10px">Upload your guest list — Excel (.xlsx) or CSV, one guest per row:
      <b>column A</b> = how to address them (លោក, លោកស្រី, Mr., គ្រួសារ …),
      <b>column B</b> = the guest's name. The greeting shows both
      (<i>លោក សុខ ដារ៉ា</i>); the link uses the name only, like
      <code>${esc(inviteUrl)}sok-dara</code>. Column A may be left empty.</p>
    <p style="margin:0 0 10px;color:#8a7a72;font-size:.85rem">
      Uploading <b>replaces</b> your whole guest list — send the complete
      spreadsheet each time. Replies already received are kept.</p>
    <input type="file" id="guestFile" accept=".xlsx,.xls,.csv">
    <button id="guestUploadBtn">Upload guest list</button>
    <div id="guestUploadMsg" style="margin-top:8px;color:var(--sub);"></div>
  </div>
  <div class="scroll" style="margin-top:14px">
  ${guests.length ? `<table><tr><th>Guest</th><th>Link</th><th></th></tr>${guestRows}</table>` : `<p class="empty">No personalized links yet — upload your guest list above.</p>`}
  </div>

  ${!feat.premium ? "" : `<h2 id="gifts">Gift ledger · បញ្ជីចំណងដៃ (${gifts.length})${gifts.length ? ` — <a href="/dash/${esc(slug)}/gifts.csv?key=${esc(key)}">export CSV</a>` : ""}</h2>
  <p style="color:var(--sub);font-size:13px;line-height:1.6;margin:-6px 0 14px">Only you can see this. Gifts sent by KHQR go straight to your own account —
    guests who tell you what they sent appear here automatically; check each one against your bank app.
    Add cash envelopes yourself below. <span class="km">មានតែអ្នកទេដែលមើលឃើញបញ្ជីនេះ។</span></p>
  <div class="tiles">
    <div class="tile"><div class="n">${esc(formatGift(usdTotal, "USD"))}</div><div class="l">Total USD</div></div>
    <div class="tile"><div class="n">${esc(formatGift(khrTotal, "KHR"))}</div><div class="l">Total Riel</div></div>
    <div class="tile"><div class="n">${toCheck}</div><div class="l">To check</div></div>
  </div>
  <form class="gift-add" id="giftAdd">
    <input name="name" list="giftGuests" placeholder="Name · ឈ្មោះ" required maxlength="120">
    <datalist id="giftGuests">${guestNameOptions}</datalist>
    <input name="amount" inputmode="decimal" placeholder="Amount · ចំនួន" required>
    <select name="currency"><option>USD</option><option value="KHR">KHR ៛</option></select>
    <select name="method"><option value="cash">Cash · សាច់ប្រាក់</option><option value="khqr">KHQR</option><option value="other">Other</option></select>
    <input name="note" placeholder="Note (optional)" maxlength="500">
    <button type="submit">+ Add gift</button>
    <span class="dim" id="giftMsg"></span>
  </form>
  <div class="scroll" style="margin-top:12px">
  ${gifts.length ? `<table><tr><th>From</th><th>Amount</th><th>How</th><th></th><th>When</th><th></th></tr>${giftRows}</table>` : `<p class="empty">No gifts recorded yet.</p>`}
  </div>

  <h2>Wishes (${wishes.length})</h2>
  ${wishes.length ? wishItems : `<p class="empty">No wishes yet.</p>`}`}
</div>
<script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"></script>
<script>
(function () {
  var slug = ${JSON.stringify(slug)};
  var dashKey = ${JSON.stringify(key)};
  var btn = document.getElementById('guestUploadBtn');
  var msg = document.getElementById('guestUploadMsg');

  // Wishes: local date/time, and a delete button on each.
  document.querySelectorAll('.when').forEach(function (el) {
    var d = new Date(String(el.dataset.at || '').replace(' ', 'T') + 'Z');
    if (!isNaN(d)) el.textContent = d.toLocaleString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  });
  document.addEventListener('click', function (e) {
    var rdel = e.target.closest && e.target.closest('.rsvp-del');
    if (!rdel) return;
    var tr = rdel.closest('tr');
    if (!confirm('Delete this RSVP? It cannot be undone. — លុបការឆ្លើយតបនេះមែនទេ?')) return;
    rdel.disabled = true;
    fetch('/api/dash/rsvp/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Dash-Key': dashKey },
      body: JSON.stringify({ slug: slug, id: Number(tr.dataset.id) }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'Could not delete');
        location.reload(); // counts at the top change too
      })
      .catch(function (err) { rdel.disabled = false; alert(err.message); });
  });
  document.addEventListener('click', function (e) {
    var del = e.target.closest && e.target.closest('.wish-del');
    if (!del) return;
    var row = del.closest('.wish');
    if (!confirm('Delete this wish? It cannot be undone. — លុបពរនេះមែនទេ?')) return;
    del.disabled = true;
    fetch('/api/dash/wish/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Dash-Key': dashKey },
      body: JSON.stringify({ slug: slug, id: Number(row.dataset.id) }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'Could not delete');
        row.remove();
      })
      .catch(function (err) { del.disabled = false; alert(err.message); });
  });

  // Gift ledger: add / tick off / delete.
  function giftCall(payload) {
    payload.slug = slug;
    return fetch('/api/dash/gift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Dash-Key': dashKey },
      body: JSON.stringify(payload),
    }).then(function (r) { return r.json().then(function (d) {
      if (!r.ok) throw new Error(d.error || 'Something went wrong');
      return d;
    }); });
  }
  function reloadAtGifts() { location.hash = 'gifts'; location.reload(); }
  var giftAddForm = document.getElementById('giftAdd');
  if (giftAddForm) giftAddForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, giftMsg = document.getElementById('giftMsg');
    var sub = f.querySelector('button'); sub.disabled = true; giftMsg.textContent = 'Saving…';
    giftCall({ action: 'add', name: f.elements.namedItem('name').value, amount: f.amount.value,
      currency: f.currency.value, method: f.method.value, note: f.note.value })
      .then(reloadAtGifts)
      .catch(function (err) { sub.disabled = false; giftMsg.textContent = err.message; });
  });
  document.addEventListener('change', function (e) {
    if (!e.target.classList || !e.target.classList.contains('gift-ok')) return;
    var box = e.target, tr = box.closest('tr');
    box.disabled = true;
    giftCall({ action: 'confirm', id: Number(tr.dataset.id), confirmed: box.checked })
      .then(reloadAtGifts)
      .catch(function (err) { box.disabled = false; box.checked = !box.checked; alert(err.message); });
  });
  document.addEventListener('click', function (e) {
    var del = e.target.closest && e.target.closest('.gift-del');
    if (!del) return;
    if (!confirm('Delete this gift from your ledger? It cannot be undone. — លុបចំណងដៃនេះមែនទេ?')) return;
    del.disabled = true;
    giftCall({ action: 'delete', id: Number(del.closest('tr').dataset.id) })
      .then(reloadAtGifts)
      .catch(function (err) { del.disabled = false; alert(err.message); });
  });

  btn.addEventListener('click', function () {
    var file = document.getElementById('guestFile').files[0];
    if (!file) { msg.textContent = 'Choose a file first.'; return; }
    btn.disabled = true;
    msg.textContent = 'Reading file…';

    var reader = new FileReader();
    reader.onload = function (e) {
      var rows;
      try {
        var wb = XLSX.read(e.target.result, { type: 'array' });
        rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, blankrows: false });
      } catch (err) {
        btn.disabled = false;
        msg.textContent = 'Could not read that file — please upload .xlsx or .csv';
        return;
      }
      // A = prefix, B = name. A sheet with names in A only (the old
      // one-column layout) still works: a row without B is all name.
      var guests = rows
        .map(function (r) {
          var a = String(r[0] == null ? '' : r[0]).trim();
          var b = String(r[1] == null ? '' : r[1]).trim();
          return b ? { prefix: a, nameEn: b } : { prefix: '', nameEn: a };
        })
        .filter(function (g) {
          return g.nameEn && !/^(name|names|guest|guests|no\\.?|#|ឈ្មោះ)$/i.test(g.nameEn);
        });
      if (!guests.length) { btn.disabled = false; msg.textContent = 'No names found in column B.'; return; }

      msg.textContent = 'Uploading ' + guests.length + ' guests…';
      fetch('/api/guests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Dash-Key': dashKey },
        body: JSON.stringify({ slug: slug, guests: guests }),
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) throw new Error(d.error || 'Upload failed');
          msg.textContent = (d.replaced
            ? 'Replaced ' + d.replaced + ' guests with ' + d.guests.length
            : 'Added ' + d.guests.length + ' guests') + ' — reloading…';
          location.reload();
        })
        .catch(function (err) { btn.disabled = false; msg.textContent = err.message; });
    };
    reader.readAsArrayBuffer(file);
  });
})();
</script>
</body></html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/* ────────────────────────────────────────────────────────────
   Stripe signature verification
   ──────────────────────────────────────────────────────────── */

async function verifyStripeSignature(rawBody, signatureHeader, webhookSecret) {
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => part.split("="))
  );
  const timestamp = parts.t;
  const expectedSig = parts.v1;
  if (!timestamp || !expectedSig) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signatureBytes = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedPayload));
  const computedSig = [...new Uint8Array(signatureBytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return computedSig === expectedSig;
}
