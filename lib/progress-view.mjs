import {
  addDays, daysInMonth, getDayProgress, getHabitStreak,
  getPeriodProgress, shiftMonth, weekStartDate
} from './progress.mjs';

const shortDate = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const longDate = new Intl.DateTimeFormat('en', {
  timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
});
const monthDate = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const weekDay = new Intl.DateTimeFormat('en', { timeZone: 'UTC', weekday: 'short' });

function asDate(key) {
  return new Date(`${key}T00:00:00Z`);
}

function format(formatter, key) {
  return formatter.format(asDate(key));
}

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function setSummary(container, stats) {
  container.querySelector('[data-chart-percentage]').textContent = stats.total ? `${stats.percentage}%` : '—';
  container.querySelector('[data-chart-total]').textContent = stats.total ?
    `${stats.completed} of ${stats.total} check-ins complete` : 'No scheduled habits in this period.';
  const range = stats.start === stats.end ? format(shortDate, stats.start) :
    `${format(shortDate, stats.start)} – ${format(shortDate, stats.end)}`;
  container.querySelector('[data-chart-range]').textContent = range;
}

function renderChart(container, stats, period) {
  setSummary(container, stats);
  const chart = container.querySelector('[data-chart-days]');
  chart.classList.toggle('chart-days--dense', period === 'month');
  const label = period === 'month' ?
    (day, index) => (index === 0 || (index + 1) % 5 === 0 ? String(index + 1) : '') :
    (day) => format(weekDay, day.date);
  const days = stats.days.map((day, index) => {
    const item = element('li', 'chart-day');
    const track = element('span', 'day-track');
    const dayLabel = element('span', 'day-name', label(day, index));
    const description = day.future ? 'Upcoming' : day.total ?
      `${day.completed} of ${day.total} complete (${day.percentage}%)` : 'No scheduled habits';
    item.title = `${format(longDate, day.date)} · ${description}`;
    item.classList.toggle('chart-day--complete', day.total > 0 && day.percentage === 100);
    item.classList.toggle('chart-day--future', day.future);
    item.style.setProperty('--day-progress', `${day.percentage}%`);
    item.append(element('span', 'visually-hidden', item.title), track, dayLabel);
    track.setAttribute('aria-hidden', 'true');
    dayLabel.setAttribute('aria-hidden', 'true');
    return item;
  });
  chart.replaceChildren(...days);
}

export function createProgressView(getState, getToday) {
  const weekly = document.querySelector('#dashboard-weekly');
  const chart = document.querySelector('#progress-chart');
  const calendar = document.querySelector('#calendar-days');
  const weekdayHeadings = document.querySelector('#calendar-weekdays');
  const calendarTitle = document.querySelector('#calendar-title');
  const previousMonth = document.querySelector('#calendar-previous');
  const nextMonth = document.querySelector('#calendar-next');
  const todayButton = document.querySelector('#calendar-today');
  const historyTitle = document.querySelector('#history-date');
  const historyList = document.querySelector('#history-records');
  const historyEmpty = document.querySelector('#history-empty');
  const streakList = document.querySelector('#streak-list');
  const streakEmpty = document.querySelector('#streak-empty');
  const periodControl = document.querySelector('#progress-period');
  let selectedDate;
  let displayedMonth;

  function showDay(date) {
    selectedDate = date;
    displayedMonth = date.slice(0, 7) + '-01';
    render();
  }

  function renderCalendar(state, today) {
    calendarTitle.textContent = format(monthDate, displayedMonth);
    nextMonth.disabled = displayedMonth >= today.slice(0, 7) + '-01';
    todayButton.disabled = selectedDate === today;
    const firstCell = weekStartDate(displayedMonth, state.preferences.weekStartsOn);
    const weekdayNames = Array.from({ length: 7 }, (_, index) =>
      element('span', '', format(weekDay, addDays(firstCell, index))));
    weekdayHeadings.replaceChildren(...weekdayNames);

    const lastDay = addDays(displayedMonth, daysInMonth(displayedMonth) - 1);
    const lastCell = addDays(weekStartDate(lastDay, state.preferences.weekStartsOn), 6);
    const cells = [];
    for (let date = firstCell; date <= lastCell; date = addDays(date, 1)) {
      const belongsToMonth = date.startsWith(displayedMonth.slice(0, 7));
      if (!belongsToMonth) {
        cells.push(element('span', 'calendar-blank'));
        continue;
      }

      const stats = getDayProgress(state.habits, state.completionsByDate, date, today);
      const button = element('button', 'calendar-day', String(Number(date.slice(8))));
      button.type = 'button';
      button.dataset.date = date;
      button.disabled = stats.future;
      button.classList.toggle('calendar-day--some', stats.completed > 0);
      button.classList.toggle('calendar-day--all', stats.total > 0 && stats.completed === stats.total);
      button.setAttribute('aria-label', `${format(longDate, date)}, ${stats.future ? 'upcoming' :
        `${stats.completed} of ${stats.total} complete`}`);
      button.setAttribute('aria-pressed', String(date === selectedDate));
      if (date === today) button.setAttribute('aria-current', 'date');
      cells.push(button);
    }

    calendar.replaceChildren(...cells);
  }

  function renderHistory(state, today) {
    const selected = getDayProgress(state.habits, state.completionsByDate, selectedDate, today);
    historyTitle.textContent = format(longDate, selectedDate);
    historyEmpty.hidden = selected.entries.length > 0;
    historyList.hidden = !selected.entries.length;
    historyList.replaceChildren(...selected.entries.map(({ habit, completed }) => {
      const item = element('li', 'history-row');
      item.append(element('span', '', habit.name), element('span', completed ? 'status-complete' : 'status-pending',
        completed ? 'Complete' : 'Open'));
      return item;
    }));
  }

  function renderStreaks(state, today) {
    const habits = state.habits.filter((habit) => !habit.archivedOn);
    streakEmpty.hidden = habits.length > 0;
    streakList.hidden = !habits.length;
    streakList.replaceChildren(...habits.map((habit) => {
      const streak = getHabitStreak(habit, state.completionsByDate, today);
      const item = element('li', 'history-row');
      const label = `${streak.current} current · ${streak.longest} best`;
      item.append(element('span', '', habit.name), element('span', 'streak-count', label));
      return item;
    }));
  }

  function render() {
    const state = getState();
    const today = getToday();
    if (!today) return;
    if (!selectedDate || selectedDate > today) {
      selectedDate = today;
      displayedMonth = today.slice(0, 7) + '-01';
    }
    const { habits, completionsByDate, preferences } = state;
    const period = periodControl.value;
    renderChart(weekly, getPeriodProgress(habits, completionsByDate, today, today, 'week', preferences.weekStartsOn), 'week');
    renderChart(chart, getPeriodProgress(habits, completionsByDate, selectedDate, today, period, preferences.weekStartsOn), period);
    renderCalendar(state, today);
    renderHistory(state, today);
    renderStreaks(state, today);
  }

  calendar.addEventListener('click', (event) => {
    const date = event.target.closest('[data-date]')?.dataset.date;
    if (!date) return;
    showDay(date);
    calendar.querySelector(`[data-date="${date}"]`).focus();
  });

  function changeMonth(offset) {
    const today = getToday();
    const target = shiftMonth(displayedMonth, offset);
    if (target <= today) showDay(target);
  }

  previousMonth.addEventListener('click', () => changeMonth(-1));
  nextMonth.addEventListener('click', () => changeMonth(1));
  todayButton.addEventListener('click', () => showDay(getToday()));
  periodControl.addEventListener('change', render);

  return { render };
}
