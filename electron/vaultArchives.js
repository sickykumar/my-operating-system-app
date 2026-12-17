const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { app, safeStorage } = require('electron');

const ALWAYS_IGNORED_DIRS = new Set(['node_modules', '.git']);
const ALWAYS_IGNORED_FILES = new Set(['thumbs.db', '.ds_store', 'desktop.ini']);

function globToRegex(pattern) {
  let p = String(pattern || '').trim().replace(/\\/g, '/');
  if (!p) return null;
  const dirOnly = p.endsWith('/');
  if (dirOnly) p = p.slice(0, -1);
  const anchored = p.startsWith('/');
  if (anchored) p = p.slice(1);

  const escaped = p
    .replace(/[.+^${}()|[\]]/g, '\\$&')
    .replace(/\*\*/g, '::DOUBLE_STAR::')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/::DOUBLE_STAR::/g, '.*');

  const prefix = anchored ? '^' : '(?:^|.*/)';
  const suffix = dirOnly ? '(?:/.*)?$' : '(?:/.*)?$';
  return new RegExp(`${prefix}${escaped}${suffix}`, 'i');
}

function loadGitignoreRules(dirPath) {
  const gitignorePath = path.join(dirPath, '.gitignore');
  if (!fs.existsSync(gitignorePath)) return [];
  try {
    const raw = fs.readFileSync(gitignorePath, 'utf8');
    const rules = [];
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const negated = trimmed.startsWith('!');
      const pattern = negated ? trimmed.slice(1).trim() : trimmed;
      const regex = globToRegex(pattern);
      if (regex) rules.push({ negated, regex });
    }
    return rules;
  } catch {
    return [];
  }
}

function isIgnoredByRules(relPosix, rules) {
  let ignored = false;
  for (const rule of rules) {
    if (rule.regex.test(relPosix)) {
      ignored = !rule.negated;
    }
  }
  return ignored;
}

function collectFilesFromSources(sourcePaths, respectGitignore = true, excludeNodeModules = true) {
  const collected = [];
  let skippedCount = 0;

  const walk = (absPath, relBase, inheritedRules) => {
    let stat;
    try {
      stat = fs.lstatSync(absPath);
    } catch {
      return;
    }
    if (stat.isSymbolicLink()) return;

    const name = path.basename(absPath);
    const lowerName = name.toLowerCase();

    if (stat.isDirectory()) {
      if (lowerName === '.git' || (excludeNodeModules && ALWAYS_IGNORED_DIRS.has(lowerName))) {
        skippedCount += 1;
        return;
      }
      const relPosix = relBase.replace(/\\/g, '/');
      if (respectGitignore && relPosix && isIgnoredByRules(relPosix, inheritedRules)) {
        skippedCount += 1;
        return;
      }

      const localRules = respectGitignore ? [...inheritedRules, ...loadGitignoreRules(absPath)] : inheritedRules;
      let entries = [];
      try {
        entries = fs.readdirSync(absPath);
      } catch {
        return;
      }
      for (const entry of entries) {
        const childAbs = path.join(absPath, entry);
        const childRel = relBase ? path.join(relBase, entry) : entry;
        walk(childAbs, childRel, localRules);
      }
      return;
    }

    if (stat.isFile()) {
      if (ALWAYS_IGNORED_FILES.has(lowerName)) {
        skippedCount += 1;
        return;
      }
      const relPosix = relBase.replace(/\\/g, '/');
      if (respectGitignore && isIgnoredByRules(relPosix, inheritedRules)) {
        skippedCount += 1;
        return;
      }
      collected.push({ absPath, relPath: relBase || name, size: stat.size });
    }
  };

  for (const rawSource of sourcePaths) {
    const abs = path.resolve(String(rawSource || ''));
    if (!fs.existsSync(abs)) continue;
    const stat = fs.lstatSync(abs);
    if (stat.isDirectory()) {
      const rootName = path.basename(abs);
      const rootRules = respectGitignore ? loadGitignoreRules(abs) : [];
      let entries = [];
      try {
        entries = fs.readdirSync(abs);
      } catch {
        entries = [];
      }
      for (const entry of entries) {
        walk(path.join(abs, entry), path.join(rootName, entry), rootRules);
      }
    } else if (stat.isFile()) {
      collected.push({ absPath: abs, relPath: path.basename(abs), size: stat.size });
    }
  }

  return { files: collected, skippedCount };
}

