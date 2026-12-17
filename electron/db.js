const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const aiGateway = require('./aiGateway');
const { app } = require('electron');
const Database = require('better-sqlite3');

let db = null;
let dbPath = null;
const uuid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

const DEFAULT_MEMORY_CATEGORIES = ['Knowledge', 'Idea', 'Decision', 'Meeting', 'Technical', 'Reference'];

function normalizeDueAt(value) {
  if (!value) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T09:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function getNextDueAt(dueAt, recurring, completedAt) {
  const current = new Date(dueAt || completedAt);
  if (Number.isNaN(current.getTime())) return null;
  const now = new Date(completedAt);
  const monthlyDay = current.getDate();
  const advance = (date) => {
    if (recurring === 'daily') date.setDate(date.getDate() + 1);
    else if (recurring === 'weekly') date.setDate(date.getDate() + 7);
    else if (recurring === 'monthly') {
      const month = date.getMonth() + 1;
      const year = date.getFullYear() + Math.floor(month / 12);
      const nextMonth = month % 12;
      const day = Math.min(monthlyDay, new Date(year, nextMonth + 1, 0).getDate());
      date.setDate(1);
      date.setFullYear(year, nextMonth, day);
    }
  };
  advance(current);
  while (current <= now) advance(current);
  return current.toISOString();
}

function initDatabase(customPath = null) {
  if (db) return db;

  dbPath = customPath || path.join(app.getPath('userData'), 'operating-system.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  runMigrations(db);
  runAutoBackupIfNeeded(db);
  return db;
}

function runMigrations(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const currentVersion =
    database.prepare('SELECT MAX(version) AS v FROM schema_migrations').get()?.v || 0;

  if (currentVersion < 3) {
    const migrateToV3 = database.transaction(() => {
      // Check if legacy Phase 1/2 integer-ID tables exist and preserve their rows
      const tasksInfo = database.prepare('PRAGMA table_info(tasks)').all();
      const hasLegacyIntTasks = tasksInfo.some((c) => c.name === 'id' && /INT/i.test(c.type));

      let legacy = { tasks: [], projects: [], memories: [], reminders: [], vault_items: [] };
      if (hasLegacyIntTasks) {
        try {
          legacy.projects = database.prepare('SELECT * FROM projects').all();
          legacy.tasks = database.prepare('SELECT * FROM tasks').all();
          legacy.memories = database.prepare('SELECT * FROM memories').all();
          legacy.reminders = database.prepare('SELECT * FROM reminders').all();
          legacy.vault_items = database.prepare('SELECT * FROM vault_items').all();
        } catch {
          // Ignore partial legacy tables
        }
        database.pragma('foreign_keys = OFF');
        database.exec(`
          DROP TABLE IF EXISTS tasks;
          DROP TABLE IF EXISTS memories;
          DROP TABLE IF EXISTS reminders;
          DROP TABLE IF EXISTS vault_items;
          DROP TABLE IF EXISTS projects;
        `);
        database.pragma('foreign_keys = ON');
      }

      database.exec(`
        CREATE TABLE IF NOT EXISTS projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Personal',
          description TEXT DEFAULT '',
          progress INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'active',
          accent TEXT NOT NULL DEFAULT 'blue',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          completed INTEGER NOT NULL DEFAULT 0,
          due_label TEXT NOT NULL DEFAULT 'Today',
          category TEXT NOT NULL DEFAULT 'Work',
          priority TEXT NOT NULL DEFAULT 'medium',
          recurring TEXT DEFAULT NULL,
          project_id TEXT DEFAULT NULL REFERENCES projects(id) ON DELETE SET NULL,
          completed_at TEXT DEFAULT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS memories (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Knowledge',
          tags TEXT NOT NULL DEFAULT '',
          pinned INTEGER NOT NULL DEFAULT 0,
          archived INTEGER NOT NULL DEFAULT 0,
          project_id TEXT DEFAULT NULL REFERENCES projects(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Note',
          tags TEXT NOT NULL DEFAULT '',
          pinned INTEGER NOT NULL DEFAULT 0,
          archived INTEGER NOT NULL DEFAULT 0,
          project_id TEXT DEFAULT NULL REFERENCES projects(id) ON DELETE SET NULL,
          memory_id TEXT DEFAULT NULL REFERENCES memories(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS tags (
          id TEXT PRIMARY KEY,
          name TEXT UNIQUE NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS reminders (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          remind_at TEXT NOT NULL,
          due_date TEXT DEFAULT NULL,
          recurring TEXT DEFAULT NULL,
          completed INTEGER NOT NULL DEFAULT 0,
          notified INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS events (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          event_date TEXT NOT NULL,
          description TEXT DEFAULT '',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS attachments (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          file_path TEXT NOT NULL,
          mime_type TEXT DEFAULT '',
          project_id TEXT DEFAULT NULL REFERENCES projects(id) ON DELETE SET NULL,
          note_id TEXT DEFAULT NULL REFERENCES notes(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS bookmarks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          url TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Resource',
          description TEXT DEFAULT '',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS vault_items (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          item_type TEXT NOT NULL DEFAULT 'link',
          url_or_path TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Resource',
          description TEXT DEFAULT '',
          project_id TEXT DEFAULT NULL REFERENCES projects(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS activity_logs (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          action TEXT NOT NULL,
          summary TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
          entity_id UNINDEXED,
          entity_type UNINDEXED,
          title,
          content,
          tags,
          category
        );

        CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed);
        CREATE INDEX IF NOT EXISTS idx_memories_filter ON memories(archived, pinned, category);
        CREATE INDEX IF NOT EXISTS idx_notes_filter ON notes(archived, pinned, category);
        CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);
      `);

      // Re-insert preserved legacy rows with fresh UUIDs
      const projectMap = new Map();
      const insProj = database.prepare(
        'INSERT INTO projects (id, name, category, description, progress, status, accent, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const p of legacy.projects) {
        const newId = uuid();
        projectMap.set(p.id, newId);
        insProj.run(newId, p.name, p.category || 'Personal', p.description || '', p.progress || 0, p.status || 'active', p.accent || 'blue', p.updated_at || nowIso(), p.updated_at || nowIso());
      }

      const insTask = database.prepare(
        'INSERT INTO tasks (id, title, completed, due_label, category, priority, recurring, project_id, completed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const t of legacy.tasks) {
        insTask.run(uuid(), t.title, t.completed ? 1 : 0, t.due_label || 'Today', t.category || 'Work', t.priority || 'medium', t.recurring || null, projectMap.get(t.project_id) || null, t.completed_at || null, t.created_at || nowIso(), nowIso());
      }

      const insMem = database.prepare(
        'INSERT INTO memories (id, title, content, category, tags, pinned, archived, project_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)'
      );
      for (const m of legacy.memories) {
        const mid = uuid();
        insMem.run(mid, m.title, m.content, m.category || 'Knowledge', m.tags || '', m.pinned ? 1 : 0, projectMap.get(m.project_id) || null, m.created_at || nowIso(), m.updated_at || nowIso());
      }

      const insRem = database.prepare(
        'INSERT INTO reminders (id, title, remind_at, due_date, recurring, completed, notified, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const r of legacy.reminders) {
        insRem.run(uuid(), r.title, r.remind_at || 'Today', r.due_date || null, r.recurring || null, r.completed ? 1 : 0, r.notified ? 1 : 0, r.created_at || nowIso(), nowIso());
      }

      const insVault = database.prepare(
        'INSERT INTO vault_items (id, title, item_type, url_or_path, category, description, project_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const v of legacy.vault_items) {
        insVault.run(uuid(), v.title, v.item_type || 'link', v.url_or_path || '', v.category || 'Resource', v.description || '', projectMap.get(v.project_id) || null, v.created_at || nowIso(), nowIso());
      }

      database.prepare('INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (3, ?)').run(nowIso());
    });

    migrateToV3();
    rebuildFtsIndex(database);
  }

  if (currentVersion < 4) {
    const migrateToV4 = database.transaction(() => {
      const addColumnIfMissing = (table, column, definition) => {
        const columns = database.prepare(`PRAGMA table_info(${table})`).all();
        if (!columns.some((entry) => entry.name === column)) {
          database.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
        }
      };

      addColumnIfMissing('tasks', 'due_at', 'due_at TEXT DEFAULT NULL');
      addColumnIfMissing('reminders', 'due_at', 'due_at TEXT DEFAULT NULL');
      addColumnIfMissing('reminders', 'notified_at', 'notified_at TEXT DEFAULT NULL');
      database.exec(`
        CREATE TABLE IF NOT EXISTS focus_sessions (
          id TEXT PRIMARY KEY,
          task_id TEXT DEFAULT NULL,
          duration_minutes INTEGER NOT NULL,
          started_at TEXT NOT NULL,
          completed_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(completed, due_at, notified_at);
        CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_at);
        CREATE INDEX IF NOT EXISTS idx_focus_completed ON focus_sessions(completed_at DESC);
      `);
      database.prepare('INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (4, ?)').run(nowIso());
    });
    migrateToV4();
  }

  if (currentVersion < 5) {
    const migrateToV5 = database.transaction(() => {
      database.exec(`
        CREATE TABLE IF NOT EXISTS vault_secrets (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          provider TEXT NOT NULL DEFAULT '',
          secret_ciphertext BLOB NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS website_usage (
          vault_item_id TEXT PRIMARY KEY REFERENCES vault_items(id) ON DELETE CASCADE,
          launch_count INTEGER NOT NULL DEFAULT 0,
          last_opened_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS notification_history (
          id TEXT PRIMARY KEY,
          notification_type TEXT NOT NULL,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          created_at TEXT NOT NULL,
          read_at TEXT DEFAULT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_notification_history_created
          ON notification_history(created_at DESC);
      `);
      database.prepare('INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (5, ?)').run(nowIso());
    });
    migrateToV5();
  }

  if (currentVersion < 6) {
    const migrateToV6 = database.transaction(() => {
      database.exec(`
        CREATE TABLE IF NOT EXISTS code_snippets (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          language TEXT NOT NULL DEFAULT 'javascript',
          code TEXT NOT NULL DEFAULT '',
          pinned INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_code_snippets_updated
          ON code_snippets(pinned DESC, updated_at DESC);
      `);
      database.prepare('INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (6, ?)').run(nowIso());
    });
    migrateToV6();
  }

  if (currentVersion < 7) {
    const migrateToV7 = database.transaction(() => {
      database.exec(`
        CREATE TABLE IF NOT EXISTS vault_archives (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          format TEXT NOT NULL DEFAULT 'zip',
          file_count INTEGER NOT NULL DEFAULT 0,
          skipped_count INTEGER NOT NULL DEFAULT 0,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          encrypted INTEGER NOT NULL DEFAULT 0,
          archive_path TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_vault_archives_created
          ON vault_archives(created_at DESC);
      `);
      database.prepare('INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (7, ?)').run(nowIso());
    });
    migrateToV7();
  }

  if (currentVersion < 8) {
    const migrateToV8 = database.transaction(() => {
      database.exec(`
        CREATE TABLE IF NOT EXISTS screen_time_daily (
          date TEXT NOT NULL,
          app_name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Other',
          seconds INTEGER NOT NULL DEFAULT 0,
          last_title TEXT NOT NULL DEFAULT '',
          updated_at TEXT NOT NULL,
          PRIMARY KEY (date, app_name)
        );
        CREATE INDEX IF NOT EXISTS idx_screen_time_date
          ON screen_time_daily(date DESC, seconds DESC);
      `);
      database.prepare('INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (8, ?)').run(nowIso());
    });
    migrateToV8();
  }

  // Ensure default memory categories exist
  const catRow = database.prepare("SELECT value FROM settings WHERE key = 'memory_categories'").get();
  if (!catRow) {
    database
      .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('memory_categories', ?)")
      .run(JSON.stringify(DEFAULT_MEMORY_CATEGORIES));
  }
}

function rebuildFtsIndex(database) {
  database.exec('DELETE FROM knowledge_fts;');
  const insFts = database.prepare(
    'INSERT INTO knowledge_fts (entity_id, entity_type, title, content, tags, category) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const m of database.prepare('SELECT id, title, content, tags, category FROM memories').all()) {
    insFts.run(m.id, 'memory', m.title, m.content, m.tags || '', m.category || 'Knowledge');
  }
  for (const n of database.prepare('SELECT id, title, content, tags, category FROM notes').all()) {
    insFts.run(n.id, 'note', n.title, n.content, n.tags || '', n.category || 'Note');
  }
}

function syncFtsEntry(database, entityId, entityType, title, content, tags, category) {
  database.prepare('DELETE FROM knowledge_fts WHERE entity_id = ?').run(entityId);
  database
    .prepare('INSERT INTO knowledge_fts (entity_id, entity_type, title, content, tags, category) VALUES (?, ?, ?, ?, ?, ?)')
    .run(entityId, entityType, title, content, tags || '', category || '');
}

function syncTagsTable(database, tagsCsv) {
  const parts = String(tagsCsv || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const stmt = database.prepare('INSERT OR IGNORE INTO tags (id, name, created_at) VALUES (?, ?, ?)');
  for (const tag of parts) {
    stmt.run(uuid(), tag, nowIso());
  }
}

function logActivity(database, entityType, entityId, action, summary) {
  database
    .prepare('INSERT INTO activity_logs (id, entity_type, entity_id, action, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uuid(), entityType, entityId, action, summary, nowIso());
}

function getSettingJson(database, key, fallback) {
  const row = database.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return fallback;
  }
}

function runAutoBackupIfNeeded(database) {
  const row = database.prepare("SELECT value FROM settings WHERE key = 'last_auto_backup'").get();
  const last = row ? new Date(row.value).getTime() : 0;
  if (Date.now() - last > 24 * 60 * 60 * 1000) {
    backupDatabase('auto')
      .then(() => {
        database
          .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_auto_backup', ?)")
          .run(nowIso());
      })
      .catch((error) => {
        console.error('Automatic database backup failed:', error);
      });
  }
}

function getDashboardData() {
  const database = initDatabase();
  const tasks = database.prepare('SELECT * FROM tasks ORDER BY completed ASC, created_at DESC LIMIT 120').all();
  const projects = database.prepare('SELECT * FROM projects ORDER BY updated_at DESC LIMIT 60').all();
  const memories = database.prepare('SELECT * FROM memories ORDER BY pinned DESC, updated_at DESC LIMIT 200').all();
  const notes = database.prepare('SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC LIMIT 200').all();
  const reminders = database.prepare('SELECT * FROM reminders WHERE completed = 0 ORDER BY created_at DESC LIMIT 60').all();
  const vaultItems = database.prepare(`
    SELECT v.*, COALESCE(u.launch_count, 0) AS launch_count, u.last_opened_at
    FROM vault_items v
    LEFT JOIN website_usage u ON u.vault_item_id = v.id
    ORDER BY COALESCE(u.launch_count, 0) DESC, v.created_at DESC
    LIMIT 10000
  `).all();
  const tags = database.prepare('SELECT name FROM tags ORDER BY name ASC LIMIT 100').all().map((t) => t.name);
  const memoryCategories = getSettingJson(database, 'memory_categories', DEFAULT_MEMORY_CATEGORIES);
  const recentSearches = getSettingJson(database, 'recent_memory_searches', []);

  return {
    tasks,
    projects,
    memories,
    notes,
    reminders,
    vaultItems,
    tags,
    memoryCategories,
    recentSearches,
    counts: {
      pendingTasks: database.prepare('SELECT COUNT(*) AS c FROM tasks WHERE completed = 0').get().c,
      completedTasks: database.prepare('SELECT COUNT(*) AS c FROM tasks WHERE completed = 1').get().c,
      activeProjects: database.prepare("SELECT COUNT(*) AS c FROM projects WHERE status = 'active'").get().c,
      memories: database.prepare('SELECT COUNT(*) AS c FROM memories WHERE archived = 0').get().c,
      notes: database.prepare('SELECT COUNT(*) AS c FROM notes WHERE archived = 0').get().c,
      reminders: database.prepare('SELECT COUNT(*) AS c FROM reminders WHERE completed = 0').get().c,
      vault: database.prepare('SELECT COUNT(*) AS c FROM vault_items').get().c,
    },
  };
}

function getCalendarItems(startDate, endDate) {
  const database = initDatabase();
  return {
    tasks: database.prepare("SELECT id, title, due_at, due_label, priority, completed FROM tasks WHERE due_at IS NOT NULL AND date(due_at, 'localtime') BETWEEN ? AND ? ORDER BY due_at")
      .all(startDate, endDate),
    reminders: database.prepare("SELECT id, title, due_at, remind_at, recurring, completed FROM reminders WHERE due_at IS NOT NULL AND date(due_at, 'localtime') BETWEEN ? AND ? ORDER BY due_at")
      .all(startDate, endDate),
    events: database.prepare("SELECT id, title, event_date, description FROM events WHERE substr(event_date, 1, 10) BETWEEN ? AND ? ORDER BY event_date")
      .all(startDate, endDate),
  };
}

function getDueReminders() {
  const database = initDatabase();
  return database.transaction(() => {
    const due = database.prepare("SELECT id, title FROM reminders WHERE completed = 0 AND due_at IS NOT NULL AND due_at <= ? AND notified_at IS NULL ORDER BY due_at")
      .all(nowIso());
    if (due.length) {
      const markNotified = database.prepare('UPDATE reminders SET notified_at = ?, notified = 1 WHERE id = ? AND notified_at IS NULL');
      const ts = nowIso();
      due.forEach((reminder) => markNotified.run(ts, reminder.id));
    }
    return due;
  })();
}

function getDesktopSettings() {
  const database = initDatabase();
  return {
    minimizeToTray: getSettingJson(database, 'minimize_to_tray', false),
    notificationsPaused: getSettingJson(database, 'notifications_paused', false),
  };
}

function saveDesktopSettings(settings) {
  const database = initDatabase();
  database.transaction(() => {
    if (typeof settings.minimizeToTray === 'boolean') {
      database.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
        .run('minimize_to_tray', JSON.stringify(settings.minimizeToTray));
    }
    if (typeof settings.notificationsPaused === 'boolean') {
      database.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
        .run('notifications_paused', JSON.stringify(settings.notificationsPaused));
    }
  })();
  return getDesktopSettings();
}

function getWellnessSettings() {
  const saved = getSettingJson(initDatabase(), 'wellness_reminder_settings', {});
  return {
    enabled: typeof saved.enabled === 'boolean' ? saved.enabled : true,
    audible: typeof saved.audible === 'boolean' ? saved.audible : true,
    breakMinutes: Number.isInteger(saved.breakMinutes) ? saved.breakMinutes : 50,
    waterMinutes: Number.isInteger(saved.waterMinutes) ? saved.waterMinutes : 60,
  };
}

function saveWellnessSettings(settings) {
  const saved = { ...getWellnessSettings(), ...settings };
  initDatabase().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
    .run('wellness_reminder_settings', JSON.stringify(saved));
  return saved;
}

function getWellnessState() {
  const saved = getSettingJson(initDatabase(), 'wellness_reminder_state', {});
  return {
    lastBreakAt: typeof saved.lastBreakAt === 'string' ? saved.lastBreakAt : null,
    lastWaterAt: typeof saved.lastWaterAt === 'string' ? saved.lastWaterAt : null,
  };
}

function saveWellnessState(state) {
  const saved = {
    lastBreakAt: typeof state.lastBreakAt === 'string' ? state.lastBreakAt : null,
    lastWaterAt: typeof state.lastWaterAt === 'string' ? state.lastWaterAt : null,
  };
  initDatabase().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
    .run('wellness_reminder_state', JSON.stringify(saved));
  return saved;
}

function getAutomationSettings() {
  const saved = getSettingJson(initDatabase(), 'automation_settings', {});
  return {
    dailyBriefingEnabled: saved.dailyBriefingEnabled === true,
    dailyBriefingTime: typeof saved.dailyBriefingTime === 'string' ? saved.dailyBriefingTime : '08:30',
    taskCompletionNotifications: saved.taskCompletionNotifications === true,
  };
}

function saveAutomationSettings(settings) {
  const saved = { ...getAutomationSettings(), ...settings };
  initDatabase().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
    .run('automation_settings', JSON.stringify(saved));
  return saved;
}

function getAutomationState() {
  const saved = getSettingJson(initDatabase(), 'automation_state', {});
  return { lastBriefingDate: typeof saved.lastBriefingDate === 'string' ? saved.lastBriefingDate : null };
}

function saveAutomationState(state) {
  const saved = { lastBriefingDate: typeof state.lastBriefingDate === 'string' ? state.lastBriefingDate : null };
  initDatabase().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
    .run('automation_state', JSON.stringify(saved));
  return saved;
}

function getWorkspaceSettings() {
  const saved = getSettingJson(initDatabase(), 'workspace_settings', {});
  return { selectedPreset: typeof saved.selectedPreset === 'string' ? saved.selectedPreset : 'work' };
}

function saveWorkspaceSettings(settings) {
  const saved = { ...getWorkspaceSettings(), ...settings };
  initDatabase().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
    .run('workspace_settings', JSON.stringify(saved));
  return saved;
}

function recordNotification({ type, title, body }) {
  const database = initDatabase();
  const notification = { id: uuid(), type, title, body, createdAt: nowIso(), readAt: null };
  database.prepare('INSERT INTO notification_history (id, notification_type, title, body, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(notification.id, notification.type, notification.title, notification.body, notification.createdAt);
  database.prepare(`
    DELETE FROM notification_history
    WHERE id NOT IN (SELECT id FROM notification_history ORDER BY created_at DESC LIMIT 100)
  `).run();
  return notification;
}

function getRecentNotifications(limit = 30) {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 30)));
  return initDatabase().prepare(`
    SELECT id, notification_type AS type, title, body, created_at AS createdAt, read_at AS readAt
    FROM notification_history
    ORDER BY created_at DESC
    LIMIT ?
  `).all(safeLimit);
}

function markNotificationRead(id) {
  initDatabase().prepare('UPDATE notification_history SET read_at = ? WHERE id = ? AND read_at IS NULL')
    .run(nowIso(), id);
}

function markAllNotificationsRead() {
  initDatabase().prepare('UPDATE notification_history SET read_at = ? WHERE read_at IS NULL').run(nowIso());
}

function clearNotificationHistory() {
  initDatabase().prepare('DELETE FROM notification_history').run();
}

function getStorageAlertState() {
  const state = getSettingJson(initDatabase(), 'storage_alert_notification_state', {});
  return {
    temporary: typeof state.temporary === 'string' ? state.temporary : null,
    cDrive: typeof state.cDrive === 'string' ? state.cDrive : null,
  };
}

function saveStorageAlertState(state) {
  const normalized = {
    temporary: typeof state.temporary === 'string' ? state.temporary : null,
    cDrive: typeof state.cDrive === 'string' ? state.cDrive : null,
  };
  initDatabase().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
    .run('storage_alert_notification_state', JSON.stringify(normalized));
  return normalized;
}

function logFocusSession(payload) {
  const database = initDatabase();
  const completedAt = nowIso();
  const startedAt = payload.startedAt ? new Date(payload.startedAt).toISOString() : completedAt;
  database.transaction(() => {
    database.prepare('INSERT INTO focus_sessions (id, task_id, duration_minutes, started_at, completed_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uuid(), payload.taskId || null, payload.durationMinutes, startedAt, completedAt, completedAt);
    logActivity(database, 'focus', payload.taskId || 'unlinked', 'complete', `Completed ${payload.durationMinutes}-minute focus session`);
  })();
  return getTodayWorkHistory();
}

function getTodayWorkHistory() {
  const database = initDatabase();
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const startIso = start.toISOString();
  const endIso = end.toISOString();
  const completedCount = database.prepare('SELECT COUNT(*) AS count FROM tasks WHERE completed_at >= ? AND completed_at < ?')
    .get(startIso, endIso).count;
  const focusMinutes = database.prepare('SELECT COALESCE(SUM(duration_minutes), 0) AS minutes FROM focus_sessions WHERE completed_at >= ? AND completed_at < ?')
    .get(startIso, endIso).minutes;
  const activeDays = new Set([
    ...database.prepare("SELECT DISTINCT date(created_at, 'localtime') AS day FROM activity_logs WHERE (entity_type = 'task' AND action = 'complete') OR entity_type = 'focus'")
      .all().map((entry) => entry.day),
    ...database.prepare("SELECT DISTINCT date(completed_at, 'localtime') AS day FROM focus_sessions")
      .all().map((entry) => entry.day),
  ]);
  let streak = 0;
  const cursor = new Date(start);
  while (activeDays.has(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`)) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { completedCount, focusMinutes, streak };
}

function getWeeklyWorkHistory() {
  const database = initDatabase();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const startKey = localDateKey(start);
  const endKey = localDateKey(end);
  const taskCounts = new Map(database.prepare(`
    SELECT date(completed_at, 'localtime') AS day, COUNT(*) AS count
    FROM tasks
    WHERE completed = 1 AND completed_at IS NOT NULL
      AND date(completed_at, 'localtime') >= ? AND date(completed_at, 'localtime') < ?
    GROUP BY day
  `).all(startKey, endKey).map((row) => [row.day, row.count]));
  const focusMinutes = new Map(database.prepare(`
    SELECT date(completed_at, 'localtime') AS day, SUM(duration_minutes) AS minutes
    FROM focus_sessions
    WHERE date(completed_at, 'localtime') >= ? AND date(completed_at, 'localtime') < ?
    GROUP BY day
  `).all(startKey, endKey).map((row) => [row.day, row.minutes]));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const day = localDateKey(date);
    return { day, completedCount: taskCounts.get(day) || 0, focusMinutes: focusMinutes.get(day) || 0 };
  });
}

// --- TASKS ---
function createTask(payload) {
  const database = initDatabase();
  const id = uuid();
  const ts = nowIso();
  database.transaction(() => {
    database
      .prepare('INSERT INTO tasks (id, title, completed, due_label, category, priority, recurring, project_id, due_at, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, payload.title, payload.dueLabel || 'Today', payload.category || 'Work', payload.priority || 'medium', payload.recurring || null, payload.projectId || null, normalizeDueAt(payload.dueAt), ts, ts);
    logActivity(database, 'task', id, 'create', `Created task: ${payload.title}`);
  })();
  return getDashboardData();
}

function toggleTask(id) {
  const database = initDatabase();
  const existing = database.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!existing) return getDashboardData();
  const next = existing.completed ? 0 : 1;
  const ts = nowIso();
  database.transaction(() => {
    database.prepare('UPDATE tasks SET completed = ?, completed_at = ?, updated_at = ? WHERE id = ?').run(next, next ? ts : null, ts, id);
    if (next === 1 && existing.recurring) {
      const nextDueAt = getNextDueAt(existing.due_at, existing.recurring, ts);
      database
        .prepare('INSERT INTO tasks (id, title, completed, due_label, category, priority, recurring, project_id, due_at, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(uuid(), existing.title, nextDueAt ? new Date(nextDueAt).toLocaleDateString() : 'Today', existing.category, existing.priority, existing.recurring, existing.project_id, nextDueAt, ts, ts);
    }
    logActivity(database, 'task', id, next ? 'complete' : 'reopen', existing.title);
  })();
  return getDashboardData();
}

function updateTask(payload) {
  const database = initDatabase();
  database
    .prepare('UPDATE tasks SET title = ?, due_label = ?, category = ?, priority = ?, recurring = ?, project_id = ?, updated_at = ? WHERE id = ?')
    .run(payload.title, payload.dueLabel || 'Today', payload.category || 'Work', payload.priority || 'medium', payload.recurring || null, payload.projectId || null, nowIso(), payload.id);
  return getDashboardData();
}

function deleteTask(id) {
  const database = initDatabase();
  database.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  return getDashboardData();
}

// --- PROJECTS ---
function createProject(payload) {
  const database = initDatabase();
  const id = uuid();
  const ts = nowIso();
  database
    .prepare('INSERT INTO projects (id, name, category, description, progress, status, accent, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)')
    .run(id, payload.name, payload.category || 'Personal', payload.description || '', 'active', payload.accent || 'blue', ts, ts);
  return getDashboardData();
}

function updateProject(payload) {
  const database = initDatabase();
  database
    .prepare('UPDATE projects SET name = ?, category = ?, description = ?, progress = ?, status = ?, updated_at = ? WHERE id = ?')
    .run(payload.name, payload.category || 'Personal', payload.description || '', Math.max(0, Math.min(100, Number(payload.progress) || 0)), payload.status || 'active', nowIso(), payload.id);
  return getDashboardData();
}

function deleteProject(id) {
  const database = initDatabase();
  database.prepare('DELETE FROM projects WHERE id = ?').run(id);
  return getDashboardData();
}

// --- MEMORIES ---
function createMemory(payload) {
  const database = initDatabase();
  const id = uuid();
  const ts = nowIso();
  database.transaction(() => {
    database
      .prepare('INSERT INTO memories (id, title, content, category, tags, pinned, archived, project_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, payload.title, payload.content, payload.category || 'Knowledge', payload.tags || '', payload.pinned ? 1 : 0, payload.archived ? 1 : 0, payload.projectId || null, ts, ts);
    syncFtsEntry(database, id, 'memory', payload.title, payload.content, payload.tags || '', payload.category || 'Knowledge');
    syncTagsTable(database, payload.tags);
    logActivity(database, 'memory', id, 'create', `Saved memory: ${payload.title}`);
  })();
  return getDashboardData();
}

function updateMemory(payload) {
  const database = initDatabase();
  database.transaction(() => {
    database
      .prepare('UPDATE memories SET title = ?, content = ?, category = ?, tags = ?, pinned = ?, archived = ?, project_id = ?, updated_at = ? WHERE id = ?')
      .run(payload.title, payload.content, payload.category || 'Knowledge', payload.tags || '', payload.pinned ? 1 : 0, payload.archived ? 1 : 0, payload.projectId || null, nowIso(), payload.id);
    syncFtsEntry(database, payload.id, 'memory', payload.title, payload.content, payload.tags || '', payload.category || 'Knowledge');
    syncTagsTable(database, payload.tags);
    logActivity(database, 'memory', payload.id, 'update', `Updated memory: ${payload.title}`);
  })();
  return getDashboardData();
}

function togglePinMemory(id) {
  const database = initDatabase();
  database.prepare('UPDATE memories SET pinned = CASE WHEN pinned = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?').run(nowIso(), id);
  return getDashboardData();
}

function toggleArchiveMemory(id) {
  const database = initDatabase();
  database.prepare('UPDATE memories SET archived = CASE WHEN archived = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?').run(nowIso(), id);
  return getDashboardData();
}

function deleteMemory(id) {
  const database = initDatabase();
  database.transaction(() => {
    database.prepare('DELETE FROM memories WHERE id = ?').run(id);
    database.prepare('DELETE FROM knowledge_fts WHERE entity_id = ?').run(id);
  })();
  return getDashboardData();
}

// --- NOTES ---
function createNote(payload) {
  const database = initDatabase();
  const id = uuid();
  const ts = nowIso();
  database.transaction(() => {
    database
      .prepare('INSERT INTO notes (id, title, content, category, tags, pinned, archived, project_id, memory_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, payload.title, payload.content, payload.category || 'Note', payload.tags || '', payload.pinned ? 1 : 0, payload.archived ? 1 : 0, payload.projectId || null, payload.memoryId || null, ts, ts);
    syncFtsEntry(database, id, 'note', payload.title, payload.content, payload.tags || '', payload.category || 'Note');
    syncTagsTable(database, payload.tags);
    logActivity(database, 'note', id, 'create', `Created note: ${payload.title}`);
  })();
  return getDashboardData();
}

function updateNote(payload) {
  const database = initDatabase();
  database.transaction(() => {
    database
      .prepare('UPDATE notes SET title = ?, content = ?, category = ?, tags = ?, pinned = ?, archived = ?, project_id = ?, memory_id = ?, updated_at = ? WHERE id = ?')
      .run(payload.title, payload.content, payload.category || 'Note', payload.tags || '', payload.pinned ? 1 : 0, payload.archived ? 1 : 0, payload.projectId || null, payload.memoryId || null, nowIso(), payload.id);
    syncFtsEntry(database, payload.id, 'note', payload.title, payload.content, payload.tags || '', payload.category || 'Note');
    syncTagsTable(database, payload.tags);
  })();
  return getDashboardData();
}

function togglePinNote(id) {
  const database = initDatabase();
  database.prepare('UPDATE notes SET pinned = CASE WHEN pinned = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?').run(nowIso(), id);
  return getDashboardData();
}

function toggleArchiveNote(id) {
  const database = initDatabase();
  database.prepare('UPDATE notes SET archived = CASE WHEN archived = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?').run(nowIso(), id);
  return getDashboardData();
}

function deleteNote(id) {
  const database = initDatabase();
  database.transaction(() => {
    database.prepare('DELETE FROM notes WHERE id = ?').run(id);
    database.prepare('DELETE FROM knowledge_fts WHERE entity_id = ?').run(id);
  })();
  return getDashboardData();
}

// --- CUSTOM MEMORY CATEGORIES ---
function addMemoryCategory(name) {
  const database = initDatabase();
  const clean = String(name || '').trim();
  if (!clean) return getDashboardData();
  const current = getSettingJson(database, 'memory_categories', DEFAULT_MEMORY_CATEGORIES);
  if (!current.includes(clean)) {
    const next = [...current, clean];
    database.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('memory_categories', ?)").run(JSON.stringify(next));
  }
  return getDashboardData();
}

// --- FTS5 ADVANCED KNOWLEDGE SEARCH ---
function searchKnowledgeFts({ query = '', category = '', tag = '', includeArchived = false, saveHistory = false }) {
  const database = initDatabase();
  const clean = String(query || '').trim();

  if (saveHistory && clean.length >= 2) {
    const prev = getSettingJson(database, 'recent_memory_searches', []);
    const next = [clean, ...prev.filter((s) => s !== clean)].slice(0, 6);
    database.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('recent_memory_searches', ?)").run(JSON.stringify(next));
  }

  let matchedIds = null;
  if (clean) {
    const tokens = clean
      .replace(/["'*():]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => `"${t}"*`);
    if (tokens.length > 0) {
      const ftsQuery = tokens.join(' AND ');
      const rows = database
        .prepare('SELECT entity_id, entity_type FROM knowledge_fts WHERE knowledge_fts MATCH ? ORDER BY bm25(knowledge_fts) LIMIT 60')
        .all(ftsQuery);
      matchedIds = rows;
    }
  }

  let memories = database.prepare('SELECT * FROM memories ORDER BY pinned DESC, updated_at DESC').all();
  let notes = database.prepare('SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC').all();

  if (matchedIds !== null) {
    const memSet = new Set(matchedIds.filter((r) => r.entity_type === 'memory').map((r) => r.entity_id));
    const noteSet = new Set(matchedIds.filter((r) => r.entity_type === 'note').map((r) => r.entity_id));
    memories = memories.filter((m) => memSet.has(m.id));
    notes = notes.filter((n) => noteSet.has(n.id));
  }

  if (!includeArchived) {
    memories = memories.filter((m) => !m.archived);
    notes = notes.filter((n) => !n.archived);
  }
  if (category && category !== 'All' && category !== 'Pinned' && category !== 'Archived') {
    memories = memories.filter((m) => m.category === category);
    notes = notes.filter((n) => n.category === category);
  }
  if (tag) {
    const lowerTag = tag.toLowerCase();
    memories = memories.filter((m) => (m.tags || '').toLowerCase().includes(lowerTag));
    notes = notes.filter((n) => (n.tags || '').toLowerCase().includes(lowerTag));
  }

  return {
    memories,
    notes,
    recentSearches: getSettingJson(database, 'recent_memory_searches', []),
  };
}

// --- REMINDERS & VAULT ---
function createReminder(payload) {
  const database = initDatabase();
  const ts = nowIso();
  database
    .prepare('INSERT INTO reminders (id, title, remind_at, due_date, recurring, completed, notified, due_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, ?)')
    .run(uuid(), payload.title, payload.remindAt || 'Today, 5:00 PM', payload.dueDate || null, payload.recurring || null, normalizeDueAt(payload.dueAt), ts, ts);
  return getDashboardData();
}

function toggleReminder(id) {
  const database = initDatabase();
  const existing = database.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
  if (!existing) return getDashboardData();
  const next = existing.completed ? 0 : 1;
  const ts = nowIso();
  database.transaction(() => {
    database.prepare('UPDATE reminders SET completed = ?, notified = CASE WHEN ? = 1 THEN notified ELSE 0 END, notified_at = CASE WHEN ? = 1 THEN notified_at ELSE NULL END, updated_at = ? WHERE id = ?')
      .run(next, next, next, ts, id);
    if (next === 1) {
      logActivity(database, 'reminder', id, 'complete', existing.title);
      if (existing.recurring) {
        const nextDueAt = getNextDueAt(existing.due_at, existing.recurring, ts);
        database.prepare('INSERT INTO reminders (id, title, remind_at, due_date, recurring, completed, notified, due_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, ?)')
          .run(uuid(), existing.title, nextDueAt ? new Date(nextDueAt).toLocaleString() : existing.remind_at, nextDueAt ? nextDueAt.slice(0, 10) : existing.due_date, existing.recurring, nextDueAt, ts, ts);
      }
    } else {
      logActivity(database, 'reminder', id, 'reopen', existing.title);
    }
  })();
  return getDashboardData();
}

function snoozeReminder(id, label = 'Snoozed +1h') {
  const database = initDatabase();
  const ts = nowIso();
  const dueAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  database.prepare('UPDATE reminders SET remind_at = ?, due_at = ?, notified = 0, notified_at = NULL, updated_at = ? WHERE id = ?')
    .run(label, dueAt, ts, id);
  return getDashboardData();
}

function deleteReminder(id) {
  const database = initDatabase();
  database.prepare('DELETE FROM reminders WHERE id = ?').run(id);
  return getDashboardData();
}

function getVaultFilesRoot() {
  try {
    const database = initDatabase();
    const row = database.prepare("SELECT value FROM settings WHERE key = 'vault_storage_dir'").get();
    if (row?.value && String(row.value).trim()) {
      return path.resolve(String(row.value).trim());
    }
  } catch {
    // Fallback to userData
  }
  return path.join(app.getPath('userData'), 'vault-files');
}

function getVaultStorageInfo() {
  const storagePath = getVaultFilesRoot();
  let totalBytes = 0;
  let fileCount = 0;
  const walkSize = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      try {
        const st = fs.lstatSync(full);
        if (st.isDirectory()) walkSize(full);
        else if (st.isFile()) {
          totalBytes += st.size;
          fileCount += 1;
        }
      } catch {
        // Ignore stat error
      }
    }
  };
  walkSize(storagePath);
  return { storagePath, totalBytes, fileCount };
}

function moveVaultStoragePath(newDir) {
  const database = initDatabase();
  const oldRoot = path.resolve(getVaultFilesRoot());
  const nextRoot = path.resolve(String(newDir || '').trim());
  if (!nextRoot) throw new Error('Invalid storage folder.');
  if (oldRoot === nextRoot) {
    return { ...getVaultStorageInfo(), dashboard: getDashboardData() };
  }

  fs.mkdirSync(nextRoot, { recursive: true });
  const rows = database.prepare("SELECT id, url_or_path FROM vault_items WHERE item_type != 'link'").all();

  const updateStmt = database.prepare('UPDATE vault_items SET url_or_path = ?, updated_at = ? WHERE id = ?');
  const ts = nowIso();

  database.transaction(() => {
    for (const row of rows) {
      if (!row.url_or_path) continue;
      const absOld = path.resolve(row.url_or_path);
      if (absOld.startsWith(oldRoot + path.sep) && fs.existsSync(absOld)) {
        const rel = path.relative(oldRoot, absOld);
        const absNew = path.join(nextRoot, rel);
        fs.mkdirSync(path.dirname(absNew), { recursive: true });
        fs.copyFileSync(absOld, absNew);
        fs.unlinkSync(absOld);
        updateStmt.run(absNew, ts, row.id);
      }
    }
    database
      .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('vault_storage_dir', ?)")
      .run(nextRoot);
  })();

  return {
    ...getVaultStorageInfo(),
    dashboard: getDashboardData(),
  };
}

function copyToInternalVaultStorage(sourcePath, category = 'Document') {
  const clean = String(sourcePath || '').trim();
  if (!clean || !fs.existsSync(clean)) return clean;
  const vaultRoot = getVaultFilesRoot();
  const resolvedSource = path.resolve(clean);
  if (resolvedSource.startsWith(path.resolve(vaultRoot) + path.sep)) {
    return resolvedSource;
  }
  const safeCat = String(category || 'Document').replace(/[^a-z0-9-_ ]+/gi, '_').trim() || 'Document';
  const targetDir = path.join(vaultRoot, safeCat);
  fs.mkdirSync(targetDir, { recursive: true });
  const destPath = path.join(targetDir, `${uuid()}-${path.basename(resolvedSource)}`);
  fs.copyFileSync(resolvedSource, destPath);
  return destPath;
}

function removeInternalVaultFile(storedPath) {
  if (!storedPath) return;
  const vaultRoot = path.resolve(getVaultFilesRoot());
  const resolved = path.resolve(String(storedPath));
  if (resolved.startsWith(vaultRoot + path.sep) && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function createVaultItem(payload) {
  const database = initDatabase();
  const ts = nowIso();
  const itemType = payload.itemType || 'link';
  const category = payload.category || 'Resource';
  let urlOrPath = payload.urlOrPath || '';
  if (itemType !== 'link' && urlOrPath && fs.existsSync(urlOrPath)) {
    urlOrPath = copyToInternalVaultStorage(urlOrPath, category);
  }
  database
    .prepare('INSERT INTO vault_items (id, title, item_type, url_or_path, category, description, project_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uuid(), payload.title, itemType, urlOrPath, category, payload.description || '', payload.projectId || null, ts, ts);
  return getDashboardData();
}

function importVaultFiles(files = []) {
  const database = initDatabase();
  const ts = nowIso();
  let addedCount = 0;
  let duplicateCount = 0;

  const existingStmt = database.prepare("SELECT 1 FROM vault_items WHERE category = ? AND description = ? AND item_type != 'link' LIMIT 1");
  const insertStmt = database.prepare(
    'INSERT INTO vault_items (id, title, item_type, url_or_path, category, description, project_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );

  database.transaction(() => {
    for (const file of files) {
      if (!file?.absPath) continue;
      const title = path.basename(file.absPath);
      const parts = String(file.relPath || '').split(/[\\/]/).filter(Boolean);
      const category = parts.length > 1 ? parts[0] : 'Document';
      const relDesc = file.relPath || title;
      if (existingStmt.get(category, relDesc)) {
        duplicateCount += 1;
        continue;
      }
      const internalPath = copyToInternalVaultStorage(file.absPath, category);
      insertStmt.run(uuid(), title, 'file', internalPath, category, relDesc, null, ts, ts);
      addedCount += 1;
    }
  })();

  return {
    dashboard: getDashboardData(),
    addedCount,
    duplicateCount,
  };
}

function deleteVaultItem(id) {
  const database = initDatabase();
  const row = database.prepare("SELECT item_type, url_or_path FROM vault_items WHERE id = ?").get(id);
  if (row && row.item_type !== 'link') {
    removeInternalVaultFile(row.url_or_path);
  }
  database.prepare('DELETE FROM vault_items WHERE id = ?').run(id);
  return getDashboardData();
}

function deleteVaultFolder(category) {
  const database = initDatabase();
  const rows = database
    .prepare("SELECT id, url_or_path FROM vault_items WHERE category = ? AND item_type != 'link'")
    .all(category);
  database.transaction(() => {
    for (const row of rows) {
      removeInternalVaultFile(row.url_or_path);
    }
    database.prepare("DELETE FROM vault_items WHERE category = ? AND item_type != 'link'").run(category);
  })();
  return getDashboardData();
}

function getVaultItemById(id) {
  return initDatabase().prepare('SELECT id, item_type, url_or_path FROM vault_items WHERE id = ?').get(id) || null;
}

function recordWebsiteLaunch(id) {
  const database = initDatabase();
  const item = database.prepare("SELECT id FROM vault_items WHERE id = ? AND item_type = 'link'").get(id);
  if (!item) throw new Error('The saved website was not found.');
  const openedAt = nowIso();
  database.prepare(`
    INSERT INTO website_usage (vault_item_id, launch_count, last_opened_at)
    VALUES (?, 1, ?)
    ON CONFLICT(vault_item_id) DO UPDATE SET
      launch_count = website_usage.launch_count + 1,
      last_opened_at = excluded.last_opened_at
  `).run(id, openedAt);
  return getDashboardData();
}

function listVaultSecrets() {
  return initDatabase().prepare(`
    SELECT id, title, provider, created_at AS createdAt, updated_at AS updatedAt
    FROM vault_secrets ORDER BY updated_at DESC
  `).all();
}

function createVaultSecret({ title, provider, ciphertext }) {
  if (!Buffer.isBuffer(ciphertext) || ciphertext.length === 0) {
    throw new Error('Encrypted credential data is required.');
  }
  const database = initDatabase();
  const id = uuid();
  const timestamp = nowIso();
  database.prepare(`
    INSERT INTO vault_secrets (id, title, provider, secret_ciphertext, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, title, provider || '', ciphertext, timestamp, timestamp);
  return listVaultSecrets();
}

function getVaultSecretCiphertext(id) {
  const row = initDatabase().prepare('SELECT secret_ciphertext FROM vault_secrets WHERE id = ?').get(id);
  return row ? row.secret_ciphertext : null;
}

function deleteVaultSecret(id) {
  initDatabase().prepare('DELETE FROM vault_secrets WHERE id = ?').run(id);
  return listVaultSecrets();
}

function searchAll(query) {
  const database = initDatabase();
  const term = `%${String(query || '').trim()}%`;
  const fts = searchKnowledgeFts({ query, includeArchived: false });
  return {
    tasks: database.prepare('SELECT id, title, due_label, category, completed FROM tasks WHERE title LIKE ? OR category LIKE ? LIMIT 8').all(term, term),
    projects: database.prepare('SELECT id, name, category, progress FROM projects WHERE name LIKE ? OR category LIKE ? LIMIT 8').all(term, term),
    memories: fts.memories.slice(0, 8),
    notes: fts.notes.slice(0, 8),
    reminders: database.prepare('SELECT id, title, remind_at, completed FROM reminders WHERE title LIKE ? LIMIT 8').all(term),
    vaultItems: database.prepare('SELECT id, title, item_type, category, url_or_path FROM vault_items WHERE title LIKE ? OR description LIKE ? LIMIT 8').all(term, term),
  };
}

function exportAllJson() {
  const database = initDatabase();
  return {
    exportedAt: nowIso(),
    version: 3,
    tasks: database.prepare('SELECT * FROM tasks').all(),
    projects: database.prepare('SELECT * FROM projects').all(),
    memories: database.prepare('SELECT * FROM memories').all(),
    notes: database.prepare('SELECT * FROM notes').all(),
    reminders: database.prepare('SELECT * FROM reminders').all(),
    vault_items: database.prepare('SELECT * FROM vault_items').all(),
  };
}

function importAllJson(payload) {
  const database = initDatabase();
  if (!payload || typeof payload !== 'object') throw new Error('Invalid JSON backup file');
  database.transaction(() => {
    if (Array.isArray(payload.projects)) {
      const s = database.prepare('INSERT OR IGNORE INTO projects (id, name, category, description, progress, status, accent) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const p of payload.projects) if (p.name) s.run(p.id ? String(p.id) : uuid(), p.name, p.category || 'Personal', p.description || '', p.progress || 0, p.status || 'active', p.accent || 'blue');
    }
    if (Array.isArray(payload.tasks)) {
      const s = database.prepare('INSERT OR IGNORE INTO tasks (id, title, completed, due_label, category, priority, recurring) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const t of payload.tasks) if (t.title) s.run(t.id ? String(t.id) : uuid(), t.title, t.completed ? 1 : 0, t.due_label || 'Today', t.category || 'Work', t.priority || 'medium', t.recurring || null);
    }
    if (Array.isArray(payload.memories)) {
      const s = database.prepare('INSERT OR IGNORE INTO memories (id, title, content, category, tags, pinned, archived) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const m of payload.memories) if (m.title && m.content) s.run(m.id ? String(m.id) : uuid(), m.title, m.content, m.category || 'Knowledge', m.tags || '', m.pinned ? 1 : 0, m.archived ? 1 : 0);
    }
    if (Array.isArray(payload.notes)) {
      const s = database.prepare('INSERT OR IGNORE INTO notes (id, title, content, category, tags, pinned, archived) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const n of payload.notes) if (n.title && n.content) s.run(n.id ? String(n.id) : uuid(), n.title, n.content, n.category || 'Note', n.tags || '', n.pinned ? 1 : 0, n.archived ? 1 : 0);
    }
    if (Array.isArray(payload.reminders)) {
      const s = database.prepare('INSERT OR IGNORE INTO reminders (id, title, remind_at, due_date, recurring, completed) VALUES (?, ?, ?, ?, ?, ?)');
      for (const r of payload.reminders) if (r.title) s.run(r.id ? String(r.id) : uuid(), r.title, r.remind_at || 'Today', r.due_date || null, r.recurring || null, r.completed ? 1 : 0);
    }
    if (Array.isArray(payload.vault_items)) {
      const s = database.prepare('INSERT OR IGNORE INTO vault_items (id, title, item_type, url_or_path, category, description) VALUES (?, ?, ?, ?, ?, ?)');
      for (const v of payload.vault_items) if (v.title) s.run(v.id ? String(v.id) : uuid(), v.title, v.item_type || 'link', v.url_or_path || '', v.category || 'Resource', v.description || '');
    }
    rebuildFtsIndex(database);
  })();
  return getDashboardData();
}

const MAX_LOCAL_BACKUPS = 2;

function pruneOldBackups(backupDir, keepCount = MAX_LOCAL_BACKUPS) {
  if (!fs.existsSync(backupDir)) return;
  const allBackups = fs.readdirSync(backupDir)
    .filter((name) => /^os-(?:auto|manual|pre-restore)-.+\.db$/i.test(name))
    .map((name) => {
      const fullPath = path.join(backupDir, name);
      return { name, fullPath, mtime: fs.statSync(fullPath).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);

  for (const old of allBackups.slice(keepCount)) {
    try {
      if (fs.existsSync(old.fullPath)) fs.unlinkSync(old.fullPath);
    } catch {
      // Ignore individual cleanup errors
    }
  }
}

async function backupDatabase(prefix = 'manual') {
  const database = initDatabase();
  const backupDir = path.join(app.getPath('userData'), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(backupDir, `os-${prefix}-${stamp}.db`);
  await database.backup(dest);
  pruneOldBackups(backupDir, MAX_LOCAL_BACKUPS);
  const stat = fs.statSync(dest);
  return { path: dest, timestamp: nowIso(), size: stat.size };
}

function listBackups() {
  const backupDir = path.join(app.getPath('userData'), 'backups');
  if (!fs.existsSync(backupDir)) return [];
  pruneOldBackups(backupDir, MAX_LOCAL_BACKUPS);
  return fs.readdirSync(backupDir)
    .filter((name) => /^os-(?:auto|manual|pre-restore)-.+\.db$/i.test(name))
    .map((name) => {
      const backupPath = path.join(backupDir, name);
      const stat = fs.statSync(backupPath);
      return {
        name,
        timestamp: stat.mtime.toISOString(),
        size: stat.size,
      };
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX_LOCAL_BACKUPS);
}

async function restoreBackup(name) {
  if (typeof name !== 'string' || path.basename(name) !== name || !/^os-(?:auto|manual|pre-restore)-.+\.db$/i.test(name)) {
    throw new Error('Invalid backup selection');
  }
  const backupDir = path.join(app.getPath('userData'), 'backups');
  const source = path.resolve(backupDir, name);
  if (path.dirname(source) !== path.resolve(backupDir) || !fs.existsSync(source) || !fs.lstatSync(source).isFile()) {
    throw new Error('Selected backup was not found');
  }

  const destination = dbPath || path.join(app.getPath('userData'), 'operating-system.db');
  const staged = `${destination}.restore-${process.pid}`;
  const previous = `${destination}.restore-previous-${process.pid}`;
  fs.copyFileSync(source, staged);
  await backupDatabase('pre-restore');
  closeDatabase();
  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${destination}${suffix}`;
    if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
  }
  if (fs.existsSync(destination)) fs.renameSync(destination, previous);
  try {
    fs.renameSync(staged, destination);
  } catch (error) {
    if (fs.existsSync(previous)) fs.renameSync(previous, destination);
    throw error;
  }
  if (fs.existsSync(previous)) fs.unlinkSync(previous);
  initDatabase(destination);
  return getDashboardData();
}

function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

function getMusicPrefs() {
  const database = initDatabase();
  return getSettingJson(database, 'music_prefs', null);
}

function saveMusicPrefs(prefs) {
  const database = initDatabase();
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('music_prefs', ?)")
    .run(JSON.stringify(prefs || {}));
  return true;
}

function getTodayProgress() {
  const database = initDatabase();
  return getSettingJson(database, 'today_progress', null);
}

function saveTodayProgress(pct) {
  const database = initDatabase();
  const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('today_progress', ?)")
    .run(JSON.stringify(clamped));
  return clamped;
}

function listCodeSnippets() {
  const database = initDatabase();
  return database
    .prepare('SELECT id, title, language, code, pinned, created_at, updated_at FROM code_snippets ORDER BY pinned DESC, updated_at DESC')
    .all()
    .map((row) => ({ ...row, pinned: Boolean(row.pinned) }));
}

function createCodeSnippet(payload) {
  const database = initDatabase();
  const id = uuid();
  const ts = nowIso();
  database
    .prepare('INSERT INTO code_snippets (id, title, language, code, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(
      id,
      String(payload.title || 'Untitled').trim(),
      String(payload.language || 'javascript').trim(),
      String(payload.code ?? ''),
      payload.pinned ? 1 : 0,
      ts,
      ts
    );
  return listCodeSnippets();
}

function updateCodeSnippet(payload) {
  const database = initDatabase();
  const ts = nowIso();
  database
    .prepare('UPDATE code_snippets SET title = ?, language = ?, code = ?, pinned = ?, updated_at = ? WHERE id = ?')
    .run(
      String(payload.title || 'Untitled').trim(),
      String(payload.language || 'javascript').trim(),
      String(payload.code ?? ''),
      payload.pinned ? 1 : 0,
      ts,
      payload.id
    );
  return listCodeSnippets();
}

function togglePinCodeSnippet(id) {
  const database = initDatabase();
  database
    .prepare('UPDATE code_snippets SET pinned = CASE WHEN pinned = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?')
    .run(nowIso(), id);
  return listCodeSnippets();
}

function deleteCodeSnippet(id) {
  const database = initDatabase();
  database.prepare('DELETE FROM code_snippets WHERE id = ?').run(id);
  return listCodeSnippets();
}

function listVaultArchives() {
  const database = initDatabase();
  return database
    .prepare('SELECT id, title, format, file_count, skipped_count, size_bytes, encrypted, archive_path, created_at FROM vault_archives ORDER BY created_at DESC')
    .all()
    .map((row) => ({ ...row, encrypted: Boolean(row.encrypted) }));
}

function createVaultArchiveRecord(payload) {
  const database = initDatabase();
  const id = uuid();
  const ts = nowIso();
  database
    .prepare(
      'INSERT INTO vault_archives (id, title, format, file_count, skipped_count, size_bytes, encrypted, archive_path, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      id,
      String(payload.title || 'Project Archive').trim(),
      payload.format || 'zip',
      Number(payload.fileCount || 0),
      Number(payload.skippedCount || 0),
      Number(payload.sizeBytes || 0),
      payload.encrypted ? 1 : 0,
      payload.archivePath,
      ts
    );
  return listVaultArchives();
}

function getVaultArchiveById(id) {
  const database = initDatabase();
  return database.prepare('SELECT * FROM vault_archives WHERE id = ?').get(id) || null;
}

function deleteVaultArchiveRecord(id) {
  const database = initDatabase();
  const row = getVaultArchiveById(id);
  if (row?.archive_path && fs.existsSync(row.archive_path)) {
    try {
      fs.unlinkSync(row.archive_path);
    } catch {
      // Ignore cleanup error
    }
  }
  database.prepare('DELETE FROM vault_archives WHERE id = ?').run(id);
  return listVaultArchives();
}

function getVaultSecuritySettings() {
  const database = initDatabase();
  const lockRow = database.prepare("SELECT value FROM settings WHERE key = 'vault_lock_enabled'").get();
  const pinRow = database.prepare("SELECT value FROM settings WHERE key = 'vault_pin_hash'").get();
  const apiPassRow = database.prepare("SELECT value FROM settings WHERE key = 'vault_api_passphrase_hash'").get();
  return {
    lockEnabled: lockRow ? lockRow.value !== 'false' : true,
    hasPin: Boolean(pinRow?.value),
    hasApiPassphrase: Boolean(apiPassRow?.value),
  };
}

function saveVaultSecuritySettings({ lockEnabled }) {
  const database = initDatabase();
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('vault_lock_enabled', ?)")
    .run(lockEnabled ? 'true' : 'false');
  return getVaultSecuritySettings();
}

function getVaultPinHash() {
  const database = initDatabase();
  return database.prepare("SELECT value FROM settings WHERE key = 'vault_pin_hash'").get()?.value || null;
}

function saveVaultPinHash(pinHash) {
  const database = initDatabase();
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('vault_pin_hash', ?)")
    .run(pinHash);
  return getVaultSecuritySettings();
}

function getVaultApiPassphraseHash() {
  const database = initDatabase();
  return database.prepare("SELECT value FROM settings WHERE key = 'vault_api_passphrase_hash'").get()?.value || null;
}

function saveVaultApiPassphraseHash(passHash) {
  const database = initDatabase();
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('vault_api_passphrase_hash', ?)")
    .run(passHash);
  return getVaultSecuritySettings();
}

function getLocalAiConfig() {
  const database = initDatabase();
  return getSettingJson(database, 'local_ai_config', {
    provider: 'ollama',
    baseUrl: 'http://127.0.0.1:11434',
    model: 'llama3.2',
  });
}

function saveLocalAiConfig(config) {
  const database = initDatabase();
  const next = {
    provider: config?.provider === 'lmstudio' ? 'lmstudio' : 'ollama',
    baseUrl: String(config?.baseUrl || 'http://127.0.0.1:11434').trim().replace(/\/+$/, ''),
    model: String(config?.model || '').trim(),
  };
  database.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('local_ai_config', ?)").run(JSON.stringify(next));
  return next;
}

function getScreenTimeEnabled() {
  const database = initDatabase();
  const row = database.prepare("SELECT value FROM settings WHERE key = 'screen_time_enabled'").get();
  return row ? row.value !== 'false' : true;
}

function setScreenTimeEnabled(enabled) {
  const database = initDatabase();
  database.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('screen_time_enabled', ?)").run(enabled ? 'true' : 'false');
  return Boolean(enabled);
}

function recordScreenTime({ date, appName, category, seconds, lastTitle }) {
  if (!appName || !seconds) return;
  const database = initDatabase();
  database
    .prepare(`
      INSERT INTO screen_time_daily (date, app_name, category, seconds, last_title, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(date, app_name) DO UPDATE SET
        seconds = seconds + excluded.seconds,
        category = excluded.category,
        last_title = excluded.last_title,
        updated_at = excluded.updated_at
    `)
    .run(date, appName, category || 'Other', seconds, String(lastTitle || '').slice(0, 200), nowIso());
}

function getScreenTimeStats(days = 7) {
  const database = initDatabase();
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayApps = database
    .prepare('SELECT app_name, category, seconds, last_title FROM screen_time_daily WHERE date = ? ORDER BY seconds DESC LIMIT 30')
    .all(today);

  const since = new Date(now);
  since.setDate(since.getDate() - Math.max(1, days - 1));
  const sinceStr = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
  const dailyTotals = database
    .prepare('SELECT date, SUM(seconds) AS total_seconds FROM screen_time_daily WHERE date >= ? GROUP BY date ORDER BY date ASC')
    .all(sinceStr);

  return {
    enabled: getScreenTimeEnabled(),
    today,
    todayApps,
    dailyTotals,
  };
}

function getRawAiProfiles() {
  const database = initDatabase();
  const row = database.prepare("SELECT value FROM settings WHERE key = 'ai_api_profiles'").get();
  return aiGateway.decryptProfiles(row?.value);
}

function saveRawAiProfiles(profiles) {
  const database = initDatabase();
  const encoded = aiGateway.encryptProfiles(profiles);
  database.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('ai_api_profiles', ?)").run(encoded);
}

function listAiProfiles() {
  return getRawAiProfiles().map((p) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    baseUrl: p.baseUrl,
    model: p.model,
    enabled: p.enabled !== false,
    hasKey: Boolean(p.apiKey),
    apiKeyMasked: aiGateway.maskKey(p.apiKey),
  }));
}

function saveAiProfile(payload) {
  const profiles = getRawAiProfiles();
  const existingIdx = payload.id ? profiles.findIndex((p) => p.id === payload.id) : -1;
  if (existingIdx >= 0) {
    const prev = profiles[existingIdx];
    profiles[existingIdx] = {
      ...prev,
      name: String(payload.name || prev.name).trim(),
      type: payload.type === 'gemini' ? 'gemini' : 'openai-compatible',
      baseUrl: String(payload.baseUrl || prev.baseUrl).trim(),
      model: String(payload.model || prev.model).trim(),
      apiKey: payload.apiKey !== undefined && String(payload.apiKey).trim() !== ''
        ? String(payload.apiKey).trim()
        : prev.apiKey,
      enabled: payload.enabled !== undefined ? Boolean(payload.enabled) : prev.enabled !== false,
    };
  } else {
    profiles.push({
      id: uuid(),
      name: String(payload.name || 'Custom API').trim(),
      type: payload.type === 'gemini' ? 'gemini' : 'openai-compatible',
      baseUrl: String(payload.baseUrl || '').trim(),
      model: String(payload.model || '').trim(),
      apiKey: String(payload.apiKey || '').trim(),
      enabled: payload.enabled !== undefined ? Boolean(payload.enabled) : true,
    });
  }
  saveRawAiProfiles(profiles);
  return listAiProfiles();
}

function deleteAiProfile(id) {
  const next = getRawAiProfiles().filter((p) => p.id !== id);
  saveRawAiProfiles(next);
  return listAiProfiles();
}

function moveAiProfile(id, direction) {
  const profiles = getRawAiProfiles();
  const idx = profiles.findIndex((p) => p.id === id);
  if (idx < 0) return listAiProfiles();
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= profiles.length) return listAiProfiles();
  const [item] = profiles.splice(idx, 1);
  profiles.splice(targetIdx, 0, item);
  saveRawAiProfiles(profiles);
  return listAiProfiles();
}

function getAppLockSettings() {
  const database = initDatabase();
  const row = database.prepare("SELECT value FROM settings WHERE key = 'app_lock_enabled'").get();
  const pinRow = database.prepare("SELECT value FROM settings WHERE key = 'app_lock_pin_hash'").get();
  return {
    enabled: row ? row.value === 'true' : false,
    hasPin: Boolean(pinRow?.value),
  };
}

function saveAppLockSettings({ enabled }) {
  const database = initDatabase();
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('app_lock_enabled', ?)")
    .run(enabled ? 'true' : 'false');
  return getAppLockSettings();
}

function getAppLockPinHash() {
  const database = initDatabase();
  return database.prepare("SELECT value FROM settings WHERE key = 'app_lock_pin_hash'").get()?.value || null;
}

function saveAppLockPinHash(pinHash) {
  const database = initDatabase();
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('app_lock_pin_hash', ?)")
    .run(pinHash);
  return getAppLockSettings();
}

function clearScreenTime() {
  const database = initDatabase();
  database.prepare('DELETE FROM screen_time_daily').run();
  return getScreenTimeStats(7);
}

module.exports = {
  initDatabase,
  getDashboardData,
  getCalendarItems,
  getDueReminders,
  getDesktopSettings,
  saveDesktopSettings,
  getWellnessSettings,
  saveWellnessSettings,
  getWellnessState,
  saveWellnessState,
  getAutomationSettings,
  saveAutomationSettings,
  getAutomationState,
  saveAutomationState,
  getWorkspaceSettings,
  saveWorkspaceSettings,
  recordNotification,
  getRecentNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotificationHistory,
  getStorageAlertState,
  saveStorageAlertState,
  logFocusSession,
  getTodayWorkHistory,
  getWeeklyWorkHistory,
  toggleTask,
  updateTask,
  deleteTask,
  createTask,
  createProject,
  updateProject,
  deleteProject,
  createMemory,
  updateMemory,
  togglePinMemory,
  toggleArchiveMemory,
  deleteMemory,
  createNote,
  updateNote,
  togglePinNote,
  toggleArchiveNote,
  deleteNote,
  addMemoryCategory,
  searchKnowledgeFts,
  createReminder,
  toggleReminder,
  snoozeReminder,
  deleteReminder,
  createVaultItem,
  importVaultFiles,
  deleteVaultItem,
  deleteVaultFolder,
  getVaultStorageInfo,
  moveVaultStoragePath,
  getVaultItemById,
  recordWebsiteLaunch,
  listVaultSecrets,
  createVaultSecret,
  getVaultSecretCiphertext,
  deleteVaultSecret,
  searchAll,
  exportAllJson,
  importAllJson,
  backupDatabase,
  listBackups,
  restoreBackup,
  getMusicPrefs,
  saveMusicPrefs,
  getTodayProgress,
  saveTodayProgress,
  listCodeSnippets,
  createCodeSnippet,
  updateCodeSnippet,
  togglePinCodeSnippet,
  deleteCodeSnippet,
  listVaultArchives,
  createVaultArchiveRecord,
  getVaultArchiveById,
  deleteVaultArchiveRecord,
  getVaultSecuritySettings,
  saveVaultSecuritySettings,
  getVaultPinHash,
  saveVaultPinHash,
  getVaultApiPassphraseHash,
  saveVaultApiPassphraseHash,
  getLocalAiConfig,
  saveLocalAiConfig,
  getRawAiProfiles,
  listAiProfiles,
  saveAiProfile,
  deleteAiProfile,
  moveAiProfile,
  getScreenTimeEnabled,
  setScreenTimeEnabled,
  recordScreenTime,
  getScreenTimeStats,
  clearScreenTime,
  getAppLockSettings,
  saveAppLockSettings,
  getAppLockPinHash,
  saveAppLockPinHash,
  closeDatabase,
};
