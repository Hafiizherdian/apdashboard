BEGIN;

CREATE TABLE IF NOT EXISTS action_plan_realisasi (
  id              SERIAL PRIMARY KEY,
  action_plan_id  INTEGER NOT NULL UNIQUE REFERENCES action_plans(id) ON DELETE CASCADE,
  no_ap_file      TEXT,                      -- isi sel "NO AP" di Excel
  target_dos      NUMERIC(18,4),
  realisasi_dos   NUMERIC(18,4),
  target_bks      NUMERIC(18,2),
  target_rp       NUMERIC(18,2),
  realisasi_bks   NUMERIC(18,2),
  realisasi_rp    NUMERIC(18,2),
  minggu          TEXT[] NOT NULL,           -- {W43,W44,...}
  peringatan      TEXT[] NOT NULL DEFAULT '{}',
  source_filename TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS action_plan_realisasi_kategori (
  id            SERIAL PRIMARY KEY,
  realisasi_id  INTEGER NOT NULL REFERENCES action_plan_realisasi(id) ON DELETE CASCADE,
  nama          TEXT NOT NULL,
  budget        NUMERIC(18,2) NOT NULL DEFAULT 0,
  realisasi     NUMERIC(18,2) NOT NULL DEFAULT 0,
  mingguan      NUMERIC(18,2)[] NOT NULL,    -- urutannya sama dengan kolom "minggu"
  sort_order    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS action_plan_realisasi_item (
  id            SERIAL PRIMARY KEY,
  kategori_id   INTEGER NOT NULL REFERENCES action_plan_realisasi_kategori(id) ON DELETE CASCADE,
  nama          TEXT NOT NULL,
  mingguan      NUMERIC(18,2)[] NOT NULL,
  sort_order    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_aprk_realisasi ON action_plan_realisasi_kategori (realisasi_id);
CREATE INDEX IF NOT EXISTS idx_apri_kategori  ON action_plan_realisasi_item (kategori_id);

COMMIT;