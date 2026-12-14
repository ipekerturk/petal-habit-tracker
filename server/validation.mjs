import { CATEGORIES, ICONS } from '../lib/local-state.mjs';
import { isDateKey } from '../lib/progress.mjs';
import { badInput } from './errors.mjs';

const UUID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export function text(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max || value.includes('\u0000')) {
    throw badInput(`${label} must contain 1–${max} characters.`);
  }
  return value.trim();
}

export function email(value) {
  const address = text(value, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw badInput('Enter a valid email address.');
  return address;
}

export function password(value, registering) {
  if (typeof value !== 'string' || !value.length ||
      (registering && Array.from(value).length < 12) || Buffer.byteLength(value, 'utf8') > 72) {
    throw badInput(registering ? 'Use at least 12 characters and no more than 72 UTF-8 bytes.' : 'Enter a valid password.');
  }
  // bcrypt uses UTF-8 and accepts a maximum of 72 bytes.
  return value;
}

export function timeZone(value) {
  const zone = text(value, 'Time zone', 80);
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return zone;
  } catch {
    throw badInput('Choose a valid time zone.');
  }
}

export function habitFields(body) {
  const { category, icon } = body || {};
  if (!CATEGORIES.includes(category) || !ICONS.includes(icon)) {
    throw badInput('Choose a valid category and icon.');
  }
  return {
    name: text(body.name, 'Habit name', 60),
    description: text(body.description, 'Description', 120),
    category,
    icon
  };
}

export function preferences(body) {
  if (!['system', 'light', 'dark'].includes(body?.theme) || ![0, 1].includes(body?.weekStartsOn)) {
    throw badInput('Choose a valid theme and week start.');
  }
  return { theme: body.theme, weekStartsOn: body.weekStartsOn, timeZone: timeZone(body.timeZone) };
}

export function habitId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw badInput('Invalid habit ID.');
  return value;
}

export function dateKey(value) {
  if (!isDateKey(value) || value < '1900-01-01') throw badInput('Use a valid date in YYYY-MM-DD format.');
  return value;
}

export function completionFlag(value) {
  if (typeof value !== 'boolean') throw badInput('Completed must be true or false.');
  return value;
}

export function legacyImport(body, today) {
  if (!Array.isArray(body?.habits) || body.habits.length > 200 ||
      !body.completionsByDate || typeof body.completionsByDate !== 'object' || Array.isArray(body.completionsByDate)) {
    throw badInput('Import up to 200 habits with valid completion history.');
  }

  const habits = body.habits.map((habit) => {
    if (typeof habit?.id !== 'string' || !/^[\w-]{1,80}$/.test(habit.id)) {
      throw badInput('The saved data contains an invalid habit ID.');
    }

    const createdOn = dateKey(habit.createdOn);
    const archivedOn = habit.archivedOn === null ? null : dateKey(habit.archivedOn);
    if (createdOn > today || (archivedOn && (archivedOn < createdOn || archivedOn > today))) {
      throw badInput('An imported habit has dates outside its schedule or after today. Check your time zone.');
    }

    return { ...habitFields(habit), legacyId: habit.id, createdOn, archivedOn };
  });
  const byId = new Map(habits.map((habit) => [habit.legacyId, habit]));
  if (byId.size !== habits.length) throw badInput('The import contains duplicate habit IDs.');

  const completions = [];
  for (const [date, ids] of Object.entries(body.completionsByDate)) {
    dateKey(date);
    if (!Array.isArray(ids) || date > today || completions.length + ids.length > 8_000) {
      throw badInput('Import up to 8,000 check-ins dated today or earlier.');
    }
    for (const id of new Set(ids)) {
      const habit = byId.get(id);
      if (!habit || date < habit.createdOn || (habit.archivedOn && date > habit.archivedOn)) {
        throw badInput('A check-in falls outside the schedule of its imported habit.');
      }
      completions.push({ legacyId: id, date });
    }
  }

  return { habits, completions };
}
