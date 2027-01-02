/**
 * basira.platform.js — «منصة البصيرة وحفظ التجارب» (معمل تقطير الحكمة) — v1.2.0
 * منصة مستقلة بملف واحد لبيئة ManasatCore (استيراد مباشر من الرف الجانبي دون تعديل النواة)
 *
 * المرتكزات:
 *  1. معمل التقطير (الموقف / الفرضية القديمة ← البصيرة المقطّرة ← القاعدة العملية)
 *  2. عدّاد إثبات التجربة (✓ أثبتتها التجربة) لتحويل الملاحظات إلى قواعد راسخة
 *  3. دستور القواعد الشخصي (Personal Codex) + وضع القراءة المتأمّلة
 *  4. الكبسولات الزمنية (رسائل وتقييمات مغلقة لنفسك تُفتح بعد شهر / 3 أشهر / 6 أشهر / سنة مع تعقيب الحاضر)
 *  5. تكامل كامل مع الرؤى الشاملة، البحث الشامل، حضور اليوم، الملخص الشهري والسنوي، وتصدير PDF
 */
(function (root) {
  'use strict';

  const DOMAINS = [
    { id: 'self', label: 'النفس والوعي', icon: '🪞' },
    { id: 'relations', label: 'العلاقات والحدود', icon: '🤝' },
    { id: 'decisions', label: 'القرار والعمل', icon: '⚖️' },
    { id: 'meaning', label: 'المعنى والسكينة', icon: '🌙' },
    { id: 'knowledge', label: 'المنهج والعلم', icon: '📚' },
    { id: 'time_wealth', label: 'الوقت والمال', icon: '⏳' },
  ];

  const STAGES = [
    { id: 'seed', label: 'ملاحظة أولية', icon: '🌱', desc: 'خاطرة أو إشارة تحتاج مراقبة' },
    { id: 'testing', label: 'قيد الاختبار', icon: '🔥', desc: 'تُختبَر حالياً في مواقف الواقع' },
    { id: 'law', label: 'قاعدة راسخة', icon: '💎', desc: 'أثبتتها التجارب وصارت مبدأً ثابتاً' },
  ];

  const CORE_MAXIMS = [
    {
      id: 'bm1',
      type: 'hadith',
      themeLabel: 'حفظ التجارب',
      text: '«العَقلُ حِفظُ التَّجارِبِ، وَخَيرُ ما جَرَّبتَ ما وَعَظَكَ»',
      source: 'أمير المؤمنين علي بن أبي طالب (عليه السلام) — نهج البلاغة',
    },
    {
      id: 'bm2',
      type: 'quran',
      themeLabel: 'البصيرة والاعتبار',
      text: '﴿فَاعْتَبِرُوا يَا أُولِي الْأَبْصَارِ﴾',
      source: 'سورة الحشر — الآية ٢',
    },
    {
      id: 'bm3',
      type: 'hadith',
      themeLabel: 'إعادة النظر',
      text: '«مَنِ استَقبَلَ وُجوهَ الآراءِ عَرَفَ مَواقِعَ الخَطَأِ»',
      source: 'أمير المؤمنين علي بن أبي طالب (عليه السلام) — نهج البلاغة',
    },
    {
      id: 'bm4',
      type: 'quran',
      themeLabel: 'تأمل النفس',
      text: '﴿بَلِ الْإِنسَانُ عَلَىٰ نَفْسِهِ بَصِيرَةٌ﴾',
      source: 'سورة القيامة — الآية ١٤',
    },
    {
      id: 'bm5',
      type: 'hadith',
      themeLabel: 'ثمرة التجربة',
      text: '«التَّجارِبُ عِلمٌ مُستَفادٌ، وَالعَقلُ تَجاربُ مَحفوظَةٌ»',
      source: 'من حِكم أمير المؤمنين (عليه السلام) — غرر الحكم',
    },
    {
      id: 'bm6',
      type: 'wisdom',
      themeLabel: 'تقطير المعنى',
      text: '«ليست الخبرة ما يقع للإنسان، بل ما يصنعه الإنسان بما وقع له بعد أن يهدأ غباره.»',
      source: 'حكمة في حفظ التجارب',
    },
    {
      id: 'bm7',
      type: 'hadith',
      themeLabel: 'السكينة في التمييز',
      text: '«إِذا تَشابَهَتِ الأُمورُ فَانظُر إِلى عَواقِبِها»',
      source: 'أمير المؤمنين علي بن أبي طالب (عليه السلام) — غرر الحكم',
    },
    {
      id: 'bm8',
      type: 'wisdom',
      themeLabel: 'المشاهدة الهادئة',
      text: '«الماء العكِر لا يصفو بالتحريك، بل بالسكون حتى يرسب ما في القاع وتنجلي الرؤية.»',
      source: 'شذرة في البصيرة',
    },
  ];

  const DEFAULT_DATA = {
    experiences: [], // { id, title, date, domain, stage, situation, oldAssumption, insight, rule, hashtags, starred, verifiedCount, lastVerifiedAt, createdAt, updatedAt }
    capsules: [],    // { id, title, createdAt, unlockDate, body, moodContext, openedAt, reflection, reflectionAt, domain }
    customMaxims: [],
  };

  function getDomainObj(id) {
    return DOMAINS.find((d) => d.id === id) || DOMAINS[0];
  }

  function getStageObj(id) {
    return STAGES.find((s) => s.id === id) || STAGES[0];
  }

  function parseDate(core, val) {
    if (core && core.time && typeof core.time.parseDateSafe === 'function') {
      return core.time.parseDateSafe(val);
    }
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
      const [y, m, d] = val.trim().split('-').map(Number);
      return new Date(y, m - 1, d, 12, 0, 0);
    }
    return new Date(val || Date.now());
  }

  function addDaysToYMD(core, days) {
    const d = new Date();
    d.setDate(d.getDate() + Number(days || 0));
    return core.time.toLocalYMD(d);
  }

  function daysUntilYMD(core, targetYMD) {
    const today = parseDate(core, core.time.toLocalYMD());
    const target = parseDate(core, targetYMD);
    return Math.ceil((target.getTime() - today.getTime()) / 86400000);
  }

  function isCapsuleReady(core, cap) {
    if (!cap || !cap.unlockDate) return true;
    return cap.unlockDate <= core.time.toLocalYMD();
  }

  function loadData(core) {
    const raw = core.storage.get(DEFAULT_DATA);
    return {
      experiences: Array.isArray(raw.experiences) ? raw.experiences : [],
      capsules: Array.isArray(raw.capsules) ? raw.capsules : [],
      customMaxims: Array.isArray(raw.customMaxims) ? raw.customMaxims : [],
    };
  }

  // حالة الواجهة الداخلية أثناء التركيب
  let _host = null;
  let _core = null;
  let _data = null;
  let _activeTab = 'lab'; // 'lab' | 'experiences' | 'codex' | 'capsules'
  let _maximId = '';
  let _quickDomain = 'self';
  let _recalledRule = null;

  // فلاتر الديوان والدستور
  let _expSearch = '';
  let _expDomainFilter = 'all';
  let _expStageFilter = 'all';
  let _expStarredOnly = false;
  let _codexDomainFilter = 'all';
  let _codexFocusMode = false;
  let _codexFocusIdx = 0;

  // صفحات فرعية مستقلة (محرر التجربة + محرر/قارئ الكبسولة)
  let _subMode = null; // null | 'exp-editor' | 'cap-editor' | 'cap-reader'
  let _expDraft = null;
  let _expInitialSnap = '';
  let _capDraft = null;
  let _capInitialSnap = '';
  let _readingCapId = null;
  let _draftTimer = null;
  let _exitModalOpen = false;
  let _cleanupFns = [];

  function allMaxims() {
    return [...(_data?.customMaxims || []), ...CORE_MAXIMS];
  }

  function pickDailyMaxim() {
    const list = allMaxims();
    const seed = Math.floor(Date.now() / 86400000);
    return list[seed % list.length];
  }

  function pickRandomMaxim(excludeId) {
    const list = allMaxims();
    const pool = list.length > 1 ? list.filter((x) => x.id !== excludeId) : list;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function readyCapsulesCount() {
    if (!_data || !_core) return 0;
    return _data.capsules.filter((c) => !c.openedAt && isCapsuleReady(_core, c)).length;
  }

  function syncMobileChrome() {
    if (!_core || !_data) return;
    if (_subMode) {
      _core.ui.setBottomNav(null);
      _core.ui.setFab(null);
      return;
    }
    const readyCaps = readyCapsulesCount();
    const rulesCount = _data.experiences.filter((e) => (e.rule || '').trim() || (e.insight || '').trim()).length;

    _core.ui.setBottomNav(
      [
        { id: 'lab', icon: '⚗️', label: 'المعمل', active: _activeTab === 'lab' },
        { id: 'experiences', icon: '📜', label: 'التجارب', badge: _data.experiences.length || '', active: _activeTab === 'experiences' },
        { id: 'codex', icon: '⚖️', label: 'الدستور', badge: rulesCount || '', active: _activeTab === 'codex' },
        { id: 'capsules', icon: '⏳', label: 'الكبسولات', badge: readyCaps || '', active: _activeTab === 'capsules' },
      ],
      (tabId) => {
        _activeTab = tabId;
        render();
      }
    );

    _core.ui.setFab(
      _activeTab === 'capsules'
        ? { icon: '⏳', label: 'كبسولة جديدة', onClick: () => openCapsuleEditor() }
        : { icon: '+', label: 'تقطير تجربة', onClick: () => openExpEditor() }
    );
  }

  /* ========================================================================
     مسودات وحارس الخروج لصفحة تقطير التجربة وصفحة الكبسولة
     ======================================================================== */
  function blankExpDraft() {
    return {
      id: null,
      title: '',
      date: _core.time.toLocalYMD(),
      domain: 'self',
      stage: 'testing',
      situation: '',
      oldAssumption: '',
      insight: '',
      rule: '',
      hashtags: [],
      starred: false,
      verifiedCount: 0,
    };
  }

  function expSnap(d) {
    return JSON.stringify({
      id: d.id || null,
      title: String(d.title || '').trim(),
      date: d.date || '',
      domain: d.domain || 'self',
      stage: d.stage || 'testing',
      situation: String(d.situation || '').trim(),
      oldAssumption: String(d.oldAssumption || '').trim(),
      insight: String(d.insight || '').trim(),
      rule: String(d.rule || '').trim(),
      hashtags: [...(d.hashtags || [])],
      starred: Boolean(d.starred),
    });
  }

  function syncExpInputs() {
    if (!_host || !_expDraft) return;
    const g = (sel) => _host.querySelector(sel);
    if (g('#bs-exp-title')) _expDraft.title = g('#bs-exp-title').value;
    if (g('#bs-exp-date') && g('#bs-exp-date').value) _expDraft.date = g('#bs-exp-date').value;
    if (g('#bs-exp-situation')) _expDraft.situation = g('#bs-exp-situation').value;
    if (g('#bs-exp-old')) _expDraft.oldAssumption = g('#bs-exp-old').value;
    if (g('#bs-exp-insight')) _expDraft.insight = g('#bs-exp-insight').value;
    if (g('#bs-exp-rule')) _expDraft.rule = g('#bs-exp-rule').value;
  }

  function isExpDirty() {
    if (!_expDraft) return false;
    syncExpInputs();
    return expSnap(_expDraft) !== _expInitialSnap;
  }

  function scheduleExpAutoSave(immediate = false) {
    clearTimeout(_draftTimer);
    const saveNow = () => {
      if (_subMode !== 'exp-editor' || !_expDraft) return;
      syncExpInputs();
      if (_expDraft.title.trim() || _expDraft.situation.trim() || _expDraft.insight.trim() || _expDraft.rule.trim()) {
        _core.storage.saveDraft('exp', _expDraft);
        const pill = _host?.querySelector('#bs-autosave-pill');
        if (pill) {
          pill.classList.remove('hidden', 'saving');
          pill.textContent = '✓ حُفظت المسودة آنياً';
        }
      }
    };
    if (immediate) {
      saveNow();
      return;
    }
    const pill = _host?.querySelector('#bs-autosave-pill');
    if (pill) {
      pill.classList.remove('hidden');
      pill.classList.add('saving');
      pill.textContent = 'جارٍ الحفظ...';
    }
    _draftTimer = setTimeout(saveNow, 260);
  }

  function blankCapDraft() {
    return {
      title: '',
      unlockPreset: '90',
      unlockDate: addDaysToYMD(_core, 90),
      domain: 'self',
      moodContext: '',
      body: '',
    };
  }

  function capSnap(d) {
    return JSON.stringify({
      title: String(d.title || '').trim(),
      unlockDate: d.unlockDate || '',
      domain: d.domain || 'self',
      moodContext: String(d.moodContext || '').trim(),
      body: String(d.body || '').trim(),
    });
  }

  function syncCapInputs() {
    if (!_host || !_capDraft) return;
    const g = (sel) => _host.querySelector(sel);
    if (g('#bs-cap-title')) _capDraft.title = g('#bs-cap-title').value;
    if (g('#bs-cap-date') && g('#bs-cap-date').value) _capDraft.unlockDate = g('#bs-cap-date').value;
    if (g('#bs-cap-mood')) _capDraft.moodContext = g('#bs-cap-mood').value;
    if (g('#bs-cap-body')) _capDraft.body = g('#bs-cap-body').value;
  }

  function isCapDirty() {
    if (!_capDraft) return false;
    syncCapInputs();
    return capSnap(_capDraft) !== _capInitialSnap;
  }

  function scheduleCapAutoSave(immediate = false) {
    clearTimeout(_draftTimer);
    const saveNow = () => {
      if (_subMode !== 'cap-editor' || !_capDraft) return;
      syncCapInputs();
      if (_capDraft.title.trim() || _capDraft.body.trim()) {
        _core.storage.saveDraft('capsule', _capDraft);
        const pill = _host?.querySelector('#bs-cap-autosave-pill');
        if (pill) {
          pill.classList.remove('hidden', 'saving');
          pill.textContent = '✓ حُفظت آنياً';
        }
      }
    };
    if (immediate) {
      saveNow();
      return;
    }
    const pill = _host?.querySelector('#bs-cap-autosave-pill');
    if (pill) {
      pill.classList.remove('hidden');
      pill.classList.add('saving');
      pill.textContent = 'جارٍ الحفظ...';
    }
    _draftTimer = setTimeout(saveNow, 260);
  }

  /* ========================================================================
     حفظ وإغلاق الصفحات الفرعية (تقطير تجربة / كبسولة زمنية / قارئ كبسولة)
     ======================================================================== */
  async function saveExperienceFromEditor() {
    syncExpInputs();
    const tagInp = _host?.querySelector('#bs-exp-tag-input');
    if (tagInp && tagInp.value.trim()) {
      const cleaned = _core.hashtags.cleanTagLabel(tagInp.value);
      if (cleaned) _expDraft.hashtags = _core.hashtags.deduplicateTags([..._expDraft.hashtags, cleaned]);
      tagInp.value = '';
    }

    const title = String(_expDraft.title || '').trim();
    const insight = String(_expDraft.insight || '').trim();
    const situation = String(_expDraft.situation || '').trim();
    const rule = String(_expDraft.rule || '').trim();

    if (!title && !insight && !situation) {
      _core.ui.toast('اكتب عنوان التجربة أو البصيرة المقطّرة أولاً.', 'warning');
      return false;
    }

    const now = new Date().toISOString();
    const finalTitle = title || (insight || situation).slice(0, 52);

    if (_expDraft.id) {
      const idx = _data.experiences.findIndex((e) => e.id === _expDraft.id);
      if (idx !== -1) {
        _data.experiences[idx] = {
          ..._data.experiences[idx],
          title: finalTitle,
          date: _expDraft.date || _core.time.toLocalYMD(),
          domain: _expDraft.domain || 'self',
          stage: _expDraft.stage || 'testing',
          situation,
          oldAssumption: String(_expDraft.oldAssumption || '').trim(),
          insight,
          rule,
          hashtags: _expDraft.hashtags || [],
          starred: Boolean(_expDraft.starred),
          updatedAt: now,
        };
      }
    } else {
      const newExpId = _core.id('bexp');
      _data.experiences.unshift({
        id: newExpId,
        title: finalTitle,
        date: _expDraft.date || _core.time.toLocalYMD(),
        domain: _expDraft.domain || 'self',
        stage: _expDraft.stage || 'testing',
        situation,
        oldAssumption: String(_expDraft.oldAssumption || '').trim(),
        insight,
        rule,
        hashtags: _expDraft.hashtags || [],
        starred: Boolean(_expDraft.starred),
        verifiedCount: 0,
        lastVerifiedAt: null,
        createdAt: now,
        updatedAt: now,
      });
      if (_expDraft.sourceRef && _core.links?.add) {
        await _core.links.add(
          _expDraft.sourceRef,
          { platformId: 'basira', type: 'experience', id: newExpId, label: finalTitle },
          'distilled'
        );
      }
    }

    await _core.storage.save(_data);
    _core.storage.clearDraft('exp');
    _subMode = null;
    _expDraft = null;
    _core.nav.closeSubpage(false);
    _activeTab = 'experiences';
    render();
    _core.ui.toast('تم حفظ التجربة المقطّرة في ديوان البصيرة.', 'success');
    return true;
  }

  async function requestCloseExpEditor() {
    if (_exitModalOpen) return false;
    if (isExpDirty()) {
      _exitModalOpen = true;
      const choice = await _core.ui.choiceModal({
        title: 'تأكيد الخروج من معمل التقطير',
        message: 'لديك تدوين لم يُحفظ في ديوان التجارب بعد. هل ترغب في الحفظ والخروج؟',
        choices: [
          { value: 'save', label: '✓ حفظ التجربة والخروج', variant: 'btn-primary' },
          { value: 'discard', label: 'الخروج بدون حفظ', variant: 'btn-danger' },
          { value: 'stay', label: 'البقاء واستكمال التقطير', variant: 'btn-secondary' },
        ],
      });
      _exitModalOpen = false;
      if (choice === 'save') return await saveExperienceFromEditor();
      if (choice === 'discard') {
        _core.storage.clearDraft('exp');
        _subMode = null;
        _expDraft = null;
        _core.nav.closeSubpage(false);
        render();
        return true;
      }
      return false;
    }
    _subMode = null;
    _expDraft = null;
    _core.nav.closeSubpage(false);
    render();
    return true;
  }

  function openExpEditor(expId = null, resumeDraft = false) {
    const saved = _core.storage.loadDraft('exp');
    if (resumeDraft && saved) {
      _expDraft = { ...blankExpDraft(), ...saved };
      _expInitialSnap = expSnap(blankExpDraft());
    } else if (expId) {
      const found = _data.experiences.find((e) => e.id === expId);
      if (!found) return;
      _expDraft = {
        id: found.id,
        title: found.title || '',
        date: found.date || _core.time.toLocalYMD(new Date(found.createdAt)),
        domain: found.domain || 'self',
        stage: found.stage || 'testing',
        situation: found.situation || '',
        oldAssumption: found.oldAssumption || '',
        insight: found.insight || '',
        rule: found.rule || '',
        hashtags: [...(found.hashtags || [])],
        starred: Boolean(found.starred),
        verifiedCount: Number(found.verifiedCount || 0),
      };
      _expInitialSnap = expSnap(_expDraft);
    } else {
      const blank = blankExpDraft();
      _expInitialSnap = expSnap(blank);
      if (saved && !saved.id && (saved.title || saved.situation || saved.insight)) {
        _expDraft = { ...blank, ...saved };
        _core.ui.toast('تم استرجاع مسودة التجربة تلقائياً.', 'info', 2200);
      } else {
        _expDraft = blank;
      }
    }

    _subMode = 'exp-editor';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      if (isExpDirty()) {
        requestCloseExpEditor();
        return false;
      }
      _subMode = null;
      _expDraft = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
    setTimeout(() => _host?.querySelector('#bs-exp-title')?.focus(), 50);
  }

  async function sealCapsuleFromEditor() {
    syncCapInputs();
    const title = String(_capDraft.title || '').trim();
    const body = String(_capDraft.body || '').trim();
    const unlockDate = String(_capDraft.unlockDate || '').trim();
    if (!title || !body) {
      _core.ui.toast('اكتب عنوان الكبسولة ومحتوى رسالتك لنفسك المستقبلية.', 'warning');
      return false;
    }
    if (!unlockDate) {
      _core.ui.toast('اختر تاريخ فتح الكبسولة.', 'warning');
      return false;
    }

    const now = new Date().toISOString();
    _data.capsules.unshift({
      id: _core.id('bcap'),
      title,
      domain: _capDraft.domain || 'self',
      moodContext: String(_capDraft.moodContext || '').trim(),
      body,
      unlockDate,
      createdAt: now,
      openedAt: null,
      reflection: '',
      reflectionAt: null,
    });

    await _core.storage.save(_data);
    _core.storage.clearDraft('capsule');
    _subMode = null;
    _capDraft = null;
    _core.nav.closeSubpage(false);
    _activeTab = 'capsules';
    render();
    _core.ui.haptic(25);
    _core.ui.toast(`🔒 تم ختم الكبسولة الزمنية حتى ${unlockDate}.`, 'success', 3200);
    return true;
  }

  async function requestCloseCapEditor() {
    if (_exitModalOpen) return false;
    if (isCapDirty()) {
      _exitModalOpen = true;
      const choice = await _core.ui.choiceModal({
        title: 'تأكيد الخروج من الكبسولة الزمنية',
        message: 'لديك رسالة غير مختومة بعد. ماذا تفضّل؟',
        choices: [
          { value: 'seal', label: '🔒 ختم الكبسولة وحفظها', variant: 'btn-primary' },
          { value: 'discard', label: 'الخروج بدون حفظ', variant: 'btn-danger' },
          { value: 'stay', label: 'البقاء واستكمال الكتابة', variant: 'btn-secondary' },
        ],
      });
      _exitModalOpen = false;
      if (choice === 'seal') return await sealCapsuleFromEditor();
      if (choice === 'discard') {
        _core.storage.clearDraft('capsule');
        _subMode = null;
        _capDraft = null;
        _core.nav.closeSubpage(false);
        render();
        return true;
      }
      return false;
    }
    _subMode = null;
    _capDraft = null;
    _core.nav.closeSubpage(false);
    render();
    return true;
  }

  function openCapsuleEditor(resumeDraft = false) {
    const saved = _core.storage.loadDraft('capsule');
    const blank = blankCapDraft();
    _capInitialSnap = capSnap(blank);
    if (resumeDraft && saved) {
      _capDraft = { ...blank, ...saved };
    } else if (saved && (saved.title || saved.body)) {
      _capDraft = { ...blank, ...saved };
      _core.ui.toast('تم استرجاع مسودة الكبسولة تلقائياً.', 'info', 2200);
    } else {
      _capDraft = blank;
    }

    _subMode = 'cap-editor';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      if (isCapDirty()) {
        requestCloseCapEditor();
        return false;
      }
      _subMode = null;
      _capDraft = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
    setTimeout(() => _host?.querySelector('#bs-cap-title')?.focus(), 50);
  }

  async function openCapsuleReader(capId, forceEarly = false) {
    const cap = _data.capsules.find((c) => c.id === capId);
    if (!cap) return;

    const ready = isCapsuleReady(_core, cap);
    if (!ready && !cap.openedAt && !forceEarly) {
      const rem = daysUntilYMD(_core, cap.unlockDate);
      const ok = await _core.ui.modal({
        title: '🔒 كبسولة ما زالت مختومة',
        message: `موعد فتح هذه الكبسولة بعد ${rem} يوم (${cap.unlockDate}). هل تفضّل الانتظار، أم فتحها مبكراً الآن؟`,
        confirmText: 'فتح مبكر الآن',
        cancelText: 'إبقاءها مختومة',
      });
      if (!ok) return;
    }

    if (!cap.openedAt) {
      cap.openedAt = new Date().toISOString();
      await _core.storage.save(_data);
      _core.ui.haptic(25);
    }

    _readingCapId = cap.id;
    _subMode = 'cap-reader';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      _subMode = null;
      _readingCapId = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
  }

  /* ========================================================================
     تحديثات DOM الجراحية (منع الوميض وإغلاق الكيبورد وقفز التمرير)
     ======================================================================== */
  function patchMaximCardOnly() {
    if (!_host) return;
    const item = allMaxims().find((x) => x.id === _maximId) || pickDailyMaxim();
    const tagEl = _host.querySelector('#bs-maxim-tag');
    const txtEl = _host.querySelector('#bs-maxim-text');
    const srcEl = _host.querySelector('#bs-maxim-source');
    const typeLbl = item.type === 'quran' ? '📖 قرآن كريم' : item.type === 'hadith' ? '✨ أثر وحكمة' : '🧭 شذرة بصيرة';
    if (tagEl) tagEl.textContent = `${typeLbl} • ${item.themeLabel}`;
    if (txtEl) txtEl.textContent = item.text;
    if (srcEl) srcEl.textContent = item.source;
  }

  function patchQuickDomainOnly() {
    if (!_host) return;
    _host.querySelectorAll('[data-bs-quick-dom]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.bsQuickDom === _quickDomain);
    });
  }

  function patchExpEditorControlsOnly() {
    if (!_host || !_expDraft) return;
    const esc = _core.ui.escapeHTML;

    _host.querySelectorAll('[data-bs-exp-dom]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.bsExpDom === _expDraft.domain);
    });
    _host.querySelectorAll('[data-bs-exp-stage]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.bsExpStage === _expDraft.stage);
    });

    const starBtn = _host.querySelector('#bs-exp-star-toggle');
    if (starBtn) {
      starBtn.classList.toggle('btn-gold', Boolean(_expDraft.starred));
      starBtn.classList.toggle('btn-secondary', !_expDraft.starred);
      starBtn.textContent = _expDraft.starred ? '⭐ مبدأ محوري في الدستور' : '☆ تمييز كمبدأ محوري';
    }

    const chips = _host.querySelector('#bs-exp-tags-chips');
    if (chips) {
      chips.innerHTML = (_expDraft.hashtags || [])
        .map(
          (t, idx) =>
            `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-bs-rm-tag="${idx}">×</button></span>`
        )
        .join('');
    }
  }

  function patchCapEditorControlsOnly() {
    if (!_host || !_capDraft) return;
    _host.querySelectorAll('[data-bs-cap-preset]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.bsCapPreset === _capDraft.unlockPreset);
    });
    _host.querySelectorAll('[data-bs-cap-dom]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.bsCapDom === _capDraft.domain);
    });
    const dateInp = _host.querySelector('#bs-cap-date');
    if (dateInp && document.activeElement !== dateInp) dateInp.value = _capDraft.unlockDate;
    const prevEl = _host.querySelector('#bs-cap-countdown-preview');
    if (prevEl) {
      const rem = daysUntilYMD(_core, _capDraft.unlockDate);
      prevEl.textContent = rem > 0 ? `🔒 ستُفتح بعد ${rem} يوم (${_capDraft.unlockDate})` : `🔓 متاحة للفتح (${_capDraft.unlockDate})`;
    }
  }

  /* ========================================================================
     بناء بطاقات التجارب، الدستور، والكبسولات
     ======================================================================== */
  function renderExperienceCard(e) {
    const esc = _core.ui.escapeHTML;
    const dom = getDomainObj(e.domain);
    const stg = getStageObj(e.stage);
    const tagsHtml = (e.hashtags || []).map((t) => `<span class="hashtag-chip">#${esc(t)}</span>`).join('');
    const ver = Number(e.verifiedCount || 0);

    return `
      <article class="entry-card bs-exp-card ${e.starred ? 'is-starred' : ''}" data-bs-card-id="${esc(e.id)}">
        <div class="flex-between" style="margin-bottom:0.5rem;">
          <div class="flex-row">
            <span class="badge badge-neutral">${dom.icon} ${esc(dom.label)}</span>
            <span class="badge bs-stage-${esc(e.stage)}">${stg.icon} ${esc(stg.label)}</span>
            ${e.starred ? '<span class="badge badge-gold">⭐ محوري</span>' : ''}
          </div>
          <span class="text-xs text-muted">${esc(e.date || '')}</span>
        </div>

        <h3 class="entry-title">${esc(e.title)}</h3>

        ${
          e.insight
            ? `<div class="bs-distilled-quote">«${esc(e.insight)}»</div>`
            : ''
        }

        ${
          e.rule
            ? `<div class="bs-rule-box"><strong>⚖️ القاعدة العملية:</strong> ${esc(e.rule)}</div>`
            : ''
        }

        ${
          e.situation
            ? `<p class="entry-excerpt" style="margin-top:0.45rem;">${esc(e.situation)}</p>`
            : ''
        }

        ${(() => {
          const links = _core.links?.forItem ? _core.links.forItem(e.id) : [];
          if (!links.length) return '';
          return `<div class="synapse-backlinks" style="margin-top:0.45rem;">${links
            .map(
              (lk) =>
                `<button type="button" class="backlink-chip" data-open-link-platform="${esc(lk.platformId)}" data-open-link-type="${esc(lk.type)}" data-open-link-id="${esc(lk.id)}">🔗 ${esc(lk.platformIcon)} أصلها: ${esc(lk.label || lk.platformName)}</button>`
            )
            .join('')}</div>`;
        })()}

        <div class="entry-footer">
          <div class="flex-row">${tagsHtml || '<span class="text-xs text-muted">ديوان البصيرة</span>'}</div>
          <div class="flex-row">
            <button type="button" class="btn btn-sm bs-verify-btn" data-bs-verify="${esc(e.id)}" title="اضغط كلما أثبتت لك الحياة صدق هذه القاعدة">
              ✓ أثبتتها التجربة${ver > 0 ? ` (${ver})` : ''}
            </button>
            <button type="button" class="btn btn-sm btn-secondary" data-bs-edit-exp="${esc(e.id)}">تعديل</button>
            <button type="button" class="btn btn-sm btn-ghost" data-bs-del-exp="${esc(e.id)}">حذف</button>
          </div>
        </div>
      </article>`;
  }

  function buildFilteredExperiencesHTML() {
    const q = _core.hashtags.normalizeArabic(_expSearch);
    const filtered = _data.experiences.filter((e) => {
      if (_expDomainFilter !== 'all' && e.domain !== _expDomainFilter) return false;
      if (_expStageFilter !== 'all' && e.stage !== _expStageFilter) return false;
      if (_expStarredOnly && !e.starred) return false;
      if (q) {
        const hay = _core.hashtags.normalizeArabic(
          `${e.title} ${e.situation} ${e.oldAssumption} ${e.insight} ${e.rule} ${(e.hashtags || []).join(' ')}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      return `<div class="empty-state">
        <div class="empty-state-icon">⚗️</div>
        <p style="font-weight:600;margin-bottom:0.35rem;">${_data.experiences.length === 0 ? 'معمل التقطير ينتظر أول تجربة' : 'لا توجد تجارب مطابقة لخيارات البحث'}</p>
        <p class="text-sm text-muted" style="margin-bottom:1rem;">${_data.experiences.length === 0 ? 'حوّل موقفاً مررت به إلى بصيرة مصقولة وقاعدة عملية تحفظك مستقبلاً.' : 'جرّب تغيير الفلتر أو مسح البحث.'}</p>
        ${_data.experiences.length === 0 ? '<button type="button" class="btn btn-primary" id="bs-empty-exp-btn">+ تقطير أول تجربة</button>' : ''}
      </div>`;
    }
    return filtered.map(renderExperienceCard).join('');
  }

  function patchExperiencesListOnly() {
    const el = _host?.querySelector('#bs-exp-list-container');
    if (el) el.innerHTML = buildFilteredExperiencesHTML();
  }

  function getCodexItems() {
    return _data.experiences
      .filter((e) => (e.insight || '').trim() || (e.rule || '').trim())
      .filter((e) => _codexDomainFilter === 'all' || e.domain === _codexDomainFilter)
      .sort((a, b) => {
        // ترتيب الدستور: المحوري ← الراسخة ← الأكثر إثباتاً بالتجربة ← الأحدث
        const score = (x) =>
          (x.starred ? 1000 : 0) +
          (x.stage === 'law' ? 200 : x.stage === 'testing' ? 50 : 0) +
          Number(x.verifiedCount || 0) * 10;
        return score(b) - score(a);
      });
  }

  function renderCapsuleCard(cap) {
    const esc = _core.ui.escapeHTML;
    const dom = getDomainObj(cap.domain);
    const createdStr = _core.time.formatGregorian(new Date(cap.createdAt));
    const ready = isCapsuleReady(_core, cap);
    const opened = Boolean(cap.openedAt);
    const remDays = daysUntilYMD(_core, cap.unlockDate);

    const statusBadge = opened
      ? '<span class="badge badge-repented">🔓 فُتحت</span>'
      : ready
      ? '<span class="badge badge-gold">✨ جاهزة للفتح الآن</span>'
      : `<span class="badge badge-neutral">🔒 متبقٍّ ${remDays} يوم</span>`;

    return `
      <article class="card bs-capsule-card ${!opened && ready ? 'is-ready' : ''}">
        <div class="flex-between" style="margin-bottom:0.45rem;">
          <div class="flex-row">
            <span class="badge badge-neutral">${dom.icon} ${esc(dom.label)}</span>
            ${statusBadge}
          </div>
          <span class="text-xs text-muted">تُفتح في: ${esc(cap.unlockDate)}</span>
        </div>

        <h3 class="entry-title" style="margin-bottom:0.25rem;">${esc(cap.title)}</h3>
        <div class="text-xs text-muted" style="margin-bottom:0.65rem;">
          كُتبت في ${esc(createdStr)}${cap.moodContext ? ` • حالة وقتها: ${esc(cap.moodContext)}` : ''}
        </div>

        ${
          opened
            ? `<p class="entry-excerpt" style="margin-top:0;">${esc(cap.body.slice(0, 140))}${cap.body.length > 140 ? '...' : ''}</p>
               ${cap.reflection ? `<div class="bs-rule-box" style="margin-bottom:0.65rem;"><strong>تعقيب الحاضر:</strong> ${esc(cap.reflection.slice(0, 110))}${cap.reflection.length > 110 ? '...' : ''}</div>` : ''}`
            : `<div class="bs-sealed-veil">${ready ? '✨ حان موعد فتح هذه الكبسولة وقراءة ما كتبته لنفسك سابقاً.' : '🔒 محتوى الرسالة محجوب بهدوء حتى يحين موعدها لتكتشف أثر الزمن في رؤيتك.'}</div>`
        }

        <div class="flex-between" style="padding-top:0.55rem;border-top:1px dashed var(--border-subtle);">
          <button type="button" class="btn btn-sm ${!opened && ready ? 'btn-gold' : opened ? 'btn-primary' : 'btn-secondary'}" data-bs-open-cap="${esc(cap.id)}">
            ${opened ? 'قراءة وتعقيب الحاضر ←' : ready ? '🔓 فتح الكبسولة الآن' : 'معاينة الحالة 🔒'}
          </button>
          <button type="button" class="btn btn-sm btn-ghost" data-bs-del-cap="${esc(cap.id)}">حذف</button>
        </div>
      </article>`;
  }

  /* ========================================================================
     الصفحات الفرعية المستقلة (1. محرر التجربة  2. محرر الكبسولة  3. قارئ الكبسولة)
     ======================================================================== */
  function renderExpEditorHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _expDraft;
    const domPills = DOMAINS.map(
      (dm) => `<button type="button" class="category-pill ${d.domain === dm.id ? 'selected' : ''}" data-bs-exp-dom="${dm.id}"><span>${dm.icon}</span><span>${esc(dm.label)}</span></button>`
    ).join('');
    const stageBtns = STAGES.map(
      (sg) => `<button type="button" class="segment-btn ${d.stage === sg.id ? 'selected' : ''}" data-bs-exp-stage="${sg.id}" title="${esc(sg.desc)}">${sg.icon} ${esc(sg.label)}</button>`
    ).join('');
    const tagChips = (d.hashtags || [])
      .map((t, idx) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-bs-rm-tag="${idx}">×</button></span>`)
      .join('');

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="bs-exp-back-btn"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <div class="flex-row" style="gap:0.45rem;">
              <h2 class="subpage-title">${d.id ? 'تعديل تجربة مقطّرة' : 'معمل تقطير تجربة'}</h2>
              <span id="bs-autosave-pill" class="autosave-pill hidden">✓ حُفظت آنياً</span>
            </div>
            <span class="subpage-subtitle">الموقف ← البصيرة المقطّرة ← القاعدة العملية</span>
          </div>
        </div>
        <button type="button" id="bs-exp-top-save" class="btn btn-sm btn-primary">حفظ</button>
      </div>

      <div class="workspace-narrow stack">
        <!-- البطاقة 1: خام التجربة -->
        <div class="section-card">
          <div class="section-card-head">
            <span class="section-card-label"><span class="section-icon">1</span> خام التجربة والواقع</span>
          </div>

          <div class="field">
            <label for="bs-exp-title">عنوان التجربة أو الدرس *</label>
            <input type="text" id="bs-exp-title" class="input" value="${esc(d.title)}" placeholder="مثال: الاستعجال في الثقة قبل الاختبار، أو أثر الصمت عند الغضب..." />
          </div>

          <div class="grid grid-2">
            <div class="field">
              <label for="bs-exp-date">تاريخ التجربة</label>
              <input type="date" id="bs-exp-date" class="input" value="${esc(d.date)}" />
            </div>
            <div class="field">
              <label>الأهمية في الدستور</label>
              <button type="button" id="bs-exp-star-toggle" class="btn ${d.starred ? 'btn-gold' : 'btn-secondary'}" style="width:100%;">
                ${d.starred ? '⭐ مبدأ محوري في الدستور' : '☆ تمييز كمبدأ محوري'}
              </button>
            </div>
          </div>

          <div class="field">
            <label>المجال</label>
            <div class="category-grid">${domPills}</div>
          </div>

          <div class="field">
            <label for="bs-exp-situation">الموقف كما وقع (بموضوعية وهدوء)</label>
            <textarea id="bs-exp-situation" class="textarea" style="min-height:95px;" placeholder="ما الذي حدث فعلاً؟ افصل بين الحقائق وبين الانفعال المؤقت...">${esc(d.situation)}</textarea>
          </div>

          <div class="field">
            <label for="bs-exp-old">ما الذي كنت أظنه قبل هذه التجربة؟ (الفرضية القديمة — اختياري)</label>
            <input type="text" id="bs-exp-old" class="input" value="${esc(d.oldAssumption)}" placeholder="مثال: كنت أظن أن شرح الموقف مراراً سيغيّر قناعة الطرف الآخر..." />
          </div>
        </div>

        <!-- البطاقة 2: التقطير -->
        <div class="section-card" style="border-inline-start:4px solid var(--accent-primary);">
          <div class="section-card-head">
            <span class="section-card-label"><span class="section-icon">2</span> البصيرة المقطّرة (جوهر الحكمة)</span>
          </div>

          <div class="field">
            <label for="bs-exp-insight">لخّص الدرس في جملة مصقولة واحدة</label>
            <textarea id="bs-exp-insight" class="textarea" style="min-height:82px;font-family:var(--font-serif);font-size:calc(1.12rem * var(--font-scale));" placeholder="مثال: الوضوح الهادئ يختصر سنوات من الجدل، والحدود الواضحة تحفظ الودّ لا تهدمه...">${esc(d.insight)}</textarea>
          </div>

          <div class="field">
            <label>درجة نضج القاعدة</label>
            <div class="segment-group">${stageBtns}</div>
          </div>
        </div>

        <!-- البطاقة 3: القاعدة العملية والهاشتاجات -->
        <div class="section-card">
          <div class="section-card-head">
            <span class="section-card-label"><span class="section-icon">3</span> القاعدة العملية للمستقبل</span>
          </div>

          <div class="field">
            <label for="bs-exp-rule">إذا تكرر هذا النمط مستقبلاً ← كيف سأتصرف؟</label>
            <textarea id="bs-exp-rule" class="textarea" style="min-height:85px;" placeholder="مثال: أؤجّل أي قرار أو ردّ حاسم 24 ساعة حتى يصفو الذهن ويزول أثر اللحظة...">${esc(d.rule)}</textarea>
          </div>

          <div class="field">
            <label for="bs-exp-tag-input">هاشتاجات (يدعم المسافات — اضغط Enter)</label>
            <div class="tag-input-box">
              <div id="bs-exp-tags-chips" class="flex-row">${tagChips}</div>
              <input type="text" id="bs-exp-tag-input" placeholder="مثال: حدود شخصية، اتخاذ القرار، هدوء الذهن..." autocomplete="off" />
              <button type="button" id="bs-exp-add-tag" class="btn btn-sm btn-ghost">+ أضف</button>
            </div>
          </div>
        </div>
      </div>

      <div class="entry-sticky-bar">
        <div class="entry-sticky-inner">
          <button type="button" id="bs-exp-cancel-btn" class="btn btn-secondary" style="flex:0.42;">رجوع</button>
          <button type="button" id="bs-exp-bottom-save" class="btn btn-primary" style="flex:1;">حفظ في ديوان البصيرة</button>
        </div>
      </div>
    `;
  }

  function renderCapEditorHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _capDraft;
    const presets = [
      { id: '30', label: 'بعد شهر' },
      { id: '90', label: 'بعد 3 أشهر' },
      { id: '180', label: 'بعد 6 أشهر' },
      { id: '365', label: 'بعد سنة' },
      { id: 'custom', label: 'تاريخ مخصص' },
    ];
    const domPills = DOMAINS.map(
      (dm) => `<button type="button" class="category-pill ${d.domain === dm.id ? 'selected' : ''}" data-bs-cap-dom="${dm.id}"><span>${dm.icon}</span><span>${esc(dm.label)}</span></button>`
    ).join('');
    const rem = daysUntilYMD(_core, d.unlockDate);

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="bs-cap-back-btn"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <div class="flex-row" style="gap:0.45rem;">
              <h2 class="subpage-title">كبسولة زمنية لنفسي</h2>
              <span id="bs-cap-autosave-pill" class="autosave-pill hidden">✓ حُفظت آنياً</span>
            </div>
            <span class="subpage-subtitle">رسالة صادقة تُختم الآن وتُفتح في المستقبل لقياس النضج</span>
          </div>
        </div>
        <button type="button" id="bs-cap-top-save" class="btn btn-sm btn-primary">ختم 🔒</button>
      </div>

      <div class="workspace-narrow stack">
        <div class="section-card">
          <div class="field">
            <label for="bs-cap-title">عنوان الكبسولة *</label>
            <input type="text" id="bs-cap-title" class="input" value="${esc(d.title)}" placeholder="مثال: أين أنا الآن وما الذي أرجو أن أراه بوضوح بعد 6 أشهر؟" />
          </div>

          <div class="field">
            <label>موعد الفتح</label>
            <div class="choice-grid">
              ${presets.map((p) => `<button type="button" class="choice-pill ${d.unlockPreset === p.id ? 'selected' : ''}" data-bs-cap-preset="${p.id}">${p.label}</button>`).join('')}
            </div>
          </div>

          <div class="grid grid-2">
            <div class="field">
              <label for="bs-cap-date">تاريخ الفتح الدقيق</label>
              <input type="date" id="bs-cap-date" class="input" value="${esc(d.unlockDate)}" />
            </div>
            <div class="field" style="justify-content:flex-end;">
              <div id="bs-cap-countdown-preview" class="occurrence-preview">
                ${rem > 0 ? `🔒 ستُفتح بعد ${rem} يوم (${esc(d.unlockDate)})` : `🔓 متاحة للفتح (${esc(d.unlockDate)})`}
              </div>
            </div>
          </div>

          <div class="field">
            <label>المجال</label>
            <div class="category-grid">${domPills}</div>
          </div>
        </div>

        <div class="section-card">
          <div class="field">
            <label for="bs-cap-mood">وصْف حالتي الذهنية اليوم (كلمة أو اثنتان — اختياري)</label>
            <input type="text" id="bs-cap-mood" class="input" value="${esc(d.moodContext)}" placeholder="مثال: مرحلة انتقال، تساؤل هادئ، بداية مسار جديد..." />
          </div>

          <div class="field">
            <label for="bs-cap-body">رسالتك إلى نفسك المستقبلية *</label>
            <textarea id="bs-cap-body" class="textarea" style="min-height:165px;" placeholder="اكتب ما يشغل بالك الآن، قراراتك الكبرى، مخاوفك، وتوقعاتك — لتقرأها لاحقاً بعين أكثر اتساعاً...">${esc(d.body)}</textarea>
          </div>
        </div>
      </div>

      <div class="entry-sticky-bar">
        <div class="entry-sticky-inner">
          <button type="button" id="bs-cap-cancel-btn" class="btn btn-secondary" style="flex:0.42;">رجوع</button>
          <button type="button" id="bs-cap-bottom-save" class="btn btn-primary" style="flex:1;">🔒 ختم الكبسولة الزمنية</button>
        </div>
      </div>
    `;
  }

  function renderCapReaderHTML() {
    const esc = _core.ui.escapeHTML;
    const cap = _data.capsules.find((c) => c.id === _readingCapId);
    if (!cap) return '';
    const dom = getDomainObj(cap.domain);
    const createdStr = _core.time.formatGregorian(new Date(cap.createdAt));

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="bs-capr-back-btn"><span>→</span><span>الكبسولات</span></button>
          <div style="min-width:0;">
            <h2 class="subpage-title">🔓 كبسولة مفتوحة</h2>
            <span class="subpage-subtitle">كُتبت في ${esc(createdStr)}</span>
          </div>
        </div>
        <button type="button" id="bs-capr-distill-btn" class="btn btn-sm btn-gold">تقطير كبصيرة ⚗️</button>
      </div>

      <div class="workspace-narrow stack">
        <div class="section-card" style="border-inline-start:4px solid var(--accent-primary);">
          <div class="flex-between">
            <span class="badge badge-neutral">${dom.icon} ${esc(dom.label)}</span>
            <span class="text-xs text-muted">موعد الفتح: ${esc(cap.unlockDate)}</span>
          </div>
          <h3 style="margin:0;font-size:var(--text-xl);">${esc(cap.title)}</h3>
          ${cap.moodContext ? `<div class="text-xs text-muted">حالة وقت الكتابة: ${esc(cap.moodContext)}</div>` : ''}
          <div class="bs-capsule-letter">${esc(cap.body)}</div>
        </div>

        <div class="section-card">
          <div class="section-card-head">
            <span class="section-card-label"><span class="section-icon">🪞</span> تعقيب الحاضر — كيف تغيّرت رؤيتك منذ ذلك اليوم؟</span>
          </div>
          <div class="field">
            <textarea id="bs-capr-reflection" class="textarea" style="min-height:115px;" placeholder="ما الذي تبيّن لك الآن ولم يكن واضحاً وقتها؟ هل تحققت مخاوفك أم تبدّدت؟ ما الدرس الأعمق؟">${esc(cap.reflection || '')}</textarea>
          </div>
          <div class="flex-row" style="justify-content:flex-end;">
            <button type="button" id="bs-capr-save-ref" class="btn btn-primary">حفظ تعقيب الحاضر</button>
          </div>
        </div>
      </div>
    `;
  }

  /* ========================================================================
     الرسم الرئيسي لأقسام المنصة الأربعة
     ======================================================================== */
  function render() {
    if (!_host || !_core || !_data) return;
    const esc = _core.ui.escapeHTML;

    syncMobileChrome();

    if (_subMode === 'exp-editor' && _expDraft) {
      _host.innerHTML = renderExpEditorHTML();
      return;
    }
    if (_subMode === 'cap-editor' && _capDraft) {
      _host.innerHTML = renderCapEditorHTML();
      return;
    }
    if (_subMode === 'cap-reader' && _readingCapId) {
      _host.innerHTML = renderCapReaderHTML();
      return;
    }

    const maxim = allMaxims().find((x) => x.id === _maximId) || pickDailyMaxim();
    _maximId = maxim.id;
    const typeLbl = maxim.type === 'quran' ? '📖 قرآن كريم' : maxim.type === 'hadith' ? '✨ أثر وحكمة' : '🧭 شذرة بصيرة';

    const savedExpDraft = _core.storage.loadDraft('exp');
    const hasExpDraft = Boolean(savedExpDraft && (savedExpDraft.title || savedExpDraft.situation || savedExpDraft.insight));
    const readyCaps = _data.capsules.filter((c) => !c.openedAt && isCapsuleReady(_core, c));
    const lawsCount = _data.experiences.filter((e) => e.stage === 'law').length;
    const totalVerifications = _data.experiences.reduce((acc, e) => acc + Number(e.verifiedCount || 0), 0);
    const rulesCount = _data.experiences.filter((e) => (e.rule || '').trim() || (e.insight || '').trim()).length;

    let tabBody = '';

    if (_activeTab === 'lab') {
      const domChips = DOMAINS.map(
        (dm) => `<button type="button" class="choice-pill ${_quickDomain === dm.id ? 'selected' : ''}" data-bs-quick-dom="${dm.id}">${dm.icon} ${esc(dm.label)}</button>`
      ).join('');
      const recentExps = _data.experiences.slice(0, 3).map(renderExperienceCard).join('');

      tabBody = `
        <div class="stack">
          ${
            readyCaps.length > 0
              ? `<div class="bs-ready-cap-banner">
                   <div>
                     <div style="font-weight:700;font-size:var(--text-sm);">⏳ لديك ${readyCaps.length} كبسولة زمنية حان موعد فتحها!</div>
                     <div class="text-xs text-secondary">«${esc(readyCaps[0].title)}» — افتحها الآن واقرأ ما كتبته لنفسك سابقاً</div>
                   </div>
                   <button type="button" class="btn btn-sm btn-gold" data-bs-open-cap="${esc(readyCaps[0].id)}">🔓 فتح الكبسولة</button>
                 </div>`
              : ''
          }

          ${
            hasExpDraft
              ? `<div class="draft-recovery-banner">
                   <div style="min-width:0;">
                     <div style="font-weight:700;font-size:var(--text-sm);">⚗️ لديك مسودة تجربة قيد التقطير</div>
                     <div class="text-xs text-secondary">«${esc((savedExpDraft.title || savedExpDraft.insight || savedExpDraft.situation || '').slice(0, 48))}»</div>
                   </div>
                   <div class="flex-row">
                     <button type="button" class="btn btn-sm btn-primary" id="bs-resume-exp-draft">استكمال</button>
                     <button type="button" class="btn btn-sm btn-ghost" id="bs-discard-exp-draft">مسح</button>
                   </div>
                 </div>`
              : ''
          }

          <!-- بطاقة شذرة البصيرة -->
          <article class="card bs-maxim-hero">
            <div class="flex-between">
              <span id="bs-maxim-tag" class="bs-indigo-tag">${typeLbl} • ${esc(maxim.themeLabel)}</span>
              <button type="button" id="bs-next-maxim-btn" class="btn btn-sm btn-ghost">شذرة أخرى ↻</button>
            </div>
            <p id="bs-maxim-text" class="spiritual-text">${esc(maxim.text)}</p>
            <div id="bs-maxim-source" class="spiritual-source">${esc(maxim.source)}</div>
          </article>

          <!-- شريط استحضار قاعدة من أرشيفك + بدء تقطير -->
          <div class="bs-recall-banner">
            <div class="flex-between">
              <div>
                <div style="font-weight:700;font-size:var(--text-base);">🧭 استحضار من دستورك الشخصي</div>
                <div class="text-xs text-secondary">
                  ${rulesCount > 0 ? `لديك ${rulesCount} بصيرة وقاعدة مقطّرة — استدعِ واحدة قبل اتخاذ قرار أو عند الحيرة` : 'قطّر أول تجربة مررت بها لتبني دستورك الشخصي من الحكمة العملية'}
                </div>
              </div>
              <div class="flex-row">
                <button type="button" id="bs-recall-rule-btn" class="btn btn-sm btn-secondary">استحضار قاعدة 🧭</button>
                <button type="button" id="bs-open-new-exp-hero" class="btn btn-sm btn-primary">+ تقطير تجربة</button>
              </div>
            </div>
            ${
              _recalledRule
                ? `<div class="bs-recalled-card anim-fade-up">
                     <div class="flex-between" style="margin-bottom:0.3rem;">
                       <strong style="color:var(--accent-primary);">${getDomainObj(_recalledRule.domain).icon} ${esc(_recalledRule.title)}</strong>
                       <button type="button" id="bs-close-recall-btn" class="btn btn-sm btn-ghost" style="min-height:26px;">✕</button>
                     </div>
                     ${_recalledRule.insight ? `<p class="bs-distilled-quote" style="margin:0.3rem 0;">«${esc(_recalledRule.insight)}»</p>` : ''}
                     ${_recalledRule.rule ? `<div class="text-xs text-secondary"><strong>القاعدة:</strong> ${esc(_recalledRule.rule)}</div>` : ''}
                   </div>`
                : ''
            }
          </div>

          <!-- 4 مؤشرات -->
          <div class="grid grid-4">
            <div class="card stat-card stat-accent-emerald">
              <span class="stat-label">التجارب المقطّرة</span>
              <span class="stat-value">${_data.experiences.length}</span>
              <span class="stat-meta">في ديوان البصيرة</span>
            </div>
            <div class="card stat-card stat-accent-gold">
              <span class="stat-label">قواعد راسخة 💎</span>
              <span class="stat-value">${lawsCount}</span>
              <span class="stat-meta">من أصل ${rulesCount} بصيرة</span>
            </div>
            <div class="card stat-card stat-accent-success">
              <span class="stat-label">إثباتات الواقع</span>
              <span class="stat-value">${totalVerifications}</span>
              <span class="stat-meta">مرّة أثبتتها التجربة</span>
            </div>
            <div class="card stat-card stat-accent-info">
              <span class="stat-label">الكبسولات الزمنية</span>
              <span class="stat-value">${_data.capsules.length}</span>
              <span class="stat-meta">${readyCaps.length > 0 ? `${readyCaps.length} جاهزة للفتح` : 'رسائل للمستقبل'}</span>
            </div>
          </div>

          <!-- تقطير خاطف لقاعدة أو بصيرة في 5 ثوانٍ -->
          <form id="bs-quick-insight-form" class="card stack" style="gap:0.8rem;">
            <div class="flex-between">
              <h3 class="card-title" style="font-size:var(--text-base);">⚡ تقطير بصيرة سريعة</h3>
              <span class="text-xs text-muted">تُحفظ فوراً في ديوانك ودستورك</span>
            </div>
            <div class="todo-add-row">
              <input type="text" id="bs-quick-insight-input" class="input" placeholder="اكتب جملة البصيرة أو القاعدة التي استنتجتها اليوم..." autocomplete="off" />
              <button type="submit" class="btn btn-primary">حفظ</button>
            </div>
            <div class="choice-grid">${domChips}</div>
          </form>

          ${
            recentExps
              ? `<div class="stack" style="gap:0.7rem;">
                   <div class="flex-between">
                     <h3 style="margin:0;font-size:var(--text-base);">أحدث التجارب المقطّرة</h3>
                     <button type="button" class="btn btn-sm btn-ghost" data-bs-tab="experiences">ديوان التجارب ←</button>
                   </div>
                   ${recentExps}
                 </div>`
              : ''
          }
        </div>`;
    } else if (_activeTab === 'experiences') {
      tabBody = `
        <div class="stack">
          <div class="card card-soft stack" style="gap:0.75rem;">
            <div class="flex-between">
              <div>
                <h2 class="card-title" style="font-size:var(--text-lg);">📜 ديوان التجارب المقطّرة (${_data.experiences.length})</h2>
                <p class="card-subtitle">كل تجربة تمر من خام الحدث إلى بصيرة مصقولة وقاعدة عملية</p>
              </div>
              <button type="button" id="bs-open-new-exp-btn" class="btn btn-primary">+ تقطير تجربة</button>
            </div>
            <div class="flex-row">
              <input type="search" id="bs-exp-search" class="input" style="flex:1;min-width:170px;" value="${esc(_expSearch)}" placeholder="ابحث في التجارب، البصائر، القواعد، أو الهاشتاج..." />
              <select id="bs-exp-dom-filter" class="select" style="width:auto;">
                <option value="all" ${_expDomainFilter === 'all' ? 'selected' : ''}>جميع المجالات</option>
                ${DOMAINS.map((dm) => `<option value="${dm.id}" ${_expDomainFilter === dm.id ? 'selected' : ''}>${dm.icon} ${esc(dm.label)}</option>`).join('')}
              </select>
              <select id="bs-exp-stage-filter" class="select" style="width:auto;">
                <option value="all" ${_expStageFilter === 'all' ? 'selected' : ''}>كل الدرجات</option>
                ${STAGES.map((sg) => `<option value="${sg.id}" ${_expStageFilter === sg.id ? 'selected' : ''}>${sg.icon} ${esc(sg.label)}</option>`).join('')}
              </select>
              <button type="button" id="bs-exp-star-filter" class="btn ${_expStarredOnly ? 'btn-gold' : 'btn-secondary'}">⭐ المحوري</button>
            </div>
          </div>
          <div id="bs-exp-list-container" class="stack">${buildFilteredExperiencesHTML()}</div>
        </div>`;
    } else if (_activeTab === 'codex') {
      const items = getCodexItems();
      if (_codexFocusIdx >= items.length) _codexFocusIdx = 0;
      const focusItem = items[_codexFocusIdx];

      tabBody = `
        <div class="stack">
          <div class="card card-soft flex-between">
            <div>
              <h2 class="card-title" style="font-size:var(--text-lg);">⚖️ دستور القواعد الشخصي (${items.length})</h2>
              <p class="card-subtitle">خلاصة ما علّمتك إياه الحياة — مرتّبة حسب الرسوخ وإثبات التجربة</p>
            </div>
            <div class="flex-row">
              <select id="bs-codex-dom-filter" class="select" style="width:auto;">
                <option value="all" ${_codexDomainFilter === 'all' ? 'selected' : ''}>جميع المجالات</option>
                ${DOMAINS.map((dm) => `<option value="${dm.id}" ${_codexDomainFilter === dm.id ? 'selected' : ''}>${dm.icon} ${esc(dm.label)}</option>`).join('')}
              </select>
              <button type="button" id="bs-codex-focus-toggle" class="btn ${_codexFocusMode ? 'btn-primary' : 'btn-secondary'}">
                ${_codexFocusMode ? 'عرض القائمة' : '📖 قراءة متأمّلة'}
              </button>
            </div>
          </div>

          ${
            items.length === 0
              ? `<div class="empty-state">
                   <div class="empty-state-icon">⚖️</div>
                   <p style="font-weight:600;margin-bottom:0.35rem;">دستورك الشخصي ما زال نقيّاً</p>
                   <p class="text-sm text-muted" style="margin-bottom:1rem;">أضف أول بصيرة أو قاعدة عملية لتبدأ بتشكيل مبادئك المستخلصة من الواقع.</p>
                   <button type="button" class="btn btn-primary" id="bs-codex-new-btn">+ تقطير أول قاعدة</button>
                 </div>`
              : _codexFocusMode && focusItem
              ? `<article class="card bs-codex-focus-card anim-fade-up">
                   <div class="flex-between" style="width:100%;">
                     <span class="badge badge-neutral">${getDomainObj(focusItem.domain).icon} ${esc(getDomainObj(focusItem.domain).label)}</span>
                     <span class="text-xs text-muted">${_codexFocusIdx + 1} / ${items.length}</span>
                   </div>
                   <div class="bs-codex-focus-quote">«${esc(focusItem.insight || focusItem.title)}»</div>
                   ${focusItem.rule ? `<div class="bs-rule-box" style="width:100%;"><strong>القاعدة العملية:</strong> ${esc(focusItem.rule)}</div>` : ''}
                   <div class="flex-between" style="width:100%;margin-top:0.4rem;">
                     <button type="button" id="bs-codex-prev" class="btn btn-secondary">→ السابقة</button>
                     <button type="button" class="btn btn-sm bs-verify-btn" data-bs-verify="${esc(focusItem.id)}">✓ أثبتتها التجربة (${focusItem.verifiedCount || 0})</button>
                     <button type="button" id="bs-codex-next" class="btn btn-primary">التالية ←</button>
                   </div>
                 </article>`
              : `<div class="stack" style="gap:0.7rem;">
                   ${items
                     .map((item, idx) => {
                       const dm = getDomainObj(item.domain);
                       const sg = getStageObj(item.stage);
                       return `
                         <article class="card bs-codex-row ${item.starred ? 'is-starred' : ''}">
                           <div class="flex-between" style="margin-bottom:0.35rem;">
                             <div class="flex-row">
                               <span class="bs-codex-num">${idx + 1}</span>
                               <span class="badge badge-neutral">${dm.icon} ${esc(dm.label)}</span>
                               <span class="badge bs-stage-${esc(item.stage)}">${sg.icon} ${esc(sg.label)}</span>
                             </div>
                             <button type="button" class="btn btn-sm bs-verify-btn" data-bs-verify="${esc(item.id)}">✓ ${item.verifiedCount || 0}</button>
                           </div>
                           ${item.insight ? `<p class="bs-distilled-quote" style="margin:0.25rem 0;">«${esc(item.insight)}»</p>` : `<h3 class="entry-title">${esc(item.title)}</h3>`}
                           ${item.rule ? `<div class="bs-rule-box" style="margin-top:0.4rem;"><strong>القاعدة:</strong> ${esc(item.rule)}</div>` : ''}
                           <div class="flex-row" style="justify-content:flex-end;margin-top:0.5rem;">
                             <button type="button" class="btn btn-sm btn-ghost" data-bs-edit-exp="${esc(item.id)}">فتح أصل التجربة ←</button>
                           </div>
                         </article>`;
                     })
                     .join('')}
                 </div>`
          }
        </div>`;
    } else if (_activeTab === 'capsules') {
      const sortedCaps = [..._data.capsules].sort((a, b) => {
        const aReady = !a.openedAt && isCapsuleReady(_core, a) ? 1 : 0;
        const bReady = !b.openedAt && isCapsuleReady(_core, b) ? 1 : 0;
        if (bReady !== aReady) return bReady - aReady;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });

      tabBody = `
        <div class="stack">
          <div class="card card-soft flex-between">
            <div>
              <h2 class="card-title" style="font-size:var(--text-lg);">⏳ الكبسولات الزمنية (${_data.capsules.length})</h2>
              <p class="card-subtitle">رسائل مختومة إلى نفسك المستقبلية لتشهد تحوّل وعيك بمرور الشهور والسنوات</p>
            </div>
            <button type="button" id="bs-open-new-cap-btn" class="btn btn-primary">+ ختم كبسولة جديدة</button>
          </div>

          ${
            sortedCaps.length > 0
              ? `<div class="stack" style="gap:0.75rem;">${sortedCaps.map(renderCapsuleCard).join('')}</div>`
              : `<div class="empty-state">
                   <div class="empty-state-icon">⏳</div>
                   <p style="font-weight:600;margin-bottom:0.35rem;">لا توجد كبسولات زمنية بعد</p>
                   <p class="text-sm text-muted" style="margin-bottom:1rem;">اكتب رسالة صادقة لنفسك بعد 3 أشهر أو سنة — ستُغلق بهدوء حتى يحين موعدها.</p>
                   <button type="button" class="btn btn-primary" id="bs-empty-cap-btn">+ كتابة أول كبسولة</button>
                 </div>`
          }
        </div>`;
    }

    _host.innerHTML = `
      <div class="bs-tabs-bar">
        <button type="button" class="nav-tab ${_activeTab === 'lab' ? 'active' : ''}" data-bs-tab="lab">⚗️ المعمل</button>
        <button type="button" class="nav-tab ${_activeTab === 'experiences' ? 'active' : ''}" data-bs-tab="experiences">📜 ديوان التجارب <span class="tab-badge">${_data.experiences.length}</span></button>
        <button type="button" class="nav-tab ${_activeTab === 'codex' ? 'active' : ''}" data-bs-tab="codex">⚖️ دستور القواعد <span class="tab-badge">${rulesCount}</span></button>
        <button type="button" class="nav-tab ${_activeTab === 'capsules' ? 'active' : ''}" data-bs-tab="capsules">⏳ الكبسولات الزمنية ${readyCaps.length > 0 ? `<span class="tab-badge">${readyCaps.length}</span>` : ''}</button>
      </div>
      ${tabBody}
    `;
  }

  /* ========================================================================
     ربط الأحداث بتفويض واحد نظيف على حاوية المنصة
     ======================================================================== */
  function attachEvents() {
    const onClick = async (ev) => {
      const t = ev.target;

      const tabBtn = t.closest('[data-bs-tab]');
      if (tabBtn) {
        _activeTab = tabBtn.dataset.bsTab;
        render();
        return;
      }

      if (t.closest('#bs-next-maxim-btn')) {
        _maximId = pickRandomMaxim(_maximId).id;
        patchMaximCardOnly();
        return;
      }

      const qDom = t.closest('[data-bs-quick-dom]');
      if (qDom) {
        _quickDomain = qDom.dataset.bsQuickDom;
        patchQuickDomainOnly();
        return;
      }

      if (t.closest('#bs-recall-rule-btn')) {
        const pool = _data.experiences.filter((e) => (e.insight || '').trim() || (e.rule || '').trim());
        if (pool.length === 0) {
          _core.ui.toast('قطّر أول تجربة أولاً لتستحضر منها قواعدك لاحقاً.', 'info', 2800);
          openExpEditor();
          return;
        }
        const candidates = pool.length > 1 && _recalledRule ? pool.filter((x) => x.id !== _recalledRule.id) : pool;
        _recalledRule = candidates[Math.floor(Math.random() * candidates.length)];
        _core.ui.haptic(16);
        render();
        return;
      }

      if (t.closest('#bs-close-recall-btn')) {
        _recalledRule = null;
        render();
        return;
      }

      if (t.closest('#bs-open-new-exp-hero') || t.closest('#bs-open-new-exp-btn') || t.closest('#bs-empty-exp-btn') || t.closest('#bs-codex-new-btn')) {
        openExpEditor();
        return;
      }

      if (t.closest('#bs-resume-exp-draft')) {
        openExpEditor(null, true);
        return;
      }
      if (t.closest('#bs-discard-exp-draft')) {
        _core.storage.clearDraft('exp');
        render();
        return;
      }

      // إثبات صدق القاعدة بالتجربة (+1 وترقية تلقائية إلى "قاعدة راسخة 💎" عند 3 إثباتات!)
      const verBtn = t.closest('[data-bs-verify]');
      if (verBtn) {
        const exp = _data.experiences.find((e) => e.id === verBtn.dataset.bsVerify);
        if (exp) {
          exp.verifiedCount = Number(exp.verifiedCount || 0) + 1;
          exp.lastVerifiedAt = new Date().toISOString();
          let promoted = false;
          if (exp.verifiedCount >= 3 && exp.stage !== 'law') {
            exp.stage = 'law';
            promoted = true;
          }
          _core.ui.haptic(18);
          await _core.storage.save(_data);
          if (_activeTab === 'experiences') patchExperiencesListOnly();
          else render();
          _core.ui.toast(
            promoted
              ? '💎 ترقّت القاعدة تلقائياً إلى «قاعدة راسخة» بعد 3 إثباتات من الواقع!'
              : `✓ تم توثيق إثبات التجربة (${exp.verifiedCount}).`,
            promoted ? 'success' : 'info',
            2600
          );
        }
        return;
      }

      const editExp = t.closest('[data-bs-edit-exp]');
      if (editExp) {
        openExpEditor(editExp.dataset.bsEditExp);
        return;
      }

      const delExp = t.closest('[data-bs-del-exp]');
      if (delExp) {
        const ok = await _core.ui.modal({
          title: 'حذف التجربة',
          message: 'هل تريد حذف هذه التجربة وقاعدتها من ديوان البصيرة؟',
          confirmText: 'حذف',
          danger: true,
        });
        if (ok) {
          _data.experiences = _data.experiences.filter((e) => e.id !== delExp.dataset.bsDelExp);
          if (_recalledRule && _recalledRule.id === delExp.dataset.bsDelExp) _recalledRule = null;
          await _core.storage.save(_data);
          render();
        }
        return;
      }

      if (t.closest('#bs-exp-star-filter')) {
        _expStarredOnly = !_expStarredOnly;
        const btn = _host.querySelector('#bs-exp-star-filter');
        if (btn) {
          btn.classList.toggle('btn-gold', _expStarredOnly);
          btn.classList.toggle('btn-secondary', !_expStarredOnly);
        }
        patchExperiencesListOnly();
        return;
      }

      // دستور القواعد — وضع القراءة المتأمّلة
      if (t.closest('#bs-codex-focus-toggle')) {
        _codexFocusMode = !_codexFocusMode;
        _codexFocusIdx = 0;
        render();
        return;
      }
      if (t.closest('#bs-codex-prev')) {
        const len = getCodexItems().length;
        if (len > 0) {
          _codexFocusIdx = (_codexFocusIdx - 1 + len) % len;
          render();
        }
        return;
      }
      if (t.closest('#bs-codex-next')) {
        const len = getCodexItems().length;
        if (len > 0) {
          _codexFocusIdx = (_codexFocusIdx + 1) % len;
          render();
        }
        return;
      }

      // الكبسولات الزمنية
      if (t.closest('#bs-open-new-cap-btn') || t.closest('#bs-empty-cap-btn')) {
        openCapsuleEditor();
        return;
      }
      const openCap = t.closest('[data-bs-open-cap]');
      if (openCap) {
        await openCapsuleReader(openCap.dataset.bsOpenCap);
        return;
      }
      const delCap = t.closest('[data-bs-del-cap]');
      if (delCap) {
        const ok = await _core.ui.modal({
          title: 'حذف الكبسولة الزمنية',
          message: 'هل تريد حذف هذه الكبسولة نهائياً؟',
          confirmText: 'حذف',
          danger: true,
        });
        if (ok) {
          _data.capsules = _data.capsules.filter((c) => c.id !== delCap.dataset.bsDelCap);
          await _core.storage.save(_data);
          render();
        }
        return;
      }

      // أحداث محرر التجربة (تحديثات جراحية)
      if (t.closest('#bs-exp-back-btn') || t.closest('#bs-exp-cancel-btn')) {
        await requestCloseExpEditor();
        return;
      }
      if (t.closest('#bs-exp-top-save') || t.closest('#bs-exp-bottom-save')) {
        await saveExperienceFromEditor();
        return;
      }
      const expDom = t.closest('[data-bs-exp-dom]');
      if (expDom && _expDraft) {
        syncExpInputs();
        _expDraft.domain = expDom.dataset.bsExpDom;
        patchExpEditorControlsOnly();
        scheduleExpAutoSave(true);
        return;
      }
      const expStg = t.closest('[data-bs-exp-stage]');
      if (expStg && _expDraft) {
        syncExpInputs();
        _expDraft.stage = expStg.dataset.bsExpStage;
        patchExpEditorControlsOnly();
        scheduleExpAutoSave(true);
        return;
      }
      if (t.closest('#bs-exp-star-toggle') && _expDraft) {
        syncExpInputs();
        _expDraft.starred = !_expDraft.starred;
        patchExpEditorControlsOnly();
        scheduleExpAutoSave(true);
        return;
      }
      if (t.closest('#bs-exp-add-tag') && _expDraft) {
        syncExpInputs();
        const inp = _host.querySelector('#bs-exp-tag-input');
        if (inp && inp.value.trim()) {
          const cleaned = _core.hashtags.cleanTagLabel(inp.value);
          if (cleaned) {
            _expDraft.hashtags = _core.hashtags.deduplicateTags([..._expDraft.hashtags, cleaned]);
            inp.value = '';
            patchExpEditorControlsOnly();
            scheduleExpAutoSave(true);
            inp.focus();
          }
        }
        return;
      }
      const rmTag = t.closest('[data-bs-rm-tag]');
      if (rmTag && _expDraft) {
        syncExpInputs();
        _expDraft.hashtags.splice(Number(rmTag.dataset.bsRmTag), 1);
        patchExpEditorControlsOnly();
        scheduleExpAutoSave(true);
        return;
      }

      // أحداث محرر الكبسولة (تحديثات جراحية)
      if (t.closest('#bs-cap-back-btn') || t.closest('#bs-cap-cancel-btn')) {
        await requestCloseCapEditor();
        return;
      }
      if (t.closest('#bs-cap-top-save') || t.closest('#bs-cap-bottom-save')) {
        await sealCapsuleFromEditor();
        return;
      }
      const capPre = t.closest('[data-bs-cap-preset]');
      if (capPre && _capDraft) {
        syncCapInputs();
        const p = capPre.dataset.bsCapPreset;
        _capDraft.unlockPreset = p;
        if (p !== 'custom') {
          _capDraft.unlockDate = addDaysToYMD(_core, Number(p));
        }
        patchCapEditorControlsOnly();
        scheduleCapAutoSave(true);
        return;
      }
      const capDom = t.closest('[data-bs-cap-dom]');
      if (capDom && _capDraft) {
        syncCapInputs();
        _capDraft.domain = capDom.dataset.bsCapDom;
        patchCapEditorControlsOnly();
        scheduleCapAutoSave(true);
        return;
      }

      // أحداث قارئ الكبسولة المفتوحة
      if (t.closest('#bs-capr-back-btn')) {
        _subMode = null;
        _readingCapId = null;
        _core.nav.closeSubpage(false);
        render();
        return;
      }
      if (t.closest('#bs-capr-save-ref')) {
        const cap = _data.capsules.find((c) => c.id === _readingCapId);
        const refInp = _host.querySelector('#bs-capr-reflection');
        if (cap && refInp) {
          cap.reflection = refInp.value.trim();
          cap.reflectionAt = new Date().toISOString();
          await _core.storage.save(_data);
          _core.ui.toast('تم حفظ تعقيب الحاضر داخل الكبسولة.', 'success');
        }
        return;
      }
      if (t.closest('#bs-capr-distill-btn')) {
        // تحويل الكبسولة المفتوحة وتعقيبها مباشرة إلى تجربة مقطّرة دون سباق History API
        const cap = _data.capsules.find((c) => c.id === _readingCapId);
        if (cap) {
          const refText = _host.querySelector('#bs-capr-reflection')?.value.trim() || cap.reflection || '';
          _subMode = null;
          _readingCapId = null;
          _core.nav.popSubpage();
          _core.storage.saveDraft('exp', {
            ...blankExpDraft(),
            title: `من كبسولة: ${cap.title}`,
            domain: cap.domain || 'self',
            situation: cap.body,
            insight: refText,
            stage: 'testing',
          });
          openExpEditor(null, true);
        }
      }
    };

    const onSubmit = async (ev) => {
      if (ev.target.id === 'bs-quick-insight-form') {
        ev.preventDefault();
        const inp = _host.querySelector('#bs-quick-insight-input');
        const txt = inp ? inp.value.trim() : '';
        if (!txt) {
          _core.ui.toast('اكتب جملة البصيرة أو القاعدة أولاً.', 'warning');
          return;
        }
        const now = new Date().toISOString();
        _data.experiences.unshift({
          id: _core.id('bexp'),
          title: txt.slice(0, 56),
          date: _core.time.toLocalYMD(),
          domain: _quickDomain,
          stage: 'seed',
          situation: '',
          oldAssumption: '',
          insight: txt,
          rule: '',
          hashtags: [],
          starred: false,
          verifiedCount: 0,
          lastVerifiedAt: null,
          createdAt: now,
          updatedAt: now,
        });
        await _core.storage.save(_data);
        _core.ui.haptic(14);
        render();
        _core.ui.toast('تم حفظ البصيرة في ديوانك ودستورك الشخصي.', 'success', 2400);
      }
    };

    const onInput = (ev) => {
      const id = ev.target.id;
      if (id === 'bs-exp-search') {
        _expSearch = ev.target.value;
        patchExperiencesListOnly();
      } else if (
        id === 'bs-exp-title' || id === 'bs-exp-date' || id === 'bs-exp-situation' ||
        id === 'bs-exp-old' || id === 'bs-exp-insight' || id === 'bs-exp-rule'
      ) {
        scheduleExpAutoSave(false);
      } else if (id === 'bs-cap-title' || id === 'bs-cap-mood' || id === 'bs-cap-body') {
        scheduleCapAutoSave(false);
      } else if (id === 'bs-cap-date' && _capDraft) {
        _capDraft.unlockPreset = 'custom';
        _capDraft.unlockDate = ev.target.value;
        patchCapEditorControlsOnly();
        scheduleCapAutoSave(true);
      }
    };

    const onChange = (ev) => {
      const id = ev.target.id;
      if (id === 'bs-exp-dom-filter') {
        _expDomainFilter = ev.target.value;
        patchExperiencesListOnly();
      } else if (id === 'bs-exp-stage-filter') {
        _expStageFilter = ev.target.value;
        patchExperiencesListOnly();
      } else if (id === 'bs-codex-dom-filter') {
        _codexDomainFilter = ev.target.value;
        _codexFocusIdx = 0;
        render();
      }
    };

    const onKeydown = (ev) => {
      if (ev.target.id === 'bs-exp-tag-input' && (ev.key === 'Enter' || ev.key === ',' || ev.key === '،')) {
        ev.preventDefault();
        if (_expDraft && ev.target.value.trim()) {
          syncExpInputs();
          const cleaned = _core.hashtags.cleanTagLabel(ev.target.value);
          if (cleaned) {
            _expDraft.hashtags = _core.hashtags.deduplicateTags([..._expDraft.hashtags, cleaned]);
            ev.target.value = '';
            patchExpEditorControlsOnly();
            scheduleExpAutoSave(true);
            ev.target.focus();
          }
        }
      }
    };

    const onVisChange = () => {
      if (document.hidden) {
        if (_subMode === 'exp-editor') scheduleExpAutoSave(true);
        if (_subMode === 'cap-editor') scheduleCapAutoSave(true);
      }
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
     تعريف عقد المنصة الكامل لـ ManasatCore v4.2
     ======================================================================== */
  const BasiraPlatform = {
    id: 'basira',
    name: 'منصة البصيرة',
    subtitle: 'حفظ التجارب ومعمل تقطير الحكمة',
    icon: '🧭',
    version: '1.3.0',
    accent: '#3A5284',
    accentHover: '#2C416C',
    accentDark: '#7C9CE0',
    accentDarkHover: '#94B1EB',
    accentSoft: 'rgba(58, 82, 132, 0.12)',
    accentBorder: 'rgba(58, 82, 132, 0.30)',

    styles: `
      [data-platform="basira"] .bs-tabs-bar {
        display: flex;
        gap: 0.45rem;
        overflow-x: auto;
        padding-bottom: 0.35rem;
        margin-bottom: 1rem;
        scrollbar-width: none;
      }
      [data-platform="basira"] .bs-tabs-bar::-webkit-scrollbar { display: none; }
      @media (max-width: 720px) {
        [data-platform="basira"] .bs-tabs-bar { display: none; }
      }
      [data-platform="basira"] .bs-maxim-hero {
        background: linear-gradient(135deg, var(--bg-surface) 0%, var(--accent-primary-soft) 100%);
        border: 1px solid var(--accent-primary-border);
        border-inline-start: 4px solid var(--accent-primary);
      }
      [data-platform="basira"] .bs-indigo-tag {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--accent-primary);
        background: var(--accent-primary-soft);
        padding: 0.24rem 0.72rem;
        border-radius: var(--radius-pill);
        margin-bottom: var(--space-3);
      }
      [data-platform="basira"] .bs-recall-banner,
      [data-platform="basira"] .bs-ready-cap-banner {
        background: linear-gradient(135deg, var(--accent-primary-soft), var(--bg-surface));
        border: 1px solid var(--accent-primary-border);
        border-radius: var(--radius-lg);
        padding: 1rem 1.1rem;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      [data-platform="basira"] .bs-ready-cap-banner {
        background: linear-gradient(135deg, var(--accent-gold-soft), var(--bg-surface));
        border-color: var(--accent-gold-border);
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
      }
      [data-platform="basira"] .bs-recalled-card {
        background: var(--bg-surface);
        border: 1px solid var(--accent-primary-border);
        border-inline-start: 4px solid var(--accent-primary);
        border-radius: var(--radius-md);
        padding: 0.85rem 1rem;
      }
      [data-platform="basira"] .bs-distilled-quote {
        font-family: var(--font-serif);
        font-size: calc(1.18rem * var(--font-scale));
        line-height: 1.75;
        color: var(--text-primary);
        background: var(--accent-primary-soft);
        border-inline-start: 3px solid var(--accent-primary);
        padding: 0.55rem 0.85rem;
        border-radius: 10px;
        margin: 0.5rem 0;
      }
      [data-platform="basira"] .bs-rule-box {
        font-size: var(--text-xs);
        color: var(--text-secondary);
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        padding: 0.55rem 0.75rem;
        border-radius: 10px;
      }
      [data-platform="basira"] .bs-stage-seed { background: var(--bg-surface-muted); color: var(--text-secondary); }
      [data-platform="basira"] .bs-stage-testing { background: var(--status-warning-soft); color: var(--status-warning); }
      [data-platform="basira"] .bs-stage-law { background: var(--accent-primary-soft); color: var(--accent-primary); border-color: var(--accent-primary-border); }
      [data-platform="basira"] .bs-verify-btn {
        background: var(--accent-primary-soft);
        color: var(--accent-primary);
        border: 1px solid var(--accent-primary-border);
      }
      [data-platform="basira"] .bs-verify-btn:hover {
        background: var(--accent-primary);
        color: #FFFFFF;
      }
      [data-platform="basira"] .bs-exp-card.is-starred,
      [data-platform="basira"] .bs-codex-row.is-starred {
        border-color: var(--accent-gold-border);
      }
      [data-platform="basira"] .bs-codex-num {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: var(--accent-primary);
        color: #FAF8F3;
        font-family: var(--font-mono);
        font-size: 0.72rem;
        font-weight: 700;
        display: grid;
        place-items: center;
      }
      [data-platform="basira"] .bs-codex-focus-card {
        min-height: 280px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        gap: 1.1rem;
        text-align: center;
        padding: 1.5rem 1.25rem;
        border: 1px solid var(--accent-primary-border);
      }
      [data-platform="basira"] .bs-codex-focus-quote {
        font-family: var(--font-serif);
        font-size: calc(1.5rem * var(--font-scale));
        line-height: 1.85;
        color: var(--text-primary);
      }
      [data-platform="basira"] .bs-capsule-card.is-ready {
        border-color: var(--accent-gold-border);
        border-inline-start: 4px solid var(--accent-gold);
      }
      [data-platform="basira"] .bs-sealed-veil {
        background: var(--bg-surface-soft);
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius-md);
        padding: 0.85rem 1rem;
        font-size: var(--text-xs);
        color: var(--text-secondary);
        margin-bottom: 0.65rem;
        text-align: center;
      }
      [data-platform="basira"] .bs-capsule-letter {
        font-family: var(--font-serif);
        font-size: calc(1.16rem * var(--font-scale));
        line-height: 1.95;
        white-space: pre-line;
        color: var(--text-primary);
        background: var(--bg-surface-soft);
        padding: 1rem 1.1rem;
        border-radius: var(--radius-md);
      }
    `,

    supportedIntents: ['distill-experience', 'open-experience'],

    handleQuery(core, queryName, params = {}) {
      if (queryName === 'matchingLaws') {
        const data = loadData(core);
        const pool = data.experiences.filter((e) => (e.insight || '').trim() || (e.rule || '').trim());
        if (pool.length === 0) return null;
        const normText = core.hashtags.normalizeArabic(params.text || '');
        const words = normText.split(/\s+/).filter((w) => w.length >= 3);

        const scored = pool.map((e) => {
          let s = (e.stage === 'law' ? 25 : e.stage === 'testing' ? 10 : 0) + (e.starred ? 15 : 0) + Number(e.verifiedCount || 0) * 5;
          const hay = core.hashtags.normalizeArabic(`${e.title} ${e.insight} ${e.rule} ${(e.hashtags || []).join(' ')}`);
          words.forEach((w) => {
            if (hay.includes(w)) s += 40;
          });
          return { e, s };
        });
        scored.sort((a, b) => b.s - a.s);
        const top = scored[0]?.e;
        return top
          ? { id: top.id, title: top.title, insight: top.insight, rule: top.rule, stage: top.stage, verifiedCount: top.verifiedCount || 0 }
          : null;
      }
      return null;
    },

    handleIntent(core, action, payload = {}) {
      if (action === 'open-experience' && payload.id) {
        openExpEditor(payload.id);
      } else if (action === 'distill-experience') {
        _expDraft = {
          ...blankExpDraft(),
          title: String(payload.title || '').trim(),
          situation: String(payload.situation || '').trim(),
          insight: String(payload.insight || '').trim(),
          rule: String(payload.rule || '').trim(),
          domain: payload.domain || 'self',
          stage: payload.stage || 'testing',
          hashtags: Array.isArray(payload.hashtags) ? core.hashtags.deduplicateTags(payload.hashtags) : [],
          sourceRef: payload.sourceRef || null,
        };
        _expInitialSnap = expSnap(blankExpDraft());
        _subMode = 'exp-editor';
        _core.nav.setSubpageMode(true);
        _core.nav.pushSubpage(() => {
          if (isExpDirty()) {
            requestCloseExpEditor();
            return false;
          }
          _subMode = null;
          _expDraft = null;
          _core.nav.setSubpageMode(false);
          render();
          return true;
        });
        render();
        setTimeout(() => _host?.querySelector('#bs-exp-insight')?.focus(), 60);
      }
    },

    getDailySignals(core, fromYMD, toYMD) {
      const data = loadData(core);
      const map = {};
      const ensure = (ymd) => {
        if (!map[ymd]) map[ymd] = { clarityCount: 0, hashtags: [], timeline: [] };
        return map[ymd];
      };
      const pickYMD = (eventDate, createdAt) => {
        const evYMD = eventDate && /^\d{4}-\d{2}-\d{2}$/.test(String(eventDate).trim())
          ? String(eventDate).trim()
          : (eventDate ? core.time.toLocalYMD(parseDate(core, eventDate)) : '');
        const crYMD = createdAt ? core.time.toLocalYMD(new Date(createdAt)) : '';
        if (evYMD && evYMD >= fromYMD && evYMD <= toYMD) return evYMD;
        if (crYMD && crYMD >= fromYMD && crYMD <= toYMD) return crYMD;
        return '';
      };

      data.experiences.forEach((e) => {
        const dt = parseDate(core, e.date || e.createdAt);
        const ymd = pickYMD(e.date, e.createdAt);
        if (!ymd) return;
        const slot = ensure(ymd);
        slot.clarityCount += 1;
        (e.hashtags || []).forEach((t) => slot.hashtags.push({ tag: t, kind: 'clarity' }));
        slot.timeline.push({
          type: 'experience',
          id: e.id,
          kindLabel: `${getStageObj(e.stage).icon} ${getStageObj(e.stage).label}`,
          title: e.insight ? `«${e.insight.slice(0, 72)}»` : e.title,
          snippet: e.rule ? `القاعدة: ${e.rule.slice(0, 85)}` : '',
          timeLabel: e.createdAt ? core.time.formatTime(new Date(e.createdAt)) : '',
          sortKey: e.createdAt || dt.toISOString(),
        });
      });

      data.capsules.forEach((c) => {
        const dt = new Date(c.createdAt || Date.now());
        const ymd = pickYMD(c.openedAt, c.createdAt);
        if (!ymd) return;
        const slot = ensure(ymd);
        slot.clarityCount += 1;
        slot.timeline.push({
          type: 'capsule',
          id: c.id,
          kindLabel: c.openedAt ? 'كبسولة مفتوحة' : 'كبسولة مختومة',
          title: `⏳ ${c.title}`,
          snippet: `موعد الفتح: ${c.unlockDate}`,
          timeLabel: core.time.formatTime(dt),
          sortKey: dt.toISOString(),
        });
      });

      return map;
    },

    getBadge(core) {
      const data = loadData(core);
      const ready = data.capsules.filter((c) => !c.openedAt && isCapsuleReady(core, c)).length;
      if (ready > 0) return `⏳${ready}`;
      return data.experiences.length > 0 ? String(data.experiences.length) : '';
    },

    getTodayPulse(core, todayYMD) {
      const data = loadData(core);
      const eToday = data.experiences.filter((e) => (e.date || core.time.toLocalYMD(new Date(e.createdAt))) === todayYMD).length;
      const cToday = data.capsules.filter((c) => core.time.toLocalYMD(new Date(c.createdAt)) === todayYMD).length;
      const total = eToday + cToday;
      return { label: 'بصيرة اليوم', done: total > 0, count: total };
    },

    search(core, normQuery) {
      const data = loadData(core);
      const hits = [];
      data.experiences.forEach((e) => {
        const hay = core.hashtags.normalizeArabic(
          `${e.title} ${e.situation} ${e.oldAssumption} ${e.insight} ${e.rule} ${(e.hashtags || []).join(' ')}`
        );
        if (hay.includes(normQuery)) {
          hits.push({
            type: 'experience',
            id: e.id,
            kindLabel: getStageObj(e.stage).label,
            title: e.title,
            snippet: (e.insight || e.rule || e.situation || '').slice(0, 95),
            dateLabel: e.date || '',
          });
        }
      });
      data.capsules.forEach((c) => {
        // الكبسولات المختومة يُبحث في عنوانها فقط حفاظاً على سريتها حتى موعد فتحها
        const searchable = c.openedAt ? `${c.title} ${c.body} ${c.reflection || ''}` : c.title;
        if (core.hashtags.normalizeArabic(searchable).includes(normQuery)) {
          hits.push({
            type: 'capsule',
            id: c.id,
            kindLabel: c.openedAt ? 'كبسولة مفتوحة' : 'كبسولة مختومة',
            title: c.title,
            snippet: c.openedAt ? (c.reflection || c.body).slice(0, 90) : `تُفتح في ${c.unlockDate}`,
            dateLabel: c.unlockDate,
          });
        }
      });
      return hits;
    },

    openSearchResult(_core, item) {
      if (item.type === 'experience') {
        openExpEditor(item.id);
      } else if (item.type === 'capsule') {
        openCapsuleReader(item.id);
      }
    },

    getMonthlyHighlights(core, curMonthKey, prevMonthKey) {
      const data = loadData(core);
      const inMonth = (v, key) => core.time.getHijriMonthInfo(parseDate(core, v)).key === key;
      const curExps = data.experiences.filter((e) => inMonth(e.date || e.createdAt, curMonthKey));
      const prevExps = data.experiences.filter((e) => inMonth(e.date || e.createdAt, prevMonthKey));
      const curCaps = data.capsules.filter((c) => inMonth(c.createdAt, curMonthKey));

      const sorted = [...curExps].sort((a, b) => (Number(b.starred) - Number(a.starred)) || (Number(b.verifiedCount || 0) - Number(a.verifiedCount || 0)));
      const topItems = sorted.slice(0, 3).map((e) => ({
        title: e.insight ? `«${e.insight.slice(0, 72)}»` : e.title,
        sub: e.rule ? e.rule.slice(0, 52) : getDomainObj(e.domain).label,
      }));

      return {
        summary: `${curExps.length} تجربة مقطّرة • ${curCaps.length} كبسولة زمنية`,
        curDates: [
          ...curExps.map((e) => e.date || core.time.toLocalYMD(new Date(e.createdAt))),
          ...curCaps.map((c) => core.time.toLocalYMD(new Date(c.createdAt))),
        ],
        prevDates: prevExps.map((e) => e.date || core.time.toLocalYMD(new Date(e.createdAt))),
        topItems,
      };
    },

    getYearlyHighlights(core, calMode, yearNum) {
      const data = loadData(core);
      const inYear = (v) => {
        const mi = calMode === 'hijri'
          ? core.time.getHijriMonthInfo(parseDate(core, v))
          : core.time.getGregorianMonthInfo(parseDate(core, v));
        return mi.yearNum === yearNum;
      };
      const yearExps = data.experiences.filter((e) => inYear(e.date || e.createdAt));
      const yearCaps = data.capsules.filter((c) => inYear(c.createdAt));
      const laws = yearExps.filter((e) => e.stage === 'law');

      const sorted = [...yearExps].sort(
        (a, b) => (Number(b.stage === 'law') - Number(a.stage === 'law')) || (Number(b.verifiedCount || 0) - Number(a.verifiedCount || 0))
      );

      const topItems = sorted.slice(0, 5).map((e) => ({
        title: e.insight ? `«${e.insight.slice(0, 76)}»` : e.title,
        sub: `${getStageObj(e.stage).label}${e.verifiedCount ? ` • أثبتتها التجربة ${e.verifiedCount}` : ''}`,
      }));

      return {
        totalCount: yearExps.length + yearCaps.length,
        summary: `${yearExps.length} تجربة (${laws.length} قاعدة راسخة) • ${yearCaps.length} كبسولة`,
        activityDates: [
          ...yearExps.map((e) => e.date || e.createdAt),
          ...yearCaps.map((c) => c.createdAt),
        ],
        topItems,
      };
    },

    getInsights(core, rangeDays) {
      const data = loadData(core);
      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const inRange = (eventDate, createdAt) => {
        if (!cutoff) return true;
        const evT = eventDate ? parseDate(core, eventDate).getTime() : 0;
        const crT = createdAt ? new Date(createdAt).getTime() : 0;
        return evT >= cutoff || crT >= cutoff;
      };

      const exps = data.experiences.filter((e) => inRange(e.date, e.createdAt));
      const caps = data.capsules.filter((c) => inRange(c.openedAt, c.createdAt));
      const allTotal = data.experiences.length + data.capsules.length;

      const lawsCount = exps.filter((e) => e.stage === 'law').length;
      const verCount = exps.reduce((s, e) => s + Number(e.verifiedCount || 0), 0);
      const readyCaps = data.capsules.filter((c) => !c.openedAt && isCapsuleReady(core, c)).length;

      const domCounts = new Map();
      exps.forEach((e) => domCounts.set(e.domain || 'self', (domCounts.get(e.domain || 'self') || 0) + 1));
      const topDomEntry = Array.from(domCounts.entries()).sort((a, b) => b[1] - a[1])[0];
      const topDom = topDomEntry ? getDomainObj(topDomEntry[0]) : null;

      const insights = [];
      if (exps.length === 0 && caps.length === 0) {
        insights.push(
          allTotal > 0
            ? `لديك ${allTotal} تجربة وكبسولة في السجل الكلي — قطّر تجربة جديدة خلال هذه الفترة لتغذية دستورك.`
            : 'ابدأ بتقطير أول تجربة في «منصة البصيرة» — فالعقل حفظ التجارب وتحويلها لقواعد واضحة.'
        );
      } else {
        if (topDom) {
          insights.push(`أكثر مجال تتشكّل فيه بصيرتك حالياً هو «${topDom.icon} ${topDom.label}» (${topDomEntry[1]} تجارب).`);
        }
        if (lawsCount > 0) {
          insights.push(`استقرّت لديك ${lawsCount} قاعدة راسخة أثبتها الواقع ${verCount} مرة — راجع دستورك قبل القرارات الكبرى.`);
        }
        if (readyCaps > 0) {
          insights.push(`لديك ${readyCaps} كبسولة زمنية حان موعد فتحها الآن لمقارنة رؤيتك القديمة بالحاضر.`);
        }
      }

      return {
        totalCount: exps.length + caps.length,
        allTimeTotal: allTotal,
        summaryLine: `${exps.length} تجربة مقطّرة • ${lawsCount} قاعدة راسخة`,
        activityDates: [
          ...exps.map((e) => e.createdAt || e.date),
          ...caps.map((c) => c.createdAt),
        ],
        kpis: [
          { label: 'التجارب', value: String(exps.length) },
          { label: 'قواعد راسخة', value: String(lawsCount) },
          { label: 'إثباتات الواقع', value: String(verCount) },
        ],
        insights,
      };
    },

    getPdfSection(core, rangeDays, hideDetails = false, opts = {}) {
      const esc = core.ui.escapeHTML;
      const data = loadData(core);
      const mode = opts.mode || (hideDetails ? 'summary' : 'full');
      const includeStats = opts.includeStats !== false;
      const includeFullText = opts.includeFullText !== undefined ? Boolean(opts.includeFullText) : (mode === 'full' && !hideDetails);
      const includeTasksAndCovenants = opts.includeTasksAndCovenants !== undefined ? Boolean(opts.includeTasksAndCovenants) : true;
      const hideSensitive = Boolean(opts.hideSensitive || hideDetails);

      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const inRange = (eventDate, createdAt) => {
        if (!cutoff) return true;
        const evT = eventDate ? parseDate(core, eventDate).getTime() : 0;
        const crT = createdAt ? new Date(createdAt).getTime() : 0;
        return evT >= cutoff || crT >= cutoff;
      };

      const exps = data.experiences.filter((e) => inRange(e.date, e.createdAt));
      const openedCaps = data.capsules.filter((c) => c.openedAt && inRange(c.openedAt, c.createdAt));
      const sealedCaps = data.capsules.filter((c) => !c.openedAt);
      const laws = exps.filter((e) => e.stage === 'law');
      const verCount = exps.reduce((s, e) => s + Number(e.verifiedCount || 0), 0);

      // دستور القواعد الراسخة في الصدارة
      const codexHtml = laws.length > 0
        ? `<div class="pdf-section pdf-card-box" style="border-inline-start:4px solid #3A5284;background:#F3F6FC !important;">
             <h3 class="pdf-section-title" style="color:#2C416C;">🏛️ دستور القواعد الراسخة (${laws.length})</h3>
             <ol style="margin:0;padding-inline-start:18px;font-size:10.8px;color:#1D2724;">
               ${laws
                 .map(
                   (e) =>
                     `<li style="margin-bottom:5px;"><strong>«${esc(e.insight || e.title)}»</strong>${e.rule ? `<div style="color:#1E5647;font-size:10px;"><strong>القاعدة:</strong> ${esc(e.rule)}</div>` : ''}</li>`
                 )
                 .join('')}
             </ol>
           </div>`
        : '';

      const rows = exps
        .map((e) => {
          const dm = getDomainObj(e.domain);
          const sg = getStageObj(e.stage);
          const tags = (e.hashtags || []).map((t) => `<span class="pdf-tag" style="background:#EAF0FB !important;color:#2C416C !important;">#${esc(t)}</span>`).join('');
          return `
            <tr>
              <td style="white-space:nowrap;">${esc(e.date || '')}</td>
              <td>
                <strong>${e.starred ? '⭐ ' : ''}${esc(e.title)}</strong>
                ${e.insight ? `<div style="color:#2C416C;font-weight:700;margin-top:3px;">«${esc(e.insight)}»</div>` : ''}
                ${e.rule ? `<div style="color:#1E5647;font-size:10px;margin-top:3px;"><strong>القاعدة العملية:</strong> ${esc(e.rule)}</div>` : ''}
                ${includeFullText && !hideSensitive && e.oldAssumption ? `<div style="color:#7B8883;font-size:9.8px;margin-top:2px;"><strong>الفرضية القديمة:</strong> ${esc(e.oldAssumption)}</div>` : ''}
                ${includeFullText && !hideSensitive && e.situation ? `<div style="color:#465450;font-size:10px;margin-top:3px;white-space:pre-line;"><strong>الموقف:</strong> ${esc(e.situation)}</div>` : ''}
                ${tags ? `<div style="margin-top:3px;">${tags}</div>` : ''}
              </td>
              <td>${esc(dm.icon)} ${esc(dm.label)}</td>
              <td>${esc(sg.icon)} ${esc(sg.label)}${e.verifiedCount ? `<div style="font-size:9.8px;color:#3A5284;font-weight:700;">أُثبتت ${e.verifiedCount}×</div>` : ''}</td>
            </tr>`;
        })
        .join('');

      const openedCapsHtml = includeTasksAndCovenants && openedCaps.length > 0
        ? `<div class="pdf-section">
             <h3 class="pdf-section-title" style="color:#3A5284;">🔓 الكبسولات الزمنية المفتوحة (${openedCaps.length})</h3>
             ${openedCaps
               .map(
                 (c) => `
                 <div class="pdf-card-box" style="border-inline-start:4px solid #3A5284;">
                   <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#52615C;margin-bottom:3px;">
                     <strong>🔓 ${esc(c.title)}</strong>
                     <span>موعدها: ${esc(c.unlockDate)}</span>
                   </div>
                   ${includeFullText && !hideSensitive && c.body ? `<div style="font-size:10.8px;color:#2C3834;white-space:pre-line;margin-bottom:4px;">${esc(c.body)}</div>` : ''}
                   ${(includeFullText || mode === 'summary') && !hideSensitive && c.reflection ? `<div style="font-size:10.5px;color:#2C416C;background:#EEF3FB !important;padding:5px 8px;border-radius:6px;"><strong>🪞 تعقيب الحاضر:</strong> ${esc(c.reflection)}</div>` : ''}
                 </div>`
               )
               .join('')}
           </div>`
        : '';

      const sealedListHtml = includeTasksAndCovenants && sealedCaps.length > 0
        ? `<div class="pdf-card-box"><strong style="font-size:11px;color:#3A5284;">🔒 كبسولات زمنية مختومة (${sealedCaps.length}):</strong><ul style="margin:4px 0 0;padding-inline-start:18px;font-size:10.5px;">${sealedCaps.map((c) => `<li><strong>${esc(c.title)}</strong> — تُفتح في ${esc(c.unlockDate)}</li>`).join('')}</ul></div>`
        : '';

      const maximsHtml = includeFullText && Array.isArray(data.customMaxims) && data.customMaxims.length > 0
        ? `<div class="pdf-card-box"><strong style="font-size:11px;color:#3A5284;">💎 حكم وبصائر مخصّصة (${data.customMaxims.length}):</strong><ul style="margin:4px 0 0;padding-inline-start:18px;font-size:10.5px;">${data.customMaxims.map((m) => `<li>${esc(m.text || m)}${m.source ? ` <span style="color:#7B8883;">— ${esc(m.source)}</span>` : ''}</li>`).join('')}</ul></div>`
        : '';

      return `
        <div class="pdf-platform-block" style="border-top-color:#3A5284;">
          <div class="pdf-platform-header" style="background:#EEF2FA !important;color:#213458 !important;border-inline-start:5px solid #3A5284;">
            <h2>🧭 منصة البصيرة — تقطير التجارب ودستور الحكمة</h2>
            <span>${exps.length} تجربة • ${laws.length} قاعدة راسخة • ${data.capsules.length} كبسولة</span>
          </div>

          ${
            includeStats
              ? `<div class="pdf-kpi-grid">
                   <div class="pdf-kpi indigo"><div class="pdf-kpi-label">التجارب المقطّرة</div><div class="pdf-kpi-val">${exps.length}</div></div>
                   <div class="pdf-kpi success"><div class="pdf-kpi-label">قواعد راسخة</div><div class="pdf-kpi-val">${laws.length}</div></div>
                   <div class="pdf-kpi gold"><div class="pdf-kpi-label">إثباتات الواقع</div><div class="pdf-kpi-val">${verCount}</div></div>
                   <div class="pdf-kpi info"><div class="pdf-kpi-label">الكبسولات الزمنية</div><div class="pdf-kpi-val">${data.capsules.length}</div></div>
                 </div>`
              : ''
          }

          ${codexHtml}

          ${
            exps.length > 0
              ? `<div class="pdf-section">
                   <h3 class="pdf-section-title" style="color:#3A5284;">📖 ${mode === 'summary' ? 'خلاصة التجارب والقواعد' : 'ديوان التجارب المقطّرة بالكامل'} (${exps.length})</h3>
                   <table class="pdf-table">
                     <thead><tr><th style="width:13%;background:#3A5284 !important;">التاريخ</th><th style="width:57%;background:#3A5284 !important;">التجربة والبصيرة والقاعدة</th><th style="width:15%;background:#3A5284 !important;">المجال</th><th style="width:15%;background:#3A5284 !important;">الطور</th></tr></thead>
                     <tbody>${rows}</tbody>
                   </table>
                 </div>`
              : '<p style="font-size:11.5px;color:#5C6B66;">لا توجد تجارب مسجّلة ضمن النطاق الزمني المحدد.</p>'
          }

          ${openedCapsHtml}
          ${sealedListHtml}
          ${maximsHtml}
        </div>
      `;
    },

    flushBeforeSync() {
      scheduleExpAutoSave(true);
    },

    mount(container, core) {
      _host = container;
      _core = core;
      _data = loadData(core);
      _activeTab = 'lab';
      _subMode = null;
      _expDraft = null;
      _capDraft = null;
      _readingCapId = null;
      _recalledRule = null;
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
      _expDraft = null;
      _capDraft = null;
      _readingCapId = null;
      _exitModalOpen = false;
    },
  };

  if (root.ManasatCore && typeof root.ManasatCore.register === 'function') {
    root.ManasatCore.register(BasiraPlatform);
  }
})(window);
