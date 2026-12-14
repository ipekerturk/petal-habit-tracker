import { CATEGORIES, emptyState, LEGACY_KEY, LOCAL_KEY, readLocalState } from './lib/local-state.mjs';
import { dateKeyAt, percentFor } from './lib/progress.mjs';
import { createProgressView } from './lib/progress-view.mjs';

const main = document.querySelector('#main-content');
const sidebar = document.querySelector('.sidebar');
const pages = Array.from(document.querySelectorAll('[data-page]'));
const navigationLinks = document.querySelectorAll('.navigation a');
const pageTitle = document.querySelector('#page-title');
const dashboardGreeting = document.querySelector('#dashboard-greeting');
const sectionTitle = document.querySelector('#section-title');
const addHabitButton = document.querySelector('#add-habit');
const currentDate = document.querySelector('#current-date');
const categoryFilter = document.querySelector('#category-filter');
const filterEmpty = document.querySelector('#filter-empty');
const profileForm = document.querySelector('#profile-form');
const profileStatus = document.querySelector('#profile-status');
const preferencesForm = document.querySelector('#preferences-form');
const preferencesStatus = document.querySelector('#preferences-status');
const themeQuery = window.matchMedia('(prefers-color-scheme: dark)');

const habitCardTemplate = document.querySelector('#habit-card-template');
const habitLists = document.querySelectorAll('.habit-list');
const emptyHabitMessages = document.querySelectorAll('#dashboard-empty, #managed-empty');
const completedCount = document.querySelector('#completed-count');
const totalCount = document.querySelector('#total-count');
const completionPercent = document.querySelector('#completion-percent');
const completionRing = document.querySelector('#completion-ring');
const completionAnnouncement = document.querySelector('#completion-announcement');
const storageMessage = document.querySelector('#storage-message');

const habitDialog = document.querySelector('#habit-dialog');
const habitDialogTitle = document.querySelector('#habit-dialog-title');
const habitForm = document.querySelector('#habit-form');
const habitIconOptions = Array.from(habitForm.elements.icon.options, (option) => option.value).filter(Boolean);
const deleteDialog = document.querySelector('#delete-dialog');
const deleteForm = document.querySelector('#delete-form');
const deleteHabitName = document.querySelector('#delete-habit-name');

let state = emptyState();
let storageReadable = true;
const progressView = createProgressView(() => state, () => activeDate);
let activeDate;
let editingHabitId = null;
let deletingHabitId = null;
let openMenu = null;

function showStorageMessage(message = '') {
  storageMessage.textContent = message;
  storageMessage.hidden = !message;
}

function loadState() {
  try {
    state = readLocalState(localStorage);
    storageReadable = true;
    showStorageMessage();
  } catch {
    storageReadable = false;
    showStorageMessage('PETAL could not read your saved data. Changes made now will only last while this page is open.');
  }
}

function saveState() {
  if (!storageReadable) return false;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
    showStorageMessage();
    return true;
  } catch {
    showStorageMessage('PETAL could not save this change. It will stay here until you close or refresh the page.');
    return false;
  }
}

function applyTheme() {
  const theme = state.preferences.theme;
  document.documentElement.dataset.theme = theme === 'system' ?
    (themeQuery.matches ? 'dark' : 'light') : theme;
}

function renderSettings() {
  const { profile, preferences } = state;
  profileForm.elements.displayName.value = profile.displayName;
  const initials = Array.from(profile.displayName.trim().split(/\s+/).slice(0, 2),
    (word) => Array.from(word)[0] || '').join('').toLocaleUpperCase() || 'P';
  document.querySelector('#profile-link').textContent = initials;
  document.querySelector('#profile-initials').textContent = initials;
  preferencesForm.elements.theme.value = preferences.theme;
  preferencesForm.elements.weekStartsOn.value = String(preferences.weekStartsOn);
  const zoneSelect = preferencesForm.elements.timeZone;
  const timeZones = new Set(['UTC', preferences.timeZone, ...(Intl.supportedValuesOf?.('timeZone') || [])]);
  zoneSelect.replaceChildren(...[...timeZones].sort().map((zone) =>
    new Option(zone.replaceAll('_', ' '), zone)));
  zoneSelect.value = preferences.timeZone;
  applyTheme();
}

