/**
 * ui.js — واجهة النواة الموحّدة لتطبيق «مراجعة» (الإصدار 12 بعد فصل منصة الذنوب)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  let historySupported = true;
  let lastExitAttempt = 0;
  let silentPopCounter = 0;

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
     نظام التنقل الخلفي الموحّد (History API + Swipe-Back)
     ======================================================================== */
  function safePushHistory(tag) {
    if (!historySupported) return;
    try {
      global.history.pushState({ manasat: true, view: tag, ts: Date.now() }, '');
    } catch (_) {
      historySupported = false;
    }
  }

  function replaceShellHistory(tag) {
    if (!historySupported) return;
    try {
      global.history.replaceState({ manasat: true, view: tag, ts: Date.now() }, '');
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

  function initHistoryGuard() {
    try {
      global.history.replaceState({ manasatRoot: true, depth: 0 }, '');
      global.history.pushState({ manasat: true, view: 'home', depth: 1 }, '');
    } catch (_) {
      historySupported = false;
    }

    global.addEventListener('popstate', () => {
      if (silentPopCounter > 0) {
        silentPopCounter -= 1;
        return;
      }

      if (isModalOpen()) {
        document.getElementById('modal-cancel-btn')?.click();
        safePushHistory('modal');
        return;
      }

      if (global.ManasatCore && global.ManasatCore.handleBack(true)) {
        return;
      }

      const now = Date.now();
      if (now - lastExitAttempt < 2200) {
        return;
      }
      lastExitAttempt = now;
      toast('اسحب مرة أخرى للخروج من مراجعة', 'info', 2100);
      safePushHistory('home');
    });
  }

  function goBack() {
    if (isModalOpen()) {
      document.getElementById('modal-cancel-btn')?.click();
      return;
    }
    global.ManasatCore?.handleBack?.(false);
  }

  function enableSubpageSwipeBack() {
    let startX = 0;
    let startY = 0;
    let tracking = false;

    document.addEventListener(
      'touchstart',
      (e) => {
        const inSubpage = Boolean(global.ManasatCore && (global.ManasatCore.hasActiveSubpage() || global.ManasatCore.getActiveSurface() === 'day-xray'));
        if (!inSubpage || isModalOpen()) return;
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
        ? `آخر رفع شامل: ${Manasat.SessionTimer.formatGregorianDate(new Date(syncCfg.lastSyncAt))} — ${Manasat.SessionTimer.formatTime(new Date(syncCfg.lastSyncAt))}${syncCfg.lastSyncBytes > 0 ? ` (${Manasat.Storage.formatBytesKB(syncCfg.lastSyncBytes)})` : ''}`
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

  function refreshAll() {
    const settings = Manasat.Storage.getSettings();
    applyVisualSettings(settings);
    Manasat.SessionTimer.refreshClock();
    populateSettingsView();
    global.ManasatCore?.refreshActivePlatform?.();
    global.ManasatCore?.renderSideShelf?.();
    global.ManasatCore?.renderQuickSwitcher?.();
    global.ManasatCore?.renderTodayPulse?.();
  }

  Manasat.UI = {
    escapeHTML,
    haptic,
    toast,
    showModal,
    showChoiceModal,
    isModalOpen,
    initHistoryGuard,
    pushShellHistory: safePushHistory,
    replaceShellHistory,
    popShellHistorySilent,
    enableSubpageSwipeBack,
    goBack,
    applyVisualSettings,
    populateSettingsView,
    refreshAll,
  };
})(window);
