import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderLock,
  Plus,
  ExternalLink,
  FileText,
  Globe,
  FileArchive,
  KeyRound,
  Trash2,
  Search,
  Lock,
  Unlock,
  ShieldCheck,
  Fingerprint,
  EyeOff,
  X,
  FolderUp,
  FolderOpen,
  Files,
  Folder,
  ArrowLeft,
  Share2,
  Download,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  Send,
  Copy,
  HardDrive,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { VaultSecretsPanel } from './VaultSecretsPanel';
import { VaultArchivesPanel } from './VaultArchivesPanel';

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i;
const isImageFile = (filePath) => IMAGE_EXT_RE.test(String(filePath || ''));
const toVaultImageUrl = (filePath) => `os-vault-file://local?path=${encodeURIComponent(filePath)}`;

export function VaultView() {
  const vaultItems = useAppStore((s) => s.dashboard.vaultItems);
  const openQuickModal = useAppStore((s) => s.openQuickModal);
  const openVaultItem = useAppStore((s) => s.openVaultItem);
  const importVaultPaths = useAppStore((s) => s.importVaultPaths);
  const deleteVaultItem = useAppStore((s) => s.deleteVaultItem);
  const deleteVaultFolder = useAppStore((s) => s.deleteVaultFolder);

  const [filesDragging, setFilesDragging] = useState(false);
  const [filesImportStatus, setFilesImportStatus] = useState('');
  const [filesImporting, setFilesImporting] = useState(false);
  const [openFolder, setOpenFolder] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [shareModal, setShareModal] = useState(null); // { title, urlOrPath, filePaths, isFolder, folderObj, itemObj }
  const [shareBusy, setShareBusy] = useState(false);
  const [storageInfo, setStorageInfo] = useState({ storagePath: '', totalBytes: 0, fileCount: 0 });
  const [movingStorage, setMovingStorage] = useState(false);

  const [activeSection, setActiveSection] = useState(null); // null | 'files' | 'links' | 'archives' | 'secrets'
  const [unlockedSections, setUnlockedSections] = useState({
    files: false,
    links: false,
    archives: false,
    secrets: false,
  });
  const [securityStatus, setSecurityStatus] = useState({
    hasPin: false,
    hasApiPassphrase: false,
    windowsHelloAvailable: false,
  });
  const [archiveCount, setArchiveCount] = useState(0);
  const [secretCount, setSecretCount] = useState(0);
  const [query, setQuery] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [openError, setOpenError] = useState('');

  // Modal for Factor-2 Master Key (API Keys) or fallback PIN
  const [authModal, setAuthModal] = useState(null); // null | { mode: 'api-set' | 'api-verify' | 'pin-set' | 'pin-verify', targetSection }
  const [passInput, setPassInput] = useState('');

  useEffect(() => {
    window.osApi?.vaultSecurity?.getStatus?.().then((s) => {
      if (s) setSecurityStatus(s);
    }).catch(() => {});
    window.osApi?.vaultArchives?.list?.().then((list) => {
      if (Array.isArray(list)) setArchiveCount(list.length);
    }).catch(() => {});
    window.osApi?.data?.listVaultSecrets?.().then((res) => {
      if (Array.isArray(res?.secrets)) setSecretCount(res.secrets.length);
    }).catch(() => {});
    window.osApi?.vaultStorage?.getInfo?.().then((info) => {
      if (info) setStorageInfo(info);
    }).catch(() => {});
  }, [activeSection, vaultItems.length]);

  const fileItems = useMemo(
    () => vaultItems.filter((v) => (v.item_type || '').toLowerCase() !== 'link'),
    [vaultItems]
  );
  const linkItems = useMemo(
    () => vaultItems.filter((v) => (v.item_type || '').toLowerCase() === 'link'),
    [vaultItems]
  );

  const folderGroups = useMemo(() => {
    const map = new Map();
    for (const item of fileItems) {
      const folderName = (item.category || 'Document').trim() || 'Document';
      if (!map.has(folderName)) map.set(folderName, []);
      map.get(folderName).push(item);
    }
    const q = query.trim().toLowerCase();
    return Array.from(map.entries())
      .map(([name, items]) => ({
        name,
        items,
        imageCount: items.filter((i) => isImageFile(i.url_or_path)).length,
      }))
      .filter((g) => !q || g.name.toLowerCase().includes(q) || g.items.some((i) => i.title.toLowerCase().includes(q)));
  }, [fileItems, query]);

  const activeFolderItems = useMemo(() => {
    if (!openFolder) return [];
    const group = folderGroups.find((g) => g.name === openFolder);
    const items = group ? group.items : [];
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        (v.url_or_path || '').toLowerCase().includes(q)
    );
  }, [openFolder, folderGroups, query]);

  const visibleItems = useMemo(() => {
    const base = activeSection === 'links' ? linkItems : fileItems;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q) ||
        (v.url_or_path || '').toLowerCase().includes(q)
    );
  }, [activeSection, fileItems, linkItems, query]);

  const anyUnlocked = Object.values(unlockedSections).some(Boolean);

  const hideAllSections = () => {
    setActiveSection(null);
    setOpenFolder(null);
    setPreviewImage(null);
    setUnlockedSections({ files: false, links: false, archives: false, secrets: false });
    setQuery('');
    setAuthError('');
  };

  const handleCategoryClick = async (sectionId) => {
    setAuthError('');
    setOpenError('');

    // Clicking an already open & unlocked section hides it again
    if (activeSection === sectionId && unlockedSections[sectionId]) {
      setActiveSection(null);
      setUnlockedSections((prev) => ({ ...prev, [sectionId]: false }));
      return;
    }

    // If already unlocked in this session, switch straight to it
    if (unlockedSections[sectionId]) {
      setActiveSection(sectionId);
      return;
    }

    if (!window.osApi?.vaultSecurity?.unlockWindowsHello) {
      setAuthError('Security bridge unavailable. Please restart the Electron app.');
      return;
    }

    setAuthBusy(true);
    try {
      const res = await window.osApi.vaultSecurity.unlockWindowsHello();
      if (res?.verified) {
        if (sectionId === 'secrets') {
          // API Keys require Factor 2: Master Passphrase on top of Windows Hello
          const latestStatus = await window.osApi.vaultSecurity.getStatus();
          setSecurityStatus(latestStatus);
          setPassInput('');
          setAuthModal({
            mode: latestStatus.hasApiPassphrase ? 'api-verify' : 'api-set',
            targetSection: 'secrets',
          });
          return;
        }
        setUnlockedSections((prev) => ({ ...prev, [sectionId]: true }));
        setActiveSection(sectionId);
        return;
      }

      if (res?.fallbackRequired) {
        const latestStatus = await window.osApi.vaultSecurity.getStatus();
        setSecurityStatus(latestStatus);
        setPassInput('');
        setAuthModal({
          mode: latestStatus.hasPin ? 'pin-verify' : 'pin-set',
          targetSection: sectionId,
        });
        return;
      }

      setAuthError(
        res?.status === 'Canceled'
          ? 'Windows Hello verification was canceled. Content remains hidden.'
          : `Windows Hello verification failed (${res?.status || 'Denied'}).`
      );
    } catch (err) {
      setAuthError(err?.message || 'Unable to verify Windows Hello.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!authModal) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      if (authModal.mode === 'api-set') {
        if (!window.osApi?.vaultSecurity?.setApiPassphrase) {
          setAuthError('Security bridge is out of date. Please completely close and restart the Electron app.');
          return;
        }
        if (passInput.trim().length < 6) {
          setAuthError('Master Key Passphrase must be at least 6 characters.');
          return;
        }
        const next = await window.osApi.vaultSecurity.setApiPassphrase(passInput.trim());
        setSecurityStatus(next);
        setUnlockedSections((prev) => ({ ...prev, secrets: true }));
        setActiveSection('secrets');
        setAuthModal(null);
      } else if (authModal.mode === 'api-verify') {
        if (!window.osApi?.vaultSecurity?.verifyApiPassphrase) {
          setAuthError('Security bridge is out of date. Please completely close and restart the Electron app.');
          return;
        }
        const res = await window.osApi.vaultSecurity.verifyApiPassphrase(passInput.trim());
        if (!res?.verified) {
          setAuthError('Incorrect Master Key Passphrase.');
          return;
        }
        setUnlockedSections((prev) => ({ ...prev, secrets: true }));
        setActiveSection('secrets');
        setAuthModal(null);
      } else if (authModal.mode === 'pin-set') {
        if (passInput.trim().length < 4) {
          setAuthError('Vault PIN must be at least 4 characters.');
          return;
        }
        const next = await window.osApi.vaultSecurity.setPin(passInput.trim());
        setSecurityStatus(next);
        if (authModal.targetSection === 'secrets') {
          setPassInput('');
          setAuthModal({
            mode: next.hasApiPassphrase ? 'api-verify' : 'api-set',
            targetSection: 'secrets',
          });
        } else {
          setUnlockedSections((prev) => ({ ...prev, [authModal.targetSection]: true }));
          setActiveSection(authModal.targetSection);
          setAuthModal(null);
        }
      } else if (authModal.mode === 'pin-verify') {
        const res = await window.osApi.vaultSecurity.verifyPin(passInput.trim());
        if (!res?.verified) {
          setAuthError('Incorrect Vault PIN.');
          return;
        }
        if (authModal.targetSection === 'secrets') {
          const latestStatus = await window.osApi.vaultSecurity.getStatus();
          setPassInput('');
          setAuthModal({
            mode: latestStatus.hasApiPassphrase ? 'api-verify' : 'api-set',
            targetSection: 'secrets',
          });
        } else {
          setUnlockedSections((prev) => ({ ...prev, [authModal.targetSection]: true }));
          setActiveSection(authModal.targetSection);
          setAuthModal(null);
        }
      }
    } catch (err) {
      setAuthError(err?.message || 'Verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const openItem = async (item) => {
    setOpenError('');
    try {
      await openVaultItem(item.id);
    } catch (error) {
      setOpenError(error.message || `Unable to open ${item.title}.`);
    }
  };

  const runBatchImport = async (paths) => {
    if (!paths?.length) return;
    if (!window.osApi?.data?.importVaultPaths) {
      setOpenError('Batch import bridge unavailable. Please restart the Electron app.');
      return;
    }
    setFilesImporting(true);
    setOpenError('');
    setFilesImportStatus('Scanning & adding files...');
    try {
      const res = await importVaultPaths(paths);
      const parts = [`Added ${res?.addedCount || 0} file(s)`];
      if (res?.duplicateCount > 0) parts.push(`${res.duplicateCount} already in Vault`);
      if (res?.skippedCount > 0) parts.push(`${res.skippedCount} ignored`);
      setFilesImportStatus(parts.join(' · '));
    } catch (err) {
      setOpenError(err?.message || 'Unable to import folder or files.');
      setFilesImportStatus('');
    } finally {
      setFilesImporting(false);
    }
  };

  const handleFilesDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setFilesDragging(false);
    const paths = window.osApi?.system?.getDroppedPaths?.(e.dataTransfer?.files) || [];
    if (paths.length === 0) {
      setOpenError('Could not read dropped folder/files. Try Upload Folder or Upload Multiple Files.');
      return;
    }
    await runBatchImport(paths);
  };

  const handleShareFileCopy = async (item) => {
    setShareModal({
      title: item.title,
      urlOrPath: item.url_or_path,
      isFolder: false,
      itemObj: item,
    });
  };

  const handleRevealFile = async (item) => {
    setOpenError('');
    try {
      await window.osApi?.system?.revealFile?.(item.url_or_path);
    } catch (err) {
      setOpenError(err?.message || 'Unable to reveal file in Explorer.');
    }
  };

  const handleShareFolderZip = async (folder) => {
    const filePaths = folder.items.map((i) => i.url_or_path).filter(Boolean);
    setShareModal({
      title: folder.name,
      filePaths,
      isFolder: true,
      folderObj: folder,
    });
  };

  const handleShareLink = async (item) => {
    setShareModal({
      title: item.title,
      urlOrPath: item.url_or_path,
      isFolder: false,
      isLink: true,
      itemObj: item,
    });
  };

  const handleChangeStorageFolder = async () => {
    if (!window.osApi?.vaultStorage?.chooseFolder) {
      setOpenError('Storage selector bridge unavailable. Please restart the Electron app.');
      return;
    }
    setMovingStorage(true);
    setOpenError('');
    try {
      const res = await window.osApi.vaultStorage.chooseFolder();
      if (res && !res.canceled) {
        setStorageInfo({
          storagePath: res.storagePath,
          totalBytes: res.totalBytes,
          fileCount: res.fileCount,
        });
        if (res.dashboard) {
          useAppStore.setState({ dashboard: res.dashboard });
        }
        setFilesImportStatus(`Vault storage moved to ${res.storagePath}`);
      }
    } catch (err) {
      setOpenError(err?.message || 'Unable to move Vault storage folder.');
    } finally {
      setMovingStorage(false);
    }
  };

  const formatStorageBytes = (bytes) => {
    if (!bytes) return '0 MB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const handleDeleteFolder = async (folderName, count, e) => {
    e?.stopPropagation?.();
    if (!window.confirm(`Delete folder "${folderName}" and all ${count} item(s) inside it from Vault?`)) {
      return;
    }
    setOpenError('');
    try {
      await deleteVaultFolder(folderName);
      if (openFolder === folderName) {
        setOpenFolder(null);
        setQuery('');
      }
      setFilesImportStatus(`Folder "${folderName}" deleted from Vault.`);
    } catch (err) {
      setOpenError(err?.message || 'Unable to delete folder.');
    }
  };

  const executeShareChannel = async (channel) => {
    if (!shareModal) return;
    setOpenError('');
    setShareBusy(true);
    try {
      if (channel === 'save-copy') {
        if (shareModal.isFolder) {
          const res = await window.osApi?.vaultArchives?.shareFolderZip?.({
            folderName: shareModal.title,
            filePaths: shareModal.filePaths,
          });
          if (res && !res.canceled) setFilesImportStatus(`Saved ZIP to ${res.filePath}`);
        } else if (shareModal.itemObj?.url_or_path) {
          const res = await window.osApi?.system?.saveFileCopy?.(shareModal.itemObj.url_or_path);
          if (res && !res.canceled) setFilesImportStatus(`Saved copy to ${res.filePath}`);
        }
        setShareModal(null);
        return;
      }

      if (channel === 'explorer' && shareModal.itemObj?.url_or_path) {
        await window.osApi?.system?.revealFile?.(shareModal.itemObj.url_or_path);
        setShareModal(null);
        return;
      }

      if (!window.osApi?.system?.shareTarget) {
        setOpenError('Share bridge unavailable. Please restart the Electron app.');
        return;
      }

      const res = await window.osApi.system.shareTarget({
        channel,
        title: shareModal.title,
        urlOrPath: shareModal.urlOrPath || '',
        filePaths: shareModal.filePaths || [],
      });
      if (res?.message) setFilesImportStatus(res.message);
      setShareModal(null);
    } catch (err) {
      setOpenError(err?.message || 'Unable to share.');
    } finally {
      setShareBusy(false);
    }
  };

  const cards = [
    {
      id: 'files',
      title: 'Files & Documents',
      subtitle: `${fileItems.length} hidden items`,
      badge: 'Windows Hello',
      icon: FileText,
      bg: 'linear-gradient(135deg, #0b3278 0%, #1557c0 52%, #06b6d4 100%)',
      shadow: '0 20px 40px -15px rgba(14, 165, 233, 0.5)',
    },
    {
      id: 'links',
      title: 'Saved Links',
      subtitle: `${linkItems.length} hidden links`,
      badge: 'Windows Hello',
      icon: Globe,
      bg: 'linear-gradient(135deg, #3b1d7a 0%, #6d28d9 52%, #a855f7 100%)',
      shadow: '0 20px 40px -15px rgba(139, 92, 246, 0.5)',
    },
    {
      id: 'archives',
      title: 'Project Archives',
      subtitle: `${archiveCount} hidden archives`,
      badge: 'Windows Hello',
      icon: FileArchive,
      bg: 'linear-gradient(135deg, #064e3b 0%, #059669 52%, #10b981 100%)',
      shadow: '0 20px 40px -15px rgba(16, 185, 129, 0.5)',
    },
    {
      id: 'secrets',
      title: 'API Keys & Secrets',
      subtitle: `${secretCount} encrypted keys`,
      badge: '2FA: Hello + Master Key',
      icon: KeyRound,
      bg: 'linear-gradient(135deg, #7c2d12 0%, #d97706 52%, #f43f5e 100%)',
      shadow: '0 20px 40px -15px rgba(245, 158, 11, 0.5)',
    },
  ];

  return (
    <div className="pb-20 md:pb-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
            <FolderLock className="w-6 h-6 text-cyan-400" />
            <span>Personal Vault</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            All files, links, archives, and API keys stay hidden until you unlock a section.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {anyUnlocked && (
            <button
              type="button"
              onClick={hideAllSections}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-semibold text-amber-200 hover:text-white cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Hide &amp; Lock All</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openQuickModal('vault')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Resource</span>
          </button>
        </div>
      </div>

      {/* 4 Vibrant 3D Category Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const isUnlocked = unlockedSections[card.id];
          const isActive = activeSection === card.id;
          return (
            <motion.button
              key={card.id}
              type="button"
              disabled={authBusy}
              whileHover={{ y: -4, scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => handleCategoryClick(card.id)}
              className={`relative overflow-hidden rounded-2xl p-5 text-left cursor-pointer transition-all border ${
                isActive ? 'border-white/50 ring-2 ring-cyan-300/40' : 'border-white/15'
              }`}
              style={{
                background: card.bg,
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.28), ${card.shadow}`,
              }}
            >
              <div className="pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/15 blur-xl" />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-lg">
                  <Icon className="w-6 h-6" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-md text-[10px] font-semibold text-white/95 border border-white/15">
                  {isUnlocked ? <Unlock className="w-3 h-3 text-emerald-300" /> : <Lock className="w-3 h-3" />}
                  <span>{isUnlocked ? 'Unlocked' : card.badge}</span>
                </span>
              </div>

              <div className="relative z-10 mt-4">
                <h2 className="font-display text-base font-bold text-white">{card.title}</h2>
                <p className="text-xs text-white/80 mt-0.5">{card.subtitle}</p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {authError && (
        <p role="alert" className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2">
          <Fingerprint className="w-4 h-4 shrink-0" />
          <span>{authError}</span>
        </p>
      )}

      {/* Hidden State Banner when nothing is unlocked/selected */}
      {!activeSection && (
        <div className="glass-card rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-2 border border-white/[0.08]">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-white">All Vault Contents Are Hidden</h3>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md">
            Select any 3D Vault button above and verify with Windows Hello to view your hidden files, links, project archives, or API keys.
          </p>
        </div>
      )}

      {/* Revealed Section Content */}
      <AnimatePresence mode="wait">
        {activeSection === 'archives' && unlockedSections.archives && (
          <motion.div
            key="archives"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
          >
            <VaultArchivesPanel />
          </motion.div>
        )}

        {activeSection === 'secrets' && unlockedSections.secrets && (
          <motion.div
            key="secrets"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
          >
            <VaultSecretsPanel />
          </motion.div>
        )}

        {(activeSection === 'files' || activeSection === 'links') && unlockedSections[activeSection] && (
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="space-y-4"
          >
            {openError && (
              <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {openError}
              </p>
            )}

            {activeSection === 'files' && (
              <>
                <div className="glass-card rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-white/[0.08]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HardDrive className="w-4 h-4 text-cyan-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">
                        Storage: <span className="text-cyan-200">{storageInfo.storagePath || 'Default (AppData)'}</span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Used: {formatStorageBytes(storageInfo.totalBytes)} ({storageInfo.fileCount} files) — Move to D: drive to keep C: drive free
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={movingStorage}
                    onClick={handleChangeStorageFolder}
                    className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{movingStorage ? 'Moving...' : 'Change Drive / Folder'}</span>
                  </button>
                </div>

                <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setFilesDragging(true);
                }}
                onDragLeave={() => setFilesDragging(false)}
                onDrop={handleFilesDrop}
                className={`rounded-2xl border-2 border-dashed p-4 sm:p-5 text-center transition-all ${
                  filesDragging
                    ? 'border-cyan-400 bg-cyan-500/15'
                    : 'border-white/15 bg-white/[0.025] hover:border-cyan-400/40'
                }`}
              >
                <FolderUp className="w-6 h-6 text-cyan-300 mx-auto mb-1.5" />
                <p className="text-xs sm:text-sm font-medium text-white">
                  {filesImporting ? 'Adding files to Vault...' : 'Drop a folder or multiple files here to upload all at once'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Files are safely copied inside Vault (stays even if deleted from PC) · Skips <code className="text-cyan-200">node_modules</code> &amp; <code className="text-cyan-200">.gitignore</code>
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
                  <button
                    type="button"
                    disabled={filesImporting}
                    onClick={async () => {
                      const paths = (await window.osApi?.vaultArchives?.pickFolder?.()) || [];
                      if (paths.length) await runBatchImport(paths);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium text-cyan-200 hover:text-white cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Upload Folder</span>
                  </button>
                  <button
                    type="button"
                    disabled={filesImporting}
                    onClick={async () => {
                      const paths = (await window.osApi?.vaultArchives?.pickFiles?.()) || [];
                      if (paths.length) await runBatchImport(paths);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium text-indigo-200 hover:text-white cursor-pointer"
                  >
                    <Files className="w-3.5 h-3.5" />
                    <span>Upload Multiple Files</span>
                  </button>
                </div>
                {filesImportStatus && (
                  <p className="text-xs text-emerald-300 mt-2">{filesImportStatus}</p>
                )}
                </div>
              </>
            )}

            {activeSection === 'files' ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  {openFolder ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenFolder(null);
                          setQuery('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Close Folder</span>
                      </button>
                      <span className="text-sm font-display font-bold text-white flex items-center gap-1.5">
                        <FolderOpen className="w-4 h-4 text-amber-300" />
                        <span>{openFolder}</span>
                      </span>
                      <span className="text-xs text-slate-400">({activeFolderItems.length} items)</span>
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-slate-300">
                      Folders ({folderGroups.length}) — Click a folder to view organized thumbnails
                    </p>
                  )}

                  {openFolder && (
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => handleShareFolderZip({ name: openFolder, items: activeFolderItems })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/80 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Folder (ZIP)</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteFolder(openFolder, activeFolderItems.length, e)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Folder</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative w-full">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={openFolder ? `Search inside ${openFolder}...` : 'Search folders...'}
                    className="w-full pl-9 pr-4 py-2.5 sm:py-3 rounded-2xl glass-pill text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-400/50"
                  />
                </div>

                {!openFolder ? (
                  folderGroups.length === 0 ? (
                    <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
                      No folders yet. Drop a folder above to upload all its files cleanly!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {folderGroups.map((folder) => (
                        <div
                          key={folder.name}
                          onClick={() => {
                            setOpenFolder(folder.name);
                            setQuery('');
                          }}
                          className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer hover:border-cyan-400/40 transition-all group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 group-hover:scale-105 transition-transform">
                              <Folder className="w-6 h-6" />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleShareFolderZip(folder);
                                }}
                                title="Share folder as ZIP"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill text-[11px] text-cyan-200 hover:text-white cursor-pointer"
                              >
                                <Share2 className="w-3 h-3" />
                                <span>Share</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteFolder(folder.name, folder.items.length, e)}
                                title="Delete folder from Vault"
                                className="p-1.5 rounded-lg glass-pill text-rose-300 hover:text-rose-200 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div>
                            <h3 className="font-display text-sm font-bold text-white truncate">{folder.name}</h3>
                            <p className="text-[11px] text-slate-400 mt-1">
                              {folder.items.length} {folder.items.length === 1 ? 'file' : 'files'}
                              {folder.imageCount > 0 ? ` · ${folder.imageCount} photos` : ''}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : activeFolderItems.length === 0 ? (
                  <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
                    No matching files in this folder.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                    {activeFolderItems.map((item) => {
                      const isImg = isImageFile(item.url_or_path);
                      return (
                        <div
                          key={item.id}
                          className="glass-card rounded-xl p-2 flex flex-col gap-2 group border border-white/[0.08] hover:border-cyan-400/40 transition-all"
                        >
                          <div
                            onClick={() => (isImg ? setPreviewImage(item) : openItem(item))}
                            className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#0a1024] flex items-center justify-center cursor-pointer"
                          >
                            {isImg && item.url_or_path ? (
                              <img
                                src={toVaultImageUrl(item.url_or_path)}
                                alt={item.title}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                            ) : (
                              <FileText className="w-8 h-8 text-cyan-300/80" />
                            )}
                          </div>

                          <p className="text-[11px] font-medium text-slate-100 truncate px-0.5" title={item.title}>
                            {item.title}
                          </p>

                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/[0.06]">
                            <button
                              type="button"
                              onClick={() => handleShareFileCopy(item)}
                              title="Share / Save Copy"
                              className="p-1 rounded-md text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevealFile(item)}
                              title="Show in Explorer"
                              className="p-1 rounded-md text-indigo-300 hover:bg-indigo-500/15 cursor-pointer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openItem(item)}
                              title="Open File"
                              className="p-1 rounded-md text-slate-300 hover:bg-white/10 cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteVaultItem(item.id)}
                              title="Delete"
                              className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="relative w-full">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search hidden links..."
                    className="w-full pl-9 pr-4 py-2.5 sm:py-3 rounded-2xl glass-pill text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-400/50"
                  />
                </div>

                {visibleItems.length === 0 ? (
                  <div className="glass-card rounded-2xl p-8 text-center text-xs text-slate-400">
                    No saved links found. Click <strong>Add Resource</strong> above to add one.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {visibleItems.map((item) => (
                      <div key={item.id} className="glass-card rounded-2xl p-5 sm:p-6 min-h-[155px] flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-400/20">
                              {item.category || 'Link'}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleShareLink(item)}
                                title="Share (Copy Link)"
                                className="p-1.5 rounded-lg text-cyan-300 hover:bg-cyan-500/10 cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteVaultItem(item.id)}
                                aria-label={`Delete ${item.title}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <h3 className="font-display text-sm font-semibold text-white mt-2">{item.title}</h3>
                          {item.description && (
                            <p className="text-xs text-slate-300/80 mt-1 line-clamp-2">{item.description}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                          <span className="text-[11px] text-slate-400 truncate max-w-[200px]">
                            {item.url_or_path || 'Local item'}
                          </span>
                          {item.url_or_path && (
                            <button
                              type="button"
                              onClick={() => openItem(item)}
                              className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image Lightbox Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card rounded-2xl p-4 max-w-4xl w-full max-h-[90vh] flex flex-col gap-3 border border-white/15"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-display font-semibold text-white truncate flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-cyan-300 shrink-0" />
                <span className="truncate">{previewImage.title}</span>
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleShareFileCopy(previewImage)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl glass-pill text-xs text-cyan-200 hover:text-white cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRevealFile(previewImage)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl glass-pill text-xs text-indigo-200 hover:text-white cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Explorer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden rounded-xl bg-black/40">
              <img
                src={toVaultImageUrl(previewImage.url_or_path)}
                alt={previewImage.title}
                className="max-h-[72vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Share Sheet Modal (WhatsApp, Email, Gmail, Telegram, Copy, Save) */}
      {shareModal && (
        <div
          onClick={() => setShareModal(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card rounded-2xl p-5 sm:p-6 max-w-md w-full space-y-4 border border-cyan-400/25"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-cyan-300" />
                  <span>Share</span>
                </h3>
                <p className="text-xs text-slate-400 truncate mt-0.5">{shareModal.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShareModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={shareBusy}
                onClick={() => executeShareChannel('whatsapp')}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-200 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>WhatsApp</span>
              </button>

              <button
                type="button"
                disabled={shareBusy}
                onClick={() => executeShareChannel('email')}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-blue-500/15 border border-blue-400/30 hover:bg-blue-500/25 text-xs font-semibold text-blue-200 cursor-pointer"
              >
                <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Email App</span>
              </button>

              <button
                type="button"
                disabled={shareBusy}
                onClick={() => executeShareChannel('gmail')}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 cursor-pointer"
              >
                <Mail className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Gmail Web</span>
              </button>

              <button
                type="button"
                disabled={shareBusy}
                onClick={() => executeShareChannel('telegram')}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-sky-500/15 border border-sky-400/30 hover:bg-sky-500/25 text-xs font-semibold text-sky-200 cursor-pointer"
              >
                <Send className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Telegram</span>
              </button>

              <button
                type="button"
                disabled={shareBusy}
                onClick={() => executeShareChannel('copy-file')}
                className="flex items-center gap-2.5 p-3 rounded-xl glass-pill hover:border-cyan-400/40 text-xs font-semibold text-cyan-200 cursor-pointer"
              >
                <Copy className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>{shareModal.isLink ? 'Copy Link' : 'Copy File (Ctrl+V)'}</span>
              </button>

              {!shareModal.isLink && (
                <button
                  type="button"
                  disabled={shareBusy}
                  onClick={() => executeShareChannel('save-copy')}
                  className="flex items-center gap-2.5 p-3 rounded-xl glass-pill hover:border-indigo-400/40 text-xs font-semibold text-indigo-200 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-indigo-300 shrink-0" />
                  <span>{shareModal.isFolder ? 'Save as ZIP' : 'Save Copy'}</span>
                </button>
              )}

              {!shareModal.isFolder && !shareModal.isLink && (
                <button
                  type="button"
                  disabled={shareBusy}
                  onClick={() => executeShareChannel('explorer')}
                  className="col-span-2 flex items-center justify-center gap-2 p-2.5 rounded-xl glass-pill text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-amber-300" />
                  <span>Show in Windows Explorer</span>
                </button>
              )}
            </div>

            {!shareModal.isLink && (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Tip: Clicking <strong>WhatsApp</strong>, <strong>Email</strong>, or <strong>Telegram</strong> also copies the file/ZIP to your clipboard so you can press <code className="text-cyan-200">Ctrl+V</code> directly in chat or email!
              </p>
            )}
          </div>
        </div>
      )}

      {/* Factor-2 Master Key / Fallback PIN Modal */}
      {authModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl p-6 max-w-sm w-full space-y-4 border border-amber-400/30">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-300" />
                <span>
                  {authModal.mode === 'api-set'
                    ? 'Set API Master Passphrase'
                    : authModal.mode === 'api-verify'
                      ? '2FA: Enter Master Passphrase'
                      : authModal.mode === 'pin-set'
                        ? 'Set Vault PIN'
                        : 'Enter Vault PIN'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setAuthModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              {authModal.mode.startsWith('api')
                ? 'Windows Hello passed. Enter your separate Master Key Passphrase (6+ chars) to unlock API Keys.'
                : 'Windows Hello is unavailable on this device. Use your Vault PIN.'}
            </p>

            <form onSubmit={handleModalSubmit} className="space-y-3">
              <input
                type="password"
                autoFocus
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder={authModal.mode.startsWith('api') ? 'Master Passphrase (6+ chars)...' : 'Vault PIN (4+ chars)...'}
                className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/60"
              />
              {authError && <p className="text-xs text-rose-300">{authError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAuthModal(null)}
                  className="px-3.5 py-2 rounded-xl glass-pill text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-xs font-semibold text-white cursor-pointer"
                >
                  {authBusy ? 'Verifying...' : 'Unlock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
