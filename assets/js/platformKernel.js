/**
 * platformKernel.js — النواة العصبية الموحّدة (ManasatCore v5 — Synapse Protocol)
 * - بروتوكول الترحيل الذكي بين المنصات (Core.Intents & Core.Query)
 * - بروتوكول الإشارات اليومية الموحّد (Core.Signals) + الروابط العكسية (Core.Links)
 * - شريط التبديل السريع بين المنصات (Quick Switcher) + كبسولة المؤقت الحيّ العالمية
 * - مرصد القيادة الشامل (Insights v2): الرادار الرباعي، تشريح اليوم 360°، محرك السبب والنتيجة،
 *   جاذبية الهاشتاجات الموحّدة، مستكشف الهاشتاج عبر كل المنصات، والملخص الشهري والسنوي بـ 4 مسارات
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const RESERVED_IDS = new Set(['insights', 'plugins', 'settings', 'day-xray']);

  const builtinRegistry = new Map();
  const activeRegistry = new Map();
  const prebootQueue = [];

  let surfaceStack = ['dhunub'];
  let activeSurface = 'dhunub'; // 'dhunub' | 'insights' | 'plugins' | 'day-xray' | '<platformId>'
  let mountedPluginId = null;
  let pluginSubpageStack = [];
  let shelfOpen = false;
  let shelfHasHistoryEntry = false;
  let searchOpen = false;
  let searchHasHistoryEntry = false;
  let tagExplorerOpen = false;
  let tagExplorerHasHistoryEntry = false;
  let backupCenterOpen = false;
  let backupCenterHasHistoryEntry = false;
  let pdfStudioOpen = false;
  let pdfStudioHasHistoryEntry = false;
  let insightsDigestTab = 'monthly';
  let pdfStudioState = { style: 'pro', mode: 'full', range: 'all', platforms: null };
  let activeTagExplorerTag = '';
  let cachedTagResults = [];

  // شاشة تشريح اليوم 360°
  let activeXRayDate = '';
  let cachedXRayTimeline = [];

  // شريط الموبايل السفلي والزر العائم للمنصات الإضافية
  let pluginBottomNavCallback = null;
  let pluginFabCallback = null;


  // حالة Insights v2
  let insightsRange = '30';
  let insightsHeatmapFilter = 'all';
  let insightsHeatmapMode = '28';
  let digestMonthOffset = 0;
  let annualCalendarMode = 'hijri';
  let annualYearOffset = 0;
  let lastMonthlyDigest = null;
  let lastAnnualDigest = null;
  let initialized = false;

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toLocalYMD(date = new Date()) {
    const d = date instanceof Date ? date : Manasat.SessionTimer.parseDateSafe(date);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function shiftYMD(ymd, deltaDays) {
    const d = Manasat.SessionTimer.parseDateSafe(ymd || toLocalYMD());
    d.setDate(d.getDate() + deltaDays);
    return toLocalYMD(d);
  }

  function formatMinutesShort(totalMin) {
    const m = Math.max(0, Math.round(Number(totalMin || 0)));
    if (m === 0) return '0 د';
    const h = Math.floor(m / 60);
    const r = m % 60;
    if (h === 0) return `${r} د`;
    if (r === 0) return `${h} س`;
    return `${h} س ${r} د`;
  }


  /* ========================================================================
     1. شريط التنقل السفلي والزر العائم الموحّدان للمنصات الإضافية
     ======================================================================== */
  function setPluginBottomNav(items, onSelect) {
    const nav = document.getElementById('plugin-bottom-nav');
    if (!nav) return;
    if (!Array.isArray(items) || items.length === 0) {
      nav.innerHTML = '';
      nav.classList.add('hidden');
      pluginBottomNavCallback = null;
      return;
    }
    pluginBottomNavCallback = typeof onSelect === 'function' ? onSelect : null;
    nav.style.gridTemplateColumns = `repeat(${Math.min(6, items.length)}, minmax(0, 1fr))`;
    nav.innerHTML = items
      .map(
        (it) => `
        <button type="button" class="bnav-item ${it.active ? 'active' : ''}" data-plugin-bnav="${escapeHTML(it.id)}">
          <span class="bnav-icon">${escapeHTML(it.icon || '✨')}</span>
          <span>${escapeHTML(it.label || '')}</span>
          ${it.badge ? `<span class="bnav-badge">${escapeHTML(it.badge)}</span>` : ''}
        </button>`
      )
      .join('');
    nav.classList.remove('hidden');
  }

  function setPluginFab(opts) {
    const fab = document.getElementById('plugin-fab-btn');
    if (!fab) return;
    if (!opts) {
      fab.classList.add('hidden');
      pluginFabCallback = null;
      return;
    }
    pluginFabCallback = typeof opts.onClick === 'function' ? opts.onClick : null;
    fab.innerHTML = `<span style="font-size:1.2rem;line-height:1;">${escapeHTML(opts.icon || '+')}</span><span>${escapeHTML(opts.label || 'إضافة')}</span>`;
    fab.setAttribute('aria-label', opts.label || 'إضافة');
    fab.classList.remove('hidden');
  }

  function clearPluginChrome() {
    setPluginBottomNav(null);
    setPluginFab(null);
  }

  /* ========================================================================
     3. بروتوكول النوايا والاستعلامات والروابط العكسية (Core.Intents & Core.Links)
     ======================================================================== */
  function canHandleIntent(targetId, action) {
    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    if (hiddenSet.has(targetId)) return false;
    const plugin = activeRegistry.get(targetId);
    if (!plugin || typeof plugin.handleIntent !== 'function') return false;
    if (Array.isArray(plugin.supportedIntents)) {
      return plugin.supportedIntents.includes(action);
    }
    return true;
  }

  function queryPlatform(targetId, queryName, params = {}) {
    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    if (hiddenSet.has(targetId)) return null;
    const plugin = activeRegistry.get(targetId);
    if (!plugin || typeof plugin.handleQuery !== 'function') return null;
    try {
      return plugin.handleQuery(createScopedCore(targetId), queryName, params);
    } catch (err) {
      console.warn(`Query ${targetId}.${queryName} failed:`, err);
      return null;
    }
  }

  function sendIntent(targetId, action, payload = {}) {
    if (!canHandleIntent(targetId, action)) {
      Manasat.UI.toast(`المنصة المستهدفة (${targetId}) غير مفعّلة حالياً.`, 'info');
      return false;
    }
    const plugin = activeRegistry.get(targetId);
    openSurface(targetId, { keepOverlayHistoryForFollowup: true });
    setTimeout(() => {
      try {
        plugin.handleIntent(createScopedCore(targetId), action, payload);
      } catch (err) {
        console.warn(`Intent ${targetId}.${action} error:`, err);
      }
    }, 35);
    return true;
  }

  function openLinkRef(ref) {
    if (!ref || !ref.platformId) return;
    const plugin = activeRegistry.get(ref.platformId);
    if (!plugin) {
      Manasat.UI.toast('المنصة المرتبطة غير مثبّتة حالياً.', 'info');
      return;
    }
    openSurface(ref.platformId, { keepOverlayHistoryForFollowup: true });
    setTimeout(() => {
      if (typeof plugin.openSearchResult === 'function') {
        plugin.openSearchResult(createScopedCore(ref.platformId), {
          type: ref.type,
          id: ref.id,
          date: ref.date,
        });
      }
    }, 35);
  }

  function getPlatformMeta(platformId) {
    const p = activeRegistry.get(platformId);
    return p
      ? { id: p.id, name: p.name, icon: p.icon || '✨', accent: p.accent || '#1E5647' }
      : { id: platformId, name: platformId, icon: '🔗', accent: '#6B7280' };
  }

  /* ========================================================================
     4. إنشاء واجهة SDK المعزولة لكل منصة (ManasatCore v5 SDK)
     ======================================================================== */
  function createScopedCore(platformId) {
    return Object.freeze({
      platformId,
      version: Manasat.Config.APP_VERSION,

      storage: {
        get(defaultVal = {}) {
          return Manasat.Storage.getPlatformData(platformId, defaultVal);
        },
        async save(data) {
          await Manasat.Storage.savePlatformData(platformId, data);
          renderSideShelf();
          renderQuickSwitcher();
          renderTodayPulse();
          return true;
        },
        saveDraft(key, obj) {
          return Manasat.Storage.saveScopedDraft(platformId, key, obj);
        },
        loadDraft(key) {
          return Manasat.Storage.loadScopedDraft(platformId, key);
        },
        clearDraft(key) {
          return Manasat.Storage.clearScopedDraft(platformId, key);
        },
      },

      ui: {
        toast(msg, type = 'info', duration = 3000) {
          Manasat.UI.toast(msg, type, duration);
        },
        modal(opts) {
          return Manasat.UI.showModal(opts);
        },
        choiceModal(opts) {
          return Manasat.UI.showChoiceModal(opts);
        },
        haptic(ms = 14) {
          try {
            if (navigator.vibrate) navigator.vibrate(ms);
          } catch (_) {}
        },
        escapeHTML,
        openShelf,
        openPlatform(id, intentObj = null) {
          if (intentObj && intentObj.action) {
            sendIntent(id, intentObj.action, intentObj.payload || {});
          } else {
            openSurface(id);
          }
        },
        openTagExplorer(tag) {
          openTagExplorer(tag);
        },
        setBottomNav(items, onSelect) {
          if (mountedPluginId === platformId) setPluginBottomNav(items, onSelect);
        },
        setFab(opts) {
          if (mountedPluginId === platformId) setPluginFab(opts);
        },
      },

      intents: {
        canHandle: canHandleIntent,
        send: sendIntent,
        query: queryPlatform,
      },

      links: {
        async add(fromRef, toRef, relation = 'related') {
          return Manasat.Storage.addSynapseLink(fromRef, toRef, relation);
        },
        forItem(itemId) {
          return Manasat.Storage.getLinksForItem(platformId, itemId).map((lk) => {
            const other =
              lk.from.platformId === platformId && lk.from.id === itemId ? lk.to : lk.from;
            const meta = getPlatformMeta(other.platformId);
            return { ...other, relation: lk.relation, platformName: meta.name, platformIcon: meta.icon };
          });
        },
        async removeForItem(itemId) {
          return Manasat.Storage.removeLinksForItem(platformId, itemId);
        },
        open: openLinkRef,
      },

      liveActivity: {
        setTimer() {},
        clearTimer() {},
      },

      nav: {
        pushSubpage(onBack) {
          pluginSubpageStack.push({ onBack: typeof onBack === 'function' ? onBack : null });
          Manasat.UI?.pushShellHistory?.(`plugin:${platformId}:${pluginSubpageStack.length}`);
        },
        closeSubpage(fromPopstate = false) {
          if (pluginSubpageStack.length > 0) pluginSubpageStack.pop();
          setSubpageChrome(pluginSubpageStack.length > 0);
          if (!fromPopstate) Manasat.UI?.popShellHistorySilent?.();
        },
        popSubpage() {
          if (pluginSubpageStack.length > 0) pluginSubpageStack.pop();
          setSubpageChrome(pluginSubpageStack.length > 0);
        },
        clearSubpages() {
          pluginSubpageStack = [];
          setSubpageChrome(false);
        },
        setSubpageMode(active) {
          setSubpageChrome(Boolean(active));
        },
      },

      time: {
        formatHijri(d = new Date()) {
          return Manasat.SessionTimer.formatHijriDate(d);
        },
        getHijriMonthInfo(d = new Date()) {
          return Manasat.SessionTimer.getHijriMonthInfo(d);
        },
        getGregorianMonthInfo(d = new Date()) {
          return Manasat.SessionTimer.getGregorianMonthInfo(d);
        },
        parseDateSafe(d) {
          return Manasat.SessionTimer.parseDateSafe(d);
        },
        formatGregorian(d = new Date()) {
          return Manasat.SessionTimer.formatGregorianDate(d);
        },
        formatTime(d = new Date()) {
          return Manasat.SessionTimer.formatTime(d);
        },
        toLocalYMD,
      },

      hashtags: {
        normalizeArabic: Manasat.Hashtags.normalizeArabic,
        cleanTagLabel: Manasat.Hashtags.cleanTagLabel,
        deduplicateTags: Manasat.Hashtags.deduplicateTags,
      },

      id(prefix = 'item') {
        return Manasat.Storage.generateId(prefix);
      },

      refreshShelf() {
        renderSideShelf();
        renderQuickSwitcher();
        renderTodayPulse();
      },
    });
  }

  /* ========================================================================
     5. تسجيل وتحميل واستيراد المنصات (Plugin Registry & Hot-Import)
     ======================================================================== */
  function validatePlugin(plugin, allowReserved = false) {
    if (!plugin || typeof plugin !== 'object') {
      throw new Error('كود المنصة لم يُرجع كائن منصة صالح.');
    }
    const id = String(plugin.id || '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,32}$/.test(id)) {
      throw new Error('معرّف المنصة (id) يجب أن يتكون من أحرف إنجليزية صغيرة أو أرقام (2 إلى 32 حرفاً).');
    }
    if (!allowReserved && RESERVED_IDS.has(id)) {
      throw new Error(`المعرّف «${id}» محجوز لنواة النظام؛ يرجى اختيار معرّف آخر للمنصة.`);
    }
    if (!plugin.name || !String(plugin.name).trim()) {
      throw new Error('يجب أن تحتوي المنصة على اسم واضح (name).');
    }
    if (typeof plugin.mount !== 'function') {
      throw new Error('المنصة الإضافية يجب أن تحتوي على دالة mount(container, core).');
    }
    return {
      ...plugin,
      id,
      name: String(plugin.name).trim(),
      subtitle: String(plugin.subtitle || 'منصة شخصية مستقلة').trim(),
      icon: String(plugin.icon || '✨'),
      version: String(plugin.version || '1.0.0'),
    };
  }

  function register(plugin, meta = { origin: 'builtin' }) {
    if (!initialized && meta.origin === 'builtin') {
      prebootQueue.push({ plugin, meta });
      return;
    }
    const valid = validatePlugin(plugin, meta.origin === 'builtin');
    const record = {
      ...valid,
      _origin: meta.origin || 'builtin',
      _filename: meta.filename || `${valid.id}.platform.js`,
      _installedAt: meta.installedAt || null,
    };

    if (meta.origin === 'builtin') {
      builtinRegistry.set(valid.id, record);
      const existing = activeRegistry.get(valid.id);
      if (!existing || existing._origin === 'builtin') {
        activeRegistry.set(valid.id, record);
      }
    } else {
      activeRegistry.set(valid.id, record);
    }

    if (initialized) {
      renderSideShelf();
      renderQuickSwitcher();
      renderTodayPulse();
      refreshPdfScopeSelect();
      if (activeSurface === 'plugins') renderPluginsManager();
    }
  }

  function evaluatePluginCode(sourceCode) {
    const code = String(sourceCode || '').trim();
    if (!code) throw new Error('ملف أو كود المنصة فارغ.');

    let captured = null;
    const captureCore = {
      register(pluginObj) {
        captured = pluginObj;
      },
      registerBuiltin(pluginObj) {
        captured = pluginObj;
      },
    };

    try {
      const fn = new Function('ManasatCore', 'window', `"use strict";\n${code}`);
      const fakeWin = Object.create(global);
      Object.defineProperty(fakeWin, 'ManasatCore', {
        value: captureCore,
        configurable: true,
        writable: true,
      });
      const ret = fn(captureCore, fakeWin);
      if (!captured && ret && typeof ret === 'object' && ret.id) {
        captured = ret;
      }
    } catch (err) {
      throw new Error(`خطأ برمجي داخل كود المنصة: ${err.message}`);
    }

    if (!captured) {
      throw new Error('لم يقم الملف بتسجيل المنصة عبر ManasatCore.register(plugin).');
    }
    return validatePlugin(captured, false);
  }

  async function importPlatformCode(sourceCode, filename = 'custom.platform.js') {
    const plugin = evaluatePluginCode(sourceCode);
    const isUpgrade = activeRegistry.has(plugin.id);
    const now = new Date().toISOString();

    await Manasat.Storage.saveInstalledPlugin({
      id: plugin.id,
      name: plugin.name,
      subtitle: plugin.subtitle,
      icon: plugin.icon,
      version: plugin.version,
      filename: filename || `${plugin.id}.platform.js`,
      code: sourceCode,
      installedAt: now,
      updatedAt: now,
    });

    await Manasat.Storage.setPlatformHidden(plugin.id, false);

    const wasActive = activeSurface === plugin.id;
    if (wasActive) unmountActivePlugin();

    register(plugin, {
      origin: 'imported',
      filename: filename || `${plugin.id}.platform.js`,
      installedAt: now,
    });

    if (wasActive) mountPlugin(plugin.id);

    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();

    return { plugin, isUpgrade };
  }

  function getDefaultHomePlatformId(excludeId = null) {
    const visible = getVisiblePlatforms().filter((p) => p.id !== excludeId);
    if (visible.some((p) => p.id === 'dhunub')) return 'dhunub';
    return visible.length > 0 ? visible[0].id : 'insights';
  }

  async function removeImportedPlatform(platformId, wipeData = false) {
    if (activeSurface === platformId) openSurface(getDefaultHomePlatformId(platformId));
    await Manasat.Storage.removeInstalledPlugin(platformId);
    if (wipeData) await Manasat.Storage.deletePlatformData(platformId);

    if (builtinRegistry.has(platformId)) {
      activeRegistry.set(platformId, builtinRegistry.get(platformId));
    } else {
      activeRegistry.delete(platformId);
      document.getElementById(`platform-style-${platformId}`)?.remove();
    }

    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();
  }

  async function togglePlatformVisibility(platformId) {
    const hidden = Manasat.Storage.getHiddenPlatforms();
    const isNowHidden = !hidden.includes(platformId);
    if (isNowHidden && getVisiblePlatforms().length <= 1) {
      Manasat.UI.toast('يجب إبقاء منصة واحدة على الأقل ظاهرة.', 'info');
      return;
    }
    await Manasat.Storage.setPlatformHidden(platformId, isNowHidden);
    if (isNowHidden && activeSurface === platformId) openSurface(getDefaultHomePlatformId(platformId));
    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();
  }

  function exportImportedPlatformFile(platformId) {
    const rec = Manasat.Storage.getInstalledPlugins().find((p) => p.id === platformId);
    if (!rec || !rec.code) {
      Manasat.UI.toast('هذه المنصة مدمجة داخل مجلد platforms/ مباشرة.', 'info');
      return;
    }
    const blob = new Blob([rec.code], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = rec.filename || `${rec.id}.platform.js`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ========================================================================
     6. الهوية اللونية + شريط التبديل السريع + دورة حياة المنصة ومصالحة History
     ======================================================================== */
  function applyPlatformAccent(plugin) {
    const rootStyle = document.documentElement.style;
    const isDarkLike =
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      document.documentElement.getAttribute('data-theme') === 'amoled';

    if (plugin && plugin.id !== 'dhunub' && plugin.accent) {
      const accent = isDarkLike && plugin.accentDark ? plugin.accentDark : plugin.accent;
      const hover = isDarkLike && plugin.accentDarkHover ? plugin.accentDarkHover : (plugin.accentHover || accent);
      rootStyle.setProperty('--accent-primary', accent);
      rootStyle.setProperty('--accent-primary-hover', hover);
      if (plugin.accentSoft) rootStyle.setProperty('--accent-primary-soft', plugin.accentSoft);
      if (plugin.accentBorder) rootStyle.setProperty('--accent-primary-border', plugin.accentBorder);
    } else {
      rootStyle.removeProperty('--accent-primary');
      rootStyle.removeProperty('--accent-primary-hover');
      rootStyle.removeProperty('--accent-primary-soft');
      rootStyle.removeProperty('--accent-primary-border');
    }
  }

  function renderQuickSwitcher() {
    const bar = document.getElementById('quick-switcher-bar');
    const scroll = document.getElementById('quick-switcher-scroll');
    if (!bar || !scroll) return;

    const settings = Manasat.Storage.getSettings();
    const show = settings.showQuickSwitcher !== false;
    bar.classList.toggle('hidden', !show);
    if (!show) return;

    const visible = getVisiblePlatforms();
    const insightsActive = activeSurface === 'insights' || activeSurface === 'day-xray';
    const items = [
      `<button type="button" class="qs-pill ${insightsActive ? 'active' : ''}" style="--item-accent:#9E7432;" data-shelf-open="insights">📊 المرصد</button>`,
      ...visible.map((p) => {
        const badge = getSafeBadge(p);
        const accent = p.accent || '#1E5647';
        return `<button type="button" class="qs-pill ${activeSurface === p.id ? 'active' : ''}" style="--item-accent:${escapeHTML(accent)};" data-shelf-open="${escapeHTML(p.id)}">${escapeHTML(p.icon)} ${escapeHTML(p.name)}${badge ? ` <span class="qs-pill-badge">${escapeHTML(badge)}</span>` : ''}</button>`;
      }),
    ];
    scroll.innerHTML = items.join('');
  }

  function updateHeaderBrand() {
    const titleEl = document.getElementById('shell-brand-title');
    const subEl = document.getElementById('shell-brand-subtitle');
    const markEl = document.getElementById('shell-brand-mark');
    const newEntryBtn = document.getElementById('new-entry-btn');
    const sessionStrip = document.getElementById('shell-session-strip');
    const timerCluster = document.getElementById('shell-timer-cluster');

    if (timerCluster) timerCluster.classList.toggle('hidden', activeSurface !== 'dhunub');

    if (activeSurface === 'insights') {
      if (titleEl) titleEl.textContent = 'مرصد الرؤى الشاملة';
      if (subEl) subEl.textContent = 'الرادار الرباعي، الترابط، وملخص الشهر والسنة';
      if (markEl) markEl.textContent = '📊';
      if (newEntryBtn) newEntryBtn.classList.add('hidden');
      if (sessionStrip) sessionStrip.classList.remove('hidden');
    } else if (activeSurface === 'day-xray') {
      if (titleEl) titleEl.textContent = 'تشريح اليوم 360°';
      if (subEl) subEl.textContent = 'كل ما حدث في هذا اليوم عبر جميع منصاتك';
      if (markEl) markEl.textContent = '🔬';
      if (newEntryBtn) newEntryBtn.classList.add('hidden');
      if (sessionStrip) sessionStrip.classList.add('hidden');
    } else if (activeSurface === 'plugins') {
      if (titleEl) titleEl.textContent = 'إدارة المنصات';
      if (subEl) subEl.textContent = 'استيراد وتحديث المنصات الإضافية بملف واحد';
      if (markEl) markEl.textContent = '🧩';
      if (newEntryBtn) newEntryBtn.classList.add('hidden');
      if (sessionStrip) sessionStrip.classList.add('hidden');
    } else if (activeSurface === 'settings') {
      if (titleEl) titleEl.textContent = 'الإعدادات والمزامنة';
      if (subEl) subEl.textContent = 'مراجعة — القفل، البصمة، المظهر، والنسخ الشامل';
      if (markEl) markEl.textContent = '⚙️';
      if (newEntryBtn) newEntryBtn.classList.add('hidden');
      if (sessionStrip) sessionStrip.classList.add('hidden');
    } else if (activeSurface === 'dhunub') {
      if (titleEl) titleEl.textContent = 'منصة الذنوب';
      if (subEl) subEl.textContent = 'محاسبة النفس والتوبة والمتابعة العملية';
      if (markEl) {
        markEl.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3C8.5 8 6 11.5 6 15a6 6 0 0 0 12 0c0-3.5-2.5-7-6-12z"></path><circle cx="12" cy="15" r="1.8" fill="#D4AE6A" stroke="none"></circle></svg>`;
      }
      if (newEntryBtn) newEntryBtn.classList.remove('hidden');
      if (sessionStrip) sessionStrip.classList.remove('hidden');
    } else {
      const plugin = activeRegistry.get(activeSurface);
      if (plugin) {
        if (titleEl) titleEl.textContent = plugin.name;
        if (subEl) subEl.textContent = plugin.subtitle || 'منصة شخصية خاصة';
        if (markEl) markEl.textContent = plugin.icon || '✨';
      }
      if (newEntryBtn) newEntryBtn.classList.add('hidden');
      if (sessionStrip) sessionStrip.classList.remove('hidden');
    }

    renderQuickSwitcher();
  }

  function setSubpageChrome(isSubpage) {
    const shell = document.getElementById('app-shell');
    if (shell) shell.classList.toggle('subpage-mode', Boolean(isSubpage));
  }

  function unmountActivePlugin() {
    if (!mountedPluginId) return;
    const prev = activeRegistry.get(mountedPluginId);
    if (prev && typeof prev.unmount === 'function') {
      try {
        prev.unmount();
      } catch (err) {
        console.warn('Plugin unmount warning:', err);
      }
    }
    const host = document.getElementById('platform-host-root');
    if (host) {
      host.innerHTML = '';
      host.removeAttribute('data-platform');
    }
    clearPluginChrome();
    pluginSubpageStack = [];
    setSubpageChrome(false);
    mountedPluginId = null;
  }

  function mountPlugin(platformId) {
    const plugin = activeRegistry.get(platformId);
    const host = document.getElementById('platform-host-root');
    if (!plugin || !host) return;

    unmountActivePlugin();

    const styleId = `platform-style-${plugin.id}`;
    let styleEl = document.getElementById(styleId);
    if (plugin.styles) {
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = plugin.styles;
    }

    host.setAttribute('data-platform', plugin.id);
    host.innerHTML = '';
    mountedPluginId = plugin.id;
    applyPlatformAccent(plugin);

    try {
      plugin.mount(host, createScopedCore(plugin.id));
    } catch (err) {
      clearPluginChrome();
      host.innerHTML = `
        <div class="card card-danger" style="margin-top:1rem;">
          <h3 style="color:var(--status-danger);margin-bottom:0.4rem;">تعذّر تشغيل منصة «${escapeHTML(plugin.name)}»</h3>
          <p class="text-sm text-secondary">${escapeHTML(err.message)}</p>
          <button type="button" class="btn btn-secondary" id="plugin-crash-back-btn">العودة إلى المرصد</button>
        </div>
      `;
      document.getElementById('plugin-crash-back-btn')?.addEventListener('click', () => openSurface('insights'));
    }
  }

  function activateSurfaceDOM(surfaceId) {
    const hostRoot = document.getElementById('platform-host-root');
    const insightsRoot = document.getElementById('view-shell-insights');
    const pluginsRoot = document.getElementById('view-shell-plugins');
    const settingsRoot = document.getElementById('view-shell-settings');
    const xrayRoot = document.getElementById('view-shell-day-xray');

    activeSurface = surfaceId;
    setSubpageChrome(surfaceId === 'day-xray');

    const isPluginSurface = !RESERVED_IDS.has(surfaceId);

    insightsRoot?.classList.toggle('hidden', surfaceId !== 'insights');
    pluginsRoot?.classList.toggle('hidden', surfaceId !== 'plugins');
    settingsRoot?.classList.toggle('hidden', surfaceId !== 'settings');
    xrayRoot?.classList.toggle('hidden', surfaceId !== 'day-xray');
    hostRoot?.classList.toggle('hidden', !isPluginSurface);

    if (surfaceId === 'insights') {
      applyPlatformAccent(null);
      renderInsightsView();
    } else if (surfaceId === 'day-xray') {
      applyPlatformAccent(null);
      renderDayXRayView();
    } else if (surfaceId === 'plugins') {
      applyPlatformAccent(null);
      renderPluginsManager();
    } else if (surfaceId === 'settings') {
      applyPlatformAccent(null);
      Manasat.UI.populateSettingsView();
    } else {
      if (!activeRegistry.has(surfaceId)) {
        activateSurfaceDOM(getDefaultHomePlatformId());
        return;
      }
      if (mountedPluginId !== surfaceId) {
        mountPlugin(surfaceId);
      }
    }

    updateHeaderBrand();
    renderSideShelf();
    renderTodayPulse();
    global.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openSurface(surfaceId, opts = {}) {
    const cameFromOverlay =
      (shelfOpen && shelfHasHistoryEntry) ||
      (searchOpen && searchHasHistoryEntry) ||
      (tagExplorerOpen && tagExplorerHasHistoryEntry) ||
      (backupCenterOpen && backupCenterHasHistoryEntry) ||
      (pdfStudioOpen && pdfStudioHasHistoryEntry);

    if (shelfOpen) closeShelf({ forNavigation: true });
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });
    if (backupCenterOpen) closeBackupCenter({ forNavigation: true });
    if (pdfStudioOpen) closePdfStudio({ forNavigation: true });

    const hadPluginSubpages = pluginSubpageStack.length > 0;
    const surfaceChanged = activeSurface !== surfaceId;

    if (surfaceChanged) {
      unmountActivePlugin();
      if (!opts.fromPopstate) {
        if (surfaceStack[surfaceStack.length - 1] !== surfaceId) {
          surfaceStack.push(surfaceId);
          if (surfaceStack.length > 16) surfaceStack = surfaceStack.slice(-16);
        }
        if (cameFromOverlay || hadPluginSubpages) {
          Manasat.UI?.replaceShellHistory?.(`surface:${surfaceId}`);
        } else {
          Manasat.UI?.pushShellHistory?.(`surface:${surfaceId}`);
        }
      }
    } else if (cameFromOverlay && !opts.fromPopstate) {
      if (opts.keepOverlayHistoryForFollowup) {
        Manasat.UI?.replaceShellHistory?.(`surface:${surfaceId}`);
      } else {
        Manasat.UI?.popShellHistorySilent?.();
      }
    }

    activateSurfaceDOM(surfaceId);
  }

  function refreshActivePlatform(forceRemount = false) {
    if (mountedPluginId && activeRegistry.has(mountedPluginId)) {
      const plugin = activeRegistry.get(mountedPluginId);
      if (plugin && typeof plugin.refresh === 'function') {
        plugin.refresh();
      } else if (forceRemount || pluginSubpageStack.length === 0) {
        mountPlugin(mountedPluginId);
      }
    } else if (activeSurface === 'insights') {
      renderInsightsView();
    } else if (activeSurface === 'settings') {
      Manasat.UI.populateSettingsView();
    }
  }

  /* ========================================================================
     7. الرف الجانبي + حضور اليوم الصامت + البحث الشامل + مستكشف الهاشتاجات
     ======================================================================== */
  function openShelf() {
    if (shelfOpen) return;
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });
    if (backupCenterOpen) closeBackupCenter({ forNavigation: true });
    if (pdfStudioOpen) closePdfStudio({ forNavigation: true });
    shelfOpen = true;
    shelfHasHistoryEntry = true;
    renderSideShelf();
    renderTodayPulse();
    Manasat.GitHubSync?.updateSyncStatusDOM?.();
    const backdrop = document.getElementById('side-shelf-backdrop');
    if (backdrop) {
      backdrop.classList.remove('hidden');
      backdrop.setAttribute('aria-hidden', 'false');
    }
    Manasat.UI?.pushShellHistory?.('shelf');
  }

  function closeShelf({ fromPopstate = false, forNavigation = false } = {}) {
    if (!shelfOpen) return;
    shelfOpen = false;
    const hadHistory = shelfHasHistoryEntry;
    shelfHasHistoryEntry = false;

    const backdrop = document.getElementById('side-shelf-backdrop');
    if (backdrop) {
      backdrop.classList.add('hidden');
      backdrop.setAttribute('aria-hidden', 'true');
    }

    if (!fromPopstate && !forNavigation && hadHistory) {
      Manasat.UI?.popShellHistorySilent?.();
    }
  }

  function getSafeBadge(plugin) {
    try {
      if (typeof plugin.getBadge === 'function') {
        const val = plugin.getBadge(createScopedCore(plugin.id));
        if (val !== null && val !== undefined && String(val).trim() !== '' && val !== 0 && val !== '0') {
          return String(val);
        }
      }
    } catch (_) {}
    return '';
  }

  function getVisiblePlatforms() {
    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    return Array.from(activeRegistry.values()).filter(
      (p) => !hiddenSet.has(p.id)
    );
  }

  function computeTodayPulseItems() {
    const todayYMD = toLocalYMD();
    return getVisiblePlatforms().map((p) => {
      try {
        if (typeof p.getTodayPulse === 'function') {
          const res = p.getTodayPulse(createScopedCore(p.id), todayYMD);
          if (res && typeof res === 'object') {
            return {
              id: p.id,
              icon: p.icon || '✨',
              label: res.label || p.name,
              done: Boolean(res.done),
              count: Number(res.count || 0),
            };
          }
        }
        if (typeof p.getInsights === 'function') {
          const ins = p.getInsights(createScopedCore(p.id), 7);
          const dates = Array.isArray(ins?.activityDates) ? ins.activityDates : [];
          const count = dates.filter((d) => (String(d).length === 10 ? d : toLocalYMD(d)) === todayYMD).length;
          return { id: p.id, icon: p.icon || '✨', label: p.name, done: count > 0, count };
        }
      } catch (_) {}
      return { id: p.id, icon: p.icon || '✨', label: p.name, done: false, count: 0 };
    });
  }

  function renderTodayPulse() {
    const items = computeTodayPulseItems();
    const dashEl = document.getElementById('dashboard-today-pulse');
    if (dashEl) {
      dashEl.innerHTML = items
        .map(
          (it) => `
          <button type="button" class="pulse-chip ${it.done ? 'is-done' : ''}" data-shelf-open="${escapeHTML(it.id)}" title="${it.done ? 'تم التفاعل اليوم' : 'اضغط لفتح المنصة'}">
            <span>${escapeHTML(it.icon)}</span>
            <span>${escapeHTML(it.label)}</span>
            <span class="pulse-mark">${it.done ? '✓' : '○'}</span>
          </button>`
        )
        .join('');
    }
    const shelfEl = document.getElementById('shelf-today-pulse');
    if (shelfEl) {
      shelfEl.innerHTML = items
        .map((it) => {
          const shortName = String(it.label || it.name || '').replace(' اليوم', '');
          return `
            <button type="button" class="shelf-pulse-dot-chip ${it.done ? 'is-done' : ''}" data-shelf-open="${escapeHTML(it.id)}" title="${escapeHTML(it.label)}: ${it.done ? 'تم التفاعل اليوم' : 'لم يُسجّل اليوم'}">
              <span class="sp-dot" aria-hidden="true"></span>
              <span>${escapeHTML(shortName)}</span>
            </button>`;
        })
        .join('');
    }
  }

  function renderSideShelf() {
    const listEl = document.getElementById('shelf-platforms-list');
    const insightsBtn = document.getElementById('shelf-insights-btn');
    const pluginsBtn = document.getElementById('shelf-plugins-btn');
    const countBadge = document.getElementById('shelf-platforms-count');

    if (insightsBtn) insightsBtn.classList.toggle('active', activeSurface === 'insights' || activeSurface === 'day-xray');
    if (pluginsBtn) pluginsBtn.classList.toggle('active', activeSurface === 'plugins');
    const settingsBtn = document.getElementById('shelf-settings-btn');
    if (settingsBtn) settingsBtn.classList.toggle('active', activeSurface === 'settings');
    if (!listEl) return;

    const visiblePlatforms = getVisiblePlatforms();
    if (countBadge) countBadge.textContent = String(visiblePlatforms.length);

    listEl.innerHTML = visiblePlatforms
      .map((p) => {
        const isActive = activeSurface === p.id;
        const badge = getSafeBadge(p);
        const dotColor = p.accent || 'var(--accent-primary)';
        return `
          <button type="button" class="shelf-item shelf-compact-item ${isActive ? 'active' : ''}" data-shelf-open="${escapeHTML(p.id)}">
            <span class="shelf-item-icon" style="--item-accent:${escapeHTML(dotColor)};">${escapeHTML(p.icon || '✨')}</span>
            <span class="shelf-item-body">
              <span class="shelf-item-title">${escapeHTML(p.name)}</span>
            </span>
            ${badge ? `<span class="shelf-item-badge">${escapeHTML(badge)}</span>` : ''}
          </button>`;
      })
      .join('');
    Manasat.GitHubSync?.updateSyncStatusDOM?.();
  }

  function refreshPdfScopeSelect() {
    const sel = document.getElementById('pdf-scope-select');
    if (!sel) return;
    const prev = sel.value || 'all';
    const visible = getVisiblePlatforms();
    const options = [
      '<option value="all">التقرير الشامل (جميع المنصات النشطة)</option>',
      ...visible.map((p) => `<option value="${escapeHTML(p.id)}">${escapeHTML(p.icon)} ${escapeHTML(p.name)} فقط</option>`),
    ];
    sel.innerHTML = options.join('');
    if (Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
  }

  /* ---- البحث الشامل الموحّد ---- */
  function openGlobalSearch() {
    if (searchOpen) return;
    if (shelfOpen) closeShelf({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });
    if (backupCenterOpen) closeBackupCenter({ forNavigation: true });
    if (pdfStudioOpen) closePdfStudio({ forNavigation: true });
    searchOpen = true;
    searchHasHistoryEntry = true;

    const modal = document.getElementById('global-search-modal');
    const inp = document.getElementById('global-search-input');
    if (modal) modal.classList.remove('hidden');
    if (inp) {
      inp.value = '';
      setTimeout(() => inp.focus(), 40);
    }
    renderGlobalSearchResults('');
    Manasat.UI?.pushShellHistory?.('global-search');
  }

  function closeGlobalSearch({ fromPopstate = false, forNavigation = false } = {}) {
    if (!searchOpen) return;
    searchOpen = false;
    const hadHistory = searchHasHistoryEntry;
    searchHasHistoryEntry = false;
    document.getElementById('global-search-modal')?.classList.add('hidden');
    if (!fromPopstate && !forNavigation && hadHistory) {
      Manasat.UI?.popShellHistorySilent?.();
    }
  }

  let cachedGlobalResults = [];

  function runGlobalSearch(rawQuery) {
    const norm = Manasat.Hashtags.normalizeArabic(rawQuery);
    const results = [];

    getVisiblePlatforms().forEach((plugin) => {
      if (typeof plugin.search !== 'function') return;
      try {
        const items = plugin.search(createScopedCore(plugin.id), norm, rawQuery) || [];
        items.forEach((item) => {
          results.push({
            ...item,
            platformId: plugin.id,
            platformName: plugin.name,
            platformIcon: plugin.icon || '✨',
            accent: plugin.accent || 'var(--accent-primary)',
          });
        });
      } catch (err) {
        console.warn(`Global search error in ${plugin.id}:`, err);
      }
    });

    return results.slice(0, 35);
  }

  function renderGlobalSearchResults(query) {
    const listEl = document.getElementById('global-search-results');
    const countEl = document.getElementById('global-search-count');
    if (!listEl) return;

    const trimmed = String(query || '').trim();
    if (!trimmed) {
      cachedGlobalResults = [];
      if (countEl) countEl.textContent = 'اكتب كلمة أو هاشتاج للبحث عبر جميع منصاتك فوراً';
      listEl.innerHTML = `
        <div class="empty-state" style="padding:1.6rem 1rem;">
          <div style="font-size:1.6rem;margin-bottom:0.3rem;">🔎</div>
          <p class="text-sm text-secondary" style="margin:0;">يبحث لحظياً في الوقفات، العهود، أهداف 2027، اليوميات، «شكراً لله»، مواقف اللطف، وقواعد البصيرة.</p>
        </div>`;
      return;
    }

    cachedGlobalResults = runGlobalSearch(trimmed);
    if (countEl) countEl.textContent = `${cachedGlobalResults.length} نتيجة عبر المنصات`;

    if (cachedGlobalResults.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="padding:1.6rem 1rem;">
          <p class="text-sm text-secondary" style="margin:0;">لا توجد نتائج مطابقة لعبارة «${escapeHTML(trimmed)}».</p>
        </div>`;
      return;
    }

    listEl.innerHTML = cachedGlobalResults
      .map(
        (res, idx) => `
        <button type="button" class="gsearch-item" data-gsearch-idx="${idx}">
          <div class="gsearch-item-meta">
            <span class="badge badge-neutral" style="border-inline-start:3px solid ${escapeHTML(res.accent)};">${escapeHTML(res.platformIcon)} ${escapeHTML(res.platformName)} • ${escapeHTML(res.kindLabel || '')}</span>
            <span class="text-xs text-muted">${escapeHTML(res.dateLabel || '')}</span>
          </div>
          <div class="gsearch-title">${escapeHTML(res.title)}</div>
          ${res.snippet ? `<div class="gsearch-snippet">${escapeHTML(res.snippet)}</div>` : ''}
        </button>`
      )
      .join('');
  }

  function activateSearchItem(item) {
    if (!item) return;
    const plugin = activeRegistry.get(item.platformId);
    if (!plugin) return;

    openSurface(item.platformId, { keepOverlayHistoryForFollowup: true });
    setTimeout(() => {
      if (typeof plugin.openSearchResult === 'function') {
        plugin.openSearchResult(createScopedCore(item.platformId), item);
      }
    }, 35);
  }

  /* ---- مستكشف الهاشتاجات الموحّد عبر جميع المنصات (Cross-Platform Tag Explorer) ---- */
  function openTagExplorer(tag = '') {
    if (shelfOpen) closeShelf({ forNavigation: true });
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    if (backupCenterOpen) closeBackupCenter({ forNavigation: true });
    if (pdfStudioOpen) closePdfStudio({ forNavigation: true });
    activeTagExplorerTag = Manasat.Hashtags.cleanTagLabel(tag);
    if (!tagExplorerOpen) {
      tagExplorerOpen = true;
      tagExplorerHasHistoryEntry = true;
      Manasat.UI?.pushShellHistory?.('tag-explorer');
    }
    const modal = document.getElementById('tag-explorer-modal');
    if (modal) modal.classList.remove('hidden');
    renderTagExplorerModal();
  }

  function closeTagExplorer({ fromPopstate = false, forNavigation = false } = {}) {
    if (!tagExplorerOpen) return;
    tagExplorerOpen = false;
    const hadHistory = tagExplorerHasHistoryEntry;
    tagExplorerHasHistoryEntry = false;
    document.getElementById('tag-explorer-modal')?.classList.add('hidden');
    if (!fromPopstate && !forNavigation && hadHistory) {
      Manasat.UI?.popShellHistorySilent?.();
    }
  }

  function renderTagExplorerModal() {
    const titleEl = document.getElementById('tag-explorer-title');
    const chipsEl = document.getElementById('tag-explorer-chips');
    const resEl = document.getElementById('tag-explorer-results');
    if (!resEl) return;

    const signals = collectDailySignals(null);
    const gravity = computeHashtagGravity(signals);

    if (chipsEl) {
      chipsEl.innerHTML = gravity.allTags
        .slice(0, 24)
        .map((t) => {
          const isAct =
            activeTagExplorerTag &&
            Manasat.Hashtags.normalizeArabic(activeTagExplorerTag) === t.key;
          return `<button type="button" class="hashtag-chip ${isAct ? 'active' : ''}" data-te-pick="${escapeHTML(t.label)}">#${escapeHTML(t.label)} (${t.totalCount})</button>`;
        })
        .join('') || '<span class="text-xs text-muted">لا توجد هاشتاجات مسجّلة عبر المنصات بعد.</span>';
    }

    if (!activeTagExplorerTag) {
      if (titleEl) titleEl.textContent = '🏷️ مستكشف الهاشتاجات عبر كل المنصات';
      cachedTagResults = [];
      resEl.innerHTML = `
        <div class="empty-state" style="padding:1.5rem 1rem;">
          <p class="text-sm text-secondary" style="margin:0;">اختر أي هاشتاج أعلاه لعرض كل سجلاته في «الذنوب» و«أهداف 2027» و«الشكر» و«البصيرة» معاً.</p>
        </div>`;
      return;
    }

    if (titleEl) titleEl.textContent = `🏷️ ملف هاشتاج #${activeTagExplorerTag}`;
    cachedTagResults = runGlobalSearch(activeTagExplorerTag);

    if (cachedTagResults.length === 0) {
      resEl.innerHTML = `
        <div class="empty-state" style="padding:1.5rem 1rem;">
          <p class="text-sm text-secondary" style="margin:0;">لا توجد سجلات مرتبطة بـ #${escapeHTML(activeTagExplorerTag)} حالياً.</p>
        </div>`;
      return;
    }

    resEl.innerHTML = cachedTagResults
      .map(
        (res, idx) => `
        <button type="button" class="gsearch-item" data-te-open-idx="${idx}">
          <div class="gsearch-item-meta">
            <span class="badge badge-neutral" style="border-inline-start:3px solid ${escapeHTML(res.accent)};">${escapeHTML(res.platformIcon)} ${escapeHTML(res.platformName)} • ${escapeHTML(res.kindLabel || '')}</span>
            <span class="text-xs text-muted">${escapeHTML(res.dateLabel || '')}</span>
          </div>
          <div class="gsearch-title">${escapeHTML(res.title)}</div>
          ${res.snippet ? `<div class="gsearch-snippet">${escapeHTML(res.snippet)}</div>` : ''}
        </button>`
      )
      .join('');
  }

  /* ========================================================================
     8. بروتوكول الإشارات اليومية الموحّد (Core.Signals) + تشريح اليوم 360°
     ======================================================================== */
  function collectDailySignals(rangeDays = null) {
    const todayYMD = toLocalYMD();
    const fromYMD = rangeDays ? shiftYMD(todayYMD, -(Number(rangeDays) - 1)) : '1970-01-01';
    const dayMap = new Map();

    const ensureDay = (ymd) => {
      if (!dayMap.has(ymd)) {
        dayMap.set(ymd, {
          ymd,
          focusMin: 0,
          leakMin: 0,
          frictionCount: 0,
          gratitudeCount: 0,
          clarityCount: 0,
          hashtags: [],
          timeline: [],
        });
      }
      return dayMap.get(ymd);
    };

    const pickYMDInRange = (eventDate, createdAt) => {
      const evYMD = eventDate && /^\d{4}-\d{2}-\d{2}$/.test(String(eventDate).trim())
        ? String(eventDate).trim()
        : (eventDate ? toLocalYMD(eventDate) : '');
      const crYMD = createdAt ? toLocalYMD(createdAt) : '';
      if (evYMD && evYMD >= fromYMD && evYMD <= todayYMD) return evYMD;
      if (crYMD && crYMD >= fromYMD && crYMD <= todayYMD) return crYMD;
      return '';
    };

    const buildFallbackSignals = (pid) => {
      const map = {};
      const slotOf = (ymd) => {
        if (!map[ymd]) map[ymd] = { focusMin: 0, leakMin: 0, frictionCount: 0, gratitudeCount: 0, clarityCount: 0, hashtags: [], timeline: [] };
        return map[ymd];
      };
      if (pid === 'shukr') {
        const d = Manasat.Storage.getPlatformData('shukr', { gratitudes: [], stories: [] });
        (d.gratitudes || []).forEach((g) => {
          const ymd = pickYMDInRange(g.date, g.createdAt);
          if (!ymd) return;
          const s = slotOf(ymd);
          s.gratitudeCount += 1;
          (g.hashtags || []).forEach((t) => s.hashtags.push({ tag: t, kind: 'gratitude' }));
          s.timeline.push({ type: 'gratitude', id: g.id, kindLabel: 'شكراً لله', title: `شكراً لله على ${g.text}`, snippet: '', timeLabel: '', sortKey: g.createdAt || ymd });
        });
        (d.stories || []).forEach((st) => {
          const ymd = pickYMDInRange(st.date, st.createdAt);
          if (!ymd) return;
          const s = slotOf(ymd);
          s.gratitudeCount += 1;
          (st.hashtags || []).forEach((t) => s.hashtags.push({ tag: t, kind: 'gratitude' }));
          s.timeline.push({ type: 'story', id: st.id, kindLabel: 'موقف لطف إلهي', title: st.title, snippet: (st.body || st.lesson || '').slice(0, 90), timeLabel: '', sortKey: st.createdAt || ymd });
        });
      } else if (pid === 'basira') {
        const d = Manasat.Storage.getPlatformData('basira', { experiences: [], capsules: [] });
        (d.experiences || []).forEach((e) => {
          const ymd = pickYMDInRange(e.date, e.createdAt);
          if (!ymd) return;
          const s = slotOf(ymd);
          s.clarityCount += 1;
          (e.hashtags || []).forEach((t) => s.hashtags.push({ tag: t, kind: 'clarity' }));
          s.timeline.push({ type: 'experience', id: e.id, kindLabel: 'تجربة مقطّرة', title: e.insight ? `«${e.insight.slice(0, 72)}»` : e.title, snippet: e.rule || '', timeLabel: '', sortKey: e.createdAt || ymd });
        });
        (d.capsules || []).forEach((c) => {
          const ymd = pickYMDInRange(c.openedAt, c.createdAt);
          if (!ymd) return;
          const s = slotOf(ymd);
          s.clarityCount += 1;
          s.timeline.push({ type: 'capsule', id: c.id, kindLabel: c.openedAt ? 'كبسولة مفتوحة' : 'كبسولة مختومة', title: `⏳ ${c.title}`, snippet: '', timeLabel: '', sortKey: c.createdAt || ymd });
        });
      } else if (pid === 'goals2027') {
        const d = Manasat.Storage.getPlatformData('goals2027', { goals: [], logs: [] });
        (d.logs || []).forEach((l) => {
          const ymd = pickYMDInRange(l.date, l.createdAt);
          if (!ymd) return;
          const s = slotOf(ymd);
          const mins = Number(l.minutes || 0);
          if (l.kind === 'work') s.focusMin += mins;
          else if (l.kind === 'waste') s.leakMin += mins;
          (l.hashtags || []).forEach((t) => s.hashtags.push({ tag: t, kind: l.kind === 'waste' ? 'waste' : l.kind === 'work' ? 'work' : 'general', minutes: mins }));
          s.timeline.push({ type: 'diary', id: l.id, date: ymd, kindLabel: l.kind === 'work' ? `إنجاز • ${formatMinutesShort(mins)}` : l.kind === 'waste' ? `وقت ضائع • ${formatMinutesShort(mins)}` : 'يومية', title: l.freeTitle || l.wasteCategory || (l.note || '').slice(0, 60) || 'قيد يومي', snippet: l.note || '', timeLabel: '', sortKey: l.createdAt || ymd });
        });
      } else if (pid === 'dhunub') {
        Manasat.Storage.getEntries().forEach((e) => {
          const ymd = pickYMDInRange(e.occurredAt, e.createdAt);
          if (!ymd) return;
          const s = slotOf(ymd);
          s.frictionCount += 1;
          (e.hashtags || []).forEach((t) => s.hashtags.push({ tag: t, kind: 'friction' }));
          s.timeline.push({ type: 'entry', id: e.id, kindLabel: Manasat.Analytics.getCategoryLabel(e.category), title: e.title, snippet: (e.details || '').slice(0, 90), timeLabel: '', sortKey: e.occurredAt || e.createdAt || ymd });
        });
      }
      return map;
    };

    getVisiblePlatforms().forEach((plugin) => {
      try {
        let signals = null;
        if (typeof plugin.getDailySignals === 'function') {
          signals = plugin.getDailySignals(createScopedCore(plugin.id), fromYMD, todayYMD);
        }
        if (!signals || typeof signals !== 'object' || Object.keys(signals).length === 0) {
          if (['shukr', 'basira', 'goals2027', 'dhunub'].includes(plugin.id)) {
            signals = buildFallbackSignals(plugin.id);
          }
        }
        if (!signals || typeof signals !== 'object') return;
        Object.keys(signals).forEach((ymd) => {
          if (ymd < fromYMD || ymd > todayYMD) return;
          const src = signals[ymd];
          if (!src) return;
          const dst = ensureDay(ymd);
          dst.focusMin += Number(src.focusMin || 0);
          dst.leakMin += Number(src.leakMin || 0);
          dst.frictionCount += Number(src.frictionCount || 0);
          dst.gratitudeCount += Number(src.gratitudeCount || 0);
          dst.clarityCount += Number(src.clarityCount || 0);

          if (Array.isArray(src.hashtags)) {
            src.hashtags.forEach((h) => {
              const label = typeof h === 'string' ? h : h?.tag;
              const kind = typeof h === 'object' && h?.kind ? h.kind : 'general';
              const minutes = typeof h === 'object' ? Number(h.minutes || 0) : 0;
              if (label) {
                dst.hashtags.push({ tag: label, kind, minutes, platformId: plugin.id });
              }
            });
          }

          if (Array.isArray(src.timeline)) {
            src.timeline.forEach((ev) => {
              dst.timeline.push({
                ...ev,
                platformId: plugin.id,
                platformName: plugin.name,
                platformIcon: plugin.icon || '✨',
                accent: plugin.accent || '#1E5647',
              });
            });
          }
        });
      } catch (err) {
        console.warn(`getDailySignals error in ${plugin.id}:`, err);
      }
    });

    return dayMap;
  }

  function computeHashtagGravity(dayMap) {
    const map = new Map();
    dayMap.forEach((day) => {
      day.hashtags.forEach((h) => {
        const clean = Manasat.Hashtags.cleanTagLabel(h.tag);
        const key = Manasat.Hashtags.normalizeArabic(clean);
        if (!key) return;
        if (!map.has(key)) {
          map.set(key, {
            key,
            label: clean,
            totalCount: 0,
            workMin: 0,
            workCount: 0,
            wasteMin: 0,
            wasteCount: 0,
            frictionCount: 0,
            positiveCount: 0,
            platforms: new Set(),
          });
        }
        const rec = map.get(key);
        rec.totalCount += 1;
        rec.platforms.add(h.platformId);
        if (h.kind === 'work') {
          rec.workMin += Number(h.minutes || 0);
          rec.workCount += 1;
          rec.positiveCount += 1;
        } else if (h.kind === 'waste') {
          rec.wasteMin += Number(h.minutes || 0);
          rec.wasteCount += 1;
        } else if (h.kind === 'friction') {
          rec.frictionCount += 1;
        } else if (h.kind === 'gratitude' || h.kind === 'clarity') {
          rec.positiveCount += 1;
        }
      });
    });

    const allTags = Array.from(map.values()).sort((a, b) => b.totalCount - a.totalCount);

    const toxicTags = allTags
      .filter((t) => t.wasteCount > 0 || t.frictionCount > 0)
      .sort((a, b) => (b.wasteCount > 0 && b.frictionCount > 0 ? 1000 : 0) + b.wasteMin + b.frictionCount * 30 - ((a.wasteCount > 0 && a.frictionCount > 0 ? 1000 : 0) + a.wasteMin + a.frictionCount * 30))
      .slice(0, 5);

    const goldenTags = allTags
      .filter((t) => t.positiveCount > 0 && t.wasteCount === 0 && t.frictionCount === 0)
      .sort((a, b) => b.workMin + b.positiveCount * 25 - (a.workMin + a.positiveCount * 25))
      .slice(0, 5);

    return { allTags, toxicTags, goldenTags };
  }

  /* ---- شاشة تشريح اليوم الكامل 360° (#view-shell-day-xray) ---- */
  function openDayXRay(ymd) {
    activeXRayDate = ymd || toLocalYMD();
    openSurface('day-xray');
  }

  function renderDayXRayView() {
    const ymd = activeXRayDate || toLocalYMD();
    const todayYMD = toLocalYMD();
    const dt = Manasat.SessionTimer.parseDateSafe(ymd);

    const titleEl = document.getElementById('xray-date-title');
    const subEl = document.getElementById('xray-date-sub');
    const nextBtn = document.getElementById('xray-next-day-btn');
    const kpisEl = document.getElementById('xray-kpis-row');
    const tagsEl = document.getElementById('xray-tags-row');
    const timelineEl = document.getElementById('xray-timeline-list');

    if (titleEl) titleEl.textContent = Manasat.SessionTimer.formatGregorianDate(dt);
    if (subEl) subEl.textContent = Manasat.SessionTimer.formatHijriDate(dt);
    if (nextBtn) nextBtn.disabled = ymd >= todayYMD;

    const allSignals = collectDailySignals(null);
    const day = allSignals.get(ymd) || {
      ymd,
      focusMin: 0,
      leakMin: 0,
      frictionCount: 0,
      gratitudeCount: 0,
      clarityCount: 0,
      hashtags: [],
      timeline: [],
    };

    if (kpisEl) {
      kpisEl.innerHTML = `
        <div class="card stat-card stat-accent-emerald"><span class="stat-label">🎯 وقت مُثمر</span><span class="stat-value" style="font-size:var(--text-lg);">${formatMinutesShort(day.focusMin)}</span></div>
        <div class="card stat-card"><span class="stat-label">⏳ وقت ضائع</span><span class="stat-value" style="font-size:var(--text-lg);color:var(--status-danger);">${formatMinutesShort(day.leakMin)}</span></div>
        <div class="card stat-card stat-accent-info"><span class="stat-label">🌿 وقفات محاسبة</span><span class="stat-value" style="font-size:var(--text-lg);">${day.frictionCount}</span></div>
        <div class="card stat-card stat-accent-gold"><span class="stat-label">✨ شكر / 🧭 بصيرة</span><span class="stat-value" style="font-size:var(--text-lg);">${day.gratitudeCount} / ${day.clarityCount}</span></div>
      `;
    }

    if (tagsEl) {
      const uniq = Manasat.Hashtags.deduplicateTags(day.hashtags.map((h) => h.tag));
      tagsEl.innerHTML = uniq.length > 0
        ? uniq.map((t) => `<button type="button" class="hashtag-chip" data-open-tag-explorer="${escapeHTML(t)}">#${escapeHTML(t)}</button>`).join('')
        : '<span class="text-xs text-muted">لا توجد هاشتاجات في هذا اليوم</span>';
    }

    cachedXRayTimeline = [...day.timeline].sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    if (timelineEl) {
      if (cachedXRayTimeline.length === 0) {
        timelineEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">🕊️</div>
            <p style="font-weight:600;margin-bottom:0.3rem;">يوم هادئ بلا قيود مسجّلة</p>
            <p class="text-sm text-muted">لم يُوثّق أي نشاط عبر منصاتك في ${escapeHTML(ymd)}.</p>
          </div>`;
      } else {
        timelineEl.innerHTML = cachedXRayTimeline
          .map(
            (ev, idx) => `
            <button type="button" class="xray-event" style="--item-accent:${escapeHTML(ev.accent)};" data-xray-idx="${idx}">
              <div class="flex-between" style="width:100%;">
                <span class="badge badge-neutral">${escapeHTML(ev.platformIcon)} ${escapeHTML(ev.platformName)} • ${escapeHTML(ev.kindLabel || '')}</span>
                <span class="text-xs text-muted">${escapeHTML(ev.timeLabel || '')}</span>
              </div>
              <div style="font-weight:700;font-size:var(--text-sm);color:var(--text-primary);">${escapeHTML(ev.title)}</div>
              ${ev.snippet ? `<div class="text-xs text-secondary">${escapeHTML(ev.snippet)}</div>` : ''}
            </button>`
          )
          .join('');
      }
    }
  }

  /* ========================================================================
     9. مرصد القيادة الشامل (Insights v2): الرادار الرباعي + السبب والنتيجة + الشهري + السنوي
     ======================================================================== */
  function computeBalanceRadarSnapshot(reports, dayMap, rangeDays) {
    const span = rangeDays ? Math.max(7, Number(rangeDays)) : 30;
    const findRep = (id) => reports.find((r) => r.id === id);

    let focusMin = 0;
    let leakMin = 0;
    let gratitudeTotal = 0;
    let clarityTotal = 0;
    dayMap.forEach((d) => {
      focusMin += d.focusMin;
      leakMin += d.leakMin;
      gratitudeTotal += d.gratitudeCount;
      clarityTotal += d.clarityCount;
    });

    // توحيد المصدر: إذا كان تقرير المنصة يقرأ عدداً أكبر ضمن النطاق نعتمد الأعلى ضماناً لعدم إسقاط أي قيد
    const shRep = findRep('shukr');
    const bsRep = findRep('basira');
    if (shRep && shRep.totalCount > gratitudeTotal) gratitudeTotal = shRep.totalCount;
    if (bsRep && bsRep.totalCount > clarityTotal) clarityTotal = bsRep.totalCount;

    const g27Data = Manasat.Storage.getPlatformData('goals2027', { goals: [], dailyTargetMinutes: 90 });
    const shData = Manasat.Storage.getPlatformData('shukr', { gratitudes: [], stories: [], hamd: { count: 0 } });
    const bsData = Manasat.Storage.getPlatformData('basira', { experiences: [], capsules: [] });

    const targetTotal = Math.max(60, Number(g27Data.dailyTargetMinutes || 90) * Math.min(span, 30) * 0.5);
    const focusRatio = focusMin + leakMin > 0 ? focusMin / (focusMin + leakMin) : 0;
    const goalsScore = focusMin === 0 && (g27Data.goals || []).length > 0
      ? 18
      : Math.min(100, Math.round(Math.min(1, focusMin / targetTotal) * 70 + focusRatio * 30));

    // محور الذنوب يحترم نفس النطاق المختار تماماً (rangeDays)
    const allDh = Manasat.Storage.getEntries();
    const cutoff = rangeDays ? Date.now() - Number(rangeDays) * 86400000 : 0;
    const rangeDh = cutoff
      ? allDh.filter((e) => {
          const evT = e.occurredAt ? Manasat.SessionTimer.parseDateSafe(e.occurredAt).getTime() : 0;
          const crT = e.createdAt ? new Date(e.createdAt).getTime() : 0;
          return evT >= cutoff || crT >= cutoff;
        })
      : allDh;
    const dhSummary = Manasat.Analytics.computeSummary(rangeDh, Manasat.Storage.getSessions(), Manasat.Storage.getCovenants(), allDh);
    const purityScore = allDh.length === 0
      ? 50
      : rangeDh.length === 0
      ? Math.min(100, Math.max(65, Math.round(Math.min(1, dhSummary.steadfastDays / 14) * 100)))
      : Math.min(100, Math.round(Math.min(1, dhSummary.steadfastDays / 14) * 55 + (dhSummary.reviewRate / 100) * 45));

    const shAllTotal = (shData.gratitudes || []).length + (shData.stories || []).length;
    const shukrTarget = Math.max(4, Math.round(Math.min(span, 30) * 0.5));
    const shukrScore = gratitudeTotal === 0 && Number(shData.hamd?.count || 0) > 0
      ? 15
      : Math.min(100, Math.round((gratitudeTotal / shukrTarget) * 100));

    const bsAllTotal = (bsData.experiences || []).length + (bsData.capsules || []).length;
    const basiraTarget = Math.max(3, Math.round(Math.min(span, 30) * 0.25));
    const basiraScore = Math.min(100, Math.round((clarityTotal / basiraTarget) * 100));

    const shExtra = rangeDays && shAllTotal > gratitudeTotal ? ` (الكل: ${shAllTotal})` : (Number(shData.hamd?.count || 0) > 0 ? ` • ${shData.hamd.count} حمد` : '');
    const bsExtra = rangeDays && bsAllTotal > clarityTotal ? ` (الكل: ${bsAllTotal})` : '';

    const axes = [
      { id: 'goals2027', label: 'الإنجاز والزخم', icon: '◎', score: goalsScore, accent: '#0F6B7A', detail: `مُثمر ${formatMinutesShort(focusMin)} • نقاء ${Math.round(focusRatio * 100)}%` },
      { id: 'dhunub', label: 'النقاء والثبات', icon: '🌿', score: purityScore, accent: '#1E5647', detail: `${dhSummary.steadfastDays} يوم ثبات • مراجعة ${dhSummary.reviewRate}%` },
      { id: 'shukr', label: 'الامتنان والرضا', icon: '✨', score: shukrScore, accent: '#9E7027', detail: `${gratitudeTotal} تقييد شكر ولطف${shExtra}` },
      { id: 'basira', label: 'الوضوح والحكمة', icon: '🧭', score: basiraScore, accent: '#3A5284', detail: `${clarityTotal} تجربة مقطّرة وكبسولة${bsExtra}` },
    ].filter((ax) => ax.id === 'dhunub' || findRep(ax.id));

    const overallScore = axes.length > 0
      ? Math.round(axes.reduce((s, a) => s + a.score, 0) / axes.length)
      : 0;

    return { axes, overallScore };
  }

  function getBalanceRadarSnapshot(rangeDays = null) {
    const reports = collectAllPlatformTelemetry(rangeDays);
    const dayMap = collectDailySignals(rangeDays);
    return computeBalanceRadarSnapshot(reports, dayMap, rangeDays);
  }

  function renderFourAxisRadar(reports, dayMap, rangeDays) {
    const box = document.getElementById('ins-radar-body');
    if (!box) return;

    const snap = computeBalanceRadarSnapshot(reports, dayMap, rangeDays);
    const { axes, overallScore } = snap;
    const badgeEl = document.getElementById('ins-overall-balance-badge');
    if (badgeEl) {
      badgeEl.textContent = `التوازن العام: ${overallScore} / 100`;
    }

    const cx = 115;
    const cy = 115;
    const maxR = 74;
    const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    const pt = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;

    const gridPolys = [0.25, 0.5, 0.75, 1]
      .map((f) => `<polygon class="radar-grid-poly" points="${angles.map((a) => pt(maxR * f, a)).join(' ')}"></polygon>`)
      .join('');

    const paddedAxes = [
      axes[0] || { label: 'الإنجاز', score: 0, accent: '#0F6B7A' },
      axes[1] || { label: 'النقاء', score: 0, accent: '#1E5647' },
      axes[2] || { label: 'الامتنان', score: 0, accent: '#9E7027' },
      axes[3] || { label: 'الوضوح', score: 0, accent: '#3A5284' },
    ];

    const dataPoints = paddedAxes.map((ax, i) => pt(maxR * Math.max(0.05, ax.score / 100), angles[i]));
    const dots = paddedAxes
      .map((ax, i) => {
        const r = maxR * Math.max(0.05, ax.score / 100);
        const fill = ax.score > 0 ? ax.accent : 'var(--border-strong)';
        return `<circle cx="${(cx + r * Math.cos(angles[i])).toFixed(1)}" cy="${(cy + r * Math.sin(angles[i])).toFixed(1)}" r="${ax.score > 0 ? 4.5 : 3}" fill="${fill}" stroke="var(--bg-surface)" stroke-width="1.5"></circle>`;
      })
      .join('');

    box.innerHTML = `
      <div class="radar-layout">
        <div class="radar-svg-wrap">
          <svg class="radar-svg" viewBox="0 0 230 230" aria-label="رادار التوازن الرباعي">
            ${gridPolys}
            ${angles.map((a) => `<line class="radar-axis-line" x1="${cx}" y1="${cy}" x2="${(cx + maxR * Math.cos(a)).toFixed(1)}" y2="${(cy + maxR * Math.sin(a)).toFixed(1)}"></line>`).join('')}
            <polygon class="radar-data-poly" points="${dataPoints.join(' ')}"></polygon>
            ${dots}
            <text class="radar-label" x="${cx}" y="22" text-anchor="middle">${escapeHTML(paddedAxes[0].label.split(' ')[0])}</text>
            <text class="radar-label" x="208" y="${cy + 4}" text-anchor="middle">${escapeHTML(paddedAxes[1].label.split(' ')[0])}</text>
            <text class="radar-label" x="${cx}" y="214" text-anchor="middle">${escapeHTML(paddedAxes[2].label.split(' ')[0])}</text>
            <text class="radar-label" x="22" y="${cy + 4}" text-anchor="middle">${escapeHTML(paddedAxes[3].label.split(' ')[0])}</text>
          </svg>
        </div>

        <div class="radar-axes-list">
          ${axes
            .map(
              (ax) => `
              <button type="button" class="radar-axis-item" data-shelf-open="${escapeHTML(ax.id)}">
                <div class="flex-between" style="width:100%;">
                  <span style="font-weight:700;font-size:var(--text-sm);">${ax.icon} ${escapeHTML(ax.label)}</span>
                  <strong style="font-family:var(--font-mono);color:${escapeHTML(ax.accent)};">${ax.score}%</strong>
                </div>
                <div class="bar-track" style="height:6px;width:100%;"><div class="bar-fill" style="width:${ax.score > 0 ? Math.max(6, ax.score) : 0}%;background:${escapeHTML(ax.accent)};"></div></div>
                <span class="text-xs text-muted">${escapeHTML(ax.detail)}</span>
              </button>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderDeepCorrelationsAndGravity(reports, dayMap) {
    const corrEl = document.getElementById('ins-correlations-list');
    const gravEl = document.getElementById('ins-tag-gravity-body');
    const days = Array.from(dayMap.values());
    const crossInsights = [];

    // 1. ارتباط تسريب الوقت (goals2027) مع الوقفات (dhunub)
    const highLeakDays = days.filter((d) => d.leakMin >= 45);
    const lowLeakDays = days.filter((d) => d.focusMin > 0 && d.leakMin < 45);
    if (highLeakDays.length >= 2 && lowLeakDays.length >= 2) {
      const highRate = highLeakDays.reduce((s, d) => s + d.frictionCount, 0) / highLeakDays.length;
      const lowRate = lowLeakDays.reduce((s, d) => s + d.frictionCount, 0) / lowLeakDays.length;
      if (highRate > lowRate && highRate > 0) {
        const mult = lowRate > 0 ? `${(highRate / lowRate).toFixed(1)} ضعف` : 'بشكل ملحوظ';
        crossInsights.push(
          `ترابط التشتّت والثبات: في الأيام التي زاد فيها الوقت الضائع عن 45 دقيقة (${highLeakDays.length} يوم)، ارتفع معدل الوقفات ${mult} مقارنة بأيام التركيز المنضبط.`
        );
      }
    }

    // 2. أثر «الأيام المنتصرة» في 2027 على الثبات في الذنوب
    const g27Target = Number(Manasat.Storage.getPlatformData('goals2027', { dailyTargetMinutes: 90 }).dailyTargetMinutes || 90);
    const wonDays = days.filter((d) => d.focusMin >= g27Target && d.focusMin >= d.leakMin);
    if (wonDays.length >= 2) {
      const cleanWon = wonDays.filter((d) => d.frictionCount === 0).length;
      const pct = Math.round((cleanWon / wonDays.length) * 100);
      crossInsights.push(
        `درع الانشغال النافع: في ${pct}% من «الأيام المنتصرة» في أهداف 2027 (${cleanWon} من ${wonDays.length} يوم)، لم تُسجّل أي وقفة ذنب.`
      );
    }

    // 3. أثر الشكر والبصيرة على سكينة اليوم
    const reflectiveDays = days.filter((d) => d.gratitudeCount > 0 || d.clarityCount > 0);
    if (reflectiveDays.length >= 2) {
      const calmRef = reflectiveDays.filter((d) => d.frictionCount === 0).length;
      const pct = Math.round((calmRef / reflectiveDays.length) * 100);
      crossInsights.push(
        `أثر الشكر والبصيرة: في ${pct}% من الأيام التي قيّدت فيها نعمة أو بصيرة (${calmRef} من ${reflectiveDays.length} يوم)، مرّ اليوم بثبات كامل.`
      );
    }

    // 4. كشف الوسوم ذات التكلفة المزدوجة (تظهر في ضياع 2027 + وقفات الذنوب معاً!)
    const gravity = computeHashtagGravity(dayMap);
    const dualCost = gravity.toxicTags.find((t) => t.wasteCount > 0 && t.frictionCount > 0);
    if (dualCost) {
      crossInsights.push(
        `وسم ذو تكلفة مزدوجة: #${dualCost.label} تسبّب في ${formatMinutesShort(dualCost.wasteMin)} ضائعة في «أهداف 2027» وارتبط بـ ${dualCost.frictionCount} وقفات في «الذنوب» — قطع هذا المحفّز وحده سيقفز بمنصتين معاً.`
      );
    }

    reports.forEach((r) => {
      if (r.insights[0] && crossInsights.length < 6) {
        crossInsights.push(`${r.icon} ${r.name}: ${r.insights[0]}`);
      }
    });

    if (crossInsights.length === 0) {
      crossInsights.push('ابدأ بالتسجيل اليومي عبر منصاتك ليبدأ محرك السبب والنتيجة بكشف الأنماط الخفية بينها تلقائياً.');
    }

    if (corrEl) {
      corrEl.innerHTML = crossInsights.map((txt) => `<div class="insight-box">💡 ${escapeHTML(txt)}</div>`).join('');
    }

    if (gravEl) {
      if (gravity.allTags.length === 0) {
        gravEl.innerHTML = '<p class="text-sm text-muted" style="margin:0;">أضف هاشتاجات مثل #ألماني أو #فيسبوك في يومياتك ووقفاتك لتظهر هنا خريطة جاذبيتها عبر جميع المنصات.</p>';
      } else {
        const goldenHtml = gravity.goldenTags
          .map(
            (t) => `
            <button type="button" class="tag-gravity-card is-golden" data-open-tag-explorer="${escapeHTML(t.label)}">
              <div>
                <strong style="color:var(--status-success);">#${escapeHTML(t.label)}</strong>
                <div class="text-xs text-muted">${t.workMin > 0 ? `🎯 ${formatMinutesShort(t.workMin)} • ` : ''}${t.positiveCount} حضور إيجابي عبر ${t.platforms.size} منصة</div>
              </div>
              <span class="badge badge-repented">ذهبي ★</span>
            </button>`
          )
          .join('');

        const toxicHtml = gravity.toxicTags
          .map(
            (t) => `
            <button type="button" class="tag-gravity-card is-toxic" data-open-tag-explorer="${escapeHTML(t.label)}">
              <div>
                <strong style="color:var(--status-danger);">#${escapeHTML(t.label)}</strong>
                <div class="text-xs text-muted">${t.wasteMin > 0 ? `⏳ ضياع ${formatMinutesShort(t.wasteMin)}` : ''}${t.wasteMin > 0 && t.frictionCount > 0 ? ' • ' : ''}${t.frictionCount > 0 ? `🌿 ${t.frictionCount} وقفة` : ''}</div>
              </div>
              <span class="badge badge-pending">${t.wasteCount > 0 && t.frictionCount > 0 ? 'تكلفة مزدوجة' : 'تنبيه'}</span>
            </button>`
          )
          .join('');

        gravEl.innerHTML = `
          <div class="grid grid-2">
            <div class="stack" style="gap:0.45rem;">
              <div class="text-xs" style="font-weight:700;color:var(--status-success);">🌟 الوسوم الذهبية (ترفع التركيز والسكينة)</div>
              ${goldenHtml || '<p class="text-xs text-muted" style="margin:0;">لا توجد وسوم ذهبية مرصودة بعد.</p>'}
            </div>
            <div class="stack" style="gap:0.45rem;">
              <div class="text-xs" style="font-weight:700;color:var(--status-danger);">⚠️ وسوم الاستنزاف والاحتكاك</div>
              ${toxicHtml || '<p class="text-xs text-muted" style="margin:0;">سجلك نقي من وسوم الاستنزاف حالياً.</p>'}
            </div>
          </div>
        `;
      }
    }
  }

  function computeHijriMonthlyDigest(monthOffset = digestMonthOffset) {
    const curMonth = Manasat.SessionTimer.getShiftedHijriMonthInfo(monthOffset);
    const prevMonth = Manasat.SessionTimer.getShiftedHijriMonthInfo(monthOffset - 1);

    const allEntries = Manasat.Storage.getEntries();
    const curDhunub = allEntries.filter(
      (e) => Manasat.SessionTimer.getHijriMonthInfo(e.occurredAt || e.createdAt).key === curMonth.key
    );
    const prevDhunub = allEntries.filter(
      (e) => Manasat.SessionTimer.getHijriMonthInfo(e.occurredAt || e.createdAt).key === prevMonth.key
    );

    const dhSummary = Manasat.Analytics.computeSummary(
      curDhunub,
      Manasat.Storage.getSessions(),
      Manasat.Storage.getCovenants(),
      allEntries
    );

    const activeDaySet = new Set(curDhunub.map((e) => toLocalYMD(e.occurredAt || e.createdAt)));
    const prevDaySet = new Set(prevDhunub.map((e) => toLocalYMD(e.occurredAt || e.createdAt)));
    const platformHighlights = [];

    getVisiblePlatforms().forEach((plugin) => {
      if (plugin.id === 'dhunub') return;
      if (typeof plugin.getMonthlyHighlights === 'function') {
        try {
          const hl = plugin.getMonthlyHighlights(createScopedCore(plugin.id), curMonth.key, prevMonth.key);
          if (hl) {
            (hl.curDates || []).forEach((d) => activeDaySet.add(d));
            (hl.prevDates || []).forEach((d) => prevDaySet.add(d));
            platformHighlights.push({
              id: plugin.id,
              name: plugin.name,
              icon: plugin.icon || '✨',
              accent: plugin.accent || '#9E7027',
              ...hl,
            });
          }
        } catch (err) {
          console.warn(`Monthly highlights error in ${plugin.id}:`, err);
        }
      }
    });

    let trendLabel = `لا توجد وقفات مسجّلة في ${curMonth.monthName} — حافظ على السكينة والثبات.`;
    if (prevDhunub.length > 0 || curDhunub.length > 0) {
      const diff = prevDhunub.length - curDhunub.length;
      if (diff > 0) {
        trendLabel = `تقدّم واضح: انخفضت الوقفات بمقدار ${diff} مقارنة بشهر ${prevMonth.monthName || 'السابق'} (${curDhunub.length} مقابل ${prevDhunub.length})`;
      } else if (diff < 0) {
        trendLabel = `زيادة في الرصد بمقدار ${Math.abs(diff)} مقارنة بشهر ${prevMonth.monthName || 'السابق'} (${curDhunub.length} مقابل ${prevDhunub.length})`;
      } else if (curDhunub.length > 0) {
        trendLabel = `ثبات في المعدل مقارنة بشهر ${prevMonth.monthName || 'السابق'} (${curDhunub.length} وقفات)`;
      }
    }

    lastMonthlyDigest = {
      curMonth,
      prevMonth,
      monthOffset,
      activeDays: activeDaySet.size,
      prevActiveDays: prevDaySet.size,
      dhunubCount: curDhunub.length,
      prevDhunubCount: prevDhunub.length,
      reviewRate: dhSummary.reviewRate,
      topCategory: dhSummary.categories[0] || null,
      topTrigger: dhSummary.triggers[0] || null,
      trendLabel,
      platformHighlights,
    };
    return lastMonthlyDigest;
  }

  function renderMonthlyDigestCard() {
    const box = document.getElementById('ins-hijri-digest-body');
    const titleEl = document.getElementById('ins-hijri-digest-title');
    const stepLbl = document.getElementById('ins-month-step-label');
    const nextBtn = document.getElementById('ins-month-next-btn');
    if (!box) return;

    const d = computeHijriMonthlyDigest(digestMonthOffset);
    if (titleEl) titleEl.textContent = `🌙 ملخص شهر ${d.curMonth.label}`;
    if (stepLbl) stepLbl.textContent = d.curMonth.label;
    if (nextBtn) nextBtn.disabled = digestMonthOffset >= 0;

    const highlightsHtml = d.platformHighlights
      .map((ph) => {
        const itemsHtml = (ph.topItems || [])
          .slice(0, 3)
          .map((it) => `<li><strong>${escapeHTML(it.title)}</strong>${it.sub ? ` <span class="text-muted">(${escapeHTML(it.sub)})</span>` : ''}</li>`)
          .join('');
        return `
          <div class="digest-subblock" style="border-inline-start:3px solid ${escapeHTML(ph.accent)};">
            <div style="font-weight:700;font-size:var(--text-sm);margin-bottom:0.25rem;">${escapeHTML(ph.icon)} ${escapeHTML(ph.name)} — ${escapeHTML(ph.summary || '')}</div>
            ${itemsHtml ? `<ul class="digest-list">${itemsHtml}</ul>` : `<p class="text-xs text-muted" style="margin:0;">لا توجد قيود مضافة خلال هذا الشهر الهجري.</p>`}
          </div>`;
      })
      .join('');

    box.innerHTML = `
      <div class="ins-mini-kpi-grid" style="margin-bottom:0.85rem;">
        <div class="ins-mini-kpi">
          <span class="ins-mini-label">أيام الحضور بالشهر</span>
          <strong class="ins-mini-val">${d.activeDays} يوم</strong>
        </div>
        <div class="ins-mini-kpi">
          <span class="ins-mini-label">معدل المراجعة</span>
          <strong class="ins-mini-val">${d.reviewRate}%</strong>
        </div>
        <div class="ins-mini-kpi">
          <span class="ins-mini-label">أكثر مجال مجاهدة</span>
          <strong class="ins-mini-val" style="font-size:var(--text-xs);">${d.topCategory ? escapeHTML(d.topCategory.label) : '—'}</strong>
        </div>
      </div>
      <div class="insight-box" style="margin-bottom:0.75rem;">📈 ${escapeHTML(d.trendLabel)}</div>
      ${highlightsHtml}
    `;
  }

  /* ---- الملخص السنوي الشامل بـ 4 ألوان حقيقية لكل منصة ---- */
  function computeAnnualDigest(calMode = annualCalendarMode, yearOffset = annualYearOffset) {
    const now = new Date();
    const isHijri = calMode === 'hijri';
    const curYearNum = isHijri
      ? Manasat.SessionTimer.getHijriMonthInfo(now).yearNum + yearOffset
      : now.getFullYear() + yearOffset;
    const prevYearNum = curYearNum - 1;
    const yearLabel = isHijri ? `${curYearNum} هـ` : `${curYearNum} م`;
    const prevYearLabel = isHijri ? `${prevYearNum} هـ` : `${prevYearNum} م`;
    const monthNames = isHijri
      ? Manasat.SessionTimer.HIJRI_MONTH_NAMES
      : Manasat.SessionTimer.GREG_MONTH_NAMES;

    const getMonthInfo = (d) =>
      isHijri ? Manasat.SessionTimer.getHijriMonthInfo(d) : Manasat.SessionTimer.getGregorianMonthInfo(d);

    const allEntries = Manasat.Storage.getEntries();
    const yearDhunub = [];
    const prevYearDhunub = [];
    const monthlyBreakdown = monthNames.map((name, idx) => ({
      monthNum: idx + 1,
      name,
      byPlatform: { dhunub: 0, goals2027: 0, shukr: 0, basira: 0, other: 0 },
      dhunubCount: 0,
      otherCount: 0,
      activeDays: new Set(),
    }));

    const activeDaySet = new Set();

    allEntries.forEach((e) => {
      const rawDate = e.occurredAt || e.createdAt;
      const mi = getMonthInfo(rawDate);
      if (mi.yearNum === curYearNum) {
        yearDhunub.push(e);
        const ymd = toLocalYMD(rawDate);
        if (ymd) activeDaySet.add(ymd);
        const slot = monthlyBreakdown[mi.monthNum - 1];
        if (slot) {
          slot.dhunubCount += 1;
          slot.byPlatform.dhunub += 1;
          if (ymd) slot.activeDays.add(ymd);
        }
      } else if (mi.yearNum === prevYearNum) {
        prevYearDhunub.push(e);
      }
    });

    const dhSummary = Manasat.Analytics.computeSummary(
      yearDhunub,
      Manasat.Storage.getSessions(),
      Manasat.Storage.getCovenants(),
      allEntries
    );

    let otherPlatformsTotal = 0;
    const platformHighlights = [];

    getVisiblePlatforms().forEach((plugin) => {
      if (plugin.id === 'dhunub') return;
      const seriesKey = ['goals2027', 'shukr', 'basira'].includes(plugin.id) ? plugin.id : 'other';
      const addDateToSlot = (dtVal) => {
        const mi = getMonthInfo(dtVal);
        if (mi.yearNum !== curYearNum) return false;
        const ymd = toLocalYMD(dtVal);
        if (ymd) activeDaySet.add(ymd);
        const slot = monthlyBreakdown[mi.monthNum - 1];
        if (slot) {
          slot.otherCount += 1;
          slot.byPlatform[seriesKey] += 1;
          if (ymd) slot.activeDays.add(ymd);
        }
        return true;
      };

      if (typeof plugin.getYearlyHighlights === 'function') {
        try {
          const yh = plugin.getYearlyHighlights(createScopedCore(plugin.id), calMode, curYearNum);
          if (yh) {
            otherPlatformsTotal += Number(yh.totalCount || 0);
            (yh.activityDates || []).forEach(addDateToSlot);
            platformHighlights.push({
              id: plugin.id,
              name: plugin.name,
              icon: plugin.icon || '✨',
              accent: plugin.accent || '#9E7027',
              ...yh,
            });
          }
        } catch (err) {
          console.warn(`Yearly highlights error in ${plugin.id}:`, err);
        }
      } else if (typeof plugin.getInsights === 'function') {
        try {
          const ins = plugin.getInsights(createScopedCore(plugin.id), null);
          let count = 0;
          (ins?.activityDates || []).forEach((dtVal) => {
            if (addDateToSlot(dtVal)) count += 1;
          });
          otherPlatformsTotal += count;
          if (count > 0) {
            platformHighlights.push({
              id: plugin.id,
              name: plugin.name,
              icon: plugin.icon || '✨',
              accent: plugin.accent || '#9E7027',
              summary: `${count} تفاعل خلال ${yearLabel}`,
              totalCount: count,
              topItems: [],
            });
          }
        } catch (_) {}
      }
    });

    const cleanMonths = monthlyBreakdown.map((m) => ({
      monthNum: m.monthNum,
      name: m.name,
      byPlatform: m.byPlatform,
      dhunubCount: m.dhunubCount,
      otherCount: m.otherCount,
      total: m.dhunubCount + m.otherCount,
      activeDays: m.activeDays.size,
    }));

    const bestActiveMonth = [...cleanMonths].sort((a, b) => b.activeDays - a.activeDays || b.total - a.total)[0];

    let yearTrendLabel = `ملخص عام ${yearLabel} — سجّلت ${activeDaySet.size} يوم حضور روحي عبر منصاتك.`;
    if (prevYearDhunub.length > 0 && yearDhunub.length > 0) {
      const diff = prevYearDhunub.length - yearDhunub.length;
      if (diff > 0) {
        yearTrendLabel = `تحسّن سنوي ملموس: انخفضت الوقفات بمقدار ${diff} مقارنة بعام ${prevYearLabel} (${yearDhunub.length} مقابل ${prevYearDhunub.length}).`;
      } else if (diff < 0) {
        yearTrendLabel = `زيادة في التدوين والمحاسبة خلال ${yearLabel} (${yearDhunub.length} مقابل ${prevYearDhunub.length} في ${prevYearLabel}).`;
      }
    }

    lastAnnualDigest = {
      calMode,
      yearNum: curYearNum,
      yearLabel,
      prevYearLabel,
      activeDays: activeDaySet.size,
      dhunubCount: yearDhunub.length,
      prevDhunubCount: prevYearDhunub.length,
      otherPlatformsTotal,
      reviewRate: dhSummary.reviewRate,
      longestGapDays: dhSummary.longestGapDays,
      topCategory: dhSummary.categories[0] || null,
      topTrigger: dhSummary.triggers[0] || null,
      bestActiveMonth: bestActiveMonth && bestActiveMonth.total > 0 ? bestActiveMonth : null,
      months: cleanMonths,
      yearTrendLabel,
      platformHighlights,
    };
    return lastAnnualDigest;
  }

  function renderAnnualDigestCard() {
    const box = document.getElementById('ins-annual-digest-body');
    const titleEl = document.getElementById('ins-annual-digest-title');
    const stepLbl = document.getElementById('ins-year-step-label');
    const nextBtn = document.getElementById('ins-year-next-btn');
    if (!box) return;

    document.querySelectorAll('[data-annual-cal]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.annualCal === annualCalendarMode);
    });

    const d = computeAnnualDigest(annualCalendarMode, annualYearOffset);
    if (titleEl) titleEl.textContent = `📅 الملخص السنوي — عام ${d.yearLabel}`;
    if (stepLbl) stepLbl.textContent = d.yearLabel;
    if (nextBtn) nextBtn.disabled = annualYearOffset >= 0;

    const visibleIds = new Set(getVisiblePlatforms().map((p) => p.id));
    const seriesList = [
      { key: 'dhunub', label: 'الذنوب', cls: 'p-dhunub', color: '#1E5647' },
      ...(visibleIds.has('goals2027') ? [{ key: 'goals2027', label: '2027', cls: 'p-goals2027', color: '#0F6B7A' }] : []),
      ...(visibleIds.has('shukr') ? [{ key: 'shukr', label: 'الشكر', cls: 'p-shukr', color: '#B8862D' }] : []),
      ...(visibleIds.has('basira') ? [{ key: 'basira', label: 'البصيرة', cls: 'p-basira', color: '#3A5284' }] : []),
    ];

    const maxMonthVal = Math.max(
      1,
      ...d.months.map((m) => Math.max(...seriesList.map((s) => m.byPlatform[s.key] || 0)))
    );

    const chartCols = d.months
      .map((m) => {
        const bars = seriesList
          .map((s) => {
            const val = m.byPlatform[s.key] || 0;
            const h = val > 0 ? Math.max(12, Math.round((val / maxMonthVal) * 100)) : 4;
            return `<div class="annual-bar ${val > 0 ? s.cls : 'empty'}" style="height:${h}%;"></div>`;
          })
          .join('');
        const tipParts = seriesList.map((s) => `${s.label}: ${m.byPlatform[s.key] || 0}`).join(' • ');
        return `
          <div class="annual-month-col" title="${escapeHTML(m.name)} — ${escapeHTML(tipParts)} (${m.activeDays} يوم حضور)">
            <div class="annual-month-bars">${bars}</div>
            <span class="annual-month-name">${escapeHTML(m.name.split(' ')[0])}</span>
          </div>`;
      })
      .join('');

    const legendHtml = seriesList
      .map((s) => `<span><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${s.color};"></span> ${s.label}</span>`)
      .join('');

    const platHighlightsHtml = d.platformHighlights
      .map((ph) => {
        const itemsHtml = (ph.topItems || [])
          .slice(0, 3)
          .map((it) => `<li><strong>${escapeHTML(it.title)}</strong>${it.sub ? ` <span class="text-muted">(${escapeHTML(it.sub)})</span>` : ''}</li>`)
          .join('');
        return `
          <div class="digest-subblock" style="border-inline-start:3px solid ${escapeHTML(ph.accent)};">
            <div style="font-weight:700;font-size:var(--text-sm);margin-bottom:0.25rem;">${escapeHTML(ph.icon)} ${escapeHTML(ph.name)} — ${escapeHTML(ph.summary || '')}</div>
            ${itemsHtml ? `<ul class="digest-list">${itemsHtml}</ul>` : `<p class="text-xs text-muted" style="margin:0;">لا توجد قيود مضافة خلال عام ${escapeHTML(d.yearLabel)}.</p>`}
          </div>`;
      })
      .join('');

    box.innerHTML = `
      <div class="grid grid-4" style="gap:0.55rem;margin-bottom:0.85rem;">
        <div class="ins-mini-kpi">
          <span class="ins-mini-label">أيام الحضور بالسنة</span>
          <strong class="ins-mini-val">${d.activeDays} يوم</strong>
        </div>
        <div class="ins-mini-kpi">
          <span class="ins-mini-label">وقفات المحاسبة</span>
          <strong class="ins-mini-val">${d.dhunubCount}</strong>
        </div>
        <div class="ins-mini-kpi">
          <span class="ins-mini-label">المنصات الأخرى</span>
          <strong class="ins-mini-val">${d.otherPlatformsTotal}</strong>
        </div>
        <div class="ins-mini-kpi">
          <span class="ins-mini-label">أكثر شهر حضوراً</span>
          <strong class="ins-mini-val" style="font-size:var(--text-xs);">${d.bestActiveMonth ? escapeHTML(d.bestActiveMonth.name) : '—'}</strong>
        </div>
      </div>

      <div class="insight-box" style="margin-bottom:0.8rem;">🗓️ ${escapeHTML(d.yearTrendLabel)}</div>

      <div style="background:var(--bg-surface-soft);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:0.75rem;">
        <div class="flex-between" style="margin-bottom:0.35rem;">
          <span class="text-xs" style="font-weight:700;color:var(--text-secondary);">التوزيع الشهري عبر 12 شهراً</span>
          <div class="flex-row" style="gap:0.55rem;font-size:0.7rem;color:var(--text-muted);">${legendHtml}</div>
        </div>
        <div class="annual-months-chart">${chartCols}</div>
      </div>

      ${platHighlightsHtml}
    `;
  }

  function collectAllPlatformTelemetry(rangeDays) {
    const reports = [];
    getVisiblePlatforms().forEach((plugin) => {
      if (typeof plugin.getInsights !== 'function') return;
      try {
        const data = plugin.getInsights(createScopedCore(plugin.id), rangeDays);
        if (data && typeof data === 'object') {
          reports.push({
            id: plugin.id,
            name: plugin.name,
            icon: plugin.icon || '✨',
            accent: plugin.accent || '#1E5647',
            ...data,
            activityDates: Array.isArray(data.activityDates) ? data.activityDates : [],
            kpis: Array.isArray(data.kpis) ? data.kpis : [],
            insights: Array.isArray(data.insights) ? data.insights : [],
            totalCount: Number(data.totalCount || 0),
          });
        }
      } catch (err) {
        console.warn(`Insights error in ${plugin.id}:`, err);
      }
    });
    return reports;
  }

  function collectPdfSections(rangeDays, hideDetails = false, scope = 'all', opts = {}) {
    const sections = [];
    const scopeSet = scope instanceof Set
      ? scope
      : Array.isArray(scope)
      ? new Set(scope)
      : (scope && scope !== 'all' ? new Set([scope]) : null);

    getVisiblePlatforms().forEach((plugin) => {
      if (scopeSet && !scopeSet.has(plugin.id)) return;
      if (typeof plugin.getPdfSection !== 'function') return;
      try {
        const html = plugin.getPdfSection(createScopedCore(plugin.id), rangeDays, hideDetails, opts);
        if (html && String(html).trim()) {
          sections.push({
            id: plugin.id,
            name: plugin.name,
            icon: plugin.icon || '✨',
            accent: plugin.accent || '#9E7027',
            html: String(html),
          });
        }
      } catch (err) {
        console.warn(`PDF section error in ${plugin.id}:`, err);
      }
    });
    return sections;
  }

  function computeUnifiedStreak(dateSet) {
    let streak = 0;
    const cursor = new Date();
    if (!dateSet.has(toLocalYMD(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (dateSet.has(toLocalYMD(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
      if (streak > 3650) break;
    }
    return streak;
  }

  function renderInsightsView() {
    const rangeDays = insightsRange === 'all' ? null : Number(insightsRange);
    const reports = collectAllPlatformTelemetry(rangeDays);
    // إصلاح خطأ السلسلة المقصوصة: نحسب سلسلة الحضور المتواصل دائماً من كامل التاريخ (All-Time)
    const allTimeReports = rangeDays ? collectAllPlatformTelemetry(null) : reports;
    const daySignals = collectDailySignals(rangeDays);

    document.querySelectorAll('[data-insights-range]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.insightsRange === insightsRange);
    });
    document.querySelectorAll('[data-hm-mode]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.hmMode === insightsHeatmapMode);
    });

    const dayCountsInRange = new Set();
    let grandTotal = 0;
    reports.forEach((rep) => {
      grandTotal += rep.totalCount;
      rep.activityDates.forEach((isoOrYmd) => {
        const ymd = String(isoOrYmd).length === 10 ? isoOrYmd : toLocalYMD(isoOrYmd);
        if (ymd) dayCountsInRange.add(ymd);
      });
    });

    const allTimeDays = new Set();
    allTimeReports.forEach((rep) => {
      rep.activityDates.forEach((isoOrYmd) => {
        const ymd = String(isoOrYmd).length === 10 ? isoOrYmd : toLocalYMD(isoOrYmd);
        if (ymd) allTimeDays.add(ymd);
      });
    });

    const unifiedStreak = computeUnifiedStreak(allTimeDays);
    const activePlatformsCount = reports.filter((r) => r.totalCount > 0).length;

    const setTxt = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    };

    const rangeLbl =
      insightsRange === '7' ? 'آخر 7 أيام'
      : insightsRange === '30' ? 'آخر 30 يوماً'
      : insightsRange === '365' ? 'آخر سنة'
      : 'كامل السجل';
    setTxt('ins-range-badge', rangeLbl);

    const allTimeGrandTotal = allTimeReports.reduce((s, r) => s + r.totalCount, 0);
    const olderCount = Math.max(0, allTimeGrandTotal - grandTotal);
    const olderBtn = document.getElementById('ins-older-hint-btn');
    if (olderBtn) {
      if (rangeDays && olderCount > 0) {
        olderBtn.textContent = `+ ${olderCount} سجل أقدم (اضغط لعرض الكل)`;
        olderBtn.classList.remove('hidden');
      } else {
        olderBtn.classList.add('hidden');
      }
    }

    setTxt('ins-total-days', `${dayCountsInRange.size} يوم`);
    setTxt('ins-total-streak', `${unifiedStreak} يوم`);
    setTxt('ins-total-records', String(grandTotal));
    setTxt('ins-total-records-meta', rangeDays && olderCount > 0 ? `الكل: ${allTimeGrandTotal} سجل` : 'وقفات · إنجاز · شكر · بصيرة');
    setTxt('ins-active-platforms', `${activePlatformsCount} / ${reports.length}`);

    document.querySelectorAll('[data-digest-tab]').forEach((b) => {
      b.classList.toggle('selected', b.dataset.digestTab === insightsDigestTab);
    });
    document.getElementById('ins-digest-panel-monthly')?.classList.toggle('hidden', insightsDigestTab !== 'monthly');
    document.getElementById('ins-digest-panel-annual')?.classList.toggle('hidden', insightsDigestTab !== 'annual');

    renderFourAxisRadar(reports, daySignals, rangeDays);
    renderDeepCorrelationsAndGravity(reports, daySignals);
    renderMonthlyDigestCard();
    renderAnnualDigestCard();

    // بوصلة توزيع التفاعل بين جميع المنصات
    const balanceEl = document.getElementById('ins-balance-box');
    if (balanceEl) {
      if (grandTotal === 0) {
        balanceEl.innerHTML = `<p class="text-sm text-secondary" style="margin:0;">ابدأ بالتسجيل في منصاتك لتظهر هنا بوصلة التوزيع الشاملة.</p>`;
      } else {
        const segments = reports
          .filter((r) => r.totalCount > 0)
          .map((r) => ({ ...r, pct: Math.max(6, Math.round((r.totalCount / grandTotal) * 100)) }));
        const barHtml = segments
          .map((s) => `<div class="balance-seg" style="width:${s.pct}%;background:${escapeHTML(s.accent)};" title="${escapeHTML(s.name)}: ${s.totalCount} (${s.pct}%)"></div>`)
          .join('');
        const legendHtml = reports
          .map((r) => {
            const pct = grandTotal > 0 ? Math.round((r.totalCount / grandTotal) * 100) : 0;
            return `<span class="badge badge-neutral"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${escapeHTML(r.accent)};"></span> ${escapeHTML(r.icon)} ${escapeHTML(r.name)}: <strong>${r.totalCount}</strong> (${pct}%)</span>`;
          })
          .join('');
        balanceEl.innerHTML = `
          <div class="balance-track">${barHtml}</div>
          <div class="flex-row" style="margin-top:0.75rem;">${legendHtml}</div>
        `;
      }
    }

    // خريطة الحضور التفاعلية (الضغط على أي يوم يفتح «تشريح اليوم 360°»!)
    const filterEl = document.getElementById('ins-heatmap-filters');
    if (filterEl) {
      const chips = [
        `<button type="button" class="choice-pill ${insightsHeatmapFilter === 'all' ? 'selected' : ''}" data-ins-hm-filter="all">جميع المنصات</button>`,
        ...reports.map(
          (r) =>
            `<button type="button" class="choice-pill ${insightsHeatmapFilter === r.id ? 'selected' : ''}" data-ins-hm-filter="${escapeHTML(r.id)}">${escapeHTML(r.icon)} ${escapeHTML(r.name)}</button>`
        ),
      ];
      filterEl.innerHTML = chips.join('');
    }

    const hmGrid = document.getElementById('ins-heatmap-grid');
    const hmAnnualWrap = document.getElementById('ins-heatmap-annual-wrap');
    const hmSummaryEl = document.getElementById('ins-heatmap-summary');

    const hmSource = insightsHeatmapMode === '365' ? collectAllPlatformTelemetry(366) : allTimeReports;
    const hmCounts = new Map();
    hmSource.forEach((rep) => {
      if (insightsHeatmapFilter !== 'all' && insightsHeatmapFilter !== rep.id) return;
      rep.activityDates.forEach((isoOrYmd) => {
        const ymd = String(isoOrYmd).length === 10 ? isoOrYmd : toLocalYMD(isoOrYmd);
        if (!ymd) return;
        hmCounts.set(ymd, (hmCounts.get(ymd) || 0) + 1);
      });
    });

    if (insightsHeatmapMode === '365') {
      hmGrid?.classList.add('hidden');
      hmAnnualWrap?.classList.remove('hidden');
      if (hmAnnualWrap) {
        const today = new Date();
        const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const start = new Date(todayMid);
        start.setDate(todayMid.getDate() - 364);
        const backToSat = (start.getDay() + 1) % 7;
        start.setDate(start.getDate() - backToSat);

        const cells = [];
        const monthCols = [];
        let lastMonth = -1;
        let colIndex = 0;
        let activeInYear = 0;

        const cursor = new Date(start);
        while (cursor <= todayMid) {
          if (cursor.getDay() === 6) {
            const m = cursor.getMonth();
            monthCols.push(
              `<span class="annual-hm-month-lbl">${m !== lastMonth ? escapeHTML(Manasat.SessionTimer.GREG_MONTH_NAMES[m].slice(0, 5)) : ''}</span>`
            );
            lastMonth = m;
            colIndex += 1;
          }
          const ymd = toLocalYMD(cursor);
          const c = hmCounts.get(ymd) || 0;
          if (c > 0) activeInYear += 1;
          const level = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : 3;
          const isToday = ymd === toLocalYMD(todayMid);
          cells.push(`<button type="button" class="annual-hm-cell clickable lvl-${level} ${isToday ? 'is-today' : ''}" data-open-xray="${ymd}" title="${ymd}: ${c} نشاط — اضغط لتشريح اليوم"></button>`);
          cursor.setDate(cursor.getDate() + 1);
        }

        hmAnnualWrap.innerHTML = `
          <div class="annual-hm-scroll" id="ins-annual-hm-scroll">
            <div class="annual-hm-months">${monthCols.join('')}</div>
            <div class="annual-hm-grid">${cells.join('')}</div>
          </div>
          <div class="hm-legend">
            <span>${activeInYear} يوم حضور خلال 365 يوماً (${colIndex} أسبوعاً) • اضغط أي مربع لتشريح اليوم</span>
            <span class="hm-legend-scale">
              <span>أقل</span>
              <span class="hm-legend-dot annual-hm-cell lvl-0"></span>
              <span class="hm-legend-dot annual-hm-cell lvl-1"></span>
              <span class="hm-legend-dot annual-hm-cell lvl-2"></span>
              <span class="hm-legend-dot annual-hm-cell lvl-3"></span>
              <span>أكثر</span>
            </span>
          </div>
        `;
        setTimeout(() => {
          const sc = document.getElementById('ins-annual-hm-scroll');
          if (sc) sc.scrollLeft = sc.scrollWidth;
        }, 20);
      }
      if (hmSummaryEl) hmSummaryEl.textContent = 'خريطة 365 يوماً — اضغط أي مربع لفتح «تشريح اليوم 360°»';
    } else {
      hmAnnualWrap?.classList.add('hidden');
      hmGrid?.classList.remove('hidden');
      if (hmGrid) {
        const cells = [];
        const now = new Date();
        let active28 = 0;
        for (let i = 27; i >= 0; i--) {
          const d = new Date(now);
          d.setDate(now.getDate() - i);
          const ymd = toLocalYMD(d);
          const c = hmCounts.get(ymd) || 0;
          if (c > 0) active28 += 1;
          const level = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : 3;
          cells.push(`
            <button type="button" class="hm-cell clickable lvl-${level} ${i === 0 ? 'is-today' : ''}" data-open-xray="${ymd}" title="${ymd}: ${c} نشاط — اضغط لتشريح اليوم">
              <span>${d.getDate()}</span>
            </button>`);
        }
        hmGrid.innerHTML = cells.join('');
        if (hmSummaryEl) hmSummaryEl.textContent = `${active28} يوم حضور خلال آخر 28 يوماً — اضغط أي يوم لفتح «تشريح اليوم 360°»`;
      }
    }

    const cardsEl = document.getElementById('ins-platform-cards');
    if (cardsEl) {
      cardsEl.innerHTML = reports
        .map((r) => {
          const kpiHtml = r.kpis
            .slice(0, 3)
            .map(
              (k) => `
              <div class="ins-mini-kpi">
                <span class="ins-mini-label">${escapeHTML(k.label)}</span>
                <strong class="ins-mini-val">${escapeHTML(k.value)}</strong>
              </div>`
            )
            .join('');
          return `
            <article class="card ins-platform-card" style="border-inline-start:4px solid ${escapeHTML(r.accent)};">
              <div class="flex-between" style="margin-bottom:0.65rem;">
                <div class="flex-row">
                  <span style="font-size:1.35rem;">${escapeHTML(r.icon)}</span>
                  <div>
                    <h3 style="margin:0;font-size:var(--text-base);">${escapeHTML(r.name)}</h3>
                    <span class="text-xs text-muted">${escapeHTML(r.summaryLine || '')}</span>
                  </div>
                </div>
                <button type="button" class="btn btn-sm btn-secondary" data-shelf-open="${escapeHTML(r.id)}">فتح ←</button>
              </div>
              <div class="ins-mini-kpi-grid">${kpiHtml}</div>
              ${
                r.insights[0]
                  ? `<p class="text-xs text-secondary" style="margin:0.7rem 0 0;padding-top:0.6rem;border-top:1px dashed var(--border-subtle);">${escapeHTML(r.insights[0])}</p>`
                  : ''
              }
            </article>`;
        })
        .join('');
    }
  }

  /* ========================================================================
     10. إدارة المنصات + مكدّس الرجوع المتزامن
     ======================================================================== */
  function renderPluginsManager() {
    const listEl = document.getElementById('plugins-installed-list');
    if (!listEl) return;

    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    const importedMap = new Map(Manasat.Storage.getInstalledPlugins().map((p) => [p.id, p]));
    const all = Array.from(activeRegistry.values());

    listEl.innerHTML = all
      .map((p) => {
        const isImported = importedMap.has(p.id);
        const hasBuiltinFallback = builtinRegistry.has(p.id);
        const isHidden = hiddenSet.has(p.id);
        const statusBadge = isImported && hasBuiltinFallback
          ? '<span class="badge badge-gold">محدّثة بالاستيراد</span>'
          : isImported
          ? '<span class="badge badge-reviewing">مستوردة بملف</span>'
          : '<span class="badge badge-neutral">ملف مستقل</span>';

        return `
          <article class="card" style="border-inline-start:4px solid ${escapeHTML(p.accent || 'var(--accent-primary)')};">
            <div class="flex-between" style="margin-bottom:0.5rem;">
              <div class="flex-row">
                <span style="font-size:1.45rem;">${escapeHTML(p.icon || '✨')}</span>
                <div>
                  <div style="font-weight:700;">${escapeHTML(p.name)} <span class="text-xs text-muted">v${escapeHTML(p.version)}</span></div>
                  <div class="text-xs text-muted">${escapeHTML(p.subtitle)} • <code>${escapeHTML(p.id)}</code></div>
                </div>
              </div>
              ${statusBadge}
            </div>
            <div class="flex-between" style="padding-top:0.55rem;border-top:1px dashed var(--border-subtle);">
              <div class="flex-row">
                <button type="button" class="btn btn-sm btn-primary" data-shelf-open="${escapeHTML(p.id)}">فتح المنصة</button>
                <button type="button" class="btn btn-sm btn-secondary" data-plugin-toggle-hide="${escapeHTML(p.id)}">${isHidden ? 'إظهار في الرف' : 'إخفاء من الرف'}</button>
              </div>
              <div class="flex-row">
                ${
                  isImported
                    ? `<button type="button" class="btn btn-sm btn-ghost" data-plugin-export="${escapeHTML(p.id)}">تصدير .js</button>
                       <button type="button" class="btn btn-sm btn-danger" data-plugin-remove="${escapeHTML(p.id)}">${hasBuiltinFallback ? 'إعادة للنسخة الأصلية' : 'إزالة'}</button>`
                    : ''
                }
              </div>
            </div>
          </article>`;
      })
      .join('');
  }

  function handleBack(fromPopstate = false) {
    if (pdfStudioOpen) {
      closePdfStudio({ fromPopstate });
      return true;
    }
    if (backupCenterOpen) {
      closeBackupCenter({ fromPopstate });
      return true;
    }
    if (tagExplorerOpen) {
      closeTagExplorer({ fromPopstate });
      return true;
    }

    if (searchOpen) {
      closeGlobalSearch({ fromPopstate });
      return true;
    }

    if (shelfOpen) {
      closeShelf({ fromPopstate });
      return true;
    }

    if (!RESERVED_IDS.has(activeSurface) && pluginSubpageStack.length > 0) {
      const top = pluginSubpageStack.pop();
      if (top && typeof top.onBack === 'function') {
        const result = top.onBack({ fromPopstate });
        if (result === false) {
          pluginSubpageStack.push(top);
          if (fromPopstate) {
            Manasat.UI?.pushShellHistory?.(`plugin:${activeSurface}:stay`);
          }
          return true;
        }
      }
      setSubpageChrome(pluginSubpageStack.length > 0);
      if (!fromPopstate) Manasat.UI?.popShellHistorySilent?.();
      return true;
    }

    if (surfaceStack.length > 1) {
      unmountActivePlugin();
      surfaceStack.pop();
      const prevSurface = surfaceStack[surfaceStack.length - 1] || getDefaultHomePlatformId();
      activateSurfaceDOM(prevSurface);
      if (!fromPopstate) Manasat.UI?.popShellHistorySilent?.();
      return true;
    }

    return false;
  }

  function compareSemver(a, b) {
    const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
      const diff = (pa[i] || 0) - (pb[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  }

  function loadStoredPluginsOnBoot() {
    const stored = Manasat.Storage.getInstalledPlugins();
    stored.forEach((rec) => {
      try {
        const plugin = evaluatePluginCode(rec.code);
        const builtin = builtinRegistry.get(plugin.id);
        if (builtin) {
          const cmp = compareSemver(plugin.version, builtin.version);
          const builtinHasNewerSignals = typeof builtin.getDailySignals === 'function' && typeof plugin.getDailySignals !== 'function';
          if (cmp < 0 || builtinHasNewerSignals) {
            // حارس الإصدارات الذكي: النسخة المدمجة أحدث أو أشمل في المرصد، فنعتمد المدمجة دون مساس بالبيانات!
            console.info(`Auto-upgraded stale stored plugin ${plugin.id} (v${plugin.version} -> builtin v${builtin.version})`);
            return;
          }
        }
        register(plugin, {
          origin: 'imported',
          filename: rec.filename,
          installedAt: rec.installedAt,
        });
      } catch (err) {
        console.warn(`Skipped invalid stored plugin ${rec.id}:`, err);
      }
    });
  }

  /* ========================================================================
     10.5. مركز النسخ والاستعادة الشاملة + الرفع الإجباري الشامل إلى GitHub
     ======================================================================== */
  function flushActiveDrafts() {
    try {
      if (mountedPluginId && activeRegistry.has(mountedPluginId)) {
        const plugin = activeRegistry.get(mountedPluginId);
        if (plugin && typeof plugin.flushBeforeSync === 'function') {
          plugin.flushBeforeSync();
        }
      }
    } catch (err) {
      console.warn('flushActiveDrafts warning:', err);
    }
  }

  function triggerDownloadFile(filename, content) {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function formatInventorySummaryLine(inv) {
    if (!inv) return '';
    const parts = [
      `${inv.dhunubEntries} وقفة`,
      `${inv.goals2027Goals} هدف و${inv.goals2027Logs} يومية`,
      `${inv.shukrGratitudes + inv.shukrStories} شكر`,
      `${inv.basiraExperiences} بصيرة`,
    ];
    if (inv.installedPlugins > 0) parts.push(`${inv.installedPlugins} منصة مخصّصة/محدّثة`);
    if (inv.extraPlatformsCount > 0) parts.push(`${inv.extraPlatformsCount} منصة إضافية`);
    return parts.join(' • ');
  }

  function renderBackupCenter() {
    const grid = document.getElementById('bc-inventory-grid');
    const sizeBadge = document.getElementById('bc-size-badge');
    const est = Manasat.Storage.estimateBackupSize();
    const inv = est.inventory;

    if (sizeBadge) sizeBadge.textContent = est.sizeKB;
    if (grid) {
      grid.innerHTML = `
        <div class="bc-inv-tile"><span>🌿 منصة الذنوب</span><small>${inv.dhunubEntries} وقفة • ${inv.dhunubCovenants} عهد • ${inv.dhunubSessions} جلسة</small></div>
        <div class="bc-inv-tile"><span>◎ أهداف 2027</span><small>${inv.goals2027Goals} هدف • ${inv.goals2027Logs} يومية • ${inv.goals2027TodayTasks} مهمة</small></div>
        <div class="bc-inv-tile"><span>✨ منصة الشكر</span><small>${inv.shukrGratitudes} نعمة • ${inv.shukrStories} موقف لطف</small></div>
        <div class="bc-inv-tile"><span>🧭 منصة البصيرة</span><small>${inv.basiraExperiences} تجربة • ${inv.basiraCapsules} كبسولة</small></div>
        <div class="bc-inv-tile"><span>🧩 الإضافات والتحديثات</span><small>${inv.installedPlugins} منصة مستوردة/محدّثة${inv.extraPlatformsCount > 0 ? ` • +${inv.extraPlatformsCount} أخرى` : ''}</small></div>
        <div class="bc-inv-tile"><span>🔗 الروابط والتخصيصات</span><small>${inv.synapseLinks} رابط • الإعدادات والمظهر</small></div>
      `;
    }
    Manasat.GitHubSync?.updateSyncStatusDOM?.();
  }

  function openBackupCenter() {
    if (shelfOpen) closeShelf({ forNavigation: true });
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });
    if (pdfStudioOpen) closePdfStudio({ forNavigation: true });
    if (backupCenterOpen) return;
    backupCenterOpen = true;
    backupCenterHasHistoryEntry = true;
    document.getElementById('backup-center-modal')?.classList.remove('hidden');
    renderBackupCenter();
    Manasat.UI?.pushShellHistory?.('backup-center');
  }

  function closeBackupCenter(opts = {}) {
    if (!backupCenterOpen) return;
    backupCenterOpen = false;
    document.getElementById('backup-center-modal')?.classList.add('hidden');
    const hadHistory = backupCenterHasHistoryEntry;
    backupCenterHasHistoryEntry = false;
    if (hadHistory && !opts.fromPopstate && !opts.forNavigation) {
      Manasat.UI?.popShellHistorySilent?.();
    }
  }

  async function runForcedCloudSync() {
    const cfg = await Manasat.GitHubSync.loadSyncConfigAsync();
    const tokenInput = document.getElementById('gh-token-input')?.value?.trim() || '';
    const gistInput = document.getElementById('gh-gist-id-input')?.value?.trim() || '';
    const token = cfg.token || tokenInput;
    const gistId = cfg.gistId || gistInput;

    if (!token) {
      const go = await Manasat.UI.showModal({
        title: 'ربط GitHub مطلوب للرفع السحابي',
        message: 'لم يتم حفظ رمز GitHub Token بعد. هل تريد فتح الإعدادات الآن لإدخاله وتفعيل الرفع الشامل؟',
        confirmText: 'فتح إعدادات GitHub',
      });
      if (go) {
        if (backupCenterOpen) closeBackupCenter({ forNavigation: true });
    if (pdfStudioOpen) closePdfStudio({ forNavigation: true });
        openSurface('settings');
      }
      return null;
    }

    const settings = Manasat.Storage.getSettings();
    const encrypt = Boolean(settings.enableAesSync);
    let passphrase = document.getElementById('gh-aes-pass-input')?.value || Manasat.Auth.getSessionPassphrase() || '';

    if (encrypt && !passphrase) {
      passphrase = await Manasat.UI.showModal({
        title: 'عبارة تشفير الرفع السحابي (AES-256)',
        message: 'التشفير السحابي مفعّل — أدخل عبارة التشفير لإتمام الرفع الإجباري الشامل إلى GitHub:',
        confirmText: 'تشفير ورفع الآن',
        inputPlaceholder: 'عبارة التشفير السرية...',
        inputType: 'password',
      });
      if (!passphrase) return null;
    }

    try {
      const res = await Manasat.GitHubSync.pushToGist({
        token,
        gistId,
        encrypt,
        passphrase,
      });

      const gistEl = document.getElementById('gh-gist-id-input');
      if (gistEl) gistEl.value = res.gistId;
      if (backupCenterOpen) renderBackupCenter();
      Manasat.UI.populateSettingsView();

      Manasat.UI.toast(
        `✓ تم الرفع الإجباري الشامل لـ GitHub بنجاح — الحجم المؤكّد: ${res.sizeKB}${res.encrypted ? ' (مشفّر 🔐)' : ''} • ${formatInventorySummaryLine(res.inventory)}`,
        'success',
        5500
      );
      return res;
    } catch (err) {
      Manasat.UI.toast(err.message || 'تعذّر الرفع السحابي إلى GitHub.', 'danger', 4800);
      return null;
    }
  }

  async function applyInteractiveBackupRestore(rawText, sourceLabel = 'ملف النسخة الاحتياطية') {
    let passphrase = document.getElementById('gh-aes-pass-input')?.value || Manasat.Auth.getSessionPassphrase() || '';
    let info = null;

    try {
      info = await Manasat.Storage.inspectBackupJSON(rawText, passphrase);
    } catch (err) {
      if (err.message === 'NEED_PASSPHRASE') {
        passphrase = await Manasat.UI.showModal({
          title: 'نسخة احتياطية مشفّرة (AES-256)',
          message: `أدخل عبارة فك التشفير لمعاينة واستعادة ${sourceLabel}:`,
          confirmText: 'فك التشفير والمعاينة',
          inputPlaceholder: 'عبارة فك التشفير...',
          inputType: 'password',
        });
        if (!passphrase) return null;
        info = await Manasat.Storage.inspectBackupJSON(rawText, passphrase);
      } else {
        throw err;
      }
    }

    const dateStr = info.exportedAt
      ? `${Manasat.SessionTimer.formatGregorianDate(new Date(info.exportedAt))} • ${Manasat.SessionTimer.formatTime(new Date(info.exportedAt))}`
      : 'غير محدد';
    const pluginsText = info.plugins.length > 0
      ? ` — تتضمّن ${info.plugins.length} منصة مخصّصة/محدّثة (${info.plugins.map((p) => p.name).join('، ')})`
      : '';

    const mode = await Manasat.UI.showChoiceModal({
      title: `استعادة شاملة لكل المنصات (${info.sizeKB})`,
      message: `تاريخ النسخة: ${dateStr}. المحتوى: ${formatInventorySummaryLine(info.inventory)}${pluginsText}. اختر طريقة الاستعادة:`,
      choices: [
        { value: 'replace', label: '🔄 استبدال كامل (تطابق 100% شامل التحديثات والحذف)', variant: 'btn-primary' },
        { value: 'merge', label: '➕ دمج ذكي مع البيانات الحالية (بدون مسح)', variant: 'btn-secondary' },
        { value: 'cancel', label: 'إلغاء', variant: 'btn-ghost' },
      ],
    });

    if (!mode || mode === 'cancel') return null;

    const res = await Manasat.Storage.importBackupJSON(rawText, mode, passphrase);
    reloadImportedPlugins();
    Manasat.UI.refreshAll();
    if (backupCenterOpen) renderBackupCenter();

    Manasat.UI.toast(
      `✓ تمت الاستعادة الشاملة (${mode === 'replace' ? 'تطابق كامل' : 'دمج ذكي'} • ${info.sizeKB}) — ${formatInventorySummaryLine(res.inventory)}`,
      'success',
      5200
    );
    return { ...res, mode, sizeKB: info.sizeKB };
  }

  async function runCloudRestoreInteractive() {
    const cfg = await Manasat.GitHubSync.loadSyncConfigAsync();
    const token = cfg.token || document.getElementById('gh-token-input')?.value?.trim() || '';
    const gistId = cfg.gistId || document.getElementById('gh-gist-id-input')?.value?.trim() || '';

    if (!token || !gistId) {
      Manasat.UI.toast('يرجى إدخال GitHub Token ومعرّف Secret Gist في الإعدادات أولاً.', 'warning', 3800);
      return null;
    }

    try {
      Manasat.UI.toast('جارٍ جلب النسخة الشاملة من GitHub...', 'info', 2000);
      const fetched = await Manasat.GitHubSync.fetchRawGistContent({ token, gistId });
      const res = await applyInteractiveBackupRestore(fetched.rawContent, `نسخة GitHub (${fetched.sizeKB})`);
      if (res) {
        await Manasat.GitHubSync.saveSyncConfigAsync({
          token,
          gistId,
          lastSyncAt: new Date().toISOString(),
          lastSyncBytes: fetched.bytes,
          lastFilename: fetched.filename,
        });
        Manasat.GitHubSync.updateSyncStatusDOM();
      }
      return res;
    } catch (err) {
      Manasat.UI.toast(err.message || 'تعذّرت الاستعادة من GitHub.', 'danger', 4500);
      return null;
    }
  }

  /* ========================================================================
     10.6. استوديو تصدير التقارير PDF (احترافي ملوّن / بسيط • شامل / خلاصة / مخصّص)
     ======================================================================== */
  function renderPdfStudioUI() {
    const visible = getVisiblePlatforms();
    if (!Array.isArray(pdfStudioState.platforms)) {
      pdfStudioState.platforms = visible.map((p) => p.id);
    }
    const selSet = new Set(pdfStudioState.platforms);

    document.querySelectorAll('[data-pdfs-style]').forEach((b) => {
      b.classList.toggle('selected', b.dataset.pdfsStyle === pdfStudioState.style);
    });
    document.querySelectorAll('[data-pdfs-mode]').forEach((b) => {
      b.classList.toggle('selected', b.dataset.pdfsMode === pdfStudioState.mode);
    });
    document.querySelectorAll('[data-pdfs-range]').forEach((b) => {
      b.classList.toggle('selected', b.dataset.pdfsRange === pdfStudioState.range);
    });

    const customDrawer = document.getElementById('pdfs-custom-drawer');
    if (customDrawer) {
      customDrawer.classList.toggle('hidden', pdfStudioState.mode !== 'custom');
    }

    const chipsEl = document.getElementById('pdfs-platforms-chips');
    if (chipsEl) {
      chipsEl.innerHTML = visible
        .map(
          (p) =>
            `<button type="button" class="choice-pill ${selSet.has(p.id) ? 'selected' : ''}" data-pdfs-plat="${escapeHTML(p.id)}">${escapeHTML(p.icon)} ${escapeHTML(p.name)}</button>`
        )
        .join('');
    }

    const liveEl = document.getElementById('pdfs-live-count');
    if (liveEl) {
      const rDays = pdfStudioState.range === 'all' ? null : Number(pdfStudioState.range);
      const reps = collectAllPlatformTelemetry(rDays).filter((r) => selSet.has(r.id));
      const totalItems = reps.reduce((s, r) => s + Number(r.totalCount || 0), 0);
      liveEl.textContent = `${selSet.size} منصة • ${totalItems} سجل`;
    }
  }

  function openPdfStudio(preset = {}) {
    if (shelfOpen) closeShelf({ forNavigation: true });
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });
    if (backupCenterOpen) closeBackupCenter({ forNavigation: true });

    const visibleIds = getVisiblePlatforms().map((p) => p.id);
    if (preset.range) pdfStudioState.range = String(preset.range);
    if (preset.style) pdfStudioState.style = preset.style;
    if (preset.mode) pdfStudioState.mode = preset.mode;
    if (Array.isArray(preset.platforms) && preset.platforms.length > 0) {
      pdfStudioState.platforms = preset.platforms;
    } else if (preset.scope && preset.scope !== 'all') {
      pdfStudioState.platforms = [preset.scope];
    } else if (!Array.isArray(pdfStudioState.platforms) || pdfStudioState.platforms.length === 0) {
      pdfStudioState.platforms = visibleIds;
    }

    if (!pdfStudioOpen) {
      pdfStudioOpen = true;
      pdfStudioHasHistoryEntry = true;
      document.getElementById('pdf-studio-modal')?.classList.remove('hidden');
      Manasat.UI?.pushShellHistory?.('pdf-studio');
    }
    renderPdfStudioUI();
  }

  function closePdfStudio(opts = {}) {
    if (!pdfStudioOpen) return;
    pdfStudioOpen = false;
    document.getElementById('pdf-studio-modal')?.classList.add('hidden');
    const hadHistory = pdfStudioHasHistoryEntry;
    pdfStudioHasHistoryEntry = false;
    if (hadHistory && !opts.fromPopstate && !opts.forNavigation) {
      Manasat.UI?.popShellHistorySilent?.();
    }
  }

  function bindShellEvents() {
    document.getElementById('shelf-toggle-btn')?.addEventListener('click', openShelf);
    document.getElementById('shelf-close-btn')?.addEventListener('click', () => closeShelf());
    document.getElementById('side-shelf-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'side-shelf-backdrop') closeShelf();
    });

    // البحث الشامل
    document.getElementById('global-search-btn')?.addEventListener('click', openGlobalSearch);
    document.getElementById('shelf-search-btn')?.addEventListener('click', openGlobalSearch);
    document.getElementById('global-search-close-btn')?.addEventListener('click', () => closeGlobalSearch());
    document.getElementById('global-search-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'global-search-modal') closeGlobalSearch();
    });
    document.getElementById('global-search-input')?.addEventListener('input', (e) => {
      renderGlobalSearchResults(e.target.value);
    });
    document.getElementById('global-search-results')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-gsearch-idx]');
      if (btn) activateSearchItem(cachedGlobalResults[Number(btn.dataset.gsearchIdx)]);
    });

    // مستكشف الهاشتاجات الموحّد عبر جميع المنصات
    document.getElementById('tag-explorer-close-btn')?.addEventListener('click', () => closeTagExplorer());
    document.getElementById('tag-explorer-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'tag-explorer-modal') closeTagExplorer();
    });
    document.getElementById('tag-explorer-chips')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-te-pick]');
      if (btn) {
        activeTagExplorerTag = btn.dataset.tePick;
        renderTagExplorerModal();
      }
    });
    document.getElementById('tag-explorer-results')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-te-open-idx]');
      if (btn) activateSearchItem(cachedTagResults[Number(btn.dataset.teOpenIdx)]);
    });

    // تشريح اليوم 360°
    document.getElementById('xray-back-btn')?.addEventListener('click', () => handleBack(false));
    document.getElementById('xray-prev-day-btn')?.addEventListener('click', () => {
      activeXRayDate = shiftYMD(activeXRayDate || toLocalYMD(), -1);
      renderDayXRayView();
    });
    document.getElementById('xray-next-day-btn')?.addEventListener('click', () => {
      const next = shiftYMD(activeXRayDate || toLocalYMD(), 1);
      if (next <= toLocalYMD()) {
        activeXRayDate = next;
        renderDayXRayView();
      }
    });
    document.getElementById('xray-timeline-list')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-xray-idx]');
      if (btn) activateSearchItem(cachedXRayTimeline[Number(btn.dataset.xrayIdx)]);
    });

    document.addEventListener('keydown', (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K' || ev.key === 'ن')) {
        ev.preventDefault();
        if (searchOpen) closeGlobalSearch();
        else openGlobalSearch();
      }
    });

    document.getElementById('plugin-bottom-nav')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-plugin-bnav]');
      if (btn && pluginBottomNavCallback) pluginBottomNavCallback(btn.dataset.pluginBnav);
    });
    document.getElementById('plugin-fab-btn')?.addEventListener('click', () => {
      if (pluginFabCallback) pluginFabCallback();
    });

    document.getElementById('ins-digest-pdf-btn')?.addEventListener('click', () => {
      const digest = lastMonthlyDigest || computeHijriMonthlyDigest();
      Manasat.PdfExport.generateMonthlyDigestReport(digest);
    });
    document.getElementById('ins-annual-pdf-btn')?.addEventListener('click', () => {
      const digest = lastAnnualDigest || computeAnnualDigest();
      Manasat.PdfExport.generateAnnualDigestReport(digest);
    });
    document.getElementById('ins-month-prev-btn')?.addEventListener('click', () => {
      digestMonthOffset = Math.max(-36, digestMonthOffset - 1);
      renderMonthlyDigestCard();
    });
    document.getElementById('ins-month-next-btn')?.addEventListener('click', () => {
      digestMonthOffset = Math.min(0, digestMonthOffset + 1);
      renderMonthlyDigestCard();
    });
    document.getElementById('ins-year-prev-btn')?.addEventListener('click', () => {
      annualYearOffset = Math.max(-10, annualYearOffset - 1);
      renderAnnualDigestCard();
    });
    document.getElementById('ins-year-next-btn')?.addEventListener('click', () => {
      annualYearOffset = Math.min(0, annualYearOffset + 1);
      renderAnnualDigestCard();
    });

    document.addEventListener('click', async (ev) => {
      const openBtn = ev.target.closest('[data-shelf-open]');
      if (openBtn) {
        openSurface(openBtn.dataset.shelfOpen);
        return;
      }

      const xrayBtn = ev.target.closest('[data-open-xray]');
      if (xrayBtn) {
        openDayXRay(xrayBtn.dataset.openXray);
        return;
      }

      const teBtn = ev.target.closest('[data-open-tag-explorer]');
      if (teBtn) {
        openTagExplorer(teBtn.dataset.openTagExplorer);
        return;
      }

      const blBtn = ev.target.closest('[data-open-link-platform]');
      if (blBtn) {
        openLinkRef({
          platformId: blBtn.dataset.openLinkPlatform,
          type: blBtn.dataset.openLinkType,
          id: blBtn.dataset.openLinkId,
        });
        return;
      }

      const rangeBtn = ev.target.closest('[data-insights-range]');
      if (rangeBtn) {
        insightsRange = rangeBtn.dataset.insightsRange;
        renderInsightsView();
        return;
      }

      const hmFilter = ev.target.closest('[data-ins-hm-filter]');
      if (hmFilter) {
        insightsHeatmapFilter = hmFilter.dataset.insHmFilter;
        renderInsightsView();
        return;
      }

      const hmModeBtn = ev.target.closest('[data-hm-mode]');
      if (hmModeBtn) {
        insightsHeatmapMode = hmModeBtn.dataset.hmMode;
        renderInsightsView();
        return;
      }

      const annCalBtn = ev.target.closest('[data-annual-cal]');
      if (annCalBtn) {
        annualCalendarMode = annCalBtn.dataset.annualCal;
        annualYearOffset = 0;
        renderAnnualDigestCard();
        return;
      }

      const hideBtn = ev.target.closest('[data-plugin-toggle-hide]');
      if (hideBtn) {
        await togglePlatformVisibility(hideBtn.dataset.pluginToggleHide);
        return;
      }

      const expBtn = ev.target.closest('[data-plugin-export]');
      if (expBtn) {
        exportImportedPlatformFile(expBtn.dataset.pluginExport);
        return;
      }

      const remBtn = ev.target.closest('[data-plugin-remove]');
      if (remBtn) {
        const pid = remBtn.dataset.pluginRemove;
        const plugin = activeRegistry.get(pid);
        const hasBuiltin = builtinRegistry.has(pid);
        const choice = await Manasat.UI.showChoiceModal({
          title: hasBuiltin ? `إعادة «${plugin?.name || pid}» للأصل` : `إزالة منصة «${plugin?.name || pid}»`,
          message: hasBuiltin
            ? 'سيتم حذف التحديث المستورد والعودة للنسخة المدمجة مع الاحتفاظ بجميع بياناتك.'
            : 'هل تريد إزالة المنصة مع الاحتفاظ ببياناتها محلياً، أم حذف البيانات أيضاً؟',
          choices: hasBuiltin
            ? [
                { value: 'keep', label: 'العودة للنسخة المدمجة (حفظ البيانات)', variant: 'btn-primary' },
                { value: 'cancel', label: 'تراجع', variant: 'btn-secondary' },
              ]
            : [
                { value: 'keep', label: 'إزالة المنصة والاحتفاظ بالبيانات', variant: 'btn-gold' },
                { value: 'wipe', label: 'إزالة المنصة ومسح بياناتها نهائياً', variant: 'btn-danger' },
                { value: 'cancel', label: 'تراجع', variant: 'btn-secondary' },
              ],
        });
        if (choice === 'keep' || choice === 'wipe') {
          await removeImportedPlatform(pid, choice === 'wipe');
          Manasat.UI.toast('تم تحديث قائمة المنصات بنجاح.', 'info');
        }
      }
    });

    document.getElementById('shelf-settings-btn')?.addEventListener('click', () => {
      openSurface('settings');
    });

    // زر الرفع الإجباري الشامل إلى GitHub مباشرة من الرف الجانبي
    document.getElementById('shelf-force-sync-btn')?.addEventListener('click', () => {
      runForcedCloudSync();
    });

    // فتح مركز النسخ والاستعادة الشاملة من الرف الجانبي
    document.getElementById('shelf-backup-center-btn')?.addEventListener('click', openBackupCenter);
    document.getElementById('bc-close-btn')?.addEventListener('click', () => closeBackupCenter());
    document.getElementById('backup-center-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'backup-center-modal') closeBackupCenter();
    });
    document.getElementById('bc-open-gh-settings-btn')?.addEventListener('click', () => {
      closeBackupCenter({ forNavigation: true });
      openSurface('settings');
    });
    document.getElementById('bc-force-push-btn')?.addEventListener('click', () => {
      runForcedCloudSync();
    });
    document.getElementById('bc-cloud-pull-btn')?.addEventListener('click', () => {
      runCloudRestoreInteractive();
    });
    document.getElementById('bc-export-json-btn')?.addEventListener('click', async () => {
      try {
        flushActiveDrafts();
        const file = await Manasat.Storage.exportBackupJSON('');
        triggerDownloadFile(file.filename, file.content);
        Manasat.UI.toast(
          `✓ تم تصدير النسخة الشاملة (${file.sizeKB}) — ${formatInventorySummaryLine(file.inventory)}`,
          'success',
          4800
        );
      } catch (err) {
        Manasat.UI.toast('تعذّر التصدير: ' + err.message, 'danger');
      }
    });
    document.getElementById('bc-export-enc-btn')?.addEventListener('click', async () => {
      const secret = await Manasat.UI.showModal({
        title: 'تشفير النسخة الاحتياطية الشاملة (AES-256)',
        message: 'أدخل عبارة سرية لحماية ملف النسخة الشاملة لجميع المنصات والإضافات:',
        confirmText: 'تشفير وتنزيل',
        inputPlaceholder: 'عبارة التشفير السرية...',
        inputType: 'password',
      });
      if (!secret) return;
      try {
        flushActiveDrafts();
        const file = await Manasat.Storage.exportBackupJSON(secret);
        triggerDownloadFile(file.filename, file.content);
        Manasat.UI.toast(`✓ تم تنزيل النسخة المشفّرة الشاملة (${file.sizeKB}) بنجاح.`, 'success', 4500);
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger');
      }
    });

    const bcFileInput = document.getElementById('bc-import-file-input');
    document.getElementById('bc-import-file-btn')?.addEventListener('click', () => bcFileInput?.click());
    bcFileInput?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      ev.target.value = '';
      try {
        await applyInteractiveBackupRestore(text, `الملف «${file.name}»`);
      } catch (err) {
        Manasat.UI.toast(err.message || 'تعذّر قراءة ملف النسخة الاحتياطية.', 'danger', 4500);
      }
    });

    document.getElementById('shelf-full-pdf-btn')?.addEventListener('click', () => {
      openPdfStudio({ range: 'all' });
    });

    document.getElementById('ins-full-pdf-btn')?.addEventListener('click', () => {
      openPdfStudio({ range: insightsRange || 'all' });
    });

    document.getElementById('ins-older-hint-btn')?.addEventListener('click', () => {
      insightsRange = 'all';
      renderInsightsView();
    });

    document.querySelectorAll('[data-digest-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        insightsDigestTab = btn.dataset.digestTab || 'monthly';
        renderInsightsView();
      });
    });

    // أحداث استوديو تصدير PDF
    document.getElementById('pdfs-close-btn')?.addEventListener('click', () => closePdfStudio());
    document.getElementById('pdfs-cancel-btn')?.addEventListener('click', () => closePdfStudio());
    document.getElementById('pdf-studio-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'pdf-studio-modal') closePdfStudio();
      const stBtn = e.target.closest('[data-pdfs-style]');
      if (stBtn) {
        pdfStudioState.style = stBtn.dataset.pdfsStyle;
        renderPdfStudioUI();
        return;
      }
      const mdBtn = e.target.closest('[data-pdfs-mode]');
      if (mdBtn) {
        pdfStudioState.mode = mdBtn.dataset.pdfsMode;
        renderPdfStudioUI();
        return;
      }
      const rgBtn = e.target.closest('[data-pdfs-range]');
      if (rgBtn) {
        pdfStudioState.range = rgBtn.dataset.pdfsRange;
        renderPdfStudioUI();
        return;
      }
      const plBtn = e.target.closest('[data-pdfs-plat]');
      if (plBtn) {
        const pid = plBtn.dataset.pdfsPlat;
        const set = new Set(pdfStudioState.platforms || []);
        if (set.has(pid)) {
          if (set.size > 1) set.delete(pid);
          else Manasat.UI.toast('يجب اختيار منصة واحدة على الأقل.', 'warning', 1800);
        } else {
          set.add(pid);
        }
        pdfStudioState.platforms = Array.from(set);
        renderPdfStudioUI();
      }
    });

    document.getElementById('pdfs-select-all-btn')?.addEventListener('click', () => {
      pdfStudioState.platforms = getVisiblePlatforms().map((p) => p.id);
      renderPdfStudioUI();
    });

    document.getElementById('pdfs-generate-btn')?.addEventListener('click', () => {
      flushActiveDrafts();
      const mode = pdfStudioState.mode;
      const isCustom = mode === 'custom';
      const opts = {
        style: pdfStudioState.style,
        mode,
        range: pdfStudioState.range,
        platforms: pdfStudioState.platforms,
        includeStats: isCustom ? Boolean(document.getElementById('pdfs-opt-stats')?.checked) : true,
        includeFullText: isCustom ? Boolean(document.getElementById('pdfs-opt-fulltext')?.checked) : (mode === 'full'),
        includeTasksAndCovenants: isCustom ? Boolean(document.getElementById('pdfs-opt-tasks')?.checked) : true,
        includeDailyLogs: isCustom ? Boolean(document.getElementById('pdfs-opt-logs')?.checked) : (mode === 'full'),
        hideSensitive: isCustom ? Boolean(document.getElementById('pdfs-opt-hide-sens')?.checked) : false,
      };
      closePdfStudio();
      Manasat.PdfExport.generateReport(opts);
    });

    const fileInput = document.getElementById('plugin-file-input');
    document.getElementById('plugin-import-file-btn')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      ev.target.value = '';
      try {
        const res = await importPlatformCode(text, file.name);
        Manasat.UI.toast(
          res.isUpgrade
            ? `✓ تم تحديث «${res.plugin.name}» (v${res.plugin.version}) بنجاح مع حفظ كل بياناتك.`
            : `✓ تم استيراد «${res.plugin.name}» بنجاح وأُضيفت للرف الجانبي!`,
          'success',
          4000
        );
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger', 4800);
      }
    });

    document.getElementById('plugin-import-paste-btn')?.addEventListener('click', async () => {
      const area = document.getElementById('plugin-paste-code');
      const code = area ? area.value.trim() : '';
      if (!code) {
        Manasat.UI.toast('الصق كود المنصة (.platform.js) أولاً.', 'warning');
        return;
      }
      try {
        const res = await importPlatformCode(code, 'pasted.platform.js');
        if (area) area.value = '';
        Manasat.UI.toast(
          res.isUpgrade
            ? `✓ تم تحديث «${res.plugin.name}» (v${res.plugin.version}) بنجاح.`
            : `✓ تم استيراد «${res.plugin.name}» وإضافتها للرف الجانبي!`,
          'success',
          4000
        );
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger', 4800);
      }
    });
  }

  function init() {
    initialized = true;

    while (prebootQueue.length > 0) {
      const item = prebootQueue.shift();
      try {
        register(item.plugin, item.meta);
      } catch (err) {
        console.warn('Preboot plugin register failed:', err);
      }
    }

    loadStoredPluginsOnBoot();
    bindShellEvents();

    const initial = getDefaultHomePlatformId();
    surfaceStack = [initial];
    activateSurfaceDOM(initial);
    refreshPdfScopeSelect();
  }

  function onThemeChanged() {
    if (!RESERVED_IDS.has(activeSurface)) {
      applyPlatformAccent(activeRegistry.get(activeSurface));
    }
  }

  function resetImportedRegistry() {
    if (!RESERVED_IDS.has(activeSurface) && !builtinRegistry.has(activeSurface)) {
      openSurface(getDefaultHomePlatformId());
    }
    Array.from(activeRegistry.keys()).forEach((id) => {
      if (builtinRegistry.has(id)) {
        activeRegistry.set(id, builtinRegistry.get(id));
      } else {
        activeRegistry.delete(id);
        document.getElementById(`platform-style-${id}`)?.remove();
      }
    });
    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();
    if (activeSurface === 'insights') renderInsightsView();
  }

  function reloadImportedPlugins() {
    // 1. إعادة تعيين السجل النشط إلى المنصات المدمجة وإزالة أي منصة مستوردة محذوفة
    Array.from(activeRegistry.keys()).forEach((id) => {
      if (builtinRegistry.has(id)) {
        activeRegistry.set(id, builtinRegistry.get(id));
      } else {
        activeRegistry.delete(id);
        document.getElementById(`platform-style-${id}`)?.remove();
      }
    });
    // 2. إعادة تحميل كل المنصات المستوردة/المحدّثة من النسخة المستعادة
    loadStoredPluginsOnBoot();

    // 3. إعادة تركيب المنصة النشطة أو الانتقال الآمن لو حُذفت أو أُخفيت
    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    if (!RESERVED_IDS.has(activeSurface)) {
      if (!activeRegistry.has(activeSurface) || hiddenSet.has(activeSurface)) {
        openSurface(getDefaultHomePlatformId());
      } else {
        mountPlugin(activeSurface);
      }
    }

    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();
    if (activeSurface === 'insights') renderInsightsView();
  }

  global.ManasatCore = {
    register: (plugin) => register(plugin, { origin: 'builtin' }),
    init,
    openShelf,
    closeShelf,
    openGlobalSearch,
    closeGlobalSearch,
    openTagExplorer,
    closeTagExplorer,
    openBackupCenter,
    closeBackupCenter,
    openPdfStudio,
    closePdfStudio,
    getBalanceRadarSnapshot,
    openDayXRay,
    flushActiveDrafts,
    runForcedCloudSync,
    runCloudRestoreInteractive,
    applyInteractiveBackupRestore,
    isShelfOpen: () => shelfOpen,
    isSearchOpen: () => searchOpen,
    isTagExplorerOpen: () => tagExplorerOpen,
    isBackupCenterOpen: () => backupCenterOpen,
    openSurface,
    getActiveSurface: () => activeSurface,
    hasActiveSubpage: () => pluginSubpageStack.length > 0,
    handleBack,
    canHandleIntent,
    sendIntent,
    queryPlatform,
    openLinkRef,
    getPlatformMeta,
    importPlatformCode,
    refreshActivePlatform,
    renderSideShelf,
    renderQuickSwitcher,
    renderTodayPulse,
    renderInsightsView,
    collectAllPlatformTelemetry,
    collectDailySignals,
    collectPdfSections,
    refreshPdfScopeSelect,
    onThemeChanged,
    reloadImportedPlugins,
    resetImportedRegistry,
  };
})(window);
