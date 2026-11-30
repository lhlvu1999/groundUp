-- Run database (anonymous). One row per run, with its weeks, decisions and activity log.
--
-- Rules this schema follows:
--   * No names, accounts, e-mail or free text. A run is identified by a random id made in the
--     player's browser; the player gets a secret token that lets them delete it.
--   * Money is in cents (bigint), the same unit the simulation uses.
--   * Simulation and live-business runs share the tables. Columns only a simulation has
--     (seed, record, engine/content version) are nullable. The live-business half is provisional:
--     there is no live model yet, so it is kept small.

CREATE TABLE runs (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Made in the browser and sent with the run, so sending the same run twice stores it once.
  client_run_id        uuid NOT NULL UNIQUE,
  mode                 text NOT NULL CHECK (mode IN ('simulation', 'live')),
  -- player: uploaded from the app. playtest: loaded from a facilitator's export files.
  source               text NOT NULL CHECK (source IN ('player', 'playtest')),
  consent_version      text NOT NULL,
  received_at          timestamptz NOT NULL DEFAULT now(),
  -- sha-256 of the secret token the player holds. The token itself is never stored.
  delete_token_hash    text NOT NULL,

  export_format_version integer NOT NULL,
  engine_version       text,
  content_version      text,
  -- true: the server replayed the record and every week matched. false: not checked (different
  -- engine version, or a live run). A mismatch is rejected, never stored.
  verified             boolean NOT NULL DEFAULT false,

  business_category    text NOT NULL DEFAULT 'coffee_shop',
  location             text,
  starting_cash        bigint,
  seed                 text,
  started_at           timestamptz,
  status               text NOT NULL CHECK (status IN ('running', 'bankrupt', 'complete')),
  weeks_played         integer NOT NULL CHECK (weeks_played >= 0),
  run_length_weeks     integer,

  -- Facilitator label such as "P03". Only for source = 'playtest'; never a real name.
  participant_label    text,

  -- Figures worked out when the run is stored, so common questions are cheap to answer.
  final_cash           bigint,
  final_health         integer,
  sessions             integer NOT NULL DEFAULT 0,
  active_minutes       numeric(10, 2) NOT NULL DEFAULT 0,

  -- The engine's replayable record (simulation only), with the business name removed.
  record               jsonb
);

CREATE INDEX runs_mode_source_idx ON runs (mode, source);
CREATE INDEX runs_received_idx ON runs (received_at);

CREATE TABLE run_weeks (
  run_id     uuid    NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  week       integer NOT NULL CHECK (week >= 1),
  cash       bigint  NOT NULL,
  customers  integer NOT NULL,
  revenue    bigint  NOT NULL,
  profit     bigint  NOT NULL,
  health     integer,
  PRIMARY KEY (run_id, week)
);

CREATE TABLE run_decisions (
  run_id              uuid    NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  seq                 integer NOT NULL,
  week                integer NOT NULL CHECK (week >= 1),
  event               text    NOT NULL,
  option              text    NOT NULL,
  -- true when time ran out and the default option applied
  automatic           boolean NOT NULL,
  predicted_profit    text CHECK (predicted_profit IN ('down', 'flat', 'up')),
  predicted_customers text CHECK (predicted_customers IN ('down', 'flat', 'up')),
  actual_profit       text CHECK (actual_profit IN ('down', 'flat', 'up')),
  actual_customers    text CHECK (actual_customers IN ('down', 'flat', 'up')),
  -- null: no prediction, or its effect arrives in a later week
  verdict             text CHECK (verdict IN ('as_expected', 'partly', 'different')),
  reflection          text,
  PRIMARY KEY (run_id, seq)
);

CREATE INDEX run_decisions_event_option_idx ON run_decisions (event, option);

-- What was opened and when. Names and a small data object only; no free text.
CREATE TABLE run_events (
  run_id   uuid    NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  seq      integer NOT NULL,
  t        timestamptz NOT NULL,
  name     text    NOT NULL,
  session  text,
  data     jsonb,
  PRIMARY KEY (run_id, seq)
);

CREATE INDEX run_events_name_idx ON run_events (name);
