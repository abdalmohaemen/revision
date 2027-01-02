/**
 * githubSync.js — المزامنة السحابية الشاملة عبر GitHub Secret Gist API
 * - تشفير GitHub Token محلياً بـ AES-256-GCM داخل IndexedDB
 * - رفع إجباري شامل لكل المنصات + المنصات المضافة/المحدّثة + الإعدادات والروابط والحذف
 * - قراءة الحجم المؤكّد بالكيلوبايت من استجابة GitHub مباشرة + دعم الملفات الكبيرة (raw_url)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const { STORAGE_KEYS } = Manasat.Config;
  const GIST_FILENAME_PLAIN = 'manasat-al-dhunub-backup.json';
  const GIST_FILENAME_ENC = 'manasat-al-dhunub-backup.enc.json';
  const META_KEY = 'gh_sync_vault';

  let memoryCache = {
    token: '',
    gistId: '',
    lastSyncAt: null,
    lastSyncBytes: 0,
    lastSyncEncrypted: false,
    lastFilename: '',
    tokenEncrypted: false,
  };

  function readLegacyLocalConfig() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.GITHUB_SYNC);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveNonSensitiveMeta({ gistId, lastSyncAt, lastSyncBytes, lastSyncEncrypted, lastFilename }) {
    try {
      global.localStorage.setItem(
        STORAGE_KEYS.GITHUB_SYNC,
        JSON.stringify({
          gistId: gistId || '',
          lastSyncAt: lastSyncAt || null,
          lastSyncBytes: Number(lastSyncBytes || 0),
          lastSyncEncrypted: Boolean(lastSyncEncrypted),
          lastFilename: lastFilename || '',
        })
      );
    } catch (_) {}
  }

  async function loadSyncConfigAsync() {
    const key = Manasat.Storage.getDeviceVaultKey();
    const legacy = readLegacyLocalConfig();
    const metaRec = await Manasat.Storage.getMeta(META_KEY);

    let token = '';
    let tokenEncrypted = false;
    const gistId = (metaRec && metaRec.gistId) || (legacy && legacy.gistId) || '';
    const lastSyncAt = (metaRec && metaRec.lastSyncAt) || (legacy && legacy.lastSyncAt) || null;
    const lastSyncBytes = Number((metaRec && metaRec.lastSyncBytes) || (legacy && legacy.lastSyncBytes) || 0);
    const lastSyncEncrypted = Boolean((metaRec && metaRec.lastSyncEncrypted) ?? (legacy && legacy.lastSyncEncrypted));
    const lastFilename = (metaRec && metaRec.lastFilename) || (legacy && legacy.lastFilename) || '';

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
      token = legacy.token;
      await saveSyncConfigAsync({ token, gistId, lastSyncAt, lastSyncBytes, lastSyncEncrypted, lastFilename });
      tokenEncrypted = Boolean(key);
    }

    memoryCache = { token, gistId, lastSyncAt, lastSyncBytes, lastSyncEncrypted, lastFilename, tokenEncrypted };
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
      lastSyncBytes: partial.lastSyncBytes !== undefined ? Number(partial.lastSyncBytes || 0) : memoryCache.lastSyncBytes,
      lastSyncEncrypted: partial.lastSyncEncrypted !== undefined ? Boolean(partial.lastSyncEncrypted) : memoryCache.lastSyncEncrypted,
      lastFilename: partial.lastFilename !== undefined ? String(partial.lastFilename || '') : memoryCache.lastFilename,
    };

    const key = Manasat.Storage.getDeviceVaultKey();
    let tokenEncrypted = false;
    const baseMeta = {
      gistId: next.gistId,
      lastSyncAt: next.lastSyncAt,
      lastSyncBytes: next.lastSyncBytes,
      lastSyncEncrypted: next.lastSyncEncrypted,
      lastFilename: next.lastFilename,
    };

    if (next.token && key) {
      try {
        const tokenEnvelope = await Manasat.Crypto.encryptWithCryptoKey(next.token, key);
        await Manasat.Storage.saveMeta(META_KEY, { ...baseMeta, tokenEnvelope });
        tokenEncrypted = true;
      } catch (_) {
        await Manasat.Storage.saveMeta(META_KEY, { ...baseMeta, tokenPlain: next.token });
      }
    } else {
      await Manasat.Storage.saveMeta(META_KEY, { ...baseMeta, tokenPlain: next.token || '' });
    }

    saveNonSensitiveMeta(baseMeta);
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

    // تفريغ وحفظ أي مسودة أو خطة مفتوحة حالياً قبل التقاط اللقطة الشاملة
    global.ManasatCore?.flushActiveDrafts?.();

    const backupObj = Manasat.Storage.buildBackupObject();
    let content = JSON.stringify(backupObj, null, 2);
    let filename = GIST_FILENAME_PLAIN;

    if (encrypt) {
      const secret = passphrase || Manasat.Auth.getSessionPassphrase();
      if (!secret) {
        throw new Error('NEED_PASSPHRASE');
      }
      const encPayload = await Manasat.Crypto.encryptAES(content, secret);
      content = JSON.stringify(encPayload, null, 2);
      filename = GIST_FILENAME_ENC;
    }

    const filesPayload = {
      [filename]: { content },
    };

    const isUpdate = Boolean(gistId && gistId.trim());
    // عند التحديث على Gist قائم: نفحص ملفاته الفعلية ونحذف الملف المقابل القديم فقط إن كان موجوداً فعلاً (منعاً لتضارب ملفين أو خطأ 422)
    if (isUpdate) {
      const oppositeFilename = filename === GIST_FILENAME_ENC ? GIST_FILENAME_PLAIN : GIST_FILENAME_ENC;
      try {
        const inspectRes = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`, {
          headers: getHeaders(token),
        });
        if (inspectRes.ok) {
          const existingGist = await inspectRes.json();
          const existingFiles = (existingGist && existingGist.files) || {};
          if (existingFiles[oppositeFilename]) {
            filesPayload[oppositeFilename] = null;
          }
          if (memoryCache.lastFilename && memoryCache.lastFilename !== filename && existingFiles[memoryCache.lastFilename]) {
            filesPayload[memoryCache.lastFilename] = null;
          }
        }
      } catch (_) {
        if (memoryCache.lastFilename && memoryCache.lastFilename !== filename) {
          filesPayload[memoryCache.lastFilename] = null;
        }
      }
    }

    const body = {
      description: 'مراجعة — نسخة احتياطية شاملة لكل المنصات والإضافات (Secret Gist)',
      public: false,
      files: filesPayload,
    };

    const url = isUpdate
      ? `https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`
      : 'https://api.github.com/gists';

    syncStatus = 'syncing';
    updateSyncStatusDOM();

    try {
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
      const localBytes = new Blob([content]).size;
      const confirmedBytes = Number(data?.files?.[filename]?.size || localBytes);
      const sizeKB = Manasat.Storage.formatBytesKB(confirmedBytes);
      const now = new Date().toISOString();

      await saveSyncConfigAsync({
        token: token.trim(),
        gistId: data.id,
        lastSyncAt: now,
        lastSyncBytes: confirmedBytes,
        lastSyncEncrypted: Boolean(encrypt),
        lastFilename: filename,
      });

      markSyncedNow();
      return {
        gistId: data.id,
        encrypted: Boolean(encrypt),
        syncedAt: now,
        bytes: confirmedBytes,
        sizeKB,
        inventory: backupObj.inventory,
      };
    } catch (err) {
      syncStatus = 'error';
      lastSyncError = err?.message || 'خطأ شبكة';
      updateSyncStatusDOM();
      throw err;
    }
  }

  async function fetchRawGistContent({ token, gistId }) {
    if (!token || !token.trim()) {
      throw new Error('يرجى إدخال رمز GitHub Token أولاً من الإعدادات.');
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
    const targetFile =
      (memoryCache.lastFilename && files[memoryCache.lastFilename]) ||
      files[GIST_FILENAME_ENC] ||
      files[GIST_FILENAME_PLAIN] ||
      Object.values(files)[0];

    if (!targetFile) {
      throw new Error('لم يتم العثور على ملف نسخة احتياطية صالح داخل هذا الـ Gist.');
    }

    let rawContent = targetFile.content || '';
    // دعم الملفات الكبيرة التي يقتطعها GitHub API (truncated: true) عبر raw_url
    if ((targetFile.truncated || !rawContent) && targetFile.raw_url) {
      const rawRes = await fetch(targetFile.raw_url);
      if (!rawRes.ok) {
        throw new Error(`تعذّر تنزيل كامل النسخة الكبيرة من GitHub (${rawRes.status}).`);
      }
      rawContent = await rawRes.text();
    }

    if (!rawContent) {
      throw new Error('ملف النسخة داخل الـ Gist فارغ.');
    }

    const bytes = Number(targetFile.size || new Blob([rawContent]).size);
    return {
      rawContent,
      filename: targetFile.filename || GIST_FILENAME_PLAIN,
      bytes,
      sizeKB: Manasat.Storage.formatBytesKB(bytes),
      updatedAt: gist.updated_at || null,
    };
  }

  async function pullFromGist({ token, gistId, passphrase, mode = 'merge' }) {
    const fetched = await fetchRawGistContent({ token, gistId });
    const secret = passphrase || Manasat.Auth.getSessionPassphrase();
    const result = await Manasat.Storage.importBackupJSON(fetched.rawContent, mode, secret);

    const now = new Date().toISOString();
    await saveSyncConfigAsync({
      token: token.trim(),
      gistId: gistId.trim(),
      lastSyncAt: now,
      lastSyncBytes: fetched.bytes,
      lastFilename: fetched.filename,
    });

    markSyncedNow();
    return { ...result, bytes: fetched.bytes, sizeKB: fetched.sizeKB, syncedAt: now };
  }

  let syncStatus = 'idle'; // 'idle' | 'pending' | 'syncing' | 'synced' | 'error'
  let autoSyncTimer = null;
  let lastSyncError = '';

  function formatSyncMetaLine(cfg) {
    if (!cfg || !cfg.token) {
      return 'اربط GitHub من الإعدادات لتفعيل الرفع الشامل';
    }
    if (!cfg.lastSyncAt) {
      return 'جاهز للرفع الشامل — لم يُرفع بعد';
    }
    const dt = new Date(cfg.lastSyncAt);
    const timeStr = Manasat.SessionTimer?.formatTime ? Manasat.SessionTimer.formatTime(dt) : dt.toLocaleTimeString();
    const sizeStr = cfg.lastSyncBytes > 0 ? ` • ${Manasat.Storage.formatBytesKB(cfg.lastSyncBytes)}` : '';
    const encStr = cfg.lastSyncEncrypted ? ' • 🔐' : '';
    return `آخر رفع: ${timeStr}${sizeStr}${encStr}`;
  }

  function updateSyncStatusDOM() {
    const shelfEl = document.getElementById('shelf-sync-pill');
    const forceBtn = document.getElementById('shelf-force-sync-btn');
    const forceMeta = document.getElementById('shelf-force-sync-meta');
    const bcCloudMeta = document.getElementById('bc-cloud-status');

    const cfg = loadSyncConfig();
    const settings = Manasat.Storage.getSettings();
    const hasCloud = Boolean(cfg.token && cfg.gistId);
    const hasToken = Boolean(cfg.token);

    if (forceBtn) {
      forceBtn.disabled = syncStatus === 'syncing';
      forceBtn.classList.toggle('is-syncing', syncStatus === 'syncing');
      const labelEl = forceBtn.querySelector('.shelf-sync-btn-label');
      if (labelEl) {
        labelEl.textContent = syncStatus === 'syncing' ? 'جارٍ الرفع الشامل لـ GitHub...' : 'رفع إجباري شامل لـ GitHub';
      }
    }

    const metaLine = syncStatus === 'syncing'
      ? 'جارٍ تجميع كل المنصات والإضافات والرفع...'
      : syncStatus === 'error'
      ? `⚠️ ${lastSyncError || 'تعذّر الرفع — حاول مجدداً'}`
      : formatSyncMetaLine(cfg);

    if (forceMeta) forceMeta.textContent = metaLine;
    if (bcCloudMeta) {
      bcCloudMeta.textContent = hasCloud
        ? `${metaLine} • Gist: ${cfg.gistId.slice(0, 8)}…`
        : hasToken
        ? 'تم ربط التوكن — اضغط «رفع إجباري» لإنشاء Secret Gist جديد تلقائياً'
        : 'لم يتم ربط GitHub بعد — أدخل التوكن في الإعدادات';
    }

    if (!shelfEl) return;

    if (!hasCloud) {
      shelfEl.textContent = hasToken ? 'جاهز للرفع' : 'محلي 100%';
      shelfEl.className = 'sync-status-pill';
      return;
    }

    const sizeBadge = cfg.lastSyncBytes > 0 ? ` · ${Manasat.Storage.formatBytesKB(cfg.lastSyncBytes)}` : '';

    if (syncStatus === 'syncing') {
      shelfEl.textContent = '☁️ جارٍ الرفع...';
      shelfEl.className = 'sync-status-pill syncing';
    } else if (syncStatus === 'pending') {
      shelfEl.textContent = settings.autoSyncGist ? '⏳ مزامنة قريبة' : '● تعديلات محلية';
      shelfEl.className = 'sync-status-pill pending';
    } else if (syncStatus === 'error') {
      shelfEl.textContent = '⚠️ تعذّرت المزامنة';
      shelfEl.className = 'sync-status-pill error';
      shelfEl.title = lastSyncError || '';
    } else {
      shelfEl.textContent = `☁️ متزامن ✓${sizeBadge}`;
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
      syncStatus = 'pending';
      updateSyncStatusDOM();
      return;
    }

    try {
      await pushToGist({
        token: cfg.token,
        gistId: cfg.gistId,
        encrypt: Boolean(settings.enableAesSync),
        passphrase: secret,
      });
    } catch (_) {
      // status already updated in pushToGist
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
    fetchRawGistContent,
    pullFromGist,
    initAutoSync,
    updateSyncStatusDOM,
    scheduleAutoSync,
  };
})(window);
