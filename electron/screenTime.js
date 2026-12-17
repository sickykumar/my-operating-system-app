const { execFile } = require('child_process');
const db = require('./db');

const CATEGORY_RULES = [
  { cat: 'Coding', match: ['code', 'cursor', 'webstorm', 'pycharm', 'idea64', 'devenv', 'windowsterminal', 'powershell', 'pwsh', 'cmd', 'git', 'postman', 'insomnia'] },
  { cat: 'Browsing', match: ['chrome', 'msedge', 'firefox', 'brave', 'opera', 'arc'] },
  { cat: 'Communication', match: ['whatsapp', 'telegram', 'discord', 'slack', 'teams', 'zoom', 'outlook', 'thunderbird'] },
  { cat: 'Productivity', match: ['operating system', 'electron', 'notion', 'obsidian', 'winword', 'excel', 'powerpnt', 'acrord32', 'explorer'] },
  { cat: 'Media', match: ['vlc', 'spotify', 'mpv', 'wmplayer', 'photos'] },
];

function categorizeApp(procName, title) {
  const hay = `${procName || ''} ${title || ''}`.toLowerCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.match.some((kw) => hay.includes(kw))) return rule.cat;
  }
  return 'Other';
}

const FG_SCRIPT = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class WinFg {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
}
"@
$hwnd = [WinFg]::GetForegroundWindow()
if ($hwnd -eq [IntPtr]::Zero) { exit 0 }
[uint32]$procId = 0
[WinFg]::GetWindowThreadProcessId($hwnd, [ref]$procId) | Out-Null
$sb = New-Object System.Text.StringBuilder 256
[WinFg]::GetWindowText($hwnd, $sb, 256) | Out-Null
$p = Get-Process -Id $procId -ErrorAction SilentlyContinue
if ($p) {
  [PSCustomObject]@{ name=$p.ProcessName; title=$sb.ToString() } | ConvertTo-Json -Compress
}
`;

function sampleActiveWindow() {
  if (process.platform !== 'win32') return Promise.resolve(null);
  return new Promise((resolve) => {
    const encoded = Buffer.from(FG_SCRIPT, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true, timeout: 6000 },
      (err, stdout) => {
        if (err || !stdout?.trim()) {
          resolve(null);
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim()));
        } catch {
          resolve(null);
        }
      }
    );
  });
}

let timer = null;
let sampling = false;

async function tick(intervalSeconds = 15) {
  if (sampling) return;
  sampling = true;
  try {
    if (!db.getScreenTimeEnabled()) return;
    const active = await sampleActiveWindow();
    if (!active?.name) return;
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    db.recordScreenTime({
      date,
      appName: active.name,
      category: categorizeApp(active.name, active.title),
      seconds: intervalSeconds,
      lastTitle: active.title || '',
    });
  } catch {
    // Ignore transient sampling errors
  } finally {
    sampling = false;
  }
}

function startTracker(intervalSeconds = 15) {
  if (timer) return;
  timer = setInterval(() => tick(intervalSeconds), intervalSeconds * 1000);
}

function stopTracker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = {
  startTracker,
  stopTracker,
};
