import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyState, LEGACY_KEY, LOCAL_KEY, migrateLegacyState, readLocalState } from '../lib/local-state.mjs';

const source = {
  habits: [{ id: 'walk', name: 'Walk', description: 'Go outside.', category: 'Fitness', icon: 'exercise' }],
  completionsByDate: { '2026-01-02': ['walk', 'unknown-id', 'walk'], '2026-01-03': [] }
};

function storageWith(entries = []) {
  const records = new Map(entries);
  return { getItem: (key) => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
}

test('legacy migration carries real history forward and drops unknown IDs', () => {
  const state = migrateLegacyState(source, '2026-01-05', emptyState('UTC'));
  assert.equal(state.habits[0].createdOn, '2026-01-02');
  assert.equal(state.habits[0].archivedOn, null);
  assert.deepEqual(state.completionsByDate, { '2026-01-02': ['walk'] });
});

test('loads current data ahead of legacy and starts a clean profile empty', () => {
  assert.equal(readLocalState(storageWith()).habits.length, 0);
  const storage = storageWith([[LEGACY_KEY, JSON.stringify(source)], [LOCAL_KEY, JSON.stringify(emptyState('UTC'))]]);
  assert.equal(readLocalState(storage).habits.length, 0);
  assert.equal(readLocalState(storage).preferences.timeZone, 'UTC');
});

test('preserves archived records and rejects malformed habit data', () => {
  const state = migrateLegacyState(source, '2026-01-05', emptyState('UTC'));
  state.habits[0].archivedOn = '2026-01-04';
  const storage = storageWith([[LOCAL_KEY, JSON.stringify(state)]]);
  assert.deepEqual(readLocalState(storage), state);
  state.habits[0].createdOn = 'unusable';
  storage.setItem(LOCAL_KEY, JSON.stringify(state));
  assert.throws(() => readLocalState(storage), /unexpected format/);
});
