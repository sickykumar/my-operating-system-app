import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Plus,
  Clock,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Repeat,
  Bell,
  CalendarDays,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function scheduleDate(value) {
  return value ? dateKey(new Date(value)) : '';
}

function dueAtNine(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9).toISOString();
}

export function RemindersView() {
  const reminders = useAppStore((s) => s.dashboard.reminders);
  const tasks = useAppStore((s) => s.dashboard.tasks);
  const toggleReminder = useAppStore((s) => s.toggleReminder);
  const snoozeReminder = useAppStore((s) => s.snoozeReminder);
  const deleteReminder = useAppStore((s) => s.deleteReminder);
  const createReminder = useAppStore((s) => s.createReminder);
  const createTask = useAppStore((s) => s.createTask);
  const getCalendarItems = useAppStore((s) => s.getCalendarItems);
  const notifyDesktop = useAppStore((s) => s.notifyDesktop);
  const openQuickModal = useAppStore((s) => s.openQuickModal);

  const today = new Date();
  const [view, setView] = useState('list');
  const [viewMonth, setViewMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  const [calendarItems, setCalendarItems] = useState({ tasks: [], reminders: [], events: [] });
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemType, setNewItemType] = useState('reminder');
  const [calendarError, setCalendarError] = useState('');

  useEffect(() => {
    const startDate = dateKey(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1));
    const endDate = dateKey(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0));
    let active = true;
    Promise.resolve()
      .then(() => getCalendarItems({ startDate, endDate }))
      .then((items) => {
        if (active && items) setCalendarItems(items);
      })
      .catch((error) => {
        if (active) setCalendarError(error.message || 'Unable to load this month.');
      });
    return () => { active = false; };
  }, [getCalendarItems, reminders, tasks, viewMonth]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return [
      ...Array.from({ length: firstDay }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1)),
    ];
  }, [viewMonth]);

  const itemsByDay = useMemo(() => {
    const map = new Map();
    const add = (kind, item, key) => {
      if (!key) return;
      const current = map.get(key) || [];
      current.push({ ...item, kind });
      map.set(key, current);
    };
    calendarItems.tasks.forEach((item) => add('task', item, scheduleDate(item.due_at)));
    calendarItems.reminders.forEach((item) => add('reminder', item, scheduleDate(item.due_at)));
    calendarItems.events.forEach((item) => add('event', item, item.event_date?.slice(0, 10)));
    return map;
  }, [calendarItems]);

  const monthLabel = viewMonth.toLocaleDateString([], { month: 'long', year: 'numeric' });
  const selectedKey = dateKey(selectedDate);
  const dayItems = itemsByDay.get(selectedKey) || [];

  const changeMonth = (amount) => {
    const next = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + amount, 1);
    setViewMonth(next);
    setSelectedDate(next);
    setCalendarError('');
  };

  const addScheduledItem = async (event) => {
    event.preventDefault();
    const title = newItemTitle.trim();
    if (!title) return;
    setCalendarError('');
    try {
      const dueAt = dueAtNine(selectedDate);
      if (newItemType === 'task') {
        await createTask({
          title,
          dueLabel: selectedDate.toLocaleDateString(),
          dueAt,
          category: 'Work',
          priority: 'medium',
        });
      } else {
        await createReminder({
          title,
          remindAt: selectedDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }),
          dueDate: selectedKey,
          dueAt,
        });
      }
      setNewItemTitle('');
    } catch (error) {
      setCalendarError(error.message || 'Unable to create the schedule item.');
    }
  };

  return (
    <div className="pb-20 md:pb-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Calendar &amp; Reminders
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Track important dates, snooze or complete reminders, and test desktop alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-pill">
            {[
              { id: 'list', label: 'List', icon: BellRing },
              { id: 'calendar', label: 'Calendar', icon: CalendarDays },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  view === item.id ? 'sidebar-active-pill text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => openQuickModal('reminder')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Set Reminder</span>
          </button>
        </div>
      </div>

      {view === 'calendar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <section className="lg:col-span-7 glass-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">{monthLabel}</h2>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => changeMonth(-1)} className="p-1.5 rounded-lg glass-pill text-slate-300 hover:text-white cursor-pointer" aria-label="Previous month">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => changeMonth(1)} className="p-1.5 rounded-lg glass-pill text-slate-300 hover:text-white cursor-pointer" aria-label="Next month">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="text-[10px] sm:text-[11px] font-medium text-slate-400 py-1">{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((date, index) => {
                if (!date) return <div key={`empty-${index}`} className="min-h-12 sm:min-h-16" />;
                const key = dateKey(date);
                const items = itemsByDay.get(key) || [];
                const isToday = key === dateKey(today);
                const isSelected = key === selectedKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(date)}
                    aria-label={`${date.toLocaleDateString()}, ${items.length} scheduled items`}
                    aria-pressed={isSelected}
                    className={`min-w-0 min-h-12 sm:min-h-16 rounded-xl border p-1 sm:p-1.5 flex flex-col items-center justify-start gap-1 cursor-pointer ${
                      isSelected
                        ? 'sidebar-active-pill text-white'
                        : isToday
                        ? 'border-blue-400/40 bg-blue-500/10 text-blue-200'
                        : 'border-transparent text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="text-[11px] sm:text-xs">{date.getDate()}</span>
                    <span className="flex items-center justify-center gap-0.5">
                      {['task', 'reminder', 'event'].map((kind) => items.some((item) => item.kind === kind) && (
                        <span
                          key={kind}
                          className={`w-1.5 h-1.5 rounded-full ${
                            kind === 'task' ? 'bg-blue-400' : kind === 'reminder' ? 'bg-amber-400' : 'bg-violet-400'
                          }`}
                        />
                      ))}
                    </span>
                    {items.length > 0 && <span className="text-[9px] text-slate-400">{items.length}</span>}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-4 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full bg-blue-400" />Tasks</span>
              <span className="inline-flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full bg-amber-400" />Reminders</span>
              <span className="inline-flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full bg-violet-400" />Events</span>
            </div>
          </section>

          <section className="lg:col-span-5 glass-card rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                {selectedDate.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
              </h2>
              <div className="mt-3 space-y-2">
                {dayItems.length === 0 ? (
                  <p className="py-5 text-center text-xs text-slate-400 rounded-xl border border-dashed border-white/10">
                    Nothing scheduled for this date.
                  </p>
                ) : dayItems.map((item) => (
                  <div key={`${item.kind}-${item.id}`} className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                      item.kind === 'task' ? 'bg-blue-400' : item.kind === 'reminder' ? 'bg-amber-400' : 'bg-violet-400'
                    }`} />
                    <div className="min-w-0">
                      <p className={`text-xs font-medium break-words ${item.completed ? 'line-through text-slate-400' : 'text-white'}`}>{item.title}</p>
                      <p className="text-[10px] text-slate-400 capitalize mt-0.5">
                        {item.kind}{item.recurring ? ` · ${item.recurring}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={addScheduledItem} className="space-y-2.5 pt-3 border-t border-white/[0.08]">
              <label className="block text-xs font-medium text-slate-200" htmlFor="schedule-title">Add to this date</label>
              <input
                id="schedule-title"
                value={newItemTitle}
                onChange={(event) => setNewItemTitle(event.target.value)}
                placeholder="What needs to be scheduled?"
                maxLength={300}
                className="w-full min-w-0 px-3 py-2 rounded-xl bg-[var(--os-bg-input)] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-hidden focus:border-blue-400/50"
              />
              <div className="flex flex-wrap gap-2">
                <select
                  value={newItemType}
                  onChange={(event) => setNewItemType(event.target.value)}
                  className="min-w-0 flex-1 px-3 py-2 rounded-xl bg-[var(--os-bg-select)] border border-white/10 text-xs text-white"
                  aria-label="Schedule item type"
                >
                  <option value="reminder">Reminder</option>
                  <option value="task">Task</option>
                </select>
                <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />Add
                </button>
              </div>
              {calendarError && <p role="alert" className="text-[11px] text-rose-300">{calendarError}</p>}
            </form>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <section className="lg:col-span-5 glass-card rounded-2xl p-5 sm:p-6 min-h-[260px]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">{monthLabel}</h2>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => changeMonth(-1)} className="p-1.5 rounded-lg glass-pill text-slate-300 hover:text-white cursor-pointer" aria-label="Previous month">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => changeMonth(1)} className="p-1.5 rounded-lg glass-pill text-slate-300 hover:text-white cursor-pointer" aria-label="Next month">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {WEEKDAYS.map((day) => <div key={day} className="text-[11px] font-medium text-slate-400 py-1">{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarCells.map((date, index) => {
                if (!date) return <div key={`blank-${index}`} className="h-8" />;
                const key = dateKey(date);
                const isToday = key === dateKey(today);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(date)}
                    className={`h-8 rounded-lg text-xs transition-colors cursor-pointer ${
                      isToday ? 'bg-blue-600 text-white font-semibold shadow-[0_0_14px_rgba(37,99,235,0.65)]' : 'text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6 min-h-[260px]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">Scheduled Reminders</h2>
              <button
                type="button"
                onClick={() => notifyDesktop('Operating System Reminder', 'Desktop notifications are active.')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg glass-pill text-[11px] text-blue-200 hover:text-white cursor-pointer"
              >
                <Bell className="w-3 h-3" /><span>Test Alert</span>
              </button>
            </div>
            {reminders.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl border border-dashed border-white/10">
                <BellRing className="w-7 h-7 text-indigo-400/70 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-200">No active reminders</p>
                <p className="text-xs text-slate-400 mt-1">Create reminders for meetings, follow-ups, or recurring habits.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {reminders.map((reminder) => (
                  <div key={reminder.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white break-words">{reminder.title}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-indigo-400" />{reminder.remind_at}</span>
                        {reminder.recurring && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-indigo-500/15 text-indigo-300 text-[10px]">
                            <Repeat className="w-2.5 h-2.5" />{reminder.recurring}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button type="button" onClick={() => snoozeReminder(reminder.id, 'Snoozed +1h')} className="px-2.5 py-1.5 rounded-lg glass-pill text-[11px] text-slate-300 hover:text-white cursor-pointer">Snooze</button>
                      <button type="button" onClick={() => toggleReminder(reminder.id)} className="px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 text-[11px] font-medium text-indigo-200 cursor-pointer">Done</button>
                      <button type="button" onClick={() => deleteReminder(reminder.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer" aria-label="Delete reminder">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
