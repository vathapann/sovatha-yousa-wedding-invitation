-- Essential → Premium upgrades. An upgrade is paid like any order (its own
-- KHQR, slip fallback, Telegram approve), as an orders row with plan
-- 'upgrade' whose upgrade_of names the order being upgraded. When it is
-- paid, that order's plan becomes 'premium'.
ALTER TABLE orders ADD COLUMN upgrade_of TEXT;
CREATE INDEX IF NOT EXISTS orders_upgrade_of ON orders (upgrade_of);
