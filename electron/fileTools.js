const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { shell } = require('electron');

const SKIP_DIRS = new Set(['node_modules', '.git', '$recycle.bin', 'system volume information']);

function walkFiles(rootDir, maxFiles = 15000) {
  const files = [];
  const stack = [path.resolve(rootDir)];
  while (stack.length > 0 && files.length < maxFiles) {
    const dir = stack.pop();
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (files.length >= maxFiles) break;
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name.toLowerCase())) {
          stack.push(full);
        }
      } else if (entry.isFile()) {
        try {
          const stat = fs.statSync(full);
          if (stat.size > 0) {
            files.push({
              path: full,
              name: entry.name,
              size: stat.size,
              mtimeMs: stat.mtimeMs,
            });
          }
        } catch {
          // Ignore unreadable file
        }
      }
    }
  }
  return files;
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function findDuplicates(folderPath) {
  if (!folderPath || !fs.existsSync(folderPath)) {
    throw new Error('Selected folder does not exist.');
  }
  const allFiles = walkFiles(folderPath);
  const bySize = new Map();
  for (const file of allFiles) {
    if (!bySize.has(file.size)) bySize.set(file.size, []);
    bySize.get(file.size).push(file);
  }

  const byHash = new Map();
  for (const [, sameSize] of bySize.entries()) {
    if (sameSize.length < 2) continue;
    for (const file of sameSize) {
      try {
        const digest = await sha256File(file.path);
        const key = `${file.size}:${digest}`;
        if (!byHash.has(key)) byHash.set(key, []);
        byHash.get(key).push(file);
      } catch {
        // Ignore unreadable file
      }
    }
  }

  const groups = [];
  let wastedBytes = 0;
  for (const [key, items] of byHash.entries()) {
    if (items.length < 2) continue;
    items.sort((a, b) => a.mtimeMs - b.mtimeMs);
    const size = items[0].size;
    wastedBytes += size * (items.length - 1);
    groups.push({
      id: key,
      size,
      files: items,
    });
  }

  groups.sort((a, b) => b.size * (b.files.length - 1) - a.size * (a.files.length - 1));
  return {
    scannedCount: allFiles.length,
    groupCount: groups.length,
    wastedBytes,
    groups: groups.slice(0, 200),
  };
}

async function trashFiles(filePaths = []) {
  let deleted = 0;
  const failed = [];
  for (const p of filePaths) {
    try {
      if (p && fs.existsSync(p)) {
        await shell.trashItem(path.resolve(p));
        deleted += 1;
      }
    } catch (err) {
      failed.push({ path: p, error: err?.message || 'Unable to move to Recycle Bin' });
    }
  }
  return { deleted, failed };
}

function listFilesForRename(folderPath) {
  if (!folderPath || !fs.existsSync(folderPath)) return [];
  const entries = fs.readdirSync(folderPath, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => {
      const full = path.join(folderPath, e.name);
      const stat = fs.statSync(full);
      return {
        path: full,
        name: e.name,
        ext: path.extname(e.name),
        size: stat.size,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function applyBulkRename(operations = []) {
  let renamed = 0;
  const errors = [];
  for (const op of operations) {
    const src = path.resolve(String(op?.from || ''));
    const newName = path.basename(String(op?.toName || '').trim());
    if (!src || !newName || !fs.existsSync(src)) continue;
    const dest = path.join(path.dirname(src), newName);
    if (src === dest) continue;
    if (fs.existsSync(dest)) {
      errors.push(`${newName} already exists`);
      continue;
    }
    try {
      fs.renameSync(src, dest);
      renamed += 1;
    } catch (err) {
      errors.push(`${path.basename(src)}: ${err?.message || 'Rename failed'}`);
    }
  }
  return { renamed, errors };
}

module.exports = {
  findDuplicates,
  trashFiles,
  listFilesForRename,
  applyBulkRename,
};
