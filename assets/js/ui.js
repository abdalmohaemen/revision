/**
 * ui.js — إدارة الواجهة، التنقل الذكي (History Stack + Swipe-Back + تأكيد الخروج)،
 *         الحفظ الآني للمسودة، اختيار وقت وتاريخ الوقوع، صفحة الوقفة، الفرع الداخلي، وإدارة الهاشتاجات
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const {
    CATEGORIES,
    SEVERITIES,
    STATUSES,
    TRIGGER_PRESETS,
    REMEDY_PRESETS,
    ISTIGHFAR_FORMULAS,
    ISTIGHFAR_GOALS,
    OCCURRENCE_TIME_PRESETS,
  } = Manasat.Config;

  const SUBPAGES = new Set(['entry', 'action-plan', 'hashtags']);

  let navStack = ['dashboard'];
  let currentView = 'dashboard';
  let historySupported = true;
  let lastExitAttempt = 0;
  let currentWisdomId = '';
  let dashIstighfar = { count: 0, goal: 33, formulaIdx: 0 };

  let activeFilters = {
    search: '',
    category: 'all',
    status: 'all',
    hashtag: '',
  };

  let hashtagManagerSearch = '';

  // مسودة الوقفة الحية + تتبع التغييرات + الحفظ الآني
  let entryDraft = createBlankDraft();
  let entryInitialSnapshot = '';
  let branchMode = 'draft'; // 'draft' | 'direct'
  let autoSaveTimer = null;
  let exitPromptOpen = false;
  let bypassExitGuard = false;
  let silentPopCounter = 0;
  let saveEntryHandler = null;

  /* ========================================================================
     أدوات التاريخ والوقت المحلي لوقت وقوع الموقف الفعلي
     ======================================================================== */
  function toLocalYMD(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function toLocalHM(date = new Date()) {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }

  function dateDaysAgoYMD(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - Math.max(0, Number(daysAgo || 0)));
    return toLocalYMD(d);
  }

  function diffDaysFromToday(ymd) {
    if (!ymd) return 0;
    const parts = ymd.split('-').map(Number);
    if (parts.length !== 3) return 0;
    const today = new Date();
    const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const t1 = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
    return Math.round((t0 - t1) / (24 * 60 * 60 * 1000));
  }

  function buildOccurredAtIso(ymd, hm) {
    const dParts = String(ymd || toLocalYMD()).split('-').map(Number);
    const tParts = String(hm || toLocalHM()).split(':').map(Number);
    if (dParts.length !== 3 || tParts.length < 2 || dParts.some(Number.isNaN) || tParts.some(Number.isNaN)) {
      return new Date().toISOString();
    }
    const localDt = new Date(dParts[0], dParts[1] - 1, dParts[2], tParts[0], tParts[1], 0, 0);
    return Number.isNaN(localDt.getTime()) ? new Date().toISOString() : localDt.toISOString();
  }

  function detectDateMode(ymd, isNowDefault = false) {
    const diff = diffDaysFromToday(ymd);
    if (diff === 0) return isNowDefault ? 'now' : 'today';
    if (diff === 1) return 'yesterday';
    if (diff === 2) return '2days';
    return 'custom';
  }

  function createBlankDraft() {
    const now = new Date();
    return {
      editingId: null,
      title: '',
      category: 'other',
      severity: 'moderate',
      status: 'pending',
      details: '',
      selectedTriggers: [],
      selectedRemedies: [],
      hashtags: [],
      remedyNotes: '',
      ifThenPlan: '',
      todos: [],
      istighfarCount: 0,
      istighfarGoal: ISTIGHFAR_GOALS[1] || 70,
      istighfarFormulaIdx: 0,
      occurredDate: toLocalYMD(now),
      occurredTime: toLocalHM(now),
      dateMode: 'now',
      daysAgo: 3,
    };
  }

  function draftCanonicalString(d) {
    return JSON.stringify({
      editingId: d.editingId || null,
      title: String(d.title || '').trim(),
      category: d.category || 'other',
      severity: d.severity || 'moderate',
      status: d.status || 'pending',
      details: String(d.details || '').trim(),
      selectedTriggers: [...(d.selectedTriggers || [])],
      selectedRemedies: [...(d.selectedRemedies || [])],
      hashtags: [...(d.hashtags || [])],
      remedyNotes: String(d.remedyNotes || '').trim(),
      ifThenPlan: String(d.ifThenPlan || '').trim(),
      todos: (d.todos || []).map((t) => ({ id: t.id, text: t.text, done: Boolean(t.done) })),
      istighfarCount: Number(d.istighfarCount || 0),
      occurredDate: d.occurredDate || '',
      occurredTime: d.occurredTime || '',
    });
  }

  function hasDraftContent(d) {
    if (!d) return false;
    return Boolean(
      String(d.title || '').trim() ||
      String(d.details || '').trim() ||
      String(d.remedyNotes || '').trim() ||
      String(d.ifThenPlan || '').trim() ||
      (d.todos && d.todos.length > 0) ||
      (d.selectedTriggers && d.selectedTriggers.length > 0) ||
      (d.selectedRemedies && d.selectedRemedies.length > 0) ||
      (d.hashtags && d.hashtags.length > 0) ||
      Number(d.istighfarCount || 0) > 0
    );
  }

  function isEntryDirty() {
    if (currentView === 'entry') syncEntryInputsToDraft();
    if (currentView === 'action-plan') syncBranchInputsToDraft();
    return draftCanonicalString(entryDraft) !== entryInitialSnapshot;
  }

  /* ========================================================================
     الحفظ الآني للمسودة (Real-time Auto-Save)
     ======================================================================== */
  function setAutoSaveIndicator(state, labelText) {
    const el = document.getElementById('entry-autosave-status');
    if (!el) return;
    if (state === 'hidden') {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.classList.toggle('saving', state === 'saving');
    el.textContent = labelText;
  }

  function flushDraftAutoSave() {
    clearTimeout(autoSaveTimer);
    if (currentView === 'entry') syncEntryInputsToDraft();
    if (currentView === 'action-plan') syncBranchInputsToDraft();

    if (branchMode === 'direct') return; // الفرع المباشر يحفظ مباشرة في السجل

    if (hasDraftContent(entryDraft) && isEntryDirty()) {
      Manasat.Storage.saveEntryDraft(entryDraft);
      setAutoSaveIndicator('saved', '✓ حُفظت المسودة آنياً');
    }
  }

  function scheduleDraftAutoSave(immediate = false) {
    if (branchMode === 'direct') return;
    clearTimeout(autoSaveTimer);
    if (immediate) {
      flushDraftAutoSave();
      return;
    }
    setAutoSaveIndicator('saving', 'جارٍ الحفظ الآني...');
    autoSaveTimer = setTimeout(() => {
      flushDraftAutoSave();
    }, 260);
  }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function haptic(ms = 14) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (_) {}
  }

  /* ========================================================================
     التنبيهات الهادئة والنوافذ الحوارية (ثنائية وثلاثية الخيارات)
     ======================================================================== */
  function toast(message, type = 'info', duration = 3200) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<span>${escapeHTML(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 220ms ease, transform 220ms ease';
      setTimeout(() => el.remove(), 240);
    }, duration);
  }

  function isModalOpen() {
    const root = document.getElementById('modal-root');
    return Boolean(root && !root.classList.contains('hidden'));
  }

  function showModal({
    title,
    message,
    confirmText = 'تأكيد',
    cancelText = 'إلغاء',
    danger = false,
    inputPlaceholder = '',
    inputDefault = '',
    inputType = 'text',
  }) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      if (!root) return resolve(null);

      root.innerHTML = `
        <div class="modal-backdrop" id="active-modal-backdrop">
          <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading">
            <h3 id="modal-title-heading" style="margin-bottom:0.5rem;">${escapeHTML(title)}</h3>
            <p class="text-secondary text-sm" style="margin-bottom:1rem;">${escapeHTML(message)}</p>
            ${
              inputPlaceholder
                ? `<div class="field" style="margin-bottom:1.1rem;">
                     <input type="${escapeHTML(inputType)}" id="modal-prompt-input" class="input" placeholder="${escapeHTML(inputPlaceholder)}" value="${escapeHTML(inputDefault)}" autocomplete="off" />
                   </div>`
                : ''
            }
            <div class="flex-row" style="justify-content:flex-end;">
              <button type="button" class="btn btn-secondary" id="modal-cancel-btn">${escapeHTML(cancelText)}</button>
              <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm-btn">${escapeHTML(confirmText)}</button>
            </div>
          </div>
        </div>
      `;
      root.classList.remove('hidden');

      const inputEl = document.getElementById('modal-prompt-input');
      if (inputEl) {
        setTimeout(() => {
          inputEl.focus();
          if (inputDefault) inputEl.select();
        }, 40);
      }

      const close = (val) => {
        root.classList.add('hidden');
        root.innerHTML = '';
        resolve(val);
      };

      document.getElementById('modal-cancel-btn').addEventListener('click', () => close(null));
      document.getElementById('modal-confirm-btn').addEventListener('click', () => {
        close(inputEl ? inputEl.value : true);
      });
      document.getElementById('active-modal-backdrop').addEventListener('click', (e) => {
        if (e.target.id === 'active-modal-backdrop') close(null);
      });
    });
  }

  /**
   * نافذة حوارية متعددة الخيارات (مثلاً: حفظ والخروج / الخروج بدون حفظ / البقاء في الصفحة)
   */
  function showChoiceModal({ title, message, choices = [] }) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      if (!root) return resolve(null);

      const buttonsHtml = choices
        .map(
          (ch, idx) =>
            `<button type="button" class="btn ${ch.variant || 'btn-secondary'}" data-modal-choice="${escapeHTML(ch.value)}" ${idx === choices.length - 1 ? 'id="modal-cancel-btn"' : ''}>${escapeHTML(ch.label)}</button>`
        )
        .join('');

      root.innerHTML = `
        <div class="modal-backdrop" id="active-modal-backdrop">
          <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading">
            <h3 id="modal-title-heading" style="margin-bottom:0.45rem;">${escapeHTML(title)}</h3>
            <p class="text-secondary text-sm" style="margin-bottom:1.15rem;">${escapeHTML(message)}</p>
            <div class="modal-actions-stack">${buttonsHtml}</div>
          </div>
        </div>
      `;
      root.classList.remove('hidden');

      const close = (val) => {
        root.classList.add('hidden');
        root.innerHTML = '';
        resolve(val);
      };

      root.querySelectorAll('[data-modal-choice]').forEach((btn) => {
        btn.addEventListener('click', () => close(btn.dataset.modalChoice));
      });
      document.getElementById('active-modal-backdrop').addEventListener('click', (e) => {
        if (e.target.id === 'active-modal-backdrop') close('stay');
      });
    });
  }

  /* ========================================================================
     محرك التنقل ومكدّس الرجوع (History API + Swipe-Back + حارس الخروج من الوقفة)
     ======================================================================== */
  function safePushHistory(viewId) {
    if (!historySupported) return;
    try {
      global.history.pushState({ manasat: true, view: viewId, depth: navStack.length }, '');
    } catch (_) {
      historySupported = false;
    }
  }

  function replaceShellHistory(viewId) {
    if (!historySupported) return;
    try {
      global.history.replaceState({ manasat: true, view: viewId, depth: navStack.length }, '');
    } catch (_) {
      historySupported = false;
    }
  }

  function popShellHistorySilent() {
    if (!historySupported) return;
    silentPopCounter += 1;
    try {
      global.history.back();
    } catch (_) {
      silentPopCounter = Math.max(0, silentPopCounter - 1);
    }
  }

  async function promptExitFromEntry(triggeredByPopstate = false) {
    if (exitPromptOpen) return;
    exitPromptOpen = true;

    // إذا كان الخروج عبر السحب (popstate)، نُعيد دفع الحالة فوراً لإبقاء المستخدم داخل الصفحة أثناء السؤال
    if (triggeredByPopstate) {
      safePushHistory('entry');
    }

    const choice = await showChoiceModal({
      title: 'تأكيد الخروج من الوقفة',
      message: 'لديك كتابات لم تُحفظ في السجل بعد. هل ترغب في الحفظ والخروج، أم الخروج بدون حفظ؟',
      choices: [
        { value: 'save', label: '✓ حفظ الوقفة والخروج', variant: 'btn-primary' },
        { value: 'discard', label: 'الخروج بدون حفظ (مسح المسودة)', variant: 'btn-danger' },
        { value: 'stay', label: 'البقاء واستكمال الكتابة', variant: 'btn-secondary' },
      ],
    });

    exitPromptOpen = false;

    if (choice === 'save') {
      if (saveEntryHandler) {
        await saveEntryHandler();
      }
    } else if (choice === 'discard') {
      Manasat.Storage.clearEntryDraft();
      forceLeaveCurrentView();
      toast('تم الخروج بدون حفظ.', 'info', 2000);
    }
    // إذا اختار 'stay' نبقى في صفحة الوقفة كما هي بدون أي فقدان
  }

  function forceLeaveCurrentView() {
    bypassExitGuard = true;
    if (navStack.length > 1) {
      navStack.pop();
      const prev = navStack[navStack.length - 1] || 'dashboard';
      activateView(prev);
    } else {
      navStack = ['dashboard'];
      activateView('dashboard');
    }
    setTimeout(() => {
      bypassExitGuard = false;
    }, 80);
  }

  function initHistoryGuard() {
    try {
      global.history.replaceState({ manasatRoot: true, depth: 0 }, '');
      global.history.pushState({ manasat: true, view: 'dashboard', depth: 1 }, '');
    } catch (_) {
      historySupported = false;
    }

    global.addEventListener('popstate', () => {
      if (silentPopCounter > 0) {
        silentPopCounter -= 1;
        return;
      }
      if (bypassExitGuard) return;

      // 1. إغلاق النافذة الحوارية المفتوحة أولاً
      if (isModalOpen()) {
        document.getElementById('modal-cancel-btn')?.click();
        safePushHistory(currentView);
        return;
      }

      // 1.5 إغلاق الرف الجانبي أو الرجوع داخل المنصات الإضافية وصفحة الرؤى
      if (global.ManasatCore && global.ManasatCore.handleBack(true)) {
        return;
      }

      // 2. حارس الخروج من صفحة الوقفة إذا كانت بها كتابات غير محفوظة
      if (currentView === 'entry' && isEntryDirty()) {
        promptExitFromEntry(true);
        return;
      }

      // 3. الرجوع خطوة واحدة للخلف ضمن الصفحات الداخلية
      if (navStack.length > 1) {
        const leaving = navStack.pop();
        const prev = navStack[navStack.length - 1] || 'dashboard';
        if (leaving === 'action-plan') {
          syncBranchInputsToDraft();
          scheduleDraftAutoSave(true);
        }
        activateView(prev);
        return;
      }

      // 4. الرجوع للوحة السكينة قبل السماح بالخروج
      if (currentView !== 'dashboard') {
        navStack = ['dashboard'];
        activateView('dashboard');
        safePushHistory('dashboard');
        return;
      }

      // 5. حماية الخروج العرضي من لوحة السكينة
      const now = Date.now();
      if (now - lastExitAttempt < 2200) {
        return;
      }
      lastExitAttempt = now;
      toast('اسحب مرة أخرى للخروج من المنصة', 'info', 2100);
      safePushHistory('dashboard');
    });
  }

  function activateView(viewId) {
    currentView = viewId;
    const shell = document.getElementById('app-shell');
    if (shell) {
      shell.classList.toggle('subpage-mode', SUBPAGES.has(viewId));
    }

    document.querySelectorAll('.nav-tab, .bnav-item').forEach((btn) => {
      const active = btn.dataset.view === viewId;
      btn.classList.toggle('active', active);
      if (btn.hasAttribute('aria-selected')) {
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      }
    });

    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewId}`);
    });

    global.scrollTo({ top: 0, behavior: 'auto' });

    if (viewId === 'entry') renderEntryPage();
    else if (viewId === 'action-plan') renderActionPlanBranch();
    else if (viewId === 'hashtags') renderHashtagsManagerView();
    else refreshAll();
  }

  function switchView(viewId, opts = {}) {
    if (currentView === 'entry') {
      syncEntryInputsToDraft();
      scheduleDraftAutoSave(true);
    }
    if (currentView === 'action-plan') {
      syncBranchInputsToDraft();
      scheduleDraftAutoSave(true);
    }

    if (viewId === currentView) {
      if (opts.replaceHistory) replaceShellHistory(viewId);
      activateView(viewId);
      return;
    }

    if (!SUBPAGES.has(viewId)) {
      navStack = viewId === 'dashboard' ? ['dashboard'] : ['dashboard', viewId];
    } else {
      navStack.push(viewId);
    }

    if (opts.replaceHistory) replaceShellHistory(viewId);
    else safePushHistory(viewId);
    activateView(viewId);
  }

  function goBack(skipConfirm = false) {
    if (isModalOpen()) {
      document.getElementById('modal-cancel-btn')?.click();
      return;
    }

    if (!skipConfirm && global.ManasatCore && (global.ManasatCore.isTagExplorerOpen?.() || global.ManasatCore.isSearchOpen?.() || global.ManasatCore.isShelfOpen() || global.ManasatCore.getActiveSurface() !== 'dhunub')) {
      global.ManasatCore.handleBack(false);
      return;
    }

    if (!skipConfirm && currentView === 'entry' && isEntryDirty()) {
      promptExitFromEntry(false);
      return;
    }

    if (currentView === 'action-plan') {
      syncBranchInputsToDraft();
      scheduleDraftAutoSave(true);
    }

    if (skipConfirm) {
      forceLeaveCurrentView();
      return;
    }

    if (historySupported && navStack.length > 1) {
      global.history.back();
      return;
    }

    forceLeaveCurrentView();
  }

  function enableSubpageSwipeBack() {
    let startX = 0;
    let startY = 0;
    let tracking = false;

    document.addEventListener(
      'touchstart',
      (e) => {
        const inExternalSubpage = Boolean(global.ManasatCore && global.ManasatCore.hasActiveSubpage());
        const inDhunubSubpage = (!global.ManasatCore || global.ManasatCore.getActiveSurface() === 'dhunub') && SUBPAGES.has(currentView);
        if ((!inDhunubSubpage && !inExternalSubpage) || isModalOpen()) return;
        const touch = e.touches[0];
        const nearRightEdge = touch.clientX >= global.innerWidth - 38;
        const nearLeftEdge = touch.clientX <= 38;
        if (!nearRightEdge && !nearLeftEdge) return;
        startX = touch.clientX;
        startY = touch.clientY;
        tracking = true;
      },
      { passive: true }
    );

    document.addEventListener(
      'touchend',
      (e) => {
        if (!tracking) return;
        tracking = false;
        const touch = e.changedTouches[0];
        const dx = Math.abs(touch.clientX - startX);
        const dy = Math.abs(touch.clientY - startY);
        if (dx > 78 && dx > dy * 1.5) {
          goBack();
        }
      },
      { passive: true }
    );
  }

  /* ========================================================================
     المظهر والتكبير
     ======================================================================== */
  function applyVisualSettings(settings) {
    const allowedThemes = ['light', 'dark', 'amoled'];
    const theme = allowedThemes.includes(settings.theme) ? settings.theme : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.setProperty('--font-scale', String(settings.fontScale || 1));

    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      const meta = {
        light: { icon: '🌙', title: 'الوضع الحالي: نهاري — اضغط لليلي الهادئ' },
        dark: { icon: '🖤', title: 'الوضع الحالي: ليلي هادئ — اضغط للأسود العميق AMOLED' },
        amoled: { icon: '☀️', title: 'الوضع الحالي: أسود AMOLED — اضغط للنهاري الدافئ' },
      }[theme];
      themeBtn.title = meta.title;
      themeBtn.textContent = meta.icon;
    }

    const themeSelect = document.getElementById('setting-theme');
    if (themeSelect) themeSelect.value = theme;

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute(
        'content',
        theme === 'amoled' ? '#000000' : theme === 'dark' ? '#111716' : '#1E5647'
      );
    }
    if (global.ManasatCore && global.ManasatCore.onThemeChanged) {
      global.ManasatCore.onThemeChanged();
    }
  }

  /* ========================================================================
     لوحة السكينة + شريط استرجاع المسودة المحفوظة آنياً
     ======================================================================== */
  function renderSpiritualHero(item = null) {
    const wisdom = item || Manasat.SpiritualData.getDailyWisdom();
    currentWisdomId = wisdom.id;
    const tagEl = document.getElementById('hero-spiritual-tag');
    const textEl = document.getElementById('hero-spiritual-text');
    const srcEl = document.getElementById('hero-spiritual-source');

    if (tagEl) {
      tagEl.textContent = `${wisdom.type === 'quran' ? '📖 آية قرآنية' : '✨ من روايات أهل البيت (ع)'} • ${wisdom.themeLabel}`;
    }
    if (textEl) textEl.textContent = wisdom.text;
    if (srcEl) srcEl.textContent = wisdom.source;
  }

  function renderDraftRecoveryBanner() {
    const banner = document.getElementById('draft-recovery-banner');
    const snippetEl = document.getElementById('draft-recovery-snippet');
    if (!banner) return;

    const saved = Manasat.Storage.loadEntryDraft();
    if (!saved || !hasDraftContent(saved)) {
      banner.classList.add('hidden');
      return;
    }

    const label = saved.title?.trim() || saved.details?.trim()?.slice(0, 42) || 'وقفة قيد الكتابة';
    const timeStr = saved.savedAt ? Manasat.SessionTimer.formatTime(new Date(saved.savedAt)) : '';
    if (snippetEl) {
      snippetEl.textContent = `«${label}»${timeStr ? ` • آخر حفظ تلقائي ${timeStr}` : ''}`;
    }
    banner.classList.remove('hidden');
  }

  function renderDashboard() {
    const entries = Manasat.Storage.getEntries();
    const sessions = Manasat.Storage.getSessions();
    const covenants = Manasat.Storage.getCovenants();
    const summary = Manasat.Analytics.computeSummary(entries, sessions, covenants);

    const vaultLock = Manasat.Storage.isVaultLocked();
    const vaultBanner = document.getElementById('vault-readonly-banner');
    const vaultBannerText = document.getElementById('vault-readonly-text');
    if (vaultBanner) {
      vaultBanner.classList.toggle('hidden', !vaultLock.locked);
      if (vaultBannerText && vaultLock.locked) vaultBannerText.textContent = vaultLock.reason;
    }

    renderDraftRecoveryBanner();
    renderDashboardIstighfar();
    global.ManasatCore?.renderTodayPulse?.();

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('kpi-steadfast-days', `${summary.steadfastDays} يوم`);
    setTxt('kpi-steadfast-meta', `أطول مدة ثبات: ${summary.longestGapDays} يوم`);

    // معدل المراجعة مع عرض تفصيل (يتم المراجعة + تمت التوبة)
    setTxt('kpi-review-rate', `${summary.reviewRate}%`);
    setTxt(
      'kpi-review-meta',
      `${summary.reviewingCount} يتم المراجعة • ${summary.repentedCount} تمت التوبة`
    );

    setTxt('kpi-pending-count', String(summary.pendingCount + summary.reviewingCount + summary.inProgressCount));
    setTxt(
      'kpi-pending-meta',
      summary.pendingCount > 0 ? `${summary.pendingCount} تحتاج وقفة` : 'كل الوقفات قيد المراجعة أو التوبة'
    );

    setTxt('kpi-sessions-count', String(summary.totalSessions));
    setTxt('kpi-sessions-meta', `إجمالي التأمل: ${Manasat.SessionTimer.formatDuration(summary.totalSessionSec)}`);

    const logBadge = document.getElementById('tab-log-badge');
    if (logBadge) logBadge.textContent = String(entries.length);
    const mobileLogBadge = document.getElementById('bnav-log-badge');
    if (mobileLogBadge) {
      mobileLogBadge.textContent = String(entries.length);
      mobileLogBadge.classList.toggle('hidden', entries.length === 0);
    }

    const recentContainer = document.getElementById('dashboard-recent-list');
    if (recentContainer) {
      if (entries.length === 0) {
        recentContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">🌿</div>
            <p style="font-weight:600;margin-bottom:0.4rem;">مساحتك هادئة ونقية</p>
            <p class="text-sm text-muted" style="margin-bottom:1rem;">ابدأ بتسجيل أول وقفة محاسبة في صفحة مستقلة هادئة مع حفظ تلقائي فوري.</p>
            <button type="button" class="btn btn-primary" data-action="open-new-entry">+ تسجيل وقفة محاسبة</button>
          </div>
        `;
      } else {
        recentContainer.innerHTML = entries.slice(0, 3).map(renderEntryCardHTML).join('');
      }
    }

    const quickInsightEl = document.getElementById('dashboard-insight-text');
    if (quickInsightEl) quickInsightEl.textContent = summary.insights[0] || '';
  }

  function renderEntryCardHTML(entry) {
    const catLabel = Manasat.Analytics.getCategoryLabel(entry.category);
    const statusObj = STATUSES.find((s) => s.id === entry.status) || STATUSES[0];
    const sevObj = SEVERITIES.find((s) => s.id === entry.severity) || SEVERITIES[1];
    const dt = new Date(entry.occurredAt || entry.createdAt);
    const periodObj = Manasat.Analytics.getPeriodForHour(dt.getHours());
    const dateStr = `${Manasat.SessionTimer.formatGregorianDate(dt)} • ${Manasat.SessionTimer.formatTime(dt)}`;

    const tagsHtml = (entry.hashtags || [])
      .map(
        (t) =>
          `<button type="button" class="hashtag-chip" data-action="filter-hashtag" data-tag="${escapeHTML(t)}">#${escapeHTML(t)}</button>`
      )
      .join('');

    const triggersHtml = (entry.triggers || [])
      .map((tr) => `<span class="badge badge-neutral">⚡ ${escapeHTML(tr)}</span>`)
      .join('');

    const todos = Array.isArray(entry.todos) ? entry.todos : [];
    const doneTodos = todos.filter((t) => t.done).length;
    const todoBadge =
      todos.length > 0
        ? `<span class="badge ${doneTodos === todos.length ? 'badge-repented' : 'badge-neutral'}">☑️ ${doneTodos}/${todos.length} مهام</span>`
        : '';

    const istighfarBadge =
      Number(entry.istighfarCount || 0) > 0
        ? `<span class="badge badge-gold">📿 ${Number(entry.istighfarCount)} استغفار</span>`
        : '';

    return `
      <article class="entry-card" data-entry-id="${escapeHTML(entry.id)}">
        <div class="flex-between" style="margin-bottom:0.45rem;">
          <div class="flex-row">
            <span class="badge badge-neutral">${escapeHTML(catLabel)}</span>
            <span class="badge ${escapeHTML(statusObj.badgeClass)}">${escapeHTML(statusObj.label)}</span>
            <span class="text-xs text-muted">${escapeHTML(sevObj.label)}</span>
          </div>
          <span class="text-xs text-muted" title="وقت وقوع الموقف: ${escapeHTML(periodObj.label)}">${escapeHTML(dateStr)}</span>
        </div>

        <h3 class="entry-title">${escapeHTML(entry.title)}</h3>
        ${entry.details ? `<p class="entry-excerpt">${escapeHTML(entry.details)}</p>` : ''}

        ${
          triggersHtml || todoBadge || istighfarBadge
            ? `<div class="flex-row" style="margin-bottom:0.65rem;">${triggersHtml}${todoBadge}${istighfarBadge}</div>`
            : ''
        }

        ${
          entry.remedyNotes
            ? `<div class="text-xs text-secondary" style="background:var(--bg-surface-soft);padding:0.55rem 0.75rem;border-radius:10px;margin-bottom:0.65rem;">
                 <strong>الخطة العملية:</strong> ${escapeHTML(entry.remedyNotes)}
               </div>`
            : ''
        }

        <div class="entry-footer">
          <div class="flex-row">${tagsHtml || '<span class="text-xs text-muted">بدون هاشتاجات</span>'}</div>
          <div class="flex-row">
            <button type="button" class="btn btn-sm btn-secondary" data-action="open-entry-branch" data-id="${escapeHTML(entry.id)}">🌿 الخطة</button>
            ${
              entry.status !== 'repented'
                ? `<button type="button" class="btn btn-sm btn-gold" data-action="quick-repent" data-id="${escapeHTML(entry.id)}">✓ توبة</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-secondary" data-action="edit-entry" data-id="${escapeHTML(entry.id)}">فتح / تعديل</button>
            <button type="button" class="btn btn-sm btn-ghost" data-action="delete-entry" data-id="${escapeHTML(entry.id)}" title="حذف">حذف</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderLogView() {
    const entries = Manasat.Storage.getEntries();
    const tagStats = Manasat.Hashtags.getTagStats(entries);

    const tagBar = document.getElementById('log-hashtag-bar');
    if (tagBar) {
      if (tagStats.length === 0) {
        tagBar.innerHTML = '<span class="text-xs text-muted">ستظهر هاشتاجاتك هنا تلقائياً — يمكنك إدارتها من زر «إدارة ومسح الهاشتاجات».</span>';
      } else {
        const allChip = `<button type="button" class="hashtag-chip ${!activeFilters.hashtag ? 'active' : ''}" data-action="filter-hashtag" data-tag="">الكل (${entries.length})</button>`;
        const chips = tagStats
          .slice(0, 18)
          .map((t) => {
            const isActive =
              activeFilters.hashtag &&
              Manasat.Hashtags.normalizeArabic(activeFilters.hashtag) === t.key;
            return `<button type="button" class="hashtag-chip ${isActive ? 'active' : ''}" data-action="filter-hashtag" data-tag="${escapeHTML(t.label)}">#${escapeHTML(t.label)} <span>(${t.count})</span></button>`;
          })
          .join('');
        tagBar.innerHTML = allChip + chips;
      }
    }

    const q = Manasat.Hashtags.normalizeArabic(activeFilters.search);
    const filtered = entries.filter((e) => {
      if (activeFilters.category !== 'all' && e.category !== activeFilters.category) return false;
      if (activeFilters.status !== 'all' && e.status !== activeFilters.status) return false;
      if (!Manasat.Hashtags.matchesTagFilter(e, activeFilters.hashtag)) return false;
      if (q) {
        const haystack = Manasat.Hashtags.normalizeArabic(
          `${e.title} ${e.details} ${(e.hashtags || []).join(' ')} ${(e.triggers || []).join(' ')} ${e.remedyNotes}`
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const listEl = document.getElementById('log-entries-list');
    const countEl = document.getElementById('log-result-count');
    if (countEl) countEl.textContent = `يعرض ${filtered.length} من أصل ${entries.length} سجل`;

    if (listEl) {
      if (filtered.length === 0) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">🔍</div>
            <p style="font-weight:600;margin-bottom:0.35rem;">لا توجد سجلات مطابقة لخيارات البحث الحالية</p>
            <p class="text-sm text-muted">جرّب مسح الفلترة أو إضافة وقفة محاسبة جديدة.</p>
          </div>
        `;
      } else {
        listEl.innerHTML = filtered.map(renderEntryCardHTML).join('');
      }
    }
  }

  /* ========================================================================
     1. صفحة الوقفة المستقلة بالكامل (#view-entry) + اختيار الوقت والتاريخ
     ======================================================================== */
  function hydrateDraftFromEntry(entry) {
    const fIdx = Math.max(0, ISTIGHFAR_FORMULAS.indexOf(entry.istighfarFormula));
    const dt = new Date(entry.occurredAt || entry.createdAt || Date.now());
    const ymd = toLocalYMD(dt);
    const hm = toLocalHM(dt);
    const diff = diffDaysFromToday(ymd);
    return {
      editingId: entry.id,
      title: entry.title || '',
      category: entry.category || 'other',
      severity: entry.severity || 'moderate',
      status: entry.status || 'pending',
      details: entry.details || '',
      selectedTriggers: [...(entry.triggers || [])],
      selectedRemedies: [...(entry.remedyPlan || [])],
      hashtags: [...(entry.hashtags || [])],
      remedyNotes: entry.remedyNotes || '',
      ifThenPlan: entry.ifThenPlan || '',
      todos: (entry.todos || []).map((t) => ({ ...t })),
      istighfarCount: Number(entry.istighfarCount || 0),
      istighfarGoal: Number(entry.istighfarCount || 0) > 70 ? 100 : Number(entry.istighfarCount || 0) > 33 ? 70 : 33,
      istighfarFormulaIdx: fIdx,
      occurredDate: ymd,
      occurredTime: hm,
      dateMode: detectDateMode(ymd, false),
      daysAgo: diff >= 3 ? diff : 3,
    };
  }

  function openEntryPage(entryId = null, resumeSavedDraft = false) {
    branchMode = 'draft';
    const savedDraft = Manasat.Storage.loadEntryDraft();

    if (resumeSavedDraft && savedDraft && hasDraftContent(savedDraft)) {
      const baseBlank = createBlankDraft();
      entryDraft = { ...baseBlank, ...savedDraft };
      // المرجع الابتدائي لـ isEntryDirty يكون فارغاً (أو الأصل قبل التعديل) حتى يطلب التأكيد عند الخروج
      if (entryDraft.editingId) {
        const orig = Manasat.Storage.getEntryById(entryDraft.editingId);
        entryInitialSnapshot = orig ? draftCanonicalString(hydrateDraftFromEntry(orig)) : draftCanonicalString(baseBlank);
      } else {
        entryInitialSnapshot = draftCanonicalString(baseBlank);
      }
      switchView('entry');
      setAutoSaveIndicator('saved', '✓ تم استرجاع مسودتك تلقائياً');
      return;
    }

    if (entryId) {
      const entry = Manasat.Storage.getEntryById(entryId);
      if (entry) {
        const origDraft = hydrateDraftFromEntry(entry);
        entryInitialSnapshot = draftCanonicalString(origDraft);
        if (savedDraft && savedDraft.editingId === entry.id && hasDraftContent(savedDraft)) {
          entryDraft = { ...origDraft, ...savedDraft };
          switchView('entry');
          setAutoSaveIndicator('saved', '✓ تم استرجاع تعديلاتك غير المحفوظة');
          toast('تم استرجاع التعديلات التي كنت تكتبها تلقائياً.', 'info', 2500);
          return;
        }
        entryDraft = origDraft;
      } else {
        entryDraft = createBlankDraft();
        entryInitialSnapshot = draftCanonicalString(entryDraft);
      }
    } else {
      const blank = createBlankDraft();
      entryInitialSnapshot = draftCanonicalString(blank);
      if (savedDraft && !savedDraft.editingId && hasDraftContent(savedDraft)) {
        entryDraft = { ...blank, ...savedDraft };
        switchView('entry');
        setAutoSaveIndicator('saved', '✓ تم استرجاع مسودتك تلقائياً');
        toast('تم استرجاع مسودة الوقفة التي كنت تكتبها تلقائياً.', 'info', 2600);
        return;
      }
      entryDraft = blank;
    }

    switchView('entry');
    setAutoSaveIndicator('hidden', '');
  }


  function openEntryPageWithPreset(preset = {}) {
    branchMode = 'draft';
    const blank = createBlankDraft();
    entryInitialSnapshot = draftCanonicalString(blank);
    const ymd = preset.date || blank.occurredDate;
    entryDraft = {
      ...blank,
      title: String(preset.title || '').trim(),
      category: preset.category || 'other',
      details: String(preset.details || '').trim(),
      selectedTriggers: Array.isArray(preset.triggers) ? [...preset.triggers] : [],
      hashtags: Array.isArray(preset.hashtags) ? Manasat.Hashtags.deduplicateTags(preset.hashtags) : [],
      occurredDate: ymd,
      dateMode: detectDateMode(ymd, ymd === toLocalYMD()),
      sourceRef: preset.sourceRef || null,
    };
    switchView('entry');
    setAutoSaveIndicator('saved', '🔗 تم تعبئة الوقفة من منصة أخرى');
  }

  function syncEntryInputsToDraft() {
    const titleEl = document.getElementById('entry-title');
    const detailsEl = document.getElementById('entry-details');
    const notesEl = document.getElementById('entry-remedy-notes');
    const dateEl = document.getElementById('entry-occurred-date');
    const timeEl = document.getElementById('entry-occurred-time');
    if (titleEl) entryDraft.title = titleEl.value;
    if (detailsEl) entryDraft.details = detailsEl.value;
    if (notesEl) entryDraft.remedyNotes = notesEl.value;
    if (dateEl && dateEl.value) entryDraft.occurredDate = dateEl.value;
    if (timeEl && timeEl.value) entryDraft.occurredTime = timeEl.value;
  }

  function renderOccurrencePicker() {
    const datePresetsEl = document.getElementById('entry-date-presets');
    const timePresetsEl = document.getElementById('entry-time-presets');
    const customBox = document.getElementById('entry-custom-date-box');
    const daysAgoInput = document.getElementById('entry-days-ago-input');
    const dateInput = document.getElementById('entry-occurred-date');
    const timeInput = document.getElementById('entry-occurred-time');
    const previewEl = document.getElementById('entry-occurrence-preview');

    const dateOptions = [
      { id: 'now', label: '⚡ دلوقتي' },
      { id: 'today', label: 'النهاردة' },
      { id: 'yesterday', label: 'امبارح' },
      { id: '2days', label: 'من يومين' },
      { id: 'custom', label: 'من كام يوم 📅' },
    ];

    if (datePresetsEl) {
      datePresetsEl.innerHTML = dateOptions
        .map(
          (o) =>
            `<button type="button" class="choice-pill ${entryDraft.dateMode === o.id ? 'selected' : ''}" data-occ-date-mode="${o.id}">${o.label}</button>`
        )
        .join('');
    }

    // تحديد الفترة الزمنية المطابقة للساعة المختارة
    const curHour = Number(String(entryDraft.occurredTime || '12:00').split(':')[0] || 12);
    const activePeriod = Manasat.Analytics.getPeriodForHour(curHour);

    if (timePresetsEl) {
      timePresetsEl.innerHTML = OCCURRENCE_TIME_PRESETS.map(
        (p) =>
          `<button type="button" class="choice-pill ${activePeriod.id === p.id ? 'selected' : ''}" data-occ-time="${p.time}">${p.icon} ${p.label}</button>`
      ).join('');
    }

    if (customBox) {
      customBox.classList.toggle('hidden', entryDraft.dateMode !== 'custom');
    }
    if (daysAgoInput && document.activeElement !== daysAgoInput) {
      const diff = diffDaysFromToday(entryDraft.occurredDate);
      daysAgoInput.value = String(diff >= 1 ? diff : entryDraft.daysAgo || 3);
    }
    if (dateInput) {
      dateInput.max = toLocalYMD();
      if (document.activeElement !== dateInput) dateInput.value = entryDraft.occurredDate || toLocalYMD();
    }
    if (timeInput && document.activeElement !== timeInput) {
      timeInput.value = entryDraft.occurredTime || toLocalHM();
    }

    if (previewEl) {
      const iso = buildOccurredAtIso(entryDraft.occurredDate, entryDraft.occurredTime);
      const dt = new Date(iso);
      const diff = diffDaysFromToday(entryDraft.occurredDate);
      const dayLabel =
        entryDraft.dateMode === 'now'
          ? 'الآن'
          : diff === 0
          ? 'النهاردة'
          : diff === 1
          ? 'امبارح'
          : diff === 2
          ? 'من يومين'
          : diff > 2
          ? `قبل ${diff} أيام`
          : Manasat.SessionTimer.formatGregorianDate(dt);
      const pPreset = OCCURRENCE_TIME_PRESETS.find((x) => x.id === activePeriod.id);
      previewEl.textContent = `🕒 ${dayLabel} • ${pPreset ? pPreset.label : ''} (${Manasat.SessionTimer.formatTime(dt)})`;
    }
  }

  function setOccurrenceDateMode(mode) {
    entryDraft.dateMode = mode;
    if (mode === 'now') {
      const now = new Date();
      entryDraft.occurredDate = toLocalYMD(now);
      entryDraft.occurredTime = toLocalHM(now);
    } else if (mode === 'today') {
      entryDraft.occurredDate = dateDaysAgoYMD(0);
    } else if (mode === 'yesterday') {
      entryDraft.occurredDate = dateDaysAgoYMD(1);
    } else if (mode === '2days') {
      entryDraft.occurredDate = dateDaysAgoYMD(2);
    } else if (mode === 'custom') {
      const dAgo = Math.max(3, Number(entryDraft.daysAgo || 3));
      entryDraft.daysAgo = dAgo;
      if (diffDaysFromToday(entryDraft.occurredDate) < 3) {
        entryDraft.occurredDate = dateDaysAgoYMD(dAgo);
      }
    }
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function setOccurrenceDaysAgo(days) {
    const n = Math.max(0, Math.min(365, Number(days) || 0));
    entryDraft.daysAgo = n;
    entryDraft.occurredDate = dateDaysAgoYMD(n);
    entryDraft.dateMode = n === 0 ? 'today' : n === 1 ? 'yesterday' : n === 2 ? '2days' : 'custom';
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function setOccurrenceTime(hm) {
    if (!hm) return;
    entryDraft.occurredTime = hm;
    if (entryDraft.dateMode === 'now') {
      entryDraft.dateMode = 'today';
    }
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function setOccurrenceDateExact(ymd) {
    if (!ymd) return;
    entryDraft.occurredDate = ymd;
    const diff = diffDaysFromToday(ymd);
    entryDraft.daysAgo = Math.max(0, diff);
    entryDraft.dateMode = diff === 0 ? 'today' : diff === 1 ? 'yesterday' : diff === 2 ? '2days' : 'custom';
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function renderEntryPage() {
    const heading = document.getElementById('entry-page-heading');
    const sub = document.getElementById('entry-page-subtitle');
    if (heading) heading.textContent = entryDraft.editingId ? 'تعديل وقفة المحاسبة' : 'وقفة محاسبة وتوبة';
    if (sub) {
      sub.textContent = entryDraft.editingId
        ? 'راجع تفاصيل الوقفة وطوّر خطتك العملية'
        : 'حفظ آني تلقائي أثناء الكتابة — لا تقلق عند الخروج المؤقت';
    }

    const titleEl = document.getElementById('entry-title');
    const detailsEl = document.getElementById('entry-details');
    const notesEl = document.getElementById('entry-remedy-notes');
    if (titleEl) titleEl.value = entryDraft.title || '';
    if (detailsEl) detailsEl.value = entryDraft.details || '';
    if (notesEl) notesEl.value = entryDraft.remedyNotes || '';

    renderEntrySelectors();
    renderOccurrencePicker();
    renderEntryHashtagChips();
    renderEntryTodos();
    renderIstighfarMini();

    renderEntrySynapseSection();

    const sugBox = document.getElementById('entry-tag-suggestions');
    if (sugBox) sugBox.classList.add('hidden');
  }

  function renderEntrySynapseSection() {
    const bar = document.getElementById('entry-synapse-bar');
    const lutfWrap = document.getElementById('entry-inline-lutf-wrap');
    const linksWrap = document.getElementById('entry-backlinks-wrap');
    if (lutfWrap) {
      lutfWrap.innerHTML = '';
      lutfWrap.classList.add('hidden');
    }

    const canBasira = Boolean(global.ManasatCore?.canHandleIntent?.('basira', 'distill-experience'));
    const hasShukrLutf = Boolean(global.ManasatCore?.queryPlatform?.('shukr', 'randomLutf'));

    if (bar) {
      const btns = [];
      if (canBasira) {
        btns.push('<button type="button" id="entry-send-basira-btn" class="btn btn-sm btn-secondary">🧭 قطّر منها قاعدة في البصيرة</button>');
      }
      if (hasShukrLutf) {
        btns.push('<button type="button" id="entry-pull-lutf-btn" class="btn btn-sm btn-gold">🌟 تذكير من خزانة اللطف</button>');
      }
      bar.innerHTML = btns.join('');
      bar.classList.toggle('hidden', btns.length === 0);
    }

    if (linksWrap) {
      const links = entryDraft.editingId
        ? Manasat.Storage.getLinksForItem('dhunub', entryDraft.editingId)
        : [];
      if (links.length === 0) {
        linksWrap.innerHTML = '';
        linksWrap.classList.add('hidden');
      } else {
        linksWrap.innerHTML = links
          .map((lk) => {
            const other = lk.from.platformId === 'dhunub' && lk.from.id === entryDraft.editingId ? lk.to : lk.from;
            const meta = global.ManasatCore?.getPlatformMeta?.(other.platformId) || { icon: '🔗', name: other.platformId };
            return `<button type="button" class="backlink-chip" data-open-link-platform="${escapeHTML(other.platformId)}" data-open-link-type="${escapeHTML(other.type)}" data-open-link-id="${escapeHTML(other.id)}">🔗 ${escapeHTML(meta.icon)} ${escapeHTML(other.label || meta.name)}</button>`;
          })
          .join('');
        linksWrap.classList.remove('hidden');
      }
    }
  }

  function renderEntrySelectors() {
    const catGrid = document.getElementById('entry-category-grid');
    if (catGrid) {
      catGrid.innerHTML = CATEGORIES.map(
        (c) => `
        <button type="button" class="category-pill ${entryDraft.category === c.id ? 'selected' : ''}" data-pick-category="${escapeHTML(c.id)}">
          <span>${c.icon}</span>
          <span>${escapeHTML(c.label)}</span>
        </button>`
      ).join('');
    }

    const statusSeg = document.getElementById('entry-status-segment');
    if (statusSeg) {
      statusSeg.innerHTML = STATUSES.map(
        (s) => `
        <button type="button" class="segment-btn ${entryDraft.status === s.id ? 'selected' : ''}" data-status="${escapeHTML(s.id)}" data-pick-status="${escapeHTML(s.id)}">
          ${escapeHTML(s.label)}
        </button>`
      ).join('');
    }

    const sevSeg = document.getElementById('entry-severity-segment');
    if (sevSeg) {
      sevSeg.innerHTML = SEVERITIES.map(
        (sv) => `
        <button type="button" class="segment-btn ${entryDraft.severity === sv.id ? 'selected' : ''}" data-pick-severity="${escapeHTML(sv.id)}" title="${escapeHTML(sv.desc)}">
          ${escapeHTML(sv.label)}
        </button>`
      ).join('');
    }

    const trigBox = document.getElementById('entry-triggers-grid');
    if (trigBox) {
      trigBox.innerHTML = TRIGGER_PRESETS.map((t) => {
        const sel = entryDraft.selectedTriggers.includes(t);
        return `<button type="button" class="choice-pill ${sel ? 'selected' : ''}" data-choice-type="trigger" data-val="${escapeHTML(t)}">${escapeHTML(t)}</button>`;
      }).join('');
    }

    const remBox = document.getElementById('entry-remedies-grid');
    if (remBox) {
      remBox.innerHTML = REMEDY_PRESETS.map((r) => {
        const sel = entryDraft.selectedRemedies.includes(r);
        return `<button type="button" class="choice-pill ${sel ? 'selected' : ''}" data-choice-type="remedy" data-val="${escapeHTML(r)}">${escapeHTML(r)}</button>`;
      }).join('');
    }
  }

  function renderEntryHashtagChips() {
    const container = document.getElementById('entry-hashtag-chips');
    if (!container) return;
    container.innerHTML = entryDraft.hashtags
      .map(
        (tag, idx) => `
        <span class="hashtag-chip">
          #${escapeHTML(tag)}
          <button type="button" class="chip-remove" data-remove-tag-idx="${idx}" aria-label="إزالة الهاشتاج">×</button>
        </span>`
      )
      .join('');
  }

  function renderTagSuggestions(query = '') {
    const box = document.getElementById('entry-tag-suggestions');
    if (!box) return;
    const suggestions = Manasat.Hashtags.getSuggestions(
      query,
      Manasat.Storage.getEntries(),
      entryDraft.hashtags
    );
    if (!suggestions.length) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.innerHTML = suggestions
      .map(
        (s) =>
          `<button type="button" class="hashtag-chip" data-pick-suggestion="${escapeHTML(s)}">+ #${escapeHTML(s)}</button>`
      )
      .join('');
    box.classList.remove('hidden');
  }

  function addEntryHashtag(raw) {
    const cleaned = Manasat.Hashtags.cleanTagLabel(raw);
    if (!cleaned) return;
    entryDraft.hashtags = Manasat.Hashtags.deduplicateTags([...entryDraft.hashtags, cleaned]);
    renderEntryHashtagChips();
    scheduleDraftAutoSave(true);
  }

  /* ---- مهام الخطة العملية (To-Do) ---- */
  function renderTodoItemsHTML(todos) {
    if (!todos || todos.length === 0) {
      return '<p class="text-xs text-muted" style="margin:0.2rem 0;">لا توجد مهام عملية مضافة بعد — أضف خطوة صغيرة ومحددة للبدء.</p>';
    }
    return todos
      .map(
        (t) => `
        <div class="todo-item ${t.done ? 'done' : ''}">
          <button type="button" class="todo-check" data-todo-toggle="${escapeHTML(t.id)}" aria-label="تبديل حالة المهمة">${t.done ? '✓' : ''}</button>
          <span class="todo-text">${escapeHTML(t.text)}</span>
          ${global.ManasatCore?.canHandleIntent?.('goals2027', 'add-task') ? `<button type="button" class="todo-del-btn" data-todo-to-2027="${escapeHTML(t.id)}" title="ترحيل كمهمة في أهداف 2027" aria-label="ترحيل لأهداف 2027">🎯</button>` : ''}
          <button type="button" class="todo-del-btn" data-todo-delete="${escapeHTML(t.id)}" aria-label="حذف المهمة">✕</button>
        </div>`
      )
      .join('');
  }

  function renderEntryTodos() {
    const listEl = document.getElementById('entry-todo-list');
    const progEl = document.getElementById('entry-todo-progress');
    const branchMeta = document.getElementById('entry-branch-meta');

    const total = entryDraft.todos.length;
    const done = entryDraft.todos.filter((t) => t.done).length;

    if (listEl) listEl.innerHTML = renderTodoItemsHTML(entryDraft.todos);
    if (progEl) progEl.textContent = total > 0 ? `${done}/${total} مكتمل` : '0 مهام';
    if (branchMeta) {
      branchMeta.textContent =
        total > 0
          ? `${done} من ${total} مهمة مكتملة${entryDraft.ifThenPlan ? ' • خطة وقاية مضافة' : ''}`
          : 'افتح مساحة مركّزة لكتابة خطتك ومهامك وخطة الوقاية';
    }
  }

  function addDraftTodo(text) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    entryDraft.todos.push({
      id: Manasat.Storage.generateId('td'),
      text: clean,
      done: false,
      createdAt: new Date().toISOString(),
    });
    renderEntryTodos();
    renderActionPlanBranch();
    if (branchMode === 'direct' && entryDraft.editingId) persistDirectBranch();
    else scheduleDraftAutoSave(true);
    return true;
  }

  function toggleDraftTodo(todoId) {
    const item = entryDraft.todos.find((t) => t.id === todoId);
    if (!item) return;
    item.done = !item.done;
    haptic(10);
    renderEntryTodos();
    renderActionPlanBranch();
    if (branchMode === 'direct' && entryDraft.editingId) persistDirectBranch();
    else scheduleDraftAutoSave(true);
  }

  function deleteDraftTodo(todoId) {
    entryDraft.todos = entryDraft.todos.filter((t) => t.id !== todoId);
    renderEntryTodos();
    renderActionPlanBranch();
    if (branchMode === 'direct' && entryDraft.editingId) persistDirectBranch();
    else scheduleDraftAutoSave(true);
  }

  /* ---- عدّاد الاستغفار الدائري الكبير (نهاية صفحة الوقفة) + المصغّر (الصفحة الرئيسية) ---- */
  function renderIstighfarMini() {
    const formulaText = document.getElementById('istighfar-formula-text');
    const tapCount = document.getElementById('istighfar-tap-count');
    const tapGoal = document.getElementById('istighfar-tap-goal');
    const ring = document.getElementById('istighfar-ring-progress');
    const goalGroup = document.getElementById('istighfar-goal-group');

    const formula = ISTIGHFAR_FORMULAS[entryDraft.istighfarFormulaIdx % ISTIGHFAR_FORMULAS.length];
    const count = entryDraft.istighfarCount || 0;
    const goal = entryDraft.istighfarGoal || 70;
    const ratio = Math.min(1, count / Math.max(1, goal));

    if (formulaText) formulaText.textContent = formula;
    if (tapCount) tapCount.textContent = String(count);
    if (tapGoal) tapGoal.textContent = `/ ${goal}`;

    if (ring) {
      const r = 52;
      const circ = 2 * Math.PI * r;
      ring.style.strokeDasharray = `${circ.toFixed(2)}`;
      ring.style.strokeDashoffset = `${(circ * (1 - ratio)).toFixed(2)}`;
    }

    if (goalGroup) {
      goalGroup.innerHTML = ISTIGHFAR_GOALS.map(
        (g) =>
          `<button type="button" class="istighfar-goal-pill ${g === goal ? 'active' : ''}" data-istighfar-goal="${g}">${g}</button>`
      ).join('');
    }
  }

  function incrementIstighfar() {
    entryDraft.istighfarCount = (entryDraft.istighfarCount || 0) + 1;
    haptic(14);
    renderIstighfarMini();
    scheduleDraftAutoSave(true);
    if (entryDraft.istighfarCount === entryDraft.istighfarGoal) {
      haptic(35);
      toast(`تقبّل الله استغفارك — أتممت ${entryDraft.istighfarGoal} بحمد الله.`, 'success', 2600);
    }
  }

  function cycleIstighfarFormula() {
    entryDraft.istighfarFormulaIdx = (entryDraft.istighfarFormulaIdx + 1) % ISTIGHFAR_FORMULAS.length;
    renderIstighfarMini();
    scheduleDraftAutoSave(true);
  }

  function setIstighfarGoal(goal) {
    entryDraft.istighfarGoal = Number(goal) || 70;
    renderIstighfarMini();
  }

  function resetIstighfar() {
    entryDraft.istighfarCount = 0;
    renderIstighfarMini();
    scheduleDraftAutoSave(true);
  }

  /* ---- عدّاد الاستغفار الصغير في الصفحة الرئيسية (محفوظ محلياً) ---- */
  function renderDashboardIstighfar() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    const formulaText = document.getElementById('dash-istighfar-formula-text');
    const countEl = document.getElementById('dash-istighfar-count');
    const goalEl = document.getElementById('dash-istighfar-goal');
    const ring = document.getElementById('dash-istighfar-ring-progress');
    const goalGroup = document.getElementById('dash-istighfar-goal-group');

    const formula = ISTIGHFAR_FORMULAS[dashIstighfar.formulaIdx % ISTIGHFAR_FORMULAS.length];
    const count = dashIstighfar.count || 0;
    const goal = dashIstighfar.goal || 33;
    const ratio = Math.min(1, count / Math.max(1, goal));

    if (formulaText) formulaText.textContent = formula;
    if (countEl) countEl.textContent = String(count);
    if (goalEl) goalEl.textContent = `/ ${goal}`;

    if (ring) {
      const r = 27;
      const circ = 2 * Math.PI * r;
      ring.style.strokeDasharray = `${circ.toFixed(2)}`;
      ring.style.strokeDashoffset = `${(circ * (1 - ratio)).toFixed(2)}`;
    }

    if (goalGroup) {
      goalGroup.innerHTML = ISTIGHFAR_GOALS.map(
        (g) =>
          `<button type="button" class="istighfar-goal-pill ${g === goal ? 'active' : ''}" data-dash-istighfar-goal="${g}">${g}</button>`
      ).join('');
    }
  }

  function incrementDashIstighfar() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.count = (dashIstighfar.count || 0) + 1;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    haptic(14);
    renderDashboardIstighfar();
    if (dashIstighfar.count === dashIstighfar.goal) {
      haptic(35);
      toast(`تقبّل الله استغفارك — أتممت ${dashIstighfar.goal} بحمد الله.`, 'success', 2600);
    }
  }

  function cycleDashIstighfarFormula() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.formulaIdx = (dashIstighfar.formulaIdx + 1) % ISTIGHFAR_FORMULAS.length;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    renderDashboardIstighfar();
  }

  function setDashIstighfarGoal(goal) {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.goal = Number(goal) || 33;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    renderDashboardIstighfar();
  }

  function resetDashIstighfar() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.count = 0;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    renderDashboardIstighfar();
  }

  /* ========================================================================
     2. الفرع الداخلي المستقل للخطة العملية (#view-action-plan)
     ======================================================================== */
  function openActionPlanBranch(entryId = null) {
    if (entryId) {
      const entry = Manasat.Storage.getEntryById(entryId);
      if (!entry) return;
      branchMode = 'direct';
      entryDraft = hydrateDraftFromEntry(entry);
    } else {
      syncEntryInputsToDraft();
      scheduleDraftAutoSave(true);
      branchMode = 'draft';
    }

    switchView('action-plan');
  }

  function syncBranchInputsToDraft() {
    const notesEl = document.getElementById('branch-remedy-notes');
    const ifThenEl = document.getElementById('branch-ifthen-input');
    if (notesEl) entryDraft.remedyNotes = notesEl.value;
    if (ifThenEl) entryDraft.ifThenPlan = ifThenEl.value;
  }

  async function persistDirectBranch() {
    if (!entryDraft.editingId) return;
    syncBranchInputsToDraft();
    await Manasat.Storage.saveEntry({
      id: entryDraft.editingId,
      remedyNotes: entryDraft.remedyNotes,
      ifThenPlan: entryDraft.ifThenPlan,
      todos: entryDraft.todos,
      remedyPlan: entryDraft.selectedRemedies,
      status: entryDraft.status,
    });
  }

  function renderActionPlanBranch() {
    if (currentView !== 'action-plan') return;

    const titleEl = document.getElementById('branch-entry-title');
    const metaEl = document.getElementById('branch-progress-text');
    const fillEl = document.getElementById('branch-progress-fill');
    const notesEl = document.getElementById('branch-remedy-notes');
    const ifThenEl = document.getElementById('branch-ifthen-input');
    const todoListEl = document.getElementById('branch-todo-list');
    const quickBox = document.getElementById('branch-quick-templates');
    const saveBtn = document.getElementById('branch-save-btn');
    const backLabel = document.getElementById('branch-back-label');

    const total = entryDraft.todos.length;
    const done = entryDraft.todos.filter((t) => t.done).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    if (titleEl) titleEl.textContent = entryDraft.title.trim() || 'وقفة قيد الكتابة';
    if (metaEl) metaEl.textContent = total > 0 ? `تم إنجاز ${done} من ${total} مهمة (${pct}%)` : 'أضف مهامك العملية لتتبع التقدم هنا';
    if (fillEl) fillEl.style.width = `${pct}%`;

    if (notesEl && document.activeElement !== notesEl) notesEl.value = entryDraft.remedyNotes || '';
    if (ifThenEl && document.activeElement !== ifThenEl) ifThenEl.value = entryDraft.ifThenPlan || '';
    if (todoListEl) todoListEl.innerHTML = renderTodoItemsHTML(entryDraft.todos);

    if (quickBox) {
      quickBox.innerHTML = REMEDY_PRESETS.map(
        (r) => `<button type="button" class="choice-pill" data-branch-quick-todo="${escapeHTML(r)}">+ ${escapeHTML(r)}</button>`
      ).join('');
    }

    if (saveBtn) saveBtn.textContent = branchMode === 'direct' ? 'حفظ الخطة' : 'اعتماد والعودة للوقفة';
    if (backLabel) backLabel.textContent = branchMode === 'direct' ? 'رجوع' : 'الوقفة';
  }

  /* ========================================================================
     3. صفحة إدارة الهاشتاجات (#view-hashtags)
     ======================================================================== */
  function openHashtagsManager() {
    hashtagManagerSearch = '';
    const inp = document.getElementById('hm-search-input');
    if (inp) inp.value = '';
    switchView('hashtags');
  }

  function renderHashtagsManagerView() {
    const entries = Manasat.Storage.getEntries();
    const allTags = Manasat.Hashtags.getManagedTags(entries);
    const q = Manasat.Hashtags.normalizeArabic(hashtagManagerSearch);

    const filtered = allTags.filter((t) => !q || t.key.includes(q));
    const countEl = document.getElementById('hm-total-count');
    const listEl = document.getElementById('hm-tags-list');

    if (countEl) countEl.textContent = `إجمالي الهاشتاجات: ${allTags.length}`;
    if (!listEl) return;

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🏷️</div>
          <p style="font-weight:600;margin-bottom:0.35rem;">لا توجد هاشتاجات مطابقة</p>
          <p class="text-sm text-muted">أضف هاشتاجاً جديداً من الحقل أعلاه (يدعم المسافات مثل: التقصير في الصلاة).</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map(
        (t) => `
        <div class="managed-tag-row">
          <div style="min-width:0;">
            <div style="font-weight:700;color:var(--accent-primary);word-break:break-word;">#${escapeHTML(t.label)}</div>
            <div class="text-xs text-muted">
              ${t.count > 0 ? `مستخدم في ${t.count} وقفة` : t.source === 'custom' ? 'هاشتاج مخصص محفوظ' : 'مقترح جاهز'}
            </div>
          </div>
          <div class="flex-row" style="flex-shrink:0;">
            ${
              t.count > 0
                ? `<button type="button" class="btn btn-sm btn-ghost" data-hm-filter="${escapeHTML(t.label)}">عرض</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-ghost" data-open-tag-explorer="${escapeHTML(t.label)}" title="عرض كل السجلات بهذا الهاشتاج عبر جميع المنصات">🌐 الكل</button>
            <button type="button" class="btn btn-sm btn-secondary" data-hm-rename="${escapeHTML(t.label)}">تعديل</button>
            <button type="button" class="btn btn-sm btn-danger" data-hm-delete="${escapeHTML(t.label)}">مسح</button>
          </div>
        </div>`
      )
      .join('');
  }

  /* ========================================================================
     التحليلات، المواثيق، النفحات، والإعدادات
     ======================================================================== */
  function renderAnalyticsView() {
    const entries = Manasat.Storage.getEntries();
    const sessions = Manasat.Storage.getSessions();
    const covenants = Manasat.Storage.getCovenants();
    const stats = Manasat.Analytics.computeSummary(entries, sessions, covenants);

    const renderBars = (items, colorClass = '') => {
      if (!items || items.length === 0) {
        return '<p class="text-sm text-muted">لا توجد بيانات كافية للتحليل بعد.</p>';
      }
      return items
        .slice(0, 7)
        .map(
          (item) => `
          <div class="bar-row">
            <div class="bar-meta">
              <span>${escapeHTML(item.label)}</span>
              <strong>${item.count} (${item.percent}%)</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill ${colorClass}" style="width:${Math.max(item.count > 0 ? 6 : 0, item.percent)}%"></div>
            </div>
          </div>`
        )
        .join('');
    };

    const catEl = document.getElementById('analytics-categories');
    const trigEl = document.getElementById('analytics-triggers');
    const timeEl = document.getElementById('analytics-time-periods');
    const trendEl = document.getElementById('analytics-trend-chart');
    const insightsEl = document.getElementById('analytics-insights-list');

    if (catEl) catEl.innerHTML = renderBars(stats.categories);
    if (trigEl) trigEl.innerHTML = renderBars(stats.triggers, 'gold');
    if (timeEl) timeEl.innerHTML = renderBars(stats.timePeriods, 'info');

    if (trendEl) {
      const maxVal = Math.max(1, ...stats.trend14.map((d) => d.count));
      trendEl.innerHTML = stats.trend14
        .map((d) => {
          const pct = Math.round((d.count / maxVal) * 100);
          return `
            <div class="trend-col" title="${escapeHTML(d.isoDay)}: ${d.count} وقفة">
              <div class="trend-bar ${d.count > 0 ? 'has-value' : ''}" style="height:${d.count > 0 ? Math.max(14, pct) : 5}%"></div>
              <span class="trend-label">${escapeHTML(d.label)}</span>
            </div>`;
        })
        .join('');
    }

    if (insightsEl) {
      insightsEl.innerHTML = stats.insights
        .map((txt) => `<div class="insight-box">💡 ${escapeHTML(txt)}</div>`)
        .join('');
    }
  }

  function renderCovenantsView() {
    const covenants = Manasat.Storage.getCovenants();
    const listEl = document.getElementById('covenants-list');
    if (!listEl) return;

    const today = new Date().toISOString().slice(0, 10);

    if (covenants.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🤝</div>
          <p style="font-weight:600;margin-bottom:0.35rem;">لم تكتب أي عهد عملي بعد</p>
          <p class="text-sm text-muted">اكتب عهداً واضحاً وبسيطاً مع نفسك وتابع ثباتك يوماً بيوم.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = covenants
      .map((c) => {
        const checkedToday = c.lastCheckedDate === today;
        return `
          <article class="card covenant-card">
            <div class="flex-between">
              <h3 style="margin:0;">${escapeHTML(c.title)}</h3>
              <span class="streak-pill">🔥 ${c.streakDays || 0} يوم ثبات</span>
            </div>
            ${
              c.replacementHabit
                ? `<p class="text-sm text-secondary" style="margin:0;"><strong>العادة البديلة الصالحة:</strong> ${escapeHTML(c.replacementHabit)}</p>`
                : ''
            }
            ${c.notes ? `<p class="text-xs text-muted" style="margin:0;">${escapeHTML(c.notes)}</p>` : ''}
            <div class="flex-between" style="padding-top:0.5rem;border-top:1px dashed var(--border-subtle);">
              <span class="text-xs text-muted">أفضل سلسلة ثبات: ${c.bestStreakDays || 0} يوم • البداية: ${escapeHTML(c.startDate)}</span>
              <div class="flex-row">
                <button type="button" class="btn btn-sm ${checkedToday ? 'btn-secondary' : 'btn-primary'}" data-action="checkin-covenant" data-id="${escapeHTML(c.id)}" ${checkedToday ? 'disabled' : ''}>
                  ${checkedToday ? '✓ تم توثيق ثبات اليوم' : '✓ ثبتّ اليوم بفضل الله'}
                </button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="reset-covenant" data-id="${escapeHTML(c.id)}">تصفير العدّاد</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="delete-covenant" data-id="${escapeHTML(c.id)}">حذف</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderSpiritualView() {
    const listEl = document.getElementById('spiritual-library-list');
    if (!listEl) return;

    const filterType = document.getElementById('spiritual-type-filter')?.value || 'all';
    const items = Manasat.SpiritualData.getAll().filter(
      (i) => filterType === 'all' || i.type === filterType
    );

    listEl.innerHTML = items
      .map(
        (item) => `
        <article class="card spiritual-card">
          <div class="flex-between">
            <span class="spiritual-tag">${item.type === 'quran' ? '📖 قرآن كريم' : '✨ رواية مأثورة'} • ${escapeHTML(item.themeLabel)}</span>
            ${
              item.custom
                ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-spiritual" data-id="${escapeHTML(item.id)}">حذف</button>`
                : ''
            }
          </div>
          <p class="spiritual-text" style="font-size:calc(1.22rem * var(--font-scale));">${escapeHTML(item.text)}</p>
          <div class="spiritual-source">${escapeHTML(item.source)}</div>
        </article>`
      )
      .join('');
  }

  async function populateSettingsView() {
    const settings = Manasat.Storage.getSettings();
    const syncCfg = await Manasat.GitHubSync.loadSyncConfigAsync();
    const vaultStatus = Manasat.Storage.getVaultSecurityStatus();

    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
    };
    const setChk = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(v);
    };

    setVal('setting-theme', settings.theme || 'light');
    setVal('setting-font-scale', String(settings.fontScale || 1));
    setVal('setting-hijri-offset', String(settings.hijriOffsetDays ?? 0));
    setVal('setting-autolock', String(settings.autoLockMinutes ?? 5));
    setChk('setting-quick-switcher', settings.showQuickSwitcher !== false);

    const invBox = document.getElementById('backup-inventory-box');
    if (invBox && Manasat.Storage.getBackupInventorySummary) {
      const inv = Manasat.Storage.getBackupInventorySummary();
      invBox.innerHTML = `
        <div class="backup-inv-item"><span>🌿 منصة الذنوب</span><strong>${inv.dhunubEntries} وقفة • ${inv.dhunubCovenants} عهد • ${inv.dhunubSessions} جلسة</strong></div>
        <div class="backup-inv-item"><span>🎯 أهداف 2027</span><strong>${inv.goals2027Goals} هدف • ${inv.goals2027Logs} يومية • ${inv.goals2027TodayTasks} مهمة يومية</strong></div>
        <div class="backup-inv-item"><span>✨ منصة الشكر</span><strong>${inv.shukrGratitudes} نعمة • ${inv.shukrStories} موقف لطف</strong></div>
        <div class="backup-inv-item"><span>🧭 منصة البصيرة</span><strong>${inv.basiraExperiences} تجربة • ${inv.basiraCapsules} كبسولة • ${inv.synapseLinks} رابط</strong></div>
      `;
    }
    setChk('setting-lock-enabled', Manasat.Auth.isLockEnabled());
    setChk('setting-encrypt-vault', settings.encryptLocalVault);
    setChk('setting-aes-sync', settings.enableAesSync);
    setChk('setting-autosync-gist', settings.autoSyncGist);
    setChk('setting-pdf-hide-details', settings.hideDetailsInPdf);

    const vaultTextEl = document.getElementById('vault-security-status');
    if (vaultTextEl) {
      vaultTextEl.textContent = vaultStatus.label;
      vaultTextEl.style.color = vaultStatus.encrypted ? 'var(--status-success)' : 'var(--text-muted)';
    }

    setVal('gh-token-input', syncCfg.token || '');
    setVal('gh-gist-id-input', syncCfg.gistId || '');

    const tokBadge = document.getElementById('gh-token-enc-badge');
    if (tokBadge) {
      if (syncCfg.token && syncCfg.tokenEncrypted) {
        tokBadge.textContent = '🔐 محفوظ ومشفّر بـ AES-GCM داخل IndexedDB';
        tokBadge.style.color = 'var(--status-success)';
      } else if (syncCfg.token) {
        tokBadge.textContent = 'محفوظ محلياً داخل IndexedDB (يُشفّر تلقائياً على HTTPS)';
        tokBadge.style.color = 'var(--text-muted)';
      } else {
        tokBadge.textContent = '';
      }
    }

    const lastSyncEl = document.getElementById('gh-last-sync-text');
    if (lastSyncEl) {
      lastSyncEl.textContent = syncCfg.lastSyncAt
        ? `آخر مزامنة: ${Manasat.SessionTimer.formatGregorianDate(new Date(syncCfg.lastSyncAt))} — ${Manasat.SessionTimer.formatTime(new Date(syncCfg.lastSyncAt))}`
        : 'لم تُجرَ أي مزامنة سحابية بعد.';
    }

    global.ManasatCore?.refreshPdfScopeSelect?.();

    const bioStatusEl = document.getElementById('biometric-status-text');
    const bioEnableBtn = document.getElementById('biometric-enable-btn');
    const bioDisableBtn = document.getElementById('biometric-disable-btn');
    if (bioStatusEl && bioEnableBtn && bioDisableBtn) {
      const enabled = Manasat.Auth.isBiometricEnabled();
      const support = await Manasat.Auth.checkBiometricSupport();
      if (enabled && support.supported) {
        bioStatusEl.textContent = '✓ بصمة الهاتف مفعّلة ومرتبطة بهذا الجهاز بجانب كلمة السر.';
        bioStatusEl.style.color = 'var(--status-success)';
        bioEnableBtn.classList.add('hidden');
        bioDisableBtn.classList.remove('hidden');
      } else if (support.supported) {
        bioStatusEl.textContent = 'مستشعر البصمة متاح ومستعد للتفعيل الفوري مع كلمة السر.';
        bioStatusEl.style.color = 'var(--text-secondary)';
        bioEnableBtn.classList.remove('hidden');
        bioEnableBtn.disabled = false;
        bioDisableBtn.classList.add('hidden');
      } else {
        bioStatusEl.textContent = support.reason;
        bioStatusEl.style.color = 'var(--text-muted)';
        bioEnableBtn.classList.remove('hidden');
        bioDisableBtn.classList.toggle('hidden', !enabled);
      }
    }
  }

  function hydrateStaticSelects() {
    const filterCat = document.getElementById('filter-category');
    if (filterCat) {
      filterCat.innerHTML =
        '<option value="all">جميع التصنيفات</option>' +
        CATEGORIES.map((c) => `<option value="${c.id}">${c.icon} ${c.label}</option>`).join('');
    }
    const filterStatus = document.getElementById('filter-status');
    if (filterStatus) {
      filterStatus.innerHTML =
        '<option value="all">جميع الحالات</option>' +
        STATUSES.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
    }
  }

  function refreshAll() {
    const settings = Manasat.Storage.getSettings();
    applyVisualSettings(settings);
    Manasat.SessionTimer.refreshClock();
    renderDashboard();
    renderLogView();
    renderAnalyticsView();
    renderCovenantsView();
    renderSpiritualView();
    populateSettingsView();
    if (currentView === 'hashtags') renderHashtagsManagerView();
    if (global.ManasatCore && global.ManasatCore.renderSideShelf) global.ManasatCore.renderSideShelf();
    if (global.ManasatCore && global.ManasatCore.renderTodayPulse) global.ManasatCore.renderTodayPulse();
  }

  function setFilter(key, value) {
    activeFilters[key] = value;
    renderLogView();
  }

  function resetFilters() {
    activeFilters = { search: '', category: 'all', status: 'all', hashtag: '' };
    const s = document.getElementById('filter-search');
    const c = document.getElementById('filter-category');
    const st = document.getElementById('filter-status');
    if (s) s.value = '';
    if (c) c.value = 'all';
    if (st) st.value = 'all';
    renderLogView();
  }

  function setHashtagManagerSearch(val) {
    hashtagManagerSearch = val || '';
    renderHashtagsManagerView();
  }

  function nextWisdom() {
    renderSpiritualHero(Manasat.SpiritualData.getRandom(currentWisdomId));
  }

  Manasat.UI = {
    toast,
    showModal,
    showChoiceModal,
    isModalOpen,
    initHistoryGuard,
    pushShellHistory: safePushHistory,
    replaceShellHistory,
    popShellHistorySilent,
    enableSubpageSwipeBack,
    applyVisualSettings,
    switchView,
    goBack,
    renderSpiritualHero,
    nextWisdom,
    openEntryPage,
    openEntryPageWithPreset,
    syncEntryInputsToDraft,
    scheduleDraftAutoSave,
    flushDraftAutoSave,
    buildOccurredAtIso,
    setOccurrenceDateMode,
    setOccurrenceDaysAgo,
    setOccurrenceTime,
    setOccurrenceDateExact,
    renderEntryPage,
    renderEntrySelectors,
    renderEntryHashtagChips,
    renderTagSuggestions,
    addEntryHashtag,
    renderEntryTodos,
    addDraftTodo,
    toggleDraftTodo,
    deleteDraftTodo,
    renderIstighfarMini,
    incrementIstighfar,
    cycleIstighfarFormula,
    setIstighfarGoal,
    resetIstighfar,
    renderDashboardIstighfar,
    incrementDashIstighfar,
    cycleDashIstighfarFormula,
    setDashIstighfarGoal,
    resetDashIstighfar,
    openActionPlanBranch,
    syncBranchInputsToDraft,
    persistDirectBranch,
    renderActionPlanBranch,
    openHashtagsManager,
    renderHashtagsManagerView,
    setHashtagManagerSearch,
    hydrateStaticSelects,
    refreshAll,
    setFilter,
    resetFilters,
    setSaveEntryHandler: (fn) => { saveEntryHandler = fn; },
    getEntryDraft: () => entryDraft,
    getBranchMode: () => branchMode,
  };
})(window);
