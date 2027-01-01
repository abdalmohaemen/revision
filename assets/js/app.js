/**
 * app.js — نقطة التشغيل والربط بين جميع وحدات «منصة الذنوب» (Bootstrap)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  function triggerFileDownload(filename, content) {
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

  async function saveCurrentEntryForm() {
    Manasat.UI.syncEntryInputsToDraft();
    const draft = Manasat.UI.getEntryDraft();

    const tagInput = document.getElementById('entry-hashtag-input');
    if (tagInput && tagInput.value.trim()) {
      Manasat.UI.addEntryHashtag(tagInput.value);
      tagInput.value = '';
    }

    const title = String(draft.title || '').trim();
    if (!title) {
      Manasat.UI.toast('يرجى كتابة عنوان مختصر للوقفة أولاً قبل الحفظ.', 'warning');
      document.getElementById('entry-title')?.focus();
      return false;
    }

    const details = String(draft.details || '').trim();
    const inlineTags = Manasat.Hashtags.extractFromText(`${title} ${details}`);
    const mergedTags = Manasat.Hashtags.deduplicateTags([...draft.hashtags, ...inlineTags]);
    const formula =
      Manasat.Config.ISTIGHFAR_FORMULAS[
        (draft.istighfarFormulaIdx || 0) % Manasat.Config.ISTIGHFAR_FORMULAS.length
      ];

    const occurredAt = Manasat.UI.buildOccurredAtIso(draft.occurredDate, draft.occurredTime);

    const savedEntry = await Manasat.Storage.saveEntry({
      id: draft.editingId,
      title,
      category: draft.category,
      severity: draft.severity,
      status: draft.status,
      occurredAt,
      details,
      triggers: draft.selectedTriggers,
      remedyPlan: draft.selectedRemedies,
      remedyNotes: String(draft.remedyNotes || '').trim(),
      ifThenPlan: String(draft.ifThenPlan || '').trim(),
      todos: draft.todos,
      istighfarCount: Number(draft.istighfarCount || 0),
      istighfarFormula: formula,
      hashtags: mergedTags,
      sessionDurationSec: draft.editingId ? undefined : Manasat.SessionTimer.getElapsedSeconds(),
    });

    if (draft.sourceRef && savedEntry && savedEntry.id) {
      await Manasat.Storage.addSynapseLink(
        draft.sourceRef,
        { platformId: 'dhunub', type: 'entry', id: savedEntry.id, label: savedEntry.title },
        'accountability'
      );
    }
    Manasat.Storage.clearEntryDraft();

    if (!draft.editingId) {
      Manasat.SessionTimer.recordEntryInSession();
    }

    Manasat.UI.toast(
      draft.editingId ? 'تم تحديث وقفة المحاسبة بنجاح.' : 'تم حفظ الوقفة وخطتها العملية — ثبّتك الله.',
      'success'
    );
    Manasat.UI.goBack(true);
    return true;
  }

  async function applyHijriOffset(val) {
    const clamped = Math.max(-2, Math.min(2, Number(val) || 0));
    await Manasat.Storage.updateSettings({ hijriOffsetDays: clamped });
    Manasat.SessionTimer.refreshClock();
    const sel = document.getElementById('setting-hijri-offset');
    if (sel) sel.value = String(clamped);
    document.getElementById('hijri-offset-popover')?.classList.add('hidden');
    const txt = clamped === 0 ? 'الافتراضي (بدون تعديل)' : clamped > 0 ? `زيادة ${clamped} يوم` : `إنقاص ${Math.abs(clamped)} يوم`;
    Manasat.UI.toast(`تم ضبط التاريخ الهجري: ${txt}`, 'info', 2000);
  }

  function bindGlobalEvents() {
    Manasat.UI.setSaveEntryHandler(saveCurrentEntryForm);

    // التنقل بين التبويبات
    document.querySelectorAll('.nav-tab, .bnav-item').forEach((btn) => {
      btn.addEventListener('click', () => Manasat.UI.switchView(btn.dataset.view));
    });

    // أزرار الشريط العلوي وزر الإضافة العائم
    document.getElementById('new-entry-btn')?.addEventListener('click', () => Manasat.UI.openEntryPage());
    document.getElementById('mobile-fab-btn')?.addEventListener('click', () => Manasat.UI.openEntryPage());
    document.getElementById('lock-now-btn')?.addEventListener('click', () => Manasat.Auth.lockNow());

    // أزرار استرجاع/مسح المسودة التلقائية في لوحة السكينة
    document.getElementById('draft-resume-btn')?.addEventListener('click', () => {
      Manasat.UI.openEntryPage(null, true);
    });
    document.getElementById('draft-discard-btn')?.addEventListener('click', async () => {
      const ok = await Manasat.UI.showModal({
        title: 'مسح المسودة المحفوظة',
        message: 'هل تريد حذف مسودة الوقفة غير المكتملة؟',
        confirmText: 'مسح المسودة',
        danger: true,
      });
      if (ok) {
        if (draft.sourceRef && savedEntry && savedEntry.id) {
      await Manasat.Storage.addSynapseLink(
        draft.sourceRef,
        { platformId: 'dhunub', type: 'entry', id: savedEntry.id, label: savedEntry.title },
        'accountability'
      );
    }
    Manasat.Storage.clearEntryDraft();
        Manasat.UI.refreshAll();
        Manasat.UI.toast('تم مسح المسودة.', 'info', 1800);
      }
    });

    // أوبشن تعديل التاريخ الهجري الصغير (-2 إلى +2)
    const hijriBtn = document.getElementById('hijri-adjust-btn');
    const hijriPop = document.getElementById('hijri-offset-popover');
    hijriBtn?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      hijriPop?.classList.toggle('hidden');
    });
    document.querySelectorAll('[data-hijri-offset]').forEach((btn) => {
      btn.addEventListener('click', () => applyHijriOffset(btn.dataset.hijriOffset));
    });
    document.getElementById('setting-hijri-offset')?.addEventListener('change', (e) => {
      applyHijriOffset(e.target.value);
    });

    // أزرار الرجوع الموحدة
    document.querySelectorAll('[data-nav-back]').forEach((btn) => {
      btn.addEventListener('click', () => Manasat.UI.goBack());
    });

    // زر إظهار/إخفاء كلمة السر
    document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.togglePass);
        if (!target) return;
        const show = target.type === 'password';
        target.type = show ? 'text' : 'password';
        btn.textContent = show ? '🙈' : '👁️';
      });
    });

    // تبديل المظهر الدوري: نهاري -> ليلي -> AMOLED
    document.getElementById('theme-toggle-btn')?.addEventListener('click', async () => {
      const order = ['light', 'dark', 'amoled'];
      const current = Manasat.Storage.getSettings();
      const idx = order.indexOf(current.theme);
      const nextTheme = order[(idx + 1) % order.length];
      const updated = await Manasat.Storage.updateSettings({ theme: nextTheme });
      Manasat.UI.applyVisualSettings(updated);
      const labels = { light: 'الوضع النهاري الدافئ', dark: 'الوضع الليلي الهادئ', amoled: 'الوضع الأسود AMOLED' };
      Manasat.UI.toast(`تم التبديل إلى ${labels[nextTheme]}`, 'info', 2000);
    });

    document.getElementById('setting-theme')?.addEventListener('change', async (e) => {
      const updated = await Manasat.Storage.updateSettings({ theme: e.target.value });
      Manasat.UI.applyVisualSettings(updated);
    });

    document.getElementById('next-wisdom-btn')?.addEventListener('click', () => Manasat.UI.nextWisdom());

    // فلاتر السجل وإدارة الهاشتاجات
    document.getElementById('filter-search')?.addEventListener('input', (e) => Manasat.UI.setFilter('search', e.target.value));
    document.getElementById('filter-category')?.addEventListener('change', (e) => Manasat.UI.setFilter('category', e.target.value));
    document.getElementById('filter-status')?.addEventListener('change', (e) => Manasat.UI.setFilter('status', e.target.value));
    document.getElementById('filter-reset-btn')?.addEventListener('click', () => Manasat.UI.resetFilters());
    document.querySelectorAll('[data-open-hashtags]').forEach((btn) => {
      btn.addEventListener('click', () => Manasat.UI.openHashtagsManager());
    });

    /* ---- تفويض أحداث البطاقات الديناميكية ---- */
    document.getElementById('app-shell')?.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === 'open-new-entry') {
        Manasat.UI.openEntryPage();
      } else if (action === 'goto-log') {
        Manasat.UI.switchView('log');
      } else if (action === 'edit-entry') {
        Manasat.UI.openEntryPage(id);
      } else if (action === 'open-entry-branch') {
        Manasat.UI.openActionPlanBranch(id);
      } else if (action === 'delete-entry') {
        const ok = await Manasat.UI.showModal({
          title: 'حذف الوقفة من السجل',
          message: 'هل تريد حذف هذا السجل نهائياً؟ لا يمكن التراجع عن الحذف إلا من نسخة احتياطية.',
          confirmText: 'حذف السجل',
          danger: true,
        });
        if (ok) {
          await Manasat.Storage.deleteEntry(id);
          Manasat.UI.refreshAll();
          Manasat.UI.toast('تم حذف السجل بهدوء.', 'info');
        }
      } else if (action === 'quick-repent') {
        const note = await Manasat.UI.showModal({
          title: 'توثيق إتمام التوبة والخطوة العملية',
          message: 'تقبّل الله توبتك. يمكنك كتابة ملاحظة قصيرة عمّا قمت به (اختياري):',
          confirmText: 'تأكيد إتمام التوبة',
          inputPlaceholder: 'مثال: صليت ركعتين وأخرجت صدقة وعزمت على ترك السبب...',
        });
        if (note !== null) {
          await Manasat.Storage.markEntryRepented(id, typeof note === 'string' ? note : '');
          Manasat.UI.refreshAll();
          Manasat.UI.toast('هنيئاً لك خطوة التوبة — إنّ الله يحبّ التوابين.', 'success');
        }
      } else if (action === 'filter-hashtag') {
        const tag = btn.dataset.tag || '';
        Manasat.UI.switchView('log');
        Manasat.UI.setFilter('hashtag', tag);
      } else if (action === 'checkin-covenant') {
        const res = await Manasat.Storage.checkInCovenant(id);
        if (res.updated) {
          Manasat.UI.refreshAll();
          Manasat.UI.toast(`ثبّتك الله! وصلت إلى ${res.covenant.streakDays} يوم من الالتزام.`, 'success');
        }
      } else if (action === 'reset-covenant') {
        const ok = await Manasat.UI.showModal({
          title: 'إعادة ضبط عدّاد العهد',
          message: 'لا بأس بالبداية من جديد — هل تريد تصفير عدّاد الأيام الحالي مع الاحتفاظ بأفضل رقم حققته؟',
          confirmText: 'إعادة البداية',
        });
        if (ok) {
          await Manasat.Storage.resetCovenantStreak(id);
          Manasat.UI.refreshAll();
          Manasat.UI.toast('تم تجديد العهد — بداية جديدة موفّقة بإذن الله.', 'info');
        }
      } else if (action === 'delete-covenant') {
        const ok = await Manasat.UI.showModal({
          title: 'حذف العهد',
          message: 'هل تريد إزالة هذا العهد من قائمة مواثيقك؟',
          confirmText: 'حذف',
          danger: true,
        });
        if (ok) {
          await Manasat.Storage.deleteCovenant(id);
          Manasat.UI.refreshAll();
        }
      } else if (action === 'delete-spiritual') {
        Manasat.SpiritualData.deleteCustom(id);
        Manasat.UI.refreshAll();
        Manasat.UI.toast('تم حذف المقتبس الشخصي.', 'info');
      }
    });

    /* ======================================================================
       أحداث صفحة الوقفة المستقلة (#view-entry) + الحفظ الآني + وقت الوقوع
       ====================================================================== */
    const entryView = document.getElementById('view-entry');
    if (entryView) {
      entryView.addEventListener('click', (ev) => {
        const draft = Manasat.UI.getEntryDraft();

        const occMode = ev.target.closest('[data-occ-date-mode]');
        if (occMode) {
          Manasat.UI.setOccurrenceDateMode(occMode.dataset.occDateMode);
          return;
        }

        const occTime = ev.target.closest('[data-occ-time]');
        if (occTime) {
          Manasat.UI.setOccurrenceTime(occTime.dataset.occTime);
          return;
        }

        const occQuickDays = ev.target.closest('[data-occ-days-ago]');
        if (occQuickDays) {
          Manasat.UI.setOccurrenceDaysAgo(occQuickDays.dataset.occDaysAgo);
          return;
        }

        const catBtn = ev.target.closest('[data-pick-category]');
        if (catBtn) {
          draft.category = catBtn.dataset.pickCategory;
          Manasat.UI.renderEntrySelectors();
          Manasat.UI.scheduleDraftAutoSave(true);
          return;
        }

        const stBtn = ev.target.closest('[data-pick-status]');
        if (stBtn) {
          draft.status = stBtn.dataset.pickStatus;
          Manasat.UI.renderEntrySelectors();
          Manasat.UI.scheduleDraftAutoSave(true);
          return;
        }

        const svBtn = ev.target.closest('[data-pick-severity]');
        if (svBtn) {
          draft.severity = svBtn.dataset.pickSeverity;
          Manasat.UI.renderEntrySelectors();
          Manasat.UI.scheduleDraftAutoSave(true);
          return;
        }

        const pill = ev.target.closest('[data-choice-type]');
        if (pill) {
          const type = pill.dataset.choiceType;
          const val = pill.dataset.val;
          const arr = type === 'trigger' ? draft.selectedTriggers : draft.selectedRemedies;
          const idx = arr.indexOf(val);
          if (idx === -1) arr.push(val);
          else arr.splice(idx, 1);
          Manasat.UI.renderEntrySelectors();
          Manasat.UI.scheduleDraftAutoSave(true);
          return;
        }

        const rmTag = ev.target.closest('[data-remove-tag-idx]');
        if (rmTag) {
          draft.hashtags.splice(Number(rmTag.dataset.removeTagIdx), 1);
          Manasat.UI.renderEntryHashtagChips();
          Manasat.UI.scheduleDraftAutoSave(true);
          return;
        }

        const sugBtn = ev.target.closest('[data-pick-suggestion]');
        if (sugBtn) {
          Manasat.UI.addEntryHashtag(sugBtn.dataset.pickSuggestion);
          const inp = document.getElementById('entry-hashtag-input');
          if (inp) {
            inp.value = '';
            inp.focus();
          }
          Manasat.UI.renderTagSuggestions('');
          return;
        }

        const goalBtn = ev.target.closest('[data-istighfar-goal]');
        if (goalBtn) {
          Manasat.UI.setIstighfarGoal(goalBtn.dataset.istighfarGoal);
          return;
        }
      });
    }

    // الحفظ الآني الفوري أثناء الكتابة في جميع حقول الوقفة
    ['entry-title', 'entry-details', 'entry-remedy-notes'].forEach((fieldId) => {
      document.getElementById(fieldId)?.addEventListener('input', () => {
        Manasat.UI.syncEntryInputsToDraft();
        Manasat.UI.scheduleDraftAutoSave(false);
      });
    });

    // حقول التاريخ والوقت الدقيقة للوقفة
    document.getElementById('entry-days-ago-input')?.addEventListener('input', (e) => {
      if (e.target.value !== '') Manasat.UI.setOccurrenceDaysAgo(e.target.value);
    });
    document.getElementById('entry-occurred-date')?.addEventListener('change', (e) => {
      Manasat.UI.setOccurrenceDateExact(e.target.value);
    });
    document.getElementById('entry-occurred-time')?.addEventListener('change', (e) => {
      Manasat.UI.setOccurrenceTime(e.target.value);
    });

    // حفظ المسودة فوراً عند إغلاق المتصفح أو مغادرة التبويب
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) Manasat.UI.flushDraftAutoSave();
    });
    global.addEventListener('pagehide', () => Manasat.UI.flushDraftAutoSave());
    global.addEventListener('beforeunload', () => Manasat.UI.flushDraftAutoSave());

    // تفويض مهام To-Do
    document.getElementById('app-shell')?.addEventListener('click', (ev) => {

      // جسر: إرسال الوقفة الحالية لتقطيرها كقاعدة في منصة البصيرة
      if (ev.target.closest('#entry-send-basira-btn')) {
        Manasat.UI.syncEntryInputsToDraft();
        const d = Manasat.UI.getEntryDraft();
        const trigTxt = (d.selectedTriggers || []).length ? `المحفّزات: ${d.selectedTriggers.join('، ')}` : '';
        const sit = [d.details, trigTxt, d.remedyNotes ? `الخطة: ${d.remedyNotes}` : ''].filter(Boolean).join('\n');
        global.ManasatCore?.sendIntent?.('basira', 'distill-experience', {
          title: d.title ? `درس من وقفة: ${d.title}` : 'درس مستخلص من وقفة محاسبة',
          situation: sit,
          rule: d.ifThenPlan || '',
          domain: 'self',
          hashtags: d.hashtags || [],
          sourceRef: d.editingId ? { platformId: 'dhunub', type: 'entry', id: d.editingId, label: d.title } : null,
        });
        return;
      }

      // جسر: استدعاء تذكير هادئ من خزانة اللطف في منصة الشكر داخل صفحة الوقفة دون مغادرتها
      if (ev.target.closest('#entry-pull-lutf-btn')) {
        const story = global.ManasatCore?.queryPlatform?.('shukr', 'randomLutf');
        const wrap = document.getElementById('entry-inline-lutf-wrap');
        if (story && wrap) {
          const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          wrap.innerHTML = `
            <div class="inline-lutf-card">
              <div class="flex-between" style="margin-bottom:0.3rem;">
                <strong style="color:var(--accent-gold);font-size:var(--text-sm);">🌟 تذكير من خزانة اللطف: ${esc(story.title)}</strong>
                <button type="button" class="btn btn-sm btn-ghost" onclick="this.closest('#entry-inline-lutf-wrap').classList.add('hidden')" style="min-height:24px;">✕</button>
              </div>
              ${story.body ? `<p class="text-xs text-secondary" style="margin:0 0 0.3rem;white-space:pre-line;">${esc(story.body)}</p>` : ''}
              ${story.lesson ? `<div class="text-xs" style="color:var(--accent-gold);font-weight:600;">💛 ${esc(story.lesson)}</div>` : ''}
            </div>`;
          wrap.classList.remove('hidden');
        } else {
          Manasat.UI.toast('أضف موقفاً في خزانة اللطف بمنصة الشكر ليظهر لك هنا عند الحاجة.', 'info');
        }
        return;
      }

      // جسر: ترحيل مهمة To-Do إلى هدف في منصة أهداف 2027
      const to2027 = ev.target.closest('[data-todo-to-2027]');
      if (to2027) {
        const d = Manasat.UI.getEntryDraft();
        const td = (d.todos || []).find((x) => x.id === to2027.dataset.todoTo2027);
        if (td) {
          global.ManasatCore?.sendIntent?.('goals2027', 'add-task', {
            text: td.text,
            phase: 'إصلاح عملي',
            sourceRef: d.editingId ? { platformId: 'dhunub', type: 'entry', id: d.editingId, label: d.title } : null,
          });
        }
        return;
      }

      const tgl = ev.target.closest('[data-todo-toggle]');
      if (tgl) {
        Manasat.UI.toggleDraftTodo(tgl.dataset.todoToggle);
        return;
      }
      const del = ev.target.closest('[data-todo-delete]');
      if (del) {
        Manasat.UI.deleteDraftTodo(del.dataset.todoDelete);
        return;
      }
      const quickTodo = ev.target.closest('[data-branch-quick-todo]');
      if (quickTodo) {
        Manasat.UI.addDraftTodo(quickTodo.dataset.branchQuickTodo);
        Manasat.UI.toast('تمت إضافة المهمة إلى خطتك العملية.', 'success', 1800);
      }
    });

    // إدخال الهاشتاجات
    const tagInput = document.getElementById('entry-hashtag-input');
    if (tagInput) {
      tagInput.addEventListener('focus', () => Manasat.UI.renderTagSuggestions(tagInput.value));
      tagInput.addEventListener('input', () => Manasat.UI.renderTagSuggestions(tagInput.value));
      tagInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ',' || ev.key === '،') {
          ev.preventDefault();
          if (tagInput.value.trim()) {
            Manasat.UI.addEntryHashtag(tagInput.value);
            tagInput.value = '';
            Manasat.UI.renderTagSuggestions('');
          }
        } else if (ev.key === 'Backspace' && !tagInput.value) {
          const tags = Manasat.UI.getEntryDraft().hashtags;
          if (tags.length > 0) {
            tags.pop();
            Manasat.UI.renderEntryHashtagChips();
            Manasat.UI.scheduleDraftAutoSave(true);
          }
        }
      });
    }

    document.getElementById('entry-add-tag-btn')?.addEventListener('click', () => {
      if (tagInput && tagInput.value.trim()) {
        Manasat.UI.addEntryHashtag(tagInput.value);
        tagInput.value = '';
        Manasat.UI.renderTagSuggestions('');
      }
    });

    // إضافة مهمة To-Do داخل صفحة الوقفة
    const entryTodoInput = document.getElementById('entry-todo-input');
    const addEntryTodoAction = () => {
      if (entryTodoInput && Manasat.UI.addDraftTodo(entryTodoInput.value)) {
        entryTodoInput.value = '';
        entryTodoInput.focus();
      }
    };
    document.getElementById('entry-todo-add-btn')?.addEventListener('click', addEntryTodoAction);
    entryTodoInput?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        addEntryTodoAction();
      }
    });

    // فتح الفرع الداخلي للخطة العملية
    document.getElementById('open-action-plan-branch-btn')?.addEventListener('click', () => {
      Manasat.UI.openActionPlanBranch();
    });

    // عدّاد الاستغفار الدائري الكبير (صفحة الوقفة)
    document.getElementById('istighfar-tap-btn')?.addEventListener('click', () => Manasat.UI.incrementIstighfar());
    document.getElementById('istighfar-formula-btn')?.addEventListener('click', () => Manasat.UI.cycleIstighfarFormula());
    document.getElementById('istighfar-reset-btn')?.addEventListener('click', () => Manasat.UI.resetIstighfar());

    // عدّاد الاستغفار الصغير (الصفحة الرئيسية)
    document.getElementById('dash-istighfar-tap-btn')?.addEventListener('click', () => Manasat.UI.incrementDashIstighfar());
    document.getElementById('dash-istighfar-formula-btn')?.addEventListener('click', () => Manasat.UI.cycleDashIstighfarFormula());
    document.getElementById('dash-istighfar-reset-btn')?.addEventListener('click', () => Manasat.UI.resetDashIstighfar());
    document.getElementById('dash-istighfar-goal-group')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-dash-istighfar-goal]');
      if (btn) Manasat.UI.setDashIstighfarGoal(btn.dataset.dashIstighfarGoal);
    });

    // حفظ الوقفة
    document.getElementById('entry-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      saveCurrentEntryForm();
    });
    document.getElementById('entry-top-save-btn')?.addEventListener('click', saveCurrentEntryForm);
    document.getElementById('entry-bottom-save-btn')?.addEventListener('click', saveCurrentEntryForm);

    /* ======================================================================
       أحداث الفرع الداخلي للخطة العملية (#view-action-plan)
       ====================================================================== */
    const branchTodoInput = document.getElementById('branch-todo-input');
    const addBranchTodoAction = () => {
      if (branchTodoInput && Manasat.UI.addDraftTodo(branchTodoInput.value)) {
        branchTodoInput.value = '';
        branchTodoInput.focus();
      }
    };
    document.getElementById('branch-todo-add-btn')?.addEventListener('click', addBranchTodoAction);
    branchTodoInput?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        addBranchTodoAction();
      }
    });

    document.getElementById('branch-remedy-notes')?.addEventListener('input', () => {
      Manasat.UI.syncBranchInputsToDraft();
      Manasat.UI.scheduleDraftAutoSave(false);
    });
    document.getElementById('branch-ifthen-input')?.addEventListener('input', () => {
      Manasat.UI.syncBranchInputsToDraft();
      Manasat.UI.scheduleDraftAutoSave(false);
    });

    document.getElementById('branch-save-btn')?.addEventListener('click', async () => {
      Manasat.UI.syncBranchInputsToDraft();
      if (Manasat.UI.getBranchMode() === 'direct') {
        await Manasat.UI.persistDirectBranch();
        Manasat.UI.toast('تم حفظ الخطة العملية والمهام بنجاح.', 'success');
      } else {
        Manasat.UI.scheduleDraftAutoSave(true);
        Manasat.UI.toast('تم اعتماد الخطة داخل الوقفة.', 'success', 1800);
      }
      Manasat.UI.goBack();
    });

    document.getElementById('branch-mark-reviewing-btn')?.addEventListener('click', async () => {
      const draft = Manasat.UI.getEntryDraft();
      draft.status = 'reviewing';
      Manasat.UI.syncBranchInputsToDraft();
      if (Manasat.UI.getBranchMode() === 'direct' && draft.editingId) {
        await Manasat.UI.persistDirectBranch();
        Manasat.UI.toast('تم تحديث الحالة إلى «يتم المراجعة».', 'info');
      } else {
        Manasat.UI.scheduleDraftAutoSave(true);
        Manasat.UI.toast('تم تعيين حالة الوقفة إلى «يتم المراجعة».', 'info');
      }
    });

    document.getElementById('branch-mark-repented-btn')?.addEventListener('click', async () => {
      const draft = Manasat.UI.getEntryDraft();
      draft.status = 'repented';
      Manasat.UI.syncBranchInputsToDraft();
      if (Manasat.UI.getBranchMode() === 'direct' && draft.editingId) {
        await Manasat.UI.persistDirectBranch();
        Manasat.UI.toast('تقبّل الله توبتك — تم إغلاق الوقفة بسلام.', 'success');
        Manasat.UI.goBack();
      } else {
        Manasat.UI.scheduleDraftAutoSave(true);
        Manasat.UI.toast('تم تعيين حالة الوقفة إلى «تمت التوبة».', 'success');
      }
    });

    /* ======================================================================
       أحداث صفحة إدارة الهاشتاجات (#view-hashtags)
       ====================================================================== */
    document.getElementById('hm-search-input')?.addEventListener('input', (e) => {
      Manasat.UI.setHashtagManagerSearch(e.target.value);
    });

    document.getElementById('hm-add-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const inp = document.getElementById('hm-new-tag-input');
      try {
        const added = Manasat.Hashtags.addManagedTag(inp.value);
        inp.value = '';
        Manasat.UI.renderHashtagsManagerView();
        Manasat.UI.toast(`تمت إضافة الهاشتاج #${added}`, 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'warning');
      }
    });

    document.getElementById('hm-tags-list')?.addEventListener('click', async (ev) => {
      const filterBtn = ev.target.closest('[data-hm-filter]');
      if (filterBtn) {
        const tag = filterBtn.dataset.hmFilter;
        Manasat.UI.switchView('log');
        Manasat.UI.setFilter('hashtag', tag);
        return;
      }

      const renameBtn = ev.target.closest('[data-hm-rename]');
      if (renameBtn) {
        const oldTag = renameBtn.dataset.hmRename;
        const newTag = await Manasat.UI.showModal({
          title: `تعديل الهاشتاج #${oldTag}`,
          message: 'سيتم تحديث الاسم الجديد تلقائياً في كافة الوقفات المرتبطة به:',
          confirmText: 'حفظ الاسم الجديد',
          inputPlaceholder: 'الاسم الجديد (يدعم المسافات)...',
          inputDefault: oldTag,
        });
        if (newTag && newTag.trim() && newTag.trim() !== oldTag) {
          try {
            const res = await Manasat.Hashtags.renameManagedTag(oldTag, newTag);
            Manasat.UI.renderHashtagsManagerView();
            Manasat.UI.toast(
              `تم تحديث الهاشتاج إلى #${res.newLabel}${res.affected > 0 ? ` (${res.affected} سجل)` : ''}.`,
              'success'
            );
          } catch (err) {
            Manasat.UI.toast(err.message, 'warning');
          }
        }
        return;
      }

      const delBtn = ev.target.closest('[data-hm-delete]');
      if (delBtn) {
        const tag = delBtn.dataset.hmDelete;
        const ok = await Manasat.UI.showModal({
          title: `مسح الهاشتاج #${tag}`,
          message: 'هل تريد مسح هذا الهاشتاج نهائياً من قائمة المقترحات وإزالته من جميع السجلات المرتبطة به؟ (لن تُحذف السجلات نفسها)',
          confirmText: 'مسح الهاشتاج',
          danger: true,
        });
        if (ok) {
          const res = await Manasat.Hashtags.deleteManagedTag(tag);
          const draft = Manasat.UI.getEntryDraft();
          const norm = Manasat.Hashtags.normalizeArabic(tag);
          draft.hashtags = draft.hashtags.filter((t) => Manasat.Hashtags.normalizeArabic(t) !== norm);
          Manasat.UI.renderHashtagsManagerView();
          Manasat.UI.toast(
            `تم مسح #${tag} نهائياً${res.affected > 0 ? ` (أُزيل من ${res.affected} وقفة)` : ''}.`,
            'info'
          );
        }
      }
    });

    /* ---- المواثيق، النفحات، الإعدادات، البصمة، المزامنة، PDF ---- */
    document.getElementById('covenant-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const titleEl = document.getElementById('cov-title');
      const habitEl = document.getElementById('cov-replacement');
      const notesEl = document.getElementById('cov-notes');
      if (!titleEl.value.trim()) {
        Manasat.UI.toast('يرجى كتابة عنوان العهد أولاً.', 'warning');
        return;
      }
      await Manasat.Storage.saveCovenant({
        title: titleEl.value,
        replacementHabit: habitEl.value,
        notes: notesEl.value,
      });
      ev.target.reset();
      Manasat.UI.refreshAll();
      Manasat.UI.toast('تم توثيق العهد الجديد — أعانك الله على الوفاء به.', 'success');
    });

    document.getElementById('spiritual-type-filter')?.addEventListener('change', () => Manasat.UI.refreshAll());
    document.getElementById('spiritual-add-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      try {
        Manasat.SpiritualData.addCustom({
          type: document.getElementById('sp-type').value,
          themeLabel: document.getElementById('sp-theme').value,
          text: document.getElementById('sp-text').value,
          source: document.getElementById('sp-source').value,
        });
        ev.target.reset();
        Manasat.UI.refreshAll();
        Manasat.UI.toast('تمت إضافة النفحة الروحية إلى بنكك الخاص.', 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'warning');
      }
    });

    document.getElementById('setting-font-scale')?.addEventListener('change', async (e) => {
      const updated = await Manasat.Storage.updateSettings({ fontScale: Number(e.target.value) });
      Manasat.UI.applyVisualSettings(updated);
    });

    document.getElementById('setting-autolock')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ autoLockMinutes: Number(e.target.value) });
      Manasat.Auth.resetInactivityTimer();
      Manasat.UI.toast('تم تحديث مؤقت القفل التلقائي.', 'info');
    });

    document.getElementById('setting-quick-switcher')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ showQuickSwitcher: e.target.checked });
      global.ManasatCore?.renderQuickSwitcher?.();
    });

    document.getElementById('setting-lock-enabled')?.addEventListener('change', (e) => {
      if (e.target.checked) {
        if (!Manasat.Auth.hasConfiguredPassword()) {
          Manasat.UI.toast('أنشئ كلمة سر من نموذج «تعيين كلمة السر» أدناه لتفعيل القفل.', 'warning');
          e.target.checked = false;
          return;
        }
        Manasat.Auth.enableLock();
        Manasat.UI.toast('تم تفعيل قفل الدخول.', 'success');
      } else {
        Manasat.Auth.disableLock();
        Manasat.UI.toast('تم تعطيل قفل الدخول مؤقتاً.', 'info');
      }
    });

    document.getElementById('setting-encrypt-vault')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ encryptLocalVault: e.target.checked });
      const status = Manasat.Storage.getVaultSecurityStatus();
      Manasat.UI.refreshAll();
      Manasat.UI.toast(
        status.encrypted
          ? '✓ تم تشفير الخزنة المحلية بـ AES-256-GCM بنجاح.'
          : e.target.checked
          ? 'تم حفظ التفضيل؛ يتفعّل التشفير تلقائياً عند فتح المنصة عبر HTTPS.'
          : 'تم إيقاف تشفير الخزنة المحلية.',
        status.encrypted ? 'success' : 'info'
      );
    });

    document.getElementById('setting-aes-sync')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ enableAesSync: e.target.checked });
    });

    document.getElementById('setting-autosync-gist')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ autoSyncGist: e.target.checked });
      Manasat.GitHubSync.updateSyncStatusDOM();
      Manasat.UI.toast(
        e.target.checked
          ? '✓ تم تفعيل المزامنة التلقائية الصامتة (ترفع بعد 25 ثانية من التعديل).'
          : 'تم إيقاف المزامنة التلقائية — تبقى المزامنة اليدوية متاحة.',
        'info'
      );
    });

    document.getElementById('vault-retry-btn')?.addEventListener('click', () => {
      global.location.reload();
    });

    document.getElementById('gh-clear-token-btn')?.addEventListener('click', async () => {
      await Manasat.GitHubSync.clearSavedToken();
      const inp = document.getElementById('gh-token-input');
      if (inp) inp.value = '';
      Manasat.UI.refreshAll();
      Manasat.UI.toast('تم مسح رمز GitHub المحفوظ من الجهاز.', 'info');
    });

    document.getElementById('setting-pdf-hide-details')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ hideDetailsInPdf: e.target.checked });
    });

    document.getElementById('biometric-enable-btn')?.addEventListener('click', async () => {
      if (!Manasat.Auth.hasConfiguredPassword()) {
        Manasat.UI.toast('أنشئ كلمة سر احتياطية أولاً قبل ربط بصمة الهاتف.', 'warning');
        return;
      }
      try {
        await Manasat.Auth.registerBiometric();
        Manasat.Auth.enableLock();
        Manasat.UI.refreshAll();
        Manasat.UI.toast('تم ربط بصمة الهاتف بنجاح — يمكنك الدخول بالبصمة أو كلمة السر.', 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'warning', 4600);
      }
    });

    document.getElementById('biometric-disable-btn')?.addEventListener('click', () => {
      Manasat.Auth.disableBiometric();
      Manasat.UI.refreshAll();
      Manasat.UI.toast('تم إلغاء ربط البصمة — تبقى كلمة السر فعالة.', 'info');
    });

    document.getElementById('change-password-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const p1 = document.getElementById('new-pass-input').value;
      const p2 = document.getElementById('new-pass-confirm').value;
      if (p1 !== p2) {
        Manasat.UI.toast('كلمتا السر غير متطابقتين.', 'danger');
        return;
      }
      try {
        await Manasat.Auth.setPassword(p1);
        ev.target.reset();
        Manasat.UI.refreshAll();
        Manasat.UI.toast('تم تحديث كلمة السر وتشفير بصمتها محلياً بنجاح.', 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'warning');
      }
    });

    document.getElementById('export-json-btn')?.addEventListener('click', async () => {
      const { filename, content } = await Manasat.Storage.exportBackupJSON('');
      triggerFileDownload(filename, content);
      Manasat.UI.toast('تم تنزيل النسخة الاحتياطية (JSON).', 'success');
    });

    document.getElementById('export-enc-json-btn')?.addEventListener('click', async () => {
      const secret = await Manasat.UI.showModal({
        title: 'تشفير النسخة الاحتياطية (AES-GCM)',
        message: 'أدخل عبارة سرية لحماية ملف النسخة الاحتياطية:',
        confirmText: 'تشفير وتنزيل',
        inputPlaceholder: 'عبارة التشفير السرية...',
        inputType: 'password',
      });
      if (!secret) return;
      try {
        const { filename, content } = await Manasat.Storage.exportBackupJSON(secret);
        triggerFileDownload(filename, content);
        Manasat.UI.toast('تم تنزيل النسخة المشفّرة بنجاح.', 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger');
      }
    });

    const importFileInput = document.getElementById('import-json-file');
    document.getElementById('import-json-btn')?.addEventListener('click', () => importFileInput?.click());
    importFileInput?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      ev.target.value = '';
      try {
        const res = await Manasat.Storage.importBackupJSON(text, 'merge');
        global.ManasatCore?.reloadImportedPlugins();
        Manasat.UI.refreshAll();
        Manasat.UI.toast(`تم استيراد ودمج البيانات (${res.entriesCount} سجل).`, 'success');
      } catch (err) {
        if (err.message === 'NEED_PASSPHRASE') {
          const pass = await Manasat.UI.showModal({
            title: 'ملف نسخة احتياطية مشفّر',
            message: 'أدخل عبارة فك التشفير لاستعادة بياناتك:',
            confirmText: 'فك التشفير والاستعادة',
            inputPlaceholder: 'عبارة فك التشفير...',
            inputType: 'password',
          });
          if (!pass) return;
          try {
            const res = await Manasat.Storage.importBackupJSON(text, 'merge', pass);
            global.ManasatCore?.reloadImportedPlugins();
            Manasat.UI.refreshAll();
            Manasat.UI.toast(`تم فك التشفير ودمج البيانات (${res.entriesCount} سجل).`, 'success');
          } catch (decErr) {
            Manasat.UI.toast(decErr.message, 'danger');
          }
        } else {
          Manasat.UI.toast(err.message, 'danger');
        }
      }
    });

    document.getElementById('gh-test-btn')?.addEventListener('click', async () => {
      const token = document.getElementById('gh-token-input').value;
      try {
        const user = await Manasat.GitHubSync.testConnection(token);
        Manasat.UI.toast(`تم الاتصال بنجاح بحساب GitHub: @${user.login}`, 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger');
      }
    });

    document.getElementById('gh-push-btn')?.addEventListener('click', async () => {
      const token = document.getElementById('gh-token-input').value;
      const gistId = document.getElementById('gh-gist-id-input').value;
      const passphrase = document.getElementById('gh-aes-pass-input').value;
      const encrypt = document.getElementById('setting-aes-sync').checked;
      try {
        const res = await Manasat.GitHubSync.pushToGist({ token, gistId, encrypt, passphrase });
        document.getElementById('gh-gist-id-input').value = res.gistId;
        Manasat.UI.refreshAll();
        Manasat.UI.toast(
          `تم رفع النسخة السحابية ${res.encrypted ? '(مشفّرة بـ AES-GCM)' : ''} بنجاح.`,
          'success'
        );
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger');
      }
    });

    document.getElementById('gh-pull-btn')?.addEventListener('click', async () => {
      const token = document.getElementById('gh-token-input').value;
      const gistId = document.getElementById('gh-gist-id-input').value;
      const passphrase = document.getElementById('gh-aes-pass-input').value;
      try {
        const res = await Manasat.GitHubSync.pullFromGist({ token, gistId, passphrase, mode: 'merge' });
        global.ManasatCore?.reloadImportedPlugins();
        Manasat.UI.refreshAll();
        Manasat.UI.toast(`تمت الاستعادة والدمج من السحابة (${res.entriesCount} سجل).`, 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger');
      }
    });

    document.getElementById('export-pdf-btn')?.addEventListener('click', () => {
      const range = document.getElementById('pdf-range-select')?.value || 'all';
      const scope = document.getElementById('pdf-scope-select')?.value || 'all';
      const hideDetails = Boolean(document.getElementById('setting-pdf-hide-details')?.checked);
      Manasat.PdfExport.generateReport({ range, hideDetails, scope });
    });

    document.getElementById('quick-pdf-btn')?.addEventListener('click', () => {
      const settings = Manasat.Storage.getSettings();
      Manasat.PdfExport.generateReport({ range: '30', hideDetails: Boolean(settings.hideDetailsInPdf), scope: 'all' });
    });

    // إغلاق النوافذ/الاقتراحات/بوبر الهجري
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (Manasat.UI.isModalOpen()) {
          document.getElementById('modal-cancel-btn')?.click();
        } else if (hijriPop && !hijriPop.classList.contains('hidden')) {
          hijriPop.classList.add('hidden');
        } else {
          Manasat.UI.goBack();
        }
      }
    });

    document.addEventListener('click', (ev) => {
      const box = document.querySelector('.tag-input-box');
      const sug = document.getElementById('entry-tag-suggestions');
      if (sug && box && !box.contains(ev.target)) {
        sug.classList.add('hidden');
      }
      const hWrap = document.querySelector('.hijri-wrap');
      if (hijriPop && hWrap && !hWrap.contains(ev.target)) {
        hijriPop.classList.add('hidden');
      }
    });

    document.getElementById('wipe-all-btn')?.addEventListener('click', async () => {
      const confirmPhrase = await Manasat.UI.showModal({
        title: 'مسح كافة البيانات نهائياً',
        message: 'سيتم حذف جميع سجلات المحاسبة والمواثيق والإعدادات من هذا الجهاز. اكتب كلمة «مسح» للتأكيد:',
        confirmText: 'مسح نهائي',
        danger: true,
        inputPlaceholder: 'اكتب: مسح',
      });
      if (confirmPhrase === 'مسح') {
        await Manasat.Storage.wipeAllData();
        global.ManasatCore?.resetImportedRegistry?.();
        Manasat.UI.refreshAll();
        Manasat.UI.toast('تم مسح جميع البيانات من الجهاز بنجاح.', 'info');
      } else if (confirmPhrase !== null) {
        Manasat.UI.toast('لم تتطابق كلمة التأكيد؛ لم يُحذف شيء.', 'warning');
      }
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (global.location.protocol !== 'https:' && global.location.hostname !== 'localhost' && global.location.hostname !== '127.0.0.1') {
      return;
    }
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  async function bootstrap() {
    await Manasat.Storage.init();
    await Manasat.GitHubSync.loadSyncConfigAsync();
    registerServiceWorker();
    Manasat.UI.hydrateStaticSelects();
    Manasat.UI.applyVisualSettings(Manasat.Storage.getSettings());
    Manasat.UI.renderSpiritualHero();
    Manasat.UI.initHistoryGuard();
    Manasat.UI.enableSubpageSwipeBack();
    Manasat.SessionTimer.init();
    bindGlobalEvents();
    global.ManasatCore?.init();
    Manasat.GitHubSync.initAutoSync();

    Manasat.Auth.init(() => {
      Manasat.UI.refreshAll();
      global.ManasatCore?.renderSideShelf();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
