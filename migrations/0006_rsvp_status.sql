-- RSVPs gain a third answer and the part of the day a guest will join.
--
-- status: 'yes' | 'maybe' | 'no'. `attending` (1/0) stays for older rows and
--         is kept in step (1 only for 'yes'); rows from before this migration
--         have status NULL and are read from `attending`.
-- part:   'morning' | 'evening' | 'both' — only for 'yes'.
-- A guest replying from their personal link (guest_code set) updates their
-- own row instead of adding another, so updated_at records the last change.
ALTER TABLE rsvps ADD COLUMN status TEXT;
ALTER TABLE rsvps ADD COLUMN part TEXT;
ALTER TABLE rsvps ADD COLUMN updated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_rsvps_guest ON rsvps(slug, guest_code);
