<div align="center">

# Operating System

**A 3D Glassmorphic Personal Productivity Desktop Application**

[![Version](https://img.shields.io/badge/version-1.0.0-38bdf8?style=for-the-badge)](https://github.com/sickykumar/my-operating-system-app/releases)
[![Electron](https://img.shields.io/badge/Electron-41-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![SQLite](https://img.shields.io/badge/SQLite-Local--First-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Author](https://img.shields.io/badge/Author-Sicky%20Kumar-6366f1?style=for-the-badge)](https://github.com/sickykumar)

*Plan · Do · Remember — 100% Offline-First, Privacy-First, Zero Mandatory Cloud*

</div>



<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/44045cac-a72c-47e1-852d-e35a42c79b7f" />


<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/b19d56cf-fce1-472f-8822-db6c63cf8b9b" />


<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/e8a914cb-2c35-4798-a618-e66c210145a1" />


<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/02adf47d-ace8-4087-a688-c2ad211d4296" />


<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/3402f2df-e447-44b6-b55c-69d7ff75ac02" />




---

## Overview

**Operating System** is a local-first personal productivity desktop workspace built with **Electron**, **React**, **Vite**, **Tailwind CSS**, **Framer Motion**, **Zustand**, and **SQLite (`better-sqlite3`)**. It combines a responsive 3D glassmorphic interface with a fast local knowledge & task engine, system monitoring, ambient music playback, and native Windows desktop integration.

---

## Key Features

### Productivity & Knowledge Core
- **Dynamic Home Dashboard**: Live stat cards, real-time clock, interactive **Today's Work** circular progress ring (mouse-drag & wheel adjustable, persisted to SQLite), and instant task completion sync.
- **Daily Work & Tasks**: Full CRUD, priorities, deadlines, categories, recurring tasks, focus timer (`SmartFocusPopover`), and daily/weekly work history.
- **Personal Memory & Notes**: SQLite **FTS5** full-text search, custom categories, multi-tag filtering, pin/archive support, and project linking.
- **Projects Workspace**: Track project progress, link tasks and notes, and manage project resources.
- **Reminders & Calendar**: Monthly/list schedule view, snooze controls, recurring reminders, and background native Windows desktop notifications.
- **Personal Vault**: Save files, bookmarks, and encrypted secrets (via Electron `safeStorage`).
- **Global Search (`Ctrl + K`) & Quick Capture (`Ctrl + Shift + Space`)**: Instant search and capture from anywhere in the app or desktop.

### Desktop Experience & Customization
- **3D Glassmorphic UI & Theme Customizer**: Switch global themes, gradients, fonts, and font sizes in real time.
- **3D Local Music Player**: Play local audio folders/files (`mp3`, `wav`, `ogg`, `flac`, `m4a`, `aac`, `webm`) with auto-restored playlists.
- **System Monitor & Storage Manager**: Live CPU/RAM/process snapshot, BIOS info, temporary file cleanup, and Windows app launcher.
- **Wellness & Automation**: Configurable break/hydration reminders, daily work briefing, and system tray minimization.
- **Data Safety & Auto-Updates**: Automatic & manual SQLite backups with 1-click restore, JSON export/import, and built-in `electron-updater` support via GitHub Releases.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Desktop Runtime | Electron 41 (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) |
| Frontend | React 19, Vite 8, Tailwind CSS 4, Framer Motion, Lucide React |
| State Management | Zustand |
| Database & Validation | `better-sqlite3` (WAL + FTS5) & Zod |
| Packaging & Updates | `electron-builder` (NSIS x64, `maximum` compression) & `electron-updater` |

---

## Project Structure

```text
Operating System/
├── build/                 # App icons (icon.ico, icon.png)
├── electron/              # Main process, preload bridge, SQLite db, IPC validators, updater
│   ├── main.js
│   ├── preload.js
│   ├── db.js
│   ├── updater.js
│   └── validators.js
├── src/
│   ├── components/
│   │   ├── dashboard/     # Home dashboard & interactive progress ring
│   │   ├── layout/        # Custom TitleBar & responsive Sidebar
│   │   ├── modals/        # Global Search & Quick Capture modals
│   │   ├── music-player/  # 3D local audio player & settings
│   │   ├── theme-customizer/ # Global theme & font switcher
│   │   ├── views/         # Tasks, Projects, Memory, Reminders, Vault, Settings
│   │   └── visuals/       # 3D SVG icons & hero wave visuals
│   └── store/             # Zustand app store
├── package.json
└── vite.config.js
```

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended)
- **Windows 10/11** (for native Windows NSIS build, tray, and storage/system tools)

### Installation & Development

```bash
# 1. Install dependencies
npm install

# 2. Rebuild native SQLite module for Electron (if needed)
npm run rebuild

# 3. Start Vite + Electron in development mode
npm run dev
```

### Build & Compressed Release

```bash
# Build Vite production bundle + compressed Windows NSIS installer into release/
npm run dist
```

The compressed installer (`Operating System Setup <version>.exe`), `latest.yml`, and `.blockmap` files are generated in `release/`.

### Publishing Releases & Auto-Updates

This project is configured with `electron-builder` + `electron-updater` targeting GitHub Releases (`sickykumar/my-operating-system-app`):

1. Bump `"version"` in `package.json` (e.g. `1.0.1`).
2. Set your GitHub Personal Access Token (`GH_TOKEN`) in the environment.
3. Run:
   ```bash
   npm run release
   ```
4. Users can check, download, and install updates directly from **Settings -> General & Data -> App Updates & Release** (or automatically in the background on packaged startup).

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + K` | Open Global Search |
| `Ctrl + Shift + Space` | Open Quick Capture from anywhere on desktop |

---

## Author

**Sicky Kumar**  
GitHub: [https://github.com/sickykumar/my-operating-system-app](https://github.com/sickykumar/my-operating-system-app)
