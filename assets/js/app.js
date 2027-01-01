/**
 * app.js — نقطة انطلاق النواة الموحّدة لتطبيق «المراجعة» وإدارة الإعدادات والنسخ والمزامنة (v6.0)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  function triggerFileDownload(filename, content, mime = 'application/json') {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function applyHijriOffset(offset) {
    const clamped = Math.max(-2, Math.min(2, Math.trunc(Number(offset) || 0)));
    await Manasat.Storage.updateSettings({ hijriOffsetDays: clamped });
    Manasat.SessionTimer.refreshClock();
    const prev = document.getElementById('settings-hijri-preview');
    if (prev) prev.textContent = Manasat.SessionTimer.formatHijriDate(new Date());
    Manasat.UI.toast(
      clamped === 0
        ? 'تمت إعادة التاريخ الهجري للتقويم الافتراضي.'
        : `تم ضبط التاريخ الهجري (${clamped > 0 ? `+${clamped}` : clamped} يوم).`,
      'info',
      2200
    );
  }

  function bindGlobalEvents() {
    document.getElementById('theme-toggle-btn')?.addEventListener('click', async () => {
      const cur = Manasat.Storage.getSettings().theme || 'light';
      const next = cur === 'light' ? 'dark' : cur === 'dark' ? 'amoled' : 'light';
      await Manasat.Storage.updateSettings({ theme: next });
      Manasat.UI.applyVisualSettings();
      const sel = document.getElementById('setting-theme');
      if (sel) sel.value = next;
    });

    document.getElementById('lock-now-btn')?.addEventListener('click', () => {
      if (!Manasat.Auth.isLockEnabled()) {
        Manasat.UI.toast('فعّل القفل من الإعدادات أولاً.', 'info');
        global.ManasatCore?.openSurface?.('settings');
        return;
      }
      Manasat.Auth.lockNow();
    });

    document.getElementById('setting-theme')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ theme: e.target.value });
      Manasat.UI.applyVisualSettings();
    });

    document.getElementById('setting-font-scale')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ fontScale: Number(e.target.value) || 1 });
      Manasat.UI.applyVisualSettings();
    });

    document.getElementById('setting-quick-switcher')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ showQuickSwitcher: e.target.checked });
      global.ManasatCore?.renderQuickSwitcher?.();
    });

    document.getElementById('setting-autolock')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ autoLockMinutes: Number(e.target.value) || 0 });
      Manasat.Auth.resetInactivityTimer();
    });

    document.querySelectorAll('[data-hijri-offset]').forEach((btn) => {
      btn.addEventListener('click', () => applyHijriOffset(Number(btn.dataset.hijriOffset)));
    });

    document.getElementById('setting-lock-enabled')?.addEventListener('change', async (e) => {
      if (e.target.checked) {
        if (!Manasat.Auth.hasConfiguredPassword()) {
          const pw = await Manasat.UI.showModal({
            title: 'إنشاء كلمة مرور',
            message: 'أدخل كلمة مرور (4 أحرف على الأقل) لحماية منصاتك:',
            confirmText: 'حفظ وتفعيل',
            promptPlaceholder: 'كلمة المرور...',
            promptType: 'password',
          });
          if (!pw || pw.length < 4) {
            e.target.checked = false;
            return;
          }
          await Manasat.Auth.setPassword(pw);
          Manasat.UI.toast('تم تفعيل القفل بنجاح.', 'success');
        } else {
          Manasat.Auth.enableLock();
          Manasat.UI.toast('تم تفعيل القفل.', 'success');
        }
      } else {
        Manasat.Auth.disableLock();
        Manasat.UI.toast('تم إيقاف القفل.', 'info');
      }
      Manasat.UI.populateSettingsView();
    });

    document.getElementById('change-password-btn')?.addEventListener('click', async () => {
      const pw = await Manasat.UI.showModal({
        title: 'تغيير كلمة المرور',
        message: 'أدخل كلمة المرور الجديدة (4 أحرف على الأقل):',
        confirmText: 'تحديث',
        promptPlaceholder: 'كلمة المرور الجديدة...',
        promptType: 'password',
      });
      if (!pw || pw.length < 4) return;
      await Manasat.Auth.setPassword(pw);
      Manasat.UI.toast('تم تحديث كلمة المرور بنجاح.', 'success');
      Manasat.UI.populateSettingsView();
    });

    document.getElementById('enable-biometric-btn')?.addEventListener('click', async () => {
      try {
        await Manasat.Auth.registerBiometric();
        Manasat.UI.toast('✓ تم تفعيل بصمة الهاتف بنجاح.', 'success');
        Manasat.UI.populateSettingsView();
      } catch (err) {
        Manasat.UI.toast(err.message || 'تعذّر تفعيل البصمة.', 'warning');
      }
    });

    document.getElementById('disable-biometric-btn')?.addEventListener('click', () => {
      Manasat.Auth.disableBiometric();
      Manasat.UI.toast('تم إلغاء البصمة.', 'info');
      Manasat.UI.populateSettingsView();
    });

    document.getElementById('export-pdf-btn')?.addEventListener('click', () => {
      const range = document.getElementById('pdf-range-select')?.value || 'all';
      const scope = document.getElementById('pdf-scope-select')?.value || 'all';
      const hideDetails = Boolean(document.getElementById('pdf-hide-details')?.checked);
      Manasat.PdfExport.generateReport({ range, hideDetails, scope });
    });

    const doExportBackup = async (encrypted) => {
      let pass = '';
      if (encrypted) {
        pass = await Manasat.UI.showModal({
          title: 'تشفير النسخة الاحتياطية (AES-256)',
          message: 'أدخل عبارة سرية لتشفير الملف قبل تنزيله:',
          confirmText: 'تشفير وتنزيل',
          promptPlaceholder: 'العبارة السرية...',
          promptType: 'password',
        });
        if (!pass) return;
      }
      const file = await Manasat.Storage.exportBackupJSON(pass);
      triggerFileDownload(file.filename, file.content);
      const inv = Manasat.Storage.getBackupInventorySummary();
      Manasat.UI.toast(
        `${pass ? '🔒 تم تصدير نسخة مشفّرة شاملة' : '✓ تم تصدير نسخة شاملة لكل المنصات'} (${inv.goals2027Goals} هدف • ${inv.dhunubEntries} وقفة • ${inv.shukrGratitudes + inv.shukrStories} شكر • ${inv.basiraExperiences} بصيرة)`,
        'success',
        4200
      );
    };

    document.getElementById('export-json-btn')?.addEventListener('click', () => doExportBackup(false));
    document.getElementById('export-enc-json-btn')?.addEventListener('click', () => doExportBackup(true));

    const importFileInp = document.getElementById('import-json-file');
    document.getElementById('import-json-btn')?.addEventListener('click', () => importFileInp?.click());
    importFileInp?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const rawText = await file.text();
      e.target.value = '';

      const mode = await Manasat.UI.showChoiceModal({
        title: 'استيراد نسخة احتياطية',
        message: 'كيف تريد استعادة البيانات؟',
        choices: [
          { value: 'merge', label: 'دمج ذكي مع البيانات الحالية (الأكثر أماناً)', variant: 'btn-primary' },
          { value: 'replace', label: 'استبدال كامل بالنسخة المستوردة', variant: 'btn-danger' },
          { value: 'cancel', label: 'إلغاء', variant: 'btn-secondary' },
        ],
      });
      if (!mode || mode === 'cancel') return;

      let pass = '';
      try {
        const parsed = JSON.parse(rawText);
        if (parsed && parsed.encrypted) {
          pass = await Manasat.UI.showModal({
            title: 'نسخة مشفّرة',
            message: 'أدخل العبارة السرية لفك تشفير النسخة:',
            confirmText: 'فك التشفير والاستيراد',
            promptPlaceholder: 'العبارة السرية...',
            promptType: 'password',
          });
          if (!pass) return;
        }
        await Manasat.Storage.importBackupJSON(rawText, mode, pass);
        global.ManasatCore?.reloadImportedPlugins?.();
        Manasat.UI.refreshAll();
        Manasat.UI.populateSettingsView();
        Manasat.UI.toast('✓ تمت استعادة جميع المنصات والبيانات بنجاح.', 'success', 3600);
      } catch (err) {
        Manasat.UI.toast(`تعذّر الاستيراد: ${err.message}`, 'danger', 4200);
      }
    });

    document.getElementById('gh-encrypt-toggle')?.addEventListener('change', (e) => {
      document.getElementById('gh-passphrase-wrap')?.classList.toggle('hidden', !e.target.checked);
    });

    document.getElementById('gh-autosync-toggle')?.addEventListener('change', async (e) => {
      await Manasat.Storage.updateSettings({ autoSyncGist: e.target.checked });
      Manasat.GitHubSync.updateSyncStatusDOM();
    });

    const readGhFields = () => ({
      token: document.getElementById('gh-token-input')?.value.trim() || '',
      gistId: document.getElementById('gh-gist-id-input')?.value.trim() || '',
      encrypt: Boolean(document.getElementById('gh-encrypt-toggle')?.checked),
      passphrase: document.getElementById('gh-aes-pass-input')?.value || '',
    });

    const saveGhFields = async () => {
      const f = readGhFields();
      await Manasat.GitHubSync.saveSyncConfigAsync({
        token: f.token,
        gistId: f.gistId,
        encrypt: f.encrypt,
      });
      return f;
    };

    document.getElementById('gh-save-config-btn')?.addEventListener('click', async () => {
      await saveGhFields();
      Manasat.UI.toast('تم حفظ إعدادات المزامنة.', 'success');
      Manasat.GitHubSync.updateSyncStatusDOM();
    });

    document.getElementById('gh-push-btn')?.addEventListener('click', async () => {
      const f = await saveGhFields();
      try {
        const res = await Manasat.GitHubSync.pushToGist(f.passphrase);
        const gidInp = document.getElementById('gh-gist-id-input');
        if (gidInp && res.gistId) gidInp.value = res.gistId;
        Manasat.UI.populateSettingsView();
        Manasat.UI.toast('☁️ تم رفع النسخة الشاملة إلى Secret Gist بنجاح.', 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger', 4200);
      }
    });

    document.getElementById('gh-pull-btn')?.addEventListener('click', async () => {
      const f = await saveGhFields();
      try {
        await Manasat.GitHubSync.pullFromGist('merge', f.passphrase);
        global.ManasatCore?.reloadImportedPlugins?.();
        Manasat.UI.refreshAll();
        Manasat.UI.populateSettingsView();
        Manasat.UI.toast('☁️ تم سحب ودمج البيانات من السحابة بنجاح.', 'success');
      } catch (err) {
        Manasat.UI.toast(err.message, 'danger', 4200);
      }
    });

    document.getElementById('gh-disconnect-btn')?.addEventListener('click', async () => {
      await Manasat.GitHubSync.clearSavedToken();
      await Manasat.Storage.updateSettings({ autoSyncGist: false });
      Manasat.UI.populateSettingsView();
      Manasat.UI.toast('تم فصل المزامنة السحابية.', 'info');
    });

    document.getElementById('wipe-data-btn')?.addEventListener('click', async () => {
      const ok = await Manasat.UI.showModal({
        title: 'مسح كافة البيانات نهائياً',
        message: 'سيتم حذف جميع بيانات المنصات الأربع والروابط من هذا الجهاز ولا يمكن التراجع.',
        confirmText: 'نعم، مسح الكل',
        danger: true,
      });
      if (!ok) return;
      await Manasat.Storage.wipeAllData();
      global.ManasatCore?.resetImportedRegistry?.();
      Manasat.UI.refreshAll();
      Manasat.UI.populateSettingsView();
      Manasat.UI.toast('تم مسح البيانات المحلية.', 'info');
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloaded) return;
        try {
          if (sessionStorage.getItem('al_murajaa_sw_reloaded_v14') === '1') return;
          sessionStorage.setItem('al_murajaa_sw_reloaded_v14', '1');
        } catch (_) {}
        reloaded = true;
        global.location.reload();
      });
      navigator.serviceWorker.register('./sw.js?v=14').then((reg) => {
        try { reg.update(); } catch (_) {}
      }).catch(() => {});
    }
  }

  async function bootstrap() {
    await Manasat.Storage.init();
    if (Manasat.GitHubSync) Manasat.GitHubSync.initAutoSync();

    Manasat.UI.applyVisualSettings();
    Manasat.SessionTimer.init();
    bindGlobalEvents();
    Manasat.UI.initHistoryGuard();
    Manasat.UI.enableSwipeBack();

    let started = false;
    Manasat.Auth.init(() => {
      if (!started) {
        started = true;
        if (global.ManasatCore) global.ManasatCore.init();
      } else {
        Manasat.UI.refreshAll();
      }
    });

    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