function saveProfile(event) {
  event.preventDefault();
  const input = profileForm.elements.displayName;
  if (!input.value.trim()) {
    input.setCustomValidity('Enter a display name.');
    return input.reportValidity();
  }
  state.profile.displayName = input.value.trim();
  profileStatus.textContent = saveState() ? 'Profile saved.' : 'Profile updated for this session.';
  renderSettings();
}

function savePreferences(event) {
  event.preventDefault();
  const fields = new FormData(preferencesForm);
  state.preferences = {
    theme: fields.get('theme'),
    weekStartsOn: Number(fields.get('weekStartsOn')),
    timeZone: fields.get('timeZone')
  };
  preferencesStatus.textContent = saveState() ? 'Settings saved.' : 'Settings applied for this session.';
  renderSettings();
  refreshToday();
  progressView.render();
}

function showPage(focusHeading = false) {
  const requestedPage = window.location.hash.slice(1);
  const selectedPage = pages.find((page) => page.dataset.page === requestedPage) || pages[0];
  const route = selectedPage.dataset.page;
  const isDashboard = route === 'dashboard';

  closeHabitMenu();
  for (const page of pages) {
    page.hidden = page !== selectedPage;
  }

  main.dataset.route = route;
  dashboardGreeting.hidden = !isDashboard;
  sectionTitle.hidden = isDashboard;
  sectionTitle.textContent = selectedPage.dataset.title || '';
  addHabitButton.hidden = route !== 'habits';
  document.title = isDashboard ? 'PETAL | Habit Dashboard' : `PETAL | ${selectedPage.dataset.title}`;

  for (const link of navigationLinks) {
    if (link.hash === `#${route}`) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }

  if (focusHeading) {
    if (habitDialog.open) habitDialog.close();
    if (deleteDialog.open) deleteDialog.close();
    window.scrollTo({ top: 0, behavior: 'instant' });
    pageTitle.focus({ preventScroll: true });
  }
}

function refreshToday() {
  const now = new Date();
  const timeZone = state.preferences.timeZone;
  const today = dateKeyAt(now, timeZone);

  if (today === activeDate && currentDate.dataset.timeZone === timeZone) return;

  activeDate = today;
  currentDate.dataset.timeZone = timeZone;
  currentDate.dateTime = today;
  currentDate.textContent = new Intl.DateTimeFormat('en', {
    timeZone, weekday: 'long', month: 'long', day: 'numeric'
  }).format(now);
  updateDailyProgress();
}

function activeHabits() {
  return state.habits.filter((habit) => !habit.archivedOn);
}

function createHabitCard(habit, listId) {
  const card = habitCardTemplate.content.firstElementChild.cloneNode(true);
  const cardId = `${listId}-${habit.id}`;
  const name = card.querySelector('.habit-name');
  const description = card.querySelector('.habit-description');
  const checkbox = card.querySelector('.habit-checkbox');
  const menuButton = card.querySelector('.habit-menu-button');
  const menu = card.querySelector('.habit-actions');

  card.dataset.habitId = habit.id;
  name.id = `${cardId}-name`;
  name.textContent = habit.name;
  description.id = `${cardId}-description`;
  description.textContent = habit.description;
  card.querySelector('.habit-category').textContent = habit.category;

  const icon = card.querySelector('.habit-icon');
  const iconName = habitIconOptions.includes(habit.icon) ? habit.icon : 'petal';
  icon.classList.add(`habit-icon--${iconName}`);
  icon.querySelector('use').setAttribute('href', `#icon-${iconName}`);

  checkbox.setAttribute('aria-labelledby', name.id);
  checkbox.setAttribute('aria-describedby', description.id);
  menu.id = `${cardId}-actions`;
  menuButton.setAttribute('aria-controls', menu.id);
  menuButton.setAttribute('aria-label', `Actions for ${habit.name}`);

  return card;
}

