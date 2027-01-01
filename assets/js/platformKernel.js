/**
 * platformKernel.js — النواة العصبية الموحّدة لتطبيق «المراجعة» (ManasatCore v6.0)
 * - معمارية متماثلة 100%: جميع المنصات الأربع ملفات مستقلة في platforms/
 * - بروتوكولات Synapse: Intents + Query + Signals + Bidirectional Links
 * - مرصد القيادة بـ 3 تبويبات منظّمة + تشريح اليوم 360° + مستكشف الهاشتاجات
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const SHELL_SURFACES = new Set(['insights', 'plugins', 'settings', 'day-xray']);
  const LAST_SURFACE_KEY = 'manasat_last_surface_v6';

  const builtinRegistry = new Map();
  const activeRegistry = new Map();
  const prebootQueue = [];

  let surfaceStack = [];
  let activeSurface = '';
  let mountedPluginId = null;
  let pluginSubpageStack = [];
  let shelfOpen = false;
  let shelfHasHistoryEntry = false;
  let searchOpen = false;
  let searchHasHistoryEntry = false;
  let tagExplorerOpen = false;
  let tagExplorerHasHistoryEntry = false;
  let activeTagExplorerTag = '';
  let cachedTagResults = [];

  let activeXRayDate = '';
  let cachedXRayTimeline = [];

  let pluginBottomNavCallback = null;
  let pluginFabCallback = null;

  let obsTab = 'overview';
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
    fab.innerHTML = `<span style="font-size:1.1rem;line-height:1;">${escapeHTML(opts.icon || '+')}</span><span>${escapeHTML(opts.label || 'إضافة')}</span>`;
    fab.setAttribute('aria-label', opts.label || 'إضافة');
    fab.classList.remove('hidden');
  }

  function clearPluginChrome() {
    setPluginBottomNav(null);
    setPluginFab(null);
  }

  function canHandleIntent(targetId, action) {
    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    if (hiddenSet.has(targetId)) return false;
    const plugin = activeRegistry.get(targetId);
    if (!plugin || typeof plugin.handleIntent !== 'function') return false;
    if (Array.isArray(plugin.supportedIntents)) return plugin.supportedIntents.includes(action);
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
        plugin.openSearchResult(createScopedCore(ref.platformId), { type: ref.type, id: ref.id, date: ref.date });
      }
    }, 35);
  }

  function getPlatformMeta(platformId) {
    const p = activeRegistry.get(platformId);
    return p
      ? { id: p.id, name: p.name, icon: p.icon || '✨', accent: p.accent || '#1E5647' }
      : { id: platformId, name: platformId, icon: '🔗', accent: '#6B7280' };
  }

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
          if (intentObj && intentObj.action) sendIntent(id, intentObj.action, intentObj.payload || {});
          else openSurface(id);
        },
        openTagExplorer(tag) {
          openTagExplorer(tag);
        },
        renderTodayPulseInto(el) {
          if (el) el.innerHTML = buildTodayPulseHTML();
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
            const other = lk.from.platformId === platformId && lk.from.id === itemId ? lk.to : lk.from;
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

  function validatePlugin(plugin) {
    if (!plugin || typeof plugin !== 'object') throw new Error('كود المنصة لم يُرجع كائن منصة صالح.');
    const id = String(plugin.id || '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,32}$/.test(id)) throw new Error('معرّف المنصة (id) غير صالح.');
    if (SHELL_SURFACES.has(id)) throw new Error(`المعرّف «${id}» محجوز للنواة.`);
    if (!plugin.name || !String(plugin.name).trim()) throw new Error('يجب وجود اسم للمنصة.');
    if (typeof plugin.mount !== 'function') throw new Error('يجب وجود دالة mount.');
    return {
      ...plugin,
      id,
      name: String(plugin.name).trim(),
      subtitle: String(plugin.subtitle || '').trim(),
      icon: String(plugin.icon || '✨'),
      version: String(plugin.version || '1.0.0'),
    };
  }

  function register(plugin, meta = { origin: 'builtin' }) {
    if (!initialized && meta.origin === 'builtin') {
      prebootQueue.push({ plugin, meta });
      return;
    }
    const valid = validatePlugin(plugin);
    const record = {
      ...valid,
      _origin: meta.origin || 'builtin',
      _filename: meta.filename || `${valid.id}.platform.js`,
      _installedAt: meta.installedAt || null,
    };

    if (meta.origin === 'builtin') {
      builtinRegistry.set(valid.id, record);
      const existing = activeRegistry.get(valid.id);
      if (!existing || existing._origin === 'builtin') activeRegistry.set(valid.id, record);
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
      register(pluginObj) { captured = pluginObj; },
      registerBuiltin(pluginObj) { captured = pluginObj; },
    };
    try {
      const fn = new Function('ManasatCore', 'window', `"use strict";\n${code}`);
      const fakeWin = Object.create(global);
      Object.defineProperty(fakeWin, 'ManasatCore', { value: captureCore, configurable: true, writable: true });
      const ret = fn(captureCore, fakeWin);
      if (!captured && ret && typeof ret === 'object' && ret.id) captured = ret;
    } catch (err) {
      throw new Error(`خطأ برمجي داخل كود المنصة: ${err.message}`);
    }
    if (!captured) throw new Error('لم يقم الملف بتسجيل المنصة عبر ManasatCore.register(plugin).');
    return validatePlugin(captured);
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

    register(plugin, { origin: 'imported', filename: filename || `${plugin.id}.platform.js`, installedAt: now });
    if (wasActive) mountPlugin(plugin.id);

    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();
    return { plugin, isUpgrade };
  }

  async function removeImportedPlatform(platformId, wipeData = false) {
    const fallback = getDefaultHomePlatformId(platformId);
    if (activeSurface === platformId) openSurface(fallback);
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
    const visible = getVisiblePlatforms();
    const hidden = Manasat.Storage.getHiddenPlatforms();
    const isNowHidden = !hidden.includes(platformId);
    if (isNowHidden && visible.length <= 1) {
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

  function getVisiblePlatforms() {
    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    return Array.from(activeRegistry.values()).filter((p) => !hiddenSet.has(p.id));
  }

  function getDefaultHomePlatformId(excludeId = null) {
    const visible = getVisiblePlatforms().filter((p) => p.id !== excludeId);
    return visible.length > 0 ? visible[0].id : 'insights';
  }

  function applyPlatformAccent(plugin) {
    const rootStyle = document.documentElement.style;
    const isDarkLike =
      document.documentElement.getAttribute('data-theme') === 'dark' ||
      document.documentElement.getAttribute('data-theme') === 'amoled';

    if (plugin && plugin.accent) {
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
      `<button type="button" class="qs-pill ${insightsActive ? 'active' : ''}" style="--item-accent:#9E7432;" data-shelf-open="insights">المرصد</button>`,
      ...visible.map((p) => {
        const badge = getSafeBadge(p);
        const accent = p.accent || '#1E5647';
        return `<button type="button" class="qs-pill ${activeSurface === p.id ? 'active' : ''}" style="--item-accent:${escapeHTML(accent)};" data-shelf-open="${escapeHTML(p.id)}">${escapeHTML(p.name)}${badge ? ` <span class="qs-pill-badge">${escapeHTML(badge)}</span>` : ''}</button>`;
      }),
    ];
    scroll.innerHTML = items.join('');
  }

  function updateHeaderBrand() {
    const titleEl = document.getElementById('shell-brand-title');
    const dotEl = document.getElementById('shell-brand-dot');

    if (activeSurface === 'insights') {
      if (titleEl) titleEl.textContent = 'المرصد';
      if (dotEl) dotEl.style.background = '#9A6F2B';
    } else if (activeSurface === 'day-xray') {
      if (titleEl) titleEl.textContent = 'تفاصيل اليوم';
      if (dotEl) dotEl.style.background = '#9A6F2B';
    } else if (activeSurface === 'plugins') {
      if (titleEl) titleEl.textContent = 'إدارة المنصات';
      if (dotEl) dotEl.style.background = 'var(--text-muted)';
    } else if (activeSurface === 'settings') {
      if (titleEl) titleEl.textContent = 'الإعدادات';
      if (dotEl) dotEl.style.background = 'var(--text-muted)';
    } else {
      const plugin = activeRegistry.get(activeSurface);
      if (plugin) {
        if (titleEl) titleEl.textContent = plugin.name;
        if (dotEl) dotEl.style.background = plugin.accent || 'var(--accent-primary)';
      }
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
          <h3 style="color:var(--status-danger);margin-bottom:0.4rem;">تعذّر تشغيل «${escapeHTML(plugin.name)}»</h3>
          <p class="text-sm text-secondary">${escapeHTML(err.message)}</p>
          <button type="button" class="btn btn-secondary" id="plugin-crash-back-btn">العودة للمرصد</button>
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

    const isPluginSurface = !SHELL_SURFACES.has(surfaceId);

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
      try {
        global.localStorage.setItem(LAST_SURFACE_KEY, surfaceId);
      } catch (_) {}
      mountPlugin(surfaceId);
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
      (tagExplorerOpen && tagExplorerHasHistoryEntry);

    if (shelfOpen) closeShelf({ forNavigation: true });
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });

    const hadPluginSubpages = pluginSubpageStack.length > 0;
    const surfaceChanged = activeSurface !== surfaceId;

    if (surfaceChanged) {
      unmountActivePlugin();
      if (!opts.fromPopstate) {
        if (surfaceStack[surfaceStack.length - 1] !== surfaceId) {
          surfaceStack.push(surfaceId);
          if (surfaceStack.length > 16) surfaceStack = surfaceStack.slice(-16);
        }
        if (cameFromOverlay || hadPluginSubpages) Manasat.UI?.replaceShellHistory?.(`surface:${surfaceId}`);
        else Manasat.UI?.pushShellHistory?.(`surface:${surfaceId}`);
      }
    } else if (cameFromOverlay && !opts.fromPopstate) {
      if (opts.keepOverlayHistoryForFollowup) Manasat.UI?.replaceShellHistory?.(`surface:${surfaceId}`);
      else Manasat.UI?.popShellHistorySilent?.();
    }

    activateSurfaceDOM(surfaceId);
  }

  function refreshActivePlatform() {
    if (mountedPluginId && activeRegistry.has(mountedPluginId)) mountPlugin(mountedPluginId);
    else if (activeSurface === 'insights') renderInsightsView();
    else if (activeSurface === 'settings') Manasat.UI.populateSettingsView();
  }

  function openShelf() {
    if (shelfOpen) return;
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });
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
    if (!fromPopstate && !forNavigation && hadHistory) Manasat.UI?.popShellHistorySilent?.();
  }

  function getSafeBadge(plugin) {
    try {
      if (typeof plugin.getBadge === 'function') {
        const val = plugin.getBadge(createScopedCore(plugin.id));
        if (val !== null && val !== undefined && String(val).trim() !== '' && val !== 0 && val !== '0') return String(val);
      }
    } catch (_) {}
    return '';
  }

  function buildTodayPulseHTML() {
    const todayYMD = toLocalYMD();
    return getVisiblePlatforms()
      .map((p) => {
        let done = false;
        let label = p.name;
        try {
          if (typeof p.getTodayPulse === 'function') {
            const res = p.getTodayPulse(createScopedCore(p.id), todayYMD);
            if (res && typeof res === 'object') {
              done = Boolean(res.done);
              label = res.label || p.name;
            }
          }
        } catch (_) {}
        return `<button type="button" class="pulse-chip ${done ? 'is-done' : ''}" data-shelf-open="${escapeHTML(p.id)}">
          <span class="status-dot" style="background:${done ? escapeHTML(p.accent || 'var(--accent-primary)') : 'var(--border-strong)'};"></span>
          <span>${escapeHTML(label)}</span>
        </button>`;
      })
      .join('');
  }

  function renderTodayPulse() {
    const html = buildTodayPulseHTML();
    const shelfEl = document.getElementById('shelf-today-pulse');
    if (shelfEl) shelfEl.innerHTML = html;
  }

  function renderSideShelf() {
    const listEl = document.getElementById('shelf-platforms-list');
    const insightsBtn = document.getElementById('shelf-insights-btn');
    const pluginsBtn = document.getElementById('shelf-plugins-btn');
    const settingsBtn = document.getElementById('shelf-settings-btn');
    const countBadge = document.getElementById('shelf-platforms-count');

    if (insightsBtn) insightsBtn.classList.toggle('active', activeSurface === 'insights' || activeSurface === 'day-xray');
    if (pluginsBtn) pluginsBtn.classList.toggle('active', activeSurface === 'plugins');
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
          <button type="button" class="shelf-item ${isActive ? 'active' : ''}" data-shelf-open="${escapeHTML(p.id)}">
            <span class="shelf-dot" style="--item-accent:${escapeHTML(dotColor)};"></span>
            <span class="shelf-item-body"><span class="shelf-item-title">${escapeHTML(p.name)}</span></span>
            ${badge ? `<span class="shelf-item-badge">${escapeHTML(badge)}</span>` : ''}
          </button>`;
      })
      .join('');
  }

  function refreshPdfScopeSelect() {
    const sel = document.getElementById('pdf-scope-select');
    if (!sel) return;
    const prev = sel.value || 'all';
    const visible = getVisiblePlatforms();
    sel.innerHTML = [
      '<option value="all">التقرير الشامل (جميع المنصات)</option>',
      ...visible.map((p) => `<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)} فقط</option>`),
    ].join('');
    if (Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
  }

  function openGlobalSearch() {
    if (searchOpen) return;
    if (shelfOpen) closeShelf({ forNavigation: true });
    if (tagExplorerOpen) closeTagExplorer({ forNavigation: true });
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
    if (!fromPopstate && !forNavigation && hadHistory) Manasat.UI?.popShellHistorySilent?.();
  }

  let cachedGlobalResults = [];

  function runGlobalSearch(rawQuery) {
    const norm = Manasat.Hashtags.normalizeArabic(rawQuery);
    const results = [];
    getVisiblePlatforms().forEach((plugin) => {
      if (typeof plugin.search !== 'function') return;
      try {
        (plugin.search(createScopedCore(plugin.id), norm, rawQuery) || []).forEach((item) => {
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
      if (countEl) countEl.textContent = 'ابحث بكلمة أو هاشتاج عبر جميع المنصات';
      listEl.innerHTML = '';
      return;
    }

    cachedGlobalResults = runGlobalSearch(trimmed);
    if (countEl) countEl.textContent = `${cachedGlobalResults.length} نتيجة`;
    if (cachedGlobalResults.length === 0) {
      listEl.innerHTML = `<div class="empty-state" style="padding:1.4rem 1rem;"><p class="text-sm text-secondary" style="margin:0;">لا توجد نتائج لـ «${escapeHTML(trimmed)}».</p></div>`;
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
      if (typeof plugin.openSearchResult === 'function') plugin.openSearchResult(createScopedCore(item.platformId), item);
    }, 35);
  }

  function openTagExplorer(tag = '') {
    if (shelfOpen) closeShelf({ forNavigation: true });
    if (searchOpen) closeGlobalSearch({ forNavigation: true });
    activeTagExplorerTag = Manasat.Hashtags.cleanTagLabel(tag);
    if (!tagExplorerOpen) {
      tagExplorerOpen = true;
      tagExplorerHasHistoryEntry = true;
      Manasat.UI?.pushShellHistory?.('tag-explorer');
    }
    document.getElementById('tag-explorer-modal')?.classList.remove('hidden');
    renderTagExplorerModal();
  }

  function closeTagExplorer({ fromPopstate = false, forNavigation = false } = {}) {
    if (!tagExplorerOpen) return;
    tagExplorerOpen = false;
    const hadHistory = tagExplorerHasHistoryEntry;
    tagExplorerHasHistoryEntry = false;
    document.getElementById('tag-explorer-modal')?.classList.add('hidden');
    if (!fromPopstate && !forNavigation && hadHistory) Manasat.UI?.popShellHistorySilent?.();
  }

  function renderTagExplorerModal() {
    const titleEl = document.getElementById('tag-explorer-title');
    const chipsEl = document.getElementById('tag-explorer-chips');
    const resEl = document.getElementById('tag-explorer-results');
    if (!resEl) return;

    const gravity = computeHashtagGravity(collectDailySignals(null));
    if (chipsEl) {
      chipsEl.innerHTML =
        gravity.allTags
          .slice(0, 24)
          .map((t) => {
            const isAct = activeTagExplorerTag && Manasat.Hashtags.normalizeArabic(activeTagExplorerTag) === t.key;
            return `<button type="button" class="hashtag-chip ${isAct ? 'active' : ''}" data-te-pick="${escapeHTML(t.label)}">#${escapeHTML(t.label)} (${t.totalCount})</button>`;
          })
          .join('') || '<span class="text-xs text-muted">لا توجد هاشتاجات بعد.</span>';
    }

    if (!activeTagExplorerTag) {
      if (titleEl) titleEl.textContent = 'الهاشتاجات عبر المنصات';
      cachedTagResults = [];
      resEl.innerHTML = '<p class="text-xs text-muted" style="text-align:center;padding:1rem;">اختر هاشتاجاً لعرض كل سجلاته عبر منصاتك.</p>';
      return;
    }

    if (titleEl) titleEl.textContent = `#${activeTagExplorerTag}`;
    cachedTagResults = runGlobalSearch(activeTagExplorerTag);
    if (cachedTagResults.length === 0) {
      resEl.innerHTML = `<p class="text-xs text-muted" style="text-align:center;padding:1rem;">لا توجد سجلات لـ #${escapeHTML(activeTagExplorerTag)}.</p>`;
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

  function collectDailySignals(rangeDays = null) {
    const todayYMD = toLocalYMD();
    const fromYMD = rangeDays ? shiftYMD(todayYMD, -(Number(rangeDays) - 1)) : '1970-01-01';
    const dayMap = new Map();
    const ensureDay = (ymd) => {
      if (!dayMap.has(ymd)) {
        dayMap.set(ymd, { ymd, focusMin: 0, leakMin: 0, frictionCount: 0, gratitudeCount: 0, clarityCount: 0, hashtags: [], timeline: [] });
      }
      return dayMap.get(ymd);
    };

    getVisiblePlatforms().forEach((plugin) => {
      if (typeof plugin.getDailySignals !== 'function') return;
      try {
        const signals = plugin.getDailySignals(createScopedCore(plugin.id), fromYMD, todayYMD);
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
              if (label) dst.hashtags.push({ tag: label, kind, minutes, platformId: plugin.id });
            });
          }

          if (Array.isArray(src.timeline)) {
            src.timeline.forEach((ev) => {
              dst.timeline.push({ ...ev, platformId: plugin.id, platformName: plugin.name, platformIcon: plugin.icon || '✨', accent: plugin.accent || '#1E5647' });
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
          map.set(key, { key, label: clean, totalCount: 0, workMin: 0, workCount: 0, wasteMin: 0, wasteCount: 0, frictionCount: 0, positiveCount: 0, platforms: new Set() });
        }
        const rec = map.get(key);
        rec.totalCount += 1;
        rec.platforms.add(h.platformId);
        if (h.kind === 'work') { rec.workMin += Number(h.minutes || 0); rec.workCount += 1; rec.positiveCount += 1; }
        else if (h.kind === 'waste') { rec.wasteMin += Number(h.minutes || 0); rec.wasteCount += 1; }
        else if (h.kind === 'friction') { rec.frictionCount += 1; }
        else if (h.kind === 'gratitude' || h.kind === 'clarity') { rec.positiveCount += 1; }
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

    const day = collectDailySignals(null).get(ymd) || { ymd, focusMin: 0, leakMin: 0, frictionCount: 0, gratitudeCount: 0, clarityCount: 0, hashtags: [], timeline: [] };

    if (kpisEl) {
      kpisEl.innerHTML = `
        <div class="kpi-cell"><span class="kpi-cell-val accent">${formatMinutesShort(day.focusMin)}</span><span class="kpi-cell-lbl">وقت مُثمر</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val danger">${formatMinutesShort(day.leakMin)}</span><span class="kpi-cell-lbl">وقت ضائع</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val">${day.frictionCount}</span><span class="kpi-cell-lbl">الوقفات</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val gold">${day.gratitudeCount} / ${day.clarityCount}</span><span class="kpi-cell-lbl">شكر / بصيرة</span></div>
      `;
    }

    if (tagsEl) {
      const uniq = Manasat.Hashtags.deduplicateTags(day.hashtags.map((h) => h.tag));
      tagsEl.innerHTML = uniq.map((t) => `<button type="button" class="hashtag-chip" data-open-tag-explorer="${escapeHTML(t)}">#${escapeHTML(t)}</button>`).join('');
    }

    cachedXRayTimeline = [...day.timeline].sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
    if (timelineEl) {
      timelineEl.innerHTML = cachedXRayTimeline.length === 0
        ? `<div class="empty-state" style="padding:1.8rem 1rem;"><p class="text-sm text-muted" style="margin:0;">لا توجد قيود مسجّلة في ${escapeHTML(ymd)}.</p></div>`
        : cachedXRayTimeline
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

  function renderFourAxisRadar(reports, dayMap, rangeDays) {
    const box = document.getElementById('ins-radar-body');
    if (!box) return;

    const span = rangeDays ? Math.max(7, Number(rangeDays)) : 30;
    const findRep = (id) => reports.find((r) => r.id === id);

    let focusMin = 0, leakMin = 0, gratitudeTotal = 0, clarityTotal = 0;
    dayMap.forEach((d) => {
      focusMin += d.focusMin;
      leakMin += d.leakMin;
      gratitudeTotal += d.gratitudeCount;
      clarityTotal += d.clarityCount;
    });

    const g27Data = Manasat.Storage.getPlatformData('goals2027', { goals: [], dailyTargetMinutes: 90 });
    const targetTotal = Math.max(60, Number(g27Data.dailyTargetMinutes || 90) * Math.min(span, 30) * 0.5);
    const focusRatio = focusMin + leakMin > 0 ? focusMin / (focusMin + leakMin) : 0;
    const goalsScore = focusMin === 0 && (g27Data.goals || []).length > 0
      ? 20
      : Math.min(100, Math.round(Math.min(1, focusMin / targetTotal) * 70 + focusRatio * 30));

    const allDh = Manasat.Storage.getEntries();
    const dhSummary = Manasat.Analytics.computeSummary(allDh, Manasat.Storage.getSessions(), Manasat.Storage.getCovenants(), allDh);
    const purityScore = allDh.length === 0 ? 50 : Math.min(100, Math.round(Math.min(1, dhSummary.steadfastDays / 14) * 55 + (dhSummary.reviewRate / 100) * 45));
    const shukrScore = Math.min(100, Math.round((gratitudeTotal / Math.max(4, Math.round(Math.min(span, 30) * 0.5))) * 100));
    const basiraScore = Math.min(100, Math.round((clarityTotal / Math.max(3, Math.round(Math.min(span, 30) * 0.25))) * 100));

    const axes = [
      { id: 'goals2027', label: 'الإنجاز', score: goalsScore, accent: '#0F6B7A', detail: `مُثمر ${formatMinutesShort(focusMin)} · نقاء ${Math.round(focusRatio * 100)}%` },
      { id: 'dhunub', label: 'الثبات', score: purityScore, accent: '#1E5647', detail: `${dhSummary.steadfastDays} يوم ثبات · مراجعة ${dhSummary.reviewRate}%` },
      { id: 'shukr', label: 'الامتنان', score: shukrScore, accent: '#9A6F2B', detail: `${gratitudeTotal} نعمة ولطف` },
      { id: 'basira', label: 'البصيرة', score: basiraScore, accent: '#3A5284', detail: `${clarityTotal} تجربة وكبسولة` },
    ].filter((ax) => findRep(ax.id));

    const cx = 115, cy = 115, maxR = 76;
    const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    const pt = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    const gridPolys = [0.25, 0.5, 0.75, 1].map((f) => `<polygon class="radar-grid-poly" points="${angles.map((a) => pt(maxR * f, a)).join(' ')}"></polygon>`).join('');
    const padded = [axes[0] || { label: 'الإنجاز', score: 0 }, axes[1] || { label: 'الثبات', score: 0 }, axes[2] || { label: 'الامتنان', score: 0 }, axes[3] || { label: 'البصيرة', score: 0 }];
    const dataPoints = padded.map((ax, i) => pt(maxR * Math.max(0.08, ax.score / 100), angles[i]));
    const dots = padded.map((ax, i) => {
      const r = maxR * Math.max(0.08, ax.score / 100);
      return `<circle class="radar-point" cx="${(cx + r * Math.cos(angles[i])).toFixed(1)}" cy="${(cy + r * Math.sin(angles[i])).toFixed(1)}" r="4"></circle>`;
    }).join('');

    box.innerHTML = `
      <div class="radar-layout">
        <div class="radar-svg-wrap">
          <svg class="radar-svg" viewBox="0 0 230 230" aria-label="رادار التوازن الرباعي">
            ${gridPolys}
            ${angles.map((a) => `<line class="radar-axis-line" x1="${cx}" y1="${cy}" x2="${(cx + maxR * Math.cos(a)).toFixed(1)}" y2="${(cy + maxR * Math.sin(a)).toFixed(1)}"></line>`).join('')}
            <polygon class="radar-data-poly" points="${dataPoints.join(' ')}"></polygon>
            ${dots}
            <text class="radar-label" x="${cx}" y="24" text-anchor="middle">${escapeHTML(padded[0].label)}</text>
            <text class="radar-label" x="210" y="${cy + 4}" text-anchor="middle">${escapeHTML(padded[1].label)}</text>
            <text class="radar-label" x="${cx}" y="214" text-anchor="middle">${escapeHTML(padded[2].label)}</text>
            <text class="radar-label" x="20" y="${cy + 4}" text-anchor="middle">${escapeHTML(padded[3].label)}</text>
          </svg>
        </div>
        <div class="radar-axes-list">
          ${axes.map((ax) => `
            <button type="button" class="radar-axis-item" data-shelf-open="${escapeHTML(ax.id)}">
              <div class="flex-between" style="width:100%;">
                <span class="flex-row" style="gap:0.4rem;font-weight:700;font-size:var(--text-sm);"><span class="status-dot" style="background:${escapeHTML(ax.accent)};"></span>${escapeHTML(ax.label)}</span>
                <strong style="font-family:var(--font-mono);color:${escapeHTML(ax.accent)};">${ax.score}%</strong>
              </div>
              <div class="bar-track" style="height:5px;width:100%;"><div class="bar-fill" style="width:${Math.max(4, ax.score)}%;background:${escapeHTML(ax.accent)};"></div></div>
              <span class="text-xs text-muted">${escapeHTML(ax.detail)}</span>
            </button>`).join('')}
        </div>
      </div>`;
  }

  function renderDeepCorrelationsAndGravity(reports, dayMap) {
    const corrEl = document.getElementById('ins-correlations-list');
    const gravEl = document.getElementById('ins-tag-gravity-body');
    const days = Array.from(dayMap.values());
    const crossInsights = [];

    const highLeakDays = days.filter((d) => d.leakMin >= 45);
    const lowLeakDays = days.filter((d) => d.focusMin > 0 && d.leakMin < 45);
    if (highLeakDays.length >= 2 && lowLeakDays.length >= 2) {
      const highRate = highLeakDays.reduce((s, d) => s + d.frictionCount, 0) / highLeakDays.length;
      const lowRate = lowLeakDays.reduce((s, d) => s + d.frictionCount, 0) / lowLeakDays.length;
      if (highRate > lowRate && highRate > 0) {
        const mult = lowRate > 0 ? `${(highRate / lowRate).toFixed(1)} ضعف` : 'بشكل ملحوظ';
        crossInsights.push(`في الأيام التي زاد فيها الضياع عن 45 دقيقة (${highLeakDays.length} يوم)، ارتفع معدل الوقفات ${mult}.`);
      }
    }

    const g27Target = Number(Manasat.Storage.getPlatformData('goals2027', { dailyTargetMinutes: 90 }).dailyTargetMinutes || 90);
    const wonDays = days.filter((d) => d.focusMin >= g27Target && d.focusMin >= d.leakMin);
    if (wonDays.length >= 2) {
      const cleanWon = wonDays.filter((d) => d.frictionCount === 0).length;
      crossInsights.push(`في ${Math.round((cleanWon / wonDays.length) * 100)}% من الأيام المنتصرة في 2027 (${cleanWon}/${wonDays.length})، مرّ اليوم بلا أي وقفة ذنب.`);
    }

    const reflectiveDays = days.filter((d) => d.gratitudeCount > 0 || d.clarityCount > 0);
    if (reflectiveDays.length >= 2) {
      const calmRef = reflectiveDays.filter((d) => d.frictionCount === 0).length;
      crossInsights.push(`في ${Math.round((calmRef / reflectiveDays.length) * 100)}% من الأيام التي قيّدت فيها نعمة أو بصيرة (${calmRef}/${reflectiveDays.length})، حافظت على ثبات كامل.`);
    }

    const gravity = computeHashtagGravity(dayMap);
    const dualCost = gravity.toxicTags.find((t) => t.wasteCount > 0 && t.frictionCount > 0);
    if (dualCost) {
      crossInsights.push(`#${dualCost.label} له تكلفة مزدوجة: ${formatMinutesShort(dualCost.wasteMin)} ضائعة في 2027 + ${dualCost.frictionCount} وقفة في الذنوب.`);
    }

    reports.forEach((r) => {
      if (r.insights[0] && crossInsights.length < 5) crossInsights.push(`${r.icon} ${r.name}: ${r.insights[0]}`);
    });
    if (crossInsights.length === 0) crossInsights.push('سجّل بانتظام عبر منصاتك ليبدأ محرك السبب والنتيجة بكشف الأنماط الخفية.');

    if (corrEl) corrEl.innerHTML = crossInsights.map((txt) => `<div class="insight-box">${escapeHTML(txt)}</div>`).join('');

    if (gravEl) {
      if (gravity.allTags.length === 0) {
        gravEl.innerHTML = '<p class="text-xs text-muted" style="margin:0;">أضف هاشتاجات في يومياتك ووقفاتك لتظهر جاذبيتها هنا.</p>';
      } else {
        const goldenHtml = gravity.goldenTags.map((t) => `
          <button type="button" class="tag-gravity-card is-golden" data-open-tag-explorer="${escapeHTML(t.label)}">
            <div><strong style="color:var(--status-success);">#${escapeHTML(t.label)}</strong><div class="text-xs text-muted">${t.workMin > 0 ? `${formatMinutesShort(t.workMin)} • ` : ''}${t.positiveCount} حضور</div></div>
            <span class="badge badge-repented">ذهبي</span>
          </button>`).join('');
        const toxicHtml = gravity.toxicTags.map((t) => `
          <button type="button" class="tag-gravity-card is-toxic" data-open-tag-explorer="${escapeHTML(t.label)}">
            <div><strong style="color:var(--status-danger);">#${escapeHTML(t.label)}</strong><div class="text-xs text-muted">${t.wasteMin > 0 ? `ضياع ${formatMinutesShort(t.wasteMin)}` : ''}${t.wasteMin > 0 && t.frictionCount > 0 ? ' • ' : ''}${t.frictionCount > 0 ? `${t.frictionCount} وقفة` : ''}</div></div>
            <span class="badge badge-pending">${t.wasteCount > 0 && t.frictionCount > 0 ? 'مزدوج' : 'تنبيه'}</span>
          </button>`).join('');
        gravEl.innerHTML = `<div class="grid grid-2"><div class="stack" style="gap:0.4rem;"><div class="text-xs" style="font-weight:700;color:var(--status-success);">الوسوم الذهبية</div>${goldenHtml || '<p class="text-xs text-muted" style="margin:0;">—</p>'}</div><div class="stack" style="gap:0.4rem;"><div class="text-xs" style="font-weight:700;color:var(--status-danger);">وسوم الاستنزاف</div>${toxicHtml || '<p class="text-xs text-muted" style="margin:0;">—</p>'}</div></div>`;
      }
    }
  }

  function computeHijriMonthlyDigest(monthOffset = digestMonthOffset) {
    const curMonth = Manasat.SessionTimer.getShiftedHijriMonthInfo(monthOffset);
    const prevMonth = Manasat.SessionTimer.getShiftedHijriMonthInfo(monthOffset - 1);
    const allEntries = Manasat.Storage.getEntries();
    const curDhunub = allEntries.filter((e) => Manasat.SessionTimer.getHijriMonthInfo(e.occurredAt || e.createdAt).key === curMonth.key);
    const prevDhunub = allEntries.filter((e) => Manasat.SessionTimer.getHijriMonthInfo(e.occurredAt || e.createdAt).key === prevMonth.key);
    const dhSummary = Manasat.Analytics.computeSummary(curDhunub, Manasat.Storage.getSessions(), Manasat.Storage.getCovenants(), allEntries);

    const activeDaySet = new Set(curDhunub.map((e) => toLocalYMD(e.occurredAt || e.createdAt)));
    const prevDaySet = new Set(prevDhunub.map((e) => toLocalYMD(e.occurredAt || e.createdAt)));
    const platformHighlights = [];

    getVisiblePlatforms().forEach((plugin) => {
      if (plugin.id === 'dhunub' || typeof plugin.getMonthlyHighlights !== 'function') return;
      try {
        const hl = plugin.getMonthlyHighlights(createScopedCore(plugin.id), curMonth.key, prevMonth.key);
        if (hl) {
          (hl.curDates || []).forEach((d) => activeDaySet.add(d));
          (hl.prevDates || []).forEach((d) => prevDaySet.add(d));
          platformHighlights.push({ id: plugin.id, name: plugin.name, icon: plugin.icon || '✨', accent: plugin.accent || '#9E7027', ...hl });
        }
      } catch (err) {
        console.warn(`Monthly highlights error in ${plugin.id}:`, err);
      }
    });

    let trendLabel = `لا توجد وقفات مسجّلة في ${curMonth.monthName}.`;
    if (prevDhunub.length > 0 || curDhunub.length > 0) {
      const diff = prevDhunub.length - curDhunub.length;
      if (diff > 0) trendLabel = `انخفضت الوقفات بمقدار ${diff} مقارنة بـ ${prevMonth.monthName} (${curDhunub.length} مقابل ${prevDhunub.length}).`;
      else if (diff < 0) trendLabel = `زيادة رصد بمقدار ${Math.abs(diff)} مقارنة بـ ${prevMonth.monthName} (${curDhunub.length} مقابل ${prevDhunub.length}).`;
      else trendLabel = `ثبات في المعدل مقارنة بـ ${prevMonth.monthName} (${curDhunub.length} وقفات).`;
    }

    lastMonthlyDigest = {
      curMonth, prevMonth, monthOffset,
      activeDays: activeDaySet.size, prevActiveDays: prevDaySet.size,
      dhunubCount: curDhunub.length, prevDhunubCount: prevDhunub.length,
      reviewRate: dhSummary.reviewRate,
      topCategory: dhSummary.categories[0] || null,
      topTrigger: dhSummary.triggers[0] || null,
      trendLabel, platformHighlights,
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
    if (titleEl) titleEl.textContent = `شهر ${d.curMonth.label}`;
    if (stepLbl) stepLbl.textContent = d.curMonth.monthName || d.curMonth.label;
    if (nextBtn) nextBtn.disabled = digestMonthOffset >= 0;

    const highlightsHtml = d.platformHighlights.map((ph) => {
      const itemsHtml = (ph.topItems || []).slice(0, 3).map((it) => `<li><strong>${escapeHTML(it.title)}</strong>${it.sub ? ` <span class="text-muted">(${escapeHTML(it.sub)})</span>` : ''}</li>`).join('');
      return `<div class="digest-subblock" style="border-inline-start:2px solid ${escapeHTML(ph.accent)};"><div style="font-weight:700;font-size:var(--text-xs);margin-bottom:0.2rem;">${escapeHTML(ph.icon)} ${escapeHTML(ph.name)} — ${escapeHTML(ph.summary || '')}</div>${itemsHtml ? `<ul class="digest-list">${itemsHtml}</ul>` : ''}</div>`;
    }).join('');

    box.innerHTML = `
      <div class="kpi-strip cols-3" style="margin-bottom:0.75rem;">
        <div class="kpi-cell"><span class="kpi-cell-val">${d.activeDays} يوم</span><span class="kpi-cell-lbl">الحضور</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val success">${d.reviewRate}%</span><span class="kpi-cell-lbl">المراجعة</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val" style="font-size:var(--text-xs);">${d.topCategory ? escapeHTML(d.topCategory.label) : '—'}</span><span class="kpi-cell-lbl">الأكثر مجاهدة</span></div>
      </div>
      <div class="insight-box" style="margin-bottom:0.65rem;">${escapeHTML(d.trendLabel)}</div>
      ${highlightsHtml}
    `;
  }

  function computeAnnualDigest(calMode = annualCalendarMode, yearOffset = annualYearOffset) {
    const now = new Date();
    const isHijri = calMode === 'hijri';
    const curYearNum = isHijri ? Manasat.SessionTimer.getHijriMonthInfo(now).yearNum + yearOffset : now.getFullYear() + yearOffset;
    const prevYearNum = curYearNum - 1;
    const yearLabel = isHijri ? `${curYearNum} هـ` : `${curYearNum} م`;
    const prevYearLabel = isHijri ? `${prevYearNum} هـ` : `${prevYearNum} م`;
    const monthNames = isHijri ? Manasat.SessionTimer.HIJRI_MONTH_NAMES : Manasat.SessionTimer.GREG_MONTH_NAMES;
    const getMonthInfo = (d) => isHijri ? Manasat.SessionTimer.getHijriMonthInfo(d) : Manasat.SessionTimer.getGregorianMonthInfo(d);

    const allEntries = Manasat.Storage.getEntries();
    const yearDhunub = [], prevYearDhunub = [];
    const monthlyBreakdown = monthNames.map((name, idx) => ({
      monthNum: idx + 1, name,
      byPlatform: { dhunub: 0, goals2027: 0, shukr: 0, basira: 0, other: 0 },
      dhunubCount: 0, otherCount: 0, activeDays: new Set(),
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
        if (slot) { slot.dhunubCount += 1; slot.byPlatform.dhunub += 1; if (ymd) slot.activeDays.add(ymd); }
      } else if (mi.yearNum === prevYearNum) {
        prevYearDhunub.push(e);
      }
    });

    const dhSummary = Manasat.Analytics.computeSummary(yearDhunub, Manasat.Storage.getSessions(), Manasat.Storage.getCovenants(), allEntries);
    let otherPlatformsTotal = 0;
    const platformHighlights = [];

    getVisiblePlatforms().forEach((plugin) => {
      if (plugin.id === 'dhunub' || typeof plugin.getYearlyHighlights !== 'function') return;
      const seriesKey = ['goals2027', 'shukr', 'basira'].includes(plugin.id) ? plugin.id : 'other';
      try {
        const yh = plugin.getYearlyHighlights(createScopedCore(plugin.id), calMode, curYearNum);
        if (yh) {
          otherPlatformsTotal += Number(yh.totalCount || 0);
          (yh.activityDates || []).forEach((dtVal) => {
            const mi = getMonthInfo(dtVal);
            if (mi.yearNum !== curYearNum) return;
            const ymd = toLocalYMD(dtVal);
            if (ymd) activeDaySet.add(ymd);
            const slot = monthlyBreakdown[mi.monthNum - 1];
            if (slot) { slot.otherCount += 1; slot.byPlatform[seriesKey] += 1; if (ymd) slot.activeDays.add(ymd); }
          });
          platformHighlights.push({ id: plugin.id, name: plugin.name, icon: plugin.icon || '✨', accent: plugin.accent || '#9E7027', ...yh });
        }
      } catch (err) {
        console.warn(`Yearly highlights error in ${plugin.id}:`, err);
      }
    });

    const cleanMonths = monthlyBreakdown.map((m) => ({
      monthNum: m.monthNum, name: m.name, byPlatform: m.byPlatform,
      dhunubCount: m.dhunubCount, otherCount: m.otherCount,
      total: m.dhunubCount + m.otherCount, activeDays: m.activeDays.size,
    }));
    const bestActiveMonth = [...cleanMonths].sort((a, b) => b.activeDays - a.activeDays || b.total - a.total)[0];
    let yearTrendLabel = `حصاد عام ${yearLabel}: ${activeDaySet.size} يوم حضور عبر منصاتك.`;
    if (prevYearDhunub.length > 0 && yearDhunub.length > 0 && prevYearDhunub.length > yearDhunub.length) {
      yearTrendLabel = `انخفضت الوقفات بمقدار ${prevYearDhunub.length - yearDhunub.length} عن عام ${prevYearLabel}.`;
    }

    lastAnnualDigest = {
      calMode, yearNum: curYearNum, yearLabel, prevYearLabel,
      activeDays: activeDaySet.size, dhunubCount: yearDhunub.length,
      prevDhunubCount: prevYearDhunub.length, otherPlatformsTotal,
      reviewRate: dhSummary.reviewRate, longestGapDays: dhSummary.longestGapDays,
      topCategory: dhSummary.categories[0] || null, topTrigger: dhSummary.triggers[0] || null,
      bestActiveMonth: bestActiveMonth && bestActiveMonth.total > 0 ? bestActiveMonth : null,
      months: cleanMonths, yearTrendLabel, platformHighlights,
    };
    return lastAnnualDigest;
  }

  function renderAnnualDigestCard() {
    const box = document.getElementById('ins-annual-digest-body');
    const titleEl = document.getElementById('ins-annual-digest-title');
    const stepLbl = document.getElementById('ins-year-step-label');
    const nextBtn = document.getElementById('ins-year-next-btn');
    if (!box) return;

    document.querySelectorAll('[data-annual-cal]').forEach((btn) => btn.classList.toggle('selected', btn.dataset.annualCal === annualCalendarMode));
    const d = computeAnnualDigest(annualCalendarMode, annualYearOffset);
    if (titleEl) titleEl.textContent = `عام ${d.yearLabel}`;
    if (stepLbl) stepLbl.textContent = d.yearLabel;
    if (nextBtn) nextBtn.disabled = annualYearOffset >= 0;

    const visibleIds = new Set(getVisiblePlatforms().map((p) => p.id));
    const seriesList = [
      ...(visibleIds.has('goals2027') ? [{ key: 'goals2027', label: '2027', cls: 'p-goals2027', color: '#0F6B7A' }] : []),
      ...(visibleIds.has('dhunub') ? [{ key: 'dhunub', label: 'الذنوب', cls: 'p-dhunub', color: '#1E5647' }] : []),
      ...(visibleIds.has('shukr') ? [{ key: 'shukr', label: 'الشكر', cls: 'p-shukr', color: '#B8862D' }] : []),
      ...(visibleIds.has('basira') ? [{ key: 'basira', label: 'البصيرة', cls: 'p-basira', color: '#3A5284' }] : []),
    ];

    const maxMonthVal = Math.max(1, ...d.months.map((m) => Math.max(...seriesList.map((s) => m.byPlatform[s.key] || 0))));
    const chartCols = d.months.map((m) => {
      const bars = seriesList.map((s) => {
        const val = m.byPlatform[s.key] || 0;
        const h = val > 0 ? Math.max(12, Math.round((val / maxMonthVal) * 100)) : 4;
        return `<div class="annual-bar ${val > 0 ? s.cls : 'empty'}" style="height:${h}%;"></div>`;
      }).join('');
      return `<div class="annual-month-col" title="${escapeHTML(m.name)} (${m.activeDays} يوم)"><div class="annual-month-bars">${bars}</div><span class="annual-month-name">${escapeHTML(m.name.split(' ')[0])}</span></div>`;
    }).join('');
    const legendHtml = seriesList.map((s) => `<span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:${s.color};"></span> ${s.label}</span>`).join('');
    const platHighlightsHtml = d.platformHighlights.map((ph) => {
      const itemsHtml = (ph.topItems || []).slice(0, 3).map((it) => `<li><strong>${escapeHTML(it.title)}</strong>${it.sub ? ` <span class="text-muted">(${escapeHTML(it.sub)})</span>` : ''}</li>`).join('');
      return `<div class="digest-subblock" style="border-inline-start:2px solid ${escapeHTML(ph.accent)};"><div style="font-weight:700;font-size:var(--text-xs);margin-bottom:0.2rem;">${escapeHTML(ph.icon)} ${escapeHTML(ph.name)} — ${escapeHTML(ph.summary || '')}</div>${itemsHtml ? `<ul class="digest-list">${itemsHtml}</ul>` : ''}</div>`;
    }).join('');

    box.innerHTML = `
      <div class="kpi-strip" style="margin-bottom:0.75rem;">
        <div class="kpi-cell"><span class="kpi-cell-val accent">${d.activeDays}</span><span class="kpi-cell-lbl">أيام الحضور</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val">${d.dhunubCount}</span><span class="kpi-cell-lbl">المحاسبة</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val gold">${d.otherPlatformsTotal}</span><span class="kpi-cell-lbl">المنصات الأخرى</span></div>
        <div class="kpi-cell"><span class="kpi-cell-val" style="font-size:var(--text-xs);">${d.bestActiveMonth ? escapeHTML(d.bestActiveMonth.name) : '—'}</span><span class="kpi-cell-lbl">الأكثر حضوراً</span></div>
      </div>
      <div style="background:var(--bg-surface-soft);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:0.7rem;">
        <div class="flex-between" style="margin-bottom:0.35rem;"><span class="text-xs text-muted">توزيع الـ 12 شهراً</span><div class="flex-row" style="gap:0.5rem;font-size:0.68rem;color:var(--text-muted);">${legendHtml}</div></div>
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
            id: plugin.id, name: plugin.name, icon: plugin.icon || '✨', accent: plugin.accent || '#1E5647', ...data,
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

  function collectPdfSections(rangeDays, hideDetails = false, scope = 'all') {
    const sections = [];
    getVisiblePlatforms().forEach((plugin) => {
      if (scope !== 'all' && scope !== plugin.id) return;
      if (typeof plugin.getPdfSection !== 'function') return;
      try {
        const html = plugin.getPdfSection(createScopedCore(plugin.id), rangeDays, hideDetails);
        if (html && String(html).trim()) {
          sections.push({ id: plugin.id, name: plugin.name, icon: plugin.icon || '✨', accent: plugin.accent || '#1E5647', html: String(html) });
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
    if (!dateSet.has(toLocalYMD(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (dateSet.has(toLocalYMD(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
      if (streak > 3650) break;
    }
    return streak;
  }

  function syncObservatoryTabsDOM() {
    document.querySelectorAll('[data-obs-tab]').forEach((btn) => btn.classList.toggle('active', btn.dataset.obsTab === obsTab));
    document.getElementById('obs-panel-overview')?.classList.toggle('hidden', obsTab !== 'overview');
    document.getElementById('obs-panel-calendar')?.classList.toggle('hidden', obsTab !== 'calendar');
    document.getElementById('obs-panel-deep')?.classList.toggle('hidden', obsTab !== 'deep');
  }

  function renderInsightsView() {
    const rangeDays = insightsRange === 'all' ? null : Number(insightsRange);
    const reports = collectAllPlatformTelemetry(rangeDays);
    const allTimeReports = rangeDays ? collectAllPlatformTelemetry(null) : reports;
    const daySignals = collectDailySignals(rangeDays);

    syncObservatoryTabsDOM();
    document.querySelectorAll('[data-insights-range]').forEach((btn) => btn.classList.toggle('selected', btn.dataset.insightsRange === insightsRange));
    document.querySelectorAll('[data-hm-mode]').forEach((btn) => btn.classList.toggle('selected', btn.dataset.hmMode === insightsHeatmapMode));

    const dayCountsInRange = new Set();
    let grandTotal = 0;
    reports.forEach((rep) => {
      grandTotal += rep.totalCount;
      rep.activityDates.forEach((v) => { const ymd = String(v).length === 10 ? v : toLocalYMD(v); if (ymd) dayCountsInRange.add(ymd); });
    });

    const allTimeDays = new Set();
    allTimeReports.forEach((rep) => {
      rep.activityDates.forEach((v) => { const ymd = String(v).length === 10 ? v : toLocalYMD(v); if (ymd) allTimeDays.add(ymd); });
    });

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('ins-total-days', `${dayCountsInRange.size} يوم`);
    setTxt('ins-total-streak', `${computeUnifiedStreak(allTimeDays)} يوم`);
    setTxt('ins-total-records', String(grandTotal));
    setTxt('ins-active-platforms', `${reports.filter((r) => r.totalCount > 0).length} / ${reports.length}`);

    renderFourAxisRadar(reports, daySignals, rangeDays);
    renderDeepCorrelationsAndGravity(reports, daySignals);
    renderMonthlyDigestCard();
    renderAnnualDigestCard();

    const balanceEl = document.getElementById('ins-balance-box');
    if (balanceEl) {
      if (grandTotal === 0) balanceEl.innerHTML = `<p class="text-xs text-muted" style="margin:0;">لا توجد قيود بعد.</p>`;
      else {
        const segs = reports.filter((r) => r.totalCount > 0).map((r) => ({ ...r, pct: Math.max(6, Math.round((r.totalCount / grandTotal) * 100)) }));
        balanceEl.innerHTML = `<div class="balance-track">${segs.map((s) => `<div class="balance-seg" style="width:${s.pct}%;background:${escapeHTML(s.accent)};"></div>`).join('')}</div><div class="flex-row" style="margin-top:0.65rem;">${reports.map((r) => `<span class="badge badge-neutral"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${escapeHTML(r.accent)};"></span> ${escapeHTML(r.name)}: <strong>${r.totalCount}</strong> (${Math.round((r.totalCount / grandTotal) * 100)}%)</span>`).join('')}</div>`;
      }
    }

    const filterEl = document.getElementById('ins-heatmap-filters');
    if (filterEl) {
      filterEl.innerHTML = [
        `<button type="button" class="choice-pill ${insightsHeatmapFilter === 'all' ? 'selected' : ''}" data-ins-hm-filter="all">الكل</button>`,
        ...reports.map((r) => `<button type="button" class="choice-pill ${insightsHeatmapFilter === r.id ? 'selected' : ''}" data-ins-hm-filter="${escapeHTML(r.id)}">${escapeHTML(r.name)}</button>`),
      ].join('');
    }

    const hmGrid = document.getElementById('ins-heatmap-grid');
    const hmAnnualWrap = document.getElementById('ins-heatmap-annual-wrap');
    const hmSummaryEl = document.getElementById('ins-heatmap-summary');
    const hmSource = insightsHeatmapMode === '365' ? collectAllPlatformTelemetry(366) : allTimeReports;
    const hmCounts = new Map();
    hmSource.forEach((rep) => {
      if (insightsHeatmapFilter !== 'all' && insightsHeatmapFilter !== rep.id) return;
      rep.activityDates.forEach((v) => { const ymd = String(v).length === 10 ? v : toLocalYMD(v); if (ymd) hmCounts.set(ymd, (hmCounts.get(ymd) || 0) + 1); });
    });

    if (insightsHeatmapMode === '365') {
      hmGrid?.classList.add('hidden');
      hmAnnualWrap?.classList.remove('hidden');
      if (hmAnnualWrap) {
        const today = new Date();
        const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const start = new Date(todayMid);
        start.setDate(todayMid.getDate() - 364);
        start.setDate(start.getDate() - ((start.getDay() + 1) % 7));
        const cells = [], monthCols = [];
        let lastMonth = -1, activeInYear = 0;
        const cursor = new Date(start);
        while (cursor <= todayMid) {
          if (cursor.getDay() === 6) {
            const m = cursor.getMonth();
            monthCols.push(`<span class="annual-hm-month-lbl">${m !== lastMonth ? escapeHTML(Manasat.SessionTimer.GREG_MONTH_NAMES[m].slice(0, 5)) : ''}</span>`);
            lastMonth = m;
          }
          const ymd = toLocalYMD(cursor);
          const c = hmCounts.get(ymd) || 0;
          if (c > 0) activeInYear += 1;
          const level = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : 3;
          cells.push(`<button type="button" class="annual-hm-cell clickable lvl-${level} ${ymd === toLocalYMD(todayMid) ? 'is-today' : ''}" data-open-xray="${ymd}" title="${ymd}: ${c} نشاط"></button>`);
          cursor.setDate(cursor.getDate() + 1);
        }
        hmAnnualWrap.innerHTML = `<div class="annual-hm-scroll" id="ins-annual-hm-scroll"><div class="annual-hm-months">${monthCols.join('')}</div><div class="annual-hm-grid">${cells.join('')}</div></div><div class="hm-legend"><span>${activeInYear} يوم حضور • اضغط أي مربع لتشريح اليوم</span><span class="hm-legend-scale"><span class="hm-legend-dot annual-hm-cell lvl-0"></span><span class="hm-legend-dot annual-hm-cell lvl-1"></span><span class="hm-legend-dot annual-hm-cell lvl-2"></span><span class="hm-legend-dot annual-hm-cell lvl-3"></span></span></div>`;
        setTimeout(() => { const sc = document.getElementById('ins-annual-hm-scroll'); if (sc) sc.scrollLeft = sc.scrollWidth; }, 20);
      }
      if (hmSummaryEl) hmSummaryEl.textContent = 'خريطة 365 يوماً — اضغط أي يوم للتشريح';
    } else {
      hmAnnualWrap?.classList.add('hidden');
      hmGrid?.classList.remove('hidden');
      if (hmGrid) {
        const cells = [], now = new Date();
        let active28 = 0;
        for (let i = 27; i >= 0; i--) {
          const d = new Date(now);
          d.setDate(now.getDate() - i);
          const ymd = toLocalYMD(d);
          const c = hmCounts.get(ymd) || 0;
          if (c > 0) active28 += 1;
          const level = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : 3;
          cells.push(`<button type="button" class="hm-cell clickable lvl-${level} ${i === 0 ? 'is-today' : ''}" data-open-xray="${ymd}" title="${ymd}: ${c} نشاط"><span>${d.getDate()}</span></button>`);
        }
        hmGrid.innerHTML = cells.join('');
        if (hmSummaryEl) hmSummaryEl.textContent = `${active28} يوم حضور آخر 28 يوماً — اضغط أي يوم للتشريح`;
      }
    }

    const cardsEl = document.getElementById('ins-platform-cards');
    if (cardsEl) {
      cardsEl.innerHTML = reports.map((r) => `
        <article class="card">
          <div class="flex-between" style="margin-bottom:0.6rem;">
            <div class="flex-row" style="gap:0.4rem;"><span class="status-dot" style="background:${escapeHTML(r.accent)};"></span><strong style="font-size:var(--text-sm);">${escapeHTML(r.name)}</strong></div>
            <button type="button" class="btn btn-sm btn-ghost" data-shelf-open="${escapeHTML(r.id)}">فتح ←</button>
          </div>
          <div class="kpi-strip cols-3">${r.kpis.slice(0, 3).map((k) => `<div class="kpi-cell"><span class="kpi-cell-val" style="font-size:var(--text-sm);">${escapeHTML(k.value)}</span><span class="kpi-cell-lbl">${escapeHTML(k.label)}</span></div>`).join('')}</div>
        </article>`).join('');
    }
  }

  function renderPluginsManager() {
    const listEl = document.getElementById('plugins-installed-list');
    if (!listEl) return;
    const hiddenSet = new Set(Manasat.Storage.getHiddenPlatforms());
    const importedMap = new Map(Manasat.Storage.getInstalledPlugins().map((p) => [p.id, p]));

    listEl.innerHTML = Array.from(activeRegistry.values()).map((p) => {
      const isImported = importedMap.has(p.id);
      const hasBuiltinFallback = builtinRegistry.has(p.id);
      const isHidden = hiddenSet.has(p.id);
      const statusBadge = isImported && hasBuiltinFallback
        ? '<span class="badge badge-gold">محدّثة</span>'
        : isImported
        ? '<span class="badge badge-reviewing">مستوردة</span>'
        : '<span class="badge badge-neutral">ملف مستقل</span>';

      return `
        <article class="card">
          <div class="flex-between" style="margin-bottom:0.5rem;">
            <div class="flex-row" style="gap:0.5rem;">
              <span class="status-dot" style="width:10px;height:10px;background:${escapeHTML(p.accent || 'var(--accent-primary)')};"></span>
              <div>
                <div style="font-weight:700;font-size:var(--text-sm);">${escapeHTML(p.name)} <span class="text-xs text-muted">v${escapeHTML(p.version)}</span></div>
                <div class="text-xs text-muted"><code>${escapeHTML(p.id)}.platform.js</code></div>
              </div>
            </div>
            ${statusBadge}
          </div>
          <div class="flex-between" style="padding-top:0.5rem;border-top:1px solid var(--border-subtle);">
            <div class="flex-row" style="gap:0.35rem;">
              <button type="button" class="btn btn-sm btn-primary" data-shelf-open="${escapeHTML(p.id)}">فتح</button>
              <button type="button" class="btn btn-sm btn-secondary" data-plugin-toggle-hide="${escapeHTML(p.id)}">${isHidden ? 'إظهار' : 'إخفاء'}</button>
            </div>
            <div class="flex-row" style="gap:0.35rem;">
              ${isImported ? `<button type="button" class="btn btn-sm btn-ghost" data-plugin-export="${escapeHTML(p.id)}">تصدير</button><button type="button" class="btn btn-sm btn-danger" data-plugin-remove="${escapeHTML(p.id)}">${hasBuiltinFallback ? 'الأصلية' : 'إزالة'}</button>` : ''}
            </div>
          </div>
        </article>`;
    }).join('');
  }

  function handleBack(fromPopstate = false) {
    if (tagExplorerOpen) { closeTagExplorer({ fromPopstate }); return true; }
    if (searchOpen) { closeGlobalSearch({ fromPopstate }); return true; }
    if (shelfOpen) { closeShelf({ fromPopstate }); return true; }

    if (!SHELL_SURFACES.has(activeSurface) && pluginSubpageStack.length > 0) {
      const top = pluginSubpageStack.pop();
      if (top && typeof top.onBack === 'function') {
        const result = top.onBack({ fromPopstate });
        if (result === false) {
          pluginSubpageStack.push(top);
          if (fromPopstate) Manasat.UI?.pushShellHistory?.(`plugin:${activeSurface}:stay`);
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
      activateSurfaceDOM(surfaceStack[surfaceStack.length - 1] || getDefaultHomePlatformId());
      if (!fromPopstate) Manasat.UI?.popShellHistorySilent?.();
      return true;
    }

    return false;
  }

  function loadStoredPluginsOnBoot() {
    Manasat.Storage.getInstalledPlugins().forEach((rec) => {
      try {
        register(evaluatePluginCode(rec.code), { origin: 'imported', filename: rec.filename, installedAt: rec.installedAt });
      } catch (err) {
        console.warn(`Skipped invalid stored plugin ${rec.id}:`, err);
      }
    });
  }

  function bindShellEvents() {
    document.getElementById('shelf-toggle-btn')?.addEventListener('click', openShelf);
    document.getElementById('shelf-close-btn')?.addEventListener('click', () => closeShelf());
    document.getElementById('side-shelf-backdrop')?.addEventListener('click', (e) => { if (e.target.id === 'side-shelf-backdrop') closeShelf(); });

    document.getElementById('global-search-btn')?.addEventListener('click', openGlobalSearch);
    document.getElementById('shelf-search-btn')?.addEventListener('click', openGlobalSearch);
    document.getElementById('global-search-close-btn')?.addEventListener('click', () => closeGlobalSearch());
    document.getElementById('global-search-modal')?.addEventListener('click', (e) => { if (e.target.id === 'global-search-modal') closeGlobalSearch(); });
    document.getElementById('global-search-input')?.addEventListener('input', (e) => renderGlobalSearchResults(e.target.value));
    document.getElementById('global-search-results')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-gsearch-idx]');
      if (btn) activateSearchItem(cachedGlobalResults[Number(btn.dataset.gsearchIdx)]);
    });

    document.getElementById('tag-explorer-close-btn')?.addEventListener('click', () => closeTagExplorer());
    document.getElementById('tag-explorer-modal')?.addEventListener('click', (e) => { if (e.target.id === 'tag-explorer-modal') closeTagExplorer(); });
    document.getElementById('tag-explorer-chips')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-te-pick]');
      if (btn) { activeTagExplorerTag = btn.dataset.tePick; renderTagExplorerModal(); }
    });
    document.getElementById('tag-explorer-results')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-te-open-idx]');
      if (btn) activateSearchItem(cachedTagResults[Number(btn.dataset.teOpenIdx)]);
    });

    document.getElementById('xray-back-btn')?.addEventListener('click', () => handleBack(false));
    document.getElementById('xray-prev-day-btn')?.addEventListener('click', () => { activeXRayDate = shiftYMD(activeXRayDate || toLocalYMD(), -1); renderDayXRayView(); });
    document.getElementById('xray-next-day-btn')?.addEventListener('click', () => {
      const next = shiftYMD(activeXRayDate || toLocalYMD(), 1);
      if (next <= toLocalYMD()) { activeXRayDate = next; renderDayXRayView(); }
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
    document.getElementById('plugin-fab-btn')?.addEventListener('click', () => { if (pluginFabCallback) pluginFabCallback(); });

    document.getElementById('ins-digest-pdf-btn')?.addEventListener('click', () => Manasat.PdfExport.generateMonthlyDigestReport(lastMonthlyDigest || computeHijriMonthlyDigest()));
    document.getElementById('ins-annual-pdf-btn')?.addEventListener('click', () => Manasat.PdfExport.generateAnnualDigestReport(lastAnnualDigest || computeAnnualDigest()));
    document.getElementById('ins-full-pdf-btn')?.addEventListener('click', () => Manasat.PdfExport.generateReport({ range: insightsRange || 'all', hideDetails: false, scope: 'all' }));
    document.getElementById('ins-month-prev-btn')?.addEventListener('click', () => { digestMonthOffset = Math.max(-36, digestMonthOffset - 1); renderMonthlyDigestCard(); });
    document.getElementById('ins-month-next-btn')?.addEventListener('click', () => { digestMonthOffset = Math.min(0, digestMonthOffset + 1); renderMonthlyDigestCard(); });
    document.getElementById('ins-year-prev-btn')?.addEventListener('click', () => { annualYearOffset = Math.max(-10, annualYearOffset - 1); renderAnnualDigestCard(); });
    document.getElementById('ins-year-next-btn')?.addEventListener('click', () => { annualYearOffset = Math.min(0, annualYearOffset + 1); renderAnnualDigestCard(); });

    document.getElementById('shelf-full-backup-btn')?.addEventListener('click', async () => {
      try {
        const file = await Manasat.Storage.exportBackupJSON('');
        const blob = new Blob([file.content], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Manasat.UI.toast('✓ تم تنزيل نسخة احتياطية شاملة لكل المنصات.', 'success', 3200);
      } catch (err) {
        Manasat.UI.toast('تعذّر التصدير: ' + err.message, 'danger');
      }
    });

    document.getElementById('shelf-full-pdf-btn')?.addEventListener('click', () => {
      closeShelf();
      Manasat.PdfExport.generateReport({ range: 'all', hideDetails: false, scope: 'all' });
    });

    document.addEventListener('click', async (ev) => {
      const openBtn = ev.target.closest('[data-shelf-open]');
      if (openBtn) { openSurface(openBtn.dataset.shelfOpen); return; }

      const obsBtn = ev.target.closest('[data-obs-tab]');
      if (obsBtn) { obsTab = obsBtn.dataset.obsTab; syncObservatoryTabsDOM(); return; }

      const xrayBtn = ev.target.closest('[data-open-xray]');
      if (xrayBtn) { openDayXRay(xrayBtn.dataset.openXray); return; }

      const teBtn = ev.target.closest('[data-open-tag-explorer]');
      if (teBtn) { openTagExplorer(teBtn.dataset.openTagExplorer); return; }

      const blBtn = ev.target.closest('[data-open-link-platform]');
      if (blBtn) { openLinkRef({ platformId: blBtn.dataset.openLinkPlatform, type: blBtn.dataset.openLinkType, id: blBtn.dataset.openLinkId }); return; }

      const rangeBtn = ev.target.closest('[data-insights-range]');
      if (rangeBtn) { insightsRange = rangeBtn.dataset.insightsRange; renderInsightsView(); return; }

      const hmFilter = ev.target.closest('[data-ins-hm-filter]');
      if (hmFilter) { insightsHeatmapFilter = hmFilter.dataset.insHmFilter; renderInsightsView(); return; }

      const hmModeBtn = ev.target.closest('[data-hm-mode]');
      if (hmModeBtn) { insightsHeatmapMode = hmModeBtn.dataset.hmMode; renderInsightsView(); return; }

      const annCalBtn = ev.target.closest('[data-annual-cal]');
      if (annCalBtn) { annualCalendarMode = annCalBtn.dataset.annualCal; annualYearOffset = 0; renderAnnualDigestCard(); return; }

      const hideBtn = ev.target.closest('[data-plugin-toggle-hide]');
      if (hideBtn) { await togglePlatformVisibility(hideBtn.dataset.pluginToggleHide); return; }

      const expBtn = ev.target.closest('[data-plugin-export]');
      if (expBtn) { exportImportedPlatformFile(expBtn.dataset.pluginExport); return; }

      const remBtn = ev.target.closest('[data-plugin-remove]');
      if (remBtn) {
        const pid = remBtn.dataset.pluginRemove;
        const plugin = activeRegistry.get(pid);
        const hasBuiltin = builtinRegistry.has(pid);
        const choice = await Manasat.UI.showChoiceModal({
          title: hasBuiltin ? `إعادة «${plugin?.name || pid}» للأصل` : `إزالة «${plugin?.name || pid}»`,
          message: hasBuiltin ? 'سيتم حذف التحديث المستورد والعودة للملف الأصلي مع الاحتفاظ بجميع بياناتك.' : 'هل تريد إزالة المنصة مع الاحتفاظ ببياناتها محلياً، أم حذف البيانات أيضاً؟',
          choices: hasBuiltin
            ? [{ value: 'keep', label: 'العودة للملف الأصلي (حفظ البيانات)', variant: 'btn-primary' }, { value: 'cancel', label: 'تراجع', variant: 'btn-secondary' }]
            : [{ value: 'keep', label: 'إزالة المنصة والاحتفاظ بالبيانات', variant: 'btn-gold' }, { value: 'wipe', label: 'إزالة المنصة ومسح بياناتها نهائياً', variant: 'btn-danger' }, { value: 'cancel', label: 'تراجع', variant: 'btn-secondary' }],
        });
        if (choice === 'keep' || choice === 'wipe') {
          await removeImportedPlatform(pid, choice === 'wipe');
          Manasat.UI.toast('تم تحديث المنصات بنجاح.', 'info');
        }
      }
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
        Manasat.UI.toast(res.isUpgrade ? `✓ تم تحديث «${res.plugin.name}» (v${res.plugin.version}) بنجاح.` : `✓ تم استيراد «${res.plugin.name}» بنجاح.`, 'success', 3600);
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger', 4500);
      }
    });

    document.getElementById('plugin-import-paste-btn')?.addEventListener('click', async () => {
      const area = document.getElementById('plugin-paste-code');
      const code = area ? area.value.trim() : '';
      if (!code) { Manasat.UI.toast('الصق كود المنصة أولاً.', 'warning'); return; }
      try {
        const res = await importPlatformCode(code, 'pasted.platform.js');
        if (area) area.value = '';
        Manasat.UI.toast(`✓ تم تثبيت «${res.plugin.name}» بنجاح.`, 'success', 3600);
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger', 4500);
      }
    });
  }

  function init() {
    initialized = true;
    while (prebootQueue.length > 0) {
      const item = prebootQueue.shift();
      try { register(item.plugin, item.meta); } catch (err) { console.warn('Preboot plugin register failed:', err); }
    }
    loadStoredPluginsOnBoot();
    bindShellEvents();

    let initial = '';
    try {
      const saved = global.localStorage.getItem(LAST_SURFACE_KEY);
      if (saved && activeRegistry.has(saved) && !Manasat.Storage.getHiddenPlatforms().includes(saved)) initial = saved;
    } catch (_) {}
    if (!initial) initial = getDefaultHomePlatformId();

    surfaceStack = [initial];
    activateSurfaceDOM(initial);
    refreshPdfScopeSelect();
  }

  function onThemeChanged() {
    if (!SHELL_SURFACES.has(activeSurface)) applyPlatformAccent(activeRegistry.get(activeSurface));
  }

  function resetImportedRegistry() {
    if (!SHELL_SURFACES.has(activeSurface) && !builtinRegistry.has(activeSurface)) openSurface(getDefaultHomePlatformId());
    Array.from(activeRegistry.keys()).forEach((id) => {
      if (builtinRegistry.has(id)) activeRegistry.set(id, builtinRegistry.get(id));
      else { activeRegistry.delete(id); document.getElementById(`platform-style-${id}`)?.remove(); }
    });
    refreshActivePlatform();
    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();
  }

  function reloadImportedPlugins() {
    loadStoredPluginsOnBoot();
    refreshActivePlatform();
    renderSideShelf();
    renderQuickSwitcher();
    renderTodayPulse();
    refreshPdfScopeSelect();
    if (activeSurface === 'plugins') renderPluginsManager();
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
    openDayXRay,
    isShelfOpen: () => shelfOpen,
    isSearchOpen: () => searchOpen,
    isTagExplorerOpen: () => tagExplorerOpen,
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
