import React, { useMemo, useState } from 'react';
import {
  Layers,
  Plus,
  Pencil,
  Trash2,
  CheckSquare,
  Brain,
  FolderLock,
  Search,
  Check,
  Sparkles,
  ExternalLink,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';

const ACCENT_MAP = {
  blue: { bar: 'from-blue-500 to-cyan-400', badge: 'bg-blue-500/15 text-blue-300 border-blue-400/25', glow: 'rgba(59,130,246,0.28)' },
  violet: { bar: 'from-violet-500 to-fuchsia-400', badge: 'bg-violet-500/15 text-violet-300 border-violet-400/25', glow: 'rgba(139,92,246,0.28)' },
  cyan: { bar: 'from-cyan-500 to-emerald-400', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/25', glow: 'rgba(34,211,238,0.28)' },
  amber: { bar: 'from-amber-500 to-orange-400', badge: 'bg-amber-500/15 text-amber-300 border-amber-400/25', glow: 'rgba(245,158,11,0.28)' },
  rose: { bar: 'from-rose-500 to-pink-400', badge: 'bg-rose-500/15 text-rose-300 border-rose-400/25', glow: 'rgba(244,63,94,0.28)' },
};

const PROJECT_IDEAS = [
  { name: 'Personal Knowledge OS', category: 'System', description: 'Organize core workflows, notes, and references.', accent: 'blue' },
  { name: 'Deep Work Sprint', category: 'Focus', description: 'Weekly high-impact deliverables and review notes.', accent: 'violet' },
  { name: 'Skill & Learning Hub', category: 'Growth', description: 'Curated resources, study notes, and milestones.', accent: 'cyan' },
];

export function ProjectsView() {
  const projects = useAppStore((s) => s.dashboard.projects);
  const tasks = useAppStore((s) => s.dashboard.tasks);
  const memories = useAppStore((s) => s.dashboard.memories);
  const notes = useAppStore((s) => s.dashboard.notes);
  const vaultItems = useAppStore((s) => s.dashboard.vaultItems);

  const createProject = useAppStore((s) => s.createProject);
  const updateProject = useAppStore((s) => s.updateProject);
  const deleteProject = useAppStore((s) => s.deleteProject);
  const createTask = useAppStore((s) => s.createTask);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const createNote = useAppStore((s) => s.createNote);
  const openVaultItem = useAppStore((s) => s.openVaultItem);
  const openQuickModal = useAppStore((s) => s.openQuickModal);

  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'completed' | 'archived'
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [detailTab, setDetailTab] = useState('tasks'); // 'tasks' | 'notes' | 'vault'
  const [inlineTask, setInlineTask] = useState('');
  const [inlineNoteTitle, setInlineNoteTitle] = useState('');
  const [inlineNoteBody, setInlineNoteBody] = useState('');
  const [editing, setEditing] = useState(null);
  const [vaultError, setVaultError] = useState('');

  const handleOpenVaultItem = async (id) => {
    setVaultError('');
    try {
      await openVaultItem(id);
    } catch (error) {
      setVaultError(error.message || 'Unable to open the saved Vault item.');
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
  }, [projects, statusFilter, query]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedId) || null,
    [projects, selectedId]
  );

  const projectTasks = useMemo(
    () => (selectedProject ? tasks.filter((t) => t.project_id === selectedProject.id) : []),
    [tasks, selectedProject]
  );
  const projectNotes = useMemo(
    () =>
      selectedProject
        ? [
            ...notes.filter((n) => n.project_id === selectedProject.id),
            ...memories.filter((m) => m.project_id === selectedProject.id),
          ]
        : [],
    [notes, memories, selectedProject]
  );
  const projectVault = useMemo(
    () => (selectedProject ? vaultItems.filter((v) => v.project_id === selectedProject.id) : []),
    [vaultItems, selectedProject]
  );

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editing?.name?.trim()) return;
    await updateProject({
      id: editing.id,
      name: editing.name,
      category: editing.category || 'Personal',
      description: editing.description || '',
      progress: Number(editing.progress) || 0,
      status: editing.status || 'active',
      accent: editing.accent || 'blue',
    });
    setEditing(null);
  };

  const handleAddProjectTask = async (e) => {
    e.preventDefault();
    if (!inlineTask.trim() || !selectedProject) return;
    await createTask({
      title: inlineTask.trim(),
      category: selectedProject.category || 'Work',
      projectId: selectedProject.id,
    });
    setInlineTask('');
  };

  const handleAddProjectNote = async (e) => {
    e.preventDefault();
    if (!inlineNoteTitle.trim() || !inlineNoteBody.trim() || !selectedProject) return;
    await createNote({
      title: inlineNoteTitle.trim(),
      content: inlineNoteBody.trim(),
      category: 'Note',
      projectId: selectedProject.id,
    });
    setInlineNoteTitle('');
    setInlineNoteBody('');
  };

  return (
    <div className="pb-20 md:pb-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Personal Projects
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Track milestones, linked tasks, notes, and resources in unified project workspaces.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuickModal('project')}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Search & Status Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects..."
            className="w-full pl-9 pr-4 py-2.5 sm:py-3 rounded-2xl glass-pill text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-400/50"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'active', 'completed', 'archived'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize cursor-pointer transition-all ${
                statusFilter === st ? 'sidebar-active-pill text-white' : 'glass-pill text-slate-300 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State + Starter Ideas */}
      {filtered.length === 0 ? (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-8 text-center flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300 mb-3">
              <Layers className="w-6 h-6" />
            </div>
            <h2 className="font-display text-base font-semibold text-white">No projects found</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-sm">
              Start a new project or launch one from the starter templates below.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {PROJECT_IDEAS.map((idea) => (
              <button
                key={idea.name}
                type="button"
                onClick={() => createProject(idea)}
                className="glass-card rounded-2xl p-4 text-left hover:border-blue-400/40 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] text-blue-300">
                    <Sparkles className="w-3 h-3" />
                    Starter Idea
                  </span>
                  <Plus className="w-4 h-4 text-slate-400 group-hover:text-white" />
                </div>
                <div className="font-display text-sm font-semibold text-white mt-2">{idea.name}</div>
                <p className="text-xs text-slate-400 mt-1">{idea.description}</p>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p, idx) => {
            const theme = ACCENT_MAP[p.accent] || ACCENT_MAP.blue;
            const linkedTasks = tasks.filter((t) => t.project_id === p.id);
            const doneTasks = linkedTasks.filter((t) => t.completed).length;
            const linkedKnowledge =
              notes.filter((n) => n.project_id === p.id).length +
              memories.filter((m) => m.project_id === p.id).length;
            const linkedVault = vaultItems.filter((v) => v.project_id === p.id).length;

            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: idx * 0.04 }}
                whileHover={{ y: -4 }}
                onClick={() => setSelectedId(p.id)}
                className="glass-card rounded-2xl p-5 sm:p-6 min-h-[190px] flex flex-col justify-between cursor-pointer group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full border ${theme.badge}`}>
                      {p.category}
                    </span>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setEditing({ ...p })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-300 hover:bg-blue-500/10 cursor-pointer"
                        aria-label="Edit project"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProject(p.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        aria-label="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-3">
                    <h3 className="font-display text-base font-semibold text-white truncate">{p.name}</h3>
                    <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-blue-300 shrink-0 transition-colors" />
                  </div>
                  {p.description ? (
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{p.description}</p>
                  ) : null}
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="capitalize">{p.status}</span>
                    <span className="font-semibold tabular-nums">{p.progress}%</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-linear-to-r ${theme.bar} transition-all`}
                      style={{ width: `${Math.max(4, p.progress)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/[0.07] text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <CheckSquare className="w-3 h-3 text-blue-400" />
                      {doneTasks}/{linkedTasks.length} tasks
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Brain className="w-3 h-3 text-violet-400" />
                      {linkedKnowledge} notes
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FolderLock className="w-3 h-3 text-cyan-400" />
                      {linkedVault}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* PROJECT WORKSPACE DETAIL MODAL */}
      <AnimatePresence>
        {selectedProject && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedId(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 w-full max-w-2xl rounded-2xl glass-panel p-5 sm:p-6 border border-white/15 max-h-[88vh] overflow-y-auto space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-400/25">
                    {selectedProject.category}
                  </span>
                  <h2 className="font-display text-xl font-bold text-white mt-2">
                    {selectedProject.name}
                  </h2>
                  {selectedProject.description && (
                    <p className="text-xs text-slate-300 mt-1">{selectedProject.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Workspace Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-3">
                {[
                  { id: 'tasks', label: `Tasks (${projectTasks.length})` },
                  { id: 'notes', label: `Notes & Memory (${projectNotes.length})` },
                  { id: 'vault', label: `Resources (${projectVault.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDetailTab(t.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                      detailTab === t.id ? 'sidebar-active-pill text-white' : 'glass-pill text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {detailTab === 'tasks' && (
                <div className="space-y-3">
                  <form onSubmit={handleAddProjectTask} className="flex gap-2">
                    <input
                      type="text"
                      value={inlineTask}
                      onChange={(e) => setInlineTask(e.target.value)}
                      placeholder="Add a task to this project..."
                      className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-400/60"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </form>

                  {projectTasks.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No tasks linked yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {projectTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] text-left cursor-pointer"
                        >
                          <span
                            className={`w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 ${
                              t.completed ? 'bg-blue-500 border-blue-400 text-white' : 'border-slate-500'
                            }`}
                          >
                            {t.completed ? <Check className="w-3 h-3" /> : null}
                          </span>
                          <span className={`text-sm ${t.completed ? 'line-through text-slate-500' : 'text-white'}`}>
                            {t.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'notes' && (
                <div className="space-y-3">
                  <form onSubmit={handleAddProjectNote} className="space-y-2 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                    <input
                      type="text"
                      value={inlineNoteTitle}
                      onChange={(e) => setInlineNoteTitle(e.target.value)}
                      placeholder="Note title..."
                      className="w-full px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-white"
                    />
                    <textarea
                      rows={2}
                      value={inlineNoteBody}
                      onChange={(e) => setInlineNoteBody(e.target.value)}
                      placeholder="Project note or decision..."
                      className="w-full px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-white resize-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Save Project Note
                    </button>
                  </form>

                  {projectNotes.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No notes or memories linked yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {projectNotes.map((n) => (
                        <div key={n.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                          <div className="text-sm font-semibold text-white">{n.title}</div>
                          <p className="text-xs text-slate-300 mt-1 whitespace-pre-wrap">{n.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'vault' && (
                <div className="space-y-2">
                  {vaultError && <p role="alert" className="text-xs text-rose-200">{vaultError}</p>}
                  {projectVault.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      No Vault resources linked to this project yet.
                    </p>
                  ) : (
                    projectVault.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleOpenVaultItem(v.id)}
                        className="w-full flex items-center justify-between gap-2 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-left cursor-pointer"
                      >
                        <span className="text-sm text-white truncate">{v.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT PROJECT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md" onClick={() => setEditing(null)} />
          <form
            onSubmit={saveEdit}
            className="relative z-10 w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-3 border-0"
            style={{
              background: 'linear-gradient(145deg, #22134a 0%, #151536 55%, #371b75 100%)',
              filter: 'saturate(1.16) brightness(1.06)',
              boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.26), 0 28px 60px -16px rgba(124,58,237,0.48)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">Edit Project</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
              placeholder="Project name"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={editing.category || ''}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white"
                placeholder="Category"
              />
              <select
                value={editing.status || 'active'}
                onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[#0d1428] border border-white/10 text-xs text-white"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={editing.description || ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white resize-none"
              placeholder="Short description..."
            />
            <div>
              <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Progress</span>
                <span>{editing.progress}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={editing.progress}
                onChange={(e) => setEditing({ ...editing, progress: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 text-xs text-slate-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white cursor-pointer">
                Save Project
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
