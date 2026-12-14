import { api } from './lib/api-client.mjs';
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
const authScreen = document.querySelector('#auth-screen');
const authForm = document.querySelector('#auth-form');
const authMessage = document.querySelector('#auth-message');
const startupPanel = document.querySelector('#startup-panel');
const loadingMessage = document.querySelector('#loading-message');
const retryStartup = document.querySelector('#retry-startup');
const skipLink = document.querySelector('#skip-link');
const signOutButton = document.querySelector('#sign-out');
const importDialog = document.querySelector('#import-dialog');
const importForm = document.querySelector('#import-form');
const importStatus = document.querySelector('#import-status');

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
let signedIn = false;
let authVisible = false;
let mutationPending = false;
let localImport = null;
const progressView = createProgressView(() => state, () => activeDate);
let activeDate;
let editingHabitId = null;
let deletingHabitId = null;
let openMenu = null;

function message(node, content = '') {
  node.textContent = content;
  node.hidden = !content;
}

function renderAuthMode() {
  const register = window.location.hash === '#register';
  const name = authForm.elements.displayName;
  const password = authForm.elements.password;

  document.querySelector('#auth-title').textContent = register ? 'Create an account' : 'Sign in';
  document.querySelector('#auth-submit').textContent = register ? 'Create account' : 'Sign in';
  document.querySelector('#auth-name-field').hidden = !register;
  document.querySelector('#auth-password-hint').hidden = !register;
  name.disabled = !register;
  name.required = register;
  password.minLength = register ? 12 : 0;
  password.autocomplete = register ? 'new-password' : 'current-password';
  const link = document.querySelector('#auth-switch');
  link.href = register ? '#login' : '#register';
  link.textContent = register ? 'Already have an account? Sign in' : 'Create an account';
  document.title = register ? 'PETAL | Create account' : 'PETAL | Sign in';
}

function showAuthentication(notice = '') {
  signedIn = false;
  authVisible = true;
  state = emptyState();
  activeDate = undefined;
  authForm.reset();
  for (const dialog of [habitDialog, deleteDialog, importDialog]) {
    if (dialog.open) dialog.close();
  }
  closeHabitMenu();
  main.hidden = true;
  sidebar.hidden = true;
  skipLink.hidden = true;
  startupPanel.hidden = true;
  authScreen.hidden = false;
  renderAuthMode();
  applyTheme();
  message(authMessage, notice);
}

function showWorkspace(workspace) {
  signedIn = true;
  authVisible = false;
  state = workspace;
  activeDate = undefined;
  startupPanel.hidden = true;
  authScreen.hidden = true;
  main.hidden = false;
  sidebar.hidden = false;
  skipLink.hidden = false;
  categoryFilter.value = '';
  message(storageMessage);
  if (['#login', '#register'].includes(window.location.hash)) {
    window.history.replaceState(null, '', '#dashboard');
  }
  renderSettings();
  refreshToday();
  renderHabitLists();
  showPage();
}

async function start() {
  signedIn = false;
  authVisible = false;
  authScreen.hidden = true;
  main.hidden = true;
  sidebar.hidden = true;
  skipLink.hidden = true;
  startupPanel.hidden = false;
  retryStartup.hidden = true;
  message(loadingMessage, 'Loading PETAL…');

  try {
    const session = await api('/auth/session');
    if (!session.authenticated) {
      showAuthentication();
    } else {
      showWorkspace(await api('/workspace'));
    }
  } catch (error) {
    message(loadingMessage, error.message);
    retryStartup.hidden = false;
  }
}

async function submitAuthentication(event) {
  event.preventDefault();
  const submit = event.submitter || document.querySelector('#auth-submit');
  const fields = new FormData(authForm);
  const registering = window.location.hash === '#register';
  const body = { email: fields.get('email'), password: fields.get('password') };

  if (registering) {
    body.displayName = fields.get('displayName');
    body.timeZone = emptyState().preferences.timeZone;
  }

  submit.disabled = true;
  authForm.setAttribute('aria-busy', 'true');
  message(authMessage, registering ? 'Creating your account…' : 'Signing in…');

  try {
    // Refresh the anonymous CSRF token before submitting credentials.
    await api('/auth/session');
    await api(registering ? '/auth/register' : '/auth/login', { method: 'POST', body });
    authForm.elements.password.value = '';
    await start();
  } catch (error) {
    message(authMessage, error.message);
  } finally {
    submit.disabled = false;
    authForm.removeAttribute('aria-busy');
  }
}

