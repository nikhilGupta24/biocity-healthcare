-- Biocity Healthcare · lead capture + management
-- MySQL 5.7 / 8.x and MariaDB 10.3+ · utf8mb4 · InnoDB
-- Import once (phpMyAdmin → Import, or: mysql -u USER -p DBNAME < schema.sql).
-- Every timestamp is written by PHP in config TIMEZONE (Asia/Kolkata), never by the DB clock.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS admin_users (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username         VARCHAR(60)  NOT NULL,
  display_name     VARCHAR(120) NOT NULL DEFAULT '',
  email            VARCHAR(190) NULL,
  password_hash    VARCHAR(255) NOT NULL,
  role             ENUM('admin','staff') NOT NULL DEFAULT 'staff',
  totp_secret      VARCHAR(64)  NULL,
  failed_attempts  INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until     DATETIME     NULL,
  last_login       DATETIME     NULL,
  active           TINYINT(1)   NOT NULL DEFAULT 1,
  created_at       DATETIME     NOT NULL,
  updated_at       DATETIME     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leads (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  created_at         DATETIME     NOT NULL,
  updated_at         DATETIME     NOT NULL,
  source_form        VARCHAR(40)  NOT NULL,
  page_url           VARCHAR(500) NULL,
  name               VARCHAR(120) NULL,
  phone              VARCHAR(15)  NULL,
  email              VARCHAR(190) NULL,
  city               VARCHAR(80)  NULL,
  package            VARCHAR(255) NULL,
  cart_json          TEXT         NULL,
  est_value_paise    INT UNSIGNED NULL,
  message            TEXT         NULL,
  consent_contact    TINYINT(1)   NOT NULL DEFAULT 0,
  consent_marketing  TINYINT(1)   NOT NULL DEFAULT 0,
  consent_version    VARCHAR(20)  NULL,
  utm_source         VARCHAR(150) NULL,
  utm_medium         VARCHAR(150) NULL,
  utm_campaign       VARCHAR(150) NULL,
  utm_term           VARCHAR(150) NULL,
  utm_content        VARCHAR(150) NULL,
  gclid              VARCHAR(255) NULL,
  fbclid             VARCHAR(255) NULL,
  referrer           VARCHAR(500) NULL,
  ip_hash            CHAR(64)     CHARACTER SET ascii NULL,
  user_agent         VARCHAR(255) NULL,
  device             VARCHAR(10)  NULL,
  status             ENUM('New','Contacted','Booked','Not reachable','Junk') NOT NULL DEFAULT 'New',
  assigned_to        INT UNSIGNED NULL,
  follow_up_at       DATETIME     NULL,
  first_contacted_at DATETIME     NULL,
  booked_at          DATETIME     NULL,
  status_changed_at  DATETIME     NULL,
  lost_reason        VARCHAR(60)  NULL,
  notes              TEXT         NULL,
  submit_count       INT UNSIGNED NOT NULL DEFAULT 1,
  notify_status      VARCHAR(120) NULL,
  notified_at        DATETIME     NULL,
  anonymised_at      DATETIME     NULL,
  PRIMARY KEY (id),
  KEY idx_leads_created (created_at),
  KEY idx_leads_status (status),
  KEY idx_leads_phone (phone),
  KEY idx_leads_email (email),
  KEY idx_leads_dupe (source_form, phone, created_at),
  KEY idx_leads_follow (follow_up_at),
  KEY idx_leads_assigned (assigned_to),
  KEY idx_leads_created_status (created_at, status),
  KEY idx_leads_assigned_status (assigned_to, status, created_at),
  KEY idx_leads_status_follow (status, follow_up_at),
  KEY idx_leads_utm (utm_source, utm_medium, created_at),
  KEY idx_leads_city (city, created_at),
  KEY idx_leads_first_contact (first_contacted_at),
  CONSTRAINT fk_leads_assigned FOREIGN KEY (assigned_to) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_notes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lead_id     INT UNSIGNED NOT NULL,
  user_id     INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL,
  kind        ENUM('note','status','assign','follow_up','system') NOT NULL DEFAULT 'note',
  body        TEXT         NOT NULL,
  PRIMARY KEY (id),
  KEY idx_notes_lead (lead_id, created_at),
  CONSTRAINT fk_notes_lead FOREIGN KEY (lead_id) REFERENCES leads (id) ON DELETE CASCADE,
  CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  at        DATETIME     NOT NULL,
  user_id   INT UNSIGNED NULL,
  username  VARCHAR(60)  NULL,
  action    VARCHAR(60)  NOT NULL,
  lead_id   INT UNSIGNED NULL,
  detail    VARCHAR(500) NULL,
  ip_hash   CHAR(64)     CHARACTER SET ascii NULL,
  PRIMARY KEY (id),
  KEY idx_audit_at (at),
  KEY idx_audit_lead (lead_id),
  KEY idx_audit_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  rl_key    VARCHAR(100) CHARACTER SET ascii NOT NULL,
  hits      INT UNSIGNED NOT NULL DEFAULT 0,
  reset_at  INT UNSIGNED NOT NULL,
  PRIMARY KEY (rl_key),
  KEY idx_rl_reset (reset_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Fresh installs already include every migration in migrations/; record them so bin/migrate.php skips them.
CREATE TABLE IF NOT EXISTS schema_migrations (
  version     VARCHAR(60) NOT NULL,
  applied_at  DATETIME    NOT NULL,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO schema_migrations (version, applied_at) VALUES ('002_insights', NOW());
