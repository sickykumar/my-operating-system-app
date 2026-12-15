import React, { useEffect, useMemo, useState } from 'react';
import { X, FolderOpen, ChevronDown, ChevronUp, Sparkles, Wand2, Brain } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import { Dashboard3DIcon } from '../visuals/Dashboard3DIcons';
import { parseSmartCapture, suggestTags, findRelatedMemories } from '../../utils/smartEngine';

const CAPTURE_TYPES = [
  { id: 'memory', label: 'Memory', iconType: 'memory', bg: 'linear-gradient(145deg, #092c38 0%, #0e1e3c 55%, #0b3a3a 100%)', glow: 'rgba(20, 184, 166, 0.5)', btn: 'from-teal-500 to-cyan-500' },
  { id: 'note', label: 'Note', iconType: 'notes', bg: 'linear-gradient(145deg, #3b1033 0%, #1c1338 55%, #4a123e 100%)', glow: 'rgba(236, 72, 153, 0.5)', btn: 'from-pink-500 to-rose-500' },
  { id: 'idea', label: 'Idea', iconType: 'memory', bg: 'linear-gradient(145deg, #27134d 0%, #17163b 55%, #3d1b73 100%)', glow: 'rgba(139, 92, 246, 0.5)', btn: 'from-violet-500 to-fuchsia-500' },
  { id: 'task', label: 'Task', iconType: 'tasks', bg: 'linear-gradient(145deg, #0b2454 0%, #111838 55%, #12377a 100%)', glow: 'rgba(59, 130, 246, 0.5)', btn: 'from-blue-500 to-indigo-500' },
  { id: 'project', label: 'Project', iconType: 'projects', bg: 'linear-gradient(145deg, #22134a 0%, #151536 55%, #371b75 100%)', glow: 'rgba(124, 58, 237, 0.5)', btn: 'from-indigo-500 to-violet-500' },
  { id: 'reminder', label: 'Reminder', iconType: 'reminders', bg: 'linear-gradient(145deg, #422408 0%, #1f171c 55%, #5c330a 100%)', glow: 'rgba(245, 158, 11, 0.5)', btn: 'from-amber-500 to-orange-500' },
  { id: 'vault', label: 'Vault', iconType: 'vault', bg: 'linear-gradient(145deg, #0e1d52 0%, #111738 55%, #193185 100%)', glow: 'rgba(79, 70, 229, 0.5)', btn: 'from-blue-600 to-indigo-500' },
];

