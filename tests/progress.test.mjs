import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDays, dateKeyAt, daysInMonth, getDayProgress, getHabitStreak, getPeriodProgress,
  isDateKey, percentFor, shiftMonth, weekStartDate
} from '../lib/progress.mjs';

const reading = { id: 'reading', name: 'Read', createdOn: '2026-01-01', archivedOn: null };
const walk = { id: 'walk', name: 'Walk', createdOn: '2026-01-03', archivedOn: '2026-01-05' };
const history = {
  '2026-01-01': ['reading'],
  '2026-01-02': ['reading'],
  '2026-01-04': ['reading', 'walk'],
  '2026-01-05': ['reading', 'walk'],
  '2026-01-07': ['reading']
};

test('time zone, leap dates, and week boundaries use calendar dates', () => {
  const moment = new Date('2026-01-01T22:30:00Z');
  assert.equal(dateKeyAt(moment, 'Europe/Istanbul'), '2026-01-02');
  assert.equal(dateKeyAt(moment, 'UTC'), '2026-01-01');
  assert.equal(addDays('2026-03-08', 1), '2026-03-09');
  assert.equal(daysInMonth('2028-02-14'), 29);
  assert.equal(shiftMonth('2026-01-31', 1), '2026-02-01');
  assert.equal(weekStartDate('2026-01-01', 1), '2025-12-29');
  assert.equal(weekStartDate('2026-01-01', 0), '2025-12-28');
  assert.equal(isDateKey('2026-02-29'), false);
  assert.equal(isDateKey('2028-02-29'), true);
});

test('daily totals include historical archives and exclude future check-ins', () => {
  assert.equal(getDayProgress([reading, walk], history, '2026-01-02', '2026-01-06').total, 1);
  assert.equal(getDayProgress([reading, walk], history, '2026-01-05', '2026-01-06').completed, 2);
  assert.equal(getDayProgress([reading, walk], history, '2026-01-06', '2026-01-06').total, 1);
  assert.equal(getDayProgress([reading, walk], history, '2026-01-07', '2026-01-06').completed, 0);
  assert.equal(percentFor(0, 0), 0);
});

test('periods weight each actual scheduled check-in', () => {
  const week = getPeriodProgress([reading, walk], history, '2026-01-05', '2026-01-06', 'week');
  assert.equal(week.days.length, 7);
  assert.equal(week.completed, 2);
  assert.equal(week.total, 3);
  assert.equal(week.percentage, 67);
  const month = getPeriodProgress([reading, walk], history, '2026-01-05', '2026-01-06', 'month');
  assert.equal(month.days.length, 31);
  assert.equal(month.completed, 6);
  assert.equal(month.total, 9);
});

test('streaks handle gaps, archive dates, and an unfinished today', () => {
  assert.deepEqual(getHabitStreak(reading, history, '2026-01-06'), { current: 2, longest: 2 });
  assert.deepEqual(getHabitStreak(reading, history, '2026-01-08'), { current: 1, longest: 2 });
  assert.deepEqual(getHabitStreak(reading, history, '2026-01-09'), { current: 0, longest: 2 });
  assert.deepEqual(getHabitStreak(walk, history, '2026-01-06'), { current: 0, longest: 2 });
});
