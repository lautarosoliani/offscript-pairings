-- Every table has deleted_at: rows are soft-deleted, never hard-deleted.
-- Reads must filter on deleted_at IS NULL.

CREATE TABLE regions (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- Stored in both directions (boston -> metro_west and metro_west -> boston).
CREATE TABLE region_neighbors (
  region_id   text NOT NULL REFERENCES regions (id),
  neighbor_id text NOT NULL REFERENCES regions (id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  PRIMARY KEY (region_id, neighbor_id),
  CHECK (region_id <> neighbor_id)
);

CREATE TABLE members (
  id               text PRIMARY KEY,
  name             text NOT NULL,
  region_id        text NOT NULL REFERENCES regions (id),
  handicap         numeric(4, 1),            -- NULL when unknown (see README, case 4)
  gender           text NOT NULL,
  group_preference text NOT NULL CHECK (group_preference IN ('any', 'women_only')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);

CREATE TABLE pairing_runs (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month      text NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- At most one live run per month; soft-deleted runs stay as history.
CREATE UNIQUE INDEX pairing_runs_one_live_per_month
  ON pairing_runs (month) WHERE deleted_at IS NULL;

CREATE TABLE groups (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id           uuid NOT NULL REFERENCES pairing_runs (id),
  position         integer NOT NULL CHECK (position > 0),
  anchor_region_id text NOT NULL REFERENCES regions (id),
  women_only       boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  UNIQUE (run_id, position)
);

CREATE TABLE group_members (
  group_id   uuid NOT NULL REFERENCES groups (id),
  member_id  text NOT NULL REFERENCES members (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  PRIMARY KEY (group_id, member_id)
);

-- Rules the algorithm had to relax for a run (README, case 5).
CREATE TABLE pairing_warnings (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id     uuid NOT NULL REFERENCES pairing_runs (id),
  code       text NOT NULL,
  message    text NOT NULL,
  member_id  text REFERENCES members (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX groups_run_id_idx ON groups (run_id);
CREATE INDEX group_members_member_id_idx ON group_members (member_id);
CREATE INDEX pairing_warnings_run_id_idx ON pairing_warnings (run_id);