function createZipFromDir(sourceDir, destZip) {
  return new Promise((resolve, reject) => {
    const safeSrc = sourceDir.replace(/'/g, "''");
    const safeDest = destZip.replace(/'/g, "''");
    const ps = `
Add-Type -AssemblyName System.IO.Compression.FileSystem
if (Test-Path -LiteralPath '${safeDest}') { Remove-Item -LiteralPath '${safeDest}' -Force }
[System.IO.Compression.ZipFile]::CreateFromDirectory('${safeSrc}', '${safeDest}', [System.IO.Compression.CompressionLevel]::Optimal, $false)
`;
    const encoded = Buffer.from(ps, 'utf16le').toString('base64');
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, timeout: 120_000 }, (err, _out, stderr) => {
      if (err) {
        reject(new Error(stderr?.trim() || err.message));
        return;
      }
      resolve();
    });
  });
}

function extractZipToDir(zipPath, destDir) {
  return new Promise((resolve, reject) => {
    const safeZip = zipPath.replace(/'/g, "''");
    const safeDest = destDir.replace(/'/g, "''");
    const ps = `
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::ExtractToDirectory('${safeZip}', '${safeDest}', $true)
`;
    const encoded = Buffer.from(ps, 'utf16le').toString('base64');
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, timeout: 120_000 }, (err, _out, stderr) => {
      if (err) {
        reject(new Error(stderr?.trim() || err.message));
        return;
      }
      resolve();
    });
  });
}