async function runChange(work, { button, status = storageMessage, pending = 'Saving…' } = {}) {
  if (mutationPending || !signedIn) return false;

  mutationPending = true;
  if (button) button.disabled = true;
  message(status, pending);
  try {
    await work();
    message(status);
    return true;
  } catch (error) {
    if (error.status === 401) {
      if (window.location.hash !== '#login') window.history.replaceState(null, '', '#login');
      showAuthentication('Your session expired. Sign in to continue.');
    } else {
      message(status, error.message);
    }
    return false;
  } finally {
    mutationPending = false;
    if (button) button.disabled = false;
  }
}

function findLocalImport() {
  try {
    if (!localStorage.getItem(LOCAL_KEY) && !localStorage.getItem(LEGACY_KEY)) return null;
    const saved = readLocalState(localStorage);
    return saved.habits.length ? { habits: saved.habits, completionsByDate: saved.completionsByDate } : null;
  } catch {
    return null;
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
  document.querySelector('#profile-email').value = profile.email;
  localImport = findLocalImport();
  document.querySelector('#local-import-panel').hidden = !localImport;
  if (localImport) {
    document.querySelector('#local-import-description').textContent =
      `${localImport.habits.length} saved ${localImport.habits.length === 1 ? 'habit' : 'habits'} available to import.`;
  }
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

async function saveProfile(event) {
  event.preventDefault();
  const input = profileForm.elements.displayName;
  if (!input.value.trim()) {
    input.setCustomValidity('Enter a display name.');
    return input.reportValidity();
  }

  const saved = await runChange(async () => {
    const { profile } = await api('/profile', { method: 'PATCH', body: { displayName: input.value.trim() } });
    state.profile = profile;
    renderSettings();
  }, { button: event.submitter, status: profileStatus });
  if (saved) message(profileStatus, 'Profile saved.');
}

async function savePreferences(event) {
  event.preventDefault();
  const fields = new FormData(preferencesForm);
  const body = {
    theme: fields.get('theme'),
    weekStartsOn: Number(fields.get('weekStartsOn')),
    timeZone: fields.get('timeZone')
  };

  const saved = await runChange(async () => {
    state.preferences = await api('/preferences', { method: 'PUT', body });
    renderSettings();
    refreshToday();
    progressView.render();
  }, { button: event.submitter, status: preferencesStatus });
  if (saved) message(preferencesStatus, 'Settings saved.');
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
    if (importDialog.open) importDialog.close();
    window.scrollTo({ top: 0, behavior: 'instant' });
    pageTitle.focus({ preventScroll: true });
  }
}

function refreshToday() {
  if (!signedIn) return;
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

async function handleHabitCompletion(event) {
  if (!event.target.matches('.habit-checkbox')) return;
  if (mutationPending) return updateDailyProgress();

  refreshToday();
  const checkbox = event.target;
  const habitId = checkbox.closest('.habit-card').dataset.habitId;
  const habit = activeHabits().find(({ id }) => id === habitId);
  if (!habit || habit.createdOn > activeDate) return updateDailyProgress();

  const date = activeDate;
  const completedIds = new Set(state.completionsByDate[date] || []);
  const completed = !completedIds.has(habitId);
  const saved = await runChange(async () => {
    await api(`/habits/${habitId}/completions/${date}`, { method: 'PUT', body: { completed } });
    if (completed) completedIds.add(habitId);
    else completedIds.delete(habitId);
    if (completedIds.size) state.completionsByDate[date] = [...completedIds];
    else delete state.completionsByDate[date];
  }, { button: checkbox });
  if (signedIn) updateDailyProgress(saved);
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
      message(document.querySelector('#delete-form-error'));
      deleteDialog.showModal();
    }
  }
}

