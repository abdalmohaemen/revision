/**
 * sessionTimer.js — التاريخ الهجري (مع تعديل ±2 يوم) والميلادي + مؤقت جلسة المحاسبة + إلغاء الجلسة عند الإيقاف المؤقت
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  let clockInterval = null;
  let sessionInterval = null;
  let running = false;
  let elapsedSec = 0;
  let entriesLoggedThisSession = 0;

  function getHijriOffsetDays() {
    try {
      const settings = Manasat.Storage ? Manasat.Storage.getSettings() : null;
      const offset = Number(settings?.hijriOffsetDays || 0);
      return Math.max(-2, Math.min(2, Math.trunc(offset)));
    } catch (_) {
      return 0;
    }
  }

  function formatHijriDate(date = new Date()) {
    const offset = getHijriOffsetDays();
    const adjusted = new Date(date.getTime() + offset * 24 * 60 * 60 * 1000);
    try {
      return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(adjusted);
    } catch (_) {
      try {
        return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(adjusted);
      } catch (__) {
        return '';
      }
    }
  }


  const HIJRI_MONTH_NAMES = [
    'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة',
  ];

  const GREG_MONTH_NAMES = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
  ];

  function parseDateSafe(input) {
    if (input instanceof Date) return new Date(input.getTime());
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
      const [y, m, d] = input.trim().split('-').map(Number);
      return new Date(y, m - 1, d, 12, 0, 0);
    }
    return new Date(input || Date.now());
  }

  function toAsciiDigits(str) {
    return String(str || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  }

  function getHijriMonthInfo(date = new Date()) {
    const offset = getHijriOffsetDays();
    const d = parseDateSafe(date);
    if (Number.isNaN(d.getTime())) {
      return { key: 'unknown', label: 'الشهر الحالي', monthName: '', year: '', yearNum: 0, monthNum: 1 };
    }
    const adjusted = new Date(d.getTime() + offset * 24 * 60 * 60 * 1000);
    const locales = ['ar-SA-u-ca-islamic-umalqura', 'ar-SA-u-ca-islamic'];
    for (const loc of locales) {
      try {
        const fmt = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric' });
        const parts = fmt.formatToParts(adjusted);
        const monthName = parts.find((p) => p.type === 'month')?.value || '';
        const yearAr = parts.find((p) => p.type === 'year')?.value || '';
        const numLocale = loc.replace('ar-SA', 'en');
        const numFmt = new Intl.DateTimeFormat(numLocale, { month: 'numeric', year: 'numeric' });
        const nParts = numFmt.formatToParts(adjusted);
        const mNum = Math.max(1, Math.min(12, Number(toAsciiDigits(nParts.find((p) => p.type === 'month')?.value)) || 1));
        const yNum = Number(toAsciiDigits(nParts.find((p) => p.type === 'year')?.value || yearAr)) || 0;
        const cleanMonthName = monthName || HIJRI_MONTH_NAMES[mNum - 1] || String(mNum);
        return {
          key: `${yNum}-${String(mNum).padStart(2, '0')}`,
          label: `${cleanMonthName} ${yNum} هـ`.trim(),
          monthName: cleanMonthName,
          year: `${yNum} هـ`,
          yearNum: yNum,
          monthNum: mNum,
        };
      } catch (_) {}
    }
    const y = adjusted.getFullYear();
    const m = adjusted.getMonth() + 1;
    return {
      key: `${y}-${String(m).padStart(2, '0')}`,
      label: `${GREG_MONTH_NAMES[m - 1]} ${y}`,
      monthName: GREG_MONTH_NAMES[m - 1],
      year: String(y),
      yearNum: y,
      monthNum: m,
    };
  }

  /**
   * إرجاع معلومات شهر هجري مزاح بمقدار offsetMonths (مثلاً 0 = الحالي، -1 = السابق، -12 = قبل سنة)
   */
  function getShiftedHijriMonthInfo(offsetMonths = 0) {
    const cur = getHijriMonthInfo(new Date());
    const delta = Math.trunc(Number(offsetMonths) || 0);
    if (!cur.yearNum) return cur;
    const totalMonths = cur.yearNum * 12 + (cur.monthNum - 1) + delta;
    const yearNum = Math.floor(totalMonths / 12);
    const monthNum = ((totalMonths % 12) + 12) % 12 + 1;
    const monthName = HIJRI_MONTH_NAMES[monthNum - 1] || String(monthNum);
    return {
      key: `${yearNum}-${String(monthNum).padStart(2, '0')}`,
      label: `${monthName} ${yearNum} هـ`,
      monthName,
      year: `${yearNum} هـ`,
      yearNum,
      monthNum,
    };
  }

  function getGregorianMonthInfo(date = new Date()) {
    const d = parseDateSafe(date);
    if (Number.isNaN(d.getTime())) {
      return { key: 'unknown', label: '', monthName: '', yearNum: 0, monthNum: 1 };
    }
    const yearNum = d.getFullYear();
    const monthNum = d.getMonth() + 1;
    const monthName = GREG_MONTH_NAMES[monthNum - 1] || String(monthNum);
    return {
      key: `${yearNum}-${String(monthNum).padStart(2, '0')}`,
      label: `${monthName} ${yearNum} م`,
      monthName,
      year: `${yearNum} م`,
      yearNum,
      monthNum,
    };
  }

  function formatGregorianDate(date = new Date()) {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch (_) {
      return date.toLocaleDateString('ar');
    }
  }

  function formatTime(date = new Date()) {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch (_) {
      return date.toLocaleTimeString();
    }
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(rem)}` : `${pad(mins)}:${pad(rem)}`;
  }

  function updateClockDOM() {
    const now = new Date();
    const hijriEl = document.getElementById('hijri-date-display');
    const gregEl = document.getElementById('greg-date-display');
    const timeEl = document.getElementById('live-time-display');
    const offsetBadge = document.getElementById('hijri-offset-indicator');

    if (hijriEl) hijriEl.textContent = formatHijriDate(now);
    if (gregEl) gregEl.textContent = formatGregorianDate(now);
    if (timeEl) timeEl.textContent = formatTime(now);

    const offset = getHijriOffsetDays();
    if (offsetBadge) {
      offsetBadge.textContent = offset === 0 ? '±' : offset > 0 ? `+${offset}` : `${offset}`;
      offsetBadge.classList.toggle('is-adjusted', offset !== 0);
    }

    document.querySelectorAll('[data-hijri-offset]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.hijriOffset) === offset);
    });
  }

  function updateTimerDOM() {
    const readout = document.getElementById('session-timer-text');
    const dot = document.getElementById('session-pulse-dot');
    const toggleBtn = document.getElementById('session-toggle-btn');
    const finishBtn = document.getElementById('session-finish-btn');
    const cancelBtn = document.getElementById('session-cancel-btn');

    const isPaused = !running && elapsedSec > 0;

    if (readout) readout.textContent = formatDuration(elapsedSec);
    if (dot) dot.classList.toggle('hidden', !running);
    if (toggleBtn) {
      toggleBtn.textContent = running ? 'إيقاف مؤقت' : isPaused ? 'استئناف' : 'بدء جلسة محاسبة';
    }
    if (finishBtn) {
      finishBtn.classList.toggle('hidden', elapsedSec === 0);
    }
    // يظهر زر إلغاء الجلسة فقط عند الإيقاف المؤقت لجلسة مفتوحة
    if (cancelBtn) {
      cancelBtn.classList.toggle('hidden', !isPaused);
    }
  }

  function toggleSession() {
    if (running) {
      running = false;
      clearInterval(sessionInterval);
      updateTimerDOM();
      if (Manasat.UI) Manasat.UI.toast('تم إيقاف مؤقت الجلسة مؤقتاً — يمكنك الاستئناف أو الإلغاء.', 'info', 2500);
    } else {
      const startingFresh = elapsedSec === 0;
      running = true;
      sessionInterval = setInterval(() => {
        elapsedSec += 1;
        updateTimerDOM();
      }, 1000);
      updateTimerDOM();
      if (startingFresh && Manasat.UI) {
        Manasat.UI.toast('بدأت جلسة محاسبة هادئة — خذ نفساً عميقاً وابدأ بصدق.', 'success');
      }
    }
  }

  async function finishSession() {
    if (elapsedSec === 0) return;
    running = false;
    clearInterval(sessionInterval);
    const duration = elapsedSec;
    const logged = entriesLoggedThisSession;

    await Manasat.Storage.saveSession({
      durationSec: duration,
      entriesLogged: logged,
    });

    elapsedSec = 0;
    entriesLoggedThisSession = 0;
    updateTimerDOM();

    if (Manasat.UI) {
      Manasat.UI.toast(`تم حفظ جلسة المحاسبة (${formatDuration(duration)}) بنجاح.`, 'success');
      global.ManasatCore?.refreshActivePlatform?.();
    }
  }

  async function cancelSession() {
    if (elapsedSec === 0) return;
    const confirmed = await Manasat.UI.showModal({
      title: 'إلغاء الجلسة الحالية',
      message: `هل تريد إلغاء جلسة المحاسبة الحالية (${formatDuration(elapsedSec)}) وتصفير المؤقت بدون حفظ؟`,
      confirmText: 'نعم، إلغاء الجلسة',
      cancelText: 'تراجع',
      danger: true,
    });

    if (!confirmed) return;

    running = false;
    clearInterval(sessionInterval);
    elapsedSec = 0;
    entriesLoggedThisSession = 0;
    updateTimerDOM();
    if (Manasat.UI) {
      Manasat.UI.toast('تم إلغاء الجلسة وتصفير المؤقت.', 'info');
    }
  }

  function recordEntryInSession() {
    if (running || elapsedSec > 0) {
      entriesLoggedThisSession += 1;
    }
  }

  function getElapsedSeconds() {
    return elapsedSec;
  }

  function init() {
    updateClockDOM();
    updateTimerDOM();
    clearInterval(clockInterval);
    clockInterval = setInterval(updateClockDOM, 30000);

    document.getElementById('session-toggle-btn')?.addEventListener('click', toggleSession);
    document.getElementById('session-finish-btn')?.addEventListener('click', finishSession);
    document.getElementById('session-cancel-btn')?.addEventListener('click', cancelSession);
  }

  Manasat.SessionTimer = {
    init,
    refreshClock: updateClockDOM,
    toggleSession,
    finishSession,
    cancelSession,
    recordEntryInSession,
    getElapsedSeconds,
    isRunning: () => running,
    syncDOM: () => { updateClockDOM(); updateTimerDOM(); },
    getHijriOffsetDays,
    formatHijriDate,
    getHijriMonthInfo,
    getShiftedHijriMonthInfo,
    getGregorianMonthInfo,
    parseDateSafe,
    HIJRI_MONTH_NAMES,
    GREG_MONTH_NAMES,
    formatGregorianDate,
    formatTime,
    formatDuration,
  };
})(window);