export function QuickCreateModal() {
  const quickModal = useAppStore((s) => s.quickModal);
  const projects = useAppStore((s) => s.dashboard.projects);
  const memories = useAppStore((s) => s.dashboard.memories);
  const notes = useAppStore((s) => s.dashboard.notes);
  const memoryCategories = useAppStore((s) => s.dashboard.memoryCategories);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const closeQuickModal = useAppStore((s) => s.closeQuickModal);
  const createTask = useAppStore((s) => s.createTask);
  const createMemory = useAppStore((s) => s.createMemory);
  const createNote = useAppStore((s) => s.createNote);
  const createProject = useAppStore((s) => s.createProject);
  const createReminder = useAppStore((s) => s.createReminder);
  const createVaultItem = useAppStore((s) => s.createVaultItem);
  const pickVaultFile = useAppStore((s) => s.pickVaultFile);

  const [title, setTitle] = useState('');
  const [secondary, setSecondary] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [priority, setPriority] = useState('medium');
  const [recurring, setRecurring] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [projectId, setProjectId] = useState('');
  const [memoryId, setMemoryId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openQuickModal('memory');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openQuickModal]);

  const smart = useMemo(() => parseSmartCapture(`${title} ${secondary}`), [title, secondary]);
  const autoTagSuggestions = useMemo(
    () => suggestTags(`${title} ${secondary}`),
    [title, secondary]
  );
  const relatedMemories = useMemo(
    () => findRelatedMemories(`${title} ${secondary}`, memories, notes),
    [title, secondary, memories, notes]
  );

  if (!quickModal) return null;

  const activeCfg = CAPTURE_TYPES.find((t) => t.id === quickModal) || CAPTURE_TYPES[0];
  const isKnowledge = quickModal === 'memory' || quickModal === 'idea' || quickModal === 'note';

  const appendSuggestedTag = (tag) => {
    const existing = tags
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!existing.includes(tag)) {
      setTags([...existing, tag].join(', '));
    }
  };

  const resetAndClose = () => {
    setTitle('');
    setSecondary('');
    setShowOptions(false);
    setCategory('');
    setTags('');
    setPriority('medium');
    setRecurring('');
    setScheduledAt('');
    setProjectId('');
    setMemoryId('');
    setError('');
    closeQuickModal();
  };

  const handleBrowseFile = async () => {
    const filePath = await pickVaultFile();
    if (filePath) {
      setSecondary(filePath);
      if (!title.trim()) {
        const parts = filePath.split(/[/\\]/);
        setTitle(parts[parts.length - 1] || '');
      }
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const parsedTitle = parseSmartCapture(title);
    const mergedTags = Array.from(
      new Set([
        ...tags.split(',').map((s) => s.trim()).filter(Boolean),
        ...(smart?.tags || []),
      ])
    ).join(', ');
    const targetMode = parsedTitle?.detectedType || quickModal;

    try {
      if (targetMode === 'task') {
        const clean = parsedTitle?.cleanText || title.trim();
        if (!clean) return setError('Type a task first.');
        await createTask({
          title: clean,
          category: category || smart?.tags?.[0] || 'Work',
          dueLabel: secondary || (scheduledAt ? new Date(scheduledAt).toLocaleDateString() : smart?.dueLabel || 'Today'),
          dueAt: scheduledAt || undefined,
          priority: priority !== 'medium' ? priority : smart?.priority || 'medium',
          recurring: recurring || null,
          projectId: projectId || null,
        });
      } else if (targetMode === 'memory' || targetMode === 'idea') {
        const body = secondary.trim() || parsedTitle?.cleanText || title.trim();
        const head = parsedTitle?.cleanText || title.trim() || body.slice(0, 48);
        if (!body) return setError('Write something to remember.');
        await createMemory({
          title: head,
          content: body,
          category: category || (targetMode === 'idea' ? 'Idea' : 'Knowledge'),
          tags: mergedTags,
          projectId: projectId || null,
        });
      } else if (targetMode === 'note') {
        const body = secondary.trim() || parsedTitle?.cleanText || title.trim();
        const head = parsedTitle?.cleanText || title.trim() || body.slice(0, 48);
        if (!body) return setError('Write your note.');
        await createNote({
          title: head,
          content: body,
          category: category || 'Note',
          tags: mergedTags,
          projectId: projectId || null,
          memoryId: memoryId || null,
        });
      } else if (targetMode === 'project') {
        if (!title.trim()) return setError('Enter a project name.');
        await createProject({
          name: title,
          category: category || 'Personal',
          description: secondary,
        });
      } else if (targetMode === 'reminder') {
        const clean = parsedTitle?.cleanText || title.trim();
        if (!clean) return setError('What should I remind you about?');
        await createReminder({
          title: clean,
          remindAt: scheduledAt
            ? new Date(scheduledAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
            : secondary || smart?.remindAt || 'Today, 5:00 PM',
          dueAt: scheduledAt || undefined,
          dueDate: scheduledAt ? scheduledAt.slice(0, 10) : undefined,
          recurring: recurring || null,
        });
      } else if (targetMode === 'vault') {
        if (!title.trim()) return setError('Enter a resource name.');
        await createVaultItem({
          title,
          urlOrPath: secondary,
          category: category || 'Resource',
        });
      }
      resetAndClose();
    } catch (err) {
      setError(err.message || 'Unable to save.');
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      handleSubmit();
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={resetAndClose}
          className="fixed inset-0 bg-black/70 backdrop-blur-md"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 14 }}
          transition={{ type: 'spring', stiffness: 340, damping: 26 }}
          className="relative z-10 w-full max-w-lg rounded-3xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto border-0"
          style={{
            background: activeCfg.bg,
            filter: 'saturate(1.18) brightness(1.06)',
            boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.28), 0 28px 60px -16px ${activeCfg.glow}`,
          }}
        >
          {/* Header with Floating 3D Icon */}
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <Dashboard3DIcon type={activeCfg.iconType} size={44} />
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/75">
                  <Sparkles className="w-3 h-3" />
                  <span>Instant Capture</span>
                </div>
                <h3 className="font-display text-lg font-bold text-white leading-tight">
                  New {activeCfg.label}
                </h3>
              </div>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={resetAndClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </div>

          {/* Fast Pill Type Switcher */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {CAPTURE_TYPES.map((t) => {
              const active = quickModal === t.id;
              return (
                <motion.button
                  key={t.id}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setError('');
                    openQuickModal(t.id);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                    active
                      ? `bg-linear-to-r ${t.btn} text-white shadow-lg`
                      : 'bg-white/[0.08] hover:bg-white/[0.15] text-white/80'
                  }`}
                >
                  {t.label}
                </motion.button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-3">
            {/* Primary Fast Input */}
            <input
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                quickModal === 'task'
                  ? 'What needs to be done? (Press Enter)'
                  : quickModal === 'project'
                  ? 'Project name...'
                  : quickModal === 'reminder'
                  ? 'Remind me to...'
                  : quickModal === 'vault'
                  ? 'Resource or link title...'
                  : 'Title (optional — auto-fills from your text)...'
              }
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.08] border border-white/15 text-sm sm:text-[15px] font-medium text-white placeholder-white/45 focus:outline-hidden focus:border-white/45 focus:bg-white/[0.11] transition-all"
            />

            {/* Main Content Area for Memory / Note / Idea */}
            {isKnowledge && (
              <textarea
                rows={4}
                value={secondary}
                onChange={(e) => setSecondary(e.target.value)}
                placeholder="Start typing your thought, note, or idea..."
                className="w-full px-4 py-3 rounded-2xl bg-white/[0.08] border border-white/15 text-sm text-white placeholder-white/45 focus:outline-hidden focus:border-white/45 focus:bg-white/[0.11] resize-none transition-all"
              />
            )}

            {/* Vault URL/File Picker */}
            {quickModal === 'vault' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={secondary}
                  onChange={(e) => setSecondary(e.target.value)}
                  placeholder="Paste URL or pick a local file..."
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl bg-white/[0.08] border border-white/15 text-sm text-white placeholder-white/45 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={handleBrowseFile}
                  className="px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Browse</span>
                </button>
              </div>
            )}

            {/* Smart NLP Detection & Auto-Tagging Hints */}
            {(smart?.detectedType || smart?.priority !== 'medium' || autoTagSuggestions.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {smart?.detectedType && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-white font-medium">
                    <Wand2 className="w-3 h-3" />
                    Auto: {smart.detectedType}
                    {smart.detectedType === 'reminder' ? ` (${smart.remindAt})` : ''}
                  </span>
                )}
                {smart?.priority === 'high' && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/30 text-rose-200 font-medium">
                    High Priority
                  </span>
                )}
                {autoTagSuggestions.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => appendSuggestedTag(tag)}
                    className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white/85 cursor-pointer"
                  >
                    + #{tag}
                  </button>
                ))}
              </div>
            )}

            {/* Smart Related Memory Recall */}
            {relatedMemories.length > 0 && (
              <div className="p-2.5 rounded-xl bg-white/[0.06] space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1">
                  <Brain className="w-3 h-3" />
                  <span>Related in Memory</span>
                </div>
                {relatedMemories.map((rm) => (
                  <div key={rm.id} className="text-xs text-white/90 truncate">
                    &bull; <span className="font-medium">{rm.title}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Collapsible Optional Fields (Hidden by default so typing stays fast!) */}
            <div>
              <button
                type="button"
                onClick={() => setShowOptions(!showOptions)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-white/70 hover:text-white cursor-pointer"
              >
                {showOptions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>{showOptions ? 'Hide options' : 'More options (category, tags, project)'}</span>
              </button>

              <AnimatePresence>
                {showOptions && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden pt-2.5 space-y-2.5"
                  >
                    {(quickModal === 'task' || quickModal === 'reminder' || quickModal === 'project') && (
                      <input
                        type="text"
                        value={secondary}
                        onChange={(e) => setSecondary(e.target.value)}
                        placeholder={
                          quickModal === 'task'
                            ? 'Due (e.g. Today, Tomorrow)'
                            : quickModal === 'reminder'
                            ? 'When (e.g. Today, 5:00 PM)'
                            : 'Short description...'
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-white/[0.07] border border-white/15 text-xs text-white placeholder-white/45"
                      />
                    )}
                    {(quickModal === 'task' || quickModal === 'reminder') && (
                      <label className="block space-y-1">
                        <span className="text-[10px] text-white/65">Date and time (optional)</span>
                        <input
                          type="datetime-local"
                          value={scheduledAt}
                          onChange={(e) => setScheduledAt(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl bg-white/[0.07] border border-white/15 text-xs text-white"
                        />
                      </label>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {isKnowledge ? (
                        <select
                          value={category || (quickModal === 'idea' ? 'Idea' : quickModal === 'note' ? 'Note' : 'Knowledge')}
                          onChange={(e) => setCategory(e.target.value)}
                          className="px-3 py-2 rounded-xl bg-[#0e162e] border border-white/15 text-xs text-white"
                        >
                          {memoryCategories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                          <option value="Note">Note</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          placeholder="Category (Work, Personal...)"
                          className="px-3 py-2 rounded-xl bg-white/[0.07] border border-white/15 text-xs text-white placeholder-white/45"
                        />
                      )}

                      {isKnowledge && (
                        <input
                          type="text"
                          value={tags}
                          onChange={(e) => setTags(e.target.value)}
                          placeholder="Tags (comma-separated)"
                          className="px-3 py-2 rounded-xl bg-white/[0.07] border border-white/15 text-xs text-white placeholder-white/45"
                        />
                      )}

                      {quickModal === 'task' && (
                        <select
                          value={priority}
                          onChange={(e) => setPriority(e.target.value)}
                          className="px-3 py-2 rounded-xl bg-[#0e162e] border border-white/15 text-xs text-white"
                        >
                          <option value="high">High Priority</option>
                          <option value="medium">Medium Priority</option>
                          <option value="low">Low Priority</option>
                        </select>
                      )}

                      {(quickModal === 'task' || quickModal === 'reminder') && (
                        <select
                          value={recurring}
                          onChange={(e) => setRecurring(e.target.value)}
                          className="px-3 py-2 rounded-xl bg-[#0e162e] border border-white/15 text-xs text-white"
                        >
                          <option value="">One-time</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                          <option value="monthly">Monthly</option>
                        </select>
                      )}
                    </div>

                    {(quickModal === 'task' || isKnowledge) && projects.length > 0 && (
                      <select
                        value={projectId}
                        onChange={(e) => setProjectId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0e162e] border border-white/15 text-xs text-white"
                      >
                        <option value="">Link to Project (optional)</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    )}

                    {quickModal === 'note' && memories.length > 0 && (
                      <select
                        value={memoryId}
                        onChange={(e) => setMemoryId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0e162e] border border-white/15 text-xs text-white"
                      >
                        <option value="">Link to Memory (optional)</option>
                        {memories.map((m) => (
                          <option key={m.id} value={m.id}>{m.title}</option>
                        ))}
                      </select>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {error && <p className="text-xs text-rose-300 font-medium">{error}</p>}

            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="text-[11px] text-white/55 hidden sm:inline">
                Ctrl + Enter to save fast
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.04, y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  className={`px-5 py-2.5 rounded-xl bg-linear-to-r ${activeCfg.btn} text-xs font-bold text-white shadow-lg cursor-pointer`}
                >
                  Save {activeCfg.label}
                </motion.button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
