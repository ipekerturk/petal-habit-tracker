import { dateKeyAt, isDateKey } from './progress.mjs';

export const LOCAL_KEY = 'petal-habits-v2';
export const LEGACY_KEY = 'petal-habits-v1';
export const CATEGORIES = ['Wellness', 'Learning', 'Self-care', 'Fitness', 'Mindfulness', 'Sleep', 'Other'];
export const ICONS = ['petal', 'water', 'book', 'skincare', 'exercise', 'journal', 'moon'];

export function emptyState(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC') {
  return {
    habits: [],
    completionsByDate: {},
    profile: { displayName: '' },
    preferences: { theme: 'system', weekStartsOn: 1, timeZone }
  };
}

function validIdentity(habit) {
  return habit && ['id', 'name', 'description', 'category', 'icon'].every((key) =>
    typeof habit[key] === 'string');
}

function readHistory(history, knownIds) {
  if (!history || typeof history !== 'object' || Array.isArray(history)) {
    throw new Error('Completion history has an unexpected format.');
  }

  return Object.fromEntries(Object.entries(history)
    .filter(([date, ids]) => isDateKey(date) && Array.isArray(ids))
    .map(([date, ids]) => [date, [...new Set(ids.filter((id) => knownIds.has(id)))]])
    .filter(([, ids]) => ids.length));
}

// Phase 2 kept names only for habits that were still active. Orphan IDs cannot be linked.
export function migrateLegacyState(data, today, defaults = emptyState()) {
  if (!Array.isArray(data?.habits) || !data.habits.every(validIdentity)) {
    throw new Error('Habit records have an unexpected format.');
  }

  const knownIds = new Set(data.habits.map(({ id }) => id));
  const completionsByDate = readHistory(data.completionsByDate, knownIds);
  const firstCompletion = new Map();
  for (const date of Object.keys(completionsByDate).filter((date) => date <= today).sort()) {
    for (const id of completionsByDate[date]) {
      if (!firstCompletion.has(id)) firstCompletion.set(id, date);
    }
  }

  return {
    ...defaults,
    completionsByDate,
    habits: data.habits.map((habit) => ({
      ...habit,
      category: CATEGORIES.includes(habit.category) ? habit.category : 'Other',
      icon: ICONS.includes(habit.icon) ? habit.icon : 'petal',
      createdOn: firstCompletion.get(habit.id) || today,
      archivedOn: null
    }))
  };
}

function safeTimeZone(timeZone, fallback) {
  if (typeof timeZone !== 'string') return fallback;
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    return fallback;
  }
}

export function readLocalState(storage, now = new Date()) {
  const defaults = emptyState();
  const saved = storage.getItem(LOCAL_KEY);
  if (!saved) {
    const legacy = storage.getItem(LEGACY_KEY);
    return legacy ? migrateLegacyState(JSON.parse(legacy), dateKeyAt(now, defaults.preferences.timeZone), defaults) : defaults;
  }

  const data = JSON.parse(saved);
  if (!Array.isArray(data?.habits) || !data.habits.every((habit) =>
    validIdentity(habit) && isDateKey(habit.createdOn) &&
    (habit.archivedOn === null || (isDateKey(habit.archivedOn) && habit.archivedOn >= habit.createdOn)))) {
    throw new Error('Habit records have an unexpected format.');
  }

  const options = data.preferences || {};
  return {
    habits: data.habits,
    completionsByDate: readHistory(data.completionsByDate, new Set(data.habits.map(({ id }) => id))),
    profile: {
      displayName: typeof data.profile?.displayName === 'string' ? data.profile.displayName : ''
    },
    preferences: {
      theme: ['system', 'light', 'dark'].includes(options.theme) ? options.theme : 'system',
      weekStartsOn: options.weekStartsOn === 0 ? 0 : 1,
      timeZone: safeTimeZone(options.timeZone, defaults.preferences.timeZone)
    }
  };
}
