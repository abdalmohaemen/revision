/**
 * shukr.platform.js — «منصة الشكر» (v1.5.0)
 * - تحديثات DOM جراحية (بدون وميض أو فقدان نص في عدّاد الحمد ومحرر المواقف والبحث)
 * - شريط تنقل سفلي وزر عائم للموبايل عبر ManasatCore SDK
 * - دعم البحث الشامل، حضور اليوم الصامت، ملخص الشهر الهجري، وتصدير PDF الموحّد
 */
(function (root) {
  'use strict';

  const CATEGORIES = [
    { id: 'sitr', label: 'ستر وعافية', icon: '🕊️' },
    { id: 'lutf', label: 'لطف خفي', icon: '✨' },
    { id: 'tawfiq', label: 'توفيق وسكينة', icon: '🌿' },
    { id: 'rizq', label: 'رزق وبركة', icon: '🌾' },
    { id: 'people', label: 'أشخاص في حياتي', icon: '🤝' },
    { id: 'relief', label: 'نجاة وتفريج كرب', icon: '🌅' },
  ];

  const HAMD_FORMULAS = [
    'الحمد لله رب العالمين',
    'شكراً لله على كل نعمة',
    'اللهم لك الحمد حتى ترضى',
  ];

  const HAMD_GOALS = [33, 70, 100];

  const CORE_SPIRITUAL = [
    {
      id: 'sq1',
      type: 'quran',
      themeLabel: 'وعد الزيادة',
      text: '﴿وَإِذْ تَأَذَّنَ رَبُّكُمْ لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ﴾',
      source: 'سورة إبراهيم — الآية ٧',
    },
    {
      id: 'sq2',
      type: 'quran',
      themeLabel: 'مقام الشاكرين',
      text: '﴿اعْمَلُوا آلَ دَاوُودَ شُكْرًا ۚ وَقَلِيلٌ مِّنْ عِبَادِيَ الشَّكُورُ﴾',
      source: 'سورة سبأ — الآية ١٣',
    },
    {
      id: 'sq3',
      type: 'quran',
      themeLabel: 'الذكر والشكر',
      text: '﴿فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ﴾',
      source: 'سورة البقرة — الآية ١٥٢',
    },
    {
      id: 'sq4',
      type: 'quran',
      themeLabel: 'سعة النعم',
      text: '﴿وَإِن تَعُدُّوا نِعْمَةَ اللَّهِ لَا تُحْصُوهَا ۗ إِنَّ اللَّهَ لَغَفُورٌ رَّحِيمٌ﴾',
      source: 'سورة النحل — الآية ١٨',
    },
    {
      id: 'sq5',
      type: 'quran',
      themeLabel: 'الشكر أمان من العذاب',
      text: '﴿مَّا يَفْعَلُ اللَّهُ بِعَذَابِكُمْ إِن شَكَرْتُمْ وَآمَنتُمْ ۚ وَكَانَ اللَّهُ شَاكِرًا عَلِيمًا﴾',
      source: 'سورة النساء — الآية ١٤٧',
    },
    {
      id: 'sh1',
      type: 'hadith',
      themeLabel: 'حقيقة الشكر',
      text: '«شُكرُ النِّعمَةِ اجتِنابُ المَحارِمِ، وَتَمامُ الشُّكرِ قَولُ الرَّجُلِ: الحَمدُ لِلّهِ رَبِّ العالَمينَ»',
      source: 'الإمام جعفر الصادق (عليه السلام) — الكافي',
    },
    {
      id: 'sh2',
      type: 'hadith',
      themeLabel: 'مناجاة الشاكرين',
      text: '«إِلٰهي أَذهَلَني عَن إِقامَةِ شُكرِكَ تَتابُعُ طَولِكَ، وَأَعجَزَني عَن إِحصاءِ ثَنائِكَ فَيضُ فَضلِكَ»',
      source: 'الإمام علي بن الحسين السجاد (عليه السلام) — مناجاة الشاكرين',
    },
    {
      id: 'sh3',
      type: 'hadith',
      themeLabel: 'قيد النعم',
      text: '«ما أَنعَمَ اللّهُ عَلى عَبدٍ نِعمَةً فَعَرَفَها بِقَلبِهِ وَحَمِدَ اللّهَ عَلَيها بِظاهِرِ لِسانِهِ، فَتَمَّ كَلامُهُ حَتّى يُؤمَرَ لَهُ بِالمَزيدِ»',
      source: 'الإمام جعفر الصادق (عليه السلام) — الكافي',
    },
    {
      id: 'sh4',
      type: 'hadith',
      themeLabel: 'أدب الشكر',
      text: '«مَن لَم يَشكُرِ المُنعِمَ مِنَ المَخلوقينَ لَم يَشكُرِ اللّهَ عَزَّ وَجَلَّ»',
      source: 'الإمام علي بن موسى الرضا (عليه السلام) — عيون أخبار الرضا',
    },
    {
      id: 'sh5',
      type: 'hadith',
      themeLabel: 'دوام النعمة',
      text: '«أَجمَلُوا في الخِطابِ، وَاشكُروا اللّهَ عَلى النِّعَمِ؛ فَإِنَّ الشُّكرَ يَزيدُ في النِّعَمِ وَيُؤمِنُ مِنَ الغِيَرِ»',
      source: 'أمير المؤمنين علي بن أبي طالب (عليه السلام) — غرر الحكم',
    },
  ];

  const DEFAULT_DATA = {
    gratitudes: [],
    stories: [],
    customSpiritual: [],
    hamd: { count: 0, goal: 33, formulaIdx: 0 },
  };


  function extractInlineTags(core, text) {
    const found = [];
    const str = String(text || '');
    const bRx = /#\[([^\]]+)\]/g;
    let m;
    while ((m = bRx.exec(str)) !== null) {
      const c = core.hashtags.cleanTagLabel(m[1]);
      if (c) found.push(c);
    }
    const stripped = str.replace(bRx, ' ');
    const sRx = /#([\u0600-\u06FF\w_]+)/g;
    while ((m = sRx.exec(stripped)) !== null) {
      const c = core.hashtags.cleanTagLabel(m[1].replace(/_/g, ' '));
      if (c) found.push(c);
    }
    return core.hashtags.deduplicateTags(found);
  }

  function getCategoryObj(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
  }

  function loadData(core) {
    const raw = core.storage.get(DEFAULT_DATA);
    return {
      gratitudes: Array.isArray(raw.gratitudes) ? raw.gratitudes : [],
      stories: Array.isArray(raw.stories) ? raw.stories : [],
      customSpiritual: Array.isArray(raw.customSpiritual) ? raw.customSpiritual : [],
      hamd: raw.hamd && typeof raw.hamd === 'object'
        ? { count: Number(raw.hamd.count || 0), goal: Number(raw.hamd.goal || 33), formulaIdx: Number(raw.hamd.formulaIdx || 0) }
        : { count: 0, goal: 33, formulaIdx: 0 },
    };
  }

  let _host = null;
  let _core = null;
  let _data = null;
  let _activeTab = 'oasis';
  let _selectedQuickCat = 'lutf';
  let _wisdomId = '';
  let _storyFilterStarred = false;
  let _storySearch = '';
  let _gratSearch = '';
  let _gratCatFilter = 'all';
  let _libTypeFilter = 'all';
  let _inStoryEditor = false;
  let _storyDraft = null;
  let _storyInitialSnap = '';
  let _draftTimer = null;
  let _lutfReminderStory = null;
  let _exitModalOpen = false;
  let _cleanupFns = [];

  function allSpiritualItems() {
    return [...(_data?.customSpiritual || []), ...CORE_SPIRITUAL];
  }

  function pickDailyWisdom() {
    const all = allSpiritualItems();
    const daySeed = Math.floor(Date.now() / 86400000);
    return all[daySeed % all.length];
  }

  function pickRandomWisdom(excludeId) {
    const all = allSpiritualItems();
    const pool = all.length > 1 ? all.filter((x) => x.id !== excludeId) : all;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function syncMobileChrome() {
    if (!_core || !_data) return;
    if (_inStoryEditor) {
      _core.ui.setBottomNav(null);
      _core.ui.setFab(null);
      return;
    }
    _core.ui.setBottomNav(
      [
        { id: 'oasis', icon: '✨', label: 'الواحة', active: _activeTab === 'oasis' },
        { id: 'stories', icon: '📜', label: 'الألطاف', badge: _data.stories.length || '', active: _activeTab === 'stories' },
        { id: 'gratitudes', icon: '🤲', label: 'شكراً لله', badge: _data.gratitudes.length || '', active: _activeTab === 'gratitudes' },
        { id: 'library', icon: '📖', label: 'الآيات', active: _activeTab === 'library' },
      ],
      (tabId) => {
        _activeTab = tabId;
        render();
      }
    );
    _core.ui.setFab({
      icon: '+',
      label: 'موقف لطف',
      onClick: () => openStoryEditor(),
    });
  }

  function blankStoryDraft() {
    return {
      id: null,
      title: '',
      date: _core.time.toLocalYMD(new Date()),
      body: '',
      lesson: '',
      category: 'lutf',
      hashtags: [],
      starred: true,
    };
  }

  function storySnap(d) {
    return JSON.stringify({
      id: d.id || null,
      title: String(d.title || '').trim(),
      date: d.date || '',
      body: String(d.body || '').trim(),
      lesson: String(d.lesson || '').trim(),
      category: d.category || 'lutf',
      hashtags: [...(d.hashtags || [])],
      starred: Boolean(d.starred),
    });
  }

  function isStoryDirty() {
    if (!_storyDraft) return false;
    syncStoryInputs();
    return storySnap(_storyDraft) !== _storyInitialSnap;
  }

  function syncStoryInputs() {
    if (!_host || !_storyDraft) return;
    const t = _host.querySelector('#sh-st-title');
    const dt = _host.querySelector('#sh-st-date');
    const b = _host.querySelector('#sh-st-body');
    const l = _host.querySelector('#sh-st-lesson');
    if (t) _storyDraft.title = t.value;
    if (dt && dt.value) _storyDraft.date = dt.value;
    if (b) _storyDraft.body = b.value;
    if (l) _storyDraft.lesson = l.value;
  }

  function scheduleStoryAutoSave(immediate = false) {
    clearTimeout(_draftTimer);
    const saveNow = () => {
      if (!_storyDraft || !_inStoryEditor) return;
      syncStoryInputs();
      if (_storyDraft.title.trim() || _storyDraft.body.trim() || _storyDraft.lesson.trim()) {
        _core.storage.saveDraft('story', _storyDraft);
        const pill = _host?.querySelector('#sh-autosave-pill');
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
    const pill = _host?.querySelector('#sh-autosave-pill');
    if (pill) {
      pill.classList.remove('hidden');
      pill.classList.add('saving');
      pill.textContent = 'جارٍ الحفظ...';
    }
    _draftTimer = setTimeout(saveNow, 260);
  }

  /* ========================================================================
     تحديثات DOM جراحية (صفر وميض / صفر فقدان كتابة / صفر قفز تمرير)
     ======================================================================== */
  function patchHamdWidgetOnly() {
    if (!_host || !_data) return;
    const formulaBtn = _host.querySelector('#sh-hamd-formula-btn');
    const numEl = _host.querySelector('#sh-hamd-count-num');
    const denEl = _host.querySelector('#sh-hamd-goal-den');
    const ringEl = _host.querySelector('#sh-hamd-ring-progress');
    const kpiEl = _host.querySelector('#sh-kpi-hamd-val');

    const formula = HAMD_FORMULAS[_data.hamd.formulaIdx % HAMD_FORMULAS.length];
    const count = _data.hamd.count || 0;
    const goal = _data.hamd.goal || 33;
    const ratio = Math.min(1, count / Math.max(1, goal));
    const circ = 2 * Math.PI * 27;

    if (formulaBtn) formulaBtn.textContent = formula;
    if (numEl) numEl.textContent = String(count);
    if (denEl) denEl.textContent = `/ ${goal}`;
    if (kpiEl) kpiEl.textContent = String(count);
    if (ringEl) {
      ringEl.style.strokeDasharray = circ.toFixed(2);
      ringEl.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(2);
    }

    _host.querySelectorAll('[data-sh-hamd-goal]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.shHamdGoal) === goal);
    });
  }

  function patchStoryEditorControlsOnly() {
    if (!_host || !_storyDraft) return;
    const esc = _core.ui.escapeHTML;

    const starBtn = _host.querySelector('#sh-st-star-toggle');
    if (starBtn) {
      starBtn.classList.toggle('btn-gold', Boolean(_storyDraft.starred));
      starBtn.classList.toggle('btn-secondary', !_storyDraft.starred);
      starBtn.textContent = _storyDraft.starred ? '⭐ محفوظ في خزانة اللطف' : '☆ إضافة إلى خزانة اللطف';
    }

    _host.querySelectorAll('[data-sh-st-cat]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.shStCat === _storyDraft.category);
    });

    const tagsWrap = _host.querySelector('#sh-st-tags-chips');
    if (tagsWrap) {
      tagsWrap.innerHTML = (_storyDraft.hashtags || [])
        .map(
          (t, idx) =>
            `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-sh-rm-tag="${idx}">×</button></span>`
        )
        .join('');
    }
  }

  function patchQuickCategoryOnly() {
    if (!_host) return;
    _host.querySelectorAll('[data-sh-quick-cat]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.shQuickCat === _selectedQuickCat);
    });
  }

  function patchWisdomCardOnly() {
    if (!_host) return;
    const wisdom = allSpiritualItems().find((x) => x.id === _wisdomId) || pickDailyWisdom();
    const tagEl = _host.querySelector('#sh-wisdom-tag');
    const txtEl = _host.querySelector('#sh-wisdom-text');
    const srcEl = _host.querySelector('#sh-wisdom-source');
    if (tagEl) tagEl.textContent = `${wisdom.type === 'quran' ? '📖 آية في الشكر' : '✨ من روايات أهل البيت (ع)'} • ${wisdom.themeLabel}`;
    if (txtEl) txtEl.textContent = wisdom.text;
    if (srcEl) srcEl.textContent = wisdom.source;
  }

  async function saveStoryFromEditor() {
    syncStoryInputs();
    const tagInp = _host?.querySelector('#sh-st-tag-input');
    if (tagInp && tagInp.value.trim()) {
      const cleaned = _core.hashtags.cleanTagLabel(tagInp.value);
      if (cleaned) _storyDraft.hashtags = _core.hashtags.deduplicateTags([..._storyDraft.hashtags, cleaned]);
      tagInp.value = '';
    }

    const title = String(_storyDraft.title || '').trim();
    const body = String(_storyDraft.body || '').trim();
    if (!title && !body) {
      _core.ui.toast('اكتب عنواناً أو تفاصيل الموقف الذي منّ الله عليك فيه.', 'warning');
      return false;
    }

    const now = new Date().toISOString();
    const finalTitle = title || body.slice(0, 48);

    if (_storyDraft.id) {
      const idx = _data.stories.findIndex((s) => s.id === _storyDraft.id);
      if (idx !== -1) {
        _data.stories[idx] = {
          ..._data.stories[idx],
          title: finalTitle,
          date: _storyDraft.date || _core.time.toLocalYMD(),
          body,
          lesson: String(_storyDraft.lesson || '').trim(),
          category: _storyDraft.category || 'lutf',
          hashtags: _storyDraft.hashtags || [],
          starred: Boolean(_storyDraft.starred),
          updatedAt: now,
        };
      }
    } else {
      const newStoryId = _core.id('shst');
      _data.stories.unshift({
        id: newStoryId,
        title: finalTitle,
        date: _storyDraft.date || _core.time.toLocalYMD(),
        body,
        lesson: String(_storyDraft.lesson || '').trim(),
        category: _storyDraft.category || 'lutf',
        hashtags: _storyDraft.hashtags || [],
        starred: Boolean(_storyDraft.starred),
        createdAt: now,
        updatedAt: now,
      });
      if (_storyDraft.sourceRef && _core.links?.add) {
        await _core.links.add(
          _storyDraft.sourceRef,
          { platformId: 'shukr', type: 'story', id: newStoryId, label: finalTitle },
          'gratitude'
        );
      }
    }

    await _core.storage.save(_data);
    _core.storage.clearDraft('story');
    _inStoryEditor = false;
    _storyDraft = null;
    _core.nav.closeSubpage(false);
    _activeTab = 'stories';
    render();
    _core.ui.toast('تم حفظ الموقف في ديوان الألطاف — زادك الله فضلاً وشكراً.', 'success');
    return true;
  }

  async function requestCloseStoryEditor() {
    if (_exitModalOpen) return false;
    if (isStoryDirty()) {
      _exitModalOpen = true;
      const choice = await _core.ui.choiceModal({
        title: 'تأكيد الخروج من تدوين الموقف',
        message: 'لديك كتابات لم تُحفظ في ديوان الألطاف بعد. ماذا تفضّل؟',
        choices: [
          { value: 'save', label: '✓ حفظ الموقف والخروج', variant: 'btn-primary' },
          { value: 'discard', label: 'الخروج بدون حفظ', variant: 'btn-danger' },
          { value: 'stay', label: 'البقاء واستكمال الكتابة', variant: 'btn-secondary' },
        ],
      });
      _exitModalOpen = false;
      if (choice === 'save') {
        return await saveStoryFromEditor();
      } else if (choice === 'discard') {
        _core.storage.clearDraft('story');
        _inStoryEditor = false;
        _storyDraft = null;
        _core.nav.closeSubpage(false);
        render();
        return true;
      }
      return false;
    }

    _inStoryEditor = false;
    _storyDraft = null;
    _core.nav.closeSubpage(false);
    render();
    return true;
  }

  function openStoryEditor(storyId = null, resumeDraft = false) {
    const saved = _core.storage.loadDraft('story');
    if (resumeDraft && saved) {
      _storyDraft = { ...blankStoryDraft(), ...saved };
      _storyInitialSnap = storySnap(blankStoryDraft());
    } else if (storyId) {
      const found = _data.stories.find((s) => s.id === storyId);
      if (!found) return;
      _storyDraft = {
        id: found.id,
        title: found.title || '',
        date: found.date || _core.time.toLocalYMD(new Date(found.createdAt)),
        body: found.body || '',
        lesson: found.lesson || '',
        category: found.category || 'lutf',
        hashtags: [...(found.hashtags || [])],
        starred: Boolean(found.starred),
      };
      _storyInitialSnap = storySnap(_storyDraft);
    } else {
      const blank = blankStoryDraft();
      _storyInitialSnap = storySnap(blank);
      if (saved && !saved.id && (saved.title || saved.body)) {
        _storyDraft = { ...blank, ...saved };
        _core.ui.toast('تم استرجاع مسودة الموقف تلقائياً.', 'info', 2200);
      } else {
        _storyDraft = blank;
      }
    }

    _inStoryEditor = true;
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      if (isStoryDirty()) {
        requestCloseStoryEditor();
        return false;
      }
      _inStoryEditor = false;
      _storyDraft = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
    setTimeout(() => _host?.querySelector('#sh-st-title')?.focus(), 50);
  }

  function triggerLutfReminder() {
    const pool = _data.stories.filter((s) => s.starred);
    const source = pool.length > 0 ? pool : _data.stories;
    if (source.length === 0) {
      _core.ui.toast('دوّن أول موقف منّ الله عليك فيه لتعود إليه في أيام الضيق.', 'info', 3400);
      openStoryEditor();
      return;
    }
    const candidates = source.length > 1 && _lutfReminderStory
      ? source.filter((s) => s.id !== _lutfReminderStory.id)
      : source;
    _lutfReminderStory = candidates[Math.floor(Math.random() * candidates.length)];
    _core.ui.haptic(18);
    render();
  }

  function renderStoryCard(st) {
    const esc = _core.ui.escapeHTML;
    const cat = getCategoryObj(st.category);
    const tagsHtml = (st.hashtags || [])
      .map((t) => `<span class="hashtag-chip">#${esc(t)}</span>`)
      .join('');
    return `
      <article class="entry-card sh-story-card ${st.starred ? 'is-starred' : ''}">
        <div class="flex-between" style="margin-bottom:0.45rem;">
          <div class="flex-row">
            <span class="badge badge-neutral">${cat.icon} ${esc(cat.label)}</span>
            ${st.starred ? '<span class="badge badge-gold">⭐ خزانة اللطف</span>' : ''}
          </div>
          <span class="text-xs text-muted">${esc(st.date || '')}</span>
        </div>
        <h3 class="entry-title">${esc(st.title)}</h3>
        ${st.body ? `<p class="entry-excerpt">${esc(st.body)}</p>` : ''}
        ${
          st.lesson
            ? `<div class="sh-lesson-box"><strong>الأثر في القلب:</strong> ${esc(st.lesson)}</div>`
            : ''
        }
        <div class="entry-footer">
          <div class="flex-row">${tagsHtml || '<span class="text-xs text-muted">ديوان الألطاف</span>'}</div>
          <div class="flex-row">
            <button type="button" class="btn btn-sm ${st.starred ? 'btn-gold' : 'btn-ghost'}" data-sh-star-story="${esc(st.id)}">${st.starred ? '★ مميّز' : '☆ تمييز'}</button>
            <button type="button" class="btn btn-sm btn-secondary" data-sh-edit-story="${esc(st.id)}">تعديل</button>
            <button type="button" class="btn btn-sm btn-ghost" data-sh-del-story="${esc(st.id)}">حذف</button>
          </div>
        </div>
      </article>`;
  }

  function renderGratitudeRow(g) {
    const esc = _core.ui.escapeHTML;
    const cat = getCategoryObj(g.category);
    const dt = new Date(g.createdAt);
    const dateStr = `${_core.time.formatGregorian(dt)} • ${_core.time.formatTime(dt)}`;
    return `
      <article class="sh-grat-card ${g.starred ? 'is-starred' : ''}">
        <div class="flex-between" style="margin-bottom:0.3rem;">
          <span class="badge badge-neutral">${cat.icon} ${esc(cat.label)}</span>
          <span class="text-xs text-muted">${esc(dateStr)}</span>
        </div>
        <p class="sh-grat-text">شكراً لله على ${esc(g.text)}</p>
        <div class="flex-row" style="justify-content:flex-end;">
          <button type="button" class="btn btn-sm ${g.starred ? 'btn-gold' : 'btn-ghost'}" data-sh-star-grat="${esc(g.id)}">${g.starred ? '★' : '☆'}</button>
          <button type="button" class="btn btn-sm btn-ghost" data-sh-del-grat="${esc(g.id)}">حذف</button>
        </div>
      </article>`;
  }

  function buildFilteredStoriesHTML() {
    const q = _core.hashtags.normalizeArabic(_storySearch);
    const filtered = _data.stories.filter((s) => {
      if (_storyFilterStarred && !s.starred) return false;
      if (q) {
        const hay = _core.hashtags.normalizeArabic(`${s.title} ${s.body} ${s.lesson} ${(s.hashtags || []).join(' ')}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      return `<div class="empty-state">
        <div class="empty-state-icon">📜</div>
        <p style="font-weight:600;margin-bottom:0.35rem;">${_data.stories.length === 0 ? 'ديوان الألطاف ينتظر أول موقف' : 'لا توجد مواقف مطابقة للبحث'}</p>
        <p class="text-sm text-muted" style="margin-bottom:1rem;">${_data.stories.length === 0 ? 'تذكّر موقفاً واحداً فرّج الله فيه همّك أو سترك فيه ودوّنه الآن.' : 'جرّب كلمات بحث أخرى أو إلغاء فلتر خزانة اللطف.'}</p>
        ${_data.stories.length === 0 ? '<button type="button" class="btn btn-primary" id="sh-empty-story-btn">+ احكِ موقفاً منّ الله عليك فيه</button>' : ''}
      </div>`;
    }
    return filtered.map(renderStoryCard).join('');
  }

  function buildFilteredGratitudesHTML() {
    const q = _core.hashtags.normalizeArabic(_gratSearch);
    const filtered = _data.gratitudes.filter((g) => {
      if (_gratCatFilter !== 'all' && g.category !== _gratCatFilter) return false;
      if (q && !_core.hashtags.normalizeArabic(g.text).includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      return `<div class="empty-state">
        <div class="empty-state-icon">🤲</div>
        <p style="font-weight:600;margin-bottom:0.3rem;">لا توجد نعم مقيّدة مطابقة</p>
        <p class="text-sm text-muted">ابدأ بتقييد نعم اليوم من واحة الشكر.</p>
      </div>`;
    }
    return filtered.map(renderGratitudeRow).join('');
  }

  function patchStoriesListOnly() {
    const container = _host?.querySelector('#sh-stories-list-container');
    if (container) container.innerHTML = buildFilteredStoriesHTML();
  }

  function patchGratitudesListOnly() {
    const container = _host?.querySelector('#sh-grats-list-container');
    if (container) container.innerHTML = buildFilteredGratitudesHTML();
  }

  function renderStoryEditorHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _storyDraft;
    const catPills = CATEGORIES.map(
      (c) => `<button type="button" class="category-pill ${d.category === c.id ? 'selected' : ''}" data-sh-st-cat="${c.id}"><span>${c.icon}</span><span>${esc(c.label)}</span></button>`
    ).join('');
    const tagChips = (d.hashtags || [])
      .map(
        (t, idx) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-sh-rm-tag="${idx}">×</button></span>`
      )
      .join('');

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="sh-st-back-btn"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <div class="flex-row" style="gap:0.45rem;">
              <h2 class="subpage-title">${d.id ? 'تعديل موقف لطف' : 'موقف منّ الله عليّ فيه'}</h2>
              <span id="sh-autosave-pill" class="autosave-pill hidden">✓ حُفظت آنياً</span>
            </div>
            <span class="subpage-subtitle">قيّد ألطاف الله لتبقى شاهداً في قلبك أيام الضيق</span>
          </div>
        </div>
        <button type="button" id="sh-st-top-save" class="btn btn-sm btn-primary">حفظ</button>
      </div>

      <div class="workspace-narrow stack">
        <div class="section-card">
          <div class="field">
            <label for="sh-st-title">عنوان الموقف *</label>
            <input type="text" id="sh-st-title" class="input" value="${esc(d.title)}" placeholder="مثال: تفريج همّ ظننت أنه لا مخرج منه، أو سترٌ في لحظة حرجة..." />
          </div>

          <div class="grid grid-2">
            <div class="field">
              <label for="sh-st-date">تاريخ الموقف</label>
              <input type="date" id="sh-st-date" class="input" value="${esc(d.date)}" />
            </div>
            <div class="field">
              <label>خزانة اللطف (لأيام الضيق)</label>
              <button type="button" id="sh-st-star-toggle" class="btn ${d.starred ? 'btn-gold' : 'btn-secondary'}" style="width:100%;">
                ${d.starred ? '⭐ محفوظ في خزانة اللطف' : '☆ إضافة إلى خزانة اللطف'}
              </button>
            </div>
          </div>

          <div class="field">
            <label>باب النعمة</label>
            <div class="category-grid">${catPills}</div>
          </div>
        </div>

        <div class="section-card">
          <div class="field">
            <label for="sh-st-body">احكِ الموقف بهدوء — كيف منّ الله عليك فيه؟</label>
            <textarea id="sh-st-body" class="textarea" style="min-height:135px;" placeholder="صف كيف كانت الحال قبل الفرج، وكيف أجرى الله لطفه وتدبيره من حيث لا تحتسب...">${esc(d.body)}</textarea>
          </div>

          <div class="field">
            <label for="sh-st-lesson">ماذا علّمك هذا الموقف عن الله؟ (رسالة لنفسك مستقبلاً)</label>
            <textarea id="sh-st-lesson" class="textarea" style="min-height:80px;" placeholder="مثال: كلما ضاقت بي الدنيا أتذكر أن الله دبّر لي هذا الأمر بلطف لم يخطر ببالي...">${esc(d.lesson)}</textarea>
          </div>

          <div class="field">
            <label for="sh-st-tag-input">هاشتاجات (يدعم المسافات — اضغط Enter)</label>
            <div class="tag-input-box">
              <div id="sh-st-tags-chips" class="flex-row">${tagChips}</div>
              <input type="text" id="sh-st-tag-input" placeholder="مثال: لطف خفي، استجابة دعاء..." autocomplete="off" />
              <button type="button" id="sh-st-add-tag" class="btn btn-sm btn-ghost">+ أضف</button>
            </div>
          </div>
        </div>
      </div>

      <div class="entry-sticky-bar">
        <div class="entry-sticky-inner">
          <button type="button" id="sh-st-cancel-btn" class="btn btn-secondary" style="flex:0.42;">رجوع</button>
          <button type="button" id="sh-st-bottom-save" class="btn btn-primary" style="flex:1;">حفظ الموقف في الديوان</button>
        </div>
      </div>
    `;
  }

  function render() {
    if (!_host || !_core || !_data) return;
    const esc = _core.ui.escapeHTML;

    syncMobileChrome();

    if (_inStoryEditor && _storyDraft) {
      _host.innerHTML = renderStoryEditorHTML();
      return;
    }

    const wisdom = allSpiritualItems().find((x) => x.id === _wisdomId) || pickDailyWisdom();
    _wisdomId = wisdom.id;

    const savedDraft = _core.storage.loadDraft('story');
    const hasSavedStoryDraft = Boolean(savedDraft && (savedDraft.title || savedDraft.body));

    const todayYMD = _core.time.toLocalYMD();
    const todayCount =
      _data.gratitudes.filter((g) => _core.time.toLocalYMD(new Date(g.createdAt)) === todayYMD).length +
      _data.stories.filter((s) => (s.date || _core.time.toLocalYMD(new Date(s.createdAt))) === todayYMD).length;
    const starredStoriesCount = _data.stories.filter((s) => s.starred).length;

    const hamdFormula = HAMD_FORMULAS[_data.hamd.formulaIdx % HAMD_FORMULAS.length];
    const hamdRatio = Math.min(1, (_data.hamd.count || 0) / Math.max(1, _data.hamd.goal || 33));
    const circ = 2 * Math.PI * 27;
    const dashOffset = (circ * (1 - hamdRatio)).toFixed(2);

    let tabBody = '';

    if (_activeTab === 'oasis') {
      const catBtns = CATEGORIES.map(
        (c) => `<button type="button" class="choice-pill ${_selectedQuickCat === c.id ? 'selected' : ''}" data-sh-quick-cat="${c.id}">${c.icon} ${esc(c.label)}</button>`
      ).join('');

      const recentGrats = _data.gratitudes.slice(0, 3).map(renderGratitudeRow).join('');
      const recentStories = _data.stories.slice(0, 2).map(renderStoryCard).join('');

      tabBody = `
        <div class="stack">
          ${
            hasSavedStoryDraft
              ? `<div class="draft-recovery-banner">
                   <div style="min-width:0;">
                     <div style="font-weight:700;font-size:var(--text-sm);">📝 لديك مسودة «موقف منّ الله عليّ فيه»</div>
                     <div class="text-xs text-secondary">«${esc((savedDraft.title || savedDraft.body || '').slice(0, 44))}»</div>
                   </div>
                   <div class="flex-row">
                     <button type="button" class="btn btn-sm btn-primary" id="sh-resume-draft-btn">استكمال</button>
                     <button type="button" class="btn btn-sm btn-ghost" id="sh-discard-draft-btn">مسح</button>
                   </div>
                 </div>`
              : ''
          }

          <article class="card spiritual-card">
            <div class="flex-between">
              <span id="sh-wisdom-tag" class="spiritual-tag">${wisdom.type === 'quran' ? '📖 آية في الشكر' : '✨ من روايات أهل البيت (ع)'} • ${esc(wisdom.themeLabel)}</span>
              <button type="button" id="sh-next-wisdom-btn" class="btn btn-sm btn-ghost">نفحة أخرى ↻</button>
            </div>
            <p id="sh-wisdom-text" class="spiritual-text">${esc(wisdom.text)}</p>
            <div id="sh-wisdom-source" class="spiritual-source">${esc(wisdom.source)}</div>
          </article>

          <div class="sh-lutf-banner">
            <div class="flex-between">
              <div>
                <div style="font-weight:700;font-size:var(--text-base);">🌟 خزانة اللطف الإلهي</div>
                <div class="text-xs text-secondary">
                  ${_data.stories.length > 0 ? `لديك ${_data.stories.length} موقف موثّق (${starredStoriesCount} في الخزانة) — استدعِ واحداً ليطمئن قلبك` : 'وثّق المواقف التي منّ الله عليك فيها لتقرأها حين يضيق صدرك'}
                </div>
              </div>
              <div class="flex-row">
                <button type="button" id="sh-remind-lutf-btn" class="btn btn-sm btn-gold">ذكّرني بلطف الله ✨</button>
                <button type="button" id="sh-new-story-hero-btn" class="btn btn-sm btn-primary">+ احكِ موقفاً</button>
              </div>
            </div>
            ${
              _lutfReminderStory
                ? `<div class="sh-lutf-reveal anim-fade-up">
                     <div class="flex-between" style="margin-bottom:0.35rem;">
                       <strong style="color:var(--accent-primary);">✨ ${esc(_lutfReminderStory.title)}</strong>
                       <button type="button" id="sh-close-reminder-btn" class="btn btn-sm btn-ghost" style="min-height:26px;">✕</button>
                     </div>
                     <p class="text-sm text-secondary" style="margin:0 0 0.45rem;white-space:pre-line;">${esc(_lutfReminderStory.body)}</p>
                     ${_lutfReminderStory.lesson ? `<div class="text-xs" style="color:var(--accent-gold);font-weight:600;">💛 ${esc(_lutfReminderStory.lesson)}</div>` : ''}
                   </div>`
                : ''
            }
          </div>

          <div class="grid grid-4">
            <div class="card stat-card stat-accent-gold">
              <span class="stat-label">نعم اليوم</span>
              <span class="stat-value">${todayCount}</span>
              <span class="stat-meta">تقييد اليوم</span>
            </div>
            <div class="card stat-card stat-accent-emerald">
              <span class="stat-label">شكراً لله على...</span>
              <span class="stat-value">${_data.gratitudes.length}</span>
              <span class="stat-meta">نبضة امتنان</span>
            </div>
            <div class="card stat-card stat-accent-success">
              <span class="stat-label">مواقف اللطف</span>
              <span class="stat-value">${_data.stories.length}</span>
              <span class="stat-meta">${starredStoriesCount} في الخزانة</span>
            </div>
            <div class="card stat-card stat-accent-info">
              <span class="stat-label">عدّاد الحمد</span>
              <span id="sh-kpi-hamd-val" class="stat-value">${_data.hamd.count}</span>
              <span class="stat-meta">الحمد لله</span>
            </div>
          </div>

          <form id="sh-quick-grat-form" class="card stack" style="gap:0.85rem;">
            <div class="flex-between">
              <h3 class="card-title" style="font-size:var(--text-base);">🤲 شكراً لله على...</h3>
              <span class="text-xs text-muted">تقييد سريع للنعمة</span>
            </div>
            <div class="todo-add-row">
              <input type="text" id="sh-quick-grat-input" class="input" placeholder="مثال: نعمة العافية وهدوء البال، أو تيسير أمر اليوم..." autocomplete="off" />
              <button type="submit" class="btn btn-primary">تقييد</button>
            </div>
            <div class="choice-grid">${catBtns}</div>
          </form>

          <div class="istighfar-dash-card">
            <div class="istighfar-dash-info">
              <button type="button" id="sh-hamd-formula-btn" class="istighfar-dash-formula" title="اضغط لتبديل صيغة الحمد">
                ${esc(hamdFormula)}
              </button>
              <div class="istighfar-dash-controls">
                <span>🤲 عدّاد الحمد</span>
                <div class="flex-row" style="gap:0.22rem;">
                  ${HAMD_GOALS.map((g) => `<button type="button" class="istighfar-goal-pill ${g === _data.hamd.goal ? 'active' : ''}" data-sh-hamd-goal="${g}">${g}</button>`).join('')}
                </div>
                <button type="button" id="sh-hamd-reset-btn" class="btn btn-sm btn-ghost" style="min-height:24px;padding:0.1rem 0.45rem;" title="تصفير">↺</button>
              </div>
            </div>
            <button type="button" id="sh-hamd-tap-btn" class="istighfar-dash-circle" aria-label="حمد الله +1">
              <svg class="istighfar-ring-svg" viewBox="0 0 64 64" aria-hidden="true">
                <circle class="istighfar-ring-bg" cx="32" cy="32" r="27"></circle>
                <circle id="sh-hamd-ring-progress" class="istighfar-ring-progress" cx="32" cy="32" r="27" style="stroke-dasharray:${circ.toFixed(2)};stroke-dashoffset:${dashOffset};"></circle>
              </svg>
              <span class="istighfar-dash-num">
                <span id="sh-hamd-count-num">${_data.hamd.count}</span>
                <span id="sh-hamd-goal-den" class="istighfar-dash-den">/ ${_data.hamd.goal}</span>
              </span>
            </button>
          </div>

          ${
            recentGrats
              ? `<div class="stack" style="gap:0.65rem;">
                   <div class="flex-between">
                     <h3 style="margin:0;font-size:var(--text-base);">أحدث نبضات «شكراً لله على...»</h3>
                     <button type="button" class="btn btn-sm btn-ghost" data-sh-tab="gratitudes">عرض الكل ←</button>
                   </div>
                   ${recentGrats}
                 </div>`
              : ''
          }
          ${
            recentStories
              ? `<div class="stack" style="gap:0.65rem;">
                   <div class="flex-between">
                     <h3 style="margin:0;font-size:var(--text-base);">أحدث مواقف اللطف الإلهي</h3>
                     <button type="button" class="btn btn-sm btn-ghost" data-sh-tab="stories">ديوان الألطاف ←</button>
                   </div>
                   ${recentStories}
                 </div>`
              : ''
          }
        </div>`;
    } else if (_activeTab === 'stories') {
      tabBody = `
        <div class="stack">
          <div class="card card-soft stack" style="gap:0.75rem;">
            <div class="flex-between">
              <div>
                <h2 class="card-title" style="font-size:var(--text-lg);">📜 ديوان الألطاف — مواقف منّ الله عليّ فيها</h2>
                <p class="card-subtitle">اكتب المواقف التي لمست فيها لطف الله بك لتبقى نوراً في ذاكرتك</p>
              </div>
              <button type="button" id="sh-open-new-story-btn" class="btn btn-primary">+ توثيق موقف جديد</button>
            </div>
            <div class="flex-row">
              <input type="search" id="sh-story-search" class="input" style="flex:1;min-width:180px;" value="${esc(_storySearch)}" placeholder="ابحث في المواقف والأثر والهاشتاجات..." />
              <button type="button" id="sh-story-star-filter" class="btn ${_storyFilterStarred ? 'btn-gold' : 'btn-secondary'}">⭐ خزانة اللطف فقط</button>
            </div>
          </div>
          <div id="sh-stories-list-container" class="stack">${buildFilteredStoriesHTML()}</div>
        </div>`;
    } else if (_activeTab === 'gratitudes') {
      tabBody = `
        <div class="stack">
          <div class="card card-soft stack" style="gap:0.75rem;">
            <h2 class="card-title" style="font-size:var(--text-lg);">🤲 سجل «شكراً لله على...» (${_data.gratitudes.length})</h2>
            <div class="flex-row">
              <input type="search" id="sh-grat-search" class="input" style="flex:1;min-width:180px;" value="${esc(_gratSearch)}" placeholder="ابحث في النعم المقيّدة..." />
              <select id="sh-grat-cat-filter" class="select" style="width:auto;">
                <option value="all" ${_gratCatFilter === 'all' ? 'selected' : ''}>جميع الأبواب</option>
                ${CATEGORIES.map((c) => `<option value="${c.id}" ${_gratCatFilter === c.id ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div id="sh-grats-list-container" class="stack" style="gap:0.65rem;">${buildFilteredGratitudesHTML()}</div>
        </div>`;
    } else if (_activeTab === 'library') {
      const items = allSpiritualItems().filter((i) => _libTypeFilter === 'all' || i.type === _libTypeFilter);
      tabBody = `
        <div class="stack">
          <div class="card card-soft flex-between">
            <div>
              <h2 class="card-title" style="font-size:var(--text-lg);">📖 آيات وروايات في الشكر</h2>
              <p class="card-subtitle">مختارات قرآنية ومن كلام أهل البيت (عليهم السلام) — ويمكنك إضافة مقتبساتك</p>
            </div>
            <select id="sh-lib-filter" class="select" style="width:auto;">
              <option value="all" ${_libTypeFilter === 'all' ? 'selected' : ''}>الكل</option>
              <option value="quran" ${_libTypeFilter === 'quran' ? 'selected' : ''}>آيات قرآنية</option>
              <option value="hadith" ${_libTypeFilter === 'hadith' ? 'selected' : ''}>روايات مأثورة</option>
            </select>
          </div>

          <form id="sh-lib-add-form" class="card grid grid-2">
            <div class="field">
              <label for="sh-sp-type">النوع</label>
              <select id="sh-sp-type" class="select">
                <option value="quran">آية قرآنية</option>
                <option value="hadith">رواية مأثورة</option>
              </select>
            </div>
            <div class="field">
              <label for="sh-sp-theme">المحور</label>
              <input type="text" id="sh-sp-theme" class="input" placeholder="مثال: الشكر، الرضا، زيادة النعم" />
            </div>
            <div class="field" style="grid-column:1 / -1;">
              <label for="sh-sp-text">النص *</label>
              <textarea id="sh-sp-text" class="textarea" style="min-height:72px;" placeholder="اكتب نص الآية أو الرواية..." required></textarea>
            </div>
            <div class="field">
              <label for="sh-sp-source">المصدر</label>
              <input type="text" id="sh-sp-source" class="input" placeholder="مثال: سورة لقمان — الآية 12" />
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">إضافة لبنك الشكر</button>
            </div>
          </form>

          <div class="grid grid-2">
            ${items
              .map(
                (item) => `
                <article class="card spiritual-card">
                  <div class="flex-between">
                    <span class="spiritual-tag">${item.type === 'quran' ? '📖 قرآن كريم' : '✨ رواية مأثورة'} • ${esc(item.themeLabel)}</span>
                    ${item.custom ? `<button type="button" class="btn btn-sm btn-ghost" data-sh-del-sp="${esc(item.id)}">حذف</button>` : ''}
                  </div>
                  <p class="spiritual-text" style="font-size:calc(1.18rem * var(--font-scale));">${esc(item.text)}</p>
                  <div class="spiritual-source">${esc(item.source)}</div>
                </article>`
              )
              .join('')}
          </div>
        </div>`;
    }

    _host.innerHTML = `
      <div class="sh-tabs-bar">
        <button type="button" class="nav-tab ${_activeTab === 'oasis' ? 'active' : ''}" data-sh-tab="oasis">✨ واحة الشكر</button>
        <button type="button" class="nav-tab ${_activeTab === 'stories' ? 'active' : ''}" data-sh-tab="stories">📜 مواقف اللطف <span class="tab-badge">${_data.stories.length}</span></button>
        <button type="button" class="nav-tab ${_activeTab === 'gratitudes' ? 'active' : ''}" data-sh-tab="gratitudes">🤲 شكراً لله <span class="tab-badge">${_data.gratitudes.length}</span></button>
        <button type="button" class="nav-tab ${_activeTab === 'library' ? 'active' : ''}" data-sh-tab="library">📖 آيات وروايات</button>
      </div>
      ${tabBody}
    `;
  }

  function attachEvents() {
    const onClick = async (ev) => {
      const t = ev.target;

      const tabBtn = t.closest('[data-sh-tab]');
      if (tabBtn) {
        _activeTab = tabBtn.dataset.shTab;
        render();
        return;
      }

      if (t.closest('#sh-next-wisdom-btn')) {
        _wisdomId = pickRandomWisdom(_wisdomId).id;
        patchWisdomCardOnly();
        return;
      }

      if (t.closest('#sh-remind-lutf-btn')) {
        triggerLutfReminder();
        return;
      }

      if (t.closest('#sh-close-reminder-btn')) {
        _lutfReminderStory = null;
        render();
        return;
      }

      if (t.closest('#sh-new-story-hero-btn') || t.closest('#sh-open-new-story-btn') || t.closest('#sh-empty-story-btn')) {
        openStoryEditor();
        return;
      }

      if (t.closest('#sh-resume-draft-btn')) {
        openStoryEditor(null, true);
        return;
      }

      if (t.closest('#sh-discard-draft-btn')) {
        _core.storage.clearDraft('story');
        render();
        return;
      }

      const qCat = t.closest('[data-sh-quick-cat]');
      if (qCat) {
        _selectedQuickCat = qCat.dataset.shQuickCat;
        patchQuickCategoryOnly();
        return;
      }

      // تحديث جراحي لعدّاد الحمد دون إعادة بناء الصفحة أو مسح نص الكتابة
      if (t.closest('#sh-hamd-tap-btn')) {
        _data.hamd.count = (_data.hamd.count || 0) + 1;
        _core.ui.haptic(14);
        patchHamdWidgetOnly();
        await _core.storage.save(_data);
        if (_data.hamd.count === _data.hamd.goal) {
          _core.ui.haptic(35);
          _core.ui.toast(`الحمد لله — أتممت ${_data.hamd.goal} تحميدة، زادك الله من فضله.`, 'success', 2600);
        }
        return;
      }
      if (t.closest('#sh-hamd-formula-btn')) {
        _data.hamd.formulaIdx = (_data.hamd.formulaIdx + 1) % HAMD_FORMULAS.length;
        patchHamdWidgetOnly();
        await _core.storage.save(_data);
        return;
      }
      if (t.closest('#sh-hamd-reset-btn')) {
        _data.hamd.count = 0;
        patchHamdWidgetOnly();
        await _core.storage.save(_data);
        return;
      }
      const hGoal = t.closest('[data-sh-hamd-goal]');
      if (hGoal) {
        _data.hamd.goal = Number(hGoal.dataset.shHamdGoal) || 33;
        patchHamdWidgetOnly();
        await _core.storage.save(_data);
        return;
      }

      const starGrat = t.closest('[data-sh-star-grat]');
      if (starGrat) {
        const g = _data.gratitudes.find((x) => x.id === starGrat.dataset.shStarGrat);
        if (g) {
          g.starred = !g.starred;
          await _core.storage.save(_data);
          if (_activeTab === 'gratitudes') patchGratitudesListOnly();
          else render();
        }
        return;
      }
      const delGrat = t.closest('[data-sh-del-grat]');
      if (delGrat) {
        _data.gratitudes = _data.gratitudes.filter((x) => x.id !== delGrat.dataset.shDelGrat);
        await _core.storage.save(_data);
        render();
        _core.ui.toast('تم حذف التقييد.', 'info', 1800);
        return;
      }

      if (t.closest('#sh-story-star-filter')) {
        _storyFilterStarred = !_storyFilterStarred;
        const btn = _host.querySelector('#sh-story-star-filter');
        if (btn) {
          btn.classList.toggle('btn-gold', _storyFilterStarred);
          btn.classList.toggle('btn-secondary', !_storyFilterStarred);
        }
        patchStoriesListOnly();
        return;
      }
      const starSt = t.closest('[data-sh-star-story]');
      if (starSt) {
        const st = _data.stories.find((x) => x.id === starSt.dataset.shStarStory);
        if (st) {
          st.starred = !st.starred;
          await _core.storage.save(_data);
          if (_activeTab === 'stories') patchStoriesListOnly();
          else render();
          _core.ui.toast(st.starred ? 'أُضيف الموقف إلى خزانة اللطف ⭐' : 'أُزيل من خزانة اللطف', 'info', 1800);
        }
        return;
      }
      const editSt = t.closest('[data-sh-edit-story]');
      if (editSt) {
        openStoryEditor(editSt.dataset.shEditStory);
        return;
      }
      const delSt = t.closest('[data-sh-del-story]');
      if (delSt) {
        const ok = await _core.ui.modal({
          title: 'حذف الموقف',
          message: 'هل تريد حذف هذا الموقف من ديوان الألطاف؟',
          confirmText: 'حذف',
          danger: true,
        });
        if (ok) {
          _data.stories = _data.stories.filter((x) => x.id !== delSt.dataset.shDelStory);
          if (_lutfReminderStory && _lutfReminderStory.id === delSt.dataset.shDelStory) _lutfReminderStory = null;
          await _core.storage.save(_data);
          render();
        }
        return;
      }

      const delSp = t.closest('[data-sh-del-sp]');
      if (delSp) {
        _data.customSpiritual = _data.customSpiritual.filter((x) => x.id !== delSp.dataset.shDelSp);
        await _core.storage.save(_data);
        render();
        return;
      }

      if (t.closest('#sh-st-back-btn') || t.closest('#sh-st-cancel-btn')) {
        await requestCloseStoryEditor();
        return;
      }
      if (t.closest('#sh-st-top-save') || t.closest('#sh-st-bottom-save')) {
        await saveStoryFromEditor();
        return;
      }
      // تحديثات جراحية داخل محرر الموقف بدون قفز التمرير
      if (t.closest('#sh-st-star-toggle') && _storyDraft) {
        syncStoryInputs();
        _storyDraft.starred = !_storyDraft.starred;
        patchStoryEditorControlsOnly();
        scheduleStoryAutoSave(true);
        return;
      }
      const stCat = t.closest('[data-sh-st-cat]');
      if (stCat && _storyDraft) {
        syncStoryInputs();
        _storyDraft.category = stCat.dataset.shStCat;
        patchStoryEditorControlsOnly();
        scheduleStoryAutoSave(true);
        return;
      }
      if (t.closest('#sh-st-add-tag') && _storyDraft) {
        syncStoryInputs();
        const inp = _host.querySelector('#sh-st-tag-input');
        if (inp && inp.value.trim()) {
          const cleaned = _core.hashtags.cleanTagLabel(inp.value);
          if (cleaned) {
            _storyDraft.hashtags = _core.hashtags.deduplicateTags([..._storyDraft.hashtags, cleaned]);
            inp.value = '';
            patchStoryEditorControlsOnly();
            scheduleStoryAutoSave(true);
            inp.focus();
          }
        }
        return;
      }
      const rmTag = t.closest('[data-sh-rm-tag]');
      if (rmTag && _storyDraft) {
        syncStoryInputs();
        _storyDraft.hashtags.splice(Number(rmTag.dataset.shRmTag), 1);
        patchStoryEditorControlsOnly();
        scheduleStoryAutoSave(true);
      }
    };

    const onSubmit = async (ev) => {
      if (ev.target.id === 'sh-quick-grat-form') {
        ev.preventDefault();
        const inp = _host.querySelector('#sh-quick-grat-input');
        const txt = inp ? inp.value.trim() : '';
        if (!txt) {
          _core.ui.toast('اكتب النعمة التي تحمد الله عليها اليوم.', 'warning');
          return;
        }
        const inlineTags = extractInlineTags(_core, txt);
        _data.gratitudes.unshift({
          id: _core.id('shgr'),
          text: txt,
          category: _selectedQuickCat,
          hashtags: inlineTags,
          starred: false,
          createdAt: new Date().toISOString(),
        });
        await _core.storage.save(_data);
        _core.ui.haptic(14);
        render();
        _core.ui.toast('الحمد لله — تم تقييد النعمة، لئن شكرتم لأزيدنكم.', 'success', 2400);
      } else if (ev.target.id === 'sh-lib-add-form') {
        ev.preventDefault();
        const text = _host.querySelector('#sh-sp-text')?.value.trim();
        if (!text) return;
        _data.customSpiritual.unshift({
          id: _core.id('shsp'),
          type: _host.querySelector('#sh-sp-type')?.value || 'hadith',
          themeLabel: _host.querySelector('#sh-sp-theme')?.value.trim() || 'مقتبس في الشكر',
          text,
          source: _host.querySelector('#sh-sp-source')?.value.trim() || 'إضافة شخصية',
          custom: true,
        });
        await _core.storage.save(_data);
        render();
        _core.ui.toast('تمت إضافة المقتبس إلى بنك الشكر.', 'success');
      }
    };

    const onInput = (ev) => {
      const id = ev.target.id;
      if (id === 'sh-story-search') {
        _storySearch = ev.target.value;
        patchStoriesListOnly();
      } else if (id === 'sh-grat-search') {
        _gratSearch = ev.target.value;
        patchGratitudesListOnly();
      } else if (id === 'sh-st-title' || id === 'sh-st-body' || id === 'sh-st-lesson' || id === 'sh-st-date') {
        scheduleStoryAutoSave(false);
      }
    };

    const onChange = (ev) => {
      if (ev.target.id === 'sh-grat-cat-filter') {
        _gratCatFilter = ev.target.value;
        patchGratitudesListOnly();
      } else if (ev.target.id === 'sh-lib-filter') {
        _libTypeFilter = ev.target.value;
        render();
      }
    };

    const onKeydown = (ev) => {
      if (ev.target.id === 'sh-st-tag-input' && (ev.key === 'Enter' || ev.key === ',' || ev.key === '،')) {
        ev.preventDefault();
        if (_storyDraft && ev.target.value.trim()) {
          syncStoryInputs();
          const cleaned = _core.hashtags.cleanTagLabel(ev.target.value);
          if (cleaned) {
            _storyDraft.hashtags = _core.hashtags.deduplicateTags([..._storyDraft.hashtags, cleaned]);
            ev.target.value = '';
            patchStoryEditorControlsOnly();
            scheduleStoryAutoSave(true);
            ev.target.focus();
          }
        }
      }
    };

    const onVisChange = () => {
      if (document.hidden && _inStoryEditor) scheduleStoryAutoSave(true);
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

  const ShukrPlatform = {
    id: 'shukr',
    name: 'منصة الشكر',
    subtitle: 'تقييد النعم وديوان الألطاف الإلهية',
    icon: '✨',
    version: '1.6.0',
    accent: '#9E7027',
    accentHover: '#845B1C',
    accentDark: '#D4AE6A',
    accentDarkHover: '#E0BE7F',
    accentSoft: 'rgba(158, 112, 39, 0.12)',
    accentBorder: 'rgba(158, 112, 39, 0.30)',

    styles: `
      [data-platform="shukr"] .sh-tabs-bar {
        display: flex;
        gap: 0.45rem;
        overflow-x: auto;
        padding-bottom: 0.35rem;
        margin-bottom: 1rem;
        scrollbar-width: none;
      }
      [data-platform="shukr"] .sh-tabs-bar::-webkit-scrollbar { display: none; }
      @media (max-width: 720px) {
        [data-platform="shukr"] .sh-tabs-bar { display: none; }
      }
      [data-platform="shukr"] .sh-lutf-banner {
        background: linear-gradient(135deg, var(--accent-gold-soft), var(--bg-surface));
        border: 1px solid var(--accent-gold-border);
        border-radius: var(--radius-lg);
        padding: 1rem 1.1rem;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      [data-platform="shukr"] .sh-lutf-reveal {
        background: var(--bg-surface);
        border: 1px solid var(--accent-gold-border);
        border-inline-start: 4px solid var(--accent-gold);
        border-radius: var(--radius-md);
        padding: 0.85rem 1rem;
      }
      [data-platform="shukr"] .sh-grat-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-inline-start: 3px solid var(--accent-gold);
        border-radius: var(--radius-md);
        padding: 0.8rem 0.95rem;
        box-shadow: var(--shadow-xs);
      }
      [data-platform="shukr"] .sh-grat-card.is-starred,
      [data-platform="shukr"] .sh-story-card.is-starred {
        border-color: var(--accent-gold-border);
      }
      [data-platform="shukr"] .sh-grat-text {
        font-size: var(--text-base);
        font-weight: 600;
        margin: 0.25rem 0 0.35rem;
        line-height: 1.65;
      }
      [data-platform="shukr"] .sh-lesson-box {
        font-size: var(--text-xs);
        color: var(--text-secondary);
        background: var(--accent-gold-soft);
        padding: 0.55rem 0.75rem;
        border-radius: 10px;
        margin-bottom: 0.65rem;
      }
    `,

    supportedIntents: ['add-gratitude', 'add-story'],

    handleQuery(core, queryName) {
      if (queryName === 'randomLutf') {
        const data = loadData(core);
        const starred = data.stories.filter((s) => s.starred);
        const pool = starred.length > 0 ? starred : data.stories;
        if (pool.length === 0) return null;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        return {
          id: pick.id,
          title: pick.title,
          body: pick.body,
          lesson: pick.lesson,
          date: pick.date,
        };
      }
      return null;
    },

    handleIntent(core, action, payload = {}) {
      if (action === 'add-gratitude') {
        _activeTab = 'oasis';
        if (payload.category) _selectedQuickCat = payload.category;
        render();
        setTimeout(() => {
          const inp = _host?.querySelector('#sh-quick-grat-input');
          if (inp) {
            inp.value = String(payload.text || '').trim();
            inp.focus();
            inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 40);
      } else if (action === 'add-story') {
        _storyDraft = {
          ...blankStoryDraft(),
          title: String(payload.title || '').trim(),
          body: String(payload.body || '').trim(),
          lesson: String(payload.lesson || '').trim(),
          category: payload.category || 'tawfiq',
          hashtags: Array.isArray(payload.hashtags) ? payload.hashtags : [],
          starred: true,
          sourceRef: payload.sourceRef || null,
        };
        _storyInitialSnap = storySnap(blankStoryDraft());
        _inStoryEditor = true;
        _core.nav.setSubpageMode(true);
        _core.nav.pushSubpage(() => {
          if (isStoryDirty()) {
            requestCloseStoryEditor();
            return false;
          }
          _inStoryEditor = false;
          _storyDraft = null;
          _core.nav.setSubpageMode(false);
          render();
          return true;
        });
        render();
      }
    },

    getDailySignals(core, fromYMD, toYMD) {
      const data = loadData(core);
      const map = {};
      const ensure = (ymd) => {
        if (!map[ymd]) map[ymd] = { gratitudeCount: 0, hashtags: [], timeline: [] };
        return map[ymd];
      };
      const pickYMD = (eventDate, createdAt) => {
        const evYMD = eventDate && /^\d{4}-\d{2}-\d{2}$/.test(String(eventDate).trim())
          ? String(eventDate).trim()
          : (eventDate ? core.time.toLocalYMD(new Date(eventDate)) : '');
        const crYMD = createdAt ? core.time.toLocalYMD(new Date(createdAt)) : '';
        if (evYMD && evYMD >= fromYMD && evYMD <= toYMD) return evYMD;
        if (crYMD && crYMD >= fromYMD && crYMD <= toYMD) return crYMD;
        return '';
      };

      data.gratitudes.forEach((g) => {
        const dt = new Date(g.createdAt || Date.now());
        const ymd = pickYMD(g.date, g.createdAt);
        if (!ymd) return;
        const slot = ensure(ymd);
        slot.gratitudeCount += 1;
        const tags = Array.isArray(g.hashtags) && g.hashtags.length ? g.hashtags : extractInlineTags(core, g.text);
        tags.forEach((t) => slot.hashtags.push({ tag: t, kind: 'gratitude' }));
        slot.timeline.push({
          type: 'gratitude',
          id: g.id,
          kindLabel: `شكراً لله • ${getCategoryObj(g.category).label}`,
          title: `شكراً لله على ${g.text}`,
          snippet: '',
          timeLabel: core.time.formatTime(dt),
          sortKey: dt.toISOString(),
        });
      });

      data.stories.forEach((s) => {
        const dt = core.time.parseDateSafe ? core.time.parseDateSafe(s.date || s.createdAt) : new Date(s.date || s.createdAt);
        const ymd = pickYMD(s.date, s.createdAt);
        if (!ymd) return;
        const slot = ensure(ymd);
        slot.gratitudeCount += 1;
        (s.hashtags || []).forEach((t) => slot.hashtags.push({ tag: t, kind: 'gratitude' }));
        slot.timeline.push({
          type: 'story',
          id: s.id,
          kindLabel: 'موقف لطف إلهي',
          title: `${s.starred ? '⭐ ' : ''}${s.title}`,
          snippet: (s.body || s.lesson || '').slice(0, 90),
          timeLabel: s.createdAt ? core.time.formatTime(new Date(s.createdAt)) : '',
          sortKey: s.createdAt || dt.toISOString(),
        });
      });

      return map;
    },

    getBadge(core) {
      const data = loadData(core);
      const total = data.gratitudes.length + data.stories.length;
      return total > 0 ? String(total) : '';
    },

    getTodayPulse(core, todayYMD) {
      const data = loadData(core);
      const gToday = data.gratitudes.filter((g) => core.time.toLocalYMD(new Date(g.createdAt)) === todayYMD).length;
      const sToday = data.stories.filter((s) => (s.date || core.time.toLocalYMD(new Date(s.createdAt))) === todayYMD).length;
      const total = gToday + sToday;
      return { label: 'شكر اليوم', done: total > 0, count: total };
    },

    search(core, normQuery) {
      const data = loadData(core);
      const hits = [];
      data.stories.forEach((s) => {
        const hay = core.hashtags.normalizeArabic(`${s.title} ${s.body} ${s.lesson} ${(s.hashtags || []).join(' ')}`);
        if (hay.includes(normQuery)) {
          hits.push({
            type: 'story',
            id: s.id,
            kindLabel: 'موقف لطف',
            title: s.title,
            snippet: (s.body || s.lesson || '').slice(0, 90),
            dateLabel: s.date || '',
          });
        }
      });
      data.gratitudes.forEach((g) => {
        if (core.hashtags.normalizeArabic(g.text).includes(normQuery)) {
          hits.push({
            type: 'gratitude',
            id: g.id,
            kindLabel: 'شكراً لله',
            title: `شكراً لله على ${g.text}`,
            snippet: getCategoryObj(g.category).label,
            dateLabel: core.time.formatGregorian(new Date(g.createdAt)),
          });
        }
      });
      return hits;
    },

    openSearchResult(_core, item) {
      if (item.type === 'story') {
        openStoryEditor(item.id);
      } else if (item.type === 'gratitude') {
        _activeTab = 'gratitudes';
        render();
      }
    },

    getMonthlyHighlights(core, curMonthKey, prevMonthKey) {
      const data = loadData(core);
      const inMonth = (dateVal, key) => core.time.getHijriMonthInfo(core.time.parseDateSafe ? core.time.parseDateSafe(dateVal) : new Date(dateVal)).key === key;

      const curStories = data.stories.filter((s) => inMonth(s.date || s.createdAt, curMonthKey));
      const curGrats = data.gratitudes.filter((g) => inMonth(g.createdAt, curMonthKey));
      const prevStories = data.stories.filter((s) => inMonth(s.date || s.createdAt, prevMonthKey));
      const prevGrats = data.gratitudes.filter((g) => inMonth(g.createdAt, prevMonthKey));

      const sortedStories = [...curStories].sort((a, b) => Number(b.starred) - Number(a.starred));
      const topItems = [
        ...sortedStories.slice(0, 3).map((s) => ({
          title: `${s.starred ? '⭐ ' : ''}${s.title}`,
          sub: s.lesson ? s.lesson.slice(0, 50) : getCategoryObj(s.category).label,
        })),
        ...curGrats.slice(0, Math.max(0, 3 - sortedStories.length)).map((g) => ({
          title: `شكراً لله على ${g.text}`,
          sub: getCategoryObj(g.category).label,
        })),
      ];

      return {
        summary: `${curGrats.length} تقييد شكر • ${curStories.length} موقف لطف`,
        curDates: [
          ...curGrats.map((g) => core.time.toLocalYMD(new Date(g.createdAt))),
          ...curStories.map((s) => s.date || core.time.toLocalYMD(new Date(s.createdAt))),
        ],
        prevDates: [
          ...prevGrats.map((g) => core.time.toLocalYMD(new Date(g.createdAt))),
          ...prevStories.map((s) => s.date || core.time.toLocalYMD(new Date(s.createdAt))),
        ],
        topItems,
      };
    },


    getYearlyHighlights(core, calMode, yearNum) {
      const data = loadData(core);
      const parse = (v) => (core.time.parseDateSafe ? core.time.parseDateSafe(v) : new Date(v));
      const inYear = (v) => {
        const mi = calMode === 'hijri'
          ? core.time.getHijriMonthInfo(parse(v))
          : core.time.getGregorianMonthInfo(parse(v));
        return mi.yearNum === yearNum;
      };

      const yearStories = data.stories.filter((s) => inYear(s.date || s.createdAt));
      const yearGrats = data.gratitudes.filter((g) => inYear(g.createdAt));
      const sortedStories = [...yearStories].sort((a, b) => Number(b.starred) - Number(a.starred));

      const topItems = [
        ...sortedStories.slice(0, 5).map((s) => ({
          title: `${s.starred ? '⭐ ' : ''}${s.title}`,
          sub: s.lesson ? s.lesson.slice(0, 60) : getCategoryObj(s.category).label,
        })),
        ...yearGrats.slice(0, Math.max(0, 3 - sortedStories.length)).map((g) => ({
          title: `شكراً لله على ${g.text}`,
          sub: getCategoryObj(g.category).label,
        })),
      ];

      return {
        totalCount: yearGrats.length + yearStories.length,
        summary: `${yearGrats.length} تقييد شكر • ${yearStories.length} موقف لطف`,
        activityDates: [
          ...yearGrats.map((g) => g.createdAt),
          ...yearStories.map((s) => s.date || s.createdAt),
        ],
        topItems,
      };
    },

    getInsights(core, rangeDays) {
      const data = loadData(core);
      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const inRange = (eventDate, createdAt) => {
        if (!cutoff) return true;
        const evT = eventDate ? (core.time.parseDateSafe ? core.time.parseDateSafe(eventDate) : new Date(eventDate)).getTime() : 0;
        const crT = createdAt ? new Date(createdAt).getTime() : 0;
        return evT >= cutoff || crT >= cutoff;
      };

      const grats = data.gratitudes.filter((g) => inRange(g.date, g.createdAt));
      const stories = data.stories.filter((s) => inRange(s.date, s.createdAt));
      const allTotal = data.gratitudes.length + data.stories.length;
      const total = grats.length + stories.length;
      const dates = [
        ...grats.map((g) => g.createdAt),
        ...stories.map((s) => s.createdAt || s.date),
      ];

      const catCounts = new Map();
      [...grats, ...stories].forEach((item) => {
        const key = item.category || 'lutf';
        catCounts.set(key, (catCounts.get(key) || 0) + 1);
      });
      const topCatEntry = Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1])[0];
      const topCat = topCatEntry ? getCategoryObj(topCatEntry[0]) : null;

      const insights = [];
      if (total === 0) {
        insights.push(
          allTotal > 0
            ? `لديك ${allTotal} تقييد شكر ولطف في السجل الكلي — جدّد حضور قلبك بنعمة جديدة خلال هذه الفترة.`
            : 'ابدأ بتقييد نعمة واحدة اليوم في «منصة الشكر» — فالشكر قيد النعم ومفتاح الزيادة.'
        );
      } else {
        if (topCat) {
          insights.push(`أكثر أبواب النعم حضوراً في قلبك حالياً هو «${topCat.icon} ${topCat.label}» (${topCatEntry[1]} مرات).`);
        }
        if (stories.length > 0) {
          insights.push(`وثّقت ${stories.length} موقف من ألطاف الله بك — راجع «خزانة اللطف» متى احتجت للسكينة.`);
        }
      }

      return {
        totalCount: total,
        allTimeTotal: allTotal,
        summaryLine: `${grats.length} تقييد شكر • ${stories.length} موقف لطف`,
        activityDates: dates,
        kpis: [
          { label: 'شكراً لله على', value: String(grats.length) },
          { label: 'مواقف اللطف', value: String(stories.length) },
          { label: 'عدّاد الحمد', value: String(data.hamd.count || 0) },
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
      const includeDailyLogs = opts.includeDailyLogs !== undefined ? Boolean(opts.includeDailyLogs) : true;
      const hideSensitive = Boolean(opts.hideSensitive || hideDetails);

      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const inRange = (eventDate, createdAt) => {
        if (!cutoff) return true;
        const evT = eventDate ? (core.time.parseDateSafe ? core.time.parseDateSafe(eventDate) : new Date(eventDate)).getTime() : 0;
        const crT = createdAt ? new Date(createdAt).getTime() : 0;
        return evT >= cutoff || crT >= cutoff;
      };

      const grats = data.gratitudes.filter((g) => inRange(g.date, g.createdAt));
      const stories = data.stories.filter((s) => inRange(s.date, s.createdAt));
      const showStories = mode === 'summary'
        ? [...stories].sort((a, b) => Number(b.starred) - Number(a.starred)).slice(0, 8)
        : stories;
      const showGrats = mode === 'summary' ? grats.slice(0, 15) : grats;

      const storyRows = showStories
        .map((s) => {
          const cat = getCategoryObj(s.category);
          const tags = (s.hashtags || []).map((t) => `<span class="pdf-tag" style="background:#FAF2DF !important;color:#8F6422 !important;">#${esc(t)}</span>`).join('');
          return `
            <tr>
              <td style="white-space:nowrap;">${esc(s.date || '')}</td>
              <td>
                <strong>${s.starred ? '⭐ ' : ''}${esc(s.title)}</strong>
                ${includeFullText && !hideSensitive && s.body ? `<div style="color:#465450;margin-top:3px;white-space:pre-line;">${esc(s.body)}</div>` : ''}
                ${(includeFullText || mode === 'summary') && s.lesson ? `<div style="color:#8F6422;font-size:10px;margin-top:3px;"><strong>الأثر في القلب:</strong> ${esc(s.lesson)}</div>` : ''}
                ${tags ? `<div style="margin-top:3px;">${tags}</div>` : ''}
              </td>
              <td>${esc(cat.icon)} ${esc(cat.label)}</td>
            </tr>`;
        })
        .join('');

      const gratRows = showGrats
        .map((g) => {
          const cat = getCategoryObj(g.category);
          const dt = new Date(g.createdAt || Date.now());
          const tags = (g.hashtags || []).map((t) => `<span class="pdf-tag" style="background:#FAF2DF !important;color:#8F6422 !important;">#${esc(t)}</span>`).join('');
          return `
            <tr>
              <td style="white-space:nowrap;">${esc(core.time.formatGregorian(dt))}</td>
              <td>
                ${g.starred ? '⭐ ' : ''}شكراً لله على <strong>${esc(g.text)}</strong>
                ${tags ? `<div style="margin-top:2px;">${tags}</div>` : ''}
              </td>
              <td>${esc(cat.icon)} ${esc(cat.label)}</td>
            </tr>`;
        })
        .join('');

      const customSpHtml = includeFullText && Array.isArray(data.customSpiritual) && data.customSpiritual.length > 0
        ? `<div class="pdf-section pdf-card-box" style="border-inline-start:4px solid #9E7027;">
             <h3 class="pdf-section-title" style="color:#9E7027;">📚 مقتبسات الشكر المخصّصة (${data.customSpiritual.length})</h3>
             <ul style="margin:0;padding-inline-start:18px;font-size:10.5px;color:#2C3834;">
               ${data.customSpiritual.map((q) => `<li style="margin-bottom:4px;"><strong>${esc(q.text)}</strong>${q.source ? ` <span style="color:#7B8883;">— ${esc(q.source)}</span>` : ''}</li>`).join('')}
             </ul>
           </div>`
        : '';

      return `
        <div class="pdf-platform-block" style="border-top-color:#9E7027;">
          <div class="pdf-platform-header" style="background:#FBF5E8 !important;color:#6E4B15 !important;border-inline-start:5px solid #9E7027;">
            <h2>✨ منصة الشكر — تقييد النعم وديوان الألطاف</h2>
            <span>${grats.length} تقييد شكر • ${stories.length} موقف لطف • عدّاد الحمد ${data.hamd.count || 0}</span>
          </div>

          ${
            includeStats
              ? `<div class="pdf-kpi-grid" style="grid-template-columns:repeat(3,1fr);">
                   <div class="pdf-kpi gold"><div class="pdf-kpi-label">نبضات «شكراً لله على...»</div><div class="pdf-kpi-val">${grats.length}</div></div>
                   <div class="pdf-kpi success"><div class="pdf-kpi-label">مواقف اللطف الموثّقة</div><div class="pdf-kpi-val">${stories.length}</div></div>
                   <div class="pdf-kpi info"><div class="pdf-kpi-label">عدّاد الحمد</div><div class="pdf-kpi-val">${data.hamd.count || 0}</div></div>
                 </div>`
              : ''
          }

          ${
            showStories.length > 0
              ? `<div class="pdf-section">
                   <h3 class="pdf-section-title" style="color:#9E7027;">📜 ديوان الألطاف الإلهية (${showStories.length}${showStories.length < stories.length ? ` من ${stories.length}` : ''})</h3>
                   <table class="pdf-table">
                     <thead><tr><th style="width:14%;background:#9E7027 !important;">التاريخ</th><th style="width:68%;background:#9E7027 !important;">الموقف والأثر في القلب</th><th style="width:18%;background:#9E7027 !important;">الباب</th></tr></thead>
                     <tbody>${storyRows}</tbody>
                   </table>
                 </div>`
              : ''
          }

          ${
            includeDailyLogs && showGrats.length > 0
              ? `<div class="pdf-section">
                   <h3 class="pdf-section-title" style="color:#9E7027;">✨ تقييدات «شكراً لله على...» (${showGrats.length}${showGrats.length < grats.length ? ` من ${grats.length}` : ''})</h3>
                   <table class="pdf-table">
                     <thead><tr><th style="width:16%;background:#9E7027 !important;">التاريخ</th><th style="width:66%;background:#9E7027 !important;">النعمة</th><th style="width:18%;background:#9E7027 !important;">الباب</th></tr></thead>
                     <tbody>${gratRows}</tbody>
                   </table>
                 </div>`
              : ''
          }

          ${customSpHtml}
          ${stories.length === 0 && grats.length === 0 ? '<p style="font-size:11.5px;color:#5C6B66;">لا توجد تقييدات شكر ضمن النطاق الزمني المحدد.</p>' : ''}
        </div>
      `;
    },

    flushBeforeSync() {
      scheduleStoryAutoSave(true);
    },

    mount(container, core) {
      _host = container;
      _core = core;
      _data = loadData(core);
      _activeTab = 'oasis';
      _inStoryEditor = false;
      _storyDraft = null;
      _lutfReminderStory = null;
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
      _inStoryEditor = false;
      _storyDraft = null;
      _exitModalOpen = false;
    },
  };

  if (root.ManasatCore && typeof root.ManasatCore.register === 'function') {
    root.ManasatCore.register(ShukrPlatform);
  }
})(window);
