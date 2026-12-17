import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import vaultArchives from '../electron/vaultArchives.js';

describe('vaultArchives.collectFilesFromSources', () => {
  it('excludes node_modules, .git, and .gitignore patterns', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'os-vault-test-'));
    try {
      fs.writeFileSync(path.join(tmp, '.gitignore'), 'dist/\n*.log\n.env\n');
      fs.writeFileSync(path.join(tmp, 'index.js'), 'console.log(1);');
      fs.writeFileSync(path.join(tmp, 'debug.log'), 'secret log');
      fs.writeFileSync(path.join(tmp, '.env'), 'API_KEY=123');

      fs.mkdirSync(path.join(tmp, 'node_modules', 'pkg'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'node_modules', 'pkg', 'index.js'), 'module.exports = {}');

      fs.mkdirSync(path.join(tmp, '.git'), { recursive: true });
      fs.writeFileSync(path.join(tmp, '.git', 'HEAD'), 'ref: refs/heads/main');

      fs.mkdirSync(path.join(tmp, 'dist'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'dist', 'bundle.js'), 'built');

      const { files } = vaultArchives.collectFilesFromSources([tmp], true, true);
      const rels = files.map((f) => f.relPath.replace(/\\/g, '/'));

      expect(rels.some((r) => r.endsWith('/index.js') && !r.includes('node_modules'))).toBe(true);
      expect(rels.some((r) => r.includes('node_modules'))).toBe(false);
      expect(rels.some((r) => r.includes('.git/'))).toBe(false);
      expect(rels.some((r) => r.includes('/dist/'))).toBe(false);
      expect(rels.some((r) => r.endsWith('.log'))).toBe(false);
      expect(rels.some((r) => r.endsWith('/.env'))).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
