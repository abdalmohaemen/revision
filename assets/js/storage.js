/**
 * storage.js — طبقة التخزين الاحترافية (IndexedDB v2 + طابور كتابة متسلسل + حماية الخزنة المشفّرة)
 * - حماية كاملة ضد مسح الخزنة المشفّرة إذا تعذّر فك التشفير (Read-Only Safe Lock)
 * - طابور كتابة متسلسل (Serialized Write Queue) يمنع تضارب الضغط السريع
 * - نسخ احتياطي شامل (يشمل الآيات المخصصة وعدّاد استغفار الرئيسية والمنصات الإضافية) ودمج ذكي
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const { STORAGE_KEYS, IDB, DEFAULT_SETTINGS } = Manasat.Config;

  let dbInstance = null;
  let deviceVaultKey = null;
  let vaultEncryptedActive = false;
  let vaultLockedReadOnly = false;
  let vaultErrorReason = '';

  // طابور كتابة متسلسل لمنع تضارب الكتابة المتزامن
  let persistChain = Promise.resolve();
  let mutationListeners = [];

  let state = {
    entries: [],
    covenants: [],
    sessions: [],
    settings: { ...DEFAULT_SETTINGS },
    platformsData: {},
    installedPlugins: [],
    hiddenPlatforms: [],
    synapseLinks: [],
  };

  function generateId(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function onDataMutated(fn) {
    if (typeof fn === 'function' && !mutationListeners.includes(fn)) {
      mutationListeners.push(fn);
    }
  }

  function notifyMutated(reason = 'data') {
    mutationListeners.forEach((fn) => {
      try {
        fn(reason);
      } catch (_) {}
    });
  }

  function openIndexedDB() {
    return new Promise((resolve) => {
      if (!global.indexedDB) return resolve(null);
      try {
        const req = global.indexedDB.open(IDB.NAME, IDB.VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(IDB.STORE)) {
            db.createObjectStore(IDB.STORE);
          }
          if (!db.objectStoreNames.contains(IDB.PLUGINS_STORE)) {
            db.createObjectStore(IDB.PLUGINS_STORE, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(IDB.META_STORE)) {
            db.createObjectStore(IDB.META_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  function idbGetFrom(storeName, key) {
    return new Promise((resolve) => {
      if (!dbInstance || !dbInstance.objectStoreNames.contains(storeName)) return resolve(null);
      try {
        const tx = dbInstance.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  function idbPutIn(storeName, value, key = undefined) {
    return new Promise((resolve) => {
      if (!dbInstance || !dbInstance.objectStoreNames.contains(storeName)) return resolve(false);
      try {
        const tx = dbInstance.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        if (key !== undefined) store.put(value, key);
        else store.put(value);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  function idbDeleteFrom(storeName, key) {
    return new Promise((resolve) => {
      if (!dbInstance || !dbInstance.objectStoreNames.contains(storeName)) return resolve(false);
      try {
        const tx = dbInstance.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  function idbGetAllFrom(storeName) {
    return new Promise((resolve) => {
      if (!dbInstance || !dbInstance.objectStoreNames.contains(storeName)) return resolve([]);
      try {
        const tx = dbInstance.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  function idbClearStore(storeName) {
    return new Promise((resolve) => {
      if (!dbInstance || !dbInstance.objectStoreNames.contains(storeName)) return resolve(false);
      try {
        const tx = dbInstance.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function ensureDeviceVaultKey() {
    if (!dbInstance || !Manasat.Crypto.hasSubtleCrypto()) return null;
    try {
      let key = await idbGetFrom(IDB.META_STORE, 'device_vault_key');
      if (key) return key;
      key = await Manasat.Crypto.generateDeviceKey();
      if (key) {
        const saved = await idbPutIn(IDB.META_STORE, key, 'device_vault_key');
        if (saved) return key;
      }
    } catch (_) {}
    return null;
  }

  function readLocalFallback() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.FALLBACK_DB);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function readFallbackPlugins() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.FALLBACK_PLUGINS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeFallbackPlugins(list) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.FALLBACK_PLUGINS, JSON.stringify(list));
    } catch (_) {}
  }

  function writeLightSettingsMirror() {
    try {
      global.localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
    } catch (_) {}
  }

  function writeEmergencyLocalFallback(snapshot) {
    try {
      const lean = {
        entries: snapshot.entries,
        covenants: snapshot.covenants,
        sessions: snapshot.sessions,
        settings: snapshot.settings,
        platformsData: snapshot.platformsData,
        hiddenPlatforms: snapshot.hiddenPlatforms,
        updatedAt: snapshot.updatedAt,
      };
      global.localStorage.setItem(STORAGE_KEYS.FALLBACK_DB, JSON.stringify(lean));
    } catch (err) {
      console.warn('LocalStorage fallback skipped (quota):', err);
    }
  }

  async function persistPluginsStore() {
    if (dbInstance) {
      await idbClearStore(IDB.PLUGINS_STORE);
      for (const p of state.installedPlugins) {
        if (p && p.id) await idbPutIn(IDB.PLUGINS_STORE, p);
      }
      try {
        global.localStorage.removeItem(STORAGE_KEYS.FALLBACK_PLUGINS);
      } catch (_) {}
    } else {
      writeFallbackPlugins(state.installedPlugins);
    }
  }

  async function doPersistSnapshot(snapshot) {
    if (vaultLockedReadOnly) {
      // حماية حاسمة: يُمنع الكتابة فوق الخزنة المشفّرة في وضع القراءة الآمن!
      console.warn('Persist blocked: local encrypted vault is locked read-only to prevent data loss.');
      return false;
    }

    writeLightSettingsMirror();

    if (dbInstance) {
      const shouldEncrypt = Boolean(snapshot.settings.encryptLocalVault) && Boolean(deviceVaultKey);
      if (shouldEncrypt) {
        try {
          const envelope = await Manasat.Crypto.encryptWithCryptoKey(
            JSON.stringify(snapshot),
            deviceVaultKey
          );
          await idbPutIn(IDB.STORE, envelope, 'workspace');
          vaultEncryptedActive = true;
          try {
            global.localStorage.removeItem(STORAGE_KEYS.FALLBACK_DB);
          } catch (_) {}
          return true;
        } catch (err) {
          console.warn('Vault encrypt fallback:', err);
        }
      }

      vaultEncryptedActive = false;
      await idbPutIn(IDB.STORE, snapshot, 'workspace');
      try {
        global.localStorage.removeItem(STORAGE_KEYS.FALLBACK_DB);
      } catch (_) {}
      return true;
    }

    vaultEncryptedActive = false;
    writeEmergencyLocalFallback(snapshot);
    return true;
  }

  function persistAll(silentSyncReason = 'data') {
    if (vaultLockedReadOnly) {
      return Promise.resolve(false);
    }
    const snapshot = {
      entries: JSON.parse(JSON.stringify(state.entries)),
      covenants: JSON.parse(JSON.stringify(state.covenants)),
      sessions: JSON.parse(JSON.stringify(state.sessions)),
      settings: { ...state.settings },
      platformsData: JSON.parse(JSON.stringify(state.platformsData)),
      hiddenPlatforms: [...state.hiddenPlatforms],
      synapseLinks: JSON.parse(JSON.stringify(state.synapseLinks)),
      updatedAt: new Date().toISOString(),
    };

    // تسلسل الكتابة داخل طابور واحد لمنع سباق العمليات المتزامنة
    persistChain = persistChain
      .then(() => doPersistSnapshot(snapshot))
      .catch((err) => {
        console.warn('Persist queue error:', err);
        return false;
      });

    if (silentSyncReason) {
      notifyMutated(silentSyncReason);
    }
    return persistChain;
  }

  async function init() {
    vaultLockedReadOnly = false;
    vaultErrorReason = '';
    dbInstance = await openIndexedDB();
    deviceVaultKey = await ensureDeviceVaultKey();

    let idbRaw = await idbGetFrom(IDB.STORE, 'workspace');
    let idbData = null;

    if (idbRaw && idbRaw.__vaultEncrypted) {
      if (deviceVaultKey) {
        try {
          const plain = await Manasat.Crypto.decryptWithCryptoKey(idbRaw, deviceVaultKey);
          idbData = JSON.parse(plain);
          vaultEncryptedActive = true;
        } catch (err) {
          console.error('Failed to decrypt local vault:', err);
          vaultLockedReadOnly = true;
          vaultErrorReason = 'تعذّر فك تشفير الخزنة المحلية — تم تفعيل وضع الحماية (للقراءة فقط) لمنع مسح بياناتك. تأكد من فتح المنصة بنفس الرابط الآمن HTTPS أو استعد نسخة احتياطية.';
        }
      } else {
        vaultLockedReadOnly = true;
        vaultErrorReason = 'خزنتك المحلية مشفّرة بـ AES-256-GCM وتتطلب فتح المنصة عبر HTTPS (مثل GitHub Pages) لفك التشفير — تم إيقاف الكتابة لحماية بياناتك.';
      }
    } else if (idbRaw) {
      idbData = idbRaw;
    }

    const lsData = readLocalFallback();

    let source = idbData || lsData;
    if (idbData && lsData) {
      const t1 = new Date(idbData.updatedAt || 0).getTime();
      const t2 = new Date(lsData.updatedAt || 0).getTime();
      source = t2 > t1 ? lsData : idbData;
    }

    let pluginsFromStore = dbInstance ? await idbGetAllFrom(IDB.PLUGINS_STORE) : readFallbackPlugins();

    if (vaultLockedReadOnly) {
      // نقرأ الإعدادات الخفيفة فقط ولا نمسّ الخزنة المشفّرة في IndexedDB إطلاقاً
      try {
        const lightSettings = JSON.parse(global.localStorage.getItem(STORAGE_KEYS.SETTINGS) || '{}');
        state.settings = { ...DEFAULT_SETTINGS, ...lightSettings };
      } catch (_) {
        state.settings = { ...DEFAULT_SETTINGS };
      }
      state.installedPlugins = pluginsFromStore;
      return getState();
    }

    if (source) {
      state.entries = Array.isArray(source.entries) ? source.entries : [];
      state.covenants = Array.isArray(source.covenants) ? source.covenants : [];
      state.sessions = Array.isArray(source.sessions) ? source.sessions : [];
      state.settings = { ...DEFAULT_SETTINGS, ...(source.settings || {}) };
      state.platformsData = source.platformsData && typeof source.platformsData === 'object' ? source.platformsData : {};
      state.hiddenPlatforms = Array.isArray(source.hiddenPlatforms) ? source.hiddenPlatforms : [];
      state.synapseLinks = Array.isArray(source.synapseLinks) ? source.synapseLinks : [];

      const legacyPlugins = Array.isArray(source.installedPlugins) ? source.installedPlugins : [];
      if (pluginsFromStore.length === 0 && legacyPlugins.length > 0) {
        state.installedPlugins = legacyPlugins;
        await persistPluginsStore();
      } else {
        state.installedPlugins = pluginsFromStore;
      }

      if (lsData && dbInstance) {
        await persistAll(null);
      }
    } else {
      state.settings = { ...DEFAULT_SETTINGS };
      state.installedPlugins = pluginsFromStore;
      await persistAll(null);
    }

    return getState();
  }

  function getState() {
    return {
      entries: [...state.entries],
      covenants: [...state.covenants],
      sessions: [...state.sessions],
      settings: { ...state.settings },
      platformsData: { ...state.platformsData },
      installedPlugins: [...state.installedPlugins],
      hiddenPlatforms: [...state.hiddenPlatforms],
      synapseLinks: [...state.synapseLinks],
    };
  }

  function isVaultLocked() {
    return { locked: vaultLockedReadOnly, reason: vaultErrorReason };
  }

  function normalizeTodos(todos) {
    if (!Array.isArray(todos)) return [];
    return todos
      .filter((t) => t && String(t.text || '').trim())
      .map((t) => ({
        id: t.id || generateId('td'),
        text: String(t.text).trim(),
        done: Boolean(t.done),
        createdAt: t.createdAt || new Date().toISOString(),
      }));
  }

  /* ---- الحفظ الآني للمسودة وعدّاد الرئيسية ---- */
  function saveEntryDraft(draftObj) {
    try {
      const payload = { ...draftObj, savedAt: new Date().toISOString() };
      global.localStorage.setItem(STORAGE_KEYS.ENTRY_DRAFT, JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadEntryDraft() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.ENTRY_DRAFT);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function clearEntryDraft() {
    try {
      global.localStorage.removeItem(STORAGE_KEYS.ENTRY_DRAFT);
    } catch (_) {}
  }

  function loadDashIstighfar() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.DASH_ISTIGHFAR);
      if (!raw) return { count: 0, goal: 33, formulaIdx: 0 };
      const parsed = JSON.parse(raw);
      return {
        count: Math.max(0, Number(parsed.count || 0)),
        goal: Number(parsed.goal || 33),
        formulaIdx: Math.max(0, Number(parsed.formulaIdx || 0)),
        updatedAt: parsed.updatedAt || null,
      };
    } catch (_) {
      return { count: 0, goal: 33, formulaIdx: 0, updatedAt: null };
    }
  }

  function saveDashIstighfar(data) {
    try {
      global.localStorage.setItem(
        STORAGE_KEYS.DASH_ISTIGHFAR,
        JSON.stringify({
          count: Math.max(0, Number(data.count || 0)),
          goal: Number(data.goal || 33),
          formulaIdx: Math.max(0, Number(data.formulaIdx || 0)),
          updatedAt: new Date().toISOString(),
        })
      );
      notifyMutated('istighfar');
    } catch (_) {}
  }

  /* ---- Entries CRUD ---- */
  function getEntries() {
    return [...state.entries].sort(
      (a, b) => new Date(b.occurredAt || b.createdAt) - new Date(a.occurredAt || a.createdAt)
    );
  }

  function getEntryById(id) {
    return state.entries.find((e) => e.id === id) || null;
  }

  async function saveEntry(entryData) {
    const now = new Date().toISOString();
    if (entryData.id) {
      const idx = state.entries.findIndex((e) => e.id === entryData.id);
      if (idx !== -1) {
        const prev = state.entries[idx];
        const updated = {
          ...prev,
          ...entryData,
          occurredAt: entryData.occurredAt || prev.occurredAt || prev.createdAt || now,
          todos: entryData.todos !== undefined ? normalizeTodos(entryData.todos) : (prev.todos || []),
          ifThenPlan: entryData.ifThenPlan !== undefined ? String(entryData.ifThenPlan || '').trim() : (prev.ifThenPlan || ''),
          istighfarCount: entryData.istighfarCount !== undefined ? Number(entryData.istighfarCount || 0) : Number(prev.istighfarCount || 0),
          istighfarFormula: entryData.istighfarFormula !== undefined ? String(entryData.istighfarFormula || '') : (prev.istighfarFormula || ''),
          updatedAt: now,
        };
        if (updated.status === 'repented' && !updated.repentedAt) {
          updated.repentedAt = now;
        }
        state.entries[idx] = updated;
        await persistAll('entry');
        return updated;
      }
    }

    const created = {
      id: generateId('ent'),
      createdAt: entryData.createdAt || now,
      occurredAt: entryData.occurredAt || entryData.createdAt || now,
      updatedAt: now,
      title: String(entryData.title || '').trim(),
      details: String(entryData.details || '').trim(),
      category: entryData.category || 'other',
      severity: entryData.severity || 'moderate',
      triggers: Array.isArray(entryData.triggers) ? entryData.triggers : [],
      hashtags: Array.isArray(entryData.hashtags) ? entryData.hashtags : [],
      feelingsBefore: String(entryData.feelingsBefore || '').trim(),
      remedyPlan: Array.isArray(entryData.remedyPlan) ? entryData.remedyPlan : [],
      remedyNotes: String(entryData.remedyNotes || '').trim(),
      todos: normalizeTodos(entryData.todos),
      ifThenPlan: String(entryData.ifThenPlan || '').trim(),
      istighfarCount: Number(entryData.istighfarCount || 0),
      istighfarFormula: String(entryData.istighfarFormula || ''),
      status: entryData.status || 'pending',
      repentedAt: entryData.status === 'repented' ? now : null,
      sessionDurationSec: Number(entryData.sessionDurationSec || 0),
    };

    state.entries.unshift(created);
    await persistAll('entry');
    return created;
  }

  async function deleteEntry(id) {
    state.entries = state.entries.filter((e) => e.id !== id);
    await persistAll('entry');
  }

  async function markEntryRepented(id, note = '') {
    const entry = state.entries.find((e) => e.id === id);
    if (!entry) return null;
    entry.status = 'repented';
    entry.repentedAt = new Date().toISOString();
    entry.updatedAt = entry.repentedAt;
    if (note) {
      entry.remedyNotes = entry.remedyNotes ? `${entry.remedyNotes}\n— ${note}` : note;
    }
    await persistAll('entry');
    return entry;
  }

  async function renameHashtagAcrossEntries(oldTag, newTag) {
    const oldNorm = Manasat.Hashtags.normalizeArabic(oldTag);
    const cleanNew = Manasat.Hashtags.cleanTagLabel(newTag);
    if (!oldNorm || !cleanNew) return 0;

    let affected = 0;
    const now = new Date().toISOString();
    state.entries.forEach((entry) => {
      if (!Array.isArray(entry.hashtags) || entry.hashtags.length === 0) return;
      let changed = false;
      const replaced = entry.hashtags.map((t) => {
        if (Manasat.Hashtags.normalizeArabic(t) === oldNorm) {
          changed = true;
          return cleanNew;
        }
        return t;
      });
      if (changed) {
        entry.hashtags = Manasat.Hashtags.deduplicateTags(replaced);
        entry.updatedAt = now;
        affected += 1;
      }
    });

    if (affected > 0) await persistAll('hashtag');
    return affected;
  }

  async function deleteHashtagAcrossEntries(tag) {
    const targetNorm = Manasat.Hashtags.normalizeArabic(tag);
    if (!targetNorm) return 0;

    let affected = 0;
    const now = new Date().toISOString();
    state.entries.forEach((entry) => {
      if (!Array.isArray(entry.hashtags) || entry.hashtags.length === 0) return;
      const next = entry.hashtags.filter((t) => Manasat.Hashtags.normalizeArabic(t) !== targetNorm);
      if (next.length !== entry.hashtags.length) {
        entry.hashtags = next;
        entry.updatedAt = now;
        affected += 1;
      }
    });

    if (affected > 0) await persistAll('hashtag');
    return affected;
  }

  /* ---- Covenants CRUD ---- */
  function getCovenants() {
    return [...state.covenants];
  }

  async function saveCovenant(data) {
    const today = new Date().toISOString().slice(0, 10);
    if (data.id) {
      const idx = state.covenants.findIndex((c) => c.id === data.id);
      if (idx !== -1) {
        state.covenants[idx] = { ...state.covenants[idx], ...data };
        await persistAll('covenant');
        return state.covenants[idx];
      }
    }
    const item = {
      id: generateId('cov'),
      title: String(data.title || '').trim(),
      replacementHabit: String(data.replacementHabit || '').trim(),
      startDate: today,
      streakDays: 0,
      bestStreakDays: 0,
      lastCheckedDate: null,
      notes: String(data.notes || '').trim(),
      createdAt: new Date().toISOString(),
    };
    state.covenants.unshift(item);
    await persistAll('covenant');
    return item;
  }

  async function checkInCovenant(id) {
    const cov = state.covenants.find((c) => c.id === id);
    if (!cov) return { updated: false, reason: 'not_found' };
    const today = new Date().toISOString().slice(0, 10);
    if (cov.lastCheckedDate === today) {
      return { updated: false, reason: 'already_today', covenant: cov };
    }
    cov.streakDays = (cov.streakDays || 0) + 1;
    cov.bestStreakDays = Math.max(cov.bestStreakDays || 0, cov.streakDays);
    cov.lastCheckedDate = today;
    await persistAll('covenant');
    return { updated: true, covenant: cov };
  }

  async function resetCovenantStreak(id) {
    const cov = state.covenants.find((c) => c.id === id);
    if (!cov) return null;
    cov.streakDays = 0;
    cov.lastCheckedDate = null;
    await persistAll('covenant');
    return cov;
  }

  async function deleteCovenant(id) {
    state.covenants = state.covenants.filter((c) => c.id !== id);
    await persistAll('covenant');
  }

  /* ---- Sessions ---- */
  function getSessions() {
    return [...state.sessions];
  }

  async function saveSession(sessionData) {
    const item = {
      id: generateId('ses'),
      date: new Date().toISOString(),
      durationSec: Number(sessionData.durationSec || 0),
      entriesLogged: Number(sessionData.entriesLogged || 0),
      note: String(sessionData.note || '').trim(),
    };
    state.sessions.unshift(item);
    if (state.sessions.length > 2500) {
      state.sessions = state.sessions.slice(0, 2500);
    }
    await persistAll('session');
    return item;
  }

  /* ---- Settings ---- */
  function getSettings() {
    return { ...state.settings };
  }

  async function updateSettings(partial) {
    state.settings = { ...state.settings, ...partial };
    await persistAll('settings');
    return getSettings();
  }

  /* ---- تخزين معزول لكل منصة + مخزن Plugins المستقل ---- */
  function getPlatformData(platformId, fallback = {}) {
    const raw = state.platformsData[platformId];
    if (raw === undefined || raw === null) {
      return JSON.parse(JSON.stringify(fallback));
    }
    return JSON.parse(JSON.stringify(raw));
  }

  async function savePlatformData(platformId, data) {
    state.platformsData[platformId] = JSON.parse(JSON.stringify(data));
    await persistAll(`platform:${platformId}`);
    return true;
  }

  async function deletePlatformData(platformId) {
    delete state.platformsData[platformId];
    await persistAll(`platform:${platformId}`);
  }

  function getInstalledPlugins() {
    return [...state.installedPlugins];
  }

  async function saveInstalledPlugin(pluginRecord) {
    const idx = state.installedPlugins.findIndex((p) => p.id === pluginRecord.id);
    if (idx !== -1) {
      state.installedPlugins[idx] = { ...state.installedPlugins[idx], ...pluginRecord };
    } else {
      state.installedPlugins.push(pluginRecord);
    }
    if (dbInstance) {
      await idbPutIn(IDB.PLUGINS_STORE, state.installedPlugins.find((p) => p.id === pluginRecord.id));
    } else {
      writeFallbackPlugins(state.installedPlugins);
    }
    notifyMutated('plugin');
    return pluginRecord;
  }

  async function removeInstalledPlugin(pluginId) {
    state.installedPlugins = state.installedPlugins.filter((p) => p.id !== pluginId);
    if (dbInstance) {
      await idbDeleteFrom(IDB.PLUGINS_STORE, pluginId);
    } else {
      writeFallbackPlugins(state.installedPlugins);
    }
    notifyMutated('plugin');
  }

  function getHiddenPlatforms() {
    return [...state.hiddenPlatforms];
  }

  async function setPlatformHidden(platformId, hidden) {
    const set = new Set(state.hiddenPlatforms);
    if (hidden) set.add(platformId);
    else set.delete(platformId);
    state.hiddenPlatforms = Array.from(set);
    await persistAll('settings');
    return [...state.hiddenPlatforms];
  }

  function saveScopedDraft(platformId, key, data) {
    try {
      const fullKey = `${STORAGE_KEYS.PLATFORM_DRAFT_PREFIX}${platformId}_${key}`;
      global.localStorage.setItem(fullKey, JSON.stringify({ ...data, savedAt: new Date().toISOString() }));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadScopedDraft(platformId, key) {
    try {
      const fullKey = `${STORAGE_KEYS.PLATFORM_DRAFT_PREFIX}${platformId}_${key}`;
      const raw = global.localStorage.getItem(fullKey);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function clearScopedDraft(platformId, key) {
    try {
      const fullKey = `${STORAGE_KEYS.PLATFORM_DRAFT_PREFIX}${platformId}_${key}`;
      global.localStorage.removeItem(fullKey);
    } catch (_) {}
  }


  /* ---- الروابط العكسية بين المنصات (Synapse Bidirectional Links) ---- */
  function getSynapseLinks() {
    return [...state.synapseLinks];
  }

  function getLinksForItem(platformId, itemId) {
    if (!platformId || !itemId) return [];
    return state.synapseLinks.filter(
      (lk) =>
        (lk.from && lk.from.platformId === platformId && lk.from.id === itemId) ||
        (lk.to && lk.to.platformId === platformId && lk.to.id === itemId)
    );
  }

  async function addSynapseLink(fromRef, toRef, relation = 'related') {
    if (!fromRef?.platformId || !fromRef?.id || !toRef?.platformId || !toRef?.id) return null;
    const dup = state.synapseLinks.find(
      (lk) =>
        lk.from?.platformId === fromRef.platformId &&
        lk.from?.id === fromRef.id &&
        lk.to?.platformId === toRef.platformId &&
        lk.to?.id === toRef.id
    );
    if (dup) return dup;
    const rec = {
      id: generateId('syn'),
      from: {
        platformId: String(fromRef.platformId),
        type: String(fromRef.type || 'item'),
        id: String(fromRef.id),
        label: String(fromRef.label || '').slice(0, 80),
      },
      to: {
        platformId: String(toRef.platformId),
        type: String(toRef.type || 'item'),
        id: String(toRef.id),
        label: String(toRef.label || '').slice(0, 80),
      },
      relation: String(relation || 'related'),
      createdAt: new Date().toISOString(),
    };
    state.synapseLinks.unshift(rec);
    if (state.synapseLinks.length > 1500) {
      state.synapseLinks = state.synapseLinks.slice(0, 1500);
    }
    await persistAll('synapse');
    return rec;
  }

  async function removeLinksForItem(platformId, itemId) {
    const before = state.synapseLinks.length;
    state.synapseLinks = state.synapseLinks.filter(
      (lk) =>
        !(lk.from?.platformId === platformId && lk.from?.id === itemId) &&
        !(lk.to?.platformId === platformId && lk.to?.id === itemId)
    );
    if (state.synapseLinks.length !== before) {
      await persistAll('synapse');
    }
  }

  function getDeviceVaultKey() {
    return deviceVaultKey;
  }

  function getVaultSecurityStatus() {
    if (vaultLockedReadOnly) {
      return { supported: true, encrypted: true, lockedReadOnly: true, label: vaultErrorReason };
    }
    if (!dbInstance) {
      return { supported: false, encrypted: false, lockedReadOnly: false, label: 'IndexedDB غير متاح — يعمل في وضع التوافق المؤقت.' };
    }
    if (!deviceVaultKey) {
      return {
        supported: false,
        encrypted: false,
        lockedReadOnly: false,
        label: 'تشفير الخزنة المحلي (AES-256-GCM) يتفعّل تلقائياً عبر رابط HTTPS (مثل GitHub Pages) أو localhost.',
      };
    }
    if (vaultEncryptedActive) {
      return {
        supported: true,
        encrypted: true,
        lockedReadOnly: false,
        label: '✓ الخزنة المحلية ورمز GitHub مشفّران بـ AES-256-GCM ومفتاح جهاز غير قابل للاستخراج.',
      };
    }
    return {
      supported: true,
      encrypted: false,
      lockedReadOnly: false,
      label: 'التشفير المحلي متاح على هذا الجهاز ويمكن تفعيله من الزر أعلاه.',
    };
  }

  async function saveMeta(key, value) {
    return idbPutIn(IDB.META_STORE, value, key);
  }

  async function getMeta(key) {
    return idbGetFrom(IDB.META_STORE, key);
  }

  async function deleteMeta(key) {
    return idbDeleteFrom(IDB.META_STORE, key);
  }

  /* ---- Export / Import الشامل + الدمج الذكي ---- */
  function collectAllScopedDrafts() {
    const drafts = {};
    try {
      const prefix = 'manasat_scoped_draft_';
      for (let i = 0; i < global.localStorage.length; i++) {
        const k = global.localStorage.key(i);
        if (k && k.startsWith(prefix)) {
          drafts[k.slice(prefix.length)] = JSON.parse(global.localStorage.getItem(k) || 'null');
        }
      }
    } catch (_) {}
    return drafts;
  }

  function restoreAllScopedDrafts(drafts) {
    if (!drafts || typeof drafts !== 'object') return;
    try {
      Object.keys(drafts).forEach((k) => {
        if (drafts[k] !== null && drafts[k] !== undefined) {
          global.localStorage.setItem(`manasat_scoped_draft_${k}`, JSON.stringify(drafts[k]));
        }
      });
    } catch (_) {}
  }

  function getBackupInventorySummary() {
    const pd = state.platformsData || {};
    const shukr = pd.shukr || {};
    const basira = pd.basira || {};
    const g27 = pd.goals2027 || {};
    const otherPids = Object.keys(pd).filter((id) => !['shukr', 'basira', 'goals2027'].includes(id));

    return {
      dhunubEntries: state.entries.length,
      dhunubCovenants: state.covenants.length,
      dhunubSessions: state.sessions.length,
      goals2027Goals: Array.isArray(g27.goals) ? g27.goals.length : 0,
      goals2027Logs: Array.isArray(g27.logs) ? g27.logs.length : 0,
      goals2027TodayTasks: Array.isArray(g27.todayTasks) ? g27.todayTasks.length : 0,
      shukrGratitudes: Array.isArray(shukr.gratitudes) ? shukr.gratitudes.length : 0,
      shukrStories: Array.isArray(shukr.stories) ? shukr.stories.length : 0,
      basiraExperiences: Array.isArray(basira.experiences) ? basira.experiences.length : 0,
      basiraCapsules: Array.isArray(basira.capsules) ? basira.capsules.length : 0,
      synapseLinks: state.synapseLinks.length,
      installedPlugins: state.installedPlugins.length,
      extraPlatformsCount: otherPids.length,
    };
  }

  function buildBackupObject() {
    let customHashtags = [];
    let hiddenHashtags = [];
    let customSpiritual = [];
    try {
      customHashtags = JSON.parse(global.localStorage.getItem(STORAGE_KEYS.CUSTOM_HASHTAGS) || '[]');
      hiddenHashtags = JSON.parse(global.localStorage.getItem(STORAGE_KEYS.HIDDEN_HASHTAGS) || '[]');
      customSpiritual = JSON.parse(global.localStorage.getItem(STORAGE_KEYS.CUSTOM_SPIRITUAL) || '[]');
    } catch (_) {}

    return {
      app: Manasat.Config.APP_NAME,
      version: Manasat.Config.APP_VERSION,
      scope: 'all-platforms-full',
      exportedAt: new Date().toISOString(),
      inventory: getBackupInventorySummary(),
      data: {
        entries: state.entries,
        covenants: state.covenants,
        sessions: state.sessions,
        settings: state.settings,
        platformsData: state.platformsData,
        installedPlugins: state.installedPlugins,
        hiddenPlatforms: state.hiddenPlatforms,
        synapseLinks: state.synapseLinks,
        dashIstighfar: loadDashIstighfar(),
        scopedDrafts: collectAllScopedDrafts(),
        customSpiritual,
        customHashtags,
        hiddenHashtags,
      },
    };
  }

  function formatBytesKB(bytes) {
    const b = Math.max(0, Number(bytes || 0));
    if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
    return `${(b / 1024).toFixed(1)} KB`;
  }

  function computeStringBytes(str) {
    try {
      return new Blob([String(str || '')]).size;
    } catch (_) {
      return String(str || '').length;
    }
  }

  function estimateBackupSize() {
    const backup = buildBackupObject();
    const jsonString = JSON.stringify(backup);
    const bytes = computeStringBytes(jsonString);
    return {
      bytes,
      sizeKB: formatBytesKB(bytes),
      inventory: backup.inventory,
    };
  }

  function summarizePayloadInventory(payload) {
    const pd = (payload && payload.platformsData && typeof payload.platformsData === 'object') ? payload.platformsData : {};
    const shukr = pd.shukr || {};
    const basira = pd.basira || {};
    const g27 = pd.goals2027 || {};
    const otherPids = Object.keys(pd).filter((id) => !['shukr', 'basira', 'goals2027'].includes(id));
    return {
      dhunubEntries: Array.isArray(payload.entries) ? payload.entries.length : 0,
      dhunubCovenants: Array.isArray(payload.covenants) ? payload.covenants.length : 0,
      dhunubSessions: Array.isArray(payload.sessions) ? payload.sessions.length : 0,
      goals2027Goals: Array.isArray(g27.goals) ? g27.goals.length : 0,
      goals2027Logs: Array.isArray(g27.logs) ? g27.logs.length : 0,
      goals2027TodayTasks: Array.isArray(g27.todayTasks) ? g27.todayTasks.length : 0,
      shukrGratitudes: Array.isArray(shukr.gratitudes) ? shukr.gratitudes.length : 0,
      shukrStories: Array.isArray(shukr.stories) ? shukr.stories.length : 0,
      basiraExperiences: Array.isArray(basira.experiences) ? basira.experiences.length : 0,
      basiraCapsules: Array.isArray(basira.capsules) ? basira.capsules.length : 0,
      synapseLinks: Array.isArray(payload.synapseLinks) ? payload.synapseLinks.length : 0,
      installedPlugins: Array.isArray(payload.installedPlugins) ? payload.installedPlugins.length : 0,
      extraPlatformsCount: otherPids.length,
    };
  }

  async function inspectBackupJSON(rawText, decryptPassphrase = '') {
    const bytes = computeStringBytes(rawText);
    let parsed = JSON.parse(rawText);
    let wasEncrypted = false;
    if (parsed && parsed.encrypted) {
      wasEncrypted = true;
      if (!decryptPassphrase) throw new Error('NEED_PASSPHRASE');
      const decryptedStr = await Manasat.Crypto.decryptAES(parsed, decryptPassphrase);
      parsed = JSON.parse(decryptedStr);
    }
    const payload = parsed.data || parsed;
    if (!payload || !Array.isArray(payload.entries)) {
      throw new Error('ملف النسخة الاحتياطية غير متوافق مع مراجعة.');
    }
    const plugins = Array.isArray(payload.installedPlugins)
      ? payload.installedPlugins.map((p) => ({ id: p.id, name: p.name || p.id, version: p.version || '1.0.0' }))
      : [];
    return {
      encrypted: wasEncrypted,
      app: parsed.app || 'مراجعة',
      version: parsed.version || '',
      exportedAt: parsed.exportedAt || null,
      bytes,
      sizeKB: formatBytesKB(bytes),
      inventory: summarizePayloadInventory(payload),
      plugins,
    };
  }

  async function exportBackupJSON(encryptPassphrase = '') {
    const backup = buildBackupObject();
    const jsonString = JSON.stringify(backup, null, 2);
    if (encryptPassphrase) {
      const encrypted = await Manasat.Crypto.encryptAES(jsonString, encryptPassphrase);
      const content = JSON.stringify(encrypted, null, 2);
      const bytes = computeStringBytes(content);
      return {
        filename: `murajaa-backup-${new Date().toISOString().slice(0, 10)}.enc.json`,
        content,
        bytes,
        sizeKB: formatBytesKB(bytes),
        inventory: backup.inventory,
      };
    }
    const bytes = computeStringBytes(jsonString);
    return {
      filename: `murajaa-backup-${new Date().toISOString().slice(0, 10)}.json`,
      content: jsonString,
      bytes,
      sizeKB: formatBytesKB(bytes),
      inventory: backup.inventory,
    };
  }

  function mergeById(existing, incoming) {
    const map = new Map((existing || []).map((item) => [item.id, item]));
    (incoming || []).forEach((item) => {
      if (!item || !item.id) return;
      const prev = map.get(item.id);
      const incTs = new Date(item.updatedAt || item.installedAt || item.createdAt || 0).getTime() || 0;
      const prevTs = prev ? (new Date(prev.updatedAt || prev.installedAt || prev.createdAt || 0).getTime() || 0) : -1;
      if (!prev || incTs >= prevTs) {
        map.set(item.id, item);
      }
    });
    return Array.from(map.values());
  }

  async function importBackupJSON(rawText, mode = 'merge', decryptPassphrase = '') {
    let parsed = JSON.parse(rawText);
    if (parsed && parsed.encrypted) {
      if (!decryptPassphrase) throw new Error('NEED_PASSPHRASE');
      const decryptedStr = await Manasat.Crypto.decryptAES(parsed, decryptPassphrase);
      parsed = JSON.parse(decryptedStr);
    }

    const payload = parsed.data || parsed;
    if (!payload || !Array.isArray(payload.entries)) {
      throw new Error('ملف النسخة الاحتياطية غير متوافق مع مراجعة.');
    }

    // استعادة نسخة احتياطية صالحة تفتح القفل الآمن للخزنة
    vaultLockedReadOnly = false;
    vaultErrorReason = '';

    if (mode === 'replace') {
      state.entries = payload.entries || [];
      state.covenants = payload.covenants || [];
      state.sessions = payload.sessions || [];
      if (payload.settings) state.settings = { ...DEFAULT_SETTINGS, ...payload.settings };
      state.platformsData = payload.platformsData && typeof payload.platformsData === 'object' ? payload.platformsData : {};
      state.installedPlugins = Array.isArray(payload.installedPlugins) ? payload.installedPlugins : [];
      state.hiddenPlatforms = Array.isArray(payload.hiddenPlatforms) ? payload.hiddenPlatforms : [];
      state.synapseLinks = Array.isArray(payload.synapseLinks) ? payload.synapseLinks : [];
    } else {
      state.entries = mergeById(state.entries, payload.entries);
      state.covenants = mergeById(state.covenants, payload.covenants);
      state.sessions = mergeById(state.sessions, payload.sessions);
      if (payload.platformsData && typeof payload.platformsData === 'object') {
        Object.keys(payload.platformsData).forEach((pid) => {
          const incoming = payload.platformsData[pid];
          const existing = state.platformsData[pid];
          if (!existing) {
            state.platformsData[pid] = incoming;
          } else if (typeof incoming === 'object' && incoming !== null) {
            const merged = { ...existing };
            Object.keys(incoming).forEach((k) => {
              const incVal = incoming[k];
              const exVal = existing[k];
              if (Array.isArray(exVal) && Array.isArray(incVal) && incVal.every((x) => x && x.id)) {
                merged[k] = mergeById(exVal, incVal);
              } else if (
                exVal && incVal && typeof exVal === 'object' && typeof incVal === 'object' &&
                !Array.isArray(exVal) && !Array.isArray(incVal) &&
                typeof exVal.count === 'number' && typeof incVal.count === 'number'
              ) {
                // دمج ذكي لعدّادات مثل shukr.hamd: نحتفظ بالقيمة الأعلى دون تصفير عرضي
                merged[k] = {
                  ...exVal,
                  ...incVal,
                  count: Math.max(exVal.count, incVal.count),
                };
              } else if (
                exVal && incVal && typeof exVal === 'object' && typeof incVal === 'object' &&
                !Array.isArray(exVal) && !Array.isArray(incVal)
              ) {
                const subMerged = { ...exVal };
                Object.keys(incVal).forEach((sk) => {
                  if (Array.isArray(exVal[sk]) && Array.isArray(incVal[sk])) {
                    subMerged[sk] = Array.from(new Set([...exVal[sk], ...incVal[sk]]));
                  } else {
                    subMerged[sk] = incVal[sk];
                  }
                });
                merged[k] = subMerged;
              } else {
                merged[k] = incVal;
              }
            });
            state.platformsData[pid] = merged;
          }
        });
      }
      if (Array.isArray(payload.installedPlugins)) {
        state.installedPlugins = mergeById(state.installedPlugins, payload.installedPlugins);
      }
      if (Array.isArray(payload.hiddenPlatforms)) {
        state.hiddenPlatforms = Array.from(new Set([...state.hiddenPlatforms, ...payload.hiddenPlatforms]));
      }
      if (Array.isArray(payload.synapseLinks)) {
        state.synapseLinks = mergeById(state.synapseLinks, payload.synapseLinks);
      }
    }

    // استعادة الآيات المخصصة وعدّاد الرئيسية والهاشتاجات
    if (Array.isArray(payload.customSpiritual)) {
      try {
        const currentSp = JSON.parse(global.localStorage.getItem(STORAGE_KEYS.CUSTOM_SPIRITUAL) || '[]');
        const nextSp = mode === 'replace' ? payload.customSpiritual : mergeById(currentSp, payload.customSpiritual);
        global.localStorage.setItem(STORAGE_KEYS.CUSTOM_SPIRITUAL, JSON.stringify(nextSp));
      } catch (_) {}
    }

    if (payload.dashIstighfar && typeof payload.dashIstighfar === 'object') {
      const cur = loadDashIstighfar();
      const nextDash = mode === 'replace'
        ? payload.dashIstighfar
        : {
            ...cur,
            ...payload.dashIstighfar,
            count: Math.max(Number(cur.count || 0), Number(payload.dashIstighfar.count || 0)),
          };
      try {
        global.localStorage.setItem(STORAGE_KEYS.DASH_ISTIGHFAR, JSON.stringify(nextDash));
      } catch (_) {}
    }

    const dedupeTagList = (a, b) => {
      const merged = [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])];
      return Manasat.Hashtags?.deduplicateTags ? Manasat.Hashtags.deduplicateTags(merged) : Array.from(new Set(merged));
    };

    if (Array.isArray(payload.customHashtags)) {
      try {
        const curCustom = JSON.parse(global.localStorage.getItem(STORAGE_KEYS.CUSTOM_HASHTAGS) || '[]');
        const nextCustom = mode === 'replace' ? payload.customHashtags : dedupeTagList(curCustom, payload.customHashtags);
        global.localStorage.setItem(STORAGE_KEYS.CUSTOM_HASHTAGS, JSON.stringify(nextCustom));
      } catch (_) {}
    }
    if (Array.isArray(payload.hiddenHashtags)) {
      try {
        const curHidden = JSON.parse(global.localStorage.getItem(STORAGE_KEYS.HIDDEN_HASHTAGS) || '[]');
        const nextHidden = mode === 'replace' ? payload.hiddenHashtags : dedupeTagList(curHidden, payload.hiddenHashtags);
        global.localStorage.setItem(STORAGE_KEYS.HIDDEN_HASHTAGS, JSON.stringify(nextHidden));
      } catch (_) {}
    }

    if (payload.scopedDrafts) restoreAllScopedDrafts(payload.scopedDrafts);
    await persistPluginsStore();
    await persistAll(null);
    return {
      entriesCount: state.entries.length,
      covenantsCount: state.covenants.length,
      inventory: getBackupInventorySummary(),
    };
  }

  async function wipeAllData(includeAuth = false) {
    vaultLockedReadOnly = false;
    vaultErrorReason = '';
    state = {
      entries: [],
      covenants: [],
      sessions: [],
      settings: { ...DEFAULT_SETTINGS },
      platformsData: {},
      installedPlugins: [],
      hiddenPlatforms: [],
      synapseLinks: [],
    };
    clearEntryDraft();
    await idbClearStore(IDB.PLUGINS_STORE);
    await deleteMeta('gh_sync_vault');
    await persistAll(null);
    try {
      global.localStorage.removeItem(STORAGE_KEYS.FALLBACK_DB);
      global.localStorage.removeItem(STORAGE_KEYS.FALLBACK_PLUGINS);
      global.localStorage.removeItem(STORAGE_KEYS.CUSTOM_SPIRITUAL);
      global.localStorage.removeItem(STORAGE_KEYS.CUSTOM_HASHTAGS);
      global.localStorage.removeItem(STORAGE_KEYS.HIDDEN_HASHTAGS);
      global.localStorage.removeItem(STORAGE_KEYS.GITHUB_SYNC);
      global.localStorage.removeItem(STORAGE_KEYS.DASH_ISTIGHFAR);
      if (includeAuth) {
        global.localStorage.removeItem(STORAGE_KEYS.AUTH_HASH);
        global.localStorage.removeItem(STORAGE_KEYS.AUTH_SALT);
        global.localStorage.removeItem(STORAGE_KEYS.AUTH_ENABLED);
        global.localStorage.removeItem(STORAGE_KEYS.BIOMETRIC_CRED);
        global.localStorage.removeItem(STORAGE_KEYS.BIOMETRIC_ENABLED);
      }
    } catch (_) {}
  }

  Manasat.Storage = {
    init,
    generateId,
    onDataMutated,
    getState,
    isVaultLocked,
    saveEntryDraft,
    loadEntryDraft,
    clearEntryDraft,
    loadDashIstighfar,
    saveDashIstighfar,
    getEntries,
    getEntryById,
    saveEntry,
    deleteEntry,
    markEntryRepented,
    renameHashtagAcrossEntries,
    deleteHashtagAcrossEntries,
    getCovenants,
    saveCovenant,
    checkInCovenant,
    resetCovenantStreak,
    deleteCovenant,
    getSessions,
    saveSession,
    getSettings,
    updateSettings,
    getPlatformData,
    savePlatformData,
    deletePlatformData,
    getInstalledPlugins,
    saveInstalledPlugin,
    removeInstalledPlugin,
    getHiddenPlatforms,
    setPlatformHidden,
    getSynapseLinks,
    getLinksForItem,
    addSynapseLink,
    removeLinksForItem,
    saveScopedDraft,
    loadScopedDraft,
    clearScopedDraft,
    getDeviceVaultKey,
    getVaultSecurityStatus,
    saveMeta,
    getMeta,
    deleteMeta,
    formatBytesKB,
    estimateBackupSize,
    inspectBackupJSON,
    buildBackupObject,
    exportBackupJSON,
    getBackupInventorySummary,
    importBackupJSON,
    wipeAllData,
  };
})(window);
