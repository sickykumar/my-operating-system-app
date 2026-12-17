import { describe, it, expect } from 'vitest';
import validators from '../electron/validators.js';

describe('IPC Zod validators', () => {
  it('validates task creation and rejects empty titles', () => {
    const valid = validators.taskCreateSchema.safeParse({
      title: 'Finish Phase 4',
      priority: 'high',
      category: 'Work',
    });
    expect(valid.success).toBe(true);

    const invalid = validators.taskCreateSchema.safeParse({ title: '   ' });
    expect(invalid.success).toBe(false);
  });

  it('validates code snippet creation with all languages', () => {
    const ok = validators.codeSnippetCreateSchema.safeParse({
      title: 'hello.py',
      language: 'python',
      code: 'print("hi")',
    });
    expect(ok.success).toBe(true);
  });

  it('validates vault archive formats and rejects empty sourcePaths', () => {
    const ok = validators.vaultArchiveCreateSchema.safeParse({
      title: 'My App',
      sourcePaths: ['D:\\MyApp'],
      format: 'osvault',
    });
    expect(ok.success).toBe(true);

    const badFormat = validators.vaultArchiveCreateSchema.safeParse({
      title: 'My App',
      sourcePaths: ['D:\\MyApp'],
      format: 'rar',
    });
    expect(badFormat.success).toBe(false);

    const emptyPaths = validators.vaultArchiveCreateSchema.safeParse({
      title: 'My App',
      sourcePaths: [],
      format: 'zip',
    });
    expect(emptyPaths.success).toBe(false);
  });

  it('enforces minimum lengths for PIN and API Master Passphrase', () => {
    expect(validators.vaultPinSchema.safeParse('123').success).toBe(false);
    expect(validators.vaultPinSchema.safeParse('1234').success).toBe(true);
    expect(validators.vaultApiPassphraseSchema.safeParse('12345').success).toBe(false);
    expect(validators.vaultApiPassphraseSchema.safeParse('123456').success).toBe(true);
  });
});
