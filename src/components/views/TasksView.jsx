import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Plus,
  Check,
  Trash2,
  Pencil,
  Repeat,
  History,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const PRIORITY_STYLES = {
  high: 'bg-rose-500/15 text-rose-300 border-rose-400/25',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
  low: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
};

export function TasksView() {
  const tasks = useAppStore((s) => s.dashboard.tasks);
  const projects = useAppStore((s) => s.dashboard.projects);
  const dailyWorkHistory = useAppStore((s) => s.dailyWorkHistory);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const updateTask = useAppStore((s) => s.updateTask);
  const deleteTask = useAppStore((s) => s.deleteTask);
  const openQuickModal = useAppStore((s) => s.openQuickModal);

  const [tab, setTab] = useState('all'); // 'all' | 'pending' | 'completed' | 'history'
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [editing, setEditing] = useState(null);

  const categories = useMemo(() => {
    const set = new Set(['All']);
    tasks.forEach((t) => set.add(t.category || 'Work'));
    return Array.from(set);
  }, [tasks]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (tab === 'pending' && t.completed) return false;
      if ((tab === 'completed' || tab === 'history') && !t.completed) return false;
      if (categoryFilter !== 'All' && (t.category || 'Work') !== categoryFilter) return false;
      return true;
    });
  }, [tasks, tab, categoryFilter]);

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editing?.title?.trim()) return;
    await updateTask({
      id: editing.id,
      title: editing.title,
      dueLabel: editing.due_label,
      category: editing.category,
      priority: editing.priority,
      recurring: editing.recurring || null,
      projectId: editing.project_id || null,
    });
    setEditing(null);
  };

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Daily Work &amp; Tasks
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Priorities, deadlines, recurring tasks, and daily completion history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuickModal('task')}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Task</span>
        </button>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-label="Daily work history">
        {[
          { label: 'Tasks completed today', value: dailyWorkHistory.completedCount },
          { label: 'Focus minutes today', value: dailyWorkHistory.focusMinutes },
          { label: 'Work streak', value: `${dailyWorkHistory.streak} days` },
        ].map((item) => (
          <div key={item.label} className="glass-card rounded-2xl px-4 py-3">
            <p className="text-[11px] text-slate-400">{item.label}</p>
            <p className="mt-1 font-display text-xl font-semibold text-white tabular-nums">{item.value}</p>
          </div>
        ))}
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'pending', label: 'Pending' },
            { id: 'completed', label: 'Completed' },
            { id: 'history', label: 'History', icon: History },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                tab === item.id
                  ? 'sidebar-active-pill text-white'
                  : 'glass-pill text-slate-300 hover:text-white'
              }`}
            >
              {item.icon ? <item.icon className="w-3.5 h-3.5" /> : null}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-[#0d1428] border border-white/10 text-xs text-slate-200 focus:outline-hidden focus:border-blue-400/50"
          aria-label="Filter tasks by category"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-400/25 flex items-center justify-center text-blue-300 mb-3">
            <CheckSquare className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-white">No tasks in this view</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-sm">
            Create a task or switch filters to see your work items.
          </p>
        </div>
      ) : (
        <div className="glass-card rounded-2xl p-5 sm:p-6 min-h-[220px] space-y-2.5">
          {filtered.map((task) => {
            const proj = projects.find((p) => p.id === task.project_id);
            return (
              <div
                key={task.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/[0.06] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  className="flex items-start sm:items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className={`mt-0.5 sm:mt-0 w-[18px] h-[18px] rounded-md border flex items-center justify-center shrink-0 ${
                      task.completed
                        ? 'bg-blue-500 border-blue-400 text-white shadow-[0_0_8px_rgba(59,130,246,0.45)]'
                        : 'border-slate-500/70'
                    }`}
                  >
                    {task.completed ? <Check className="w-3 h-3" /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-sm font-medium break-words ${
                        task.completed ? 'line-through text-slate-500' : 'text-slate-100'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-md border capitalize ${
                          PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium
                        }`}
                      >
                        {task.priority || 'medium'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/[0.05] text-slate-300">
                        {task.category || 'Work'}
                      </span>
                      <span className="text-[11px] text-slate-400">{task.due_label}</span>
                      {task.recurring && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300">
                          <Repeat className="w-2.5 h-2.5" />
                          {task.recurring}
                        </span>
                      )}
                      {proj && (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300">
                          {proj.name}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...task })}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-300 hover:bg-blue-500/10 cursor-pointer"
                    aria-label="Edit task"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    aria-label="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Task Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md" onClick={() => setEditing(null)} />
          <form
            onSubmit={saveEdit}
            className="relative z-10 w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-3 border-0"
            style={{
              background: 'linear-gradient(145deg, #0b2454 0%, #111838 55%, #12377a 100%)',
              filter: 'saturate(1.16) brightness(1.06)',
              boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.26), 0 28px 60px -16px rgba(59,130,246,0.48)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">Edit Task</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-hidden focus:border-blue-400/60"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={editing.category || ''}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                placeholder="Category"
                className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white"
              />
              <input
                type="text"
                value={editing.due_label || ''}
                onChange={(e) => setEditing({ ...editing, due_label: e.target.value })}
                placeholder="Due label"
                className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white"
              />
              <select
                value={editing.priority || 'medium'}
                onChange={(e) => setEditing({ ...editing, priority: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[#0d1428] border border-white/10 text-xs text-white"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
              <select
                value={editing.recurring || ''}
                onChange={(e) => setEditing({ ...editing, recurring: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[#0d1428] border border-white/10 text-xs text-white"
              >
                <option value="">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <select
              value={editing.project_id || ''}
              onChange={(e) => setEditing({ ...editing, project_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[#0d1428] border border-white/10 text-xs text-white"
            >
              <option value="">No linked project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Project: {p.name}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 text-xs text-slate-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white cursor-pointer">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
