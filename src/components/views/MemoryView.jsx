import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  FileText,
  Plus,
  Pin,
  Archive,
  Pencil,
  Trash2,
  Search,
  X,
  Clock,
  Tag,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

function HighlightText({ text, query }) {
  const clean = String(query || '').trim();
  if (!clean || !text) return <>{text}</>;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = String(text).split(regex);
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="bg-blue-500/35 text-white rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function MemoryView() {
  const memories = useAppStore((s) => s.dashboard.memories);
  const notes = useAppStore((s) => s.dashboard.notes);
  const projects = useAppStore((s) => s.dashboard.projects);
  const memoryCategories = useAppStore((s) => s.dashboard.memoryCategories);
  const recentSearches = useAppStore((s) => s.dashboard.recentSearches);
  const allTags = useAppStore((s) => s.dashboard.tags);

  const updateMemory = useAppStore((s) => s.updateMemory);
  const togglePinMemory = useAppStore((s) => s.togglePinMemory);
  const toggleArchiveMemory = useAppStore((s) => s.toggleArchiveMemory);
  const deleteMemory = useAppStore((s) => s.deleteMemory);

  const updateNote = useAppStore((s) => s.updateNote);
  const togglePinNote = useAppStore((s) => s.togglePinNote);
  const toggleArchiveNote = useAppStore((s) => s.toggleArchiveNote);
  const deleteNote = useAppStore((s) => s.deleteNote);

  const addMemoryCategory = useAppStore((s) => s.addMemoryCategory);
  const searchKnowledgeFts = useAppStore((s) => s.searchKnowledgeFts);
  const openQuickModal = useAppStore((s) => s.openQuickModal);

  const [section, setSection] = useState('memories'); // 'memories' | 'notes'
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All'); // 'All' | 'Pinned' | 'Archived' | category
  const [tagFilter, setTagFilter] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [showAddCat, setShowAddCat] = useState(false);
  const [ftsResults, setFtsResults] = useState(null);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    const q = query.trim();
    if (!q && !tagFilter) {
      setFtsResults(null);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      const res = await searchKnowledgeFts({
        query: q,
        category: filter,
        tag: tagFilter,
        includeArchived: filter === 'Archived',
        saveHistory: false,
      });
      if (active && res) setFtsResults(res);
    }, 140);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, filter, tagFilter, searchKnowledgeFts]);

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    const res = await searchKnowledgeFts({
      query: query.trim(),
      category: filter,
      tag: tagFilter,
      includeArchived: filter === 'Archived',
      saveHistory: true,
    });
    if (res) setFtsResults(res);
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    await addMemoryCategory(newCategory.trim());
    setNewCategory('');
    setShowAddCat(false);
  };

  const items = useMemo(() => {
    const base =
      section === 'memories'
        ? ftsResults?.memories || memories
        : ftsResults?.notes || notes;

    return base.filter((item) => {
      if (filter === 'Archived') return Boolean(item.archived);
      if (item.archived) return false;
      if (filter === 'Pinned') return Boolean(item.pinned);
      if (filter !== 'All' && item.category !== filter) return false;
      return true;
    });
  }, [section, ftsResults, memories, notes, filter]);

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editing?.title?.trim() || !editing?.content?.trim()) return;
    if (section === 'memories') {
      await updateMemory({
        id: editing.id,
        title: editing.title,
        content: editing.content,
        category: editing.category || 'Knowledge',
        tags: editing.tags || '',
        pinned: Boolean(editing.pinned),
        archived: Boolean(editing.archived),
        projectId: editing.project_id || null,
      });
    } else {
      await updateNote({
        id: editing.id,
        title: editing.title,
        content: editing.content,
        category: editing.category || 'Note',
        tags: editing.tags || '',
        pinned: Boolean(editing.pinned),
        archived: Boolean(editing.archived),
        projectId: editing.project_id || null,
        memoryId: editing.memory_id || null,
      });
    }
    setEditing(null);
  };

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      {/* Header + Section Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Personal Memory &amp; Notes
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            SQLite FTS5 full-text search across memories, notes, categories, and tags.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1 p-1 rounded-xl glass-pill">
            <button
              type="button"
              onClick={() => setSection('memories')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                section === 'memories' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Memories ({memories.filter((m) => !m.archived).length})
            </button>
            <button
              type="button"
              onClick={() => setSection('notes')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                section === 'notes' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Notes ({notes.filter((n) => !n.archived).length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => openQuickModal(section === 'memories' ? 'memory' : 'note')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{section === 'memories' ? 'Save Memory' : 'New Note'}</span>
          </button>
        </div>
      </div>

      {/* FTS5 Search Bar + Recent Search History */}
      <div className="space-y-2">
        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="w-3.5 h-3.5 text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Instant FTS5 search across titles, content, notes, and tags..."
            className="w-full pl-10 pr-9 py-3 rounded-2xl glass-pill text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-400/60"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {recentSearches.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-400">Recent:</span>
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Category Chips + Custom Category Creator */}
      <div className="flex flex-wrap items-center gap-1.5">
        {['All', 'Pinned', 'Archived', ...memoryCategories].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              filter === cat ? 'sidebar-active-pill text-white' : 'glass-pill text-slate-300 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}

        {showAddCat ? (
          <form onSubmit={handleAddCategory} className="inline-flex items-center gap-1">
            <input
              type="text"
              autoFocus
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Category..."
              className="w-28 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/15 text-xs text-white focus:outline-hidden"
            />
            <button type="submit" className="px-2 py-1 rounded-lg bg-blue-600 text-[11px] text-white cursor-pointer">
              Add
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowAddCat(true)}
            className="px-2.5 py-1.5 rounded-xl border border-dashed border-white/20 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            + Category
          </button>
        )}
      </div>

      {/* Tag Filter Chips */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag className="w-3 h-3 text-slate-400" />
          {tagFilter && (
            <button
              type="button"
              onClick={() => setTagFilter('')}
              className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[11px] cursor-pointer"
            >
              Clear #{tagFilter}
            </button>
          )}
          {allTags.slice(0, 12).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTagFilter(tagFilter === t ? '' : t)}
              className={`px-2 py-0.5 rounded-md text-[11px] cursor-pointer ${
                tagFilter === t
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              #{t}
            </button>
          ))}
        </div>
      )}

      {/* Results / Empty State */}
      {items.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300 mb-3">
            {section === 'memories' ? <Brain className="w-6 h-6" /> : <FileText className="w-6 h-6" />}
          </div>
          <h2 className="font-display text-base font-semibold text-white">
            {query ? `No results for "${query}"` : `No ${section} in this view`}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-sm">
            {section === 'memories'
              ? 'Save important decisions, knowledge, or ideas for instant FTS5 retrieval.'
              : 'Create detailed notes linked to your projects and memories.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => {
            const proj = projects.find((p) => p.id === item.project_id);
            const linkedMem =
              section === 'notes' && item.memory_id
                ? memories.find((m) => m.id === item.memory_id)
                : null;
            return (
              <div
                key={item.id}
                className={`glass-card rounded-2xl p-5 sm:p-6 min-h-[195px] flex flex-col justify-between ${
                  item.pinned ? 'ring-1 ring-blue-400/50' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-300 border border-violet-400/20">
                      {item.category}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          section === 'memories' ? togglePinMemory(item.id) : togglePinNote(item.id)
                        }
                        className={`p-1 rounded-lg cursor-pointer ${
                          item.pinned ? 'text-blue-300 bg-blue-500/15' : 'text-slate-400 hover:text-blue-300'
                        }`}
                        aria-label="Pin item"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          section === 'memories'
                            ? toggleArchiveMemory(item.id)
                            : toggleArchiveNote(item.id)
                        }
                        className={`p-1 rounded-lg cursor-pointer ${
                          item.archived ? 'text-amber-300 bg-amber-500/15' : 'text-slate-400 hover:text-amber-300'
                        }`}
                        aria-label="Archive item"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing({ ...item })}
                        className="p-1 rounded-lg text-slate-400 hover:text-blue-300 cursor-pointer"
                        aria-label="Edit item"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          section === 'memories' ? deleteMemory(item.id) : deleteNote(item.id)
                        }
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                        aria-label="Delete item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    <HighlightText text={item.title} query={query} />
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-1.5 whitespace-pre-wrap break-words line-clamp-5">
                    <HighlightText text={item.content} query={query} />
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/[0.07] space-y-1 text-[11px] text-slate-400">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="truncate">
                      {item.tags ? <HighlightText text={`#${item.tags}`} query={query} /> : 'No tags'}
                    </span>
                    {proj && <span className="text-cyan-300 truncate">{proj.name}</span>}
                  </div>
                  {linkedMem && (
                    <div className="text-indigo-300 truncate">Memory: {linkedMem.title}</div>
                  )}
                  <div className="flex items-center justify-between text-[10px] opacity-75">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      Created {formatDate(item.created_at)}
                    </span>
                    <span>Updated {formatDate(item.updated_at)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md" onClick={() => setEditing(null)} />
          <form
            onSubmit={saveEdit}
            className="relative z-10 w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-3 border-0"
            style={{
              background: 'linear-gradient(145deg, #092c38 0%, #0e1e3c 55%, #27134d 100%)',
              filter: 'saturate(1.16) brightness(1.06)',
              boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.26), 0 28px 60px -16px rgba(20,184,166,0.45)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Edit {section === 'memories' ? 'Memory' : 'Note'}
              </h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
            <textarea
              rows={5}
              value={editing.content}
              onChange={(e) => setEditing({ ...editing, content: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white resize-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={editing.category || 'Knowledge'}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[#0d1428] border border-white/10 text-xs text-white"
              >
                {memoryCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="Note">Note</option>
              </select>
              <input
                type="text"
                value={editing.tags || ''}
                onChange={(e) => setEditing({ ...editing, tags: e.target.value })}
                placeholder="tag1, tag2"
                className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white"
              />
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
            {section === 'notes' && memories.length > 0 && (
              <select
                value={editing.memory_id || ''}
                onChange={(e) => setEditing({ ...editing, memory_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#0d1428] border border-white/10 text-xs text-white"
              >
                <option value="">No linked memory</option>
                {memories.map((m) => (
                  <option key={m.id} value={m.id}>
                    Memory: {m.title}
                  </option>
                ))}
              </select>
            )}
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
