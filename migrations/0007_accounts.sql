-- Customer accounts: one person owns all their orders (invitations).
-- Identity today is the customer's Telegram chat; `email` is reserved for a
-- later email-code login. Orders keep their access codes, which now act as a
-- one-time "claim this order" code; the old access-code login keeps working.

CREATE TABLE IF NOT EXISTS customers (
  id            TEXT PRIMARY KEY,          -- "cus_<hex>"
  tg_chat_id    TEXT UNIQUE,               -- Telegram chat that logs in to this account
  tg_name       TEXT,                      -- Telegram first name, for "Hi, <name>"
  email         TEXT UNIQUE,               -- reserved (email login, not built yet)
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);

ALTER TABLE orders ADD COLUMN customer_id TEXT;   -- owning account (NULL = not claimed yet)
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

-- Pending "Continue with Telegram" logins: the browser holds `token`; the bot's
-- /start login_<token> fills in the chat, then the 6-digit code finishes it.
CREATE TABLE IF NOT EXISTS login_tokens (
  token       TEXT PRIMARY KEY,
  created_at  INTEGER NOT NULL,            -- epoch seconds (tokens live 10 minutes)
  customer_id TEXT                         -- set once the customer pressed Start
);

-- Backfill: every Telegram chat already linked to orders becomes one account
-- owning those orders, so existing customers see all their invitations.
INSERT OR IGNORE INTO customers (id, tg_chat_id)
  SELECT 'cus_' || lower(hex(randomblob(8))), tg_chat_id
  FROM (SELECT DISTINCT tg_chat_id FROM orders WHERE tg_chat_id IS NOT NULL);

UPDATE orders
  SET customer_id = (SELECT c.id FROM customers c WHERE c.tg_chat_id = orders.tg_chat_id)
  WHERE tg_chat_id IS NOT NULL AND customer_id IS NULL;
