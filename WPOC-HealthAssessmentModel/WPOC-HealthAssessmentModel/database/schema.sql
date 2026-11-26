-- WPOC Health Assessment — PostgreSQL schema (17 core tables)
-- Prototype by White Polar Consultancy. Seed data: data/seed/*.json (sample, pending clinical review).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role        AS ENUM ('patient','doctor','reviewer','admin');
CREATE TYPE review_status    AS ENUM ('draft','in_review','approved');
CREATE TYPE severity_level   AS ENUM ('mild','moderate','serious','emergency');
CREATE TYPE symptom_weight   AS ENUM ('key','common');
CREATE TYPE moderation_state AS ENUM ('visible','pending_review','removed');
CREATE TYPE appt_status      AS ENUM ('requested','confirmed','cancelled','completed');

-- 1. Users
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name     TEXT,
  role          user_role NOT NULL DEFAULT 'patient',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. UserHealthProfiles (sensitive columns encrypted at the application layer)
CREATE TABLE user_health_profiles (
  user_id           UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  date_of_birth     DATE,
  sex               TEXT,
  height_cm         NUMERIC(5,1),
  weight_kg         NUMERIC(5,1),
  conditions_enc    BYTEA,
  allergies_enc     BYTEA,
  medications_enc   BYTEA,
  emergency_contact TEXT,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Specializations
CREATE TABLE specializations (
  id          SERIAL PRIMARY KEY,
  name        TEXT UNIQUE NOT NULL,
  typical_qualifications TEXT,
  description TEXT
);

-- 3. Symptoms
CREATE TABLE symptoms (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  description TEXT,
  is_red_flag BOOLEAN NOT NULL DEFAULT false,
  is_active   BOOLEAN NOT NULL DEFAULT true
);

-- 5. Diseases
CREATE TABLE diseases (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  aliases           TEXT[] DEFAULT '{}',
  overview          TEXT,
  causes            TEXT[] DEFAULT '{}',
  risk_factors      TEXT[] DEFAULT '{}',
  severity          severity_level NOT NULL,
  is_chronic        BOOLEAN NOT NULL DEFAULT false,
  when_to_seek_care TEXT[] DEFAULT '{}',
  specialization_id INT REFERENCES specializations(id),
  review_status     review_status NOT NULL DEFAULT 'draft',
  reviewed_by       UUID REFERENCES users(id),
  reviewed_at       TIMESTAMPTZ,
  is_active         BOOLEAN NOT NULL DEFAULT true
);

-- 6. DiseaseSymptoms
CREATE TABLE disease_symptoms (
  disease_id TEXT REFERENCES diseases(id) ON DELETE CASCADE,
  symptom_id TEXT REFERENCES symptoms(id) ON DELETE CASCADE,
  weight     symptom_weight NOT NULL DEFAULT 'common',
  PRIMARY KEY (disease_id, symptom_id)
);

-- 7. Treatments
CREATE TABLE treatments (
  id               SERIAL PRIMARY KEY,
  disease_id       TEXT NOT NULL REFERENCES diseases(id) ON DELETE CASCADE,
  diagnostic_tests TEXT[] DEFAULT '{}',
  approaches       TEXT[] DEFAULT '{}',
  lifestyle        TEXT[] DEFAULT '{}',
  prevention       TEXT[] DEFAULT '{}',
  review_status    review_status NOT NULL DEFAULT 'draft',
  reviewed_by      UUID REFERENCES users(id)
);

-- 4. UserSelectedSymptoms (one row per symptom per evaluation)
CREATE TABLE user_selected_symptoms (
  id            BIGSERIAL PRIMARY KEY,
  user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
  evaluation_id UUID NOT NULL,
  symptom_id    TEXT NOT NULL REFERENCES symptoms(id),
  severity      TEXT CHECK (severity IN ('Mild','Moderate','Severe')),
  duration      TEXT,
  frequency     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON user_selected_symptoms (evaluation_id);

-- 10. Hospitals
CREATE TABLE hospitals (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL,
  address       TEXT,
  latitude      NUMERIC(9,6),
  longitude     NUMERIC(9,6),
  phone         TEXT,
  has_emergency BOOLEAN NOT NULL DEFAULT false,
  is_active     BOOLEAN NOT NULL DEFAULT true
);

-- 8. Doctors
CREATE TABLE doctors (
  id                   SERIAL PRIMARY KEY,
  user_id              UUID REFERENCES users(id),
  name                 TEXT NOT NULL,
  photo_url            TEXT,
  specialization_id    INT NOT NULL REFERENCES specializations(id),
  qualifications       TEXT,
  experience_years     INT,
  hospital_id          INT REFERENCES hospitals(id),
  rating               NUMERIC(2,1),
  review_count         INT DEFAULT 0,
  consultation_fee_inr INT,
  languages            TEXT[] DEFAULT '{}',
  is_active            BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX ON doctors (specialization_id);

-- 11. DoctorAvailability
CREATE TABLE doctor_availability (
  id           SERIAL PRIMARY KEY,
  doctor_id    INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  weekday      SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time   TIME NOT NULL,
  end_time     TIME NOT NULL,
  slot_minutes INT NOT NULL DEFAULT 15
);

-- 12. Appointments
CREATE TABLE appointments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id),
  doctor_id  INT NOT NULL REFERENCES doctors(id),
  slot_at    TIMESTAMPTZ NOT NULL,
  reason     TEXT,
  status     appt_status NOT NULL DEFAULT 'requested',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (doctor_id, slot_at)
);

-- 13. Communities
CREATE TABLE communities (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  disease_id  TEXT REFERENCES diseases(id),
  description TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT true
);

-- 14. CommunityMembers
CREATE TABLE community_members (
  community_id TEXT REFERENCES communities(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL DEFAULT 'member',
  joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);

-- 15. CommunityPosts
CREATE TABLE community_posts (
  id                BIGSERIAL PRIMARY KEY,
  community_id      TEXT NOT NULL REFERENCES communities(id),
  user_id           UUID REFERENCES users(id),
  is_anonymous      BOOLEAN NOT NULL DEFAULT true,
  title             TEXT NOT NULL,
  body              TEXT NOT NULL,
  consent_given     BOOLEAN NOT NULL DEFAULT false,
  like_count        INT NOT NULL DEFAULT 0,
  report_count      INT NOT NULL DEFAULT 0,
  moderation_status moderation_state NOT NULL DEFAULT 'visible',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. CommunityComments
CREATE TABLE community_comments (
  id                BIGSERIAL PRIMARY KEY,
  post_id           BIGINT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id           UUID REFERENCES users(id),
  is_anonymous      BOOLEAN NOT NULL DEFAULT true,
  body              TEXT NOT NULL,
  moderation_status moderation_state NOT NULL DEFAULT 'visible',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 17. AIChatHistory (stored only with user consent)
CREATE TABLE ai_chat_history (
  id              BIGSERIAL PRIMARY KEY,
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  session_id      UUID NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('user','assistant')),
  message         TEXT NOT NULL,
  sources         JSONB DEFAULT '[]',
  guardrail_flags TEXT[] DEFAULT '{}',
  provider        TEXT,
  model           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON ai_chat_history (session_id);
