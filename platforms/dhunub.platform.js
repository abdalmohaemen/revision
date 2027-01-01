/**
 * dhunub.platform.js — «منصة الذنوب» (v2.0.0 — Standalone Modular & Minimalist)
 * منصة مستقلة تماماً بملف واحد لبيئة ManasatCore v6.0
 * - 100% متوافقة مع بيانات الخزنة الحالية (الوقفات، العهود، الجلسات، الهاشتاجات، النفحات، وعدّاد الاستغفار)
 * - تصميم هادئ فائق النظافة (Professionally Simple) مع إفصاح تدريجي للمحفّزات وخطة الإصلاح
 * - تضم جلسة محاسبة النفس (المؤقت الوحيد في المنظومة) + صفحة الوقفة المستقلة + فرع خطة الإصلاح الداخلي
 * - تكامل كامل مع البصيرة (تقطير قاعدة)، الشكر (خزانة اللطف)، أهداف 2027 (ترحيل مهام)، والروابط العكسية
 */
(function (root) {
  'use strict';

  const ISTIGHFAR_FORMULAS = [
    'أستغفر الله ربي وأتوب إليه',
    'اللهم اغفر لي وتب عليّ إنك أنت التواب الرحيم',
    'لا إله إلا أنت سبحانك إني كنت من الظالمين',
  ];
  const ISTIGHFAR_GOALS = [33, 70, 100];

  function toLocalYMD(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function toLocalHM(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function dateDaysAgoYMD(days) {
    const d = new Date();
    d.setDate(d.getDate() - Math.max(0, Number(days) || 0));
    return toLocalYMD(d);
  }

  function diffDaysFromToday(ymd) {
    if (!ymd) return 0;
    const [y, m, d] = ymd.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today - target) / 86400000);
  }

  function buildOccurredAtIso(ymd, hm) {
    const [y, m, d] = (ymd || toLocalYMD()).split('-').map(Number);
    const [hh, mm] = (hm || '12:00').split(':').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
    return Number.isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
  }

  function detectDateMode(ymd, isNow) {
    if (isNow) return 'now';
    const diff = diffDaysFromToday(ymd);
    if (diff === 0) return 'today';
    if (diff === 1) return 'yesterday';
    if (diff > 1 && diff <= 30) return 'days_ago';
    return 'exact';
  }

  // الحالة الداخلية أثناء التركيب
  let _host = null;
  let _core = null;
  let _M = null; // window.Manasat
  let _activeTab = 'dashboard'; // 'dashboard' | 'log' | 'covenants' | 'analytics' | 'spiritual'
  let _subMode = null; // null | 'entry' | 'action-plan' | 'hashtags'

  // فلاتر السجل والنفحات وإدارة الهاشتاجات
  let _logSearch = '';
  let _logStatus = 'all';
  let _logCategory = 'all';
  let _logTag = '';
  let _logFiltersOpen = false;
  let _spFilter = 'all';
  let _hmSearch = '';
  let _wisdomId = '';

  // حالة محرر الوقفة + فرع خطة الإصلاح الداخلي
  let _draft = null;
  let _initialSnap = '';
  let _branchMode = 'draft'; // 'draft' | 'direct'
  let _directEntryId = null;
  let _draftTimer = null;
  let _exitModalOpen = false;
  let _inlineLutfStory = null;
  let _cleanupFns = [];

  function createBlankDraft() {
    const now = new Date();
    return {
      editingId: null,
      title: '',
      category: 'other',
      status: 'reviewing',
      severity: 2,
      details: '',
      remedyNotes: '',
      ifThenPlan: '',
      selectedTriggers: [],
      selectedRemedies: [],
      hashtags: [],
      todos: [],
      dateMode: 'now',
      occurredDate: toLocalYMD(now),
      occurredTime: toLocalHM(now),
      istighfarCount: 0,
      istighfarGoal: 33,
      istighfarFormulaIdx: 0,
      sourceRef: null,
    };
  }

  function draftSnap(d) {
    return JSON.stringify({
      editingId: d.editingId || null,
      title: String(d.title || '').trim(),
      category: d.category || 'other',
      status: d.status || 'reviewing',
      severity: Number(d.severity || 2),
      details: String(d.details || '').trim(),
      remedyNotes: String(d.remedyNotes || '').trim(),
      ifThenPlan: String(d.ifThenPlan || '').trim(),
      selectedTriggers: [...(d.selectedTriggers || [])],
      selectedRemedies: [...(d.selectedRemedies || [])],
      hashtags: [...(d.hashtags || [])],
      todos: (d.todos || []).map((t) => ({ id: t.id, text: t.text, done: Boolean(t.done) })),
      occurredDate: d.occurredDate || '',
      occurredTime: d.occurredTime || '',
      istighfarCount: Number(d.istighfarCount || 0),
    });
  }

  function syncDraftInputs() {
    if (!_host || !_draft) return;
    const q = (s) => _host.querySelector(s);
    if (q('#dh-e-title')) _draft.title = q('#dh-e-title').value;
    if (q('#dh-e-details')) _draft.details = q('#dh-e-details').value;
    if (q('#dh-e-remedy-notes')) _draft.remedyNotes = q('#dh-e-remedy-notes').value;
    if (q('#dh-e-ifthen')) _draft.ifThenPlan = q('#dh-e-ifthen').value;
    if (q('#dh-e-date-exact') && q('#dh-e-date-exact').value) _draft.occurredDate = q('#dh-e-date-exact').value;
    if (q('#dh-e-time') && q('#dh-e-time').value) _draft.occurredTime = q('#dh-e-time').value;
  }

  function isDraftDirty() {
    if (!_draft) return false;
    syncDraftInputs();
    return draftSnap(_draft) !== _initialSnap;
  }

  function scheduleDraftAutoSave(immediate = false) {
    clearTimeout(_draftTimer);
    const saveNow = () => {
      if (_subMode !== 'entry' || !_draft) return;
      syncDraftInputs();
      if (_draft.title.trim() || _draft.details.trim() || _draft.remedyNotes.trim() || (_draft.todos || []).length > 0) {
        _M.Storage.saveEntryDraft(_draft);
        const pill = _host?.querySelector('#dh-autosave-pill');
        if (pill) {
          pill.classList.remove('hidden', 'saving');
          pill.textContent = '✓ حُفظت المسودة';
        }
      }
    };
    if (immediate) {
      saveNow();
      return;
    }
    const pill = _host?.querySelector('#dh-autosave-pill');
    if (pill) {
      pill.classList.remove('hidden');
      pill.classList.add('saving');
      pill.textContent = 'جارٍ الحفظ...';
    }
    _draftTimer = setTimeout(saveNow, 280);
  }

  function syncMobileChrome() {
    if (!_core || !_M) return;
    if (_subMode) {
      _core.ui.setBottomNav(null);
      _core.ui.setFab(null);
      return;
    }
    const entries = _M.Storage.getEntries();
    const openCount = entries.filter((e) => e.status === 'pending' || e.status === 'reviewing').length;

    _core.ui.setBottomNav(
      [
        { id: 'dashboard', icon: '🌿', label: 'السكينة', active: _activeTab === 'dashboard' },
        { id: 'log', icon: '📋', label: 'السجل', badge: openCount || '', active: _activeTab === 'log' },
        { id: 'covenants', icon: '🤝', label: 'العهود', active: _activeTab === 'covenants' },
        { id: 'analytics', icon: '📈', label: 'التحليل', active: _activeTab === 'analytics' },
        { id: 'spiritual', icon: '✨', label: 'النفحات', active: _activeTab === 'spiritual' },
      ],
      (tabId) => {
        _activeTab = tabId;
        render();
      }
    );

    _core.ui.setFab({
      icon: '+',
      label: 'وقفة جديدة',
      onClick: () => openEntryPage(null),
    });
  }

  /* ========================================================================
     فتح وحفظ صفحة الوقفة المستقلة + فرع خطة الإصلاح + إدارة الهاشتاجات
     ======================================================================== */
  function openEntryPage(entryId = null, resumeDraft = false) {
    _inlineLutfStory = null;
    _branchMode = 'draft';
    const saved = _M.Storage.loadEntryDraft();

    if (resumeDraft && saved) {
      _draft = { ...createBlankDraft(), ...saved };
      _initialSnap = draftSnap(createBlankDraft());
    } else if (entryId) {
      const entry = _M.Storage.getEntries().find((e) => e.id === entryId);
      if (!entry) return;
      const dt = new Date(entry.occurredAt || entry.createdAt);
      const ymd = toLocalYMD(dt);
      _draft = {
        ...createBlankDraft(),
        editingId: entry.id,
        title: entry.title || '',
        category: entry.category || 'other',
        status: entry.status || 'reviewing',
        severity: Number(entry.severity || 2),
        details: entry.details || '',
        remedyNotes: entry.remedyNotes || '',
        ifThenPlan: entry.ifThenPlan || '',
        selectedTriggers: [...(entry.triggers || [])],
        selectedRemedies: [...(entry.remedyPlan || [])],
        hashtags: [...(entry.hashtags || [])],
        todos: Array.isArray(entry.todos) ? entry.todos.map((t) => ({ ...t })) : [],
        occurredDate: ymd,
        occurredTime: toLocalHM(dt),
        dateMode: detectDateMode(ymd, false),
        istighfarCount: Number(entry.istighfarCount || 0),
        istighfarGoal: Number(entry.istighfarGoal || 33),
        istighfarFormulaIdx: Number(entry.istighfarFormulaIdx || 0),
      };
      _initialSnap = draftSnap(_draft);
    } else {
      const blank = createBlankDraft();
      _initialSnap = draftSnap(blank);
      if (saved && !saved.editingId && (saved.title || saved.details)) {
        _draft = { ...blank, ...saved };
        _core.ui.toast('تم استرجاع المسودة تلقائياً.', 'info', 2000);
      } else {
        _draft = blank;
      }
    }

    _subMode = 'entry';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      if (isDraftDirty()) {
        requestCloseEntryPage();
        return false;
      }
      _subMode = null;
      _draft = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
    setTimeout(() => _host?.querySelector('#dh-e-title')?.focus(), 50);
  }

  function openEntryPageWithPreset(preset = {}) {
    _inlineLutfStory = null;
    _branchMode = 'draft';
    const blank = createBlankDraft();
    _initialSnap = draftSnap(blank);
    const ymd = preset.date || blank.occurredDate;
    _draft = {
      ...blank,
      title: String(preset.title || '').trim(),
      category: preset.category || 'other',
      details: String(preset.details || '').trim(),
      selectedTriggers: Array.isArray(preset.triggers) ? [...preset.triggers] : [],
      hashtags: Array.isArray(preset.hashtags) ? _core.hashtags.deduplicateTags(preset.hashtags) : [],
      occurredDate: ymd,
      dateMode: detectDateMode(ymd, ymd === toLocalYMD()),
      sourceRef: preset.sourceRef || null,
    };

    _subMode = 'entry';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      if (isDraftDirty()) {
        requestCloseEntryPage();
        return false;
      }
      _subMode = null;
      _draft = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
  }

  async function saveEntryFromEditor() {
    syncDraftInputs();
    const tagInp = _host?.querySelector('#dh-e-tag-input');
    if (tagInp && tagInp.value.trim()) {
      const clean = _core.hashtags.cleanTagLabel(tagInp.value);
      if (clean) _draft.hashtags = _core.hashtags.deduplicateTags([..._draft.hashtags, clean]);
      tagInp.value = '';
    }

    const title = String(_draft.title || '').trim();
    if (!title) {
      _core.ui.toast('اكتب عنوان الوقفة أولاً.', 'warning');
      _host?.querySelector('#dh-e-title')?.focus();
      return false;
    }

    const inlineTags = _M.Hashtags.extractTagsFromText(`${title} ${_draft.details} ${_draft.remedyNotes}`);
    const allTags = _M.Hashtags.deduplicateTags([...(_draft.hashtags || []), ...inlineTags]);
    const occurredAt =
      _draft.dateMode === 'now'
        ? new Date().toISOString()
        : buildOccurredAtIso(_draft.occurredDate, _draft.occurredTime);

    const savedEntry = await _M.Storage.saveEntry({
      id: _draft.editingId,
      title,
      category: _draft.category || 'other',
      status: _draft.status || 'reviewing',
      severity: Number(_draft.severity || 2),
      details: String(_draft.details || '').trim(),
      remedyNotes: String(_draft.remedyNotes || '').trim(),
      ifThenPlan: String(_draft.ifThenPlan || '').trim(),
      triggers: _draft.selectedTriggers || [],
      remedyPlan: _draft.selectedRemedies || [],
      hashtags: allTags,
      todos: _draft.todos || [],
      occurredAt,
      istighfarCount: Number(_draft.istighfarCount || 0),
      istighfarGoal: Number(_draft.istighfarGoal || 33),
      istighfarFormulaIdx: Number(_draft.istighfarFormulaIdx || 0),
    });

    if (_draft.sourceRef && savedEntry && savedEntry.id && _core.links?.add) {
      await _core.links.add(
        _draft.sourceRef,
        { platformId: 'dhunub', type: 'entry', id: savedEntry.id, label: savedEntry.title },
        'accountability'
      );
    }

    _M.SessionTimer.recordEntryInSession();
    _M.Storage.clearEntryDraft();
    _subMode = null;
    _draft = null;
    _core.nav.closeSubpage(false);
    _core.refreshShelf();
    render();
    _core.ui.haptic(20);
    _core.ui.toast('تم حفظ الوقفة بنجاح.', 'success', 2200);
    return true;
  }

  async function requestCloseEntryPage() {
    if (_exitModalOpen) return false;
    if (isDraftDirty()) {
      _exitModalOpen = true;
      const choice = await _core.ui.choiceModal({
        title: 'تأكيد الخروج من الوقفة',
        message: 'لديك تعديلات غير محفوظة في هذه الوقفة.',
        choices: [
          { value: 'save', label: '✓ حفظ الوقفة والخروج', variant: 'btn-primary' },
          { value: 'discard', label: 'الخروج بدون حفظ', variant: 'btn-danger' },
          { value: 'stay', label: 'البقاء واستكمال الكتابة', variant: 'btn-secondary' },
        ],
      });
      _exitModalOpen = false;
      if (choice === 'save') return await saveEntryFromEditor();
      if (choice === 'discard') {
        _M.Storage.clearEntryDraft();
        _subMode = null;
        _draft = null;
        _core.nav.closeSubpage(false);
        render();
        return true;
      }
      return false;
    }
    _subMode = null;
    _draft = null;
    _core.nav.closeSubpage(false);
    render();
    return true;
  }

  function openActionPlanBranch(entryId = null) {
    if (entryId) {
      const entry = _M.Storage.getEntries().find((e) => e.id === entryId);
      if (!entry) return;
      _branchMode = 'direct';
      _directEntryId = entry.id;
      _draft = {
        ...createBlankDraft(),
        editingId: entry.id,
        title: entry.title || '',
        remedyNotes: entry.remedyNotes || '',
        ifThenPlan: entry.ifThenPlan || '',
        selectedRemedies: [...(entry.remedyPlan || [])],
        todos: Array.isArray(entry.todos) ? entry.todos.map((t) => ({ ...t })) : [],
      };
    } else {
      syncDraftInputs();
      _branchMode = 'draft';
      _directEntryId = null;
    }

    _subMode = 'action-plan';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      syncBranchInputs();
      if (_branchMode === 'direct') {
        persistDirectBranch();
        _subMode = null;
        _draft = null;
        _core.nav.setSubpageMode(false);
      } else {
        _subMode = 'entry';
      }
      render();
      return true;
    });
    render();
  }

  function syncBranchInputs() {
    if (!_host || !_draft) return;
    const n = _host.querySelector('#dh-br-notes');
    const it = _host.querySelector('#dh-br-ifthen');
    if (n) _draft.remedyNotes = n.value;
    if (it) _draft.ifThenPlan = it.value;
  }

  async function persistDirectBranch() {
    if (_branchMode !== 'direct' || !_directEntryId || !_draft) return;
    const entry = _M.Storage.getEntries().find((e) => e.id === _directEntryId);
    if (!entry) return;
    await _M.Storage.saveEntry({
      ...entry,
      remedyPlan: _draft.selectedRemedies || [],
      remedyNotes: String(_draft.remedyNotes || '').trim(),
      ifThenPlan: String(_draft.ifThenPlan || '').trim(),
      todos: _draft.todos || [],
    });
  }

  function closeActionPlanBranch() {
    syncBranchInputs();
    if (_branchMode === 'direct') {
      persistDirectBranch();
      _subMode = null;
      _draft = null;
      _core.nav.closeSubpage(false);
      render();
      _core.ui.toast('تم حفظ خطة الإصلاح والمهام.', 'success', 2000);
    } else {
      scheduleDraftAutoSave(true);
      _subMode = 'entry';
      _core.nav.closeSubpage(false);
      render();
    }
  }

  function openHashtagsManager() {
    _subMode = 'hashtags';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      _subMode = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
  }

  /* ========================================================================
     تحديثات DOM الجراحية (الاستغفار، المهام، الهاشتاجات، محدد الوقت)
     ======================================================================== */
  function patchDashIstighfarOnly() {
    if (!_host) return;
    const st = _M.Storage.loadDashIstighfar();
    const circ = 2 * Math.PI * 27;
    const ratio = Math.min(1, (st.count || 0) / Math.max(1, st.goal || 33));
    const formulaBtn = _host.querySelector('#dh-dash-ist-formula');
    const numEl = _host.querySelector('#dh-dash-ist-num');
    const denEl = _host.querySelector('#dh-dash-ist-den');
    const ringEl = _host.querySelector('#dh-dash-ist-ring');

    if (formulaBtn) formulaBtn.textContent = ISTIGHFAR_FORMULAS[st.formulaIdx % ISTIGHFAR_FORMULAS.length];
    if (numEl) numEl.textContent = String(st.count || 0);
    if (denEl) denEl.textContent = `/ ${st.goal || 33}`;
    if (ringEl) {
      ringEl.style.strokeDasharray = circ.toFixed(2);
      ringEl.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
    }
    _host.querySelectorAll('[data-dh-dist-goal]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.dhDistGoal) === Number(st.goal || 33));
    });
  }

  function patchEntryIstighfarOnly() {
    if (!_host || !_draft) return;
    const circ = 2 * Math.PI * 46;
    const ratio = Math.min(1, (_draft.istighfarCount || 0) / Math.max(1, _draft.istighfarGoal || 33));
    const formulaBtn = _host.querySelector('#dh-e-ist-formula');
    const numEl = _host.querySelector('#dh-e-ist-num');
    const denEl = _host.querySelector('#dh-e-ist-den');
    const ringEl = _host.querySelector('#dh-e-ist-ring');

    if (formulaBtn) formulaBtn.textContent = ISTIGHFAR_FORMULAS[_draft.istighfarFormulaIdx % ISTIGHFAR_FORMULAS.length];
    if (numEl) numEl.textContent = String(_draft.istighfarCount || 0);
    if (denEl) denEl.textContent = `/ ${_draft.istighfarGoal || 33}`;
    if (ringEl) {
      ringEl.style.strokeDasharray = circ.toFixed(2);
      ringEl.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
    }
    _host.querySelectorAll('[data-dh-eist-goal]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.dhEistGoal) === Number(_draft.istighfarGoal || 33));
    });
  }

  function buildTodoRowsHTML(todos) {
    const esc = _core.ui.escapeHTML;
    const can2027 = _core.intents?.canHandle?.('goals2027', 'add-task');
    if (!todos || todos.length === 0) {
      return '<p class="text-xs text-muted" style="margin:0;">لا توجد خطوات عملية مضافة بعد.</p>';
    }
    return todos
      .map(
        (t) => `
        <div class="todo-item ${t.done ? 'done' : ''}">
          <button type="button" class="todo-check" data-dh-todo-toggle="${esc(t.id)}">${t.done ? '✓' : ''}</button>
          <span class="todo-text">${esc(t.text)}</span>
          ${can2027 ? `<button type="button" class="todo-del-btn" data-dh-todo-to-2027="${esc(t.id)}" title="ترحيل كمهمة في أهداف 2027">🎯</button>` : ''}
          <button type="button" class="todo-del-btn" data-dh-todo-del="${esc(t.id)}" aria-label="حذف">✕</button>
        </div>`
      )
      .join('');
  }

  function patchTodosListOnly() {
    if (!_host || !_draft) return;
    const html = buildTodoRowsHTML(_draft.todos);
    const eList = _host.querySelector('#dh-e-todos-list');
    const bList = _host.querySelector('#dh-br-todos-list');
    if (eList) eList.innerHTML = html;
    if (bList) bList.innerHTML = html;
  }

  function patchEntryTagsOnly() {
    if (!_host || !_draft) return;
    const esc = _core.ui.escapeHTML;
    const wrap = _host.querySelector('#dh-e-tags-chips');
    if (wrap) {
      wrap.innerHTML = (_draft.hashtags || [])
        .map((t, i) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-dh-rm-tag="${i}">×</button></span>`)
        .join('');
    }
  }

  function patchEntryOccurrenceOnly() {
    if (!_host || !_draft) return;
    _host.querySelectorAll('[data-dh-dmode]').forEach((b) => {
      b.classList.toggle('selected', b.dataset.dhDmode === _draft.dateMode);
    });
    _host.querySelector('#dh-e-days-wrap')?.classList.toggle('hidden', _draft.dateMode !== 'days_ago');
    _host.querySelector('#dh-e-exact-wrap')?.classList.toggle('hidden', _draft.dateMode !== 'exact');
    const prev = _host.querySelector('#dh-e-occ-preview');
    if (prev) {
      const dt = _draft.dateMode === 'now' ? new Date() : new Date(buildOccurredAtIso(_draft.occurredDate, _draft.occurredTime));
      prev.textContent = `${_M.SessionTimer.formatGregorianDate(dt)} • ${_M.SessionTimer.formatTime(dt)}`;
    }
  }

  /* ========================================================================
     بطاقة الوقفة النظيفة + شاشات التبويبات الـ 5 + الصفحات الفرعية
     ======================================================================== */
  function statusBadgeHTML(status) {
    const map = {
      repented: ['badge-repented', 'تمت التوبة'],
      reviewing: ['badge-reviewing', 'يتم المراجعة'],
      in_progress: ['badge-progress', 'في طريق الإصلاح'],
      pending: ['badge-pending', 'تحتاج وقفة'],
    };
    const [cls, lbl] = map[status] || ['badge-neutral', status];
    return `<span class="badge ${cls}">${lbl}</span>`;
  }

  function renderEntryCard(e) {
    const esc = _core.ui.escapeHTML;
    const dt = new Date(e.occurredAt || e.createdAt);
    const dateStr = `${_M.SessionTimer.formatGregorianDate(dt)} • ${_M.SessionTimer.formatTime(dt)}`;
    const cat = _M.Config.CATEGORIES.find((c) => c.id === e.category) || { icon: '•', label: 'أخرى' };
    const todos = Array.isArray(e.todos) ? e.todos : [];
    const doneTodos = todos.filter((t) => t.done).length;
    const tagsHtml = (e.hashtags || []).slice(0, 4).map((t) => `<button type="button" class="hashtag-chip" data-dh-pick-logtag="${esc(t)}">#${esc(t)}</button>`).join('');

    return `
      <article class="entry-card" data-dh-open-entry="${esc(e.id)}">
        <div class="flex-between" style="margin-bottom:0.4rem;">
          <div class="flex-row" style="gap:0.3rem;">
            ${statusBadgeHTML(e.status)}
            <span class="badge badge-neutral">${cat.icon} ${esc(cat.label)}</span>
          </div>
          <span class="text-xs text-muted">${esc(dateStr)}</span>
        </div>
        <h3 class="entry-title">${esc(e.title)}</h3>
        ${e.details ? `<p class="entry-excerpt">${esc(e.details)}</p>` : ''}
        <div class="entry-footer">
          <div class="flex-row" style="gap:0.3rem;">
            ${tagsHtml}
            ${todos.length > 0 ? `<span class="text-xs text-muted">☑️ ${doneTodos}/${todos.length}</span>` : ''}
          </div>
          <div class="flex-row" style="gap:0.25rem;">
            ${e.status !== 'repented' ? `<button type="button" class="btn btn-sm btn-ghost" data-dh-quick-repent="${esc(e.id)}" title="تحديد: تمت التوبة">✓</button>` : ''}
            <button type="button" class="btn btn-sm btn-ghost" data-dh-open-branch="${esc(e.id)}" title="خطة الإصلاح والمهام">الخطة</button>
            <button type="button" class="btn btn-sm btn-secondary" data-dh-open-entry="${esc(e.id)}">فتح</button>
          </div>
        </div>
      </article>`;
  }

  function renderDashboardTab() {
    const esc = _core.ui.escapeHTML;
    const entries = _M.Storage.getEntries();
    const covenants = _M.Storage.getCovenants();
    const sessions = _M.Storage.getSessions();
    const stats = _M.Analytics.computeSummary(entries, sessions, covenants, entries);
    const wisdom = _M.SpiritualData.getAllItems().find((x) => x.id === _wisdomId) || _M.SpiritualData.getDailyWisdom();
    _wisdomId = wisdom.id;

    const savedDraft = _M.Storage.loadEntryDraft();
    const hasDraft = Boolean(savedDraft && (savedDraft.title || savedDraft.details));
    const ist = _M.Storage.loadDashIstighfar();
    const circ = 2 * Math.PI * 27;
    const dashOffset = (circ * (1 - Math.min(1, (ist.count || 0) / Math.max(1, ist.goal || 33)))).toFixed(2);
    const now = new Date();

    return `
      <div class="stack" style="gap:0.8rem;">
        <!-- شريط التاريخ وجلسة محاسبة النفس (المؤقت الوحيد في المنظومة) -->
        <div class="muhasaba-bar">
          <div class="muhasaba-date-meta">
            <strong id="hijri-date-display">${esc(_M.SessionTimer.formatHijriDate(now))}</strong>
            <span>•</span>
            <span id="greg-date-display">${esc(_M.SessionTimer.formatGregorianDate(now))}</span>
          </div>
          <div class="flex-row" style="gap:0.35rem;">
            <span id="session-pulse-dot" class="pulse-dot hidden"></span>
            <span id="session-timer-text" class="timer-readout" style="font-size:var(--text-xs);">00:00</span>
            <button type="button" id="session-toggle-btn" class="btn btn-sm btn-secondary">بدء جلسة محاسبة</button>
            <button type="button" id="session-finish-btn" class="btn btn-sm btn-primary hidden">إنهاء وحفظ</button>
            <button type="button" id="session-cancel-btn" class="btn btn-sm btn-ghost hidden">إلغاء</button>
          </div>
        </div>

        <!-- حضور اليوم الصامت عبر كل المنصات -->
        <div id="dashboard-today-pulse" class="today-pulse-bar"></div>

        ${
          hasDraft
            ? `<div class="draft-recovery-banner">
                 <div style="min-width:0;">
                   <div style="font-weight:700;font-size:var(--text-sm);">مسودة وقفة غير محفوظة</div>
                   <div class="text-xs text-secondary">«${esc((savedDraft.title || savedDraft.details || '').slice(0, 48))}»</div>
                 </div>
                 <div class="flex-row">
                   <button type="button" class="btn btn-sm btn-primary" id="dh-resume-draft-btn">استكمال</button>
                   <button type="button" class="btn btn-sm btn-ghost" id="dh-discard-draft-btn">مسح</button>
                 </div>
               </div>`
            : ''
        }

        <!-- بطاقة النفحة اليومية (هادئة ونظيفة) -->
        <article class="card spiritual-card">
          <div class="flex-between" style="margin-bottom:0.35rem;">
            <span id="dh-wisdom-tag" class="text-xs" style="color:var(--accent-gold);font-weight:700;">${wisdom.type === 'quran' ? 'قرآن كريم' : 'رواية مأثورة'} • ${esc(wisdom.themeLabel)}</span>
            <button type="button" id="dh-next-wisdom-btn" class="btn btn-sm btn-ghost" style="min-height:26px;">↻</button>
          </div>
          <p id="dh-wisdom-text" class="spiritual-text" style="margin:0 0 0.35rem;">${esc(wisdom.text)}</p>
          <div id="dh-wisdom-source" class="spiritual-source">${esc(wisdom.source)}</div>
        </article>

        <!-- شريط مؤشرات موحّد مضغوط -->
        <div class="kpi-strip">
          <div class="kpi-cell"><span class="kpi-cell-val accent">${stats.steadfastDays} يوم</span><span class="kpi-cell-lbl">الثبات الحالي</span></div>
          <div class="kpi-cell"><span class="kpi-cell-val success">${stats.reviewRate}%</span><span class="kpi-cell-lbl">معدل المراجعة</span></div>
          <div class="kpi-cell"><span class="kpi-cell-val">${stats.total}</span><span class="kpi-cell-lbl">الوقفات</span></div>
          <div class="kpi-cell"><span class="kpi-cell-val gold">${stats.activeCovenants}</span><span class="kpi-cell-lbl">العهود</span></div>
        </div>

        <!-- عدّاد الاستغفار الهادئ -->
        <div class="istighfar-dash-card">
          <div class="istighfar-dash-info">
            <button type="button" id="dh-dash-ist-formula" class="istighfar-dash-formula" title="تبديل الصيغة">
              ${esc(ISTIGHFAR_FORMULAS[(ist.formulaIdx || 0) % ISTIGHFAR_FORMULAS.length])}
            </button>
            <div class="istighfar-dash-controls">
              <div class="flex-row" style="gap:0.22rem;">
                ${ISTIGHFAR_GOALS.map((g) => `<button type="button" class="istighfar-goal-pill ${g === (ist.goal || 33) ? 'active' : ''}" data-dh-dist-goal="${g}">${g}</button>`).join('')}
              </div>
              <button type="button" id="dh-dash-ist-reset" class="btn btn-sm btn-ghost" style="min-height:24px;padding:0.1rem 0.45rem;" title="تصفير">↺</button>
            </div>
          </div>
          <button type="button" id="dh-dash-ist-tap" class="istighfar-dash-circle" aria-label="استغفار +1">
            <svg class="istighfar-ring-svg" viewBox="0 0 64 64" aria-hidden="true">
              <circle class="istighfar-ring-bg" cx="32" cy="32" r="27"></circle>
              <circle id="dh-dash-ist-ring" class="istighfar-ring-progress" cx="32" cy="32" r="27" style="stroke-dasharray:${circ.toFixed(2)};stroke-dashoffset:${dashOffset};"></circle>
            </svg>
            <span class="istighfar-dash-num">
              <span id="dh-dash-ist-num">${ist.count || 0}</span>
              <span id="dh-dash-ist-den" class="istighfar-dash-den">/ ${ist.goal || 33}</span>
            </span>
          </button>
        </div>

        <!-- أحدث الوقفات -->
        <div class="stack" style="gap:0.6rem;">
          <div class="flex-between">
            <h3 style="margin:0;font-size:var(--text-base);">أحدث الوقفات</h3>
            <div class="flex-row" style="gap:0.35rem;">
              <button type="button" class="btn btn-sm btn-ghost" data-dh-tab="log">السجل الكامل ←</button>
              <button type="button" class="btn btn-sm btn-primary" id="dh-dash-new-entry">+ وقفة</button>
            </div>
          </div>
          ${
            entries.length > 0
              ? entries.slice(0, 4).map(renderEntryCard).join('')
              : `<div class="empty-state" style="padding:1.5rem 1rem;">
                   <p class="text-sm text-secondary" style="margin:0 0 0.75rem;">صفحة جديدة نقية — ابدأ بتدوين أول وقفة أو عهد عملي.</p>
                   <button type="button" class="btn btn-sm btn-primary" id="dh-empty-new-entry">+ وقفة جديدة</button>
                 </div>`
          }
        </div>
      </div>`;
  }

  function buildFilteredEntriesHTML() {
    const entries = _M.Storage.getEntries();
    const q = _core.hashtags.normalizeArabic(_logSearch);
    const filtered = entries.filter((e) => {
      if (_logStatus !== 'all' && e.status !== _logStatus) return false;
      if (_logCategory !== 'all' && e.category !== _logCategory) return false;
      if (_logTag) {
        const normT = _core.hashtags.normalizeArabic(_logTag);
        if (!(e.hashtags || []).some((t) => _core.hashtags.normalizeArabic(t) === normT)) return false;
      }
      if (q) {
        const hay = _core.hashtags.normalizeArabic(`${e.title} ${e.details} ${e.remedyNotes} ${(e.hashtags || []).join(' ')}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      return `<div class="empty-state" style="padding:1.6rem 1rem;"><p class="text-sm text-muted" style="margin:0;">لا توجد وقفات مطابقة.</p></div>`;
    }
    return filtered.map(renderEntryCard).join('');
  }

  function renderLogTab() {
    const esc = _core.ui.escapeHTML;
    const hasFilter = _logStatus !== 'all' || _logCategory !== 'all' || Boolean(_logTag);

    return `
      <div class="stack" style="gap:0.75rem;">
        <div class="flex-between" style="gap:0.45rem;">
          <input type="search" id="dh-log-search" class="input" style="flex:1;min-height:40px;" value="${esc(_logSearch)}" placeholder="ابحث في السجل والهاشتاجات..." />
          <button type="button" id="dh-log-toggle-filters" class="btn btn-sm ${hasFilter || _logFiltersOpen ? 'btn-gold' : 'btn-secondary'}">تصفية${hasFilter ? ' ●' : ''}</button>
          <button type="button" id="dh-open-hm-btn" class="btn btn-sm btn-ghost" title="إدارة الهاشتاجات">#</button>
        </div>

        ${
          _logFiltersOpen
            ? `<div class="card card-soft stack" style="gap:0.6rem;padding:0.8rem;">
                 <div class="grid grid-2" style="gap:0.5rem;">
                   <select id="dh-log-status" class="select">
                     <option value="all" ${_logStatus === 'all' ? 'selected' : ''}>كل الحالات</option>
                     <option value="pending" ${_logStatus === 'pending' ? 'selected' : ''}>تحتاج وقفة</option>
                     <option value="reviewing" ${_logStatus === 'reviewing' ? 'selected' : ''}>يتم المراجعة</option>
                     <option value="in_progress" ${_logStatus === 'in_progress' ? 'selected' : ''}>في طريق الإصلاح</option>
                     <option value="repented" ${_logStatus === 'repented' ? 'selected' : ''}>تمت التوبة</option>
                   </select>
                   <select id="dh-log-cat" class="select">
                     <option value="all" ${_logCategory === 'all' ? 'selected' : ''}>كل التصنيفات</option>
                     ${_M.Config.CATEGORIES.map((c) => `<option value="${c.id}" ${_logCategory === c.id ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`).join('')}
                   </select>
                 </div>
                 ${_logTag ? `<div class="flex-between"><span class="badge badge-neutral">فلتر: #${esc(_logTag)}</span><button type="button" id="dh-clear-logtag" class="btn btn-sm btn-ghost">إزالة ✕</button></div>` : ''}
               </div>`
            : _logTag
            ? `<div class="flex-between"><span class="badge badge-neutral">فلتر: #${esc(_logTag)}</span><button type="button" id="dh-clear-logtag" class="btn btn-sm btn-ghost">إزالة ✕</button></div>`
            : ''
        }

        <div id="dh-log-list-container" class="stack" style="gap:0.6rem;">${buildFilteredEntriesHTML()}</div>
      </div>`;
  }

  function renderCovenantsTab() {
    const esc = _core.ui.escapeHTML;
    const covenants = _M.Storage.getCovenants();
    const today = toLocalYMD();

    return `
      <div class="stack" style="gap:0.8rem;">
        <form id="dh-add-cov-form" class="card stack" style="gap:0.65rem;">
          <strong style="font-size:var(--text-sm);">عهد عملي جديد</strong>
          <input type="text" id="dh-cov-title" class="input" placeholder="العهد (مثال: حفظ اللسان، ترك السهر...)" required />
          <div class="grid grid-2" style="gap:0.5rem;">
            <input type="text" id="dh-cov-habit" class="input" placeholder="البديل الصالح / الخطوة العملية..." />
            <button type="submit" class="btn btn-primary">تثبيت العهد</button>
          </div>
        </form>

        ${
          covenants.length > 0
            ? covenants
                .map((c) => {
                  const doneToday = c.lastCheckedDate === today;
                  return `
                    <article class="card">
                      <div class="flex-between" style="margin-bottom:0.35rem;">
                        <strong style="font-size:var(--text-base);">${esc(c.title)}</strong>
                        <span class="badge ${doneToday ? 'badge-repented' : 'badge-gold'}">${Number(c.streakDays || 0)} يوم</span>
                      </div>
                      ${c.replacementHabit ? `<p class="text-xs text-secondary" style="margin:0 0 0.6rem;">البديل: ${esc(c.replacementHabit)}</p>` : ''}
                      <div class="flex-between">
                        <button type="button" class="btn btn-sm ${doneToday ? 'btn-secondary' : 'btn-primary'}" data-dh-cov-check="${esc(c.id)}" ${doneToday ? 'disabled' : ''}>
                          ${doneToday ? '✓ ثبتُّ اليوم' : '✓ تجديد الثبات اليوم'}
                        </button>
                        <button type="button" class="btn btn-sm btn-ghost" data-dh-cov-del="${esc(c.id)}">حذف</button>
                      </div>
                    </article>`;
                })
                .join('')
            : '<div class="empty-state" style="padding:1.5rem 1rem;"><p class="text-sm text-muted" style="margin:0;">لا توجد عهود مضافة بعد.</p></div>'
        }
      </div>`;
  }

  function renderAnalyticsTab() {
    const esc = _core.ui.escapeHTML;
    const entries = _M.Storage.getEntries();
    const sessions = _M.Storage.getSessions();
    const covenants = _M.Storage.getCovenants();
    const stats = _M.Analytics.computeSummary(entries, sessions, covenants, entries);

    const barList = (items, cls = '') =>
      items.length === 0
        ? '<p class="text-xs text-muted" style="margin:0;">لا توجد بيانات كافية.</p>'
        : `<div class="bar-list">${items
            .slice(0, 6)
            .map(
              (x) => `
              <div class="bar-row">
                <div class="bar-meta"><span>${esc(x.label)}</span><strong>${x.count} (${x.percent}%)</strong></div>
                <div class="bar-track"><div class="bar-fill ${cls}" style="width:${Math.max(5, x.percent)}%;"></div></div>
              </div>`
            )
            .join('')}</div>`;

    return `
      <div class="stack" style="gap:0.8rem;">
        <div class="kpi-strip">
          <div class="kpi-cell"><span class="kpi-cell-val accent">${stats.steadfastDays}</span><span class="kpi-cell-lbl">أيام الثبات</span></div>
          <div class="kpi-cell"><span class="kpi-cell-val gold">${stats.longestGapDays}</span><span class="kpi-cell-lbl">أطول سلسلة</span></div>
          <div class="kpi-cell"><span class="kpi-cell-val success">${stats.reviewRate}%</span><span class="kpi-cell-lbl">المراجعة</span></div>
          <div class="kpi-cell"><span class="kpi-cell-val">${sessions.length}</span><span class="kpi-cell-lbl">جلسات المحاسبة</span></div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <h3 class="card-title" style="margin-bottom:0.7rem;">التوزيع حسب التصنيف</h3>
            ${barList(stats.categories)}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:0.7rem;">أبرز المحفّزات</h3>
            ${barList(stats.triggers, 'gold')}
          </div>
        </div>

        <div class="card flex-between">
          <strong style="font-size:var(--text-sm);">إدارة هاشتاجات الذنوب</strong>
          <button type="button" id="dh-open-hm-btn" class="btn btn-sm btn-secondary">إدارة الهاشتاجات ←</button>
        </div>
      </div>`;
  }

  function renderSpiritualTab() {
    const esc = _core.ui.escapeHTML;
    const all = _M.SpiritualData.getAllItems().filter((i) => _spFilter === 'all' || i.type === _spFilter);

    return `
      <div class="stack" style="gap:0.8rem;">
        <div class="flex-between">
          <div class="flex-row" style="gap:0.3rem;">
            <button type="button" class="choice-pill ${_spFilter === 'all' ? 'selected' : ''}" data-dh-sp-f="all">الكل</button>
            <button type="button" class="choice-pill ${_spFilter === 'quran' ? 'selected' : ''}" data-dh-sp-f="quran">قرآن</button>
            <button type="button" class="choice-pill ${_spFilter === 'hadith' ? 'selected' : ''}" data-dh-sp-f="hadith">روايات</button>
          </div>
        </div>

        <details class="clean-details">
          <summary>+ إضافة آية أو رواية مخصصة</summary>
          <form id="dh-sp-add-form" class="clean-details-body">
            <div class="grid grid-2" style="gap:0.5rem;">
              <select id="dh-sp-type" class="select"><option value="quran">آية قرآنية</option><option value="hadith">رواية مأثورة</option></select>
              <input type="text" id="dh-sp-theme" class="input" placeholder="المحور (مثل: التوبة، الرجاء)" />
            </div>
            <textarea id="dh-sp-text" class="textarea" style="min-height:68px;" placeholder="النص..." required></textarea>
            <div class="flex-row">
              <input type="text" id="dh-sp-source" class="input" style="flex:1;" placeholder="المصدر..." />
              <button type="submit" class="btn btn-sm btn-primary">إضافة</button>
            </div>
          </form>
        </details>

        <div class="grid grid-2">
          ${all
            .map(
              (item) => `
              <article class="card spiritual-card">
                <div class="flex-between" style="margin-bottom:0.3rem;">
                  <span class="text-xs" style="color:var(--accent-gold);font-weight:700;">${item.type === 'quran' ? 'قرآن' : 'رواية'} • ${esc(item.themeLabel)}</span>
                  ${item.custom ? `<button type="button" class="btn btn-sm btn-ghost" data-dh-sp-del="${esc(item.id)}">حذف</button>` : ''}
                </div>
                <p class="spiritual-text" style="font-size:calc(1.1rem * var(--font-scale));margin:0 0 0.35rem;">${esc(item.text)}</p>
                <div class="spiritual-source">${esc(item.source)}</div>
              </article>`
            )
            .join('')}
        </div>
      </div>`;
  }

  /* ========================================================================
     صفحة الوقفة المستقلة (Clean + Progressive Disclosure)
     ======================================================================== */
  function renderEntryPageHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _draft;
    const statuses = [
      { id: 'pending', label: 'تحتاج وقفة' },
      { id: 'reviewing', label: 'يتم المراجعة' },
      { id: 'in_progress', label: 'في طريق الإصلاح' },
      { id: 'repented', label: 'تمت التوبة' },
    ];
    const dModes = [
      { id: 'now', label: 'الآن' },
      { id: 'today', label: 'اليوم' },
      { id: 'yesterday', label: 'أمس' },
      { id: 'days_ago', label: 'قبل أيام' },
      { id: 'exact', label: 'تاريخ محدد' },
    ];
    const daysVal = Math.max(1, diffDaysFromToday(d.occurredDate) || 2);
    const circ = 2 * Math.PI * 46;
    const ratio = Math.min(1, (d.istighfarCount || 0) / Math.max(1, d.istighfarGoal || 33));
    const occDt = d.dateMode === 'now' ? new Date() : new Date(buildOccurredAtIso(d.occurredDate, d.occurredTime));

    const canBasira = Boolean(_core.intents?.canHandle?.('basira', 'distill-experience'));
    const hasLutf = Boolean(_core.intents?.query?.('shukr', 'randomLutf'));
    const links = d.editingId && _core.links?.forItem ? _core.links.forItem(d.editingId) : [];

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="dh-e-back"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <div class="flex-row" style="gap:0.4rem;">
              <h2 class="subpage-title">${d.editingId ? 'تعديل الوقفة' : 'وقفة محاسبة جديدة'}</h2>
              <span id="dh-autosave-pill" class="autosave-pill hidden">✓ حُفظت</span>
            </div>
          </div>
        </div>
        <div class="flex-row" style="gap:0.3rem;">
          ${d.editingId ? '<button type="button" id="dh-e-delete" class="btn btn-sm btn-ghost" style="color:var(--status-danger);">حذف</button>' : ''}
          <button type="button" id="dh-e-top-save" class="btn btn-sm btn-primary">حفظ</button>
        </div>
      </div>

      <div class="workspace-narrow stack" style="gap:0.8rem;">
        <!-- الأساسيات -->
        <div class="section-card">
          <div class="field">
            <label for="dh-e-title">عنوان الوقفة *</label>
            <input type="text" id="dh-e-title" class="input" value="${esc(d.title)}" placeholder="صف الموقف أو الذنب بصدق واختصار..." />
          </div>

          <div class="field">
            <label>الحالة</label>
            <div class="segment-group">
              ${statuses.map((s) => `<button type="button" class="segment-btn ${d.status === s.id ? 'selected' : ''}" data-dh-estatus="${s.id}">${s.label}</button>`).join('')}
            </div>
          </div>

          <div class="field">
            <label>التصنيف</label>
            <div class="category-grid">
              ${_M.Config.CATEGORIES.map((c) => `<button type="button" class="category-pill ${d.category === c.id ? 'selected' : ''}" data-dh-ecat="${c.id}"><span>${c.icon}</span><span>${esc(c.label)}</span></button>`).join('')}
            </div>
          </div>

          <div class="field">
            <label for="dh-e-details">ما الذي حدث؟</label>
            <textarea id="dh-e-details" class="textarea" style="min-height:95px;" placeholder="سجّل تفاصيل الموقف بهدوء لتفهم جذوره...">${esc(d.details)}</textarea>
          </div>

          <div class="field">
            <label for="dh-e-tag-input">الهاشتاجات (اضغط Enter)</label>
            <div class="tag-input-box">
              <div id="dh-e-tags-chips" class="flex-row">
                ${(d.hashtags || []).map((t, i) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-dh-rm-tag="${i}">×</button></span>`).join('')}
              </div>
              <input type="text" id="dh-e-tag-input" placeholder="مثال: سهر، غضب، تصفح..." autocomplete="off" />
              <button type="button" id="dh-e-add-tag" class="btn btn-sm btn-ghost">+ أضف</button>
            </div>
          </div>
        </div>

        <!-- الإفصاح التدريجي 1: وقت الوقوع الفعلي -->
        <details class="clean-details">
          <summary><span>🕒 وقت الوقوع</span><span id="dh-e-occ-preview" class="text-xs text-muted">${esc(_M.SessionTimer.formatGregorianDate(occDt))} • ${esc(_M.SessionTimer.formatTime(occDt))}</span></summary>
          <div class="clean-details-body">
            <div class="choice-grid">
              ${dModes.map((m) => `<button type="button" class="choice-pill ${d.dateMode === m.id ? 'selected' : ''}" data-dh-dmode="${m.id}">${m.label}</button>`).join('')}
            </div>
            <div class="flex-row" style="gap:0.5rem;">
              <div id="dh-e-days-wrap" class="flex-row ${d.dateMode === 'days_ago' ? '' : 'hidden'}">
                <span class="text-xs">قبل</span>
                <input type="number" id="dh-e-days-ago" class="days-ago-input" min="1" max="365" value="${daysVal}" />
                <span class="text-xs">يوم</span>
              </div>
              <div id="dh-e-exact-wrap" class="${d.dateMode === 'exact' ? '' : 'hidden'}">
                <input type="date" id="dh-e-date-exact" class="input" value="${esc(d.occurredDate)}" />
              </div>
              <input type="time" id="dh-e-time" class="input" style="width:auto;" value="${esc(d.occurredTime)}" />
            </div>
          </div>
        </details>

        <!-- الإفصاح التدريجي 2: المحفّزات والأسباب -->
        <details class="clean-details" ${(d.selectedTriggers || []).length > 0 ? 'open' : ''}>
          <summary><span>⚡ المحفّزات والأسباب</span><span class="text-xs text-muted">${(d.selectedTriggers || []).length} محدد</span></summary>
          <div class="clean-details-body">
            <div class="choice-grid">
              ${_M.Config.TRIGGERS.map((tr) => `<button type="button" class="choice-pill ${(d.selectedTriggers || []).includes(tr) ? 'selected' : ''}" data-dh-trig="${esc(tr)}">${esc(tr)}</button>`).join('')}
            </div>
          </div>
        </details>

        <!-- الإفصاح التدريجي 3: خطة الإصلاح والمهام العملية -->
        <details class="clean-details" ${(d.todos || []).length > 0 || d.remedyNotes || d.ifThenPlan ? 'open' : ''}>
          <summary><span>🛠️ خطة الإصلاح والمهام</span><span class="text-xs text-muted">${(d.todos || []).length} مهام</span></summary>
          <div class="clean-details-body">
            <div class="flex-between">
              <span class="text-xs text-muted">خطوات التدارك العملية</span>
              <button type="button" id="dh-e-open-branch" class="btn btn-sm btn-ghost">فتح بصفحة مستقلة ←</button>
            </div>
            <div class="choice-grid">
              ${_M.Config.REMEDY_STEPS.map((rm) => `<button type="button" class="choice-pill ${(d.selectedRemedies || []).includes(rm) ? 'selected' : ''}" data-dh-rem="${esc(rm)}">${esc(rm)}</button>`).join('')}
            </div>
            <input type="text" id="dh-e-ifthen" class="input" value="${esc(d.ifThenPlan)}" placeholder="قاعدة (إذا تكرّر الموقف ← سأفعل...)" />
            <textarea id="dh-e-remedy-notes" class="textarea" style="min-height:70px;" placeholder="ملاحظات خطة الإصلاح...">${esc(d.remedyNotes)}</textarea>
            <div class="todo-add-row">
              <input type="text" id="dh-e-todo-input" class="input" placeholder="+ خطوة عملية (To-Do)..." autocomplete="off" />
              <button type="button" id="dh-e-todo-add" class="btn btn-sm btn-primary">إضافة</button>
            </div>
            <div id="dh-e-todos-list" class="stack" style="gap:0.4rem;">${buildTodoRowsHTML(d.todos)}</div>
          </div>
        </details>

        <!-- جسور التكامل والروابط العكسية -->
        ${
          canBasira || hasLutf || links.length > 0
            ? `<div class="synapse-actions-bar">
                 ${canBasira ? '<button type="button" id="dh-e-send-basira" class="btn btn-sm btn-secondary">🧭 قطّر منها قاعدة في البصيرة</button>' : ''}
                 ${hasLutf ? '<button type="button" id="dh-e-pull-lutf" class="btn btn-sm btn-gold">🌟 تذكير من خزانة اللطف</button>' : ''}
                 ${links.map((lk) => `<button type="button" class="backlink-chip" data-open-link-platform="${esc(lk.platformId)}" data-open-link-type="${esc(lk.type)}" data-open-link-id="${esc(lk.id)}">🔗 ${esc(lk.platformIcon)} ${esc(lk.label || lk.platformName)}</button>`).join('')}
               </div>`
            : ''
        }

        ${
          _inlineLutfStory
            ? `<div class="inline-lutf-card">
                 <div class="flex-between" style="margin-bottom:0.25rem;">
                   <strong style="color:var(--accent-gold);font-size:var(--text-sm);">🌟 ${esc(_inlineLutfStory.title)}</strong>
                   <button type="button" id="dh-e-close-lutf" class="btn btn-sm btn-ghost" style="min-height:24px;">✕</button>
                 </div>
                 ${_inlineLutfStory.body ? `<p class="text-xs text-secondary" style="margin:0 0 0.25rem;white-space:pre-line;">${esc(_inlineLutfStory.body)}</p>` : ''}
                 ${_inlineLutfStory.lesson ? `<div class="text-xs" style="color:var(--accent-gold);font-weight:600;">${esc(_inlineLutfStory.lesson)}</div>` : ''}
               </div>`
            : ''
        }

        <!-- عدّاد الاستغفار الدائري في نهاية الوقفة -->
        <div class="istighfar-entry-card">
          <button type="button" id="dh-e-ist-formula" class="istighfar-entry-formula">
            ${esc(ISTIGHFAR_FORMULAS[(d.istighfarFormulaIdx || 0) % ISTIGHFAR_FORMULAS.length])}
          </button>
          <button type="button" id="dh-e-ist-tap" class="istighfar-big-circle" aria-label="استغفار +1">
            <svg class="istighfar-ring-svg" viewBox="0 0 104 104" aria-hidden="true">
              <circle class="istighfar-ring-bg" cx="52" cy="52" r="46"></circle>
              <circle id="dh-e-ist-ring" class="istighfar-ring-progress" cx="52" cy="52" r="46" style="stroke-dasharray:${circ.toFixed(2)};stroke-dashoffset:${(circ * (1 - ratio)).toFixed(2)};"></circle>
            </svg>
            <span class="istighfar-big-num">
              <span id="dh-e-ist-num">${d.istighfarCount || 0}</span>
              <span id="dh-e-ist-den" class="istighfar-big-den">/ ${d.istighfarGoal || 33}</span>
            </span>
          </button>
          <div class="flex-row" style="gap:0.35rem;">
            ${ISTIGHFAR_GOALS.map((g) => `<button type="button" class="istighfar-goal-pill ${g === (d.istighfarGoal || 33) ? 'active' : ''}" data-dh-eist-goal="${g}">${g}</button>`).join('')}
            <button type="button" id="dh-e-ist-reset" class="btn btn-sm btn-ghost">↺</button>
          </div>
        </div>
      </div>

      <div class="entry-sticky-bar">
        <div class="entry-sticky-inner">
          <button type="button" id="dh-e-cancel" class="btn btn-secondary" style="flex:0.4;">رجوع</button>
          <button type="button" id="dh-e-bottom-save" class="btn btn-primary" style="flex:1;">حفظ الوقفة</button>
        </div>
      </div>
    `;
  }

  function renderActionPlanBranchHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _draft;
    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="dh-br-back"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <h2 class="subpage-title">خطة الإصلاح والمهام</h2>
            <span class="subpage-subtitle">${esc(d.title || 'وقفة محاسبة')}</span>
          </div>
        </div>
        <button type="button" id="dh-br-save" class="btn btn-sm btn-primary">حفظ</button>
      </div>

      <div class="workspace-narrow stack">
        <div class="section-card">
          <div class="field">
            <label>خطوات التدارك</label>
            <div class="choice-grid">
              ${_M.Config.REMEDY_STEPS.map((rm) => `<button type="button" class="choice-pill ${(d.selectedRemedies || []).includes(rm) ? 'selected' : ''}" data-dh-rem="${esc(rm)}">${esc(rm)}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label for="dh-br-ifthen">قاعدة «لو تكرّر الموقف»</label>
            <input type="text" id="dh-br-ifthen" class="input" value="${esc(d.ifThenPlan)}" placeholder="إذا شعرت بالمحفّز ← سأقوم فوراً بـ..." />
          </div>
          <div class="field">
            <label for="dh-br-notes">تفاصيل الخطة</label>
            <textarea id="dh-br-notes" class="textarea" style="min-height:110px;">${esc(d.remedyNotes)}</textarea>
          </div>
        </div>

        <div class="section-card">
          <div class="todo-add-row">
            <input type="text" id="dh-br-todo-input" class="input" placeholder="+ خطوة عملية (To-Do)..." autocomplete="off" />
            <button type="button" id="dh-br-todo-add" class="btn btn-sm btn-primary">إضافة</button>
          </div>
          <div id="dh-br-todos-list" class="stack" style="gap:0.4rem;">${buildTodoRowsHTML(d.todos)}</div>
        </div>
      </div>
    `;
  }

  function renderHashtagsManagerHTML() {
    const esc = _core.ui.escapeHTML;
    const allTags = _M.Hashtags.collectAllTags(_M.Storage.getEntries());
    const q = _core.hashtags.normalizeArabic(_hmSearch);
    const filtered = q ? allTags.filter((t) => _core.hashtags.normalizeArabic(t.label).includes(q)) : allTags;

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="dh-hm-back"><span>→</span><span>رجوع</span></button>
          <h2 class="subpage-title">إدارة الهاشتاجات (${allTags.length})</h2>
        </div>
      </div>

      <div class="workspace-narrow stack">
        <input type="search" id="dh-hm-search" class="input" value="${esc(_hmSearch)}" placeholder="ابحث في الهاشتاجات..." />
        <div class="stack" style="gap:0.45rem;">
          ${
            filtered.length > 0
              ? filtered
                  .map(
                    (t) => `
                    <div class="card flex-between" style="padding:0.7rem 0.9rem;">
                      <div>
                        <strong>#${esc(t.label)}</strong>
                        <span class="text-xs text-muted" style="margin-inline-start:0.4rem;">(${t.count})</span>
                      </div>
                      <div class="flex-row" style="gap:0.3rem;">
                        <button type="button" class="btn btn-sm btn-ghost" data-open-tag-explorer="${esc(t.label)}">🌐 الكل</button>
                        <button type="button" class="btn btn-sm btn-secondary" data-dh-hm-rename="${esc(t.label)}">تعديل</button>
                        <button type="button" class="btn btn-sm btn-ghost" data-dh-hm-del="${esc(t.label)}" style="color:var(--status-danger);">حذف</button>
                      </div>
                    </div>`
                  )
                  .join('')
              : '<p class="text-xs text-muted" style="text-align:center;">لا توجد هاشتاجات.</p>'
          }
        </div>
      </div>
    `;
  }

  function render() {
    if (!_host || !_core || !_M) return;
    syncMobileChrome();

    if (_subMode === 'entry' && _draft) {
      _host.innerHTML = renderEntryPageHTML();
      return;
    }
    if (_subMode === 'action-plan' && _draft) {
      _host.innerHTML = renderActionPlanBranchHTML();
      return;
    }
    if (_subMode === 'hashtags') {
      _host.innerHTML = renderHashtagsManagerHTML();
      return;
    }

    const entriesCount = _M.Storage.getEntries().length;
    let body = '';
    if (_activeTab === 'dashboard') body = renderDashboardTab();
    else if (_activeTab === 'log') body = renderLogTab();
    else if (_activeTab === 'covenants') body = renderCovenantsTab();
    else if (_activeTab === 'analytics') body = renderAnalyticsTab();
    else if (_activeTab === 'spiritual') body = renderSpiritualTab();

    _host.innerHTML = `
      <div class="dh-tabs-bar">
        <button type="button" class="nav-tab ${_activeTab === 'dashboard' ? 'active' : ''}" data-dh-tab="dashboard">السكينة</button>
        <button type="button" class="nav-tab ${_activeTab === 'log' ? 'active' : ''}" data-dh-tab="log">السجل <span class="tab-badge">${entriesCount}</span></button>
        <button type="button" class="nav-tab ${_activeTab === 'covenants' ? 'active' : ''}" data-dh-tab="covenants">العهود</button>
        <button type="button" class="nav-tab ${_activeTab === 'analytics' ? 'active' : ''}" data-dh-tab="analytics">التحليل</button>
        <button type="button" class="nav-tab ${_activeTab === 'spiritual' ? 'active' : ''}" data-dh-tab="spiritual">النفحات</button>
      </div>
      ${body}
    `;

    if (_activeTab === 'dashboard') {
      _M.SessionTimer.syncDOM();
      const pulseEl = _host.querySelector('#dashboard-today-pulse');
      if (pulseEl && _core.ui.renderTodayPulseInto) _core.ui.renderTodayPulseInto(pulseEl);
    }
  }

  /* ========================================================================
     ربط الأحداث بتفويض واحد نظيف على حاوية المنصة
     ======================================================================== */
  function attachEvents() {
    const onClick = async (ev) => {
      const t = ev.target;

      // جلسة محاسبة النفس (المؤقت الوحيد في المنظومة)
      if (t.closest('#session-toggle-btn')) {
        _M.SessionTimer.toggleSession();
        return;
      }
      if (t.closest('#session-finish-btn')) {
        await _M.SessionTimer.finishSession();
        return;
      }
      if (t.closest('#session-cancel-btn')) {
        await _M.SessionTimer.cancelSession();
        return;
      }

      const tabBtn = t.closest('[data-dh-tab]');
      if (tabBtn) {
        _activeTab = tabBtn.dataset.dhTab;
        render();
        return;
      }

      if (t.closest('#dh-next-wisdom-btn')) {
        const next = _M.SpiritualData.getRandomWisdom(_wisdomId);
        _wisdomId = next.id;
        const tagEl = _host.querySelector('#dh-wisdom-tag');
        const txtEl = _host.querySelector('#dh-wisdom-text');
        const srcEl = _host.querySelector('#dh-wisdom-source');
        if (tagEl) tagEl.textContent = `${next.type === 'quran' ? 'قرآن كريم' : 'رواية مأثورة'} • ${next.themeLabel}`;
        if (txtEl) txtEl.textContent = next.text;
        if (srcEl) srcEl.textContent = next.source;
        return;
      }

      if (t.closest('#dh-dash-new-entry') || t.closest('#dh-empty-new-entry')) {
        openEntryPage(null);
        return;
      }
      if (t.closest('#dh-resume-draft-btn')) {
        openEntryPage(null, true);
        return;
      }
      if (t.closest('#dh-discard-draft-btn')) {
        _M.Storage.clearEntryDraft();
        render();
        return;
      }

      // عدّاد الاستغفار في السكينة (تحديث جراحي)
      if (t.closest('#dh-dash-ist-tap')) {
        const st = _M.Storage.loadDashIstighfar();
        st.count = Number(st.count || 0) + 1;
        _M.Storage.saveDashIstighfar(st);
        _core.ui.haptic(14);
        patchDashIstighfarOnly();
        if (st.count === st.goal) _core.ui.toast(`تقبّل الله — أتممت ${st.goal} استغفاراً.`, 'success', 2200);
        return;
      }
      if (t.closest('#dh-dash-ist-formula')) {
        const st = _M.Storage.loadDashIstighfar();
        st.formulaIdx = ((st.formulaIdx || 0) + 1) % ISTIGHFAR_FORMULAS.length;
        _M.Storage.saveDashIstighfar(st);
        patchDashIstighfarOnly();
        return;
      }
      if (t.closest('#dh-dash-ist-reset')) {
        const st = _M.Storage.loadDashIstighfar();
        st.count = 0;
        _M.Storage.saveDashIstighfar(st);
        patchDashIstighfarOnly();
        return;
      }
      const dIstGoal = t.closest('[data-dh-dist-goal]');
      if (dIstGoal) {
        const st = _M.Storage.loadDashIstighfar();
        st.goal = Number(dIstGoal.dataset.dhDistGoal) || 33;
        _M.Storage.saveDashIstighfar(st);
        patchDashIstighfarOnly();
        return;
      }

      // إجراءات بطاقة الوقفة
      const quickRep = t.closest('[data-dh-quick-repent]');
      if (quickRep) {
        ev.stopPropagation();
        const entry = _M.Storage.getEntries().find((e) => e.id === quickRep.dataset.dhQuickRepent);
        if (entry) {
          await _M.Storage.saveEntry({ ...entry, status: 'repented' });
          _core.ui.haptic(16);
          _core.refreshShelf();
          render();
          _core.ui.toast('تم تحديث الحالة: تمت التوبة.', 'success', 2000);
        }
        return;
      }
      const pickLogTag = t.closest('[data-dh-pick-logtag]');
      if (pickLogTag) {
        ev.stopPropagation();
        _logTag = pickLogTag.dataset.dhPickLogtag;
        _activeTab = 'log';
        render();
        return;
      }
      const openBr = t.closest('[data-dh-open-branch]');
      if (openBr) {
        ev.stopPropagation();
        openActionPlanBranch(openBr.dataset.dhOpenBranch);
        return;
      }
      const openEn = t.closest('[data-dh-open-entry]');
      if (openEn) {
        openEntryPage(openEn.dataset.dhOpenEntry);
        return;
      }

      // السجل والهاشتاجات
      if (t.closest('#dh-log-toggle-filters')) {
        _logFiltersOpen = !_logFiltersOpen;
        render();
        return;
      }
      if (t.closest('#dh-clear-logtag')) {
        _logTag = '';
        render();
        return;
      }
      if (t.closest('#dh-open-hm-btn')) {
        openHashtagsManager();
        return;
      }

      // العهود
      const covCheck = t.closest('[data-dh-cov-check]');
      if (covCheck) {
        await _M.Storage.checkInCovenant(covCheck.dataset.dhCovCheck);
        _core.ui.haptic(16);
        _core.refreshShelf();
        render();
        _core.ui.toast('ثبّتك الله — تم تسجيل ثبات اليوم.', 'success', 2000);
        return;
      }
      const covDel = t.closest('[data-dh-cov-del]');
      if (covDel) {
        const ok = await _core.ui.modal({ title: 'حذف العهد', message: 'هل تريد حذف هذا العهد؟', confirmText: 'حذف', danger: true });
        if (ok) {
          await _M.Storage.deleteCovenant(covDel.dataset.dhCovDel);
          render();
        }
        return;
      }

      // النفحات
      const spF = t.closest('[data-dh-sp-f]');
      if (spF) {
        _spFilter = spF.dataset.dhSpF;
        render();
        return;
      }
      const spDel = t.closest('[data-dh-sp-del]');
      if (spDel) {
        _M.SpiritualData.deleteCustomItem(spDel.dataset.dhSpDel);
        render();
        return;
      }

      // صفحة الوقفة المستقلة
      if (t.closest('#dh-e-back') || t.closest('#dh-e-cancel')) {
        await requestCloseEntryPage();
        return;
      }
      if (t.closest('#dh-e-top-save') || t.closest('#dh-e-bottom-save')) {
        await saveEntryFromEditor();
        return;
      }
      if (t.closest('#dh-e-delete') && _draft?.editingId) {
        const ok = await _core.ui.modal({ title: 'حذف الوقفة', message: 'هل تريد حذف هذه الوقفة نهائياً؟', confirmText: 'حذف', danger: true });
        if (ok) {
          await _M.Storage.deleteEntry(_draft.editingId);
          _M.Storage.clearEntryDraft();
          _subMode = null;
          _draft = null;
          _core.nav.closeSubpage(false);
          _core.refreshShelf();
          render();
        }
        return;
      }
      if (t.closest('#dh-e-open-branch')) {
        openActionPlanBranch(null);
        return;
      }
      const eStatus = t.closest('[data-dh-estatus]');
      if (eStatus && _draft) {
        _draft.status = eStatus.dataset.dhEstatus;
        _host.querySelectorAll('[data-dh-estatus]').forEach((b) => b.classList.toggle('selected', b.dataset.dhEstatus === _draft.status));
        scheduleDraftAutoSave(true);
        return;
      }
      const eCat = t.closest('[data-dh-ecat]');
      if (eCat && _draft) {
        _draft.category = eCat.dataset.dhEcat;
        _host.querySelectorAll('[data-dh-ecat]').forEach((b) => b.classList.toggle('selected', b.dataset.dhEcat === _draft.category));
        scheduleDraftAutoSave(true);
        return;
      }
      const dMode = t.closest('[data-dh-dmode]');
      if (dMode && _draft) {
        const mode = dMode.dataset.dhDmode;
        _draft.dateMode = mode;
        if (mode === 'now' || mode === 'today') _draft.occurredDate = toLocalYMD();
        else if (mode === 'yesterday') _draft.occurredDate = dateDaysAgoYMD(1);
        else if (mode === 'days_ago') _draft.occurredDate = dateDaysAgoYMD(Number(_host.querySelector('#dh-e-days-ago')?.value || 2));
        patchEntryOccurrenceOnly();
        scheduleDraftAutoSave(true);
        return;
      }
      const trigBtn = t.closest('[data-dh-trig]');
      if (trigBtn && _draft) {
        const val = trigBtn.dataset.dhTrig;
        const idx = _draft.selectedTriggers.indexOf(val);
        if (idx === -1) _draft.selectedTriggers.push(val);
        else _draft.selectedTriggers.splice(idx, 1);
        trigBtn.classList.toggle('selected', idx === -1);
        scheduleDraftAutoSave(true);
        return;
      }
      const remBtn = t.closest('[data-dh-rem]');
      if (remBtn && _draft) {
        const val = remBtn.dataset.dhRem;
        const idx = _draft.selectedRemedies.indexOf(val);
        if (idx === -1) _draft.selectedRemedies.push(val);
        else _draft.selectedRemedies.splice(idx, 1);
        remBtn.classList.toggle('selected', idx === -1);
        scheduleDraftAutoSave(true);
        return;
      }
      if (t.closest('#dh-e-add-tag') && _draft) {
        const inp = _host.querySelector('#dh-e-tag-input');
        if (inp && inp.value.trim()) {
          const clean = _core.hashtags.cleanTagLabel(inp.value);
          if (clean) {
            _draft.hashtags = _core.hashtags.deduplicateTags([..._draft.hashtags, clean]);
            inp.value = '';
            patchEntryTagsOnly();
            scheduleDraftAutoSave(true);
            inp.focus();
          }
        }
        return;
      }
      const rmTag = t.closest('[data-dh-rm-tag]');
      if (rmTag && _draft) {
        _draft.hashtags.splice(Number(rmTag.dataset.dhRmTag), 1);
        patchEntryTagsOnly();
        scheduleDraftAutoSave(true);
        return;
      }

      // مهام To-Do داخل الوقفة وفرع الخطة
      if (t.closest('#dh-e-todo-add') || t.closest('#dh-br-todo-add')) {
        const inp = _host.querySelector(t.closest('#dh-br-todo-add') ? '#dh-br-todo-input' : '#dh-e-todo-input');
        const txt = inp ? inp.value.trim() : '';
        if (txt && _draft) {
          _draft.todos.push({ id: _core.id('td'), text: txt, done: false });
          inp.value = '';
          patchTodosListOnly();
          if (_branchMode === 'direct') await persistDirectBranch();
          else scheduleDraftAutoSave(true);
          inp.focus();
        }
        return;
      }
      const tdToggle = t.closest('[data-dh-todo-toggle]');
      if (tdToggle && _draft) {
        const td = _draft.todos.find((x) => x.id === tdToggle.dataset.dhTodoToggle);
        if (td) {
          td.done = !td.done;
          patchTodosListOnly();
          if (_branchMode === 'direct') await persistDirectBranch();
          else scheduleDraftAutoSave(true);
        }
        return;
      }
      const tdDel = t.closest('[data-dh-todo-del]');
      if (tdDel && _draft) {
        _draft.todos = _draft.todos.filter((x) => x.id !== tdDel.dataset.dhTodoDel);
        patchTodosListOnly();
        if (_branchMode === 'direct') await persistDirectBranch();
        else scheduleDraftAutoSave(true);
        return;
      }
      const tdTo2027 = t.closest('[data-dh-todo-to-2027]');
      if (tdTo2027 && _draft) {
        const td = _draft.todos.find((x) => x.id === tdTo2027.dataset.dhTodoTo2027);
        if (td) {
          _core.intents.send('goals2027', 'add-task', {
            text: td.text,
            phase: 'إصلاح عملي',
            sourceRef: _draft.editingId ? { platformId: 'dhunub', type: 'entry', id: _draft.editingId, label: _draft.title } : null,
          });
        }
        return;
      }

      // جسور التكامل داخل الوقفة
      if (t.closest('#dh-e-send-basira') && _draft) {
        syncDraftInputs();
        const trigTxt = (_draft.selectedTriggers || []).length ? `المحفّزات: ${_draft.selectedTriggers.join('، ')}` : '';
        const sit = [_draft.details, trigTxt, _draft.remedyNotes ? `الخطة: ${_draft.remedyNotes}` : ''].filter(Boolean).join('\n');
        _core.intents.send('basira', 'distill-experience', {
          title: _draft.title ? `درس من وقفة: ${_draft.title}` : 'درس من وقفة محاسبة',
          situation: sit,
          rule: _draft.ifThenPlan || '',
          domain: 'self',
          hashtags: _draft.hashtags || [],
          sourceRef: _draft.editingId ? { platformId: 'dhunub', type: 'entry', id: _draft.editingId, label: _draft.title } : null,
        });
        return;
      }
      if (t.closest('#dh-e-pull-lutf')) {
        const story = _core.intents.query('shukr', 'randomLutf');
        if (story) {
          _inlineLutfStory = story;
          render();
        } else {
          _core.ui.toast('أضف موقفاً في خزانة اللطف بمنصة الشكر ليظهر لك هنا.', 'info');
        }
        return;
      }
      if (t.closest('#dh-e-close-lutf')) {
        _inlineLutfStory = null;
        render();
        return;
      }

      // عدّاد الاستغفار الدائري داخل الوقفة (تحديث جراحي)
      if (t.closest('#dh-e-ist-tap') && _draft) {
        _draft.istighfarCount = Number(_draft.istighfarCount || 0) + 1;
        _core.ui.haptic(14);
        patchEntryIstighfarOnly();
        scheduleDraftAutoSave(true);
        return;
      }
      if (t.closest('#dh-e-ist-formula') && _draft) {
        _draft.istighfarFormulaIdx = ((_draft.istighfarFormulaIdx || 0) + 1) % ISTIGHFAR_FORMULAS.length;
        patchEntryIstighfarOnly();
        scheduleDraftAutoSave(true);
        return;
      }
      if (t.closest('#dh-e-ist-reset') && _draft) {
        _draft.istighfarCount = 0;
        patchEntryIstighfarOnly();
        scheduleDraftAutoSave(true);
        return;
      }
      const eIstGoal = t.closest('[data-dh-eist-goal]');
      if (eIstGoal && _draft) {
        _draft.istighfarGoal = Number(eIstGoal.dataset.dhEistGoal) || 33;
        patchEntryIstighfarOnly();
        scheduleDraftAutoSave(true);
        return;
      }

      // فرع خطة الإصلاح وإدارة الهاشتاجات
      if (t.closest('#dh-br-back') || t.closest('#dh-br-save')) {
        closeActionPlanBranch();
        return;
      }
      if (t.closest('#dh-hm-back')) {
        _subMode = null;
        _core.nav.closeSubpage(false);
        render();
        return;
      }
      const hmRename = t.closest('[data-dh-hm-rename]');
      if (hmRename) {
        const oldTag = hmRename.dataset.dhHmRename;
        const newTag = await _core.ui.modal({
          title: 'تعديل الهاشتاج',
          message: `استبدال #${oldTag} في جميع الوقفات بـ:`,
          confirmText: 'حفظ',
          promptPlaceholder: 'الاسم الجديد...',
          promptDefault: oldTag,
        });
        if (newTag && newTag.trim() && newTag.trim() !== oldTag) {
          await _M.Storage.renameHashtagAcrossEntries(oldTag, newTag.trim());
          render();
          _core.ui.toast('تم تحديث الهاشتاج.', 'success');
        }
        return;
      }
      const hmDel = t.closest('[data-dh-hm-del]');
      if (hmDel) {
        const tag = hmDel.dataset.dhHmDel;
        const ok = await _core.ui.modal({ title: 'حذف الهاشتاج', message: `حذف #${tag} من جميع الوقفات؟`, confirmText: 'حذف', danger: true });
        if (ok) {
          await _M.Storage.deleteHashtagAcrossEntries(tag);
          render();
        }
      }
    };

    const onSubmit = async (ev) => {
      if (ev.target.id === 'dh-add-cov-form') {
        ev.preventDefault();
        const title = _host.querySelector('#dh-cov-title')?.value.trim();
        if (!title) return;
        const habit = _host.querySelector('#dh-cov-habit')?.value.trim() || '';
        await _M.Storage.saveCovenant({ title, replacementHabit: habit });
        _core.refreshShelf();
        render();
        _core.ui.toast('تم تثبيت العهد بنجاح.', 'success');
      } else if (ev.target.id === 'dh-sp-add-form') {
        ev.preventDefault();
        const text = _host.querySelector('#dh-sp-text')?.value.trim();
        if (!text) return;
        _M.SpiritualData.addCustomItem({
          type: _host.querySelector('#dh-sp-type')?.value || 'hadith',
          themeLabel: _host.querySelector('#dh-sp-theme')?.value.trim() || 'نفحة',
          text,
          source: _host.querySelector('#dh-sp-source')?.value.trim() || 'إضافة شخصية',
        });
        render();
        _core.ui.toast('تمت إضافة المقتبس.', 'success');
      }
    };

    const onInput = (ev) => {
      const id = ev.target.id;
      if (id === 'dh-log-search') {
        _logSearch = ev.target.value;
        const c = _host.querySelector('#dh-log-list-container');
        if (c) c.innerHTML = buildFilteredEntriesHTML();
      } else if (id === 'dh-hm-search') {
        _hmSearch = ev.target.value;
        render();
      } else if (id === 'dh-e-days-ago' && _draft) {
        _draft.occurredDate = dateDaysAgoYMD(Number(ev.target.value || 1));
        patchEntryOccurrenceOnly();
        scheduleDraftAutoSave(false);
      } else if (id === 'dh-e-date-exact' && _draft) {
        _draft.occurredDate = ev.target.value;
        patchEntryOccurrenceOnly();
        scheduleDraftAutoSave(false);
      } else if (id === 'dh-e-time' && _draft) {
        _draft.occurredTime = ev.target.value;
        patchEntryOccurrenceOnly();
        scheduleDraftAutoSave(false);
      } else if (id === 'dh-e-title' || id === 'dh-e-details' || id === 'dh-e-remedy-notes' || id === 'dh-e-ifthen') {
        scheduleDraftAutoSave(false);
      }
    };

    const onChange = (ev) => {
      if (ev.target.id === 'dh-log-status') {
        _logStatus = ev.target.value;
        const c = _host.querySelector('#dh-log-list-container');
        if (c) c.innerHTML = buildFilteredEntriesHTML();
      } else if (ev.target.id === 'dh-log-cat') {
        _logCategory = ev.target.value;
        const c = _host.querySelector('#dh-log-list-container');
        if (c) c.innerHTML = buildFilteredEntriesHTML();
      }
    };

    const onKeydown = (ev) => {
      if (ev.target.id === 'dh-e-tag-input' && (ev.key === 'Enter' || ev.key === ',' || ev.key === '،')) {
        ev.preventDefault();
        if (_draft && ev.target.value.trim()) {
          const clean = _core.hashtags.cleanTagLabel(ev.target.value);
          if (clean) {
            _draft.hashtags = _core.hashtags.deduplicateTags([..._draft.hashtags, clean]);
            ev.target.value = '';
            patchEntryTagsOnly();
            scheduleDraftAutoSave(true);
          }
        }
      } else if ((ev.target.id === 'dh-e-todo-input' || ev.target.id === 'dh-br-todo-input') && ev.key === 'Enter') {
        ev.preventDefault();
        const txt = ev.target.value.trim();
        if (txt && _draft) {
          _draft.todos.push({ id: _core.id('td'), text: txt, done: false });
          ev.target.value = '';
          patchTodosListOnly();
          if (_branchMode === 'direct') persistDirectBranch();
          else scheduleDraftAutoSave(true);
        }
      }
    };

    const onVisChange = () => {
      if (document.hidden && _subMode === 'entry') scheduleDraftAutoSave(true);
    };

    _host.addEventListener('click', onClick);
    _host.addEventListener('submit', onSubmit);
    _host.addEventListener('input', onInput);
    _host.addEventListener('change', onChange);
    _host.addEventListener('keydown', onKeydown);
    document.addEventListener('visibilitychange', onVisChange);

    _cleanupFns = [
      () => _host.removeEventListener('click', onClick),
      () => _host.removeEventListener('submit', onSubmit),
      () => _host.removeEventListener('input', onInput),
      () => _host.removeEventListener('change', onChange),
      () => _host.removeEventListener('keydown', onKeydown),
      () => document.removeEventListener('visibilitychange', onVisChange),
    ];
  }

  /* ========================================================================
     تعريف عقد المنصة القياسي لـ ManasatCore v6.0
     ======================================================================== */
  const DhunubPlatform = {
    id: 'dhunub',
    name: 'منصة الذنوب',
    subtitle: 'محاسبة النفس والتوبة والمتابعة',
    icon: '🌿',
    version: '2.0.0',
    accent: '#1E5647',
    accentHover: '#164236',
    accentDark: '#4DA88D',
    accentDarkHover: '#61BB9F',
    accentSoft: 'rgba(30, 86, 71, 0.11)',
    accentBorder: 'rgba(30, 86, 71, 0.28)',

    styles: `
      [data-platform="dhunub"] .dh-tabs-bar {
        display: flex;
        gap: 0.45rem;
        overflow-x: auto;
        padding-bottom: 0.35rem;
        margin-bottom: 0.85rem;
        scrollbar-width: none;
      }
      [data-platform="dhunub"] .dh-tabs-bar::-webkit-scrollbar { display: none; }
      @media (max-width: 720px) {
        [data-platform="dhunub"] .dh-tabs-bar { display: none; }
      }
    `,

    supportedIntents: ['create-entry', 'open-entry'],

    handleIntent(_core, action, payload = {}) {
      if (action === 'open-entry' && payload.id) {
        openEntryPage(payload.id);
      } else if (action === 'create-entry') {
        openEntryPageWithPreset(payload);
      }
    },

    getBadge() {
      const M = root.Manasat;
      if (!M?.Storage) return '';
      const open = M.Storage.getEntries().filter((e) => e.status === 'pending' || e.status === 'reviewing').length;
      return open > 0 ? String(open) : '';
    },

    getTodayPulse(_core, todayYMD) {
      const M = root.Manasat;
      const entries = M.Storage.getEntries();
      const sessions = M.Storage.getSessions();
      const covenants = M.Storage.getCovenants();
      const total =
        entries.filter((e) => toLocalYMD(e.createdAt) === todayYMD).length +
        sessions.filter((s) => toLocalYMD(s.date) === todayYMD).length +
        covenants.filter((c) => c.lastCheckedDate === todayYMD).length;
      return { label: 'محاسبة اليوم', done: total > 0, count: total };
    },

    getDailySignals(_core, fromYMD, toYMD) {
      const M = root.Manasat;
      const map = {};
      const ensure = (ymd) => {
        if (!map[ymd]) map[ymd] = { frictionCount: 0, hashtags: [], timeline: [] };
        return map[ymd];
      };
      M.Storage.getEntries().forEach((e) => {
        const dt = M.SessionTimer.parseDateSafe(e.occurredAt || e.createdAt);
        const ymd = toLocalYMD(dt);
        if (!ymd || ymd < fromYMD || ymd > toYMD) return;
        const slot = ensure(ymd);
        slot.frictionCount += 1;
        (e.hashtags || []).forEach((t) => slot.hashtags.push({ tag: t, kind: 'friction' }));
        slot.timeline.push({
          type: 'entry',
          id: e.id,
          kindLabel: M.Analytics.getCategoryLabel(e.category),
          title: e.title,
          snippet: (e.details || e.remedyNotes || '').slice(0, 95),
          timeLabel: M.SessionTimer.formatTime(dt),
          sortKey: dt.toISOString(),
        });
      });
      return map;
    },

    search(_core, normQuery) {
      const M = root.Manasat;
      const hits = [];
      M.Storage.getEntries().forEach((e) => {
        const hay = M.Hashtags.normalizeArabic(
          `${e.title} ${e.details} ${e.remedyNotes} ${e.ifThenPlan || ''} ${(e.hashtags || []).join(' ')} ${(e.triggers || []).join(' ')}`
        );
        if (hay.includes(normQuery)) {
          const dt = new Date(e.occurredAt || e.createdAt);
          hits.push({
            type: 'entry',
            id: e.id,
            kindLabel: 'وقفة محاسبة',
            title: e.title,
            snippet: (e.details || e.remedyNotes || '').slice(0, 90),
            dateLabel: M.SessionTimer.formatGregorianDate(dt),
          });
        }
      });
      M.Storage.getCovenants().forEach((c) => {
        if (M.Hashtags.normalizeArabic(`${c.title} ${c.replacementHabit} ${c.notes}`).includes(normQuery)) {
          hits.push({
            type: 'covenant',
            id: c.id,
            kindLabel: 'عهد عملي',
            title: c.title,
            snippet: c.replacementHabit || '',
            dateLabel: `${c.streakDays || 0} يوم`,
          });
        }
      });
      return hits;
    },

    openSearchResult(_core, item) {
      if (item.type === 'entry') {
        openEntryPage(item.id);
      } else if (item.type === 'covenant') {
        _activeTab = 'covenants';
        render();
      }
    },

    getInsights(_core, rangeDays) {
      const M = root.Manasat;
      const all = M.Storage.getEntries();
      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const entries = cutoff
        ? all.filter((e) => new Date(e.occurredAt || e.createdAt).getTime() >= cutoff)
        : all;
      const summary = M.Analytics.computeSummary(entries, M.Storage.getSessions(), M.Storage.getCovenants(), all);
      return {
        totalCount: entries.length,
        summaryLine: `${summary.steadfastDays} يوم ثبات • مراجعة ${summary.reviewRate}%`,
        activityDates: entries.map((e) => e.occurredAt || e.createdAt),
        kpis: [
          { label: 'أيام الثبات', value: `${summary.steadfastDays} يوم` },
          { label: 'المراجعة', value: `${summary.reviewRate}%` },
          { label: 'الوقفات', value: String(entries.length) },
        ],
        insights: summary.insights,
      };
    },

    getPdfSection(_core, rangeDays, hideDetails) {
      const M = root.Manasat;
      const range = rangeDays ? String(rangeDays) : 'all';
      return M.PdfExport?.buildDhunubSection ? M.PdfExport.buildDhunubSection(range, hideDetails) : '';
    },

    mount(container, core) {
      _host = container;
      _core = core;
      _M = root.Manasat;
      _activeTab = 'dashboard';
      _subMode = null;
      _draft = null;
      _inlineLutfStory = null;
      _exitModalOpen = false;
      render();
      attachEvents();
    },

    unmount() {
      clearTimeout(_draftTimer);
      _cleanupFns.forEach((fn) => fn());
      _cleanupFns = [];
      _host = null;
      _core = null;
      _subMode = null;
      _draft = null;
      _inlineLutfStory = null;
      _exitModalOpen = false;
    },
  };

  if (root.ManasatCore && typeof root.ManasatCore.register === 'function') {
    root.ManasatCore.register(DhunubPlatform);
  }
})(window);
