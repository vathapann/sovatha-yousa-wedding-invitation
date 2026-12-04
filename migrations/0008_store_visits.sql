-- Store (home page) visits per day and source, to see which platform brings
-- visitors. Source = the link's ?ref= (or utm_source), else the referring
-- site, else "direct". Counts only — no IPs, cookies' values or user data.
CREATE TABLE IF NOT EXISTS store_visits (
  day     TEXT NOT NULL,              -- YYYY-MM-DD (UTC)
  source  TEXT NOT NULL,              -- facebook, tiktok, instagram, telegram, invitation, google, direct, other…
  visits  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, source)
);
