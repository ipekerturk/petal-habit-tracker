CREATE TABLE users (
  id uuid PRIMARY KEY,
  email varchar(254) NOT NULL UNIQUE,
  display_name varchar(60) NOT NULL,
  password_hash varchar(60) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email = lower(btrim(email)) AND char_length(email) > 0),
  CHECK (char_length(btrim(display_name)) > 0),
  CHECK (char_length(password_hash) = 60)
);

CREATE TABLE categories (
  id smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name varchar(32) NOT NULL UNIQUE
);

-- The category catalog is application configuration. Fresh accounts have no habits or check-ins.
INSERT INTO categories (name) VALUES
  ('Wellness'), ('Learning'), ('Self-care'), ('Fitness'), ('Mindfulness'), ('Sleep'), ('Other');

CREATE TABLE user_settings (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme varchar(8) NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
  week_starts_on smallint NOT NULL DEFAULT 1 CHECK (week_starts_on IN (0, 1)),
  time_zone varchar(80) NOT NULL DEFAULT 'UTC' CHECK (char_length(btrim(time_zone)) > 0)
);

CREATE TABLE habits (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id smallint NOT NULL REFERENCES categories(id),
  name varchar(60) NOT NULL CHECK (char_length(btrim(name)) > 0),
  description varchar(120) NOT NULL CHECK (char_length(btrim(description)) > 0),
  icon varchar(12) NOT NULL CHECK (icon IN ('petal', 'water', 'book', 'skincare', 'exercise', 'journal', 'moon')),
  created_on date NOT NULL CHECK (created_on >= DATE '1900-01-01'),
  archived_on date,
  legacy_id varchar(80),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  UNIQUE (user_id, legacy_id),
  CHECK (archived_on IS NULL OR archived_on >= created_on)
);

CREATE INDEX habits_user_schedule_idx ON habits (user_id, created_on, archived_on);

CREATE TABLE habit_completions (
  user_id uuid NOT NULL,
  habit_id uuid NOT NULL,
  completion_date date NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, habit_id, completion_date),
  FOREIGN KEY (user_id, habit_id) REFERENCES habits(user_id, id) ON DELETE CASCADE
);

CREATE INDEX habit_completions_user_date_idx ON habit_completions (user_id, completion_date);

CREATE FUNCTION check_completion_schedule() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  scheduled_habit habits%ROWTYPE;
BEGIN
  SELECT * INTO scheduled_habit FROM habits
  WHERE user_id = NEW.user_id AND id = NEW.habit_id FOR UPDATE;
  IF FOUND AND (NEW.completion_date < scheduled_habit.created_on OR
    (scheduled_habit.archived_on IS NOT NULL AND NEW.completion_date > scheduled_habit.archived_on)) THEN
    RAISE EXCEPTION 'Completion date is outside the habit schedule' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER completion_in_schedule
  BEFORE INSERT OR UPDATE ON habit_completions
  FOR EACH ROW EXECUTE FUNCTION check_completion_schedule();

CREATE FUNCTION keep_completion_schedule() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM habit_completions
    WHERE user_id = NEW.user_id AND habit_id = NEW.id AND
      (completion_date < NEW.created_on OR
        (NEW.archived_on IS NOT NULL AND completion_date > NEW.archived_on))
  ) THEN
    RAISE EXCEPTION 'Schedule would exclude existing check-ins' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER preserve_completion_schedule
  BEFORE UPDATE OF created_on, archived_on ON habits
  FOR EACH ROW EXECUTE FUNCTION keep_completion_schedule();

CREATE TABLE user_sessions (
  sid varchar PRIMARY KEY,
  sess json NOT NULL,
  expire timestamptz NOT NULL
);

CREATE INDEX user_sessions_expire_idx ON user_sessions (expire);