function openHabitEditor(habit = null) {
  editingHabitId = habit?.id || null;
  habitDialogTitle.textContent = habit ? 'Edit Habit' : 'Add Habit';
  message(document.querySelector('#habit-form-error'));
  habitForm.reset();

  for (const fieldName of ['name', 'description', 'category', 'icon']) {
    const field = habitForm.elements[fieldName];
    field.setCustomValidity('');
    field.value = habit ? habit[fieldName] : '';
  }

  habitDialog.showModal();
}

async function saveHabitFromForm(event) {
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

  const existingId = editingHabitId;
  await runChange(async () => {
    const habit = await api(existingId ? `/habits/${existingId}` : '/habits', {
      method: existingId ? 'PUT' : 'POST', body: values
    });
    if (existingId) {
      state.habits = state.habits.map((entry) => entry.id === habit.id ? habit : entry);
    } else {
      state.habits.push(habit);
    }

    refreshToday();
    habitDialog.close();
    renderHabitLists();
  }, { button: event.submitter, status: document.querySelector('#habit-form-error') });
}

async function deleteHabit(event) {
  event.preventDefault();
  const id = deletingHabitId;
  await runChange(async () => {
    const archived = await api(`/habits/${id}`, { method: 'DELETE' });
    state.habits = state.habits.map((habit) => habit.id === id ? archived : habit);
    deleteDialog.close();
    renderHabitLists();
  }, { button: event.submitter, status: document.querySelector('#delete-form-error'), pending: 'Deleting…' });
}

async function importHabits(event) {
  event.preventDefault();
  const source = localImport;
  if (!source) return;

  await runChange(async () => {
    const result = await api('/import', { method: 'POST', body: source });
    state = await api('/workspace');
    refreshToday();
    renderHabitLists();
    importDialog.close();
    const habits = `${result.imported} ${result.imported === 1 ? 'habit' : 'habits'}`;
    const checkIns = `${result.checkIns} ${result.checkIns === 1 ? 'check-in' : 'check-ins'}`;
    message(importStatus, `Imported ${habits} and ${checkIns}. Skipped ${result.skipped} already imported.`);
  }, { button: event.submitter, status: document.querySelector('#import-form-error'), pending: 'Importing…' });
}

function restoreFocusAfterDialog() {
  // Saving or deleting can replace the card that opened the dialog.
  if (document.activeElement === document.body) {
    const focusTarget = addHabitButton.hidden ? pageTitle : addHabitButton;
    focusTarget.focus({ preventScroll: true });
  }
}

skipLink.addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});

window.addEventListener('hashchange', () => {
  if (signedIn) showPage(true);
  else if (authVisible) {
    authForm.elements.password.value = '';
    message(authMessage);
    renderAuthMode();
  }
});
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

for (const dialog of [habitDialog, deleteDialog, importDialog]) {
  dialog.querySelector('[data-close-dialog]').addEventListener('click', () => {
    if (!mutationPending) dialog.close();
  });
  dialog.addEventListener('cancel', (event) => {
    if (mutationPending) event.preventDefault();
  });
  dialog.addEventListener('close', restoreFocusAfterDialog);
}

window.addEventListener('focus', refreshToday);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshToday();
});
window.setInterval(refreshToday, 30_000);

for (const category of CATEGORIES) categoryFilter.add(new Option(category));
categoryFilter.addEventListener('change', renderHabitLists);
document.querySelector('#clear-filter').addEventListener('click', () => {
  categoryFilter.value = '';
  renderHabitLists();
  categoryFilter.focus();
});
profileForm.addEventListener('input', (event) => {
  event.target.setCustomValidity('');
  message(profileStatus);
});
profileForm.addEventListener('submit', saveProfile);
preferencesForm.addEventListener('change', () => message(preferencesStatus));
preferencesForm.addEventListener('submit', savePreferences);
themeQuery.addEventListener('change', applyTheme);

authForm.addEventListener('submit', submitAuthentication);
retryStartup.addEventListener('click', start);
document.querySelector('#local-import').addEventListener('click', () => {
  message(document.querySelector('#import-form-error'));
  importDialog.showModal();
});
importForm.addEventListener('submit', importHabits);
signOutButton.addEventListener('click', () => runChange(async () => {
  await api('/auth/logout', { method: 'POST' });
  window.history.replaceState(null, '', '#login');
  showAuthentication('You are signed out.');
}, { button: signOutButton, pending: 'Signing out…' }));

applyTheme();
start();
