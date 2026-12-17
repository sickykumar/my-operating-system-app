const { z } = require('zod');

const nonEmptyStr = (max = 500) => z.string().trim().min(1).max(max);
const optionalStr = (max = 2000) => z.string().trim().max(max).optional().nullable();
const idSchema = z.string().trim().min(1).max(128);
const processIdSchema = z.number().int().min(1).max(2147483647);
const recurrenceSchema = z.enum(['daily', 'weekly', 'monthly']);

const taskCreateSchema = z.object({
  title: nonEmptyStr(300),
  dueLabel: optionalStr(80).default('Today'),
  category: optionalStr(80).default('Work'),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
  recurring: recurrenceSchema.nullable().optional(),
  projectId: idSchema.nullable().optional(),
  dueAt: optionalStr(80),
});

const taskUpdateSchema = taskCreateSchema.extend({
  id: idSchema,
});

const projectCreateSchema = z.object({
  name: nonEmptyStr(200),
  category: optionalStr(80).default('Personal'),
  description: optionalStr(1000).default(''),
  accent: optionalStr(40).default('blue'),
});

const projectUpdateSchema = projectCreateSchema.extend({
  id: idSchema,
  progress: z.number().min(0).max(100).default(0),
  status: z.enum(['active', 'completed', 'archived']).default('active'),
});

const memoryCreateSchema = z.object({
  title: nonEmptyStr(300),
  content: nonEmptyStr(20000),
  category: optionalStr(80).default('Knowledge'),
  tags: optionalStr(500).default(''),
  pinned: z.union([z.boolean(), z.number()]).optional(),
  archived: z.union([z.boolean(), z.number()]).optional(),
  projectId: idSchema.nullable().optional(),
});

const memoryUpdateSchema = memoryCreateSchema.extend({
  id: idSchema,
});

const noteCreateSchema = z.object({
  title: nonEmptyStr(300),
  content: nonEmptyStr(30000),
  category: optionalStr(80).default('Note'),
  tags: optionalStr(500).default(''),
  pinned: z.union([z.boolean(), z.number()]).optional(),
  archived: z.union([z.boolean(), z.number()]).optional(),
  projectId: idSchema.nullable().optional(),
  memoryId: idSchema.nullable().optional(),
});

const noteUpdateSchema = noteCreateSchema.extend({
  id: idSchema,
});

const reminderCreateSchema = z.object({
  title: nonEmptyStr(300),
  remindAt: optionalStr(120).default('Today, 5:00 PM'),
  dueDate: optionalStr(40).nullable().optional(),
  recurring: recurrenceSchema.nullable().optional(),
  dueAt: optionalStr(80),
});

const calendarRangeSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const desktopSettingsSchema = z.object({
  minimizeToTray: z.boolean().optional(),
  notificationsPaused: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one setting is required');

const wellnessSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  audible: z.boolean().optional(),
  breakMinutes: z.number().int().min(15).max(240).optional(),
  waterMinutes: z.number().int().min(15).max(240).optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one setting is required');

const automationSettingsSchema = z.object({
  dailyBriefingEnabled: z.boolean().optional(),
  dailyBriefingTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  taskCompletionNotifications: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one setting is required');

const workspaceSettingsSchema = z.object({
  selectedPreset: z.enum(['work', 'study', 'focus', 'system']),
});

const focusSessionSchema = z.object({
  taskId: idSchema.nullable().optional(),
  durationMinutes: z.number().int().min(1).max(120),
  startedAt: z.string().datetime().optional(),
});

const backupNameSchema = z.string().min(1).max(120).regex(/^os-(?:auto|manual|pre-restore)-.+\.db$/i);

const vaultCreateSchema = z.object({
  title: nonEmptyStr(300),
  itemType: z.enum(['link', 'file', 'doc']).default('link'),
  urlOrPath: optionalStr(1000).default(''),
  category: optionalStr(80).default('Resource'),
  description: optionalStr(1000).default(''),
  projectId: idSchema.nullable().optional(),
});

const vaultSecretCreateSchema = z.object({
  title: nonEmptyStr(120),
  provider: optionalStr(120).default(''),
  secret: nonEmptyStr(4096),
});

const recentNotificationsLimitSchema = z.number().int().min(1).max(100).default(30);
const appIdSchema = z.string().trim().min(1).max(1000);
const appListRefreshSchema = z.boolean().optional().default(false);

const ftsSearchSchema = z.object({
  query: z.string().trim().max(300).default(''),
  category: z.string().trim().max(80).optional(),
  tag: z.string().trim().max(80).optional(),
  includeArchived: z.boolean().optional().default(false),
  saveHistory: z.boolean().optional().default(false),
});

const codeSnippetCreateSchema = z.object({
  title: nonEmptyStr(200),
  language: optionalStr(40).default('javascript'),
  code: z.string().max(200000).default(''),
  pinned: z.union([z.boolean(), z.number()]).optional(),
});

const codeSnippetUpdateSchema = codeSnippetCreateSchema.extend({
  id: idSchema,
});

const vaultArchiveCreateSchema = z.object({
  title: nonEmptyStr(200),
  sourcePaths: z.array(nonEmptyStr(1000)).min(1).max(200),
  format: z.enum(['zip', 'tgz', 'osvault']).default('zip'),
  respectGitignore: z.boolean().optional().default(true),
  excludeNodeModules: z.boolean().optional().default(true),
});

const vaultSecuritySettingsSchema = z.object({
  lockEnabled: z.boolean(),
});

const vaultPinSchema = z.string().trim().min(4).max(32);
const vaultApiPassphraseSchema = z.string().trim().min(6).max(128);
const vaultImportPathsSchema = z.array(nonEmptyStr(1000)).min(1).max(500);
const vaultFolderNameSchema = nonEmptyStr(120);

module.exports = {
  idSchema,
  processIdSchema,
  taskCreateSchema,
  taskUpdateSchema,
  projectCreateSchema,
  projectUpdateSchema,
  memoryCreateSchema,
  memoryUpdateSchema,
  noteCreateSchema,
  noteUpdateSchema,
  reminderCreateSchema,
  calendarRangeSchema,
  desktopSettingsSchema,
  wellnessSettingsSchema,
  automationSettingsSchema,
  workspaceSettingsSchema,
  focusSessionSchema,
  backupNameSchema,
  vaultCreateSchema,
  vaultSecretCreateSchema,
  recentNotificationsLimitSchema,
  appIdSchema,
  appListRefreshSchema,
  ftsSearchSchema,
  codeSnippetCreateSchema,
  codeSnippetUpdateSchema,
  vaultArchiveCreateSchema,
  vaultSecuritySettingsSchema,
  vaultPinSchema,
  vaultApiPassphraseSchema,
  vaultImportPathsSchema,
  vaultFolderNameSchema,
};
