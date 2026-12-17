import React, { useEffect, useState } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  CheckSquare,
  Code2,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  Zap,
  CheckCircle2,
  Sliders,
  Copy,
  Check,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

function renderInlineMarkdown(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-white/10 text-cyan-200 font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CodeBlock({ language, code, onCopy }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await onCopy(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-white/10 bg-[#080d1d]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/[0.04] border-b border-white/[0.06]">
        <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md glass-pill text-[10px] font-medium text-cyan-200 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied!' : 'Copy Code'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono text-[11.5px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FormattedAiMessage({ content, onCopy }) {
  const segments = [];
  const regex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'code', language: match[1] || 'code', value: match[2].replace(/\n$/, '') });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < content.length) {
    segments.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return (
    <div className="space-y-1.5">
      {segments.map((seg, idx) => {
        if (seg.type === 'code') {
          return <CodeBlock key={idx} language={seg.language} code={seg.value} onCopy={onCopy} />;
        }
        return (
          <div key={idx} className="space-y-1">
            {seg.value.split(/\r?\n/).map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lineIdx} className="h-1" />;
              if (trimmed.startsWith('### ')) {
                return <h4 key={lineIdx} className="text-xs font-bold text-white pt-1">{renderInlineMarkdown(trimmed.slice(4))}</h4>;
              }
              if (trimmed.startsWith('## ')) {
                return <h3 key={lineIdx} className="text-sm font-bold text-white pt-1">{renderInlineMarkdown(trimmed.slice(3))}</h3>;
              }
              return (
                <p key={lineIdx} className="text-xs leading-relaxed text-slate-200">
                  {renderInlineMarkdown(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const PRESETS = [
  {
    label: 'Google Gemini',
    name: 'Gemini Key',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-2.5-flash',
  },
  {
    label: 'FreeLLMAPI (127.0.0.1:31415)',
    name: 'FreeLLMAPI Gateway',
    type: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:31415',
    model: 'auto',
  },
  {
    label: 'Groq',
    name: 'Groq Fast',
    type: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
  },
  {
    label: 'OpenRouter',
    name: 'OpenRouter Free',
    type: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
  },
];

export function AiAssistantView() {
  const tasks = useAppStore((s) => s.dashboard.tasks);
  const memories = useAppStore((s) => s.dashboard.memories);
  const createTask = useAppStore((s) => s.createTask);

  const [profiles, setProfiles] = useState([]);
  const [manageOpen, setManageOpen] = useState(false);
  const [form, setForm] = useState({
    name: 'Gemini Key 1',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-2.5-flash',
    apiKey: '',
  });
  const [fetchedModels, setFetchedModels] = useState([]);
  const [apiStatus, setApiStatus] = useState('');

  const [mode, setMode] = useState('chat'); // 'chat' | 'tasks' | 'code'
  const [includeContext, setIncludeContext] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadProfiles = async () => {
    try {
      const list = (await window.osApi?.ai?.listProfiles?.()) || [];
      setProfiles(list);
      if (list.length === 0) setManageOpen(true);
    } catch {
      // Ignore initial load error
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const applyPreset = (preset) => {
    setFetchedModels([]);
    setForm((prev) => ({
      ...prev,
      name: preset.name,
      type: preset.type,
      baseUrl: preset.baseUrl,
      model: preset.model,
    }));
  };

  const handleFetchModels = async () => {
    if (!window.osApi?.ai?.fetchModels) {
      setError('Restart the Electron app to load the latest AI Gateway bridge.');
      return;
    }
    setError('');
    setApiStatus('Fetching models from gateway...');
    const res = await window.osApi.ai.fetchModels(form);
    if (res?.ok && res.models?.length > 0) {
      setFetchedModels(res.models);
      setForm((prev) => ({ ...prev, model: res.models[0] }));
      setApiStatus(`Found ${res.models.length} model(s)!`);
    } else {
      setApiStatus(res?.error ? `Could not fetch models: ${res.error}` : 'No models returned — enter model name manually.');
    }
  };

  const handleAddProfile = async (e) => {
    e.preventDefault();
    setError('');
    setApiStatus('');
    if (!window.osApi?.ai?.saveProfile) {
      setError('AI Gateway bridge is not loaded yet. Please restart the Electron app.');
      return;
    }
    if (!form.baseUrl.trim() || !form.model.trim()) {
      setError('Base URL and Model name are required.');
      return;
    }
    try {
      const list = await window.osApi.ai.saveProfile(form);
      setProfiles(list);
      setForm((prev) => ({ ...prev, apiKey: '' }));
      setApiStatus('API profile encrypted and added to failover chain.');
    } catch (err) {
      setError(err?.message || 'Unable to save API profile.');
    }
  };

  const handleToggleProfile = async (p) => {
    const list = await window.osApi.ai.saveProfile({ id: p.id, enabled: !p.enabled });
    setProfiles(list);
  };

  const handleMoveProfile = async (id, dir) => {
    const list = await window.osApi.ai.moveProfile(id, dir);
    setProfiles(list);
  };

  const handleDeleteProfile = async (id) => {
    const list = await window.osApi.ai.deleteProfile(id);
    setProfiles(list);
  };

  const handleTestProfile = async (p) => {
    setApiStatus(`Testing ${p.name}...`);
    const res = await window.osApi.ai.testProfile(p);
    setApiStatus(res?.ok ? `${p.name}: ${res.message}` : `${p.name} failed: ${res?.message}`);
  };

  const handleSend = async (e) => {
    e?.preventDefault?.();
    const prompt = input.trim();
    if (!prompt || busy) return;
    if (!window.osApi?.ai?.chat) {
      setError('AI Gateway bridge is not loaded yet. Please close and restart the Electron app.');
      return;
    }
    setError('');
    setBusy(true);

    let systemPrompt = 'You are a concise, helpful assistant inside Operating System.';
    if (mode === 'tasks') {
      systemPrompt = 'Extract clear, actionable tasks from the user text. Return a short summary and bullet points starting with "- [ ] ".';
    } else if (mode === 'code') {
      systemPrompt = 'You are a senior software engineer. Explain, debug, or improve the provided code concisely.';
    } else if (includeContext) {
      const topTasks = tasks.slice(0, 8).map((t) => `- ${t.title} (${t.completed ? 'done' : 'pending'})`).join('\n');
      const topMem = memories.slice(0, 5).map((m) => `- ${m.title}: ${String(m.content || '').slice(0, 140)}`).join('\n');
      systemPrompt += `\n\nUser Context:\nTasks:\n${topTasks || 'None'}\nMemories:\n${topMem || 'None'}`;
    }

    const userMsg = { role: 'user', content: prompt };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');

    try {
      const res = await window.osApi.ai.chat({
        messages: [
          { role: 'system', content: systemPrompt },
          ...nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        ],
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res?.reply || '(Empty response)',
          meta: {
            usedProfileName: res?.usedProfileName,
            usedModel: res?.usedModel,
            failoverLog: res?.failoverLog || [],
          },
        },
      ]);
    } catch (err) {
      setError(err?.message || 'All APIs failed.');
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text) => {
    try {
      if (window.osApi?.system?.writeClipboard) {
        await window.osApi.system.writeClipboard(text);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // Ignore clipboard error
    }
  };

  const addReplyAsTasks = async (content) => {
    const lines = String(content || '')
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•\d.)\s\[\]xX]+/, '').trim())
      .filter((l) => l.length > 3)
      .slice(0, 8);
    for (const title of lines) {
      await createTask({ title: title.slice(0, 280), priority: 'medium', category: 'AI Plan' });
    }
    setApiStatus(`Added ${lines.length} task(s) to Today's Tasks.`);
  };

  const enabledCount = profiles.filter((p) => p.enabled).length;

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
            <Bot className="w-6 h-6 text-violet-400" />
            <span>AI Assistant &amp; Multi-API Gateway</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Add FreeLLM Gateway, Gemini, Groq, or multiple API keys with automatic credit/quota failover.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setManageOpen((o) => !o)}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-xs font-semibold text-white shadow-lg shadow-violet-600/25 hover:brightness-110 cursor-pointer"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Manage APIs ({enabledCount} Active)</span>
        </button>
      </div>

      {/* Failover Chain Summary */}
      {profiles.length > 0 && (
        <div className="glass-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
          <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="font-semibold text-white">Auto-Failover Order:</span>
          {profiles.filter((p) => p.enabled).map((p, idx, arr) => (
            <span key={p.id} className="inline-flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-cyan-200">
                {idx + 1}. {p.name} ({p.model})
              </span>
              {idx < arr.length - 1 && <span className="text-slate-500">→</span>}
            </span>
          ))}
        </div>
      )}

      {/* Multi-API Failover Manager */}
      {manageOpen && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4 border border-violet-400/25">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">Quick Presets:</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-2.5 py-1 rounded-lg glass-pill text-[11px] text-cyan-200 hover:text-white cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddProfile} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Profile name (e.g. Gemini Key 2)"
              className="sm:col-span-3 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="sm:col-span-2 rounded-xl bg-[#0d1428] border border-white/10 px-2.5 py-2 text-xs text-white"
            >
              <option value="gemini">Gemini API</option>
              <option value="openai-compatible">Gateway / OpenAI</option>
            </select>
            <input
              type="text"
              value={form.baseUrl}
              onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))}
              placeholder="API / Gateway URL..."
              className="sm:col-span-4 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
            />
            {fetchedModels.length > 0 ? (
              <select
                value={form.model}
                onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                className="sm:col-span-3 rounded-xl bg-[#0d1428] border border-white/10 px-3 py-2 text-xs text-cyan-200"
              >
                {fetchedModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                placeholder="Model (e.g. gemini-2.5-flash)"
                className="sm:col-span-3 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
              />
            )}
            <input
              type="password"
              value={form.apiKey}
              onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
              placeholder="Paste API Key (click 'Show API key' in FreeLLMAPI)"
              className="sm:col-span-7 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleFetchModels}
              className="sm:col-span-2 px-3 py-2 rounded-xl glass-pill text-xs font-medium text-cyan-200 hover:text-white cursor-pointer"
            >
              Fetch Models
            </button>
            <button
              type="submit"
              className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add API</span>
            </button>
          </form>

          {apiStatus && (
            <p className="text-xs text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{apiStatus}</span>
            </p>
          )}

          {profiles.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/[0.08]">
              {profiles.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200">
                        #{idx + 1}
                      </span>
                      <p className="text-xs font-semibold text-white truncate">{p.name}</p>
                      <span className="text-[10px] text-cyan-300">{p.model}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      {p.baseUrl} · {p.hasKey ? p.apiKeyMasked : 'No Key'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleToggleProfile(p)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                        p.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400'
                      }`}
                    >
                      {p.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTestProfile(p)}
                      className="px-2.5 py-1 rounded-lg glass-pill text-[10px] text-cyan-200 hover:text-white cursor-pointer"
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveProfile(p.id, 'up')}
                      className="p-1 rounded-lg glass-pill text-slate-300 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === profiles.length - 1}
                      onClick={() => handleMoveProfile(p.id, 'down')}
                      className="p-1 rounded-lg glass-pill text-slate-300 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProfile(p.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('chat')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              mode === 'chat' ? 'bg-violet-600/80 text-white' : 'glass-pill text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Assistant Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('tasks')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              mode === 'tasks' ? 'bg-violet-600/80 text-white' : 'glass-pill text-slate-300'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Notes → Tasks</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('code')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              mode === 'code' ? 'bg-violet-600/80 text-white' : 'glass-pill text-slate-300'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Code Helper</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {mode === 'chat' && (
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeContext}
                onChange={(e) => setIncludeContext(e.target.checked)}
                className="accent-violet-500"
              />
              <span>Use Tasks &amp; Memories</span>
            </label>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-pill text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 min-h-[380px]">
        <div className="flex-1 space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400 space-y-1">
              <p className="text-sm font-medium text-slate-200">AI Assistant Ready</p>
              <p>Add your Gemini / FreeLLM / Groq APIs above. If one hits a credit limit, it auto-switches to the next!</p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl p-3.5 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-violet-600/20 border border-violet-400/25 text-white ml-6 whitespace-pre-wrap'
                    : 'bg-white/[0.04] border border-white/[0.08] text-slate-200 mr-6'
                }`}
              >
                {m.role === 'assistant' ? (
                  <FormattedAiMessage content={m.content} onCopy={copyText} />
                ) : (
                  <p>{m.content}</p>
                )}
                {m.meta?.usedProfileName && (
                  <p className="mt-2 text-[10px] text-cyan-300/80">
                    Answered by: {m.meta.usedProfileName} ({m.meta.usedModel})
                    {m.meta.failoverLog?.length > 0 ? ` · Auto-switched after ${m.meta.failoverLog.length} failed API(s)` : ''}
                  </p>
                )}
                {m.role === 'assistant' && mode === 'tasks' && (
                  <button
                    type="button"
                    onClick={() => addReplyAsTasks(m.content)}
                    className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    <CheckSquare className="w-3 h-3" />
                    <span>Add Points as Tasks</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {error && <p role="alert" className="text-xs text-rose-300 whitespace-pre-wrap">{error}</p>}

        <form onSubmit={handleSend} className="flex gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              mode === 'tasks'
                ? 'Paste rough notes to turn into tasks...'
                : mode === 'code'
                  ? 'Paste code snippet to explain or debug...'
                  : 'Ask your AI Assistant...'
            }
            className="flex-1 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 resize-none focus:outline-none focus:border-violet-400/50"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-xs font-semibold text-white disabled:opacity-45 hover:brightness-110 cursor-pointer flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            <span>{busy ? '...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
