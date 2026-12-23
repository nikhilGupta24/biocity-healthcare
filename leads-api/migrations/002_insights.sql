-- Biocity Leads · migration 002 — insights columns for Dashboard v2
-- Forward-only, idempotent: safe to run more than once. MySQL 5.7 / 8.x and MariaDB 10.3+.
-- Apply: phpMyAdmin → select the leads database → Import → this file (or: php bin/migrate.php).
-- Every column/index is added only if missing (information_schema check + prepared ALTER), so no
-- DELIMITER or stored procedures are needed and phpMyAdmin runs it as-is.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     VARCHAR(60) NOT NULL,
  applied_at  DATETIME    NOT NULL,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── columns ─────────────────────────────────────────────────────────────────
SET @t = 'leads';

SET @c = 'first_contacted_at';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD COLUMN first_contacted_at DATETIME NULL AFTER follow_up_at', 'DO 0') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @c = 'booked_at';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD COLUMN booked_at DATETIME NULL AFTER first_contacted_at', 'DO 0') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @c = 'status_changed_at';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD COLUMN status_changed_at DATETIME NULL AFTER booked_at', 'DO 0') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @c = 'lost_reason';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD COLUMN lost_reason VARCHAR(60) NULL AFTER status_changed_at', 'DO 0') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @c = 'est_value_paise';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD COLUMN est_value_paise INT UNSIGNED NULL AFTER cart_json', 'DO 0') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @c = 'device';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD COLUMN device VARCHAR(10) NULL AFTER user_agent', 'DO 0') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = @c);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

-- ── indexes (for the overview aggregations, saved views and follow-ups) ─────
SET @i = 'idx_leads_created_status';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD INDEX idx_leads_created_status (created_at, status)', 'DO 0') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND INDEX_NAME = @i);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @i = 'idx_leads_assigned_status';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD INDEX idx_leads_assigned_status (assigned_to, status, created_at)', 'DO 0') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND INDEX_NAME = @i);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @i = 'idx_leads_status_follow';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD INDEX idx_leads_status_follow (status, follow_up_at)', 'DO 0') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND INDEX_NAME = @i);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @i = 'idx_leads_utm';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD INDEX idx_leads_utm (utm_source, utm_medium, created_at)', 'DO 0') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND INDEX_NAME = @i);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @i = 'idx_leads_city';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD INDEX idx_leads_city (city, created_at)', 'DO 0') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND INDEX_NAME = @i);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @i = 'idx_leads_first_contact';
SET @s = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE leads ADD INDEX idx_leads_first_contact (first_contacted_at)', 'DO 0') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND INDEX_NAME = @i);
PREPARE st FROM @s;
EXECUTE st;
DEALLOCATE PREPARE st;

-- ── backfill (only fills NULLs, so re-running never overwrites newer data) ──
-- device from the stored user agent
UPDATE leads SET device = CASE
    WHEN user_agent LIKE '%iPad%' OR user_agent LIKE '%Tablet%' OR (user_agent LIKE '%Android%' AND user_agent NOT LIKE '%Mobile%') THEN 'tablet'
    WHEN user_agent LIKE '%Mobi%' OR user_agent LIKE '%iPhone%' OR user_agent LIKE '%Android%' THEN 'mobile'
    ELSE 'desktop' END
  WHERE device IS NULL AND user_agent IS NOT NULL AND user_agent <> '';

-- estimated value: cart prices at submit time (rupees → paise)
UPDATE leads l JOIN (
    SELECT x.id, SUM(CAST(JSON_UNQUOTE(JSON_EXTRACT(x.cart_json, CONCAT('$[', n.i, '].price'))) AS UNSIGNED)) AS rupees
    FROM leads x
    JOIN (SELECT 0 AS i UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7
          UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14
          UNION ALL SELECT 15 UNION ALL SELECT 16 UNION ALL SELECT 17 UNION ALL SELECT 18 UNION ALL SELECT 19 UNION ALL SELECT 20 UNION ALL SELECT 21
          UNION ALL SELECT 22 UNION ALL SELECT 23 UNION ALL SELECT 24 UNION ALL SELECT 25 UNION ALL SELECT 26 UNION ALL SELECT 27 UNION ALL SELECT 28
          UNION ALL SELECT 29) n
    WHERE x.cart_json IS NOT NULL AND x.est_value_paise IS NULL AND JSON_VALID(x.cart_json)
      AND JSON_TYPE(JSON_EXTRACT(x.cart_json, CONCAT('$[', n.i, '].price'))) IN ('INTEGER', 'UNSIGNED INTEGER')
    GROUP BY x.id
  ) t ON t.id = l.id
  SET l.est_value_paise = t.rupees * 100
  WHERE l.est_value_paise IS NULL AND t.rupees > 0;

-- estimated value: booking-modal package label "Full Body Checkup — ₹759" (price shown to the visitor)
UPDATE leads SET est_value_paise = CAST(REPLACE(TRIM(SUBSTRING_INDEX(package, '₹', -1)), ',', '') AS UNSIGNED) * 100
  WHERE est_value_paise IS NULL AND package LIKE '%₹%'
    AND REPLACE(TRIM(SUBSTRING_INDEX(package, '₹', -1)), ',', '') REGEXP '^[0-9]{1,7}$';

-- status timestamps from the status history in lead_notes ("Status: New → Contacted")
UPDATE leads l JOIN (
    SELECT lead_id, MIN(created_at) AS at FROM lead_notes
    WHERE kind = 'status' AND body LIKE 'Status: New → %' AND body NOT LIKE '%→ Junk%'
    GROUP BY lead_id
  ) n ON n.lead_id = l.id
  SET l.first_contacted_at = n.at
  WHERE l.first_contacted_at IS NULL;

UPDATE leads l JOIN (
    SELECT lead_id, MAX(created_at) AS at FROM lead_notes WHERE kind = 'status' AND body LIKE '%→ Booked' GROUP BY lead_id
  ) n ON n.lead_id = l.id
  SET l.booked_at = n.at
  WHERE l.booked_at IS NULL AND l.status = 'Booked';

UPDATE leads l JOIN (
    SELECT lead_id, MAX(created_at) AS at FROM lead_notes WHERE kind = 'status' GROUP BY lead_id
  ) n ON n.lead_id = l.id
  SET l.status_changed_at = n.at
  WHERE l.status_changed_at IS NULL;

-- leads moved on before any history existed: use updated_at as the best available estimate
UPDATE leads SET first_contacted_at = updated_at WHERE first_contacted_at IS NULL AND status IN ('Contacted', 'Booked', 'Not reachable');
UPDATE leads SET booked_at = updated_at WHERE booked_at IS NULL AND status = 'Booked';
UPDATE leads SET status_changed_at = updated_at WHERE status_changed_at IS NULL AND status <> 'New';

INSERT IGNORE INTO schema_migrations (version, applied_at) VALUES ('002_insights', NOW());
