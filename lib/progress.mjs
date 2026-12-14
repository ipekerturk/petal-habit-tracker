const DAY_MS = 86_400_000;

export function isDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const time = Date.parse(`${key}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === key;
}

export function dateKeyAt(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function addDays(key, days) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function dayOfWeek(key) {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

export function weekStartDate(key, weekStartsOn = 1) {
  return addDays(key, -((dayOfWeek(key) - weekStartsOn + 7) % 7));
}

export function daysInMonth(key) {
  const nextMonth = new Date(`${key.slice(0, 7)}-01T00:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  nextMonth.setUTCDate(0);
  return nextMonth.getUTCDate();
}

export function shiftMonth(key, months) {
  const date = new Date(`${key.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

export function occursOn(habit, date) {
  return habit.createdOn <= date && (!habit.archivedOn || habit.archivedOn >= date);
}

export function percentFor(completed, total) {
  return total ? Math.round((completed / total) * 100) : 0;
}

export function getDayProgress(habits, history, date, today) {
  const future = date > today;
  const recorded = new Set(history[date] || []);
  const entries = future ? [] : habits.filter((habit) => occursOn(habit, date)).map((habit) => ({
    habit,
    completed: recorded.has(habit.id)
  }));
  const completed = entries.filter((entry) => entry.completed).length;
  const total = entries.length;

  return { date, future, entries, completed, total, percentage: percentFor(completed, total) };
}

export function getPeriodProgress(habits, history, anchor, today, period, weekStartsOn = 1) {
  const start = period === 'month' ? `${anchor.slice(0, 7)}-01` :
    period === 'week' ? weekStartDate(anchor, weekStartsOn) : anchor;
  const length = period === 'month' ? daysInMonth(anchor) : period === 'week' ? 7 : 1;
  const days = Array.from({ length }, (_, index) =>
    getDayProgress(habits, history, addDays(start, index), today));
  const completed = days.reduce((sum, day) => sum + day.completed, 0);
  const total = days.reduce((sum, day) => sum + day.total, 0);

  return { start, end: addDays(start, length - 1), days, completed, total, percentage: percentFor(completed, total) };
}

export function getHabitStreak(habit, history, today) {
  const dates = Object.keys(history)
    .filter((date) => date <= today && occursOn(habit, date) && history[date].includes(habit.id))
    .sort();
  let longest = 0;
  let run = 0;
  let previous = null;

  for (const date of dates) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }

  // Today's unfinished check-in leaves yesterday's streak open until the day ends.
  const current = !habit.archivedOn && (previous === today || previous === addDays(today, -1)) ? run : 0;
  return { current, longest };
}