// Both lists are projections of the same habit records.
function renderHabitLists() {
  closeHabitMenu();
  const habits = activeHabits();

  for (const list of habitLists) {
    const visibleHabits = list.id === 'managed-habit-list' && categoryFilter.value ?
      habits.filter((habit) => habit.category === categoryFilter.value) : habits;
    const cards = visibleHabits.map((habit) => createHabitCard(habit, list.id));
    list.replaceChildren(...cards);
    list.hidden = cards.length === 0;
    if (list.id === 'managed-habit-list') filterEmpty.hidden = !habits.length || cards.length > 0;
  }

  for (const message of emptyHabitMessages) message.hidden = habits.length > 0;
  updateDailyProgress();
}

function updateDailyProgress(announce = false) {
  const completedIds = new Set(state.completionsByDate[activeDate] || []);
  const habits = activeHabits();
  const scheduled = habits.filter((habit) => habit.createdOn <= activeDate);
  const total = scheduled.length;
  const completed = scheduled.filter((habit) => completedIds.has(habit.id)).length;
  const percentage = percentFor(completed, total);
  const scheduledIds = new Set(scheduled.map((habit) => habit.id));

  for (const checkbox of document.querySelectorAll('.habit-checkbox')) {
    const { habitId } = checkbox.closest('.habit-card').dataset;
    checkbox.checked = completedIds.has(habitId);
    checkbox.disabled = !scheduledIds.has(habitId);
  }

  completedCount.textContent = completed;
  totalCount.textContent = total;
  completionPercent.textContent = `${percentage}%`;
  completionRing.style.setProperty('--completion', `${percentage}%`);
  completionRing.setAttribute('aria-valuenow', percentage);
  progressView.render();

  if (announce) {
    completionAnnouncement.textContent =
      `${completed} of ${total} habits completed. ${percentage}% complete.`;
  }
}

function handleHabitCompletion(event) {
  if (!event.target.matches('.habit-checkbox')) return;

  refreshToday();
  const habitId = event.target.closest('.habit-card').dataset.habitId;
  const habit = activeHabits().find(({ id }) => id === habitId);
  if (!habit || habit.createdOn > activeDate) return updateDailyProgress();

  const completedIds = new Set(state.completionsByDate[activeDate] || []);

  if (completedIds.has(habitId)) {
    completedIds.delete(habitId);
  } else {
    completedIds.add(habitId);
  }

  if (completedIds.size) state.completionsByDate[activeDate] = [...completedIds];
  else delete state.completionsByDate[activeDate];
  saveState();
  updateDailyProgress(true);
}

function closeHabitMenu(restoreFocus = false) {
  if (!openMenu) return;

  openMenu.panel.hidden = true;
  openMenu.button.setAttribute('aria-expanded', 'false');
  if (restoreFocus) openMenu.button.focus();
  openMenu = null;
}

function handleHabitMenuClick(event) {
  const actionButton = event.target.closest('[data-habit-action]');

  if (!actionButton) {
    closeHabitMenu();
    return;
  }

  const card = actionButton.closest('.habit-card');
  const habit = state.habits.find((item) => item.id === card.dataset.habitId);
  const action = actionButton.dataset.habitAction;
  const alreadyOpen = openMenu?.button === actionButton;

  closeHabitMenu();
  if (!habit || alreadyOpen) return;

  if (action === 'menu') {
    const panel = card.querySelector('.habit-actions');
    panel.hidden = false;
    const sidebarTop = sidebar.getBoundingClientRect().top;
    const availableBottom = sidebarTop > 0 ? sidebarTop : window.innerHeight;
    const buttonBottom = actionButton.getBoundingClientRect().bottom;
    panel.classList.toggle('habit-actions--above', buttonBottom + panel.offsetHeight + 8 > availableBottom);
    actionButton.setAttribute('aria-expanded', 'true');
    openMenu = { button: actionButton, panel };
  } else {
    // Give the dialog a visible button to restore focus to when it closes.
    card.querySelector('.habit-menu-button').focus();

    if (action === 'edit') {
      openHabitEditor(habit);
    } else if (action === 'delete') {
      deletingHabitId = habit.id;
      deleteHabitName.textContent = habit.name;
      deleteDialog.showModal();
    }
  }
}

