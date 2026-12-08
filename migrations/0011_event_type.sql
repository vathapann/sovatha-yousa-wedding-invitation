-- Event type of an order: NULL/"wedding" or "engagement" (ភ្ជាប់ពាក្យ).
-- Chosen at checkout; publishing copies it into the invitation config
-- (config.eventType), where it swaps the templates' wedding wording.
ALTER TABLE orders ADD COLUMN event_type TEXT;
