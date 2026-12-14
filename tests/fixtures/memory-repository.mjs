/// A test double for the route layer. The production entry point always uses PostgreSQL.
export function memoryRepository() {
  const users = new Map();
  const habits = new Map();
  const history = new Map();

  function account(userId) {
    const user = users.get(userId);
    if (!user) return null;
    const { id, email, displayName, preferences } = user;
    return structuredClone({ profile: { id, email, displayName }, preferences });
  }

  function findHabit(userId, habitId) {
    const habit = habits.get(habitId);
    return habit?.owner === userId ? habit : null;
  }

  function publicHabit(habit) {
    if (!habit) return habit;
    const { owner, ...value } = habit;
    return structuredClone(value);
  }

  function listHabits(userId) {
    return [...habits.values()].filter((habit) => habit.owner === userId).map(publicHabit);
  }

  function listHistory(userId, start, end) {
    const records = history.get(userId) || {};
    return structuredClone(Object.fromEntries(Object.entries(records).filter(([date]) =>
      (!start || date >= start) && (!end || date <= end))));
  }

  return {
    ping() {},
    getAccount: account,
    findLogin(email) { return [...users.values()].find((user) => user.email === email); },
    createAccount(user) {
      if ([...users.values()].some((entry) => entry.email === user.email)) return null;
      users.set(user.id, { ...user, preferences: { theme: 'system', weekStartsOn: 1, timeZone: user.timeZone } });
      return account(user.id);
    },
    updateProfile(userId, displayName) { users.get(userId).displayName = displayName; },
    updatePreferences(userId, preferences) { users.get(userId).preferences = preferences; },
    listHabits,
    getHabit(userId, habitId) { return publicHabit(findHabit(userId, habitId)); },
    getWorkspace(userId) { return { habits: listHabits(userId), completionsByDate: listHistory(userId) }; },
    createHabit(userId, habit) {
      habits.set(habit.id, { ...habit, owner: userId, archivedOn: null });
      return publicHabit(habits.get(habit.id));
    },
    updateHabit(userId, habitId, changes) {
      const habit = findHabit(userId, habitId);
      if (!habit || habit.archivedOn) return null;
      Object.assign(habit, changes);
      return publicHabit(habit);
    },
    archiveHabit(userId, habitId, date) {
      const habit = findHabit(userId, habitId);
      if (!habit || habit.archivedOn) return false;
      habit.archivedOn = date;
      return true;
    },
    setCompletion(userId, habitId, date, completed) {
      const habit = findHabit(userId, habitId);
      if (!habit || habit.archivedOn) return 'missing';
      if (date < habit.createdOn) return 'outside';
      const records = history.get(userId) || {};
      const ids = new Set(records[date] || []);
      if (completed) ids.add(habitId);
      else ids.delete(habitId);
      if (ids.size) records[date] = [...ids];
      else delete records[date];
      history.set(userId, records);
      return 'ok';
    },
    listHistory
  };
}
