-- Page-view counter for published invitations.
--
-- Rolled up per (slug, day) rather than one row per hit: the couple only wants
-- a count, so there is no visitor id, no cookie and no IP stored anywhere —
-- nothing personal to protect, and the table stays a few hundred rows per
-- invitation forever. Keeping `day` instead of a single counter column costs
-- nothing and preserves the history, so a chart is possible later.

CREATE TABLE IF NOT EXISTS invite_visits (
  slug  TEXT NOT NULL,
  day   TEXT NOT NULL,                 -- 'YYYY-MM-DD', UTC
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (slug, day)
);

CREATE INDEX IF NOT EXISTS idx_visits_slug ON invite_visits(slug);
