/**
 * githubSync.js — المزامنة السحابية الآمنة عبر GitHub Secret Gist API
 * - تشفير GitHub Token محلياً بـ AES-256-GCM داخل IndexedDB (غير محفوظ كنص صريح في LocalStorage)
 * - تشفير النسخة الاحتياطية مسبقاً بـ AES-256-GCM قبل الرفع إلى GitHub
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const { STORAGE_KEYS } = Manasat.Config;
  const GIST_FILENAME_PLAIN = 'manasat-al-dhunub-backup.json';
  const GIST_FILENAME_ENC = 'manasat-al-dhunub-backup.enc.json';
  const META_KEY = 'gh_sync_vault';

  let memoryCache = { token: '', gistId: '', lastSyncAt: null, tokenEncrypted: false };

  function readLegacyLocalConfig() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.GITHUB_SYNC);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveNonSensitiveMeta({ gistId, lastSyncAt }) {
    try {
      global.localStorage.setItem(
        STORAGE_KEYS.GITHUB_SYNC,
        JSON.stringify({ gistId: gistId || '', lastSyncAt: lastSyncAt || null })
      );
    } catch (_) {}
  }

  async function loadSyncConfigAsync() {
    const key = Manasat.Storage.getDeviceVaultKey();
    const legacy = readLegacyLocalConfig();
    const metaRec = await Manasat.Storage.getMeta(META_KEY);

    let token = '';
    let tokenEncrypted = false;
    let gistId = (metaRec && metaRec.gistId) || (legacy && legacy.gistId) || '';
    let lastSyncAt = (metaRec && metaRec.lastSyncAt) || (legacy && legacy.lastSyncAt) || null;

    if (metaRec && metaRec.tokenEnvelope && metaRec.tokenEnvelope.__vaultEncrypted && key) {
      try {
        token = await Manasat.Crypto.decryptWithCryptoKey(metaRec.tokenEnvelope, key);
        tokenEncrypted = true;
      } catch (_) {
        token = '';
      }
    } else if (metaRec && metaRec.tokenPlain) {
      token = metaRec.tokenPlain;
    } else if (legacy && legacy.token) {
      // ترحيل تلقائي لأي توكن قديم كان محفوظاً كنص صريح في LocalStorage وتنظيفه فوراً
      token = legacy.token;
      await saveSyncConfigAsync({ token, gistId, lastSyncAt });
      tokenEncrypted = Boolean(key);
    }

    memoryCache = { token, gistId, lastSyncAt, tokenEncrypted };
    return { ...memoryCache };
  }

  function loadSyncConfig() {
    return { ...memoryCache };
  }

  async function saveSyncConfigAsync(partial) {
    const next = {
      token: partial.token !== undefined ? String(partial.token || '').trim() : memoryCache.token,
      gistId: partial.gistId !== undefined ? String(partial.gistId || '').trim() : memoryCache.gistId,
      lastSyncAt: partial.lastSyncAt !== undefined ? partial.lastSyncAt : memoryCache.lastSyncAt,
    };

    const key = Manasat.Storage.getDeviceVaultKey();
    let tokenEncrypted = false;

    if (next.token && key) {
      try {
        const tokenEnvelope = await Manasat.Crypto.encryptWithCryptoKey(next.token, key);
        await Manasat.Storage.saveMeta(META_KEY, {
          gistId: next.gistId,
          lastSyncAt: next.lastSyncAt,
          tokenEnvelope,
        });
        tokenEncrypted = true;
      } catch (_) {
        await Manasat.Storage.saveMeta(META_KEY, {
          gistId: next.gistId,
          lastSyncAt: next.lastSyncAt,
          tokenPlain: next.token,
        });
      }
    } else {
      await Manasat.Storage.saveMeta(META_KEY, {
        gistId: next.gistId,
        lastSyncAt: next.lastSyncAt,
        tokenPlain: next.token || '',
      });
    }

    // لا نحفظ التوكن أبداً في LocalStorage؛ فقط gistId و lastSyncAt غير الحساسين
    saveNonSensitiveMeta({ gistId: next.gistId, lastSyncAt: next.lastSyncAt });
    memoryCache = { ...next, tokenEncrypted };
    return { ...memoryCache };
  }

  async function clearSavedToken() {
    await saveSyncConfigAsync({ token: '' });
  }

  function getHeaders(token) {
    return {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token.trim()}`,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
  }

  async function testConnection(token) {
    if (!token || !token.trim()) {
      throw new Error('يرجى إدخال رمز الوصول الشخصي (GitHub Token) أولاً.');
    }
    const res = await fetch('https://api.github.com/user', {
      headers: getHeaders(token),
    });
    if (!res.ok) {
      throw new Error(`فشل التحقق من الاتصال (رمز ${res.status}). تأكد من صلاحية التوكن.`);
    }
    const user = await res.json();
    return { login: user.login, name: user.name || user.login };
  }

  async function pushToGist({ token, gistId, encrypt, passphrase }) {
    if (!token || !token.trim()) {
      throw new Error('يرجى إدخال GitHub Personal Access Token بصلاحية gist.');
    }

    const backupObj = Manasat.Storage.buildBackupObject();
    let content = JSON.stringify(backupObj, null, 2);
    let filename = GIST_FILENAME_PLAIN;

    if (encrypt) {
      const secret = passphrase || Manasat.Auth.getSessionPassphrase();
      if (!secret) {
        throw new Error('يرجى إدخال عبارة التشفير (أو تسجيل الدخول بكلمة السر) لتفعيل التشفير قبل الرفع.');
      }
      const encPayload = await Manasat.Crypto.encryptAES(content, secret);
      content = JSON.stringify(encPayload, null, 2);
      filename = GIST_FILENAME_ENC;
    }

    const body = {
      description: 'منصة الذنوب والمنصات الملحقة — نسخة احتياطية خاصة (Secret Gist)',
      public: false,
      files: {
        [filename]: { content },
      },
    };

    const isUpdate = Boolean(gistId && gistId.trim());
    const url = isUpdate
      ? `https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`
      : 'https://api.github.com/gists';

    const res = await fetch(url, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: getHeaders(token),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`تعذّر رفع النسخة السحابية (${res.status}). ${errText.slice(0, 120)}`);
    }

    const data = await res.json();
    const now = new Date().toISOString();
    await saveSyncConfigAsync({
      token: token.trim(),
      gistId: data.id,
      lastSyncAt: now,
    });

    markSyncedNow();
    return {
      gistId: data.id,
      encrypted: Boolean(encrypt),
      syncedAt: now,
    };
  }

  async function pullFromGist({ token, gistId, passphrase, mode = 'merge' }) {
    if (!token || !token.trim()) {
      throw new Error('يرجى إدخال رمز GitHub Token.');
    }
    if (!gistId || !gistId.trim()) {
      throw new Error('يرجى إدخال معرّف Secret Gist للاستعادة.');
    }

    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`, {
      headers: getHeaders(token),
    });

    if (!res.ok) {
      throw new Error(`تعذّر قراءة Gist من GitHub (رمز ${res.status}).`);
    }

    const gist = await res.json();
    const files = gist.files || {};
    const targetFile = files[GIST_FILENAME_ENC] || files[GIST_FILENAME_PLAIN] || Object.values(files)[0];

    if (!targetFile || !targetFile.content) {
      throw new Error('لم يتم العثور على ملف نسخة احتياطية صالح داخل هذا الـ Gist.');
    }

    const secret = passphrase || Manasat.Auth.getSessionPassphrase();
    const result = await Manasat.Storage.importBackupJSON(targetFile.content, mode, secret);

    const now = new Date().toISOString();
    await saveSyncConfigAsync({
      token: token.trim(),
      gistId: gistId.trim(),
      lastSyncAt: now,
    });

    markSyncedNow();
    return { ...result, syncedAt: now };
  }


  let syncStatus = 'idle'; // 'idle' | 'pending' | 'syncing' | 'synced' | 'error'
  let autoSyncTimer = null;
  let lastSyncError = '';

  function updateSyncStatusDOM() {
    const shelfEl = document.getElementById('shelf-sync-pill');
    const cfg = loadSyncConfig();
    const settings = Manasat.Storage.getSettings();
    const hasCloud = Boolean(cfg.token && cfg.gistId);

    if (!shelfEl) return;

    if (!hasCloud) {
      shelfEl.textContent = 'محلي 100%';
      shelfEl.className = 'sync-status-pill';
      return;
    }

    if (syncStatus === 'syncing') {
      shelfEl.textContent = '☁️ جارٍ المزامنة...';
      shelfEl.className = 'sync-status-pill syncing';
    } else if (syncStatus === 'pending') {
      shelfEl.textContent = settings.autoSyncGist ? '⏳ مزامنة تلقائية قريبة' : '● تغييرات غير مرفوعة';
      shelfEl.className = 'sync-status-pill pending';
    } else if (syncStatus === 'error') {
      shelfEl.textContent = '⚠️ تعذّرت المزامنة';
      shelfEl.className = 'sync-status-pill error';
      shelfEl.title = lastSyncError || '';
    } else {
      shelfEl.textContent = '☁️ متزامن ✓';
      shelfEl.className = 'sync-status-pill synced';
    }
  }

  async function runSilentAutoSync() {
    const settings = Manasat.Storage.getSettings();
    if (!settings.autoSyncGist) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const cfg = loadSyncConfig();
    if (!cfg.token || !cfg.gistId) return;

    const customPass = document.getElementById('gh-aes-pass-input')?.value || '';
    const secret = customPass || Manasat.Auth.getSessionPassphrase();
    if (settings.enableAesSync && !secret) {
      // بدون عبارة التشفير نؤجّل الصامتة ولا نفشل بصوت مزعج
      syncStatus = 'pending';
      updateSyncStatusDOM();
      return;
    }

    syncStatus = 'syncing';
    updateSyncStatusDOM();

    try {
      await pushToGist({
        token: cfg.token,
        gistId: cfg.gistId,
        encrypt: Boolean(settings.enableAesSync),
        passphrase: secret,
      });
      syncStatus = 'synced';
      lastSyncError = '';
      updateSyncStatusDOM();
    } catch (err) {
      syncStatus = 'error';
      lastSyncError = err?.message || 'خطأ شبكة';
      updateSyncStatusDOM();
    }
  }

  function scheduleAutoSync() {
    const cfg = loadSyncConfig();
    if (!cfg.token || !cfg.gistId) {
      updateSyncStatusDOM();
      return;
    }
    syncStatus = 'pending';
    updateSyncStatusDOM();

    const settings = Manasat.Storage.getSettings();
    if (!settings.autoSyncGist) return;

    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(runSilentAutoSync, 25000);
  }

  function markSyncedNow() {
    clearTimeout(autoSyncTimer);
    syncStatus = 'synced';
    lastSyncError = '';
    updateSyncStatusDOM();
  }

  function initAutoSync() {
    Manasat.Storage.onDataMutated(() => scheduleAutoSync());
    global.addEventListener('online', () => {
      if (syncStatus === 'pending' || syncStatus === 'error') {
        runSilentAutoSync();
      }
    });
    updateSyncStatusDOM();
  }

  Manasat.GitHubSync = {
    loadSyncConfig,
    loadSyncConfigAsync,
    saveSyncConfigAsync,
    clearSavedToken,
    testConnection,
    pushToGist,
    pullFromGist,
    initAutoSync,
    updateSyncStatusDOM,
    scheduleAutoSync,
  };
})(window);
