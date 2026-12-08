-- Automatic payment confirmation through the Bakong Open API.
--
-- Each order gets its own KHQR with the exact amount built in. Bakong
-- identifies a payment by the MD5 of that QR string, so the Worker can ask
-- "has this QR been paid?" (check_transaction_by_md5) and mark the order paid
-- by itself. The slip upload stays as the fallback.
--
-- plan:          'essential' | 'premium' (self-checkout plans); NULL on older
--                orders, which fall back to the template's own price.
-- amount_total / currency (from 0001) now hold the plan price in cents, USD.
-- khqr:          the QR string currently shown to the customer.
-- khqr_md5:      its MD5 — what Bakong is asked about.
-- khqr_created / khqr_expires: epoch ms; an expired QR is replaced by a new one.
-- bakong_checks / bakong_last_check: how often and when (epoch ms) Bakong was
--                asked about this order — the API allows ~100 requests a day.
-- paid_via:      'bakong' (automatic) | 'slip' (owner approved) | 'dev'.
-- bakong_hash:   Bakong's transaction hash, for the owner's records.
ALTER TABLE orders ADD COLUMN plan TEXT;
ALTER TABLE orders ADD COLUMN khqr TEXT;
ALTER TABLE orders ADD COLUMN khqr_md5 TEXT;
ALTER TABLE orders ADD COLUMN khqr_created INTEGER;
ALTER TABLE orders ADD COLUMN khqr_expires INTEGER;
ALTER TABLE orders ADD COLUMN bakong_checks INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN bakong_last_check INTEGER;
ALTER TABLE orders ADD COLUMN paid_via TEXT;
ALTER TABLE orders ADD COLUMN bakong_hash TEXT;

-- Requests made to Bakong per day (Cambodia time), so the Worker stays under
-- the daily limit and falls back to slips when it runs low.
CREATE TABLE IF NOT EXISTS bakong_usage (
  day TEXT PRIMARY KEY,
  requests INTEGER NOT NULL DEFAULT 0,
  alerted INTEGER NOT NULL DEFAULT 0
);