function buildTarBuffer(files) {
  const blocks = [];
  for (const file of files) {
    const content = fs.readFileSync(file.absPath);
    const namePosix = file.relPath.replace(/\\/g, '/').slice(0, 100);
    const header = Buffer.alloc(512, 0);
    header.write(namePosix, 0, 100, 'utf8');
    header.write('0000644\0', 100, 8, 'ascii');
    header.write('0000000\0', 108, 8, 'ascii');
    header.write('0000000\0', 116, 8, 'ascii');
    header.write(`${content.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'ascii');
    const mtimeOct = Math.floor(Date.now() / 1000).toString(8).padStart(11, '0');
    header.write(`${mtimeOct}\0`, 136, 12, 'ascii');
    header.write('        ', 148, 8, 'ascii');
    header.write('0', 156, 1, 'ascii');
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');

    let sum = 0;
    for (let i = 0; i < 512; i += 1) sum += header[i];
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');
    blocks.push(header);
    blocks.push(content);
    const rem = content.length % 512;
    if (rem > 0) blocks.push(Buffer.alloc(512 - rem, 0));
  }
  blocks.push(Buffer.alloc(1024, 0));
  return Buffer.concat(blocks);
}

function extractTarGzToDir(tgzPath, destDir) {
  const gz = fs.readFileSync(tgzPath);
  const tar = zlib.gunzipSync(gz);
  let offset = 0;
  const resolvedDest = path.resolve(destDir);
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    offset += 512;
    const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    if (!rawName) break;
    const sizeOct = header.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim();
    const size = parseInt(sizeOct, 8) || 0;
    const typeFlag = header.subarray(156, 157).toString('ascii');
    const content = tar.subarray(offset, offset + size);
    const padded = Math.ceil(size / 512) * 512;
    offset += padded;

    if (typeFlag === '0' || typeFlag === '\0' || typeFlag === '') {
      const target = path.resolve(resolvedDest, rawName);
      if (!target.startsWith(resolvedDest + path.sep) && target !== resolvedDest) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
  }
}

function encryptBufferWithSafeStorage(plainBuffer) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows SafeStorage encryption is unavailable on this device.');
  }
  const aesKey = crypto.randomBytes(32);
  const wrappedKey = safeStorage.encryptString(aesKey.toString('hex'));
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  const header = Buffer.alloc(8);
  header.write('OSV1', 0, 4, 'ascii');
  header.writeUInt32BE(wrappedKey.length, 4);
  return Buffer.concat([header, wrappedKey, iv, tag, encrypted]);
}

function decryptBufferWithSafeStorage(encBuffer) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows SafeStorage decryption is unavailable on this device.');
  }
  if (encBuffer.subarray(0, 4).toString('ascii') !== 'OSV1') {
    throw new Error('Invalid encrypted vault archive format.');
  }
  const keyLen = encBuffer.readUInt32BE(4);
  let pos = 8;
  const wrappedKey = encBuffer.subarray(pos, pos + keyLen);
  pos += keyLen;
  const iv = encBuffer.subarray(pos, pos + 12);
  pos += 12;
  const tag = encBuffer.subarray(pos, pos + 16);
  pos += 16;
  const ciphertext = encBuffer.subarray(pos);

  const aesKeyHex = safeStorage.decryptString(wrappedKey);
  const aesKey = Buffer.from(aesKeyHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

async function createVaultArchive({ title, sourcePaths, format = 'zip', respectGitignore = true, excludeNodeModules = true }) {
  const { files, skippedCount } = collectFilesFromSources(sourcePaths, respectGitignore, excludeNodeModules);
  if (files.length === 0) {
    throw new Error('No eligible code files found (all selected files were ignored or empty).');
  }

  const archivesDir = path.join(app.getPath('userData'), 'vault-archives');
  fs.mkdirSync(archivesDir, { recursive: true });
  const slug = String(title || 'project')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'project';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');

  const ext = format === 'osvault' ? 'osvault' : format === 'tgz' ? 'tar.gz' : 'zip';
  const destPath = path.join(archivesDir, `${slug}-${stamp}.${ext}`);

  if (format === 'tgz') {
    const tarBuf = buildTarBuffer(files);
    const gzBuf = zlib.gzipSync(tarBuf, { level: 9 });
    fs.writeFileSync(destPath, gzBuf);
  } else {
    const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'os-vault-stage-'));
    const tempZip = path.join(os.tmpdir(), `os-vault-${Date.now()}.zip`);
    try {
      for (const file of files) {
        const target = path.join(stageDir, file.relPath);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(file.absPath, target);
      }
      await createZipFromDir(stageDir, format === 'zip' ? destPath : tempZip);
      if (format === 'osvault') {
        const zipBuf = fs.readFileSync(tempZip);
        const encBuf = encryptBufferWithSafeStorage(zipBuf);
        fs.writeFileSync(destPath, encBuf);
      }
    } finally {
      fs.rmSync(stageDir, { recursive: true, force: true });
      if (fs.existsSync(tempZip)) fs.rmSync(tempZip, { force: true });
    }
  }

  const stat = fs.statSync(destPath);
  return {
    archivePath: destPath,
    fileCount: files.length,
    skippedCount,
    sizeBytes: stat.size,
    encrypted: format === 'osvault',
  };
}

async function extractVaultArchive(archiveRow, targetDir) {
  if (!archiveRow?.archive_path || !fs.existsSync(archiveRow.archive_path)) {
    throw new Error('Archive file not found on disk.');
  }
  fs.mkdirSync(targetDir, { recursive: true });
  if (archiveRow.format === 'tgz') {
    extractTarGzToDir(archiveRow.archive_path, targetDir);
    return targetDir;
  }
  if (archiveRow.format === 'osvault') {
    const tempZip = path.join(os.tmpdir(), `os-vault-dec-${Date.now()}.zip`);
    try {
      const encBuf = fs.readFileSync(archiveRow.archive_path);
      const plainZip = decryptBufferWithSafeStorage(encBuf);
      fs.writeFileSync(tempZip, plainZip);
      await extractZipToDir(tempZip, targetDir);
    } finally {
      if (fs.existsSync(tempZip)) fs.rmSync(tempZip, { force: true });
    }
    return targetDir;
  }
  await extractZipToDir(archiveRow.archive_path, targetDir);
  return targetDir;
}

module.exports = {
  collectFilesFromSources,
  createVaultArchive,
  extractVaultArchive,
};
