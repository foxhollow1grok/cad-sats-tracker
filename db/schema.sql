CREATE TABLE IF NOT EXISTS entries (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('exchange','app','etf','broker')),
  ticker TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  pricing_model TEXT NOT NULL,
  live_source TEXT,
  fee_pct NUMERIC,
  spread_pct NUMERIC,
  spread_low_pct NUMERIC,
  recurring_spread_pct NUMERIC,
  small_order_surcharge NUMERIC,
  mgmt_fee_pct NUMERIC,
  mer_pct NUMERIC,
  commission_cad NUMERIC,
  fee_summary TEXT,
  funding TEXT,
  limits TEXT,
  btc_withdrawal TEXT,
  self_custody BOOLEAN NOT NULL DEFAULT false,
  summary TEXT,
  promo TEXT,
  promo_source_url TEXT,
  website_url TEXT NOT NULL,
  referral_url TEXT,
  sources JSONB NOT NULL DEFAULT '[]',
  last_verified DATE NOT NULL,
  published BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fee_reports (
  id SERIAL PRIMARY KEY,
  entry_slug TEXT,
  platform_name TEXT,
  what_changed TEXT NOT NULL,
  source_url TEXT,
  email TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS signups (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  source TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  synced_to_provider BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS zero_result_searches (
  id SERIAL PRIMARY KEY,
  query TEXT NOT NULL,
  filters TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pageviews (
  day DATE NOT NULL,
  path TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);

CREATE TABLE IF NOT EXISTS sponsor_weeks (
  id SERIAL PRIMARY KEY,
  week_start DATE NOT NULL UNIQUE,
  sponsor_name TEXT,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','held','booked')),
  price_cad NUMERIC NOT NULL DEFAULT 49,
  message TEXT,
  link_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sponsor_clicks (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL,
  target_url TEXT NOT NULL,
  referer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sponsor_clicks_slug_idx ON sponsor_clicks (slug);

CREATE TABLE IF NOT EXISTS sponsor_inquiries (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS errors (
  id SERIAL PRIMARY KEY,
  where_ TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS price_snapshots (
  source TEXT PRIMARY KEY,
  bid NUMERIC,
  ask NUMERIC,
  last NUMERIC,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS newsletter_issues (
  id SERIAL PRIMARY KEY,
  issue_key TEXT NOT NULL UNIQUE,
  subject TEXT NOT NULL,
  preheader TEXT,
  html TEXT NOT NULL,
  text_body TEXT NOT NULL,
  data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS newsletter_sends (
  id SERIAL PRIMARY KEY,
  issue_key TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('dry-run','test','audience')),
  recipient TEXT,
  status TEXT NOT NULL,
  provider_id TEXT,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- CASL one-click unsubscribe: signups.status = 'unsubscribed' when a subscriber opts out.
ALTER TABLE signups ADD COLUMN IF NOT EXISTS unsubscribed_at TIMESTAMPTZ;

-- Audience sends: one row per (issue, subscriber). status: pending -> claimed -> sent | failed (retryable) | unknown (never auto-retried) | skipped.
CREATE TABLE IF NOT EXISTS newsletter_recipient_sends (
  issue_key TEXT NOT NULL,
  signup_id INTEGER NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','claimed','sent','failed','unknown','skipped')),
  provider_id TEXT,
  detail TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_key, signup_id)
);

-- Privacy-friendly traffic sources for page views: bare referrer hostname, "utm:<utm_source>", "direct" or "internal".
-- No cookies, IPs, or full referrer URLs are stored. Created lazily by /api/pv too.
CREATE TABLE IF NOT EXISTS pageview_sources (
  day DATE NOT NULL,
  source TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, source)
);

-- Cookie-free campaign attribution on newsletter signups and outbound /go/ clicks.
-- Nullable; added lazily by the app (ensureAttributionColumns) or by running these statements.
ALTER TABLE signups ADD COLUMN IF NOT EXISTS utm_source TEXT;
ALTER TABLE signups ADD COLUMN IF NOT EXISTS utm_medium TEXT;
ALTER TABLE signups ADD COLUMN IF NOT EXISTS utm_campaign TEXT;
ALTER TABLE sponsor_clicks ADD COLUMN IF NOT EXISTS utm_source TEXT;
ALTER TABLE sponsor_clicks ADD COLUMN IF NOT EXISTS utm_medium TEXT;
ALTER TABLE sponsor_clicks ADD COLUMN IF NOT EXISTS utm_campaign TEXT;
