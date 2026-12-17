import React, { useEffect, useState } from 'react';
import { Bot, Send, RefreshCw, Sparkles, CheckSquare, Code2, Trash2, Plug } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function LocalAiView() {
  const tasks = useAppStore((s) => s.dashboard.tasks);
  const memories = useAppStore((s) => s.dashboard.memories);
  const createTask = useAppStore((s) => s.createTask);

  const [config, setConfig] = useState({ provider: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: 'llama3.2' });
  const [models, setModels] = useState([]);
  const [connected, setConnected] = useState(false);
  const [connStatus, setConnStatus] = useState('Checking local AI server...');
  const [mode, setMode] = useState('chat'); // 'chat' | 'tasks' | 'code'
  const [includeContext, setIncludeContext] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refreshModels = async (cfg) => {
    const target = cfg || config;
    const res = await window.osApi?.localAi?.listModels?.(target);
    if (res?.connected) {
      setConnected(true);
      setModels(res.models || []);
      setConnStatus(`Connected (${(res.models || []).length} local models found)`);
      if (res.models?.length && !res.models.includes(target.model)) {
        const next = { ...target, model: res.models[0] };
        setConfig(next);
        window.osApi?.localAi?.saveConfig?.(next);
      }
    } else {
      setConnected(false);
      setModels([]);
      setConnStatus(res?.error ? `Offline: ${res.error}` : 'Start Ollama or LM Studio locally');
    }
  };

  useEffect(() => {
    window.osApi?.localAi?.getConfig?.().then((cfg) => {
      if (cfg) {
        setConfig(cfg);
        refreshModels(cfg);
      }
    });
  }, []);

  const handleProviderChange = async (provider) => {
    const baseUrl = provider === 'lmstudio' ? 'http://127.0.0.1:1234' : 'http://127.0.0.1:11434';
    const next = { ...config, provider, baseUrl };
    setConfig(next);
    await window.osApi?.localAi?.saveConfig?.(next);
    refreshModels(next);
  };

  const handleSend = async (e) => {
    e?.preventDefault?.();
    const prompt = input.trim();
    if (!prompt || busy) return;
    if (!window.osApi?.localAi?.chat) {
      setError('Local AI bridge is not loaded yet. Please close and restart the Electron app.');
      return;
    }
    setError('');
    setBusy(true);

    let systemPrompt = 'You are a concise, helpful offline assistant inside Operating System.';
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
      const reply = await window.osApi.localAi.chat({
        ...config,
        messages: [{ role: 'system', content: systemPrompt }, ...nextHistory.slice(-8)],
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: reply || '(Empty response)' }]);
    } catch (err) {
      setError(err?.message || 'Failed to get response from local AI.');
    } finally {
      setBusy(false);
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
    setConnStatus(`Added ${lines.length} task(s) to Today's Tasks.`);
  };

  return (
    <div className="pb-20 md:pb-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
            <Bot className="w-6 h-6 text-violet-400" />
            <span>Local AI Copilot</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            100% private offline AI powered by Ollama or LM Studio on localhost — zero cloud data sent.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refreshModels()}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-medium text-violet-200 hover:text-white cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reconnect</span>
        </button>
      </div>

      {/* Server Config Bar */}
      <div className="glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <select
          value={config.provider}
          onChange={(e) => handleProviderChange(e.target.value)}
          className="sm:col-span-3 rounded-xl bg-[#0d1428] border border-white/10 px-3 py-2 text-xs text-white cursor-pointer"
        >
          <option value="ollama">Ollama (localhost:11434)</option>
          <option value="lmstudio">LM Studio (localhost:1234)</option>
        </select>

        <input
          type="text"
          value={config.baseUrl}
          onChange={(e) => setConfig((c) => ({ ...c, baseUrl: e.target.value }))}
          onBlur={() => window.osApi?.localAi?.saveConfig?.(config)}
          placeholder="http://127.0.0.1:11434"
          className="sm:col-span-4 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
        />

        {models.length > 0 ? (
          <select
            value={config.model}
            onChange={(e) => {
              const next = { ...config, model: e.target.value };
              setConfig(next);
              window.osApi?.localAi?.saveConfig?.(next);
            }}
            className="sm:col-span-3 rounded-xl bg-[#0d1428] border border-white/10 px-3 py-2 text-xs text-violet-200 cursor-pointer"
          >
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={config.model}
            onChange={(e) => setConfig((c) => ({ ...c, model: e.target.value }))}
            onBlur={() => window.osApi?.localAi?.saveConfig?.(config)}
            placeholder="Model (e.g. llama3.2)"
            className="sm:col-span-3 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
          />
        )}

        <span className={`sm:col-span-2 text-[11px] flex items-center gap-1.5 ${connected ? 'text-emerald-300' : 'text-amber-300'}`}>
          <Plug className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{connected ? 'Online' : 'Offline'}</span>
        </span>
      </div>

      <p className="text-[11px] text-slate-400 px-1">{connStatus}</p>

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
              <p className="text-sm font-medium text-slate-200">Ask anything offline</p>
              <p>Example: &quot;Summarize my pending tasks&quot;, paste meeting notes to extract tasks, or paste code to debug.</p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-violet-600/20 border border-violet-400/25 text-white ml-6'
                    : 'bg-white/[0.04] border border-white/[0.08] text-slate-200 mr-6'
                }`}
              >
                <p>{m.content}</p>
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

        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}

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
                  : 'Ask your local AI...'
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
