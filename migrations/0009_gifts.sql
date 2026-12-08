-- Gift ledger (ចំណងដៃ): who gave the couple what, so families can give the
-- same back at the guests' own weddings.
--
-- source:    'guest'  — the guest reported it from the invitation after
--                       scanning the couple's KHQR (not verified by anyone);
--            'couple' — the couple (or family at the gift table) entered it
--                       from the dashboard, e.g. a cash envelope.
-- method:    'khqr' | 'cash' | 'other'
-- currency:  'USD' | 'KHR'; amount as given (USD may have cents, KHR not).
-- confirmed: 1 once the couple ticks it off against their bank app / the
--            envelope; couple-entered rows start confirmed.
-- Money never passes through Weditation: the QR is the couple's own account.
CREATE TABLE IF NOT EXISTS gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  guest_code TEXT,
  name TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  method TEXT NOT NULL DEFAULT 'khqr',
  note TEXT,
  source TEXT NOT NULL DEFAULT 'guest',
  confirmed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_gifts_slug ON gifts(slug);
