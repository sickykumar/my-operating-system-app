const KEYWORD_TAGS = [
  'react', 'electron', 'sqlite', 'api', 'design', 'ui', 'ux', 'bug', 'fix',
  'meeting', 'idea', 'project', 'security', 'auth', 'deploy', 'database',
  'performance', 'test', 'work', 'personal', 'finance', 'health', 'study',
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'about',
  'have', 'will', 'need', 'want', 'make', 'today', 'tomorrow', 'note', 'task',
  'remind', 'remember', 'idea', 'please', 'should', 'could',
]);

export function parseSmartCapture(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return null;

  let text = raw;
  let detectedType = null;
  let priority = 'medium';
  let dueLabel = 'Today';
  let remindAt = 'Today, 5:00 PM';

  // Extract #hashtags
  const hashtagMatches = [...text.matchAll(/#([a-zA-Z0-9_-]+)/g)].map((m) => m[1].toLowerCase());
  text = text.replace(/#[a-zA-Z0-9_-]+/g, '').trim();

  // Detect intent prefixes
  if (/^(remind(\s+me)?|reminder)\b[:\s-]*/i.test(text)) {
    detectedType = 'reminder';
    text = text.replace(/^(remind(\s+me)?|reminder)\b[:\s-]*/i, '').trim();
  } else if (/^(note)\b[:\s-]*/i.test(text)) {
    detectedType = 'note';
    text = text.replace(/^(note)\b[:\s-]*/i, '').trim();
  } else if (/^(idea)\b[:\s-]*/i.test(text)) {
    detectedType = 'idea';
    text = text.replace(/^(idea)\b[:\s-]*/i, '').trim();
  } else if (/^(task|todo)\b[:\s-]*/i.test(text)) {
    detectedType = 'task';
    text = text.replace(/^(task|todo)\b[:\s-]*/i, '').trim();
  }

  // Detect priority markers
  if (/\b(urgent|asap|critical|high)\b|!high/i.test(text)) {
    priority = 'high';
    text = text.replace(/!high/gi, '').trim();
  } else if (/\b(low|later|someday)\b|!low/i.test(text)) {
    priority = 'low';
    text = text.replace(/!low/gi, '').trim();
  }

  // Detect date / time cues
  const timeMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  if (/\btomorrow\b/i.test(text)) {
    dueLabel = 'Tomorrow';
    remindAt = timeMatch ? `Tomorrow, ${timeMatch[1].toUpperCase()}` : 'Tomorrow, 9:00 AM';
  } else if (/\btoday\b/i.test(text)) {
    dueLabel = 'Today';
    remindAt = timeMatch ? `Today, ${timeMatch[1].toUpperCase()}` : 'Today, 5:00 PM';
  } else if (timeMatch) {
    remindAt = `Today, ${timeMatch[1].toUpperCase()}`;
  }

  return {
    cleanText: text || raw,
    detectedType,
    priority,
    dueLabel,
    remindAt,
    tags: hashtagMatches,
  };
}

export function suggestTags(text) {
  const lower = String(text || '').toLowerCase();
  if (!lower.trim()) return [];
  const found = new Set();
  for (const kw of KEYWORD_TAGS) {
    if (new RegExp(`\\b${kw}\\b`, 'i').test(lower)) {
      found.add(kw);
    }
  }
  return Array.from(found).slice(0, 5);
}

export function findRelatedMemories(queryText, memories = [], notes = []) {
  const tokens = String(queryText || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  if (tokens.length === 0) return [];

  const pool = [
    ...memories.filter((m) => !m.archived).map((m) => ({ ...m, kind: 'Memory' })),
    ...notes.filter((n) => !n.archived).map((n) => ({ ...n, kind: 'Note' })),
  ];

  const scored = pool
    .map((item) => {
      const hay = `${item.title} ${item.content} ${item.tags || ''}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((s) => s.item);
}

export function getSmartDailyBriefing(tasks = [], reminders = []) {
  const pending = tasks.filter((t) => !t.completed);
  const rank = { high: 0, medium: 1, low: 2 };
  const topTasks = [...pending]
    .sort((a, b) => (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1))
    .slice(0, 3);

  return {
    pendingCount: pending.length,
    highPriorityCount: pending.filter((t) => t.priority === 'high').length,
    upcomingRemindersCount: reminders.length,
    topTasks,
  };
}
