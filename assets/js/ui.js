/**
 * ui.js — واجهة النواة الموحّدة لتطبيق «المراجعة» (Toasts, Modals, Settings, History API, Swipe-Back)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  let ignoreNextPopstateCount = 0;
  let lastExitToastAt = 0;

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

  function toast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, duration);
  }

  function isModalOpen() {
    return Boolean(document.getElementById('active-modal-backdrop'));
  }

  function showModal({ title = '', message = '', confirmText = 'تأكيد', cancelText = 'إلغاء', danger = false, promptPlaceholder = null, promptType = 'text', promptDefault = '' }) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      if (!root) return resolve(false);

      const isPrompt = promptPlaceholder !== null;
      root.innerHTML = `
        <div class="modal-backdrop" id="active-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading">
          <div class="modal-box">
            <h3 id="modal-title-heading" style="margin:0 0 0.45rem;font-size:var(--text-lg);">${escapeHTML(title)}</h3>
            <p class="text-sm text-secondary" style="margin:0 0 1rem;white-space:pre-line;">${escapeHTML(message)}</p>
            ${
              isPrompt
                ? `<div class="field" style="margin-bottom:1rem;">
                     <input type="${promptType}" id="modal-prompt-input" class="input" placeholder="${escapeHTML(promptPlaceholder)}" value="${escapeHTML(promptDefault)}" />
                   </div>`
                : ''
            }
            <div class="flex-row" style="justify-content:flex-end;">
              ${cancelText ? `<button type="button" class="btn btn-secondary" id="modal-cancel-btn">${escapeHTML(cancelText)}</button>` : ''}
              <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm-btn">${escapeHTML(confirmText)}</button>
            </div>
          </div>
        </div>
      `;

      const close = (val) => {
        root.innerHTML = '';
        document.removeEventListener('keydown', onKey);
        resolve(val);
      };

      const onKey = (ev) => {
        if (ev.key === 'Escape') close(isPrompt ? null : false);
        if (ev.key === 'Enter' && isPrompt) {
          close(document.getElementById('modal-prompt-input')?.value || '');
        }
      };

      document.addEventListener('keydown', onKey);
      document.getElementById('modal-cancel-btn')?.addEventListener('click', () => close(isPrompt ? null : false));
      document.getElementById('active-modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'active-modal-backdrop') close(isPrompt ? null : false);
      });
      document.getElementById('modal-confirm-btn')?.addEventListener('click', () => {
        if (isPrompt) close(document.getElementById('modal-prompt-input')?.value || '');
        else close(true);
      });

      if (isPrompt) setTimeout(() => document.getElementById('modal-prompt-input')?.focus(), 40);
    });
  }

  function showChoiceModal({ title = '', message = '', choices = [] }) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      if (!root) return resolve(null);

      root.innerHTML = `
        <div class="modal-backdrop" id="active-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading">
          <div class="modal-box">
            <h3 id="modal-title-heading" style="margin:0 0 0.45rem;font-size:var(--text-lg);">${escapeHTML(title)}</h3>
            <p class="text-sm text-secondary" style="margin:0 0 1rem;white-space:pre-line;">${escapeHTML(message)}</p>
            <div class="stack" style="gap:0.45rem;">
              ${choices
                .map(
                  (c) =>
                    `<button type="button" class="btn ${escapeHTML(c.variant || 'btn-secondary')}" data-modal-choice="${escapeHTML(c.value)}" style="width:100%;">${escapeHTML(c.label)}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;

      const close = (val) => {
        root.innerHTML = '';
        document.removeEventListener('keydown', onKey);
        resolve(val);
      };

      const onKey = (ev) => {
        if (ev.key === 'Escape') close(null);
      };

      document.addEventListener('keydown', onKey);
      document.getElementById('active-modal-backdrop')?.addEventListener('click', (ev) => {
        if (ev.target.id === 'active-modal-backdrop') {
          close(null);
          return;
        }
        const btn = ev.target.closest('[data-modal-choice]');
        if (btn) close(btn.dataset.modalChoice);
      });
    });
  }

  function safePushHistory(stateTag) {
    try {
      global.history.pushState({ manasatShell: stateTag, ts: Date.now() }, '');
    } catch (_) {}
  }

  function replaceShellHistory(stateTag) {
    try {
      global.history.replaceState({ manasatShell: stateTag, ts: Date.now() }, '');
    } catch (_) {}
  }

  function popShellHistorySilent() {
    try {
      ignoreNextPopstateCount += 1;
      global.history.back();
    } catch (_) {
      ignoreNextPopstateCount = Math.max(0, ignoreNextPopstateCount - 1);
    }
  }

  function initHistoryGuard() {
    try {
      global.history.replaceState({ manasatShell: 'root' }, '');
      global.history.pushState({ manasatShell: 'active' }, '');
    } catch (_) {}

    global.addEventListener('popstate', () => {
      if (ignoreNextPopstateCount > 0) {
        ignoreNextPopstateCount -= 1;
        return;
      }

      if (isModalOpen()) {
        document.getElementById('modal-cancel-btn')?.click();
        safePushHistory('modal-guard');
        return;
      }

      if (global.ManasatCore?.handleBack?.(true)) {
        return;
      }

      const now = Date.now();
      if (now - lastExitToastAt < 2200) {
        return;
      }
      lastExitToastAt = now;
      toast('اسحب مرة أخرى للخروج', 'info', 2000);
      safePushHistory('exit-guard');
    });
  }

  function enableSwipeBack() {
    let startX = 0;
    let startY = 0;
    let tracking = false;

    document.addEventListener(
      'touchstart',
      (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        const x = e.touches[0].clientX;
        const vw = global.innerWidth || 390;
        const nearEdge = x <= 26 || x >= vw - 26;
        if (!nearEdge) return;
        if (!global.ManasatCore?.hasActiveSubpage?.() && global.ManasatCore?.getActiveSurface?.() !== 'day-xray') return;
        startX = x;
        startY = e.touches[0].clientY;
        tracking = true;
      },
      { passive: true }
    );

    document.addEventListener(
      'touchend',
      (e) => {
        if (!tracking || !e.changedTouches || e.changedTouches.length !== 1) return;
        tracking = false;
        const dx = Math.abs(e.changedTouches[0].clientX - startX);
        const dy = Math.abs(e.changedTouches[0].clientY - startY);
        if (dx > 72 && dy < 65) {
          global.ManasatCore?.handleBack?.(false);
        }
      },
      { passive: true }
    );
  }

  function applyVisualSettings() {
    const settings = Manasat.Storage.getSettings();
    const theme = settings.theme || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.setProperty('--font-scale', String(settings.fontScale || 1));

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'amoled' ? '#000000' : theme === 'dark' ? '#0E1412' : '#1E5647');
    }

    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      const svgMoon = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
      const svgAmoled = '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8"></circle></svg>';
      const svgSun = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>';
      themeBtn.innerHTML = theme === 'light' ? svgMoon : theme === 'dark' ? svgAmoled : svgSun;
      themeBtn.title = theme === 'light' ? 'تبديل للوضع الداكن' : theme === 'dark' ? 'تبديل للأسود AMOLED' : 'تبديل للوضع النهاري';
    }

    global.ManasatCore?.onThemeChanged?.();
  }

  async function populateSettingsView() {
    const settings = Manasat.Storage.getSettings();
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = String(val);
    };
    const setChk = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };

    setVal('setting-theme', settings.theme || 'light');
    setVal('setting-font-scale', settings.fontScale || 1);
    setVal('setting-autolock', settings.autoLockMinutes ?? 15);
    setChk('setting-quick-switcher', settings.showQuickSwitcher !== false);
    setChk('setting-lock-enabled', Manasat.Auth.isLockEnabled());

    const hijriPrev = document.getElementById('settings-hijri-preview');
    if (hijriPrev) hijriPrev.textContent = Manasat.SessionTimer.formatHijriDate(new Date());
    Manasat.SessionTimer.refreshClock();

    const invBox = document.getElementById('backup-inventory-box');
    if (invBox && Manasat.Storage.getBackupInventorySummary) {
      const inv = Manasat.Storage.getBackupInventorySummary();
      invBox.innerHTML = `
        <div class="backup-inv-item"><span>أهداف 2027</span><strong>${inv.goals2027Goals} هدف • ${inv.goals2027Logs} يومية • ${inv.goals2027TodayTasks} مهمة</strong></div>
        <div class="backup-inv-item"><span>الذنوب</span><strong>${inv.dhunubEntries} وقفة • ${inv.dhunubCovenants} عهد • ${inv.dhunubSessions} جلسة</strong></div>
        <div class="backup-inv-item"><span>الشكر</span><strong>${inv.shukrGratitudes} نعمة • ${inv.shukrStories} موقف لطف</strong></div>
        <div class="backup-inv-item"><span>البصيرة</span><strong>${inv.basiraExperiences} تجربة • ${inv.basiraCapsules} كبسولة • ${inv.synapseLinks} رابط</strong></div>
      `;
    }

    const bioEnBtn = document.getElementById('enable-biometric-btn');
    const bioDisBtn = document.getElementById('disable-biometric-btn');
    const bioText = document.getElementById('biometric-status-text');
    const bioEnabled = Manasat.Auth.isBiometricEnabled();
    const support = await Manasat.Auth.checkBiometricSupport();
    if (bioEnBtn) bioEnBtn.classList.toggle('hidden', !support.supported || bioEnabled);
    if (bioDisBtn) bioDisBtn.classList.toggle('hidden', !bioEnabled);
    if (bioText) {
      bioText.textContent = bioEnabled
        ? '✓ بصمة الهاتف مفعّلة على هذا الجهاز.'
        : support.supported
        ? 'بصمة الهاتف مدعومة وجاهزة للتفعيل.'
        : support.reason || 'البصمة متاحة عند الفتح عبر HTTPS.';
    }

    if (Manasat.GitHubSync) {
      const gh = await Manasat.GitHubSync.loadSyncConfigAsync();
      setVal('gh-token-input', gh.token || '');
      setVal('gh-gist-id-input', gh.gistId || '');
      setChk('gh-encrypt-toggle', gh.encrypt);
      setChk('gh-autosync-toggle', settings.autoSyncGist);
      document.getElementById('gh-passphrase-wrap')?.classList.toggle('hidden', !gh.encrypt);
      const statusEl = document.getElementById('gh-sync-status-line');
      if (statusEl) {
        statusEl.textContent = gh.lastSyncAt
          ? `آخر مزامنة: ${Manasat.SessionTimer.formatGregorianDate(new Date(gh.lastSyncAt))} • ${Manasat.SessionTimer.formatTime(new Date(gh.lastSyncAt))}`
          : 'غير مربوط بعد';
      }
      Manasat.GitHubSync.updateSyncStatusDOM();
    }

    global.ManasatCore?.refreshPdfScopeSelect?.();
  }

  function refreshAll() {
    applyVisualSettings();
    global.ManasatCore?.refreshActivePlatform?.();
    global.ManasatCore?.renderSideShelf?.();
    global.ManasatCore?.renderQuickSwitcher?.();
    global.ManasatCore?.renderTodayPulse?.();
  }

  Manasat.UI = {
    escapeHTML,
    haptic,
    toast,
    isModalOpen,
    showModal,
    showChoiceModal,
    pushShellHistory: safePushHistory,
    replaceShellHistory,
    popShellHistorySilent,
    initHistoryGuard,
    enableSwipeBack,
    applyVisualSettings,
    populateSettingsView,
    refreshAll,
  };
})(window);