function openHabitEditor(habit = null) {
  editingHabitId = habit?.id || null;
  habitDialogTitle.textContent = habit ? 'Edit Habit' : 'Add Habit';
  habitForm.reset();

  for (const fieldName of ['name', 'description', 'category', 'icon']) {
    const field = habitForm.elements[fieldName];
    field.setCustomValidity('');
    field.value = habit ? habit[fieldName] : '';
  }

  habitDialog.showModal();
}

function saveHabitFromForm(event) {
  event.preventDefault();
  const fields = new FormData(habitForm);
  const values = {
    name: fields.get('name').trim(),
    description: fields.get('description').trim(),
    category: fields.get('category'),
    icon: fields.get('icon')
  };

  for (const fieldName of ['name', 'description']) {
    if (!values[fieldName]) {
      const field = habitForm.elements[fieldName];
      field.setCustomValidity('Please enter more than spaces.');
      field.reportValidity();
      return;
    }
  }

  refreshToday();
  if (editingHabitId) {
    state.habits = state.habits.map((habit) =>
      habit.id === editingHabitId ? { ...habit, ...values } : habit
    );
  } else {
    const id = crypto.randomUUID?.() || crypto.getRandomValues(new Uint32Array(4)).join('-');
    state.habits.push({ id, ...values, createdOn: activeDate, archivedOn: null });
  }

  saveState();
  habitDialog.close();
  renderHabitLists();
}

function deleteHabit(event) {
  event.preventDefault();

  // Archive the habit so historical charts can still reconstruct the schedule.
  refreshToday();
  state.habits = state.habits.map((habit) => habit.id === deletingHabitId ?
    { ...habit, archivedOn: activeDate < habit.createdOn ? habit.createdOn : activeDate } : habit);
  saveState();
  deleteDialog.close();
  renderHabitLists();
}

function restoreFocusAfterDialog() {
  // Saving or deleting can replace the card that opened the dialog.
  if (document.activeElement === document.body) {
    const focusTarget = addHabitButton.hidden ? pageTitle : addHabitButton;
    focusTarget.focus({ preventScroll: true });
  }
}

document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});

window.addEventListener('hashchange', () => showPage(true));
main.addEventListener('change', handleHabitCompletion);
document.addEventListener('click', handleHabitMenuClick);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && openMenu) closeHabitMenu(true);
});
document.addEventListener('focusin', (event) => {
  if (openMenu && event.target !== openMenu.button && !openMenu.panel.contains(event.target)) {
    closeHabitMenu();
  }
});

addHabitButton.addEventListener('click', () => openHabitEditor());
habitForm.addEventListener('input', (event) => event.target.setCustomValidity(''));
habitForm.addEventListener('submit', saveHabitFromForm);
deleteForm.addEventListener('submit', deleteHabit);

for (const dialog of [habitDialog, deleteDialog]) {
  dialog.querySelector('[data-close-dialog]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', restoreFocusAfterDialog);
}

window.addEventListener('focus', refreshToday);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshToday();
});
window.setInterval(refreshToday, 30_000);

window.addEventListener('storage', (event) => {
  if ([LOCAL_KEY, LEGACY_KEY, null].includes(event.key)) {
    loadState();
    if (habitDialog.open && editingHabitId && !activeHabits().some((habit) => habit.id === editingHabitId)) {
      habitDialog.close();
    }
    renderSettings();
    refreshToday();
    renderHabitLists();
  }
});

for (const category of CATEGORIES) categoryFilter.add(new Option(category));
categoryFilter.addEventListener('change', renderHabitLists);
document.querySelector('#clear-filter').addEventListener('click', () => {
  categoryFilter.value = '';
  renderHabitLists();
  categoryFilter.focus();
});
profileForm.addEventListener('input', (event) => {
  event.target.setCustomValidity('');
  profileStatus.textContent = '';
});
profileForm.addEventListener('submit', saveProfile);
preferencesForm.addEventListener('change', () => { preferencesStatus.textContent = ''; });
preferencesForm.addEventListener('submit', savePreferences);
themeQuery.addEventListener('change', applyTheme);

loadState();
renderSettings();
refreshToday();
renderHabitLists();
document.querySelector('#loading-message').hidden = true;
showPage();
