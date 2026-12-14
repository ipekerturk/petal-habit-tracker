import { randomUUID } from 'node:crypto';
import { transaction } from '../db/pool.mjs';

const accountQuery = `
  SELECT u.id, u.email, u.display_name, s.theme, s.week_starts_on, s.time_zone
  FROM users u JOIN user_settings s ON u.id = s.user_id WHERE u.id = $1
`;
const habitColumns = `
  h.id, h.name, h.description, c.name AS category, h.icon,
  h.created_on::text AS "createdOn", h.archived_on::text AS "archivedOn"
`;
const habitQuery = `SELECT ${habitColumns} FROM habits h JOIN categories c ON c.id = h.category_id`;

async function getAccount(client, userId) {
  const result = await client.query(accountQuery, [userId]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    profile: { id: row.id, email: row.email, displayName: row.display_name },
    preferences: { theme: row.theme, weekStartsOn: row.week_starts_on, timeZone: row.time_zone }
  };
}

async function listHabits(client, userId) {
  const { rows } = await client.query(`${habitQuery}
    WHERE h.user_id = $1 ORDER BY h.created_at, h.id`, [userId]);
  return rows;
}

async function listHistory(client, userId, start = null, end = null) {
  const { rows } = await client.query(`
    SELECT completion_date::text AS date, habit_id AS "habitId"
    FROM habit_completions WHERE user_id = $1
      AND ($2::date IS NULL OR completion_date >= $2)
      AND ($3::date IS NULL OR completion_date <= $3)
    ORDER BY completion_date, habit_id
  `, [userId, start, end]);
  const byDate = {};
  for (const { date, habitId } of rows) {
    if (!byDate[date]) byDate[date] = [];
    byDate[date].push(habitId);
  }
  return byDate;
}

async function lockHabit(client, userId, id) {
  const { rows } = await client.query(`
    SELECT created_on::text AS "createdOn" FROM habits
    WHERE user_id = $1 AND id = $2 AND archived_on IS NULL FOR UPDATE
  `, [userId, id]);
  return rows[0];
}

export function createPostgresRepository(pool) {
  return {
    ping: () => pool.query('SELECT 1'),
    getAccount: (userId) => getAccount(pool, userId),

    async findLogin(email) {
      const { rows } = await pool.query('SELECT id, password_hash AS "passwordHash" FROM users WHERE email = $1', [email]);
      return rows[0];
    },

    createAccount(user) {
      return transaction(pool, async (client) => {
        const inserted = await client.query(`
          INSERT INTO users (id, email, display_name, password_hash) VALUES ($1, $2, $3, $4)
          ON CONFLICT (email) DO NOTHING RETURNING id
        `, [user.id, user.email, user.displayName, user.passwordHash]);
        if (!inserted.rowCount) return null;
        await client.query('INSERT INTO user_settings (user_id, time_zone) VALUES ($1, $2)', [user.id, user.timeZone]);
        return getAccount(client, user.id);
      });
    },

    async updateProfile(userId, displayName) {
      await pool.query('UPDATE users SET display_name = $2 WHERE id = $1', [userId, displayName]);
    },

    async updatePreferences(userId, { theme, weekStartsOn, timeZone }) {
      await pool.query(`
        UPDATE user_settings SET theme = $2, week_starts_on = $3, time_zone = $4 WHERE user_id = $1
      `, [userId, theme, weekStartsOn, timeZone]);
    },

    listHabits: (userId) => listHabits(pool, userId),
    listHistory: (userId, start, end) => listHistory(pool, userId, start, end),

    async getHabit(userId, id) {
      const { rows } = await pool.query(`${habitQuery} WHERE h.user_id = $1 AND h.id = $2`, [userId, id]);
      return rows[0];
    },

    getWorkspace(userId) {
      return transaction(pool, async (client) => ({
        habits: await listHabits(client, userId),
        completionsByDate: await listHistory(client, userId)
      }), 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    },

    async createHabit(userId, { id, name, description, category, icon, createdOn }) {
      const { rows } = await pool.query(`
        WITH inserted AS (
          INSERT INTO habits (user_id, id, name, description, category_id, icon, created_on)
          VALUES ($1, $2, $3, $4, (SELECT id FROM categories WHERE name = $5), $6, $7)
          RETURNING *
        )
        SELECT ${habitColumns} FROM inserted h JOIN categories c ON c.id = h.category_id
      `, [userId, id, name, description, category, icon, createdOn]);
      return rows[0];
    },

    async updateHabit(userId, id, { name, description, category, icon }) {
      const { rows } = await pool.query(`
        WITH edited AS (
          UPDATE habits SET name = $3, description = $4, category_id = (SELECT id FROM categories WHERE name = $5),
            icon = $6, updated_at = now()
          WHERE user_id = $1 AND id = $2 AND archived_on IS NULL RETURNING *
        )
        SELECT ${habitColumns} FROM edited h JOIN categories c ON c.id = h.category_id
      `, [userId, id, name, description, category, icon]);
      return rows[0];
    },

    archiveHabit(userId, id, date) {
      return transaction(pool, async (client) => {
        if (await lockHabit(client, userId, id)) {
          await client.query(`
            UPDATE habits SET updated_at = now(), archived_on = GREATEST(
              $3::date, created_on,
              (SELECT max(completion_date) FROM habit_completions WHERE user_id = $1 AND habit_id = $2)
            ) WHERE user_id = $1 AND id = $2
          `, [userId, id, date]);
        }
        const { rows } = await client.query(`${habitQuery} WHERE h.user_id = $1 AND h.id = $2`, [userId, id]);
        return rows[0];
      });
    },

    importHabits(userId, { habits, completions }) {
      return transaction(pool, async (client) => {
        const newIds = new Map();

        for (const habit of habits) {
          const { rows } = await client.query(`
            INSERT INTO habits (user_id, id, name, description, category_id, icon, created_on, archived_on, legacy_id)
            VALUES ($1, $2, $3, $4, (SELECT id FROM categories WHERE name = $5), $6, $7, $8, $9)
            ON CONFLICT (user_id, legacy_id) DO NOTHING RETURNING id
          `, [userId, randomUUID(), habit.name, habit.description, habit.category,
            habit.icon, habit.createdOn, habit.archivedOn, habit.legacyId]);
          if (rows.length) newIds.set(habit.legacyId, rows[0].id);
        }

        const newCompletions = completions.filter(({ legacyId }) => newIds.has(legacyId));
        if (newCompletions.length) {
          await client.query(`
            INSERT INTO habit_completions (user_id, habit_id, completion_date)
            SELECT $1, pending.id, pending.date FROM unnest($2::uuid[], $3::date[]) AS pending(id, date)
            ON CONFLICT DO NOTHING
          `, [userId, newCompletions.map(({ legacyId }) => newIds.get(legacyId)),
            newCompletions.map(({ date }) => date)]);
        }

        return { imported: newIds.size, skipped: habits.length - newIds.size, checkIns: newCompletions.length };
      });
    },

    setCompletion(userId, id, date, completed) {
      return transaction(pool, async (client) => {
        const habit = await lockHabit(client, userId, id);
        if (!habit) return 'missing';
        if (date < habit.createdOn) return 'outside';

        if (completed) {
          await client.query(`
            INSERT INTO habit_completions (user_id, habit_id, completion_date)
            VALUES ($1, $2, $3) ON CONFLICT DO NOTHING
          `, [userId, id, date]);
        } else {
          await client.query(`
            DELETE FROM habit_completions WHERE user_id = $1 AND habit_id = $2 AND completion_date = $3
          `, [userId, id, date]);
        }
        return 'ok';
      });
    }
  };
}
