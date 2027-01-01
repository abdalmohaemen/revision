/**
 * analytics.js — محرك استخراج الأنماط والمحفزات ومعدل المراجعة بناءً على وقت وقوع الموقف الفعلي (occurredAt)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const { CATEGORIES, TIME_PERIODS } = Manasat.Config;

  function getCategoryLabel(catId) {
    const found = CATEGORIES.find((c) => c.id === catId);
    return found ? `${found.icon} ${found.label}` : '🌿 مواضع أخرى';
  }

  function getEventIso(entry) {
    return (entry && (entry.occurredAt || entry.createdAt)) || new Date().toISOString();
  }

  function toLocalDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getPeriodForHour(hour) {
    for (const p of TIME_PERIODS) {
      if (p.start < p.end) {
        if (hour >= p.start && hour < p.end) return p;
      } else {
        if (hour >= p.start || hour < p.end) return p;
      }
    }
    return TIME_PERIODS[0];
  }

  function computeSteadfastnessDays(entries) {
    if (!entries || entries.length === 0) return 0;
    const sorted = [...entries].sort((a, b) => new Date(getEventIso(b)) - new Date(getEventIso(a)));
    const lastDate = new Date(getEventIso(sorted[0]));
    const diffMs = Date.now() - lastDate.getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  }

  function computeLongestGapDays(entries) {
    if (!entries || entries.length === 0) return 0;
    const sortedAsc = [...entries]
      .map((e) => new Date(getEventIso(e)).getTime())
      .sort((a, b) => a - b);

    let maxGap = computeSteadfastnessDays(entries);
    for (let i = 1; i < sortedAsc.length; i++) {
      const gap = Math.floor((sortedAsc[i] - sortedAsc[i - 1]) / (1000 * 60 * 60 * 24));
      if (gap > maxGap) maxGap = gap;
    }
    return maxGap;
  }

  function computeSummary(entries, sessions = [], covenants = [], allEntriesForStreak = null) {
    const total = entries.length;
    const repentedCount = entries.filter((e) => e.status === 'repented').length;
    const reviewingCount = entries.filter((e) => e.status === 'reviewing').length;
    const inProgressCount = entries.filter((e) => e.status === 'in_progress').length;
    const pendingCount = entries.filter((e) => e.status === 'pending').length;

    // معدل المراجعة: نسبة الوقفات التي دخلت دائرة المراجعة أو الإصلاح أو تمت التوبة منها
    const reviewedCount = reviewingCount + inProgressCount + repentedCount;
    const reviewRate = total > 0 ? Math.round((reviewedCount / total) * 100) : 0;
    const repentanceRate = total > 0 ? Math.round((repentedCount / total) * 100) : 0;

    const streakPool = Array.isArray(allEntriesForStreak) ? allEntriesForStreak : entries;
    const steadfastDays = computeSteadfastnessDays(streakPool);
    const longestGapDays = computeLongestGapDays(streakPool);

    // توزيع التصنيفات
    const catMap = new Map();
    entries.forEach((e) => {
      const key = e.category || 'other';
      catMap.set(key, (catMap.get(key) || 0) + 1);
    });
    const categories = Array.from(catMap.entries())
      .map(([id, count]) => ({
        id,
        label: getCategoryLabel(id),
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // خريطة المحفزات
    const trigMap = new Map();
    entries.forEach((e) => {
      (e.triggers || []).forEach((t) => {
        trigMap.set(t, (trigMap.get(t) || 0) + 1);
      });
    });
    const triggers = Array.from(trigMap.entries())
      .map(([label, count]) => ({
        label,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // توزيع فترات اليوم بناءً على وقت وقوع الموقف الفعلي (occurredAt)
    const periodMap = new Map(TIME_PERIODS.map((p) => [p.id, { ...p, count: 0 }]));
    entries.forEach((e) => {
      const h = new Date(getEventIso(e)).getHours();
      const p = getPeriodForHour(h);
      periodMap.get(p.id).count += 1;
    });
    const timePeriods = Array.from(periodMap.values()).map((p) => ({
      ...p,
      percent: total > 0 ? Math.round((p.count / total) * 100) : 0,
    }));

    // اتجاه آخر 14 يوماً بناءً على تاريخ الوقوع الفعلي
    const trend14 = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const localDay = toLocalDateKey(d);
      const count = entries.filter((e) => toLocalDateKey(new Date(getEventIso(e))) === localDay).length;
      trend14.push({
        isoDay: localDay,
        label: `${d.getDate()}/${d.getMonth() + 1}`,
        count,
      });
    }

    const totalSessionSec = (sessions || []).reduce((acc, s) => acc + Number(s.durationSec || 0), 0);
    const bestCovenantStreak = (covenants || []).reduce(
      (max, c) => Math.max(max, Number(c.streakDays || 0)),
      0
    );

    const insights = buildActionableInsights({
      total,
      reviewRate,
      reviewingCount,
      repentedCount,
      categories,
      triggers,
      timePeriods,
      steadfastDays,
    });

    return {
      total,
      repentedCount,
      reviewingCount,
      inProgressCount,
      pendingCount,
      reviewedCount,
      reviewRate,
      repentanceRate,
      steadfastDays,
      longestGapDays,
      categories,
      triggers,
      timePeriods,
      trend14,
      totalSessions: (sessions || []).length,
      totalSessionSec,
      bestCovenantStreak,
      insights,
    };
  }

  function buildActionableInsights({
    total,
    reviewRate,
    reviewingCount,
    repentedCount,
    categories,
    triggers,
    timePeriods,
    steadfastDays,
  }) {
    if (total === 0) {
      return [
        'سجلك لا يزال في بدايته الهادئة. كل خطوة محاسبة صادقة تفتح باب الوعي والتغيير العملي.',
      ];
    }

    const list = [];

    if (triggers.length > 0) {
      const topTrig = triggers[0];
      list.push(
        `أكثر محفّز متكرر في سجلك هو «${topTrig.label}» بنسبة ${topTrig.percent}% — الوقاية تبدأ بوضع خطة استباقية قبل حدوث هذا المحفّز.`
      );
    }

    const sortedPeriods = [...timePeriods].sort((a, b) => b.count - a.count);
    if (sortedPeriods[0] && sortedPeriods[0].count > 0) {
      const topP = sortedPeriods[0];
      let tip = 'رتّب نشاطاً نافعاً أو صحبة صالحة في هذه الفترة.';
      if (topP.id === 'night') {
        tip = 'جرّب ترك الهاتف خارج غرفة النوم قبل موعد نومك بـ 30 دقيقة والالتزام بذكر النوم.';
      } else if (topP.id === 'morning') {
        tip = 'بداية الصباح بورد قصير وخطة واضحة تحفظ تركيزك بقية اليوم.';
      } else if (topP.id === 'afternoon') {
        tip = 'قد يكون التعب أو الملل بعد الظهر سبباً؛ قيلولة قصيرة أو تغيير المكان يساعد كثيراً.';
      }
      list.push(`أكثر الأوقات حساسية حسب توقيت الوقوع الفعلي هي «${topP.label}» (${topP.count} مرات). ${tip}`);
    }

    if (reviewRate >= 75) {
      list.push(
        `معدل المراجعة لديك مرتفع (${reviewRate}% — ${reviewingCount} قيد المراجعة و ${repentedCount} تمت التوبة) — استمر في المتابعة العملية الهادئة.`
      );
    } else if (total >= 3) {
      list.push(
        `معدل المراجعة الحالي ${reviewRate}% — خصّص اليوم بضع دقائق لمراجعة الوقفات المعلّقة وتحويلها إلى خطوة عملية.`
      );
    }

    if (steadfastDays >= 3) {
      list.push(`ما شاء الله — مرّت ${steadfastDays} أيام متواصلة من الثبات منذ آخر موقف. احفظ هذه النعمة بالشكر والحذر الهادئ.`);
    }

    if (categories.length > 0 && list.length < 4) {
      list.push(`المجال الأكثر حاجة لمجاهدتك حالياً هو «${categories[0].label}» — اجعل له عهداً عملياً في قسم المواثيق.`);
    }

    return list;
  }

  Manasat.Analytics = {
    computeSummary,
    getCategoryLabel,
    getEventIso,
    getPeriodForHour,
  };
})(window);
