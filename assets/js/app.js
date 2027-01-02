/**
 * app.js — نقطة التشغيل والربط لنواة «مراجعة» (الإصدار 12 بعد فصل منصة الذنوب)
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
    // زر "+ وقفة جديدة" في الشريط العلوي (يظهر في منصة الذنوب فقط)
    document.getElementById('new-entry-btn')?.addEventListener('click', () => {
      global.ManasatCore?.sendIntent?.('dhunub', 'open-new-entry', {});
    });

    document.getElementById('lock-now-btn')?.addEventListener('click', () => Manasat.Auth.lockNow());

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
      global.ManasatCore?.flushActiveDrafts?.();
      const file = await Manasat.Storage.exportBackupJSON('');
      triggerFileDownload(file.filename, file.content);
      const inv = file.inventory;
      Manasat.UI.toast(
        `✓ تم تصدير النسخة الشاملة (${file.sizeKB}) — ${inv.dhunubEntries} وقفة • ${inv.goals2027Goals} هدف • ${inv.goals2027Logs} يومية • ${inv.shukrGratitudes + inv.shukrStories} شكر • ${inv.basiraExperiences} بصيرة`,
        'success',
        4600
      );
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
        await global.ManasatCore.applyInteractiveBackupRestore(text, `الملف «${file.name}»`);
      } catch (err) {
        Manasat.UI.toast(err.message || 'تعذّر قراءة ملف النسخة الاحتياطية.', 'danger');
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
      const token = document.getElementById('gh-token-input').value.trim();
      const gistId = document.getElementById('gh-gist-id-input').value.trim();
      const passphrase = document.getElementById('gh-aes-pass-input').value;
      const encrypt = document.getElementById('setting-aes-sync').checked;
      try {
        const res = await Manasat.GitHubSync.pushToGist({ token, gistId, encrypt, passphrase });
        document.getElementById('gh-gist-id-input').value = res.gistId;
        Manasat.UI.refreshAll();
        Manasat.UI.toast(
          `✓ تم الرفع السحابي الشامل بنجاح — الحجم المؤكّد: ${res.sizeKB}${res.encrypted ? ' (مشفّر 🔐)' : ''}`,
          'success',
          4800
        );
      } catch (err) {
        Manasat.UI.toast(err.message === 'NEED_PASSPHRASE' ? 'أدخل عبارة التشفير أولاً.' : err.message, 'danger');
      }
    });

    document.getElementById('gh-pull-btn')?.addEventListener('click', async () => {
      const token = document.getElementById('gh-token-input').value.trim();
      const gistId = document.getElementById('gh-gist-id-input').value.trim();
      if (token || gistId) {
        await Manasat.GitHubSync.saveSyncConfigAsync({ token, gistId });
      }
      await global.ManasatCore?.runCloudRestoreInteractive?.();
    });

    document.getElementById('export-pdf-btn')?.addEventListener('click', () => {
      const range = document.getElementById('pdf-range-select')?.value || 'all';
      const scope = document.getElementById('pdf-scope-select')?.value || 'all';
      const hideDetails = Boolean(document.getElementById('setting-pdf-hide-details')?.checked);
      if (global.ManasatCore?.openPdfStudio) {
        global.ManasatCore.openPdfStudio({ range, scope, mode: hideDetails ? 'summary' : 'full' });
      } else {
        Manasat.PdfExport.generateReport({ range, hideDetails, scope });
      }
    });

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
      const hWrap = document.querySelector('.hijri-wrap');
      if (hijriPop && hWrap && !hWrap.contains(ev.target)) {
        hijriPop.classList.add('hidden');
      }
    });

    document.getElementById('wipe-all-btn')?.addEventListener('click', async () => {
      const confirmPhrase = await Manasat.UI.showModal({
        title: 'مسح كافة البيانات نهائياً',
        message: 'سيتم حذف جميع بيانات المنصات والإعدادات من هذا الجهاز. اكتب كلمة «مسح» للتأكيد:',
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
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      try {
        if (sessionStorage.getItem('murajaa_sw_reloaded_v127') === '1') return;
        sessionStorage.setItem('murajaa_sw_reloaded_v127', '1');
      } catch (_) {}
      reloaded = true;
      global.location.reload();
    });
    navigator.serviceWorker.register('./sw.js?v=12s').then((reg) => {
      try { reg.update(); } catch (_) {}
    }).catch(() => {});
  }

  async function bootstrap() {
    await Manasat.Storage.init();
    await Manasat.GitHubSync.loadSyncConfigAsync();
    registerServiceWorker();
    Manasat.UI.applyVisualSettings(Manasat.Storage.getSettings());
    Manasat.UI.initHistoryGuard();
    Manasat.UI.enableSubpageSwipeBack();
    Manasat.SessionTimer.init();
    bindGlobalEvents();
    global.ManasatCore?.init();
    Manasat.GitHubSync.initAutoSync();

    let hasCompletedInitialUnlock = false;
    Manasat.Auth.init(() => {
      if (!hasCompletedInitialUnlock) {
        hasCompletedInitialUnlock = true;
        Manasat.UI.refreshAll();
        global.ManasatCore?.renderSideShelf();
      } else {
        // فك القفل أثناء نفس الجلسة: نحدّث الشريط والمظهر فقط بدون إعادة تركيب المنصة النشطة أو فقدان ما تكتبه
        Manasat.UI.applyVisualSettings(Manasat.Storage.getSettings());
        Manasat.SessionTimer.refreshClock();
        global.ManasatCore?.renderSideShelf?.();
        global.ManasatCore?.renderQuickSwitcher?.();
        global.ManasatCore?.renderTodayPulse?.();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
