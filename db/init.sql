-- Схема БД для предсказаний TI 2026.
-- Запускается автоматически Postgres-контейнером при первой инициализации.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nickname      TEXT UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16 команд-участниц основного турнира (групповой этап + плей-офф).
-- seed_type: 'invite' = прямой инвайт, 'qualifier' = прошла через квалификацию.
CREATE TABLE IF NOT EXISTS teams (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  region     TEXT,
  seed_type  TEXT NOT NULL DEFAULT 'qualifier',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Предсказание итоговой расстановки группового (swiss) этапа: место 1..16
-- для каждой команды. 1-3 = прямой проход (4-0), 4-8 = проход через
-- решающий раунд, 9-16 = вылет. Одна расстановка на пользователя.
CREATE TABLE IF NOT EXISTS group_predictions (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_id    INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  place      INTEGER NOT NULL CHECK (place BETWEEN 1 AND 16),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, place),
  UNIQUE (user_id, team_id)
);

-- Фактическая итоговая расстановка группового этапа — вносится админом
-- после его завершения. Топ-8 по actual_position = реальный посев плей-офф.
CREATE TABLE IF NOT EXISTS group_actual_results (
  id              SERIAL PRIMARY KEY,
  team_id         INTEGER NOT NULL UNIQUE REFERENCES teams(id) ON DELETE CASCADE,
  actual_position INTEGER NOT NULL UNIQUE CHECK (actual_position BETWEEN 1 AND 16),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Предсказания пользователей по сетке плей-офф (double-elimination, 8 команд).
-- match_id — строковый id матча из lib/playoff.js (buildDoubleElim).
CREATE TABLE IF NOT EXISTS playoff_predictions (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id       TEXT NOT NULL,
  winner_team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, match_id)
);

-- Фактические результаты матчей плей-офф — вносятся админом по мере
-- прохождения турнира. Та же форма, что и playoff_predictions, поэтому
-- обе резолвятся тем же lib/brackets.js::resolveBracket.
CREATE TABLE IF NOT EXISTS playoff_actual_results (
  id             SERIAL PRIMARY KEY,
  match_id       TEXT NOT NULL UNIQUE,
  winner_team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Сид участников The International 2026 (Шанхай, 13-23 августа 2026).
-- 7 прямых инвайтов + 9 победителей региональных квалификаций (завершились
-- к концу июня 2026). Источник: Liquipedia / GosuGamers / BLAST / dotesports.
INSERT INTO teams (name, region, seed_type) VALUES
  ('Team Falcons',      'Western Europe', 'invite'),
  ('Team Liquid',       'Western Europe', 'invite'),
  ('Tundra Esports',    'Western Europe', 'invite'),
  ('Aurora Gaming',     'Eastern Europe', 'invite'),
  ('Team Yandex',       'Eastern Europe', 'invite'),
  ('BoomBoys',          'Eastern Europe', 'invite'),
  ('Xtreme Gaming',     'China',          'invite'),
  ('Team Spirit',       'Europe',         'qualifier'),
  ('TEAM VISION',       'Europe',         'qualifier'),
  ('HULIGANI',          'Europe',         'qualifier'),
  ('Nigma Galaxy',      'Europe',         'qualifier'),
  ('Team Resilience',   'China',          'qualifier'),
  ('Vici Gaming',       'China',          'qualifier'),
  ('OG',                'Southeast Asia', 'qualifier'),
  ('GamerLegion',       'North America',  'qualifier'),
  ('LGD Gaming',        'South America',  'qualifier')
ON CONFLICT (name) DO NOTHING;
