import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Plus,
  Save,
  Copy,
  Check,
  ClipboardPaste,
  Pin,
  Trash2,
  Download,
  Search,
  WrapText,
  Bot,
  Send,
  Sliders,
  Sparkles,
  ArrowUp,
  ArrowDown,
  X,
  CheckSquare,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', ext: 'js' },
  { id: 'typescript', label: 'TypeScript', ext: 'ts' },
  { id: 'jsx', label: 'React JSX', ext: 'jsx' },
  { id: 'python', label: 'Python', ext: 'py' },
  { id: 'html', label: 'HTML', ext: 'html' },
  { id: 'css', label: 'CSS', ext: 'css' },
  { id: 'json', label: 'JSON', ext: 'json' },
  { id: 'sql', label: 'SQL', ext: 'sql' },
  { id: 'bash', label: 'Bash', ext: 'sh' },
  { id: 'powershell', label: 'PowerShell', ext: 'ps1' },
  { id: 'cpp', label: 'C / C++', ext: 'cpp' },
  { id: 'java', label: 'Java', ext: 'java' },
  { id: 'markdown', label: 'Markdown', ext: 'md' },
  { id: 'plaintext', label: 'Text', ext: 'txt' },
];

const API_PRESETS = [
  { label: 'FreeLLMAPI (127.0.0.1:31415)', name: 'FreeLLMAPI', type: 'openai-compatible', baseUrl: 'http://127.0.0.1:31415', model: 'auto' },
  { label: 'Gemini', name: 'Gemini Key', type: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.5-flash' },
  { label: 'Groq', name: 'Groq', type: 'openai-compatible', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { label: 'OpenRouter', name: 'OpenRouter', type: 'openai-compatible', baseUrl: 'https://openrouter.ai/api/v1', model: 'meta-llama/llama-3.3-70b-instruct:free' },
];

function renderInline(text) {
  return String(text || '')
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return <code key={i} className="px-1 py-0.5 rounded bg-white/10 text-cyan-200 font-mono text-[11px]">{part.slice(1, -1)}</code>;
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
}

function AiCodeBlock({ language, code, onCopy, onApply }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="my-2 rounded-xl overflow-hidden border border-white/10 bg-[#080d1d]">
      <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-white/[0.04] border-b border-white/[0.06]">
        <span className="text-[10px] font-mono uppercase text-cyan-300">{language || 'code'}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onApply(code)}
            className="px-2 py-0.5 rounded bg-violet-500/20 hover:bg-violet-500/35 text-[10px] font-medium text-violet-200 cursor-pointer"
          >
            Apply to Editor
          </button>
          <button
            type="button"
            onClick={async () => {
              await onCopy(code);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded glass-pill text-[10px] text-cyan-200 hover:text-white cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre className="p-2.5 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FormattedReply({ content, onCopy, onApply }) {
  const segments = [];
  const regex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let last = 0;
  let m;
  while ((m = regex.exec(content)) !== null) {
    if (m.index > last) segments.push({ type: 'text', value: content.slice(last, m.index) });
    segments.push({ type: 'code', language: m[1] || 'code', value: m[2].replace(/\n$/, '') });
    last = regex.lastIndex;
  }
  if (last < content.length) segments.push({ type: 'text', value: content.slice(last) });

  return (
    <div className="space-y-1">
      {segments.map((seg, i) =>
        seg.type === 'code' ? (
          <AiCodeBlock key={i} language={seg.language} code={seg.value} onCopy={onCopy} onApply={onApply} />
        ) : (
          <div key={i} className="space-y-0.5">
            {seg.value.split(/\r?\n/).map((line, j) => {
              const t = line.trim();
              if (!t) return <div key={j} className="h-1" />;
              return <p key={j} className="text-xs leading-relaxed text-slate-200">{renderInline(line)}</p>;
            })}
          </div>
        )
      )}
    </div>
  );
}

export function CodeEditorView() {
  const createTask = useAppStore((s) => s.createTask);
  const [snippets, setSnippets] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [title, setTitle] = useState('Untitled');
  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState('');
  const [pinned, setPinned] = useState(false);
  const [search, setSearch] = useState('');
  const [wordWrap, setWordWrap] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const autoNamedRef = useRef(true);

  // AI Drawer & API Modal
  const [aiOpen, setAiOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [profiles, setProfiles] = useState([]);
  const [fetchedModels, setFetchedModels] = useState([]);
  const [apiForm, setApiForm] = useState({
    name: 'FreeLLMAPI',
    type: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:31415',
    model: 'auto',
    apiKey: '',
  });
  const [apiStatus, setApiStatus] = useState('');
  const [messages, setMessages] = useState([]);
  const [aiInput, setAiInput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');

  const textareaRef = useRef(null);
  const gutterRef = useRef(null);

  useEffect(() => {
    window.osApi?.data?.listCodeSnippets?.().then((list = []) => {
      setSnippets(list);
      if (list.length > 0) selectSnippet(list[0]);
    }).catch(() => {});
    window.osApi?.ai?.listProfiles?.().then((list = []) => setProfiles(list)).catch(() => {});
  }, []);

  const detectCodeMeta = (raw) => {
    const text = String(raw || '').trim();
    if (!text) return null;

    let lang = 'plaintext';
    if (/^\s*<!doctype\s+html|<html[\s>]|<body[\s>]|<div[\s>]/i.test(text)) lang = 'html';
    else if (/^\s*[\[{]/.test(text) && (() => { try { JSON.parse(text); return true; } catch { return false; } })()) lang = 'json';
    else if (/\b(SELECT\s+.+\s+FROM|CREATE\s+TABLE|INSERT\s+INTO|UPDATE\s+\w+\s+SET)\b/i.test(text)) lang = 'sql';
    else if (/\b(public\s+class\s+|System\.out\.println)\b/.test(text)) lang = 'java';
    else if (/#include\s*<|std::|int\s+main\s*\(/.test(text)) lang = 'cpp';
    else if (/\b(def\s+\w+\s*\(|elif\s+|print\(|if\s+__name__\s*==)/.test(text)) lang = 'python';
    else if (/\b(Get-|Set-|Write-Output|\$env:)\b/.test(text)) lang = 'powershell';
    else if (/^#!\/bin\/(ba)?sh|\b(sudo\s+|apt-get|chmod\s+\+x)\b/m.test(text)) lang = 'bash';
    else if (/from\s+['"]react['"]|useState\(|className=|return\s*\(\s*</.test(text)) lang = 'jsx';
    else if (/\b(interface\s+\w+|type\s+\w+\s*=|:\s*(string|number|boolean)\b)/.test(text)) lang = 'typescript';
    else if (/\b(function\s+\w+|const\s+\w+\s*=|console\.log|module\.exports|=>)\b/.test(text)) lang = 'javascript';
    else if (/^[\s\S]*\{[^}]*[a-z-]+\s*:\s*[^;]+;[^}]*\}/m.test(text) && !/\b(function|const|let|var)\b/.test(text)) lang = 'css';
    else if (/^#{1,3}\s+.+/m.test(text)) lang = 'markdown';

    const ext = (LANGUAGES.find((l) => l.id === lang) || LANGUAGES[0]).ext;
    let baseName = '';

    if (lang === 'html') {
      const m = text.match(/<title>([^<]{1,40})<\/title>/i);
      baseName = m ? m[1].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'index';
    } else if (lang === 'json') {
      baseName = /"dependencies"|"scripts"/.test(text) ? 'package' : 'data';
    } else if (lang === 'sql') {
      const m = text.match(/(?:CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?|FROM|INTO)\s+[`"]?([a-zA-Z_][a-zA-Z0-9_]*)/i);
      baseName = m ? m[1] : 'query';
    } else if (lang === 'python') {
      const m = text.match(/(?:class|def)\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
      baseName = m ? m[1] : 'script';
    } else if (lang === 'java') {
      const m = text.match(/class\s+([A-Z][a-zA-Z0-9_]*)/);
      baseName = m ? m[1] : 'Main';
    } else if (lang === 'cpp') {
      baseName = 'main';
    } else if (lang === 'markdown') {
      const m = text.match(/^#{1,3}\s+(.{1,40})/m);
      baseName = m ? m[1].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'notes';
    } else if (lang === 'css') {
      baseName = 'styles';
    } else if (['javascript', 'typescript', 'jsx'].includes(lang)) {
      const m = text.match(/(?:export\s+default\s+)?(?:async\s+)?(?:function|class)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)|(?:const|let)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=/);
      baseName = (m && (m[1] || m[2])) || 'app';
    } else {
      const firstWord = text.split(/\s+/).find((w) => /^[a-zA-Z0-9_-]{3,24}$/.test(w));
      baseName = firstWord ? firstWord.toLowerCase() : 'snippet';
    }

    return {
      language: lang,
      title: `${baseName || 'snippet'}.${ext}`,
    };
  };

  const applyCodeUpdate = (nextCode) => {
    setCode(nextCode);
    setDirty(true);
    if (autoNamedRef.current || title === 'Untitled' || !title.trim()) {
      const detected = detectCodeMeta(nextCode);
      if (detected) {
        setLanguage(detected.language);
        setTitle(detected.title);
        autoNamedRef.current = true;
      }
    }
  };

  const selectSnippet = (item) => {
    autoNamedRef.current = false;
    setActiveId(item.id);
    setTitle(item.title);
    setLanguage(item.language || 'javascript');
    setCode(item.code || '');
    setPinned(Boolean(item.pinned));
    setDirty(false);
  };

  const startNewSnippet = () => {
    autoNamedRef.current = true;
    setActiveId(null);
    setTitle('Untitled');
    setLanguage('javascript');
    setCode('');
    setPinned(false);
    setDirty(false);
    setMessages([]);
    setAiInput('');
    setAiError('');
    textareaRef.current?.focus();
  };

  const handleSave = async () => {
    const cleanTitle = title.trim() || 'Untitled';
    try {
      const updated = activeId
        ? await window.osApi.data.updateCodeSnippet({ id: activeId, title: cleanTitle, language, code, pinned })
        : await window.osApi.data.createCodeSnippet({ title: cleanTitle, language, code, pinned });
      if (Array.isArray(updated)) {
        setSnippets(updated);
      }
      autoNamedRef.current = true;
      setActiveId(null);
      setTitle('Untitled');
      setLanguage('javascript');
      setCode('');
      setPinned(false);
      setDirty(false);
      setMessages([]);
      setAiInput('');
      setAiError('');
      setStatusMsg(`Saved "${cleanTitle}"! Ready for new code.`);
      textareaRef.current?.focus();
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const copyText = async (text) => {
    if (window.osApi?.system?.writeClipboard) await window.osApi.system.writeClipboard(text);
    else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
  };

  const handleCopy = async () => {
    await copyText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handlePaste = async () => {
    const clip = window.osApi?.system?.readClipboard
      ? await window.osApi.system.readClipboard()
      : await navigator.clipboard?.readText?.();
    if (!clip) return;
    const el = textareaRef.current;
    if (el) {
      const start = el.selectionStart ?? code.length;
      const end = el.selectionEnd ?? code.length;
      applyCodeUpdate(code.slice(0, start) + clip + code.slice(end));
    } else {
      applyCodeUpdate(code + clip);
    }
  };

  const handleTogglePin = async (id, e) => {
    e?.stopPropagation?.();
    const list = await window.osApi.data.togglePinCodeSnippet(id);
    setSnippets(list);
  };

  const handleDelete = async (id, e) => {
    e?.stopPropagation?.();
    const list = await window.osApi.data.deleteCodeSnippet(id);
    setSnippets(list);
    if (id === activeId) {
      if (list.length > 0) selectSnippet(list[0]);
      else startNewSnippet();
    }
  };

  const handleDownloadFile = () => {
    const langObj = LANGUAGES.find((l) => l.id === language) || LANGUAGES[0];
    const safeName = (title.trim() || 'snippet').replace(/[^a-z0-9._-]+/gi, '-').toLowerCase();
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.${langObj.ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSave();
      return;
    }
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const lineStart = code.lastIndexOf('\n', start - 1) + 1;
        const match = code.slice(lineStart, end).match(/^( {1,2}|\t)/);
        if (match) {
          const len = match[0].length;
          setCode(code.slice(0, lineStart) + code.slice(lineStart + len));
          setDirty(true);
          window.requestAnimationFrame(() => el.setSelectionRange(Math.max(lineStart, start - len), Math.max(lineStart, start - len)));
        }
        return;
      }
      setCode(`${code.slice(0, start)}  ${code.slice(end)}`);
      setDirty(true);
      window.requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2));
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = code.lastIndexOf('\n', start - 1) + 1;
      const before = code.slice(lineStart, start);
      const indent = (before.match(/^\s*/) || [''])[0];
      const openChar = before.trimEnd().slice(-1);
      const nextChar = code[end];
      const extra = ['{', '[', '(', ':'].includes(openChar) ? '  ' : '';
      const pair = (openChar === '{' && nextChar === '}') || (openChar === '[' && nextChar === ']') || (openChar === '(' && nextChar === ')');
      const inserted = pair ? `\n${indent}${extra}\n${indent}` : `\n${indent}${extra}`;
      const offset = `\n${indent}${extra}`.length;
      setCode(`${code.slice(0, start)}${inserted}${code.slice(end)}`);
      setDirty(true);
      window.requestAnimationFrame(() => el.setSelectionRange(start + offset, start + offset));
    }
  };

  const sendAiPrompt = async (promptText) => {
    const prompt = String(promptText || '').trim();
    if (!prompt || aiBusy) return;
    if (!window.osApi?.ai?.chat) {
      setAiError('Restart Electron app to enable AI.');
      return;
    }
    setAiOpen(true);
    setAiError('');
    setAiBusy(true);
    const nextHistory = [...messages, { role: 'user', content: prompt }];
    setMessages(nextHistory);
    setAiInput('');

    try {
      const res = await window.osApi.ai.chat({
        messages: [
          { role: 'system', content: 'You are a concise coding & productivity assistant. Return clean code blocks when fixing or writing code.' },
          ...nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        ],
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res?.reply || '',
          meta: { usedProfileName: res?.usedProfileName, usedModel: res?.usedModel, failoverLog: res?.failoverLog },
        },
      ]);
    } catch (err) {
      setAiError(err?.message || 'API failed');
    } finally {
      setAiBusy(false);
    }
  };

  const handleFixCurrentCode = () => {
    if (!code.trim()) {
      setAiOpen(true);
      return;
    }
    sendAiPrompt(`Fix bugs & improve this ${language} code:\n\`\`\`${language}\n${code}\n\`\`\``);
  };

  const addReplyAsTasks = async (content) => {
    const lines = String(content || '')
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•\d.)\s\[\]xX]+/, '').trim())
      .filter((l) => l.length > 3)
      .slice(0, 6);
    for (const t of lines) await createTask({ title: t.slice(0, 250), priority: 'medium', category: 'AI' });
    setStatusMsg(`Added ${lines.length} tasks`);
  };

  const filteredSnippets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter((s) => s.title.toLowerCase().includes(q) || s.language.toLowerCase().includes(q));
  }, [snippets, search]);

  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code]);
  const lineNumbers = useMemo(() => Array.from({ length: lineCount }, (_, i) => i + 1).join('\n'), [lineCount]);

  return (
    <div className="h-[calc(100vh-148px)] sm:h-[calc(100vh-120px)] lg:h-full flex flex-col gap-2.5 overflow-hidden">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold text-white flex items-center gap-2">
          <Code2 className="w-5 h-5 text-cyan-400" />
          <span>Code &amp; AI</span>
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {!aiOpen && (
            <button
              type="button"
              onClick={startNewSnippet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAiOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-xs font-semibold text-white cursor-pointer"
          >
            {aiOpen ? <Code2 className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
            <span>{aiOpen ? 'Editor' : 'AI Chat'}</span>
          </button>
          <button
            type="button"
            onClick={() => setApiModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs text-cyan-200 hover:text-white cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>APIs ({profiles.filter((p) => p.enabled).length})</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-2.5 overflow-hidden">
        {/* Saved Files */}
        <aside className="lg:col-span-3 xl:col-span-2 glass-card rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2 max-h-[115px] sm:max-h-[140px] lg:max-h-none lg:h-full min-h-0 shrink-0 overflow-hidden">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-xl bg-white/[0.04] border border-white/10 pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5">
            {filteredSnippets.map((item) => (
              <div
                key={item.id}
                onClick={() => selectSnippet(item)}
                className={`rounded-xl px-2.5 py-2 cursor-pointer border flex items-center justify-between gap-1 ${
                  item.id === activeId ? 'bg-cyan-500/15 border-cyan-400/40' : 'bg-white/[0.02] border-white/[0.05] hover:bg-white/[0.05]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{item.title}</p>
                  <span className="text-[10px] text-cyan-300 uppercase">{item.language}</span>
                </div>
                <div className="flex items-center shrink-0">
                  <button type="button" onClick={(e) => handleTogglePin(item.id, e)} className={`p-1 cursor-pointer ${item.pinned ? 'text-amber-300' : 'text-slate-500'}`}>
                    <Pin className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={(e) => handleDelete(item.id, e)} className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Code Editor OR AI Chat in the same full space */}
        {!aiOpen ? (
          <section className="lg:col-span-9 xl:col-span-10 flex-1 min-h-0 glass-card rounded-2xl p-3 sm:p-3.5 flex flex-col gap-2 overflow-hidden">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  autoNamedRef.current = false;
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                className="w-full sm:w-auto sm:flex-1 min-w-0 rounded-xl bg-white/[0.05] border border-white/10 px-3 py-1.5 text-xs font-medium text-white focus:outline-none"
              />
              <select
                value={language}
                onChange={(e) => { setLanguage(e.target.value); setDirty(true); }}
                className="rounded-xl bg-[#0d1428] border border-white/10 px-2.5 py-1.5 text-xs text-cyan-200 cursor-pointer"
              >
                {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
              <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-pill text-xs text-cyan-200 cursor-pointer">
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button type="button" onClick={handlePaste} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-pill text-xs text-indigo-200 cursor-pointer">
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste</span>
              </button>
              <button type="button" onClick={handleFixCurrentCode} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-pill text-xs text-violet-200 hover:text-white cursor-pointer" title="Send code to AI">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Fix</span>
              </button>
              <button type="button" onClick={() => setWordWrap((w) => !w)} className={`p-1.5 rounded-xl glass-pill cursor-pointer ${wordWrap ? 'text-white' : 'text-slate-500'}`} title="Toggle Wrap">
                <WrapText className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={handleDownloadFile} className="p-1.5 rounded-xl glass-pill text-slate-300 hover:text-white cursor-pointer" title="Export File">
                <Download className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={handleSave} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer">
                <Save className="w-3.5 h-3.5" />
                <span>{dirty ? 'Save*' : 'Save'}</span>
              </button>
            </div>

            <div className="relative flex-1 min-h-0 flex rounded-xl overflow-hidden border border-white/10 bg-[#080d1d]/90 font-mono text-xs leading-6">
              <pre ref={gutterRef} aria-hidden="true" className="select-none py-3 px-2.5 text-right text-slate-500 bg-white/[0.02] border-r border-white/[0.06] overflow-hidden min-w-[2.4rem]">
                {lineNumbers}
              </pre>
              <textarea
                ref={textareaRef}
                value={code}
                onChange={(e) => applyCodeUpdate(e.target.value)}
                onKeyDown={handleKeyDown}
                onScroll={(e) => { if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop; }}
                spellCheck={false}
                wrap={wordWrap ? 'soft' : 'off'}
                placeholder="// Write or paste code... (Ctrl+S save, Auto-indent active)"
                className="flex-1 w-full h-full min-h-0 py-3 px-2.5 sm:px-3 bg-transparent text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none overflow-auto"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{lineCount} lines · {code.length} chars</span>
              {statusMsg && <span className="text-cyan-300">{statusMsg}</span>}
            </div>
          </section>
        ) : (
          <section className="lg:col-span-9 xl:col-span-10 flex-1 min-h-0 glass-card rounded-2xl p-3 sm:p-4 flex flex-col gap-3 overflow-hidden border border-violet-400/25">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-violet-400" />
                <span>AI Chat</span>
              </span>
              {messages.length > 0 && (
                <button type="button" onClick={() => setMessages([])} className="text-[11px] text-slate-400 hover:text-white cursor-pointer">
                  Clear
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
              {messages.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-400">
                  Ask anything or use <strong>Fix</strong> in the Editor.
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-3 text-xs ${
                      m.role === 'user' ? 'bg-violet-600/20 text-white ml-6 whitespace-pre-wrap' : 'bg-white/[0.04] text-slate-200 mr-6'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      <FormattedReply
                        content={m.content}
                        onCopy={copyText}
                        onApply={(newCode) => {
                          setCode(newCode);
                          setDirty(true);
                          setAiOpen(false);
                          setStatusMsg('Applied AI code');
                        }}
                      />
                    ) : (
                      <p>{m.content}</p>
                    )}
                    {m.meta?.usedProfileName && (
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-cyan-300/80">
                        <span>{m.meta.usedProfileName} ({m.meta.usedModel})</span>
                        <button type="button" onClick={() => addReplyAsTasks(m.content)} className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer">
                          <CheckSquare className="w-3 h-3" />
                          <span>+Tasks</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {aiError && <p className="text-[11px] text-rose-300">{aiError}</p>}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendAiPrompt(aiInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Ask AI..."
                className="flex-1 rounded-xl bg-white/[0.05] border border-white/10 px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={aiBusy || !aiInput.trim()}
                className="px-4 rounded-xl bg-violet-600 text-xs font-semibold text-white disabled:opacity-45 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Compact API Failover Modal */}
      {apiModalOpen && (
        <div onClick={() => setApiModalOpen(false)} className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="glass-card rounded-2xl p-5 max-w-lg w-full space-y-3.5 border border-violet-400/25 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">AI APIs &amp; Auto-Failover</h3>
              <button type="button" onClick={() => setApiModalOpen(false)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {API_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setFetchedModels([]);
                    setApiForm((f) => ({ ...f, name: p.name, type: p.type, baseUrl: p.baseUrl, model: p.model }));
                  }}
                  className="px-2.5 py-1 rounded-lg glass-pill text-[11px] text-cyan-200 hover:text-white cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const list = await window.osApi.ai.saveProfile(apiForm);
                setProfiles(list);
                setApiForm((f) => ({ ...f, apiKey: '' }));
                setApiStatus('API added');
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            >
              <input type="text" value={apiForm.name} onChange={(e) => setApiForm((f) => ({ ...f, name: e.target.value }))} placeholder="Name" className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white" />
              <select value={apiForm.type} onChange={(e) => setApiForm((f) => ({ ...f, type: e.target.value }))} className="rounded-xl bg-[#0d1428] border border-white/10 px-3 py-2 text-xs text-white">
                <option value="openai-compatible">Gateway / OpenAI</option>
                <option value="gemini">Gemini API</option>
              </select>
              <input type="text" value={apiForm.baseUrl} onChange={(e) => setApiForm((f) => ({ ...f, baseUrl: e.target.value }))} placeholder="Endpoint URL" className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white sm:col-span-2" />
              {fetchedModels.length > 0 ? (
                <select value={apiForm.model} onChange={(e) => setApiForm((f) => ({ ...f, model: e.target.value }))} className="rounded-xl bg-[#0d1428] border border-white/10 px-3 py-2 text-xs text-cyan-200">
                  {fetchedModels.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              ) : (
                <input type="text" value={apiForm.model} onChange={(e) => setApiForm((f) => ({ ...f, model: e.target.value }))} placeholder="Model" className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white" />
              )}
              <button
                type="button"
                onClick={async () => {
                  const res = await window.osApi.ai.fetchModels(apiForm);
                  if (res?.ok && res.models?.length) {
                    setFetchedModels(res.models);
                    setApiForm((f) => ({ ...f, model: res.models[0] }));
                    setApiStatus(`Loaded ${res.models.length} models`);
                  } else setApiStatus(res?.error || 'No models found');
                }}
                className="rounded-xl glass-pill px-3 py-2 text-xs text-cyan-200 cursor-pointer"
              >
                Fetch Models
              </button>
              <input type="password" value={apiForm.apiKey} onChange={(e) => setApiForm((f) => ({ ...f, apiKey: e.target.value }))} placeholder="API Key" className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white" />
              <button type="submit" className="rounded-xl bg-emerald-600/85 text-xs font-semibold text-white py-2 cursor-pointer">
                Add API
              </button>
            </form>

            {apiStatus && <p className="text-[11px] text-emerald-300">{apiStatus}</p>}

            <div className="space-y-1.5">
              {profiles.map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">#{idx + 1} {p.name} ({p.model})</p>
                    <p className="text-[10px] text-slate-400 truncate">{p.baseUrl}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={async () => setProfiles(await window.osApi.ai.saveProfile({ id: p.id, enabled: !p.enabled }))} className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${p.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400'}`}>
                      {p.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button type="button" onClick={async () => setApiStatus((await window.osApi.ai.testProfile(p))?.message || '')} className="px-2 py-0.5 rounded glass-pill text-[10px] text-cyan-200 cursor-pointer">
                      Test
                    </button>
                    <button type="button" onClick={async () => setProfiles(await window.osApi.ai.moveProfile(p.id, 'up'))} className="p-1 text-slate-300 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                    <button type="button" onClick={async () => setProfiles(await window.osApi.ai.moveProfile(p.id, 'down'))} className="p-1 text-slate-300 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                    <button type="button" onClick={async () => setProfiles(await window.osApi.ai.deleteProfile(p.id))} className="p-1 text-rose-400 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
