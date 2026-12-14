import { randomUUID } from 'node:crypto';
import { dateKeyAt, getPeriodProgress, getHabitStreak } from '../../lib/progress.mjs';
import { badInput, notFound } from '../errors.mjs';
import * as validate from '../validation.mjs';

export function createHabitService(repository, accounts, now = () => new Date()) {
  async function userDate(userId) {
    const account = await accounts.get(userId);
    return dateKeyAt(now(), account.preferences.timeZone);
  }

  return {
    list: (userId) => repository.listHabits(userId),

    async get(userId, id) {
      const habit = await repository.getHabit(userId, validate.habitId(id));
      if (!habit) throw notFound('Habit');
      return habit;
    },

    async create(userId, body) {
      const fields = validate.habitFields(body);
      const createdOn = await userDate(userId);
      return repository.createHabit(userId, { ...fields, id: randomUUID(), createdOn });
    },

    async update(userId, id, body) {
      const habit = await repository.updateHabit(userId, validate.habitId(id), validate.habitFields(body));
      if (!habit) throw notFound('Habit');
      return habit;
    },

    async archive(userId, id) {
      const habitId = validate.habitId(id);
      const archived = await repository.archiveHabit(userId, habitId, await userDate(userId));
      if (!archived) throw notFound('Habit');
      return archived;
    },

    async setCompletion(userId, id, date, body) {
      const habitId = validate.habitId(id);
      const completionDate = validate.dateKey(date);
      const completed = validate.completionFlag(body?.completed);
      if (completionDate > await userDate(userId)) throw badInput('Choose today or an earlier date.');
      const result = await repository.setCompletion(userId, habitId, completionDate, completed);
      if (result === 'missing') throw notFound('Habit');
      if (result === 'outside') throw badInput('This habit had not started on that date.');
      return { habitId, date: completionDate, completed };
    },

    history(userId, query = {}) {
      const start = query.start === undefined ? null : validate.dateKey(query.start);
      const end = query.end === undefined ? null : validate.dateKey(query.end);
      if (start && end && end < start) throw badInput('The end date must be on or after the start date.');
      return repository.listHistory(userId, start, end);
    },

    async workspace(userId) {
      const account = await accounts.get(userId);
      const { habits, completionsByDate } = await repository.getWorkspace(userId);
      return { ...account, habits, completionsByDate };
    },

    async importHabits(userId, body) {
      const today = await userDate(userId);
      return repository.importHabits(userId, validate.legacyImport(body, today));
    },

    async progress(userId, query) {
      const period = query.period ?? 'week';
      if (!['day', 'week', 'month'].includes(period)) throw badInput('Choose day, week, or month.');
      const account = await accounts.get(userId);
      const today = dateKeyAt(now(), account.preferences.timeZone);
      const anchor = query.date === undefined ? today : validate.dateKey(query.date);
      if (anchor > today) throw badInput('Progress is available through today.');
      const { habits, completionsByDate } = await repository.getWorkspace(userId);
      const summary = getPeriodProgress(habits, completionsByDate, anchor, today, period, account.preferences.weekStartsOn);
      const streaks = habits.filter((habit) => !habit.archivedOn).map((habit) => ({
        habitId: habit.id, ...getHabitStreak(habit, completionsByDate, today)
      }));
      return { period, ...summary, streaks };
    }
  };
}
