const STORAGE_KEY = 'petal-habits-v1';
const STARTER_HABITS = [
  {
    id: 'water',
    name: 'Drink Water',
    description: 'Drink 8 glasses of water.',
    category: 'Wellness',
    icon: 'water'
  },
  {
    id: 'reading',
    name: 'Read 20 Minutes',
    description: 'Make time for a good book.',
    category: 'Learning',
    icon: 'book'
  },
  {
    id: 'skincare',
    name: 'Morning Skincare',
    description: 'Follow your morning routine.',
    category: 'Self-care',
    icon: 'skincare'
  },
  {
    id: 'exercise',
    name: 'Exercise',
    description: 'Move for at least 30 minutes.',
    category: 'Fitness',
    icon: 'exercise'
  },
  {
    id: 'journal',
    name: 'Journal',
    description: 'Write down a few thoughts.',
    category: 'Mindfulness',
    icon: 'journal'
  },
  {
    id: 'sleep',
    name: 'Sleep Before 11 PM',
    description: 'Wind down for an early night.',
    category: 'Sleep',
    icon: 'moon'
  }
];

const main = document.querySelector('#main-content');
const sidebar = document.querySelector('.sidebar');
const pages = Array.from(document.querySelectorAll('[data-page]'));
const navigationLinks = document.querySelectorAll('.navigation a');
const pageTitle = document.querySelector('#page-title');
const dashboardGreeting = document.querySelector('#dashboard-greeting');
const sectionTitle = document.querySelector('#section-title');
const addHabitButton = document.querySelector('#add-habit');
const currentDate = document.querySelector('#current-date');
const dateFormat = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  month: 'long',
  day: 'numeric'
});

const habitCardTemplate = document.querySelector('#habit-card-template');
const habitLists = document.querySelectorAll('.habit-list');
const emptyHabitMessages = document.querySelectorAll('.empty-habits');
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

let state = loadState();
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
    const savedState = localStorage.getItem(STORAGE_KEY);

    if (savedState) {
      const data = JSON.parse(savedState);
      const validHabits = Array.isArray(data?.habits) && data.habits.every((habit) =>
        habit && ['id', 'name', 'description', 'category', 'icon'].every((key) =>
          typeof habit[key] === 'string'
        )
      );
      const history = data?.completionsByDate;
      const validHistory = history && typeof history === 'object' &&
        !Array.isArray(history) && Object.values(history).every(Array.isArray);

      if (validHabits && validHistory) {
        showStorageMessage();
        return data;
      }

      showStorageMessage('PETAL could not read the saved data. Starter habits are shown.');
    }
  } catch {
    showStorageMessage('PETAL could not access saved data. Starter habits are shown.');
  }

  return { habits: [...STARTER_HABITS], completionsByDate: {} };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    showStorageMessage();
  } catch {
    showStorageMessage('PETAL could not save this change. It will stay here until you close or refresh the page.');
  }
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

// Build the key in local time so a day changes at the user's midnight.
function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function refreshToday() {
  const now = new Date();
  const today = getLocalDateKey(now);

  if (today === activeDate) return;

  activeDate = today;
  currentDate.dateTime = today;
  currentDate.textContent = dateFormat.format(now);
  updateDailyProgress();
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

// Both lists and the overview are projections of the same state.
function renderHabitLists() {
  closeHabitMenu();

  for (const list of habitLists) {
    const cards = state.habits.map((habit) => createHabitCard(habit, list.id));
    list.replaceChildren(...cards);
    list.hidden = cards.length === 0;
  }

  for (const message of emptyHabitMessages) {
    message.hidden = state.habits.length > 0;
  }

  updateDailyProgress();
}

function updateDailyProgress(announce = false) {
  const completedIds = new Set(state.completionsByDate[activeDate] || []);
  const total = state.habits.length;
  const completed = state.habits.filter((habit) => completedIds.has(habit.id)).length;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

  for (const checkbox of document.querySelectorAll('.habit-checkbox')) {
    const card = checkbox.closest('.habit-card');
    checkbox.checked = completedIds.has(card.dataset.habitId);
  }

  completedCount.textContent = completed;
  totalCount.textContent = total;
  completionPercent.textContent = `${percentage}%`;
  completionRing.style.setProperty('--completion', `${percentage}%`);
  completionRing.setAttribute('aria-valuenow', percentage);

  if (announce) {
    completionAnnouncement.textContent =
      `${completed} of ${total} habits completed. ${percentage}% complete.`;
  }
}

function handleHabitCompletion(event) {
  if (!event.target.matches('.habit-checkbox')) return;

  refreshToday();
  const habitId = event.target.closest('.habit-card').dataset.habitId;
  const completedIds = new Set(state.completionsByDate[activeDate] || []);

  if (completedIds.has(habitId)) {
    completedIds.delete(habitId);
  } else {
    completedIds.add(habitId);
  }

  state.completionsByDate[activeDate] = [...completedIds];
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

  if (editingHabitId) {
    state.habits = state.habits.map((habit) =>
      habit.id === editingHabitId ? { ...habit, ...values } : habit
    );
  } else {
    const id = crypto.randomUUID?.() || crypto.getRandomValues(new Uint32Array(4)).join('-');
    state.habits.push({ id, ...values });
  }

  saveState();
  habitDialog.close();
  renderHabitLists();
}

function deleteHabit(event) {
  event.preventDefault();

  // Keep dated records. The dashboard counts only habits still in the list.
  state.habits = state.habits.filter((habit) => habit.id !== deletingHabitId);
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
  if (event.key === STORAGE_KEY || event.key === null) {
    state = loadState();
    if (habitDialog.open && editingHabitId && !state.habits.some((habit) => habit.id === editingHabitId)) {
      habitDialog.close();
    }
    renderHabitLists();
  }
});

refreshToday();
renderHabitLists();
showPage();
