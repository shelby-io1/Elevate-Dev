-- ============================================================
-- ElevateDev application schema (public schema, Neon Postgres)
-- Auth users live in neon_auth.user; we reference auth_id there.
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id       UUID NOT NULL UNIQUE REFERENCES neon_auth.user(id) ON DELETE CASCADE,
  role          TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','admin')),
  full_name     TEXT NOT NULL DEFAULT '',
  phone         TEXT,
  country       TEXT,
  city          TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS internship_tracks (
  id           SERIAL PRIMARY KEY,
  title        TEXT NOT NULL UNIQUE,
  slug         TEXT NOT NULL UNIQUE,
  category     TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  image        TEXT,
  price_pkr    INT NOT NULL DEFAULT 0,
  is_active    BOOLEAN NOT NULL DEFAULT true,
  is_top_pick  BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS courses (
  id                 SERIAL PRIMARY KEY,
  title              TEXT NOT NULL UNIQUE,
  slug               TEXT NOT NULL UNIQUE,
  category           TEXT NOT NULL,
  description        TEXT NOT NULL DEFAULT '',
  image              TEXT,
  duration_weeks     INT,
  price_pkr          INT NOT NULL DEFAULT 0,
  original_price_pkr INT NOT NULL DEFAULT 0,
  is_active          BOOLEAN NOT NULL DEFAULT true,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type                   TEXT NOT NULL CHECK (type IN ('internship','training')),
  track_id               INT REFERENCES internship_tracks(id),
  course_id              INT REFERENCES courses(id),
  status                 TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  payment_screenshot_url TEXT,
  payment_method         TEXT,
  payment_reference      TEXT,
  applied_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at             TIMESTAMPTZ,
  decided_by             UUID REFERENCES users(id),
  UNIQUE (user_id, type, track_id),
  UNIQUE (user_id, type, course_id)
);

CREATE TABLE IF NOT EXISTS interns (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  application_id       UUID REFERENCES applications(id),
  track_id             INT REFERENCES internship_tracks(id),
  student_id           TEXT UNIQUE,
  cohort               TEXT NOT NULL DEFAULT 'Batch 01',
  mentor_id            UUID REFERENCES users(id),
  mentor_name          TEXT NOT NULL DEFAULT 'Vishal Rajpoot',
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','withdrawn')),
  start_date           DATE NOT NULL,
  end_date             DATE NOT NULL,
  progress_percent     INT NOT NULL DEFAULT 0,
  next_milestone       TEXT,
  linkedin_url         TEXT,
  portfolio_url        TEXT,
  github_url            TEXT,
  dataset_url          TEXT,
  offer_letter_status  TEXT NOT NULL DEFAULT 'pending' CHECK (offer_letter_status IN ('pending','issued','downloaded')),
  offer_letter_path    TEXT,
  offer_letter_issued_at TIMESTAMPTZ,
  certificate_status   TEXT NOT NULL DEFAULT 'pending' CHECK (certificate_status IN ('pending','issued','downloaded')),
  certificate_path     TEXT,
  certificate_issued_at TIMESTAMPTZ,
  lor_status           TEXT NOT NULL DEFAULT 'pending' CHECK (lor_status IN ('pending','issued')),
  lor_path             TEXT,
  invoice_status       TEXT NOT NULL DEFAULT 'pending' CHECK (invoice_status IN ('pending','paid')),
  invoice_amount_pkr   INT,
  invoice_path         TEXT,
  invoice_paid_at      TIMESTAMPTZ,
  identity_verified    BOOLEAN NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS intern_projects (
  id           SERIAL PRIMARY KEY,
  intern_id    UUID NOT NULL REFERENCES interns(id) ON DELETE CASCADE,
  number       INT NOT NULL CHECK (number BETWEEN 1 AND 4),
  title        TEXT NOT NULL,
  description  TEXT,
  due_date     DATE,
  status       TEXT NOT NULL DEFAULT 'locked' CHECK (status IN ('locked','in_progress','submitted','approved')),
  submission_url TEXT,
  started_at   TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  UNIQUE (intern_id, number)
);

CREATE TABLE IF NOT EXISTS intern_checkpoints (
  id            SERIAL PRIMARY KEY,
  intern_id     UUID NOT NULL REFERENCES interns(id) ON DELETE CASCADE,
  key           TEXT NOT NULL,
  label         TEXT NOT NULL,
  is_done       BOOLEAN NOT NULL DEFAULT false,
  done_at       TIMESTAMPTZ,
  UNIQUE (intern_id, key)
);

CREATE TABLE IF NOT EXISTS certificates (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intern_id      UUID NOT NULL REFERENCES interns(id) ON DELETE CASCADE,
  certificate_id TEXT NOT NULL UNIQUE,
  issue_date     DATE NOT NULL,
  pdf_path       TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS offer_letters (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intern_id  UUID NOT NULL REFERENCES interns(id) ON DELETE CASCADE,
  issue_date DATE NOT NULL,
  pdf_path   TEXT NOT NULL,
  downloaded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lor_documents (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intern_id  UUID NOT NULL REFERENCES interns(id) ON DELETE CASCADE,
  issue_date DATE NOT NULL,
  pdf_path   TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS announcements (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  audience   TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all','interns')),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resources (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL,
  url        TEXT NOT NULL DEFAULT '',
  intern_id  UUID REFERENCES interns(id) ON DELETE CASCADE,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mentor_notes (
  id         SERIAL PRIMARY KEY,
  intern_id  UUID NOT NULL REFERENCES interns(id) ON DELETE CASCADE,
  note       TEXT NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id          SERIAL PRIMARY KEY,
  intern_id   UUID NOT NULL REFERENCES interns(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body        TEXT NOT NULL,
  image_url   TEXT,
  mime_type   TEXT,
  is_read     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guest_messages (
  id          SERIAL PRIMARY KEY,
  email       TEXT NOT NULL,
  sender      TEXT NOT NULL DEFAULT 'guest' CHECK (sender IN ('guest','support')),
  body        TEXT NOT NULL,
  domain      TEXT,
  image_url   TEXT,
  mime_type   TEXT,
  is_read     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  subject    TEXT NOT NULL DEFAULT '',
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS site_settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO site_settings (key, value) VALUES ('site_name', 'ElevateDev')
ON CONFLICT (key) DO NOTHING;
INSERT INTO site_settings (key, value) VALUES ('site_tagline', 'up leveling your tech career')
ON CONFLICT (key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_interns_user ON interns(user_id);
CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_intern ON messages(intern_id, created_at);
CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages(created_at);
