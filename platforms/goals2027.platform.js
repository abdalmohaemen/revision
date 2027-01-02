/**
 * goals2027.platform.js — «منصة أهداف 2027» (v1.7.0)
 * - واجهة فائقة النظافة: الأهداف في أعلى الشاشة مباشرةً + السؤال اليومي التفاعلي + «☑️ مهمات اليوم»
 * - إدخال يدوي سريع للوقت (بلا أي مؤقتات/جلسات تركيز مشتّتة)
 * - أهداف فرعية احترافية داخل كل هدف رئيسي بمدى زمني حتى 60 ساعة مع محرر كامل وشريط تقدم لكل هدف فرعي
 * - تعديل كامل على أي يومية مسجّلة (التاريخ، النوع، الهدف/الهدف الفرعي، الساعات والدقائق، الهاشتاجات، والملاحظة)
 * - تقرير PDF ملون شامل يضم كل الأهداف والخطط والأهداف الفرعية ومهمات اليوم وكامل اليوميات
 */
(function (root) {
  'use strict';

  const TARGET_YEAR = 2027;
  const MAX_SUBGOAL_HOURS = 60;
  const MAX_LOG_HOURS = 16;

  const PILLARS = [
    { id: 'learning', label: 'التعلّم واللغات', icon: '📚' },
    { id: 'career', label: 'العمل والمهنة', icon: '💼' },
    { id: 'projects', label: 'مشاريع شخصية', icon: '🛠️' },
    { id: 'health', label: 'الصحة واللياقة', icon: '🏋️' },
    { id: 'spirit', label: 'النفس والسكينة', icon: '🌿' },
    { id: 'finance', label: 'المال والاستقلال', icon: '💎' },
  ];

  const QUARTERS = [
    { id: 'YEAR', label: 'طوال 2027' },
    { id: 'Q1', label: 'الربع 1 (يناير–مارس)' },
    { id: 'Q2', label: 'الربع 2 (أبريل–يونيو)' },
    { id: 'Q3', label: 'الربع 3 (يوليو–سبتمبر)' },
    { id: 'Q4', label: 'الربع 4 (أكتوبر–ديسمبر)' },
  ];

  const WASTE_PRESETS = [
    'فيسبوك',
    'تصفح عشوائي',
    'يوتيوب بلا هدف',
    'تسويف وتأجيل',
    'سهر بلا فائدة',
    'تشتّت ومقاطعات',
    'محادثات فارغة',
  ];

  const DEFAULT_HASHTAGS = {
    work: ['ألماني', 'مذاكرة', 'شغل', 'مشروع', 'قراءة', 'تمرين'],
    waste: ['فيسبوك', 'يوتيوب', 'تصفح', 'تسويف', 'سهر', 'ريلز'],
    note: ['إنجاز جانبي', 'راحة', 'مشوار', 'عائلة', 'فكرة'],
  };

  const DURATION_PRESETS = [
    { min: 15, label: '15 د' },
    { min: 30, label: '30 د' },
    { min: 45, label: '45 د' },
    { min: 60, label: '1 س' },
    { min: 90, label: '1.5 س' },
    { min: 120, label: '2 س' },
    { min: 180, label: '3 س' },
  ];

  const SUBGOAL_HOUR_PRESETS = [
    { h: 1, label: '1 س' },
    { h: 3, label: '3 س' },
    { h: 5, label: '5 س' },
    { h: 10, label: '10 س' },
    { h: 20, label: '20 س' },
    { h: 40, label: '40 س' },
    { h: 60, label: '60 س' },
  ];

  const DAILY_TARGETS = [30, 60, 90, 120, 180];

  const DEFAULT_DATA = {
    dailyTargetMinutes: 90,
    soundEnabled: true,
    goals: [],
    logs: [],
    todayTasks: [],
    dayCloseouts: {},
    savedHashtags: { work: [], waste: [], note: [] },
  };

  function getPillarObj(id) {
    return PILLARS.find((p) => p.id === id) || PILLARS[0];
  }

  function getQuarterLabel(id) {
    const q = QUARTERS.find((x) => x.id === id);
    return q ? q.label : 'طوال 2027';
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

  function shiftYMD(core, ymd, deltaDays) {
    const d = parseDate(core, ymd);
    d.setDate(d.getDate() + deltaDays);
    return core.time.toLocalYMD(d);
  }

  function formatMinutes(totalMin) {
    const m = Math.max(0, Math.round(Number(totalMin || 0)));
    if (m === 0) return '0 د';
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h === 0) return `${rem} د`;
    if (rem === 0) return `${h} س`;
    return `${h} س ${rem} د`;
  }

  function splitHoursMinutes(totalMin) {
    const m = Math.max(0, Math.round(Number(totalMin || 0)));
    return { hours: Math.floor(m / 60), minutes: m % 60 };
  }

  function combineHoursMinutes(h, m, maxHours = MAX_SUBGOAL_HOURS) {
    const hrs = Math.max(0, Math.min(maxHours, Number(h || 0)));
    const mins = Math.max(0, Math.min(59, Number(m || 0)));
    return Math.min(maxHours * 60, Math.round(hrs * 60 + mins));
  }

  function getYear2027Metrics() {
    const now = new Date();
    const start = new Date(TARGET_YEAR, 0, 1, 0, 0, 0);
    const end = new Date(TARGET_YEAR, 11, 31, 23, 59, 59);
    const totalDays = 365;
    if (now < start) return { dayOfYear: 0, daysLeft: totalDays, elapsedPct: 0, totalDays };
    if (now > end) return { dayOfYear: totalDays, daysLeft: 0, elapsedPct: 100, totalDays };
    const dayOfYear = Math.min(totalDays, Math.max(1, Math.floor((now - start) / 86400000) + 1));
    const daysLeft = Math.max(0, totalDays - dayOfYear);
    const elapsedPct = Math.round((dayOfYear / totalDays) * 100);
    return { dayOfYear, daysLeft, elapsedPct, totalDays };
  }

  function extractInlineTags(core, text) {
    const found = [];
    const str = String(text || '');
    const bracketRx = /#\[([^\]]+)\]/g;
    let m;
    while ((m = bracketRx.exec(str)) !== null) {
      const c = core.hashtags.cleanTagLabel(m[1]);
      if (c) found.push(c);
    }
    const stripped = str.replace(bracketRx, ' ');
    const simpleRx = /#([\u0600-\u06FF\w_]+)/g;
    while ((m = simpleRx.exec(stripped)) !== null) {
      const c = core.hashtags.cleanTagLabel(m[1].replace(/_/g, ' '));
      if (c) found.push(c);
    }
    return core.hashtags.deduplicateTags(found);
  }

  function loadData(core) {
    const raw = core.storage.get(DEFAULT_DATA);
    const sh = raw.savedHashtags && typeof raw.savedHashtags === 'object' ? raw.savedHashtags : {};
    return {
      dailyTargetMinutes: Number(raw.dailyTargetMinutes || 90),
      soundEnabled: raw.soundEnabled !== false,
      goals: Array.isArray(raw.goals) ? raw.goals : [],
      logs: Array.isArray(raw.logs) ? raw.logs : [],
      todayTasks: Array.isArray(raw.todayTasks) ? raw.todayTasks : [],
      dayCloseouts: raw.dayCloseouts && typeof raw.dayCloseouts === 'object' ? raw.dayCloseouts : {},
      savedHashtags: {
        work: Array.isArray(sh.work) ? sh.work : [],
        waste: Array.isArray(sh.waste) ? sh.waste : [],
        note: Array.isArray(sh.note) ? sh.note : [],
      },
    };
  }

  function getSuggestedTagsForKind(core, data, kind, exclude = []) {
    const k = kind === 'waste' ? 'waste' : kind === 'note' ? 'note' : 'work';
    const counts = new Map();
    (data.logs || []).forEach((l) => {
      if (l.kind !== k) return;
      (l.hashtags || []).forEach((t) => {
        const clean = core.hashtags.cleanTagLabel(t);
        if (!clean) return;
        const key = core.hashtags.normalizeArabic(clean);
        if (!counts.has(key)) counts.set(key, { label: clean, score: 0 });
        counts.get(key).score += 2;
      });
    });

    (data.savedHashtags[k] || []).forEach((t) => {
      const clean = core.hashtags.cleanTagLabel(t);
      const key = core.hashtags.normalizeArabic(clean);
      if (clean && !counts.has(key)) counts.set(key, { label: clean, score: 1 });
    });

    (DEFAULT_HASHTAGS[k] || []).forEach((t) => {
      const key = core.hashtags.normalizeArabic(t);
      if (!counts.has(key)) counts.set(key, { label: t, score: 0 });
    });

    const exSet = new Set((exclude || []).map((x) => core.hashtags.normalizeArabic(x)));
    return Array.from(counts.entries())
      .filter(([key]) => !exSet.has(key))
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, 10)
      .map(([, v]) => v.label);
  }

  function computeGoalStats(goal, logs) {
    const tasks = Array.isArray(goal.tasks) ? goal.tasks : [];
    const doneTasks = tasks.filter((t) => t.done).length;
    const goalLogs = (logs || []).filter((l) => l.kind === 'work' && l.goalId === goal.id);
    const loggedMinutes = goalLogs.reduce((sum, l) => sum + Number(l.minutes || 0), 0);
    const totalEstMinutes = tasks.reduce((sum, t) => sum + Number(t.estMinutes || 0), 0);

    let progress = 0;
    const targetMin = Number(goal.targetHours || 0) * 60;
    if (goal.status === 'completed') {
      progress = 100;
    } else if (tasks.length > 0) {
      if (doneTasks === tasks.length) {
        if (targetMin > 0 && loggedMinutes < targetMin) {
          progress = Math.min(99, Math.max(1, Math.round((loggedMinutes / targetMin) * 100)));
        } else {
          progress = 99;
        }
      } else {
        progress = Math.round((doneTasks / tasks.length) * 100);
      }
    } else if (targetMin > 0) {
      progress = Math.min(99, Math.round((loggedMinutes / targetMin) * 100));
    }

    const lastWorkLog = [...goalLogs].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    return {
      tasksCount: tasks.length,
      doneTasks,
      loggedMinutes,
      totalEstMinutes,
      progress,
      lastActiveDate: lastWorkLog ? lastWorkLog.date : null,
      sessionsCount: goalLogs.length,
    };
  }

  function computeTaskMinutes(goalId, taskId, logs) {
    return (logs || [])
      .filter((l) => l.kind === 'work' && l.goalId === goalId && l.taskId === taskId)
      .reduce((s, l) => s + Number(l.minutes || 0), 0);
  }

  function computeDayStats(ymd, data) {
    const dayLogs = (data.logs || []).filter((l) => l.date === ymd);
    const workMin = dayLogs.filter((l) => l.kind === 'work').reduce((s, l) => s + Number(l.minutes || 0), 0);
    const wasteMin = dayLogs.filter((l) => l.kind === 'waste').reduce((s, l) => s + Number(l.minutes || 0), 0);
    const notesCount = dayLogs.filter((l) => l.kind === 'note').length;
    const target = Math.max(15, Number(data.dailyTargetMinutes || 90));

    const targetRatio = Math.min(1, workMin / target);
    const totalTime = workMin + wasteMin;
    const purityRatio = totalTime > 0 ? workMin / totalTime : 0;
    const score = totalTime === 0 && notesCount === 0
      ? 0
      : Math.min(100, Math.round(targetRatio * 75 + purityRatio * 25));

    const won = workMin >= target && workMin >= wasteMin;
    return {
      logs: dayLogs,
      workMin,
      wasteMin,
      notesCount,
      target,
      score,
      won,
      purityPct: totalTime > 0 ? Math.round((workMin / totalTime) * 100) : 0,
      closeout: data.dayCloseouts[ymd] || null,
    };
  }

  function computeMomentumStreak(core, data) {
    const todayYMD = core.time.toLocalYMD();
    let streak = 0;
    let cursor = todayYMD;
    if (computeDayStats(cursor, data).workMin === 0) {
      cursor = shiftYMD(core, cursor, -1);
    }
    for (let i = 0; i < 400; i++) {
      const ds = computeDayStats(cursor, data);
      if (ds.workMin > 0 && ds.workMin >= ds.wasteMin) {
        streak += 1;
        cursor = shiftYMD(core, cursor, -1);
      } else {
        break;
      }
    }
    return streak;
  }

  function computeOverall2027Progress(data) {
    const activeOrDone = (data.goals || []).filter((g) => g.status !== 'paused');
    if (activeOrDone.length === 0) return 0;
    const sum = activeOrDone.reduce((acc, g) => acc + computeGoalStats(g, data.logs).progress, 0);
    return Math.round(sum / activeOrDone.length);
  }

  // حالة الواجهة الداخلية أثناء التركيب
  let _host = null;
  let _core = null;
  let _data = null;
  let _activeTab = 'today'; // 'today' | 'goals' | 'diary' | 'tracking'

  // فلاتر تبويب الأهداف
  let _goalsFiltersOpen = false;
  let _goalFilter = 'active';
  let _goalPillarFilter = 'all';

  // حالة «☑️ مهمات اليوم» (بديل مؤقت التركيز على شاشة اليوم)
  let _todayTaskGoalId = '';
  let _todayTaskStar = false;
  let _todayTaskOptsOpen = false;
  let _editingTodayTaskId = null;
  let _subgoalQuickMetaOpen = false;

  // حالة نافذة «+ تسجيل» السريعة للعمل والإنجاز (Quick Work Sheet)
  let _qwOpen = false;
  let _qwMode = 'goal'; // 'goal' | 'free'
  let _qwGoalId = '';
  let _qwTaskId = '';
  let _qwHours = 0;
  let _qwMins = 30;
  let _qwFreeTitle = '';
  let _qwNote = '';
  let _qwTags = [];
  let _qwMarkDone = false;

  // ========================================================================
  // محرّك الصوتيات الاحترافي (Web Audio API — Studio Warm Harmonics) والاحتفالات
  // ========================================================================
  let _audioCtx = null;
  let _fxRafId = null;
  let _miniBannerTimer = null;

  function getAudioCtx() {
    if (_data && _data.soundEnabled === false) return null;
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      if (!_audioCtx) _audioCtx = new AC();
      if (_audioCtx.state === 'suspended') _audioCtx.resume().catch(() => {});
      return _audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playStudioTone(ctx, freq, startOffset, duration, peakGain = 0.12, type = 'sine', filterFreq = 3200) {
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const oscHarm = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    oscHarm.type = 'triangle';
    oscHarm.frequency.setValueAtTime(freq * 2, t0);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    harmGain.gain.setValueAtTime(0.0001, t0);
    harmGain.gain.linearRampToValueAtTime(peakGain * 0.18, t0 + 0.01);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration * 0.65);

    osc.connect(filter);
    oscHarm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t0);
    oscHarm.start(t0);
    osc.stop(t0 + duration + 0.03);
    oscHarm.stop(t0 + duration + 0.03);
  }

  function playSoundTick() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    playStudioTone(ctx, 680, 0, 0.09, 0.08, 'sine', 2600);
    playStudioTone(ctx, 920, 0.03, 0.11, 0.06, 'sine', 3000);
  }

  function playSoundSoftSave() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    playStudioTone(ctx, 587.33, 0, 0.18, 0.08, 'sine', 2400);
    playStudioTone(ctx, 880.0, 0.07, 0.24, 0.07, 'sine', 2800);
  }

  function playSoundSmallCelebration() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    // Warm ascending Cmaj9 kalimba/chime arpeggio
    const notes = [
      { f: 523.25, t: 0.0, d: 0.36, g: 0.11 },   // C5
      { f: 659.25, t: 0.075, d: 0.38, g: 0.11 }, // E5
      { f: 783.99, t: 0.15, d: 0.44, g: 0.12 },  // G5
      { f: 1046.5, t: 0.23, d: 0.62, g: 0.13 },  // C6 sparkle
    ];
    notes.forEach((n) => playStudioTone(ctx, n.f, n.t, n.d, n.g, 'sine', 3400));
  }

  function playSoundBigCelebration() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    // Cinematic warm pad foundation (C4 + G4 + E5)
    playStudioTone(ctx, 261.63, 0.0, 1.85, 0.07, 'triangle', 1400);
    playStudioTone(ctx, 392.0, 0.04, 1.8, 0.06, 'triangle', 1600);
    // Ascending triumphant bell fanfare
    const fanfare = [
      { f: 523.25, t: 0.0, d: 0.42, g: 0.12 },   // C5
      { f: 659.25, t: 0.09, d: 0.42, g: 0.12 },  // E5
      { f: 783.99, t: 0.18, d: 0.46, g: 0.13 },  // G5
      { f: 987.77, t: 0.28, d: 0.5, g: 0.12 },   // B5
      { f: 1046.5, t: 0.38, d: 0.9, g: 0.15 },   // C6
      { f: 1318.5, t: 0.52, d: 0.95, g: 0.11 },  // E6
      { f: 1567.98, t: 0.64, d: 1.25, g: 0.10 }, // G6 shimmer
    ];
    fanfare.forEach((n) => playStudioTone(ctx, n.f, n.t, n.d, n.g, 'sine', 4200));
  }

  function clearFxVisuals() {
    if (_fxRafId) {
      cancelAnimationFrame(_fxRafId);
      _fxRafId = null;
    }
    clearTimeout(_miniBannerTimer);
    document.getElementById('g27-fx-canvas')?.remove();
    document.getElementById('g27-mini-celebrate')?.remove();
    document.getElementById('g27-big-celebrate-overlay')?.remove();
  }

  function launchConfetti(mode = 'small') {
    try {
      if (_fxRafId) {
        cancelAnimationFrame(_fxRafId);
        _fxRafId = null;
      }
      document.getElementById('g27-fx-canvas')?.remove();

      const canvas = document.createElement('canvas');
      canvas.id = 'g27-fx-canvas';
      canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;';
      document.body.appendChild(canvas);

      const dpr = Math.min(2, root.devicePixelRatio || 1);
      const W = root.innerWidth || 390;
      const H = root.innerHeight || 800;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        canvas.remove();
        return;
      }
      ctx.scale(dpr, dpr);

      const palette = mode === 'big'
        ? ['#0F6B7A', '#4DC4D6', '#D4AE6A', '#F3D28B', '#3BA37C', '#FAF9F7']
        : ['#0F6B7A', '#4DC4D6', '#D4AE6A', '#3BA37C'];

      const particles = [];
      if (mode === 'small') {
        const count = 34;
        for (let i = 0; i < count; i++) {
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.35;
          const speed = 5.2 + Math.random() * 6.5;
          particles.push({
            x: W * 0.5 + (Math.random() - 0.5) * 60,
            y: H * 0.72,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2.2,
            w: 5 + Math.random() * 5,
            h: 3 + Math.random() * 4,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.22,
            color: palette[i % palette.length],
            shape: i % 3 === 0 ? 'circle' : 'rect',
            alpha: 1,
            gravity: 0.24,
            drag: 0.985,
          });
        }
      } else {
        // Dual bottom cannons + gentle top golden rain
        for (let side = 0; side < 2; side++) {
          const originX = side === 0 ? W * 0.12 : W * 0.88;
          for (let i = 0; i < 48; i++) {
            const baseAngle = side === 0 ? -Math.PI / 3 : (-2 * Math.PI) / 3;
            const angle = baseAngle + (Math.random() - 0.5) * 0.85;
            const speed = 8.5 + Math.random() * 9.5;
            particles.push({
              x: originX,
              y: H * 0.88,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 2.5,
              w: 6 + Math.random() * 6,
              h: 4 + Math.random() * 5,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 0.25,
              color: palette[i % palette.length],
              shape: i % 4 === 0 ? 'circle' : 'rect',
              alpha: 1,
              gravity: 0.22,
              drag: 0.988,
            });
          }
        }
        for (let i = 0; i < 36; i++) {
          particles.push({
            x: Math.random() * W,
            y: -15 - Math.random() * 140,
            vx: (Math.random() - 0.5) * 2.2,
            vy: 2.2 + Math.random() * 3.4,
            w: 6 + Math.random() * 5,
            h: 4 + Math.random() * 4,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.18,
            color: palette[i % palette.length],
            shape: i % 2 === 0 ? 'circle' : 'rect',
            alpha: 1,
            gravity: 0.05,
            drag: 0.995,
          });
        }
      }

      const startTime = performance.now();
      const maxDuration = mode === 'big' ? 3300 : 1650;

      const tick = (now) => {
        const elapsed = now - startTime;
        ctx.clearRect(0, 0, W, H);
        let alive = false;
        const fadeStart = maxDuration * 0.58;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.vx *= p.drag;
          p.vy = p.vy * p.drag + p.gravity;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          if (elapsed > fadeStart) {
            p.alpha = Math.max(0, 1 - (elapsed - fadeStart) / (maxDuration - fadeStart));
          }
          if (p.alpha > 0.01 && p.y < H + 40) {
            alive = true;
            ctx.save();
            ctx.globalAlpha = p.alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            if (p.shape === 'circle') {
              ctx.beginPath();
              ctx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            }
            ctx.restore();
          }
        }

        if (alive && elapsed < maxDuration) {
          _fxRafId = requestAnimationFrame(tick);
        } else {
          _fxRafId = null;
          canvas.remove();
        }
      };

      _fxRafId = requestAnimationFrame(tick);
    } catch (_) {}
  }

  function triggerSmallCelebration(title, subtitle = '') {
    playSoundSmallCelebration();
    _core?.ui?.haptic?.(22);
    launchConfetti('small');

    document.getElementById('g27-mini-celebrate')?.remove();
    clearTimeout(_miniBannerTimer);

    const esc = _core.ui.escapeHTML;
    const el = document.createElement('div');
    el.id = 'g27-mini-celebrate';
    el.className = 'g27-mini-celebrate';
    el.innerHTML = `
      <span class="g27-mc-icon" aria-hidden="true">✦</span>
      <div class="g27-mc-body">
        <strong>${esc(title)}</strong>
        ${subtitle ? `<span>${esc(subtitle)}</span>` : ''}
      </div>
    `;
    document.body.appendChild(el);
    _miniBannerTimer = setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 260);
    }, 2500);
  }

  function triggerBigCelebration(goal, stats) {
    playSoundBigCelebration();
    try {
      if (navigator.vibrate) navigator.vibrate([26, 45, 38]);
    } catch (_) {}
    launchConfetti('big');

    document.getElementById('g27-big-celebrate-overlay')?.remove();
    const esc = _core.ui.escapeHTML;
    const canShukr = Boolean(_core.intents?.canHandle?.('shukr', 'add-story'));

    const overlay = document.createElement('div');
    overlay.id = 'g27-big-celebrate-overlay';
    overlay.className = 'g27-big-cel-backdrop';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="g27-big-cel-card">
        <div class="g27-big-cel-glow" aria-hidden="true"></div>
        <div class="g27-big-cel-emblem" aria-hidden="true">🏆</div>
        <div class="g27-big-cel-kicker">إنجاز سنوي مكتمل · ${TARGET_YEAR}</div>
        <h2 class="g27-big-cel-title">${esc(goal.title)}</h2>
        <div class="g27-big-cel-stats">
          <span class="g27-big-cel-stat">⏱️ ${formatMinutes(stats.loggedMinutes)}</span>
          <span class="g27-big-cel-stat">✓ ${stats.doneTasks}/${stats.tasksCount} هدف فرعي</span>
          <span class="g27-big-cel-stat">100%</span>
        </div>
        <p class="g27-big-cel-msg">مبارك لك هذا الثبات والإنجاز — خطوة عظيمة في مسار عام ${TARGET_YEAR}.</p>
        <div class="g27-big-cel-actions">
          ${canShukr ? '<button type="button" id="g27-big-cel-shukr" class="btn btn-gold" style="width:100%;">✨ تقييد الفضل في منصة الشكر</button>' : ''}
          <button type="button" id="g27-big-cel-close" class="btn btn-primary" style="width:100%;">الحمد لله — متابعة</button>
        </div>
      </div>
    `;

    const closeBig = () => overlay.remove();
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay || ev.target.closest('#g27-big-cel-close')) {
        closeBig();
      } else if (ev.target.closest('#g27-big-cel-shukr')) {
        closeBig();
        _core.intents.send('shukr', 'add-story', {
          title: `توفيق الله في إتمام هدف ${TARGET_YEAR}: ${goal.title}`,
          body: `بحمد الله أتممت هذا الهدف بالكامل بعد ${formatMinutes(stats.loggedMinutes)} من العمل المركّز وإنجاز ${stats.doneTasks} أهداف فرعية.`,
          category: 'tawfiq',
          hashtags: ['أهداف 2027', getPillarObj(goal.pillar).label],
          sourceRef: { platformId: 'goals2027', type: 'goal', id: goal.id, label: goal.title },
        });
      }
    });

    document.body.appendChild(overlay);
  }

  /* ========================================================================
     إتمام الهدف الفرعي: إضافة وقته للهدف الرئيسي + احتفال صغير + سؤال قبل إنهاء الهدف السنوي
     ======================================================================== */
  async function finalizeSubgoalCompletion(goal, task, { skipAutoCredit = false } = {}) {
    if (!goal || !task) return;
    const now = new Date().toISOString();
    const todayYMD = _core.time.toLocalYMD();
    let creditedMin = 0;

    if (!skipAutoCredit && Number(task.estMinutes || 0) > 0) {
      const alreadyLogged = computeTaskMinutes(goal.id, task.id, _data.logs);
      const delta = Math.max(0, Number(task.estMinutes) - alreadyLogged);
      if (delta > 0) {
        const autoLogId = _core.id('l27');
        _data.logs.unshift({
          id: autoLogId,
          date: todayYMD,
          kind: 'work',
          goalId: goal.id,
          taskId: task.id,
          freeTitle: '',
          minutes: delta,
          wasteCategory: '',
          hashtags: [],
          note: `إتمام الهدف الفرعي: ${task.text}`,
          autoFromTask: true,
          createdAt: now,
        });
        task.autoLogId = autoLogId;
        creditedMin = delta;
      }
    }

    goal.updatedAt = now;
    await _core.storage.save(_data);
    render();

    if (!skipAutoCredit) {
      triggerSmallCelebration(
        'أتممت هدفاً فرعياً!',
        creditedMin > 0
          ? `+${formatMinutes(creditedMin)} أُضيفت لـ «${goal.title}»`
          : task.text
      );
    }

    // إذا كان هذا آخر هدف فرعي غير مكتمل ولم ينتهِ الهدف الرئيسي بعد -> نسأل المستخدم ولا ننهيه تلقائياً!
    const allTasks = Array.isArray(goal.tasks) ? goal.tasks : [];
    const allDone = allTasks.length > 0 && allTasks.every((t) => t.done);
    if (allDone && goal.status !== 'completed') {
      setTimeout(async () => {
        const stNow = computeGoalStats(goal, _data.logs);
        const choice = await _core.ui.choiceModal({
          title: `أتممت آخر هدف فرعي في «${goal.title}»!`,
          message: `الوقت المستثمر حتى الآن: ${formatMinutes(stNow.loggedMinutes)}${goal.targetHours ? ` من ${goal.targetHours} س` : ''}.\nهل حابب تنهي الهدف الرئيسي الآن أم لسه مستمر عليه؟`,
          choices: [
            { value: 'finish', label: '🏆 نعم، إنهاء الهدف الرئيسي الآن', variant: 'btn-primary' },
            { value: 'keep', label: 'لا، لسه مكمل عليه', variant: 'btn-secondary' },
          ],
        });
        if (choice === 'finish') {
          goal.status = 'completed';
          goal.updatedAt = new Date().toISOString();
          await _core.storage.save(_data);
          render();
          triggerBigCelebration(goal, computeGoalStats(goal, _data.logs));
        }
      }, 480);
    }
  }

  async function revertSubgoalCompletion(goal, task) {
    if (!goal || !task) return;
    if (task.autoLogId) {
      _data.logs = _data.logs.filter((l) => l.id !== task.autoLogId);
      delete task.autoLogId;
    }
    goal.updatedAt = new Date().toISOString();
    await _core.storage.save(_data);
    render();
  }

  /* ========================================================================
     نافذة «+ تسجيل» السريعة للعمل والإنجاز (Quick Work Bottom-Sheet)
     ======================================================================== */
  function openQuickWorkSheet(preset = {}) {
    const activeGoals = _data.goals.filter((g) => g.status === 'active');
    _qwOpen = true;
    _qwMode = preset.mode || (activeGoals.length > 0 ? 'goal' : 'free');
    _qwGoalId = preset.goalId || (activeGoals[0]?.id || '');
    _qwTaskId = preset.taskId || '';
    const initMin = Number(preset.minutes || 30);
    const hm = splitHoursMinutes(initMin);
    _qwHours = hm.hours;
    _qwMins = hm.minutes;
    _qwFreeTitle = preset.freeTitle || '';
    _qwNote = preset.note || '';
    _qwTags = [];
    _qwMarkDone = false;
    render();
    if (_qwMode === 'free') {
      setTimeout(() => _host?.querySelector('#g27-qw-free-title')?.focus(), 50);
    }
  }

  function closeQuickWorkSheet() {
    _qwOpen = false;
    render();
  }

  function patchQuickWorkTimeDOM() {
    if (!_host) return;
    const total = combineHoursMinutes(_qwHours, _qwMins, MAX_LOG_HOURS);
    const hInp = _host.querySelector('#g27-qw-hours');
    const mInp = _host.querySelector('#g27-qw-mins');
    if (hInp && document.activeElement !== hInp) hInp.value = String(_qwHours);
    if (mInp && document.activeElement !== mInp) mInp.value = String(_qwMins);
    _host.querySelectorAll('[data-qw-dur]').forEach((b) => {
      b.classList.toggle('selected', Number(b.dataset.qwDur) === total);
    });
  }

  function patchQuickWorkSubgoalsDOM() {
    if (!_host) return;
    const esc = _core.ui.escapeHTML;
    const wrap = _host.querySelector('#g27-qw-subgoals-wrap');
    const markWrap = _host.querySelector('#g27-qw-markdone-wrap');
    const goal = _data.goals.find((g) => g.id === _qwGoalId);
    const openTasks = goal && Array.isArray(goal.tasks) ? goal.tasks.filter((t) => !t.done) : [];

    if (wrap) {
      if (openTasks.length === 0) {
        wrap.classList.add('hidden');
        _qwTaskId = '';
      } else {
        wrap.classList.remove('hidden');
        const sel = _host.querySelector('#g27-qw-task-select');
        if (sel) {
          sel.innerHTML =
            '<option value="">عمل عام على الهدف الرئيسي (اختياري)</option>' +
            openTasks
              .map(
                (t) =>
                  `<option value="${esc(t.id)}" ${_qwTaskId === t.id ? 'selected' : ''}>○ ${esc(t.text)}${t.estMinutes ? ` (${formatMinutes(t.estMinutes)})` : ''}</option>`
              )
              .join('');
        }
      }
    }
    if (markWrap) {
      markWrap.classList.toggle('hidden', !_qwTaskId);
    }
  }

  function renderQuickWorkSheetHTML() {
    if (!_qwOpen) return '';
    const esc = _core.ui.escapeHTML;
    const activeGoals = _data.goals.filter((g) => g.status === 'active');
    if (_qwMode === 'goal' && activeGoals.length > 0 && !activeGoals.some((g) => g.id === _qwGoalId)) {
      _qwGoalId = activeGoals[0].id;
      _qwTaskId = '';
    }
    const totalMin = combineHoursMinutes(_qwHours, _qwMins, MAX_LOG_HOURS);
    const sugs = getSuggestedTagsForKind(_core, _data, 'work', _qwTags);
    const soundOn = _data.soundEnabled !== false;

    return `
      <div id="g27-qw-backdrop" class="g27-qw-backdrop" role="dialog" aria-modal="true" aria-label="تسجيل وقت عمل وإنجاز">
        <form id="g27-qw-form" class="g27-qw-sheet">
          <div class="g27-qw-handle" aria-hidden="true"></div>
          <div class="g27-panel-head" style="margin-bottom:0.85rem;">
            <div>
              <h3 class="g27-sec-title-lg" style="font-size:var(--text-base);">تسجيل عمل وإنجاز اليوم</h3>
              <span class="text-xs text-muted">يُضاف فوراً لوقت العمل اليومي وجلسات الشغل</span>
            </div>
            <div class="flex-row" style="gap:0.25rem;">
              <button type="button" id="g27-sound-toggle-btn" class="g27-icon-act" title="${soundOn ? 'إيقاف أصوات الاحتفال' : 'تفعيل أصوات الاحتفال'}">${soundOn ? '🔊' : '🔇'}</button>
              <button type="button" id="g27-qw-close" class="g27-icon-act" aria-label="إغلاق">✕</button>
            </div>
          </div>

          <div class="g27-qw-scroll">
            <!-- 1. المدة الزمنية (ضغطة سريعة أو ساعات ودقائق) -->
            <div class="field">
              <label class="text-xs">المدة الزمنية</label>
              <div class="choice-grid" style="margin-bottom:0.45rem;">
                ${DURATION_PRESETS.map((p) => `<button type="button" class="choice-pill ${totalMin === p.min ? 'selected' : ''}" data-qw-dur="${p.min}">${p.label}</button>`).join('')}
              </div>
              <div class="g27-qw-time-row">
                <div class="g27-qw-time-box">
                  <input type="number" id="g27-qw-hours" class="g27-qw-num-input g27-mono" min="0" max="${MAX_LOG_HOURS}" value="${Number(_qwHours)}" />
                  <span class="text-xs text-muted">ساعة</span>
                </div>
                <span class="text-muted g27-mono">:</span>
                <div class="g27-qw-time-box">
                  <input type="number" id="g27-qw-mins" class="g27-qw-num-input g27-mono" min="0" max="59" value="${Number(_qwMins)}" />
                  <span class="text-xs text-muted">دقيقة</span>
                </div>
              </div>
            </div>

            <!-- 2. اشتغلت على إيه؟ (من الأهداف الرئيسية/الفرعية أو كتابة حرة) -->
            <div class="field">
              <div class="flex-between" style="margin-bottom:0.35rem;">
                <label class="text-xs" style="margin:0;">اشتغلت على إيه؟</label>
                <div class="g27-seg-inline">
                  <button type="button" class="g27-seg-pill ${_qwMode === 'goal' ? 'active' : ''}" data-qw-mode="goal">من أهدافي</button>
                  <button type="button" class="g27-seg-pill ${_qwMode === 'free' ? 'active' : ''}" data-qw-mode="free">كتابة حرة</button>
                </div>
              </div>

              ${
                _qwMode === 'goal'
                  ? activeGoals.length > 0
                    ? `<div class="choice-grid">
                         ${activeGoals.map((g) => `<button type="button" class="choice-pill ${_qwGoalId === g.id ? 'selected' : ''}" data-qw-goal="${esc(g.id)}">${esc(g.title)}</button>`).join('')}
                       </div>
                       <div id="g27-qw-subgoals-wrap" class="field hidden" style="margin-top:0.5rem;">
                         <label for="g27-qw-task-select" class="text-xs">الهدف الفرعي (اختياري)</label>
                         <select id="g27-qw-task-select" class="select" style="min-height:38px;padding:0.35rem 0.65rem;font-size:var(--text-xs);"></select>
                       </div>
                       <div id="g27-qw-markdone-wrap" class="toggle-row hidden" style="padding:0.2rem 0 0;">
                         <span class="text-xs" style="font-weight:600;color:var(--status-success);">✓ تحديد هذا الهدف الفرعي كمكتمل أيضاً</span>
                         <label class="switch">
                           <input type="checkbox" id="g27-qw-markdone" ${_qwMarkDone ? 'checked' : ''} />
                           <span class="switch-slider"></span>
                         </label>
                       </div>`
                    : `<div class="g27-why-note">لا توجد أهداف نشطة بعد — يمكنك التسجيل بالكتابة الحرة أو إضافة هدف جديد.</div>`
                  : `<input type="text" id="g27-qw-free-title" class="input" value="${esc(_qwFreeTitle)}" placeholder="اكتب بحرية ما اشتغلت عليه (مثال: مذاكرة درس، قراءة، مشروع)..." autocomplete="off" />`
              }
            </div>

            <!-- 3. ملاحظة وهاشتاجات (اختياري) -->
            <div class="field">
              <input type="text" id="g27-qw-note" class="input" style="min-height:40px;" value="${esc(_qwNote)}" placeholder="ملاحظة مختصرة عن الجلسة (اختياري)..." autocomplete="off" />
            </div>

            <div class="field">
              <div class="tag-input-box" style="min-height:38px;padding:0.28rem 0.52rem;">
                <div id="qw-tags-chips" class="flex-row">${_qwTags.map((t, i) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-qw-rm-tag="${i}">×</button></span>`).join('')}</div>
                <input type="text" id="qw-tag-input" placeholder="#هاشتاج اختياري (Enter)..." autocomplete="off" />
              </div>
              <div id="qw-tags-sug" class="flex-row" style="gap:0.28rem;margin-top:0.25rem;">
                ${sugs.slice(0, 6).map((s) => `<button type="button" class="g27-tag-sug" data-qw-pick-tag="${esc(s)}">+ #${esc(s)}</button>`).join('')}
              </div>
            </div>
          </div>

          <div class="flex-row" style="margin-top:0.85rem;gap:0.5rem;">
            <button type="button" id="g27-qw-cancel" class="btn btn-secondary" style="flex:0.35;">إلغاء</button>
            <button type="submit" class="btn btn-primary" style="flex:1;">✓ تسجيل الإنجاز</button>
          </div>
        </form>
      </div>
    `;
  }

    // حالة بطاقة «أنجزت إيه النهاردة؟» التفاعلية
  let _checkinDisplay = 'minimized'; // 'open' | 'minimized'
  let _checkinStep = 'ask'; // 'ask' | 'work' | 'waste' | 'other' | 'done'
  let _ciGoalId = '';
  let _ciTaskId = '';
  let _ciDuration = 30;
  let _ciWasteCat = 'فيسبوك';
  let _ciTags = [];
  let _ciMarkDone = false;
  let _ciLastSummary = '';

  // حالة تبويب «ماذا فعلت اليوم»
  let _diaryDate = '';
  let _diaryTagFilter = '';
  let _composerKind = 'work';
  let _composerGoalId = '';
  let _composerTaskId = '';
  let _composerDuration = 45;
  let _composerWasteCat = 'فيسبوك';
  let _composerTags = [];
  let _composerMarkDone = false;

  // حالة التتبّع
  let _trackRange = '30';

  // الصفحات الفرعية المستقلة: تفاصيل الهدف | نموذج الهدف | محرر الهدف الفرعي | محرر اليومية
  let _subMode = null; // null | 'goal-detail' | 'goal-form' | 'subgoal-edit' | 'log-edit'
  let _activeGoalId = null;
  let _goalFormDraft = null;
  let _goalFormSnap = '';
  let _subgoalDraft = null; // { goalId, taskId, text, phase, estHours, estMins, notes, deadline, priority, done }
  let _logEditDraft = null; // { id, returnTo, date, kind, goalId, taskId, hours, minutes, wasteCategory, hashtags, note }
  let _planAutoSaveTimer = null;
  let _exitModalOpen = false;
  let _cleanupFns = [];

  function rememberTagsForKind(kind, tags) {
    const k = kind === 'waste' ? 'waste' : kind === 'note' ? 'note' : 'work';
    const existing = _data.savedHashtags[k] || [];
    _data.savedHashtags[k] = _core.hashtags.deduplicateTags([...tags, ...existing]).slice(0, 30);
  }

  /* ========================================================================
     شريط الموبايل السفلي والزر العائم الموحّد
     ======================================================================== */
  function syncMobileChrome() {
    if (!_core || !_data) return;
    if (_subMode) {
      _core.ui.setBottomNav(null);
      _core.ui.setFab(null);
      return;
    }
    const todayStats = computeDayStats(_core.time.toLocalYMD(), _data);
    const activeGoalsCount = _data.goals.filter((g) => g.status === 'active').length;

    _core.ui.setBottomNav(
      [
        { id: 'today', icon: '◎', label: 'اليوم', active: _activeTab === 'today' },
        { id: 'goals', icon: '△', label: 'الأهداف', badge: activeGoalsCount || '', active: _activeTab === 'goals' },
        { id: 'diary', icon: '≡', label: 'يومياتي', badge: todayStats.logs.length || '', active: _activeTab === 'diary' },
        { id: 'tracking', icon: '↗', label: 'التتبّع', active: _activeTab === 'tracking' },
      ],
      (tabId) => {
        _activeTab = tabId;
        render();
      }
    );

    _core.ui.setFab(
      _activeTab === 'goals'
        ? { icon: '+', label: 'هدف', onClick: () => openGoalForm() }
        : {
            icon: '+',
            label: 'تسجيل',
            onClick: () => openQuickWorkSheet(),
          }
    );
  }

  /* ========================================================================
     إنشاء وتعديل الهدف + تفاصيل الهدف + محرر الهدف الفرعي + محرر اليومية
     ======================================================================== */
  function blankGoalForm() {
    return {
      id: null,
      title: '',
      pillar: 'learning',
      quarter: 'YEAR',
      deadline: '2027-12-31',
      targetHours: 40,
      why: '',
      plan: '',
      pinned: true,
    };
  }

  function goalFormSnap(d) {
    return JSON.stringify({
      id: d.id || null,
      title: String(d.title || '').trim(),
      pillar: d.pillar || 'learning',
      quarter: d.quarter || 'YEAR',
      deadline: d.deadline || '',
      targetHours: Number(d.targetHours || 0),
      why: String(d.why || '').trim(),
      plan: String(d.plan || '').trim(),
      pinned: Boolean(d.pinned),
    });
  }

  function syncGoalFormInputs() {
    if (!_host || !_goalFormDraft) return;
    const q = (s) => _host.querySelector(s);
    if (q('#g27-gf-title')) _goalFormDraft.title = q('#g27-gf-title').value;
    if (q('#g27-gf-quarter')) _goalFormDraft.quarter = q('#g27-gf-quarter').value;
    if (q('#g27-gf-deadline')) _goalFormDraft.deadline = q('#g27-gf-deadline').value;
    if (q('#g27-gf-hours')) _goalFormDraft.targetHours = Number(q('#g27-gf-hours').value || 0);
    if (q('#g27-gf-why')) _goalFormDraft.why = q('#g27-gf-why').value;
    if (q('#g27-gf-plan')) _goalFormDraft.plan = q('#g27-gf-plan').value;
  }

  function isGoalFormDirty() {
    if (!_goalFormDraft) return false;
    syncGoalFormInputs();
    return goalFormSnap(_goalFormDraft) !== _goalFormSnap;
  }

  async function saveGoalForm() {
    syncGoalFormInputs();
    const title = String(_goalFormDraft.title || '').trim();
    if (!title) {
      _core.ui.toast('اكتب عنوان الهدف أولاً.', 'warning');
      _host?.querySelector('#g27-gf-title')?.focus();
      return false;
    }

    const now = new Date().toISOString();
    let savedId = _goalFormDraft.id;

    if (savedId) {
      const idx = _data.goals.findIndex((g) => g.id === savedId);
      if (idx !== -1) {
        _data.goals[idx] = {
          ..._data.goals[idx],
          title,
          pillar: _goalFormDraft.pillar,
          quarter: _goalFormDraft.quarter,
          deadline: _goalFormDraft.deadline || '',
          targetHours: Math.max(0, Number(_goalFormDraft.targetHours || 0)),
          why: String(_goalFormDraft.why || '').trim(),
          plan: String(_goalFormDraft.plan || '').trim(),
          pinned: Boolean(_goalFormDraft.pinned),
          updatedAt: now,
        };
      }
    } else {
      savedId = _core.id('g27');
      _data.goals.unshift({
        id: savedId,
        title,
        pillar: _goalFormDraft.pillar || 'learning',
        quarter: _goalFormDraft.quarter || 'YEAR',
        deadline: _goalFormDraft.deadline || '',
        targetHours: Math.max(0, Number(_goalFormDraft.targetHours || 0)),
        why: String(_goalFormDraft.why || '').trim(),
        plan: String(_goalFormDraft.plan || '').trim(),
        status: 'active',
        pinned: Boolean(_goalFormDraft.pinned),
        tasks: [],
        createdAt: now,
        updatedAt: now,
      });
    }

    await _core.storage.save(_data);
    _goalFormDraft = null;
    _activeGoalId = savedId;
    _subMode = 'goal-detail';
    render();
    _core.ui.toast('✓ تم حفظ الهدف — أضف أهدافه الفرعية وخطته التفصيلية الآن.', 'success');
    return true;
  }

  async function requestCloseGoalForm() {
    if (_exitModalOpen) return false;
    if (isGoalFormDirty()) {
      _exitModalOpen = true;
      const ch = await _core.ui.choiceModal({
        title: 'تأكيد الخروج',
        message: 'لديك تعديلات لم تُحفظ على الهدف بعد.',
        choices: [
          { value: 'save', label: '✓ حفظ الهدف', variant: 'btn-primary' },
          { value: 'discard', label: 'الخروج بدون حفظ', variant: 'btn-danger' },
          { value: 'stay', label: 'البقاء واستكمال الكتابة', variant: 'btn-secondary' },
        ],
      });
      _exitModalOpen = false;
      if (ch === 'save') return await saveGoalForm();
      if (ch === 'discard') {
        _goalFormDraft = null;
        _subMode = _activeGoalId ? 'goal-detail' : null;
        if (!_subMode) _core.nav.closeSubpage(false);
        render();
        return true;
      }
      return false;
    }
    _goalFormDraft = null;
    _subMode = _activeGoalId ? 'goal-detail' : null;
    if (!_subMode) _core.nav.closeSubpage(false);
    render();
    return true;
  }

  function openGoalForm(goalId = null) {
    const alreadyInSubpage = Boolean(_subMode);
    if (goalId) {
      const g = _data.goals.find((x) => x.id === goalId);
      if (!g) return;
      _activeGoalId = g.id;
      _goalFormDraft = {
        id: g.id,
        title: g.title || '',
        pillar: g.pillar || 'learning',
        quarter: g.quarter || 'YEAR',
        deadline: g.deadline || '',
        targetHours: Number(g.targetHours || 0),
        why: g.why || '',
        plan: g.plan || '',
        pinned: Boolean(g.pinned),
      };
    } else {
      _activeGoalId = null;
      _goalFormDraft = blankGoalForm();
    }
    _goalFormSnap = goalFormSnap(_goalFormDraft);
    _subMode = 'goal-form';
    _core.nav.setSubpageMode(true);
    if (!alreadyInSubpage) {
      _core.nav.pushSubpage(() => {
        if (_subMode === 'goal-form' && isGoalFormDirty()) {
          requestCloseGoalForm();
          return false;
        }
        _goalFormDraft = null;
        _activeGoalId = null;
        _subMode = null;
        _core.nav.setSubpageMode(false);
        render();
        return true;
      });
    }
    render();
    setTimeout(() => _host?.querySelector('#g27-gf-title')?.focus(), 50);
  }

  function flushPlanAutoSaveNow() {
    if (_planAutoSaveTimer) {
      clearTimeout(_planAutoSaveTimer);
      _planAutoSaveTimer = null;
      if (_activeGoalId && _data) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        const area = _host?.querySelector('#g27-detail-plan-input');
        if (g && area) {
          g.plan = area.value;
          g.updatedAt = new Date().toISOString();
          _core?.storage.save(_data);
        }
      }
    }
  }

  function openGoalDetail(goalId) {
    const g = _data.goals.find((x) => x.id === goalId);
    if (!g) return;
    _activeGoalId = g.id;
    _subMode = 'goal-detail';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      flushPlanAutoSaveNow();
      _activeGoalId = null;
      _subMode = null;
      _core.nav.setSubpageMode(false);
      render();
      return true;
    });
    render();
  }

  function closeGoalDetail() {
    flushPlanAutoSaveNow();
    _activeGoalId = null;
    _subMode = null;
    _core.nav.closeSubpage(false);
    render();
  }

  /* ---- محرر الهدف الفرعي الاحترافي (حتى 60 ساعة + تعديل شامل) ---- */
  function openSubgoalEditor(goalId, taskId = null) {
    const g = _data.goals.find((x) => x.id === goalId);
    if (!g) return;
    flushPlanAutoSaveNow();
    const existing = taskId ? (g.tasks || []).find((t) => t.id === taskId) : null;
    const hm = splitHoursMinutes(existing ? existing.estMinutes : 60);

    _subgoalDraft = {
      goalId: g.id,
      taskId: existing ? existing.id : null,
      text: existing ? existing.text || '' : '',
      phase: existing ? existing.phase || '' : '',
      estHours: Math.min(MAX_SUBGOAL_HOURS, hm.hours),
      estMins: hm.minutes,
      notes: existing ? existing.notes || '' : '',
      deadline: existing ? existing.deadline || '' : '',
      priority: existing ? existing.priority || 'normal' : 'normal',
      done: existing ? Boolean(existing.done) : false,
    };

    _subMode = 'subgoal-edit';
    _core.nav.setSubpageMode(true);
    _core.nav.pushSubpage(() => {
      _subgoalDraft = null;
      _subMode = 'goal-detail';
      render();
      return true;
    });
    render();
    setTimeout(() => _host?.querySelector('#g27-sg-text')?.focus(), 50);
  }

  function closeSubgoalEditor() {
    _subgoalDraft = null;
    _subMode = 'goal-detail';
    _core.nav.closeSubpage(false);
    render();
  }

  async function saveSubgoalEditor() {
    if (!_subgoalDraft || !_host) return;
    const g = _data.goals.find((x) => x.id === _subgoalDraft.goalId);
    if (!g) return;

    const text = _host.querySelector('#g27-sg-text')?.value.trim() || '';
    if (!text) {
      _core.ui.toast('اكتب عنوان الهدف الفرعي أو المهمة أولاً.', 'warning');
      _host.querySelector('#g27-sg-text')?.focus();
      return;
    }

    const phase = _host.querySelector('#g27-sg-phase')?.value.trim() || '';
    const notes = _host.querySelector('#g27-sg-notes')?.value.trim() || '';
    const deadline = _host.querySelector('#g27-sg-deadline')?.value || '';
    const estH = Number(_host.querySelector('#g27-sg-hours')?.value || 0);
    const estM = Number(_host.querySelector('#g27-sg-mins')?.value || 0);
    const estMinutes = combineHoursMinutes(estH, estM, MAX_SUBGOAL_HOURS);
    const done = Boolean(_host.querySelector('#g27-sg-done')?.checked);
    const now = new Date().toISOString();

    g.tasks = Array.isArray(g.tasks) ? g.tasks : [];
    if (_subgoalDraft.taskId) {
      const idx = g.tasks.findIndex((t) => t.id === _subgoalDraft.taskId);
      if (idx !== -1) {
        const wasDone = Boolean(g.tasks[idx].done);
        g.tasks[idx] = {
          ...g.tasks[idx],
          text,
          phase,
          estMinutes,
          notes,
          deadline,
          priority: _subgoalDraft.priority || 'normal',
          done,
          doneAt: done ? (wasDone ? g.tasks[idx].doneAt : now) : null,
          updatedAt: now,
        };
      }
    } else {
      g.tasks.push({
        id: _core.id('t27'),
        text,
        phase,
        estMinutes,
        notes,
        deadline,
        priority: _subgoalDraft.priority || 'normal',
        done,
        createdAt: now,
        doneAt: done ? now : null,
        updatedAt: now,
      });
    }

    const savedTask = _subgoalDraft.taskId
      ? g.tasks.find((t) => t.id === _subgoalDraft.taskId)
      : g.tasks[g.tasks.length - 1];
    const becameDone = Boolean(done && (!_subgoalDraft.taskId || !_subgoalDraft.done));
    const becameUndone = Boolean(!done && _subgoalDraft.taskId && _subgoalDraft.done);

    g.updatedAt = now;
    await _core.storage.save(_data);
    closeSubgoalEditor();

    if (becameDone && savedTask) {
      await finalizeSubgoalCompletion(g, savedTask);
    } else if (becameUndone && savedTask) {
      await revertSubgoalCompletion(g, savedTask);
    } else {
      _core.ui.haptic(18);
      _core.ui.toast('✓ تم حفظ الهدف الفرعي بنجاح.', 'success', 2200);
    }
  }

  /* ---- محرر اليوميات المسجّلة بالفعل (Edit Any Diary Entry) ---- */
  function openLogEditor(logId, returnTo = 'diary') {
    const log = _data.logs.find((l) => l.id === logId);
    if (!log) return;
    const hm = splitHoursMinutes(log.minutes || 0);
    const alreadyInSubpage = Boolean(_subMode);

    _logEditDraft = {
      id: log.id,
      returnTo,
      date: log.date || _core.time.toLocalYMD(),
      kind: log.kind || 'work',
      goalId: log.goalId || '',
      taskId: log.taskId || '',
      freeTitle: log.freeTitle || '',
      hours: Math.min(MAX_LOG_HOURS, hm.hours),
      minutes: hm.minutes,
      wasteCategory: log.wasteCategory || WASTE_PRESETS[0],
      hashtags: [...(log.hashtags || [])],
      note: log.note || '',
    };

    _subMode = 'log-edit';
    _core.nav.setSubpageMode(true);
    if (!alreadyInSubpage) {
      _core.nav.pushSubpage(() => {
        const ret = _logEditDraft?.returnTo || 'diary';
        _logEditDraft = null;
        _subMode = ret === 'goal-detail' && _activeGoalId ? 'goal-detail' : null;
        if (!_subMode) _core.nav.setSubpageMode(false);
        render();
        return true;
      });
    } else {
      _core.nav.pushSubpage(() => {
        _logEditDraft = null;
        _subMode = _activeGoalId ? 'goal-detail' : null;
        render();
        return true;
      });
    }
    render();
  }

  function closeLogEditor() {
    const ret = _logEditDraft?.returnTo || 'diary';
    _logEditDraft = null;
    _subMode = ret === 'goal-detail' && _activeGoalId ? 'goal-detail' : null;
    _core.nav.closeSubpage(false);
    render();
  }

  function syncLogEditInputs() {
    if (!_host || !_logEditDraft) return;
    const q = (s) => _host.querySelector(s);
    if (q('#g27-le-date') && q('#g27-le-date').value) _logEditDraft.date = q('#g27-le-date').value;
    if (q('#g27-le-goal')) _logEditDraft.goalId = q('#g27-le-goal').value;
    if (q('#g27-le-free-title')) _logEditDraft.freeTitle = q('#g27-le-free-title').value;
    if (q('#g27-le-task')) _logEditDraft.taskId = q('#g27-le-task').value;
    if (q('#g27-le-hours')) _logEditDraft.hours = Math.max(0, Math.min(MAX_LOG_HOURS, Number(q('#g27-le-hours').value || 0)));
    if (q('#g27-le-mins')) _logEditDraft.minutes = Math.max(0, Math.min(59, Number(q('#g27-le-mins').value || 0)));
    if (q('#g27-le-waste-custom') && q('#g27-le-waste-custom').value.trim()) {
      _logEditDraft.wasteCategory = q('#g27-le-waste-custom').value.trim();
    }
    if (q('#g27-le-note')) _logEditDraft.note = q('#g27-le-note').value;
  }

  async function saveLogEditor() {
    if (!_logEditDraft || !_host) return;
    syncLogEditInputs();

    const pendingTag = _host.querySelector('#le-tag-input')?.value.trim() || '';
    if (pendingTag) {
      const clean = _core.hashtags.cleanTagLabel(pendingTag);
      if (clean) _logEditDraft.hashtags = _core.hashtags.deduplicateTags([..._logEditDraft.hashtags, clean]);
    }
    const inlineTags = extractInlineTags(_core, _logEditDraft.note);
    const finalTags = _core.hashtags.deduplicateTags([..._logEditDraft.hashtags, ...inlineTags]);

    const idx = _data.logs.findIndex((l) => l.id === _logEditDraft.id);
    if (idx === -1) return;

    const totalMinutes =
      _logEditDraft.kind === 'note'
        ? 0
        : Math.max(1, combineHoursMinutes(_logEditDraft.hours, _logEditDraft.minutes, MAX_LOG_HOURS));

    if (_logEditDraft.kind === 'work' && !_logEditDraft.goalId && !String(_logEditDraft.freeTitle || '').trim() && !_logEditDraft.note.trim()) {
      _core.ui.toast('اختر هدفاً أو اكتب عنوان العمل الحر أولاً.', 'warning');
      return;
    }

    if (_logEditDraft.kind === 'note' && !_logEditDraft.note.trim() && finalTags.length === 0) {
      _core.ui.toast('اكتب نص اليومية أو أضف هاشتاج أولاً.', 'warning');
      return;
    }

    _data.logs[idx] = {
      ..._data.logs[idx],
      date: _logEditDraft.date || _core.time.toLocalYMD(),
      kind: _logEditDraft.kind,
      goalId: _logEditDraft.kind === 'work' ? _logEditDraft.goalId : '',
      taskId: _logEditDraft.kind === 'work' && _logEditDraft.goalId ? _logEditDraft.taskId : '',
      freeTitle: _logEditDraft.kind === 'work' && !_logEditDraft.goalId ? String(_logEditDraft.freeTitle || '').trim() : '',
      minutes: totalMinutes,
      wasteCategory: _logEditDraft.kind === 'waste' ? (_logEditDraft.wasteCategory || 'وقت ضائع') : '',
      hashtags: finalTags,
      note: _logEditDraft.note.trim(),
      updatedAt: new Date().toISOString(),
    };

    rememberTagsForKind(_logEditDraft.kind, finalTags);
    await _core.storage.save(_data);
    _core.ui.haptic(18);
    closeLogEditor();
    _core.ui.toast('✓ تم حفظ التعديلات على اليومية بنجاح.', 'success', 2200);
  }

  /* ========================================================================
     تحديثات جراحية (Surgical DOM Patching)
     ======================================================================== */
  function patchGoalTasksAndHeaderOnly() {
    const goal = _data.goals.find((g) => g.id === _activeGoalId);
    if (!goal || !_host) return;
    const stats = computeGoalStats(goal, _data.logs);
    const listEl = _host.querySelector('#g27-detail-tasks-list');
    const progTxt = _host.querySelector('#g27-detail-prog-text');
    const progBar = _host.querySelector('#g27-detail-prog-fill');
    const taskCountEl = _host.querySelector('#g27-detail-tasks-badge');

    const timeEl = _host.querySelector('#g27-detail-time-text');
    if (listEl) listEl.innerHTML = buildGoalTasksHTML(goal);
    if (progTxt) progTxt.textContent = `${stats.progress}%`;
    if (progBar) progBar.style.width = `${stats.progress}%`;
    if (taskCountEl) taskCountEl.textContent = `${stats.doneTasks}/${stats.tasksCount}`;
    if (timeEl) {
      timeEl.innerHTML = `${formatMinutes(stats.loggedMinutes)}${goal.targetHours ? ` <span class="g27-hero-time-sub">/ ${goal.targetHours} س</span>` : ''}`;
    }
  }

  function patchTodayTasksCardOnly() {
    if (!_host) return;
    const todayYMD = _core.time.toLocalYMD();
    const listEl = _host.querySelector('#g27-today-tasks-list');
    const badgeEl = _host.querySelector('#g27-today-tasks-badge');
    const fillEl = _host.querySelector('#g27-today-tasks-fill');
    const trackEl = _host.querySelector('#g27-today-tasks-track');
    const tasks = getTodayTasksForDate(todayYMD);
    const done = tasks.filter((t) => t.done).length;
    const pct = tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0;

    if (listEl) listEl.innerHTML = buildTodayTasksListHTML(todayYMD);
    if (badgeEl) { badgeEl.textContent = tasks.length > 0 ? `${done}/${tasks.length}` : ''; badgeEl.classList.toggle('hidden', tasks.length === 0); }
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (trackEl) trackEl.classList.toggle('hidden', tasks.length === 0);
  }

  function patchDiaryComposerTaskSelect() {
    if (!_host) return;
    const taskSel = _host.querySelector('#g27-log-task-select');
    const markWrap = _host.querySelector('#g27-log-markdone-wrap');
    const goal = _data.goals.find((g) => g.id === _composerGoalId);
    const tasks = goal && Array.isArray(goal.tasks) ? goal.tasks : [];
    const esc = _core.ui.escapeHTML;

    if (taskSel) {
      const openTasks = tasks.filter((t) => !t.done);
      const doneTasks = tasks.filter((t) => t.done);
      taskSel.innerHTML =
        '<option value="">عمل عام على الهدف</option>' +
        openTasks.map((t) => `<option value="${esc(t.id)}" ${_composerTaskId === t.id ? 'selected' : ''}>○ ${esc(t.text)}${t.phase ? ` [${esc(t.phase)}]` : ''}</option>`).join('') +
        doneTasks.map((t) => `<option value="${esc(t.id)}" ${_composerTaskId === t.id ? 'selected' : ''}>✓ ${esc(t.text)}</option>`).join('');
      if (!tasks.some((t) => t.id === _composerTaskId)) {
        _composerTaskId = '';
        taskSel.value = '';
      }
    }

    if (markWrap) {
      const chosen = tasks.find((t) => t.id === _composerTaskId);
      markWrap.classList.toggle('hidden', !chosen || chosen.done);
    }
  }

  function patchLogEditTaskSelect() {
    if (!_host || !_logEditDraft) return;
    const sel = _host.querySelector('#g27-le-task');
    if (!sel) return;
    const esc = _core.ui.escapeHTML;
    const goal = _data.goals.find((g) => g.id === _logEditDraft.goalId);
    const tasks = goal && Array.isArray(goal.tasks) ? goal.tasks : [];
    sel.innerHTML =
      '<option value="">عمل عام على الهدف</option>' +
      tasks.map((t) => `<option value="${esc(t.id)}" ${_logEditDraft.taskId === t.id ? 'selected' : ''}>${t.done ? '✓' : '○'} ${esc(t.text)}</option>`).join('');
    if (!tasks.some((t) => t.id === _logEditDraft.taskId)) {
      _logEditDraft.taskId = '';
      sel.value = '';
    }
  }

  function patchTagPickerDOM(prefix, kind, tagsArr) {
    if (!_host) return;
    const esc = _core.ui.escapeHTML;
    const chipsWrap = _host.querySelector(`#${prefix}-tags-chips`);
    const sugWrap = _host.querySelector(`#${prefix}-tags-sug`);

    if (chipsWrap) {
      chipsWrap.innerHTML = tagsArr
        .map(
          (t, idx) =>
            `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-${prefix}-rm-tag="${idx}">×</button></span>`
        )
        .join('');
    }
    if (sugWrap) {
      const sugs = getSuggestedTagsForKind(_core, _data, kind, tagsArr);
      sugWrap.innerHTML = sugs
        .map(
          (s) =>
            `<button type="button" class="g27-tag-sug" data-${prefix}-pick-tag="${esc(s)}">+ #${esc(s)}</button>`
        )
        .join('');
    }
  }

  function patchDurationPillsOnly(prefix, curMin) {
    if (!_host) return;
    _host.querySelectorAll(`[data-${prefix}-dur]`).forEach((btn) => {
      const v = Number(btn.getAttribute(`data-${prefix}-dur`));
      btn.classList.toggle('selected', v === Number(curMin));
    });
    const customInp = _host.querySelector(`#${prefix}-custom-min`);
    if (customInp && document.activeElement !== customInp) {
      customInp.value = String(curMin);
    }
  }



  /* ========================================================================
     «☑️ مهمات اليوم» (Today's Tasks) — بديل مؤقت التركيز على شاشة اليوم
     ======================================================================== */
  function getTodayTasksForDate(ymd) {
    return (_data.todayTasks || [])
      .filter((t) => t.date === ymd)
      .sort((a, b) => Number(a.done) - Number(b.done) || Number(Boolean(b.priority)) - Number(Boolean(a.priority)));
  }

  function getUnfinishedPastTodayTasks(todayYMD) {
    return (_data.todayTasks || []).filter((t) => !t.done && t.date && t.date < todayYMD);
  }

  function buildTodayTasksListHTML(todayYMD) {
    const esc = _core.ui.escapeHTML;
    const tasks = getTodayTasksForDate(todayYMD);
    if (tasks.length === 0) {
      return `<div class="g27-tt-empty"><span class="g27-empty-glyph" aria-hidden="true">✓</span><span>يومك فارغ ومنظّم — أضف أهم خطوات اليوم</span></div>`;
    }

    return tasks
      .map((t) => {
        const linkedGoal = t.goalId ? _data.goals.find((g) => g.id === t.goalId) : null;
        if (_editingTodayTaskId === t.id) {
          return `
            <form class="g27-tt-edit-row" data-g27-tt-edit-form="${esc(t.id)}">
              <input type="text" class="input" id="g27-tt-edit-input" value="${esc(t.text)}" style="min-height:36px;padding:0.3rem 0.6rem;font-size:var(--text-sm);flex:1;" />
              <button type="submit" class="btn btn-sm btn-primary">حفظ</button>
              <button type="button" class="btn btn-sm btn-ghost" id="g27-tt-edit-cancel">✕</button>
            </form>`;
        }
        return `
          <div class="g27-tt-row ${t.done ? 'done' : ''} ${t.priority ? 'is-priority' : ''}">
            <button type="button" class="g27-check" data-g27-tt-toggle="${esc(t.id)}" aria-label="إنجاز المهمة">${t.done ? '✓' : ''}</button>
            <div class="g27-tt-body">
              <div class="g27-tt-text">${t.priority ? '<span class="g27-prio-dot" title="أولوية"></span>' : ''}${esc(t.text)}</div>
              ${linkedGoal ? `<div class="g27-tt-goal-tag">${esc(linkedGoal.title)}</div>` : ''}
            </div>
            <div class="g27-row-actions">
              <button type="button" class="g27-icon-act" data-g27-tt-log="${esc(t.id)}" title="تسجيل وقتها في يومياتك">↗</button>
              <button type="button" class="g27-icon-act" data-g27-tt-edit="${esc(t.id)}" title="تعديل">✎</button>
              <button type="button" class="g27-icon-act danger" data-g27-tt-del="${esc(t.id)}" aria-label="حذف">✕</button>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderTodayTasksCard(todayYMD, activeGoals) {
    const esc = _core.ui.escapeHTML;
    const tasks = getTodayTasksForDate(todayYMD);
    const done = tasks.filter((t) => t.done).length;
    const pct = tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0;
    const pastUnfinished = getUnfinishedPastTodayTasks(todayYMD);
    const hasMetaActive = Boolean(_todayTaskStar || _todayTaskGoalId);

    return `
      <section class="g27-panel g27-today-tasks-card">
        <div class="g27-panel-head">
          <div class="flex-row" style="gap:0.45rem;">
            <h2 class="g27-sec-title">مهمات اليوم</h2>
            <span id="g27-today-tasks-badge" class="g27-count-pill g27-mono ${tasks.length === 0 ? 'hidden' : ''}">${tasks.length > 0 ? `${done}/${tasks.length}` : ''}</span>
          </div>
          ${
            pastUnfinished.length > 0
              ? `<button type="button" id="g27-tt-carryover-btn" class="g27-ghost-link" title="ترحيل المهام غير المكتملة من أيام سابقة إلى اليوم">↻ ترحيل ${pastUnfinished.length} من الأمس</button>`
              : ''
          }
        </div>

        <div id="g27-today-tasks-track" class="g27-thin-track ${tasks.length === 0 ? 'hidden' : ''}">
          <div id="g27-today-tasks-fill" class="g27-thin-fill" style="width:${pct}%;"></div>
        </div>

        <form id="g27-add-today-task-form" class="g27-tt-form">
          <div class="g27-inline-capture">
            <input type="text" id="g27-tt-input" class="g27-inline-input" placeholder="+ مهمة جديدة لليوم..." autocomplete="off" />
            <button type="button" id="g27-tt-opts-toggle" class="g27-inline-opt-btn ${_todayTaskOptsOpen || hasMetaActive ? 'active' : ''}" title="أولوية أو ربط بهدف">⋯</button>
            <button type="submit" class="g27-inline-submit">إضافة</button>
          </div>
          <div id="g27-tt-opts-drawer" class="g27-tt-opts-drawer ${_todayTaskOptsOpen ? '' : 'hidden'}">
            <button type="button" id="g27-tt-star-btn" class="g27-chip-toggle ${_todayTaskStar ? 'active' : ''}">★ أولوية</button>
            ${
              activeGoals.length > 0
                ? `<select id="g27-tt-goal-select" class="select g27-compact-select">
                     <option value="">بدون ربط بهدف</option>
                     ${activeGoals.map((g) => `<option value="${esc(g.id)}" ${_todayTaskGoalId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}
                   </select>`
                : ''
            }
          </div>
        </form>

        <div id="g27-today-tasks-list" class="g27-tt-list">${buildTodayTasksListHTML(todayYMD)}</div>
      </section>`;
  }

  /* ========================================================================
     بطاقة الهدف الاحترافية المينيمالستيك (رقم + عنوان + نسبة هادئة فقط — التفاصيل عند الضغط)
     ======================================================================== */
  function renderGoalCard(g, idx = 0) {
    const esc = _core.ui.escapeHTML;
    const st = computeGoalStats(g, _data.logs);
    const num = String(idx + 1).padStart(2, '0');
    const r = 19;
    const circ = (2 * Math.PI * r).toFixed(2);
    const offset = ((1 - Math.min(100, Math.max(0, st.progress)) / 100) * Number(circ)).toFixed(2);

    return `
      <article class="g27-goal-card ${g.status === 'completed' ? 'is-completed' : ''} ${g.pinned ? 'is-pinned' : ''}" data-g27-open-goal="${esc(g.id)}" role="button" tabindex="0">
        <div class="g27-goal-aura" aria-hidden="true"></div>
        <div class="g27-goal-top">
          <span class="g27-goal-index-pill">
            <span class="g27-goal-dot" aria-hidden="true"></span>
            <span class="g27-mono">${num}</span>
          </span>
          <div class="g27-ring-wrap" aria-label="نسبة الإنجاز ${st.progress}%">
            <svg class="g27-ring-svg" viewBox="0 0 46 46" aria-hidden="true">
              <circle class="g27-ring-track" cx="23" cy="23" r="${r}"></circle>
              <circle class="g27-ring-fill" cx="23" cy="23" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <span class="g27-ring-label g27-mono">${st.progress}%</span>
          </div>
        </div>

        <h3 class="g27-goal-title">${esc(g.title)}</h3>

        <div class="g27-goal-foot">
          <div class="g27-goal-bar-track">
            <div class="g27-goal-bar-fill" style="width:${st.progress}%;"></div>
          </div>
          <span class="g27-goal-enter-btn" aria-hidden="true">←</span>
        </div>
      </article>`;
  }

  function buildGoalTasksHTML(goal) {
    const esc = _core.ui.escapeHTML;
    const tasks = Array.isArray(goal.tasks) ? goal.tasks : [];
    if (tasks.length === 0) {
      return `<div class="g27-tt-empty">لا توجد أهداف فرعية بعد — قسّم هدفك إلى خطوات واضحة (حتى 60 ساعة لكل هدف فرعي).</div>`;
    }
    return tasks
      .map((t) => {
        const mins = computeTaskMinutes(goal.id, t.id, _data.logs);
        const est = Number(t.estMinutes || 0);
        const pct = t.done ? 100 : est > 0 ? Math.min(100, Math.round((mins / est) * 100)) : 0;
        const prioTxt =
          t.priority === 'high'
            ? '<span class="g27-meta-tag danger">أولوية قصوى</span>'
            : t.priority === 'medium'
            ? '<span class="g27-meta-tag gold">مهم</span>'
            : '';

        return `
          <div class="g27-sub-row ${t.done ? 'done' : ''}">
            <button type="button" class="g27-check" data-g27-toggle-task="${esc(t.id)}" aria-label="تبديل حالة الهدف الفرعي">${t.done ? '✓' : ''}</button>
            <div class="g27-task-body">
              <div class="g27-tt-text" style="font-weight:600;">${esc(t.text)}</div>
              ${t.notes ? `<div class="text-xs text-secondary" style="white-space:pre-line;line-height:1.55;">${esc(t.notes)}</div>` : ''}
              <div class="g27-task-meta">
                ${prioTxt}
                ${t.phase ? `<span class="g27-meta-tag">${esc(t.phase)}</span>` : ''}
                ${est > 0 ? `<span class="g27-mono">المقدّر: ${formatMinutes(est)}</span>` : ''}
                ${mins > 0 ? `<span class="g27-mono" style="color:var(--accent-primary);font-weight:700;">المُنجز: ${formatMinutes(mins)}${est > 0 ? ` (${pct}%)` : ''}</span>` : ''}
                ${t.deadline ? `<span class="g27-mono">${esc(t.deadline)}</span>` : ''}
              </div>
              ${
                est > 0
                  ? `<div class="g27-thin-track" style="margin-top:0.35rem;"><div class="g27-thin-fill" style="width:${pct}%;"></div></div>`
                  : ''
              }
            </div>
            <div class="g27-row-actions">
              <button type="button" class="g27-icon-act" data-g27-edit-task="${esc(t.id)}" title="تعديل الهدف الفرعي">✎</button>
              <button type="button" class="g27-icon-act" data-g27-log-this-task="${esc(t.id)}" title="تسجيل وقت عمل">↗</button>
              <button type="button" class="g27-icon-act danger" data-g27-del-task="${esc(t.id)}" aria-label="حذف الهدف الفرعي">✕</button>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderGoalDetailHTML() {
    const esc = _core.ui.escapeHTML;
    const goal = _data.goals.find((g) => g.id === _activeGoalId);
    if (!goal) return '';
    const pil = getPillarObj(goal.pillar);
    const st = computeGoalStats(goal, _data.logs);
    const goalLogs = _data.logs.filter((l) => l.kind === 'work' && l.goalId === goal.id).slice(0, 15);

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="g27-detail-back-btn"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <div class="flex-row" style="gap:0.4rem;">
              <h2 class="subpage-title">${esc(goal.title)}</h2>
              <span id="g27-plan-autosave" class="autosave-pill hidden">✓ حُفظت الخطة</span>
            </div>
            <span class="subpage-subtitle">${esc(pil.label)} · ${esc(getQuarterLabel(goal.quarter))}${goal.deadline ? ` · حتى ${esc(goal.deadline)}` : ''}</span>
          </div>
        </div>
        <button type="button" id="g27-detail-edit-meta" class="btn btn-sm btn-secondary">تعديل</button>
      </div>

      <div class="workspace-narrow stack" style="gap:0.85rem;">
        <div class="g27-detail-hero-card">
          <div class="g27-detail-hero-glow" aria-hidden="true"></div>
          <div class="flex-between" style="align-items:center;gap:0.75rem;position:relative;z-index:1;">
            <div>
              <div class="g27-hero-kicker">نسبة الإنجاز</div>
              <div id="g27-detail-prog-text" class="g27-hero-pct g27-mono">${st.progress}%</div>
            </div>
            <div style="text-align:left;">
              <div class="g27-hero-kicker">الوقت المستثمر</div>
              <div id="g27-detail-time-text" class="g27-hero-time g27-mono">${formatMinutes(st.loggedMinutes)}${goal.targetHours ? ` <span class="g27-hero-time-sub">/ ${goal.targetHours} س</span>` : ''}</div>
            </div>
          </div>

          <div class="g27-hero-bar-track" style="position:relative;z-index:1;">
            <div id="g27-detail-prog-fill" class="g27-hero-bar-fill" style="width:${st.progress}%;"></div>
          </div>

          <div class="flex-between" style="gap:0.5rem;flex-wrap:wrap;position:relative;z-index:1;">
            <div class="g27-hero-seg">
              <button type="button" class="g27-hero-seg-btn ${goal.status === 'active' ? 'active' : ''}" data-g27-goal-status="active">نشط</button>
              <button type="button" class="g27-hero-seg-btn ${goal.status === 'completed' ? 'active' : ''}" data-g27-goal-status="completed">مكتمل</button>
              <button type="button" class="g27-hero-seg-btn ${goal.status === 'paused' ? 'active' : ''}" data-g27-goal-status="paused">مؤجّل</button>
            </div>
            <button type="button" id="g27-detail-quick-log" class="g27-hero-action-btn">+ تسجيل عمل</button>
          </div>
        </div>

        ${
          goal.why
            ? `<div class="g27-why-note">
                 <div class="text-xs text-muted" style="margin-bottom:0.2rem;">الدافع</div>
                 <p class="text-sm" style="margin:0;line-height:1.65;">${esc(goal.why)}</p>
               </div>`
            : ''
        }

        ${(() => {
          const law = _core.intents?.query ? _core.intents.query('basira', 'matchingLaws', { text: `${goal.title} ${goal.why}` }) : null;
          if (!law) return '';
          return `<div class="g27-panel flex-between" style="padding:0.75rem 0.95rem;border-inline-start:2px solid #3A5284;">
            <div style="min-width:0;flex:1;">
              <div class="text-xs text-muted">من دستور البصيرة</div>
              <div class="text-sm" style="font-family:var(--font-serif);line-height:1.6;">«${esc(law.insight || law.title)}»</div>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" data-open-link-platform="basira" data-open-link-type="experience" data-open-link-id="${esc(law.id)}">فتح ←</button>
          </div>`;
        })()}

        <!-- الأهداف الفرعية والمهام (حتى 60 ساعة) -->
        <div class="g27-panel stack" style="gap:0.7rem;">
          <div class="g27-panel-head">
            <div class="flex-row" style="gap:0.45rem;">
              <h3 class="g27-sec-title">الأهداف الفرعية</h3>
              <span id="g27-detail-tasks-badge" class="g27-count-mono">${st.doneTasks}/${st.tasksCount}</span>
            </div>
            <button type="button" id="g27-open-new-subgoal-btn" class="g27-ghost-link">+ تفصيلي</button>
          </div>

          <form id="g27-add-task-form" class="g27-tt-form">
            <div class="g27-inline-capture">
              <input type="text" id="g27-new-task-input" class="g27-inline-input" placeholder="+ أضف هدفاً فرعياً..." autocomplete="off" />
              <button type="button" id="g27-sg-meta-toggle" class="g27-inline-opt-btn ${_subgoalQuickMetaOpen ? 'active' : ''}" title="تحديد المرحلة والوقت">⋯</button>
              <button type="submit" class="g27-inline-submit">إضافة</button>
            </div>
            <div id="g27-sg-meta-drawer" class="g27-tt-opts-drawer ${_subgoalQuickMetaOpen ? '' : 'hidden'}">
              <input type="text" id="g27-new-task-phase" class="input" style="flex:1;min-width:110px;min-height:34px;padding:0.25rem 0.55rem;font-size:var(--text-xs);" placeholder="المرحلة (اختياري)" />
              <input type="number" id="g27-new-task-est-hours" class="input" style="width:92px;min-height:34px;padding:0.25rem 0.5rem;font-size:var(--text-xs);" min="0" max="${MAX_SUBGOAL_HOURS}" step="0.5" placeholder="ساعات (0-60)" />
              <input type="number" id="g27-new-task-est-mins" class="input" style="width:76px;min-height:34px;padding:0.25rem 0.5rem;font-size:var(--text-xs);" min="0" max="59" placeholder="دقائق" />
            </div>
          </form>

          <div id="g27-detail-tasks-list" class="g27-tt-list">${buildGoalTasksHTML(goal)}</div>
        </div>

        <!-- الخطة العملية -->
        <div class="g27-panel stack" style="gap:0.55rem;">
          <div class="g27-panel-head">
            <h3 class="g27-sec-title">الخطة العملية</h3>
            <span class="text-xs text-muted">حفظ تلقائي</span>
          </div>
          <textarea id="g27-detail-plan-input" class="textarea" style="min-height:140px;background:var(--bg-surface-soft);border-color:transparent;" placeholder="اكتب خارطة طريق هذا الهدف: المراحل، المصادر، والروتين الأسبوعي...">${esc(goal.plan || '')}</textarea>
        </div>

        <!-- سجل العمل -->
        <div class="g27-panel stack" style="gap:0.55rem;">
          <div class="g27-panel-head">
            <h3 class="g27-sec-title">سجل العمل</h3>
            <span class="g27-count-mono">${st.sessionsCount}</span>
          </div>
          ${
            goalLogs.length > 0
              ? `<div class="g27-tt-list">
                   ${goalLogs
                     .map((l) => {
                       const tObj = (goal.tasks || []).find((x) => x.id === l.taskId);
                       const tagsLine = (l.hashtags || []).map((tg) => `#${esc(tg)}`).join(' ');
                       return `
                         <div class="g27-mini-log-row">
                           <div style="min-width:0;flex:1;">
                             <div class="text-sm" style="font-weight:600;">${tObj ? esc(tObj.text) : 'عمل على الهدف'}</div>
                             ${l.note ? `<div class="text-xs text-secondary">${esc(l.note)}</div>` : ''}
                             ${tagsLine ? `<div class="text-xs" style="color:var(--accent-primary);margin-top:2px;">${tagsLine}</div>` : ''}
                           </div>
                           <div class="flex-row" style="gap:0.35rem;flex-shrink:0;">
                             <div style="text-align:left;">
                               <div class="g27-mono" style="font-size:var(--text-xs);font-weight:700;color:var(--accent-primary);">${formatMinutes(l.minutes)}</div>
                               <div class="text-xs text-muted g27-mono">${esc(l.date)}</div>
                             </div>
                             <button type="button" class="g27-icon-act" data-g27-edit-log-from-goal="${esc(l.id)}" title="تعديل هذه اليومية">✎</button>
                           </div>
                         </div>`;
                     })
                     .join('')}
                 </div>`
              : '<div class="g27-tt-empty">لم تُسجّل ساعات عمل على هذا الهدف بعد.</div>'
          }
        </div>

        ${(() => {
          const canShukr = _core.intents?.canHandle?.('shukr', 'add-story');
          const canBasira = _core.intents?.canHandle?.('basira', 'distill-experience');
          const links = _core.links?.forItem ? _core.links.forItem(goal.id) : [];
          if (!canShukr && !canBasira && !links.length) return '';
          return `
            <div class="synapse-actions-bar">
              ${canShukr ? `<button type="button" class="btn btn-sm btn-secondary" id="g27-detail-send-shukr">تقييد تقدّمه في الشكر ←</button>` : ''}
              ${canBasira ? `<button type="button" class="btn btn-sm btn-secondary" id="g27-detail-send-basira">استخلاص درس في البصيرة ←</button>` : ''}
              ${links.map((lk) => `<button type="button" class="backlink-chip" data-open-link-platform="${esc(lk.platformId)}" data-open-link-type="${esc(lk.type)}" data-open-link-id="${esc(lk.id)}">${esc(lk.label || lk.platformName)} ←</button>`).join('')}
            </div>`;
        })()}

        <div class="flex-between" style="padding:0.2rem 0 0.75rem;">
          <button type="button" id="g27-detail-pin-btn" class="btn btn-sm btn-ghost">${goal.pinned ? 'مثبّت في الأعلى ✓' : 'تثبيت في الأعلى'}</button>
          <button type="button" id="g27-detail-delete-btn" class="btn btn-sm btn-ghost" style="color:var(--status-danger);">حذف الهدف</button>
        </div>
      </div>
    `;
  }

  function renderSubgoalEditorHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _subgoalDraft;
    if (!d) return '';
    const goal = _data.goals.find((g) => g.id === d.goalId);
    const loggedMins = d.taskId ? computeTaskMinutes(d.goalId, d.taskId, _data.logs) : 0;

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="g27-sg-back"><span>→</span><span>رجوع للهدف</span></button>
          <div style="min-width:0;">
            <h2 class="subpage-title">${d.taskId ? 'تعديل الهدف الفرعي' : 'إضافة هدف فرعي تفصيلي'}</h2>
            <span class="subpage-subtitle">ضمن هدف: ${esc(goal?.title || '')}</span>
          </div>
        </div>
        <button type="button" id="g27-sg-top-save" class="btn btn-sm btn-primary">حفظ</button>
      </div>

      <form id="g27-subgoal-editor-form" class="workspace-narrow stack">
        <div class="section-card">
          <div class="field">
            <label for="g27-sg-text">عنوان الهدف الفرعي / المهمة *</label>
            <input type="text" id="g27-sg-text" class="input" value="${esc(d.text)}" placeholder="مثال: إنهاء كورس قواعد B1 كاملاً مع تلخيص كل درس..." />
          </div>

          <div class="grid grid-2">
            <div class="field">
              <label for="g27-sg-phase">المرحلة (اختياري)</label>
              <input type="text" id="g27-sg-phase" class="input" value="${esc(d.phase)}" placeholder="مثال: الأساس، التطبيق، المراجعة" />
            </div>
            <div class="field">
              <label for="g27-sg-deadline">تاريخ مستهدف (اختياري)</label>
              <input type="date" id="g27-sg-deadline" class="input" value="${esc(d.deadline)}" />
            </div>
          </div>

          <div class="field">
            <label>الأولوية</label>
            <div class="segment-group">
              <button type="button" class="segment-btn ${d.priority === 'normal' ? 'selected' : ''}" data-g27-sg-prio="normal">عادي</button>
              <button type="button" class="segment-btn ${d.priority === 'medium' ? 'selected' : ''}" data-g27-sg-prio="medium">⭐ مهم</button>
              <button type="button" class="segment-btn ${d.priority === 'high' ? 'selected' : ''}" data-g27-sg-prio="high" data-status="pending">🔥 أولوية قصوى</button>
            </div>
          </div>
        </div>

        <!-- تقدير الوقت بالساعات حتى 60 ساعة -->
        <div class="section-card">
          <div class="section-card-head">
            <span class="section-card-label"><span class="section-icon">⏱️</span> الوقت المطلوب (حتى ${MAX_SUBGOAL_HOURS} ساعة)</span>
            ${loggedMins > 0 ? `<span class="badge badge-repented">أنجزت منه: ${formatMinutes(loggedMins)}</span>` : ''}
          </div>

          <div class="choice-grid">
            ${SUBGOAL_HOUR_PRESETS.map((p) => `<button type="button" class="choice-pill ${Number(d.estHours) === p.h && Number(d.estMins) === 0 ? 'selected' : ''}" data-g27-sg-hpreset="${p.h}">${p.label}</button>`).join('')}
          </div>

          <div class="grid grid-2">
            <div class="field">
              <label for="g27-sg-hours">الساعات (0 – ${MAX_SUBGOAL_HOURS} ساعة)</label>
              <input type="number" id="g27-sg-hours" class="input" min="0" max="${MAX_SUBGOAL_HOURS}" value="${Number(d.estHours || 0)}" />
            </div>
            <div class="field">
              <label for="g27-sg-mins">الدقائق الإضافية (0 – 59)</label>
              <input type="number" id="g27-sg-mins" class="input" min="0" max="59" value="${Number(d.estMins || 0)}" />
            </div>
          </div>
        </div>

        <div class="section-card">
          <div class="field">
            <label for="g27-sg-notes">تفاصيل وخطوات تنفيذ هذا الهدف الفرعي (اختياري)</label>
            <textarea id="g27-sg-notes" class="textarea" style="min-height:110px;" placeholder="اكتب الخطوات الدقيقة، المصادر، أو معيار الإتمام لهذا الهدف الفرعي...">${esc(d.notes)}</textarea>
          </div>

          <div class="toggle-row" style="padding-bottom:0;">
            <div>
              <strong>حالة الإنجاز</strong>
              <div class="text-xs text-muted">تحديد الهدف الفرعي كمكتمل</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="g27-sg-done" ${d.done ? 'checked' : ''} />
              <span class="switch-slider"></span>
            </label>
          </div>
        </div>
      </form>

      <div class="entry-sticky-bar">
        <div class="entry-sticky-inner">
          <button type="button" id="g27-sg-cancel" class="btn btn-secondary" style="flex:0.42;">إلغاء</button>
          <button type="button" id="g27-sg-bottom-save" class="btn btn-primary" style="flex:1;">✓ حفظ الهدف الفرعي</button>
        </div>
      </div>
    `;
  }

  function renderLogEditorHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _logEditDraft;
    if (!d) return '';
    const activeGoals = _data.goals.filter((g) => g.status !== 'paused');
    const sugs = getSuggestedTagsForKind(_core, _data, d.kind, d.hashtags);

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="g27-le-back"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <h2 class="subpage-title">تعديل اليومية</h2>
            <span class="subpage-subtitle">عدّل الوقت، الهدف، الهاشتاجات، أو الملاحظات بكل مرونة</span>
          </div>
        </div>
        <button type="button" id="g27-le-top-save" class="btn btn-sm btn-primary">حفظ</button>
      </div>

      <form id="g27-log-editor-form" class="workspace-narrow stack">
        <div class="section-card">
          <div class="field">
            <label>نوع القيد</label>
            <div class="segment-group">
              <button type="button" class="segment-btn ${d.kind === 'work' ? 'selected' : ''}" data-g27-le-kind="work">🎯 عمل على هدف</button>
              <button type="button" class="segment-btn ${d.kind === 'waste' ? 'selected' : ''}" data-g27-le-kind="waste" data-status="pending">⏳ وقت ضائع</button>
              <button type="button" class="segment-btn ${d.kind === 'note' ? 'selected' : ''}" data-g27-le-kind="note">📝 يومية</button>
            </div>
          </div>

          <div class="field">
            <label for="g27-le-date">التاريخ</label>
            <input type="date" id="g27-le-date" class="input" value="${esc(d.date)}" />
          </div>

          ${
            d.kind === 'work'
              ? `<div class="grid grid-2">
                   <div class="field">
                     <label for="g27-le-goal">الهدف (أو عمل حر)</label>
                     <select id="g27-le-goal" class="select">
                       <option value="" ${!d.goalId ? 'selected' : ''}>عمل حر (غير مرتبط بهدف)</option>
                       ${activeGoals.map((g) => `<option value="${esc(g.id)}" ${d.goalId === g.id ? 'selected' : ''}>${getPillarObj(g.pillar).icon} ${esc(g.title)}</option>`).join('')}
                     </select>
                   </div>
                   <div class="field">
                     <label for="g27-le-task">الهدف الفرعي (اختياري)</label>
                     <select id="g27-le-task" class="select"></select>
                   </div>
                 </div>
                 ${!d.goalId ? `<div class="field"><label for="g27-le-free-title">عنوان العمل الحر</label><input type="text" id="g27-le-free-title" class="input" value="${esc(d.freeTitle || '')}" placeholder="مثال: مذاكرة درس، تنظيم..." /></div>` : ''}`
              : d.kind === 'waste'
              ? `<div class="field">
                   <label>سبب تضييع الوقت</label>
                   <div class="choice-grid">
                     ${WASTE_PRESETS.map((w) => `<button type="button" class="choice-pill ${d.wasteCategory === w ? 'selected' : ''}" data-g27-le-waste="${esc(w)}">${esc(w)}</button>`).join('')}
                   </div>
                   <input type="text" id="g27-le-waste-custom" class="input" style="margin-top:0.4rem;" value="${WASTE_PRESETS.includes(d.wasteCategory) ? '' : esc(d.wasteCategory)}" placeholder="أو اكتب سبباً مخصصاً..." />
                 </div>`
              : ''
          }

          ${
            d.kind !== 'note'
              ? `<div class="grid grid-2">
                   <div class="field">
                     <label for="g27-le-hours">الساعات (0 – ${MAX_LOG_HOURS})</label>
                     <input type="number" id="g27-le-hours" class="input" min="0" max="${MAX_LOG_HOURS}" value="${Number(d.hours || 0)}" />
                   </div>
                   <div class="field">
                     <label for="g27-le-mins">الدقائق (0 – 59)</label>
                     <input type="number" id="g27-le-mins" class="input" min="0" max="59" value="${Number(d.minutes || 0)}" />
                   </div>
                 </div>`
              : ''
          }
        </div>

        <div class="section-card">
          <div class="field">
            <label for="le-tag-input">الهاشتاجات (يدعم المسافات — اضغط Enter)</label>
            <div class="tag-input-box">
              <div id="le-tags-chips" class="flex-row">
                ${d.hashtags.map((t, i) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-le-rm-tag="${i}">×</button></span>`).join('')}
              </div>
              <input type="text" id="le-tag-input" placeholder="أضف هاشتاج..." autocomplete="off" />
              <button type="button" id="le-add-tag-btn" class="btn btn-sm btn-ghost">+ أضف</button>
            </div>
            <div id="le-tags-sug" class="flex-row" style="gap:0.3rem;margin-top:0.25rem;">
              ${sugs.map((s) => `<button type="button" class="g27-tag-sug" data-le-pick-tag="${esc(s)}">+ #${esc(s)}</button>`).join('')}
            </div>
          </div>

          <div class="field">
            <label for="g27-le-note">التفاصيل / الملاحظة</label>
            <textarea id="g27-le-note" class="textarea" style="min-height:110px;">${esc(d.note)}</textarea>
          </div>
        </div>
      </form>

      <div class="entry-sticky-bar">
        <div class="entry-sticky-inner">
          <button type="button" id="g27-le-cancel" class="btn btn-secondary" style="flex:0.42;">إلغاء</button>
          <button type="button" id="g27-le-bottom-save" class="btn btn-primary" style="flex:1;">✓ حفظ تعديلات اليومية</button>
        </div>
      </div>
    `;
  }

  function renderGoalFormHTML() {
    const esc = _core.ui.escapeHTML;
    const d = _goalFormDraft;
    const pillarPills = PILLARS.map(
      (p) => `<button type="button" class="category-pill ${d.pillar === p.id ? 'selected' : ''}" data-g27-gf-pillar="${p.id}"><span>${p.icon}</span><span>${esc(p.label)}</span></button>`
    ).join('');

    return `
      <div class="subpage-header">
        <div class="subpage-title-group">
          <button type="button" class="back-btn" id="g27-gf-back"><span>→</span><span>رجوع</span></button>
          <div style="min-width:0;">
            <h2 class="subpage-title">${d.id ? 'تعديل بيانات الهدف' : 'إضافة هدف جديد لعام 2027'}</h2>
            <span class="subpage-subtitle">هدف واضح ومحدّد يسهل تقسيمه لأهداف فرعية</span>
          </div>
        </div>
        <button type="button" id="g27-gf-top-save" class="btn btn-sm btn-primary">حفظ</button>
      </div>

      <div class="workspace-narrow stack">
        <div class="section-card">
          <div class="field">
            <label for="g27-gf-title">عنوان الهدف *</label>
            <input type="text" id="g27-gf-title" class="input" value="${esc(d.title)}" placeholder="مثال: الوصول لـ C1 ألماني، أو إطلاق مشروعي الخاص..." />
          </div>

          <div class="field">
            <label>المحور</label>
            <div class="category-grid">${pillarPills}</div>
          </div>

          <div class="grid grid-3">
            <div class="field">
              <label for="g27-gf-quarter">الإطار الزمني في 2027</label>
              <select id="g27-gf-quarter" class="select">
                ${QUARTERS.map((q) => `<option value="${q.id}" ${d.quarter === q.id ? 'selected' : ''}>${esc(q.label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="g27-gf-deadline">تاريخ مستهدف (اختياري)</label>
              <input type="date" id="g27-gf-deadline" class="input" value="${esc(d.deadline)}" />
            </div>
            <div class="field">
              <label for="g27-gf-hours">ساعات مستهدفة (اختياري)</label>
              <input type="number" id="g27-gf-hours" class="input" min="0" max="2000" value="${Number(d.targetHours || 0)}" placeholder="مثلاً: 120" />
            </div>
          </div>
        </div>

        <div class="section-card">
          <div class="field">
            <label for="g27-gf-why">لماذا أريد تحقيق هذا الهدف؟ (الدافع الحقيقي)</label>
            <textarea id="g27-gf-why" class="textarea" style="min-height:76px;" placeholder="سطر أو اثنان يذكّرانك بالمعنى حين يضعف الحماس...">${esc(d.why)}</textarea>
          </div>

          <div class="field">
            <label for="g27-gf-plan">مخطط الخطة العملية المبدئي (يمكنك تفصيله وإضافة الأهداف الفرعية بعد الحفظ)</label>
            <textarea id="g27-gf-plan" class="textarea" style="min-height:95px;" placeholder="ما الخطوات الرئيسية أو الروتين الأسبوعي لإنجاز هذا الهدف؟">${esc(d.plan)}</textarea>
          </div>

          <div class="toggle-row" style="padding-bottom:0;">
            <div>
              <strong>تثبيت الهدف في أعلى الشاشة</strong>
              <div class="text-xs text-muted">يبقى في المقدمة دائماً لسهولة المتابعة</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="g27-gf-pinned" ${d.pinned ? 'checked' : ''} />
              <span class="switch-slider"></span>
            </label>
          </div>
        </div>
      </div>

      <div class="entry-sticky-bar">
        <div class="entry-sticky-inner">
          <button type="button" id="g27-gf-cancel" class="btn btn-secondary" style="flex:0.42;">إلغاء</button>
          <button type="button" id="g27-gf-bottom-save" class="btn btn-primary" style="flex:1;">حفظ وفتح خطة الهدف</button>
        </div>
      </div>
    `;
  }

  /* ========================================================================
     المسجّل اليومي التفاعلي التلقائي: «أنجزت إيه النهاردة؟»
     ======================================================================== */
  function renderInteractiveCheckinCard(todayStats) {
    const esc = _core.ui.escapeHTML;
    const isExpanded = _checkinDisplay === 'open';

    if (!isExpanded) {
      return `
        <button type="button" id="g27-ci-reopen-bar" class="g27-ci-collapsed-bar">
          <span class="g27-ci-collapsed-left">
            <span class="g27-ci-pulse-dot" aria-hidden="true"></span>
            <span class="g27-ci-collapsed-title">إيه اللي حصل النهاردة؟</span>
          </span>
          <span class="g27-ci-pill-cta">+ يومية / تشتّت</span>
        </button>`;
    }

    let stepContent = '';

    if (_checkinStep === 'ask') {
      stepContent = `
        <div class="g27-ci-options">
          <button type="button" class="g27-ci-choice neutral" data-g27-ci-branch="other">
            <span class="g27-ci-dot neutral"></span>
            <span>
              <strong>توثيق سريع لليوم (يوميات)</strong>
              <small>سجّل ما حدث اليوم أو فكرة سريعة في يومياتك</small>
            </span>
          </button>
          <button type="button" class="g27-ci-choice warn" data-g27-ci-branch="waste">
            <span class="g27-ci-dot warn"></span>
            <span>
              <strong>ضيّعت وقت على كذا</strong>
              <small>رصد صادق للتشتّت بالهاشتاج (#فيسبوك، #يوتيوب...)</small>
            </span>
          </button>
        </div>`;
    } else if (_checkinStep === 'other') {
      const sugs = getSuggestedTagsForKind(_core, _data, 'note', _ciTags);
      stepContent = `
        <form id="g27-ci-other-form" class="stack" style="gap:0.65rem;">
          <textarea id="g27-ci-note" class="textarea" style="min-height:76px;" placeholder="إيه اللي حصل النهاردة؟ اكتب توثيقاً سريعاً ليومك..."></textarea>
          <div class="field">
            <label class="text-xs">هاشتاجات (اختياري)</label>
            <div class="tag-input-box" style="min-height:40px;padding:0.3rem 0.55rem;">
              <div id="ci-tags-chips" class="flex-row">${_ciTags.map((t, i) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-ci-rm-tag="${i}">×</button></span>`).join('')}</div>
              <input type="text" id="ci-tag-input" placeholder="#أضف هاشتاج واضغط Enter..." autocomplete="off" />
            </div>
            <div id="ci-tags-sug" class="flex-row" style="gap:0.3rem;margin-top:0.25rem;">
              ${sugs.map((s) => `<button type="button" class="g27-tag-sug" data-ci-pick-tag="${esc(s)}">+ #${esc(s)}</button>`).join('')}
            </div>
          </div>
          <div class="flex-row">
            <button type="button" class="btn btn-sm btn-secondary" data-g27-ci-branch="ask">رجوع</button>
            <button type="submit" class="btn btn-sm btn-primary" style="flex:1;">حفظ في اليوميات</button>
          </div>
        </form>`;
    } else if (_checkinStep === 'waste') {
      const sugs = getSuggestedTagsForKind(_core, _data, 'waste', _ciTags);
      stepContent = `
        <form id="g27-ci-waste-form" class="stack" style="gap:0.65rem;">
          <div class="field">
            <label class="text-xs">ضيّعت الوقت على إيه؟</label>
            <div class="choice-grid">
              ${WASTE_PRESETS.map((w) => `<button type="button" class="choice-pill ${_ciWasteCat === w ? 'selected' : ''}" data-g27-ci-waste="${esc(w)}">${esc(w)}</button>`).join('')}
            </div>
          </div>

          <div class="field">
            <label class="text-xs">المدة التقريبية</label>
            <div class="flex-row" style="gap:0.32rem;">
              ${DURATION_PRESETS.map((p) => `<button type="button" class="choice-pill ${Number(_ciDuration) === p.min ? 'selected' : ''}" data-ci-dur="${p.min}">${p.label}</button>`).join('')}
              <input type="number" id="ci-custom-min" class="days-ago-input" min="1" max="960" value="${Number(_ciDuration)}" />
              <span class="text-xs text-muted">د</span>
            </div>
          </div>

          <div class="field">
            <label class="text-xs">هاشتاجات</label>
            <div class="tag-input-box" style="min-height:40px;padding:0.3rem 0.55rem;">
              <div id="ci-tags-chips" class="flex-row">${_ciTags.map((t, i) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-ci-rm-tag="${i}">×</button></span>`).join('')}</div>
              <input type="text" id="ci-tag-input" placeholder="#أضف هاشتاج واضغط Enter..." autocomplete="off" />
            </div>
            <div id="ci-tags-sug" class="flex-row" style="gap:0.3rem;margin-top:0.25rem;">
              ${sugs.map((s) => `<button type="button" class="g27-tag-sug" data-ci-pick-tag="${esc(s)}">+ #${esc(s)}</button>`).join('')}
            </div>
          </div>

          <input type="text" id="g27-ci-note" class="input" style="min-height:40px;" placeholder="ملاحظة قصيرة (اختياري)..." autocomplete="off" />

          <div class="flex-row">
            <button type="button" class="btn btn-sm btn-secondary" data-g27-ci-branch="ask">رجوع</button>
            <button type="button" id="g27-ci-restday-btn" class="btn btn-sm btn-ghost">يوم راحة</button>
            <button type="submit" class="btn btn-sm btn-danger" style="flex:1;">تسجيل</button>
          </div>
        </form>`;
    } else if (_checkinStep === 'done') {
      stepContent = `
        <div class="flex-between" style="gap:0.6rem;">
          <span class="text-sm" style="color:var(--status-success);font-weight:700;">✓ ${esc(_ciLastSummary || 'تم التوثيق في يومياتك')}</span>
          <div class="flex-row" style="gap:0.35rem;">
            <button type="button" class="btn btn-sm btn-primary" data-g27-ci-branch="ask">+ توثيق آخر</button>
            <button type="button" id="g27-ci-minimize" class="btn btn-sm btn-secondary">تمام</button>
          </div>
        </div>`;
    }

    return `
      <section id="g27-checkin-card" class="g27-panel g27-checkin-card">
        <div class="g27-panel-head" style="margin-bottom:0.65rem;">
          <h3 class="g27-sec-title">إيه اللي حصل النهاردة؟</h3>
          <button type="button" id="g27-ci-minimize" class="g27-icon-act" aria-label="إغلاق">✕</button>
        </div>
        ${stepContent}
      </section>`;
  }

  /* ========================================================================
     1. تبويب «اليوم»:
        1) أهداف 2027 (كروت احترافية نظيفة بدون تفاصيل — الضغط يفتح كل التفاصيل)
        2) مهمات اليوم (واضحة وصريحة بدون clutter)
        3) شريط التسجيل اليومي السريع
        4) بطاقة تقدّم السنة 2027 وتقدّم الأهداف بالحجم الكامل في آخر الصفحة تحت
     ======================================================================== */
  function renderTodayTab() {
    const todayYMD = _core.time.toLocalYMD();
    const yr = getYear2027Metrics();
    const overallPct = computeOverall2027Progress(_data);
    const daySt = computeDayStats(todayYMD, _data);
    const streak = computeMomentumStreak(_core, _data);

    const activeGoals = [..._data.goals]
      .filter((g) => g.status === 'active')
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));

    return `
      <div class="g27-page-stack">
        <!-- 1. أهداف السنة — أول حاجة في الصفحة -->
        <section class="stack" style="gap:0.55rem;">
          <div class="g27-panel-head" style="padding:0 0.15rem;">
            <div class="flex-row" style="gap:0.5rem;">
              <h2 class="g27-sec-title-lg">أهداف ${TARGET_YEAR}</h2>
              <span class="g27-count-pill g27-mono">${activeGoals.length}</span>
            </div>
            <button type="button" class="g27-add-pill-btn" id="g27-today-add-goal">+ هدف جديد</button>
          </div>
          ${
            activeGoals.length > 0
              ? `<div class="g27-goals-list">${activeGoals.map((g, idx) => renderGoalCard(g, idx)).join('')}</div>`
              : `<div class="g27-panel" style="text-align:center;padding:1.6rem 1rem;">
                   <p style="font-weight:700;margin:0 0 0.35rem;font-size:var(--text-base);">أضف أهدافك لعام ${TARGET_YEAR}</p>
                   <p class="text-xs text-muted" style="margin:0 0 0.9rem;">تظهر أهدافك هنا مباشرة في بطاقات هادئة؛ وعند الضغط على أي هدف تفتح خطته وأهدافه الفرعية.</p>
                   <button type="button" class="btn btn-sm btn-primary" id="g27-empty-today-goal">+ إضافة أول هدف</button>
                 </div>`
          }
        </section>

        <!-- 2. مهمات اليوم -->
        ${renderTodayTasksCard(todayYMD, activeGoals)}

        <!-- 3. التسجيل اليومي السريع -->
        ${renderInteractiveCheckinCard(daySt)}

        <!-- 4. بطاقة تقدّم السنة 2027 وتقدّم الأهداف (بطاقة تنفيذية فاخرة بالحجم الكامل في آخر الصفحة) -->
        <section class="g27-panel g27-year-card">
          <div class="g27-year-aura" aria-hidden="true"></div>
          <div class="g27-panel-head" style="margin-bottom:1rem;position:relative;z-index:1;">
            <div>
              <h3 class="g27-sec-title-lg" style="font-size:var(--text-base);">تقدّم عام ${TARGET_YEAR}</h3>
              <span class="text-xs text-muted g27-mono">باقي ${yr.daysLeft} يوم من أصل ${yr.totalDays}</span>
            </div>
            <div class="flex-row" style="gap:0.35rem;">
              <button type="button" data-g27-toggle-sound class="g27-icon-act" title="${_data.soundEnabled !== false ? 'أصوات الاحتفال مفعّلة (اضغط للكتم)' : 'الأصوات مكتومة (اضغط للتفعيل)'}">${_data.soundEnabled !== false ? '🔊' : '🔇'}</button>
              <span class="g27-soft-badge gold g27-mono">سلسلة ${streak} يوم</span>
              <span class="g27-soft-badge accent g27-mono">${daySt.score} نقطة</span>
            </div>
          </div>

          <div class="stack" style="gap:0.8rem;margin-bottom:1.1rem;position:relative;z-index:1;">
            <div>
              <div class="flex-between text-xs" style="margin-bottom:0.35rem;">
                <span class="text-secondary" style="font-weight:600;">المنقضي من السنة</span>
                <span class="g27-mono" style="font-weight:700;color:var(--text-secondary);">${yr.elapsedPct}%</span>
              </div>
              <div class="g27-thin-track" style="height:6px;">
                <div class="g27-thin-fill muted" style="width:${yr.elapsedPct}%;"></div>
              </div>
            </div>

            <div>
              <div class="flex-between text-xs" style="margin-bottom:0.35rem;">
                <span class="text-secondary" style="font-weight:600;">إنجاز أهداف ${TARGET_YEAR}</span>
                <span class="g27-mono" style="font-weight:800;color:var(--accent-primary);">${overallPct}%</span>
              </div>
              <div class="g27-thin-track" style="height:6px;">
                <div class="g27-thin-fill gradient" style="width:${overallPct}%;"></div>
              </div>
            </div>
          </div>

          <div class="g27-bento-kpis cols-3" style="position:relative;z-index:1;">
            <div class="g27-bento-tile good">
              <span class="g27-kpi-val good">${formatMinutes(daySt.workMin)}</span>
              <span class="g27-kpi-lbl">مُثمر اليوم</span>
            </div>
            <div class="g27-bento-tile bad">
              <span class="g27-kpi-val bad">${formatMinutes(daySt.wasteMin)}</span>
              <span class="g27-kpi-lbl">ضائع اليوم</span>
            </div>
            <button type="button" id="g27-cycle-target-btn" class="g27-bento-tile clickable" title="اضغط لتغيير هدف التركيز اليومي">
              <span class="g27-kpi-val">${formatMinutes(daySt.target)}</span>
              <span class="g27-kpi-lbl">هدف اليوم ↻</span>
            </button>
          </div>
        </section>
      </div>`;
  }

  /* ========================================================================
     2. تبويب «الأهداف»
     ======================================================================== */
  function renderGoalsTab() {
    const esc = _core.ui.escapeHTML;
    const filters = [
      { id: 'active', label: 'النشطة' },
      { id: 'all', label: 'الكل' },
      { id: 'Q1', label: 'Q1' },
      { id: 'Q2', label: 'Q2' },
      { id: 'Q3', label: 'Q3' },
      { id: 'Q4', label: 'Q4' },
      { id: 'completed', label: 'المكتملة' },
    ];

    const filtered = _data.goals.filter((g) => {
      if (_goalPillarFilter !== 'all' && g.pillar !== _goalPillarFilter) return false;
      if (_goalFilter === 'active') return g.status === 'active';
      if (_goalFilter === 'completed') return g.status === 'completed';
      if (['Q1', 'Q2', 'Q3', 'Q4'].includes(_goalFilter)) return g.quarter === _goalFilter;
      return true;
    });

    const hasActiveFilter = _goalFilter !== 'active' || _goalPillarFilter !== 'all';

    return `
      <div class="g27-page-stack">
        <div class="g27-panel-head" style="padding:0 0.1rem;">
          <div class="flex-row" style="gap:0.45rem;">
            <h2 class="g27-sec-title">كل أهداف ${TARGET_YEAR}</h2>
            <span class="g27-count-mono">${filtered.length}</span>
          </div>
          <div class="flex-row" style="gap:0.4rem;">
            <button type="button" id="g27-toggle-gfilters" class="g27-chip-toggle ${hasActiveFilter || _goalsFiltersOpen ? 'active' : ''}">
              تصفية${hasActiveFilter ? ' •' : ''} ${_goalsFiltersOpen ? '▴' : '▾'}
            </button>
            <button type="button" id="g27-new-goal-btn" class="btn btn-sm btn-primary">+ هدف</button>
          </div>
        </div>

        ${
          _goalsFiltersOpen
            ? `<div class="g27-panel stack" style="gap:0.6rem;">
                 <div class="choice-grid">
                   ${filters.map((f) => `<button type="button" class="choice-pill ${_goalFilter === f.id ? 'selected' : ''}" data-g27-gfilter="${f.id}">${f.label}</button>`).join('')}
                 </div>
                 <div class="choice-grid">
                   <button type="button" class="choice-pill ${_goalPillarFilter === 'all' ? 'selected' : ''}" data-g27-pfilter="all">كل المحاور</button>
                   ${PILLARS.map((p) => `<button type="button" class="choice-pill ${_goalPillarFilter === p.id ? 'selected' : ''}" data-g27-pfilter="${p.id}">${esc(p.label)}</button>`).join('')}
                 </div>
               </div>`
            : ''
        }

        ${
          filtered.length > 0
            ? `<div class="g27-goals-list">${filtered.map((g, idx) => renderGoalCard(g, idx)).join('')}</div>`
            : `<div class="g27-panel" style="text-align:center;padding:1.8rem 1rem;">
                 <p style="font-weight:600;margin:0 0 0.35rem;">${_data.goals.length === 0 ? 'لم تُضف أهدافاً لعام 2027 بعد' : 'لا توجد أهداف مطابقة لهذا الفلتر'}</p>
                 <p class="text-xs text-muted" style="margin:0 0 0.9rem;">أضف هدفاً واضحاً الآن لتبدأ بتقسيمه إلى أهداف فرعية وخطوات عملية.</p>
                 <button type="button" class="btn btn-sm btn-primary" id="g27-empty-goals-btn">+ إضافة هدف</button>
               </div>`
        }
      </div>`;
  }

  /* ========================================================================
     3. تبويب «يومياتي» — واجهة هادئة + تعديل كامل على أي يومية
     ======================================================================== */
  function renderDiaryTab() {
    const esc = _core.ui.escapeHTML;
    const todayYMD = _core.time.toLocalYMD();
    if (!_diaryDate) _diaryDate = todayYMD;
    const isToday = _diaryDate === todayYMD;
    const dObj = parseDate(_core, _diaryDate);
    const dateNice = _core.time.formatGregorian(dObj);
    const daySt = computeDayStats(_diaryDate, _data);

    const activeGoals = _data.goals.filter((g) => g.status !== 'paused');
    if (_composerKind === 'work' && activeGoals.length > 0 && !activeGoals.some((g) => g.id === _composerGoalId)) {
      _composerGoalId = activeGoals[0].id;
      _composerTaskId = '';
    }

    const totalMin = daySt.workMin + daySt.wasteMin;
    const workPct = totalMin > 0 ? Math.round((daySt.workMin / totalMin) * 100) : 0;
    const wastePct = totalMin > 0 ? 100 - workPct : 0;
    const closeout = daySt.closeout || { rating: 0, highlight: '' };

    const dayTagSet = new Map();
    daySt.logs.forEach((l) => {
      (l.hashtags || []).forEach((t) => {
        const k = _core.hashtags.normalizeArabic(t);
        if (k && !dayTagSet.has(k)) dayTagSet.set(k, t);
      });
    });

    const filteredDayLogs = _diaryTagFilter
      ? daySt.logs.filter((l) => (l.hashtags || []).some((t) => _core.hashtags.normalizeArabic(t) === _core.hashtags.normalizeArabic(_diaryTagFilter)))
      : daySt.logs;

    const composerSugs = getSuggestedTagsForKind(_core, _data, _composerKind, _composerTags);

    return `
      <div class="g27-page-stack">
        <div class="g27-panel stack" style="gap:0.65rem;padding:0.8rem 0.95rem;">
          <div class="flex-between">
            <div class="period-stepper">
              <button type="button" id="g27-diary-prev" class="period-step-btn" title="اليوم السابق">▶</button>
              <span class="period-step-label">${esc(dateNice)}${isToday ? ' (اليوم)' : ''}</span>
              <button type="button" id="g27-diary-next" class="period-step-btn" title="اليوم التالي" ${isToday ? 'disabled' : ''}>◀</button>
            </div>
            <div class="flex-row" style="gap:0.35rem;">
              ${!isToday ? '<button type="button" id="g27-diary-today" class="g27-ghost-link">اليوم</button>' : ''}
              <span class="g27-soft-badge accent g27-mono">${daySt.score} نقطة</span>
            </div>
          </div>

          <div>
            <div class="flex-between text-xs g27-mono" style="margin-bottom:0.3rem;">
              <span style="color:var(--accent-primary);font-weight:700;">مُثمر ${formatMinutes(daySt.workMin)} (${workPct}%)</span>
              <span style="color:var(--status-danger);font-weight:700;">ضائع ${formatMinutes(daySt.wasteMin)} (${wastePct}%)</span>
            </div>
            <div class="g27-split-bar">
              ${
                totalMin > 0
                  ? `<div class="g27-split-work" style="width:${workPct}%;"></div>
                     <div class="g27-split-waste" style="width:${wastePct}%;"></div>`
                  : '<div style="width:100%;background:var(--bg-surface-muted);"></div>'
              }
            </div>
          </div>
        </div>

        <form id="g27-diary-composer" class="g27-panel stack" style="gap:0.75rem;">
          <div class="segment-group">
            <button type="button" class="segment-btn ${_composerKind === 'work' ? 'selected' : ''}" data-g27-kind="work">عمل على هدف</button>
            <button type="button" class="segment-btn ${_composerKind === 'waste' ? 'selected' : ''}" data-g27-kind="waste" data-status="pending">وقت ضائع</button>
            <button type="button" class="segment-btn ${_composerKind === 'note' ? 'selected' : ''}" data-g27-kind="note">يومية</button>
          </div>

          ${
            _composerKind === 'work'
              ? activeGoals.length > 0
                ? `<div class="grid grid-2" style="gap:0.6rem;">
                     <div class="field">
                       <label for="g27-log-goal-select">الهدف</label>
                       <select id="g27-log-goal-select" class="select">
                         ${activeGoals.map((g) => `<option value="${esc(g.id)}" ${_composerGoalId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}
                       </select>
                     </div>
                     <div class="field">
                       <label for="g27-log-task-select">الهدف الفرعي (اختياري)</label>
                       <select id="g27-log-task-select" class="select"></select>
                     </div>
                   </div>
                   <div id="g27-log-markdone-wrap" class="toggle-row hidden" style="padding:0.2rem 0;">
                     <span class="text-xs" style="font-weight:600;color:var(--status-success);">تحديد هذا الهدف الفرعي كمكتمل أيضاً</span>
                     <label class="switch">
                       <input type="checkbox" id="g27-log-markdone" ${_composerMarkDone ? 'checked' : ''} />
                       <span class="switch-slider"></span>
                     </label>
                   </div>`
                : `<div class="flex-between" style="padding:0.6rem 0.75rem;background:var(--bg-surface-soft);border-radius:var(--radius-md);">
                     <span class="text-xs text-secondary">أضف هدفاً واحداً على الأقل لربط عملك اليومي به.</span>
                     <button type="button" class="btn btn-sm btn-primary" id="g27-diary-add-goal">+ هدف</button>
                   </div>`
              : _composerKind === 'waste'
              ? `<div class="field">
                   <label>سبب تضييع الوقت</label>
                   <div class="choice-grid">
                     ${WASTE_PRESETS.map((w) => `<button type="button" class="choice-pill ${_composerWasteCat === w ? 'selected' : ''}" data-g27-waste-cat="${esc(w)}">${esc(w)}</button>`).join('')}
                   </div>
                   <input type="text" id="g27-log-waste-custom" class="input" style="margin-top:0.35rem;" placeholder="أو اكتب سبباً آخر مخصصاً..." autocomplete="off" />
                 </div>`
              : ''
          }

          ${
            _composerKind !== 'note'
              ? `<div class="field">
                   <label>المدة الزمنية</label>
                   <div class="flex-row" style="gap:0.35rem;">
                     ${DURATION_PRESETS.map((p) => `<button type="button" class="choice-pill ${Number(_composerDuration) === p.min ? 'selected' : ''}" data-diary-dur="${p.min}">${p.label}</button>`).join('')}
                     <input type="number" id="diary-custom-min" class="days-ago-input" min="1" max="960" value="${Number(_composerDuration)}" />
                     <span class="text-xs text-muted">د</span>
                   </div>
                 </div>`
              : ''
          }

          <div class="field">
            <label for="diary-tag-input">الهاشتاجات (Enter للإضافة)</label>
            <div class="tag-input-box">
              <div id="diary-tags-chips" class="flex-row">
                ${_composerTags.map((t, i) => `<span class="hashtag-chip">#${esc(t)}<button type="button" class="chip-remove" data-diary-rm-tag="${i}">×</button></span>`).join('')}
              </div>
              <input type="text" id="diary-tag-input" placeholder="مثال: ألماني، فيسبوك..." autocomplete="off" />
              <button type="button" id="diary-add-tag-btn" class="btn btn-sm btn-ghost">+ أضف</button>
            </div>
            <div id="diary-tags-sug" class="flex-row" style="gap:0.28rem;margin-top:0.25rem;">
              ${composerSugs.map((s) => `<button type="button" class="g27-tag-sug" data-diary-pick-tag="${esc(s)}">+ #${esc(s)}</button>`).join('')}
            </div>
          </div>

          <div class="field">
            <textarea id="g27-log-note" class="textarea" style="min-height:${_composerKind === 'note' ? '88px' : '54px'};" placeholder="${_composerKind === 'work' ? 'ماذا أنجزت؟ (اختياري)...' : _composerKind === 'waste' ? 'ملاحظة قصيرة (اختياري)...' : 'ماذا حدث اليوم؟'}"></textarea>
          </div>

          <button type="submit" class="btn ${_composerKind === 'waste' ? 'btn-danger' : 'btn-primary'}" style="width:100%;">
            ${_composerKind === 'work' ? 'تسجيل الإنجاز' : _composerKind === 'waste' ? 'تسجيل الوقت الضائع' : 'حفظ اليومية'}
          </button>
        </form>

        <div class="stack" style="gap:0.55rem;">
          <div class="g27-panel-head" style="padding:0 0.1rem;">
            <div class="flex-row" style="gap:0.45rem;">
              <h3 class="g27-sec-title">سجل اليوم</h3>
              <span class="g27-count-mono">${filteredDayLogs.length}</span>
            </div>
            ${_diaryTagFilter ? `<button type="button" class="g27-ghost-link" data-g27-dtag="">إزالة #${esc(_diaryTagFilter)} ✕</button>` : ''}
          </div>

          ${
            dayTagSet.size > 0
              ? `<div class="flex-row" style="gap:0.32rem;">
                   <button type="button" class="hashtag-chip ${!_diaryTagFilter ? 'active' : ''}" data-g27-dtag="">الكل</button>
                   ${Array.from(dayTagSet.values()).map((t) => `<button type="button" class="hashtag-chip ${_diaryTagFilter && _core.hashtags.normalizeArabic(_diaryTagFilter) === _core.hashtags.normalizeArabic(t) ? 'active' : ''}" data-g27-dtag="${esc(t)}">#${esc(t)}</button>`).join('')}
                 </div>`
              : ''
          }

          ${
            filteredDayLogs.length > 0
              ? filteredDayLogs
                  .map((l) => {
                    const tStr = _core.time.formatTime(new Date(l.createdAt));
                    const tagsRow = (l.hashtags || []).length > 0
                      ? `<div class="flex-row" style="gap:0.28rem;">${l.hashtags.map((t) => `<button type="button" class="hashtag-chip" data-g27-dtag="${esc(t)}">#${esc(t)}</button>`).join('')}</div>`
                      : '';

                    if (l.kind === 'work') {
                      const g = _data.goals.find((x) => x.id === l.goalId);
                      const task = g && Array.isArray(g.tasks) ? g.tasks.find((x) => x.id === l.taskId) : null;
                      return `
                        <article class="g27-log-item kind-work">
                          <div class="flex-between" style="margin-bottom:0.25rem;">
                            <div class="flex-row" style="gap:0.4rem;">
                              <span class="g27-soft-badge accent g27-mono">${formatMinutes(l.minutes)}</span>
                              ${g ? `<button type="button" class="text-sm" style="font-weight:700;color:var(--text-primary);text-align:right;" data-g27-open-goal="${esc(g.id)}">${esc(g.title)}</button>` : `<span class="text-sm" style="font-weight:700;color:var(--text-primary);">${esc(l.freeTitle || 'عمل حر مركّز')}</span>`}
                            </div>
                            <span class="text-xs text-muted g27-mono">${esc(tStr)}</span>
                          </div>
                          ${task ? `<div class="text-xs text-secondary" style="font-weight:600;">${esc(task.text)}</div>` : ''}
                          ${l.note ? `<p class="text-sm text-secondary" style="margin:0.25rem 0 0;white-space:pre-line;">${esc(l.note)}</p>` : ''}
                          <div class="flex-between" style="margin-top:0.45rem;">
                            <div>${tagsRow}</div>
                            <div class="g27-row-actions">
                              <button type="button" class="g27-icon-act" data-g27-edit-log="${esc(l.id)}" title="تعديل">✎</button>
                              <button type="button" class="g27-icon-act danger" data-g27-del-log="${esc(l.id)}" title="حذف">✕</button>
                            </div>
                          </div>
                        </article>`;
                    }
                    if (l.kind === 'waste') {
                      return `
                        <article class="g27-log-item kind-waste">
                          <div class="flex-between" style="margin-bottom:0.25rem;">
                            <div class="flex-row" style="gap:0.4rem;">
                              <span class="g27-soft-badge danger g27-mono">${formatMinutes(l.minutes)}</span>
                              <span class="text-sm" style="font-weight:700;">${esc(l.wasteCategory || 'وقت ضائع')}</span>
                            </div>
                            <span class="text-xs text-muted g27-mono">${esc(tStr)}</span>
                          </div>
                          ${l.note ? `<p class="text-sm text-secondary" style="margin:0.25rem 0 0;white-space:pre-line;">${esc(l.note)}</p>` : ''}
                          <div class="flex-between" style="margin-top:0.45rem;">
                            <div>${tagsRow}</div>
                            <div class="g27-row-actions">
                              ${_core.intents?.canHandle?.('dhunub', 'create-entry') ? `<button type="button" class="g27-ghost-link" data-g27-waste-to-dhunub="${esc(l.id)}">محاسبة</button>` : ''}
                              <button type="button" class="g27-icon-act" data-g27-edit-log="${esc(l.id)}" title="تعديل">✎</button>
                              <button type="button" class="g27-icon-act danger" data-g27-del-log="${esc(l.id)}" title="حذف">✕</button>
                            </div>
                          </div>
                        </article>`;
                    }
                    return `
                      <article class="g27-log-item kind-note">
                        <div class="flex-between" style="margin-bottom:0.25rem;">
                          <span class="g27-soft-badge">يومية</span>
                          <span class="text-xs text-muted g27-mono">${esc(tStr)}</span>
                        </div>
                        <p class="text-sm" style="margin:0.15rem 0 0;white-space:pre-line;">${esc(l.note)}</p>
                        <div class="flex-between" style="margin-top:0.45rem;">
                          <div>${tagsRow}</div>
                          <div class="g27-row-actions">
                            <button type="button" class="g27-icon-act" data-g27-edit-log="${esc(l.id)}" title="تعديل">✎</button>
                            <button type="button" class="g27-icon-act danger" data-g27-del-log="${esc(l.id)}" title="حذف">✕</button>
                          </div>
                        </div>
                      </article>`;
                  })
                  .join('')
              : `<div class="g27-panel" style="text-align:center;padding:1.3rem 1rem;">
                   <p class="text-xs text-muted" style="margin:0;">لا توجد قيود مسجّلة في هذا اليوم بعد.</p>
                 </div>`
          }
        </div>

        <form id="g27-closeout-form" class="g27-panel stack" style="gap:0.65rem;">
          <div class="flex-between">
            <span class="g27-sec-title">إغلاق اليوم</span>
            <div class="flex-row" style="gap:0.2rem;">
              ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="g27-rate-btn ${Number(closeout.rating) >= n ? 'active' : ''}" data-g27-rate="${n}" aria-label="تقييم ${n} من 5">★</button>`).join('')}
            </div>
          </div>
          <div class="g27-inline-capture">
            <input type="text" id="g27-closeout-highlight" class="g27-inline-input" value="${esc(closeout.highlight || '')}" placeholder="خلاصة يومي في سطر واحد..." />
            <button type="submit" class="g27-inline-submit">حفظ</button>
          </div>
          ${
            _core.intents?.canHandle?.('shukr', 'add-gratitude') || _core.intents?.canHandle?.('basira', 'distill-experience')
              ? `<div class="flex-row" style="gap:0.5rem;">
                   ${_core.intents?.canHandle?.('shukr', 'add-gratitude') ? '<button type="button" id="g27-closeout-to-shukr" class="g27-ghost-link">اشكر الله على يومك ←</button>' : ''}
                   ${_core.intents?.canHandle?.('basira', 'distill-experience') ? '<button type="button" id="g27-closeout-to-basira" class="g27-ghost-link">استخلص درس اليوم ←</button>' : ''}
                 </div>`
              : ''
          }
        </form>
      </div>`;
  }

  /* ========================================================================
     4. تبويب «التتبّع والتحليل»
     ======================================================================== */
  function renderTrackingTab() {
    const esc = _core.ui.escapeHTML;
    const todayYMD = _core.time.toLocalYMD();
    const cutoff = _trackRange === 'all' ? 0 : Date.now() - Number(_trackRange) * 86400000;
    const logs = cutoff
      ? _data.logs.filter((l) => parseDate(_core, l.date || l.createdAt).getTime() >= cutoff)
      : _data.logs;

    const totalWorkMin = logs.filter((l) => l.kind === 'work').reduce((s, l) => s + Number(l.minutes || 0), 0);
    const totalWasteMin = logs.filter((l) => l.kind === 'waste').reduce((s, l) => s + Number(l.minutes || 0), 0);
    const totalTime = totalWorkMin + totalWasteMin;
    const focusRatio = totalTime > 0 ? Math.round((totalWorkMin / totalTime) * 100) : 0;

    const loggedDates = Array.from(new Set(logs.map((l) => l.date)));
    const wonDays = loggedDates.filter((d) => computeDayStats(d, _data).won).length;

    const workTagMap = new Map();
    const wasteTagMap = new Map();
    logs.forEach((l) => {
      (l.hashtags || []).forEach((t) => {
        const clean = _core.hashtags.cleanTagLabel(t);
        const key = _core.hashtags.normalizeArabic(clean);
        if (!key) return;
        if (l.kind === 'work') {
          if (!workTagMap.has(key)) workTagMap.set(key, { label: clean, minutes: 0, count: 0 });
          workTagMap.get(key).minutes += Number(l.minutes || 0);
          workTagMap.get(key).count += 1;
        } else if (l.kind === 'waste') {
          if (!wasteTagMap.has(key)) wasteTagMap.set(key, { label: clean, minutes: 0, count: 0 });
          wasteTagMap.get(key).minutes += Number(l.minutes || 0);
          wasteTagMap.get(key).count += 1;
        }
      });
    });

    const topWorkTags = Array.from(workTagMap.values()).sort((a, b) => b.minutes - a.minutes).slice(0, 6);
    const topWasteTags = Array.from(wasteTagMap.values()).sort((a, b) => b.minutes - a.minutes).slice(0, 6);

    const wasteMap = new Map();
    logs.filter((l) => l.kind === 'waste').forEach((l) => {
      const k = l.wasteCategory || 'وقت ضائع';
      wasteMap.set(k, (wasteMap.get(k) || 0) + Number(l.minutes || 0));
    });
    const wasteRanks = Array.from(wasteMap.entries())
      .map(([label, minutes]) => ({
        label,
        minutes,
        pct: totalWasteMin > 0 ? Math.round((minutes / totalWasteMin) * 100) : 0,
      }))
      .sort((a, b) => b.minutes - a.minutes);

    const goalRanks = _data.goals
      .map((g) => {
        const mins = logs.filter((l) => l.kind === 'work' && l.goalId === g.id).reduce((s, l) => s + Number(l.minutes || 0), 0);
        const st = computeGoalStats(g, _data.logs);
        return {
          goal: g,
          minutes: mins,
          pct: totalWorkMin > 0 ? Math.round((mins / totalWorkMin) * 100) : 0,
          progress: st.progress,
        };
      })
      .sort((a, b) => b.minutes - a.minutes);

    const neglected = _data.goals
      .filter((g) => g.status === 'active')
      .map((g) => {
        const st = computeGoalStats(g, _data.logs);
        const refDate = st.lastActiveDate || _core.time.toLocalYMD(new Date(g.createdAt));
        const daysIdle = Math.floor((parseDate(_core, todayYMD) - parseDate(_core, refDate)) / 86400000);
        return { goal: g, daysIdle, neverWorked: !st.lastActiveDate };
      })
      .filter((x) => x.daysIdle >= 5 || (x.neverWorked && x.daysIdle >= 2))
      .sort((a, b) => b.daysIdle - a.daysIdle);

    const cells35 = [];
    for (let i = 34; i >= 0; i--) {
      const ymd = shiftYMD(_core, todayYMD, -i);
      const ds = computeDayStats(ymd, _data);
      const cls =
        ds.workMin === 0 && ds.wasteMin === 0
          ? 'm-empty'
          : ds.won
          ? 'm-won'
          : ds.workMin > ds.wasteMin
          ? 'm-good'
          : ds.workMin > 0
          ? 'm-mixed'
          : 'm-waste';
      cells35.push(
        `<button type="button" class="g27-mcell ${cls} ${i === 0 ? 'is-today' : ''}" data-g27-jump-day="${ymd}" title="${ymd}: مُثمر ${formatMinutes(ds.workMin)} • ضائع ${formatMinutes(ds.wasteMin)}">${Number(ymd.slice(8, 10))}</button>`
      );
    }

    const days14 = [];
    for (let i = 13; i >= 0; i--) {
      const ymd = shiftYMD(_core, todayYMD, -i);
      const ds = computeDayStats(ymd, _data);
      days14.push({ ymd, label: `${Number(ymd.slice(8, 10))}/${Number(ymd.slice(5, 7))}`, work: ds.workMin, waste: ds.wasteMin });
    }
    const max14 = Math.max(30, ...days14.map((d) => Math.max(d.work, d.waste)));

    let leakInsight = 'استمر في التوثيق اليومي — خلال أسبوع تتضح لك خريطة وقتك الحقيقية بدقة.';
    if (wasteRanks.length > 0) {
      const topW = wasteRanks[0];
      const topActiveGoal = _data.goals.find((g) => g.status === 'active');
      const eqSessions = Math.max(1, Math.round(topW.minutes / 45));
      leakInsight = `أكبر ثقب وقت: «${topW.label}» بإجمالي ${formatMinutes(topW.minutes)} (${topW.pct}%)${
        topActiveGoal ? ` — كان يكفي لـ ${eqSessions} جلسات عمل على «${topActiveGoal.title}».` : '.'
      }`;
    } else if (totalWorkMin > 0) {
      leakInsight = `سجلّك نقي تماماً من الوقت الضائع المسجّل مع ${formatMinutes(totalWorkMin)} من العمل المركّز.`;
    }

    return `
      <div class="g27-page-stack">
        <div class="flex-between" style="flex-wrap:wrap;gap:0.5rem;">
          <h2 class="g27-sec-title">التتبّع والتحليل</h2>
          <div class="g27-seg-inline">
            <button type="button" class="g27-seg-pill ${_trackRange === '7' ? 'active' : ''}" data-g27-trange="7">7 أيام</button>
            <button type="button" class="g27-seg-pill ${_trackRange === '30' ? 'active' : ''}" data-g27-trange="30">30 يوماً</button>
            <button type="button" class="g27-seg-pill ${_trackRange === '365' ? 'active' : ''}" data-g27-trange="365">2027</button>
            <button type="button" class="g27-seg-pill ${_trackRange === 'all' ? 'active' : ''}" data-g27-trange="all">الكل</button>
          </div>
        </div>

        <div class="g27-bento-kpis">
          <div class="g27-bento-tile good"><span class="g27-kpi-val good">${formatMinutes(totalWorkMin)}</span><span class="g27-kpi-lbl">وقت مُثمر</span></div>
          <div class="g27-bento-tile bad"><span class="g27-kpi-val bad">${formatMinutes(totalWasteMin)}</span><span class="g27-kpi-lbl">وقت ضائع</span></div>
          <div class="g27-bento-tile accent"><span class="g27-kpi-val accent">${focusRatio}%</span><span class="g27-kpi-lbl">التركيز</span></div>
          <div class="g27-bento-tile gold"><span class="g27-kpi-val gold">${wonDays}</span><span class="g27-kpi-lbl">أيام الانتصار</span></div>
        </div>

        <div class="g27-why-note">${esc(leakInsight)}</div>

        ${
          topWorkTags.length > 0 || topWasteTags.length > 0
            ? `<div class="grid grid-2" style="gap:0.75rem;">
                 <div class="g27-panel stack" style="gap:0.65rem;">
                   <h3 class="g27-sec-title">هاشتاجات الاستفادة</h3>
                   ${
                     topWorkTags.length > 0
                       ? `<div class="bar-list">
                            ${topWorkTags
                              .map((wt) => {
                                const pct = totalWorkMin > 0 ? Math.min(100, Math.round((wt.minutes / totalWorkMin) * 100)) : 20;
                                return `
                                  <div class="bar-row">
                                    <div class="bar-meta">
                                      <span style="font-weight:700;color:var(--accent-primary);">#${esc(wt.label)}</span>
                                      <strong class="g27-mono">${formatMinutes(wt.minutes)} (${wt.count}×)</strong>
                                    </div>
                                    <div class="bar-track"><div class="bar-fill" style="width:${Math.max(8, pct)}%;"></div></div>
                                  </div>`;
                              })
                              .join('')}
                          </div>`
                       : '<p class="text-xs text-muted" style="margin:0;">لا توجد هاشتاجات استفادة بعد.</p>'
                   }
                 </div>
                 <div class="g27-panel stack" style="gap:0.65rem;">
                   <h3 class="g27-sec-title">هاشتاجات التشتّت</h3>
                   ${
                     topWasteTags.length > 0
                       ? `<div class="bar-list">
                            ${topWasteTags
                              .map((wt) => {
                                const pct = totalWasteMin > 0 ? Math.min(100, Math.round((wt.minutes / totalWasteMin) * 100)) : 20;
                                return `
                                  <div class="bar-row">
                                    <div class="bar-meta">
                                      <span style="font-weight:700;color:var(--status-danger);">#${esc(wt.label)}</span>
                                      <strong class="g27-mono" style="color:var(--status-danger);">${formatMinutes(wt.minutes)} (${wt.count}×)</strong>
                                    </div>
                                    <div class="bar-track"><div class="bar-fill g27-waste-fill" style="width:${Math.max(8, pct)}%;"></div></div>
                                  </div>`;
                              })
                              .join('')}
                          </div>`
                       : '<p class="text-xs text-muted" style="margin:0;">لا توجد هاشتاجات تشتّت مسجّلة.</p>'
                   }
                 </div>
               </div>`
            : ''
        }

        <div class="g27-panel stack" style="gap:0.65rem;">
          <div class="g27-panel-head">
            <h3 class="g27-sec-title">خريطة الزخم (آخر 35 يوماً)</h3>
            <span class="text-xs text-muted">اضغط أي يوم لفتح يومياته</span>
          </div>
          <div class="g27-mgrid">${cells35.join('')}</div>
          <div class="hm-legend">
            <span>التدرّج</span>
            <span class="hm-legend-scale">
              <span class="hm-legend-dot g27-mcell m-won"></span> منتصر
              <span class="hm-legend-dot g27-mcell m-good"></span> مُثمر
              <span class="hm-legend-dot g27-mcell m-mixed"></span> متعادل
              <span class="hm-legend-dot g27-mcell m-waste"></span> ضياع
            </span>
          </div>
        </div>

        <div class="g27-panel stack" style="gap:0.55rem;">
          <div class="flex-between">
            <h3 class="g27-sec-title">مقارنة آخر 14 يوماً</h3>
            <div class="flex-row text-xs text-muted" style="gap:0.65rem;">
              <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:var(--accent-primary);"></span> مُثمر</span>
              <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:var(--status-danger);"></span> ضائع</span>
            </div>
          </div>
          <div class="g27-14-chart">
            ${days14
              .map((d) => {
                const hw = d.work > 0 ? Math.max(10, Math.round((d.work / max14) * 100)) : 4;
                const hl = d.waste > 0 ? Math.max(10, Math.round((d.waste / max14) * 100)) : 4;
                return `
                  <div class="g27-14-col" title="${d.ymd}: مُثمر ${formatMinutes(d.work)} • ضائع ${formatMinutes(d.waste)}">
                    <div class="g27-14-bars">
                      <div class="g27-14-bar ${d.work > 0 ? 'work' : 'empty'}" style="height:${hw}%;"></div>
                      <div class="g27-14-bar ${d.waste > 0 ? 'waste' : 'empty'}" style="height:${hl}%;"></div>
                    </div>
                    <span class="trend-label">${d.label}</span>
                  </div>`;
              })
              .join('')}
          </div>
        </div>

        <div class="grid grid-2" style="gap:0.75rem;">
          <div class="g27-panel stack" style="gap:0.65rem;">
            <h3 class="g27-sec-title">توزيع الوقت على الأهداف</h3>
            ${
              goalRanks.some((r) => r.minutes > 0)
                ? `<div class="bar-list">
                     ${goalRanks
                       .filter((r) => r.minutes > 0)
                       .slice(0, 7)
                       .map(
                         (r) => `
                         <div class="bar-row">
                           <div class="bar-meta">
                             <span>${esc(r.goal.title)}</span>
                             <strong class="g27-mono">${formatMinutes(r.minutes)} (${r.pct}%)</strong>
                           </div>
                           <div class="bar-track"><div class="bar-fill" style="width:${Math.max(6, r.pct)}%;"></div></div>
                         </div>`
                       )
                       .join('')}
                   </div>`
                : '<p class="text-xs text-muted" style="margin:0;">لم تُسجّل ساعات عمل في هذا النطاق بعد.</p>'
            }
          </div>

          <div class="g27-panel stack" style="gap:0.65rem;">
            <h3 class="g27-sec-title">كاشف تسريب الوقت</h3>
            ${
              wasteRanks.length > 0
                ? `<div class="bar-list">
                     ${wasteRanks
                       .slice(0, 7)
                       .map(
                         (w) => `
                         <div class="bar-row">
                           <div class="bar-meta">
                             <span>${esc(w.label)}</span>
                             <strong class="g27-mono" style="color:var(--status-danger);">${formatMinutes(w.minutes)} (${w.pct}%)</strong>
                           </div>
                           <div class="bar-track"><div class="bar-fill g27-waste-fill" style="width:${Math.max(6, w.pct)}%;"></div></div>
                         </div>`
                       )
                       .join('')}
                   </div>`
                : '<p class="text-xs text-muted" style="margin:0;">لا يوجد وقت ضائع مسجّل في هذا النطاق.</p>'
            }
          </div>
        </div>

        ${
          neglected.length > 0
            ? `<div class="g27-panel stack" style="gap:0.55rem;border-inline-start:2px solid var(--status-warning);">
                 <h3 class="g27-sec-title">أهداف تحتاج التفاتة</h3>
                 ${neglected
                   .map(
                     (n) => `
                     <div class="flex-between" style="padding:0.45rem 0;border-top:1px solid var(--border-subtle);">
                       <div>
                         <strong class="text-sm">${esc(n.goal.title)}</strong>
                         <div class="text-xs text-muted">${n.neverWorked ? 'لم يبدأ العمل الفعلي عليه بعد' : `متوقف منذ ${n.daysIdle} أيام`}</div>
                       </div>
                       <button type="button" class="g27-ghost-link" data-g27-open-goal="${esc(n.goal.id)}">فتح ←</button>
                     </div>`
                   )
                   .join('')}
               </div>`
            : ''
        }
      </div>`;
  }

  function render() {
    if (!_host || !_core || !_data) return;

    syncMobileChrome();

    if (_subMode === 'subgoal-edit' && _subgoalDraft) {
      _host.innerHTML = renderSubgoalEditorHTML();
      return;
    }
    if (_subMode === 'log-edit' && _logEditDraft) {
      _host.innerHTML = renderLogEditorHTML();
      if (_logEditDraft.kind === 'work') patchLogEditTaskSelect();
      return;
    }
    if (_subMode === 'goal-detail' && _activeGoalId) {
      _host.innerHTML = renderGoalDetailHTML() + renderQuickWorkSheetHTML();
      if (_qwOpen && _qwMode === 'goal') patchQuickWorkSubgoalsDOM();
      return;
    }
    if (_subMode === 'goal-form' && _goalFormDraft) {
      _host.innerHTML = renderGoalFormHTML();
      return;
    }

    const activeGoalsCount = _data.goals.filter((g) => g.status === 'active').length;
    const todayLogsCount = computeDayStats(_core.time.toLocalYMD(), _data).logs.length;

    let body = '';
    if (_activeTab === 'today') body = renderTodayTab();
    else if (_activeTab === 'goals') body = renderGoalsTab();
    else if (_activeTab === 'diary') body = renderDiaryTab();
    else if (_activeTab === 'tracking') body = renderTrackingTab();

    _host.innerHTML = `
      <div class="g27-tabs-bar">
        <button type="button" class="nav-tab ${_activeTab === 'today' ? 'active' : ''}" data-g27-tab="today">اليوم</button>
        <button type="button" class="nav-tab ${_activeTab === 'goals' ? 'active' : ''}" data-g27-tab="goals">الأهداف <span class="tab-badge">${activeGoalsCount}</span></button>
        <button type="button" class="nav-tab ${_activeTab === 'diary' ? 'active' : ''}" data-g27-tab="diary">يومياتي <span class="tab-badge">${todayLogsCount}</span></button>
        <button type="button" class="nav-tab ${_activeTab === 'tracking' ? 'active' : ''}" data-g27-tab="tracking">التتبّع</button>
      </div>
      ${body}
      ${renderQuickWorkSheetHTML()}
    `;

    if (_qwOpen && _qwMode === 'goal') {
      patchQuickWorkSubgoalsDOM();
    }
    if (_activeTab === 'diary' && _composerKind === 'work') {
      patchDiaryComposerTaskSelect();
    }
  }

  /* ========================================================================
     ربط الأحداث بتفويض واحد نظيف
     ======================================================================== */
  function attachEvents() {
    const onClick = async (ev) => {
      const t = ev.target;

      // تبديل صوت الاحتفالات
      if (t.closest('#g27-sound-toggle-btn') || t.closest('[data-g27-toggle-sound]')) {
        _data.soundEnabled = _data.soundEnabled === false;
        await _core.storage.save(_data);
        _host.querySelectorAll('#g27-sound-toggle-btn, [data-g27-toggle-sound]').forEach((b) => {
          b.textContent = _data.soundEnabled ? '🔊' : '🔇';
        });
        if (_data.soundEnabled) playSoundTick();
        _core.ui.toast(_data.soundEnabled ? '🔊 تم تفعيل أصوات الاحتفال' : '🔇 تم كتم الأصوات', 'info', 1800);
        return;
      }

      // أحداث نافذة «+ تسجيل» السريعة للعمل والإنجاز
      if (t.id === 'g27-qw-backdrop' || t.closest('#g27-qw-close') || t.closest('#g27-qw-cancel')) {
        closeQuickWorkSheet();
        return;
      }
      const qwModeBtn = t.closest('[data-qw-mode]');
      if (qwModeBtn) {
        _qwMode = qwModeBtn.dataset.qwMode;
        const nEl = _host.querySelector('#g27-qw-note');
        if (nEl) _qwNote = nEl.value;
        const fEl = _host.querySelector('#g27-qw-free-title');
        if (fEl) _qwFreeTitle = fEl.value;
        render();
        if (_qwMode === 'free') setTimeout(() => _host?.querySelector('#g27-qw-free-title')?.focus(), 40);
        return;
      }
      const qwDurBtn = t.closest('[data-qw-dur]');
      if (qwDurBtn) {
        const mins = Number(qwDurBtn.dataset.qwDur) || 30;
        const hm = splitHoursMinutes(mins);
        _qwHours = hm.hours;
        _qwMins = hm.minutes;
        playSoundTick();
        patchQuickWorkTimeDOM();
        return;
      }
      const qwGoalBtn = t.closest('[data-qw-goal]');
      if (qwGoalBtn) {
        _qwGoalId = qwGoalBtn.dataset.qwGoal;
        _qwTaskId = '';
        _qwMarkDone = false;
        _host.querySelectorAll('[data-qw-goal]').forEach((b) => {
          b.classList.toggle('selected', b.dataset.qwGoal === _qwGoalId);
        });
        patchQuickWorkSubgoalsDOM();
        return;
      }
      const qwPickTag = t.closest('[data-qw-pick-tag]');
      if (qwPickTag) {
        const tag = _core.hashtags.cleanTagLabel(qwPickTag.dataset.qwPickTag);
        if (tag) {
          _qwTags = _core.hashtags.deduplicateTags([..._qwTags, tag]);
          patchTagPickerDOM('qw', 'work', _qwTags);
        }
        return;
      }
      const qwRmTag = t.closest('[data-qw-rm-tag]');
      if (qwRmTag) {
        _qwTags.splice(Number(qwRmTag.dataset.qwRmTag), 1);
        patchTagPickerDOM('qw', 'work', _qwTags);
        return;
      }

      const ciFromGoal = t.closest('[data-g27-ci-from-goal]');
      if (ciFromGoal) {
        ev.stopPropagation();
        openQuickWorkSheet({ mode: 'goal', goalId: ciFromGoal.dataset.g27CiFromGoal, minutes: 30 });
        return;
      }

      const tabBtn = t.closest('[data-g27-tab]');
      if (tabBtn) {
        _activeTab = tabBtn.dataset.g27Tab;
        render();
        return;
      }

      const openGoalEl = t.closest('[data-g27-open-goal]');
      if (openGoalEl && !t.closest('[data-g27-del-log]') && !t.closest('[data-g27-ci-from-goal]') && !t.closest('[data-g27-edit-log]')) {
        openGoalDetail(openGoalEl.dataset.g27OpenGoal);
        return;
      }

      if (t.closest('#g27-cycle-target-btn')) {
        const idx = DAILY_TARGETS.indexOf(_data.dailyTargetMinutes);
        _data.dailyTargetMinutes = DAILY_TARGETS[(idx + 1) % DAILY_TARGETS.length];
        await _core.storage.save(_data);
        render();
        _core.ui.toast(`هدف التركيز اليومي: ${formatMinutes(_data.dailyTargetMinutes)}`, 'info', 2000);
        return;
      }

      // أحداث «مهمات اليوم» والأهداف الفرعية القابلة للطي
      if (t.closest('#g27-tt-opts-toggle')) {
        _todayTaskOptsOpen = !_todayTaskOptsOpen;
        _host.querySelector('#g27-tt-opts-drawer')?.classList.toggle('hidden', !_todayTaskOptsOpen);
        _host.querySelector('#g27-tt-opts-toggle')?.classList.toggle('active', _todayTaskOptsOpen || Boolean(_todayTaskStar || _todayTaskGoalId));
        return;
      }

      if (t.closest('#g27-sg-meta-toggle')) {
        _subgoalQuickMetaOpen = !_subgoalQuickMetaOpen;
        _host.querySelector('#g27-sg-meta-drawer')?.classList.toggle('hidden', !_subgoalQuickMetaOpen);
        _host.querySelector('#g27-sg-meta-toggle')?.classList.toggle('active', _subgoalQuickMetaOpen);
        return;
      }

      if (t.closest('#g27-tt-star-btn')) {
        _todayTaskStar = !_todayTaskStar;
        const btn = _host.querySelector('#g27-tt-star-btn');
        if (btn) btn.classList.toggle('active', _todayTaskStar);
        _host.querySelector('#g27-tt-opts-toggle')?.classList.toggle('active', _todayTaskOptsOpen || Boolean(_todayTaskStar || _todayTaskGoalId));
        return;
      }

      if (t.closest('#g27-tt-carryover-btn')) {
        const todayYMD = _core.time.toLocalYMD();
        let moved = 0;
        (_data.todayTasks || []).forEach((item) => {
          if (!item.done && item.date && item.date < todayYMD) {
            item.date = todayYMD;
            moved += 1;
          }
        });
        if (moved > 0) {
          await _core.storage.save(_data);
          render();
          _core.ui.toast(`✓ تم ترحيل ${moved} مهام غير مكتملة إلى اليوم.`, 'success', 2400);
        }
        return;
      }

      const ttToggle = t.closest('[data-g27-tt-toggle]');
      if (ttToggle) {
        const item = (_data.todayTasks || []).find((x) => x.id === ttToggle.dataset.g27TtToggle);
        if (item) {
          item.done = !item.done;
          item.doneAt = item.done ? new Date().toISOString() : null;
          if (item.done) playSoundTick();
          _core.ui.haptic(14);
          patchTodayTasksCardOnly();
          await _core.storage.save(_data);
        }
        return;
      }

      const ttEdit = t.closest('[data-g27-tt-edit]');
      if (ttEdit) {
        _editingTodayTaskId = ttEdit.dataset.g27TtEdit;
        patchTodayTasksCardOnly();
        setTimeout(() => _host?.querySelector('#g27-tt-edit-input')?.focus(), 20);
        return;
      }

      if (t.closest('#g27-tt-edit-cancel')) {
        _editingTodayTaskId = null;
        patchTodayTasksCardOnly();
        return;
      }

      const ttDel = t.closest('[data-g27-tt-del]');
      if (ttDel) {
        _data.todayTasks = (_data.todayTasks || []).filter((x) => x.id !== ttDel.dataset.g27TtDel);
        if (_editingTodayTaskId === ttDel.dataset.g27TtDel) _editingTodayTaskId = null;
        patchTodayTasksCardOnly();
        await _core.storage.save(_data);
        return;
      }

      const ttLog = t.closest('[data-g27-tt-log]');
      if (ttLog) {
        const item = (_data.todayTasks || []).find((x) => x.id === ttLog.dataset.g27TtLog);
        if (item) {
          const hasLinkedGoal = Boolean(item.goalId && _data.goals.some((g) => g.id === item.goalId && g.status === 'active'));
          openQuickWorkSheet({
            mode: hasLinkedGoal ? 'goal' : 'free',
            goalId: hasLinkedGoal ? item.goalId : '',
            freeTitle: hasLinkedGoal ? '' : item.text,
            note: hasLinkedGoal ? item.text : '',
            minutes: 30,
          });
        }
        return;
      }

      // أحداث المسجّل التفاعلي «أنجزت إيه النهاردة؟»
      if (t.closest('#g27-ci-reopen-bar')) {
        _checkinDisplay = 'open';
        _checkinStep = 'ask';
        _ciTags = [];
        render();
        return;
      }
      if (t.closest('#g27-ci-minimize')) {
        _checkinDisplay = 'minimized';
        _checkinStep = 'ask';
        render();
        return;
      }
      const ciBranch = t.closest('[data-g27-ci-branch]');
      if (ciBranch) {
        _checkinStep = ciBranch.dataset.g27CiBranch;
        _ciTags = [];
        _ciMarkDone = false;
        render();
        return;
      }

      const ciWasteBtn = t.closest('[data-g27-ci-waste]');
      if (ciWasteBtn) {
        _ciWasteCat = ciWasteBtn.dataset.g27CiWaste;
        _host.querySelectorAll('[data-g27-ci-waste]').forEach((b) => {
          b.classList.toggle('selected', b.dataset.g27CiWaste === _ciWasteCat);
        });
        return;
      }
      const ciDur = t.closest('[data-ci-dur]');
      if (ciDur) {
        _ciDuration = Number(ciDur.dataset.ciDur) || 30;
        patchDurationPillsOnly('ci', _ciDuration);
        return;
      }
      const ciPickTag = t.closest('[data-ci-pick-tag]');
      if (ciPickTag) {
        const tag = _core.hashtags.cleanTagLabel(ciPickTag.dataset.ciPickTag);
        if (tag) {
          _ciTags = _core.hashtags.deduplicateTags([..._ciTags, tag]);
          const k = _checkinStep === 'waste' ? 'waste' : _checkinStep === 'other' ? 'note' : 'work';
          patchTagPickerDOM('ci', k, _ciTags);
        }
        return;
      }
      const ciRmTag = t.closest('[data-ci-rm-tag]');
      if (ciRmTag) {
        _ciTags.splice(Number(ciRmTag.dataset.ciRmTag), 1);
        const k = _checkinStep === 'waste' ? 'waste' : _checkinStep === 'other' ? 'note' : 'work';
        patchTagPickerDOM('ci', k, _ciTags);
        return;
      }
      if (t.closest('#g27-ci-restday-btn')) {
        const now = new Date().toISOString();
        _data.logs.unshift({
          id: _core.id('l27'),
          date: _core.time.toLocalYMD(),
          kind: 'note',
          goalId: '',
          taskId: '',
          minutes: 0,
          wasteCategory: '',
          hashtags: ['راحة'],
          note: 'يوم راحة والتقاط أنفاس',
          createdAt: now,
        });
        rememberTagsForKind('note', ['راحة']);
        await _core.storage.save(_data);
        _ciLastSummary = 'سُجّل يوم راحة بهدوء (#راحة) — شحن الطاقة جزء من الإنجاز.';
        _checkinStep = 'done';
        render();
        return;
      }

      if (
        t.closest('#g27-new-goal-btn') ||
        t.closest('#g27-empty-goals-btn') ||
        t.closest('#g27-empty-today-goal') ||
        t.closest('#g27-today-add-goal') ||
        t.closest('#g27-diary-add-goal')
      ) {
        openGoalForm();
        return;
      }

      if (t.closest('#g27-toggle-gfilters')) {
        _goalsFiltersOpen = !_goalsFiltersOpen;
        render();
        return;
      }
      const gFilt = t.closest('[data-g27-gfilter]');
      if (gFilt) {
        _goalFilter = gFilt.dataset.g27Gfilter;
        render();
        return;
      }
      const pFilt = t.closest('[data-g27-pfilter]');
      if (pFilt) {
        _goalPillarFilter = pFilt.dataset.g27Pfilter;
        render();
        return;
      }

      // أحداث صفحة تفاصيل الهدف والأهداف الفرعية
      if (t.closest('#g27-detail-back-btn')) {
        closeGoalDetail();
        return;
      }
      if (t.closest('#g27-detail-edit-meta') && _activeGoalId) {
        openGoalForm(_activeGoalId);
        return;
      }
      if (t.closest('#g27-open-new-subgoal-btn') && _activeGoalId) {
        openSubgoalEditor(_activeGoalId, null);
        return;
      }
      if (t.closest('#g27-detail-quick-log') && _activeGoalId) {
        openQuickWorkSheet({ mode: 'goal', goalId: _activeGoalId, minutes: 30 });
        return;
      }
      const statusBtn = t.closest('[data-g27-goal-status]');
      if (statusBtn && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        if (g) {
          const wasCompleted = g.status === 'completed';
          g.status = statusBtn.dataset.g27GoalStatus;
          g.updatedAt = new Date().toISOString();
          await _core.storage.save(_data);
          render();
          if (g.status === 'completed' && !wasCompleted) {
            triggerBigCelebration(g, computeGoalStats(g, _data.logs));
          } else {
            _core.ui.haptic(14);
          }
        }
        return;
      }
      if (t.closest('#g27-detail-pin-btn') && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        if (g) {
          g.pinned = !g.pinned;
          await _core.storage.save(_data);
          render();
        }
        return;
      }
      if (t.closest('#g27-detail-delete-btn') && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        const ok = await _core.ui.modal({
          title: 'حذف الهدف',
          message: `هل تريد حذف هدف «${g?.title || ''}» وخطته وأهدافه الفرعية؟`,
          confirmText: 'حذف الهدف',
          danger: true,
        });
        if (ok) {
          _data.goals = _data.goals.filter((x) => x.id !== _activeGoalId);
          await _core.storage.save(_data);
          closeGoalDetail();
          _core.ui.toast('تم حذف الهدف.', 'info');
        }
        return;
      }

      const toggleTask = t.closest('[data-g27-toggle-task]');
      if (toggleTask && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        const task = g && (g.tasks || []).find((x) => x.id === toggleTask.dataset.g27ToggleTask);
        if (task) {
          task.done = !task.done;
          task.doneAt = task.done ? new Date().toISOString() : null;
          if (task.done) {
            await finalizeSubgoalCompletion(g, task);
          } else {
            _core.ui.haptic(10);
            await revertSubgoalCompletion(g, task);
          }
        }
        return;
      }

      const editTask = t.closest('[data-g27-edit-task]');
      if (editTask && _activeGoalId) {
        openSubgoalEditor(_activeGoalId, editTask.dataset.g27EditTask);
        return;
      }

      const delTask = t.closest('[data-g27-del-task]');
      if (delTask && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        if (g) {
          g.tasks = (g.tasks || []).filter((x) => x.id !== delTask.dataset.g27DelTask);
          g.updatedAt = new Date().toISOString();
          patchGoalTasksAndHeaderOnly();
          await _core.storage.save(_data);
        }
        return;
      }

      const logThisTask = t.closest('[data-g27-log-this-task]');
      if (logThisTask && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        const tk = g && (g.tasks || []).find((x) => x.id === logThisTask.dataset.g27LogThisTask);
        openQuickWorkSheet({
          mode: 'goal',
          goalId: _activeGoalId,
          taskId: logThisTask.dataset.g27LogThisTask,
          minutes: tk && tk.estMinutes > 0 && tk.estMinutes <= 180 ? tk.estMinutes : 30,
        });
        return;
      }

      // أحداث محرر الهدف الفرعي
      if (t.closest('#g27-sg-back') || t.closest('#g27-sg-cancel')) {
        closeSubgoalEditor();
        return;
      }
      if (t.closest('#g27-sg-top-save') || t.closest('#g27-sg-bottom-save')) {
        await saveSubgoalEditor();
        return;
      }
      const sgPrio = t.closest('[data-g27-sg-prio]');
      if (sgPrio && _subgoalDraft) {
        _subgoalDraft.priority = sgPrio.dataset.g27SgPrio;
        _host.querySelectorAll('[data-g27-sg-prio]').forEach((b) => {
          b.classList.toggle('selected', b.dataset.g27SgPrio === _subgoalDraft.priority);
        });
        return;
      }
      const sgHP = t.closest('[data-g27-sg-hpreset]');
      if (sgHP && _subgoalDraft) {
        const hrs = Number(sgHP.dataset.g27SgHpreset) || 1;
        _subgoalDraft.estHours = hrs;
        _subgoalDraft.estMins = 0;
        const hInp = _host.querySelector('#g27-sg-hours');
        const mInp = _host.querySelector('#g27-sg-mins');
        if (hInp) hInp.value = String(hrs);
        if (mInp) mInp.value = '0';
        _host.querySelectorAll('[data-g27-sg-hpreset]').forEach((b) => {
          b.classList.toggle('selected', Number(b.dataset.g27SgHpreset) === hrs);
        });
        return;
      }

      // أحداث محرر اليومية المسجّلة
      const editLogBtn = t.closest('[data-g27-edit-log]');
      if (editLogBtn) {
        openLogEditor(editLogBtn.dataset.g27EditLog, 'diary');
        return;
      }
      const editLogFromGoal = t.closest('[data-g27-edit-log-from-goal]');
      if (editLogFromGoal) {
        openLogEditor(editLogFromGoal.dataset.g27EditLogFromGoal, 'goal-detail');
        return;
      }
      if (t.closest('#g27-le-back') || t.closest('#g27-le-cancel')) {
        closeLogEditor();
        return;
      }
      if (t.closest('#g27-le-top-save') || t.closest('#g27-le-bottom-save')) {
        await saveLogEditor();
        return;
      }
      const leKind = t.closest('[data-g27-le-kind]');
      if (leKind && _logEditDraft) {
        syncLogEditInputs();
        _logEditDraft.kind = leKind.dataset.g27LeKind;
        render();
        return;
      }
      const leWaste = t.closest('[data-g27-le-waste]');
      if (leWaste && _logEditDraft) {
        _logEditDraft.wasteCategory = leWaste.dataset.g27LeWaste;
        const cInp = _host.querySelector('#g27-le-waste-custom');
        if (cInp) cInp.value = '';
        _host.querySelectorAll('[data-g27-le-waste]').forEach((b) => {
          b.classList.toggle('selected', b.dataset.g27LeWaste === _logEditDraft.wasteCategory);
        });
        return;
      }
      const lePickTag = t.closest('[data-le-pick-tag]');
      if (lePickTag && _logEditDraft) {
        const tag = _core.hashtags.cleanTagLabel(lePickTag.dataset.lePickTag);
        if (tag) {
          _logEditDraft.hashtags = _core.hashtags.deduplicateTags([..._logEditDraft.hashtags, tag]);
          patchTagPickerDOM('le', _logEditDraft.kind, _logEditDraft.hashtags);
        }
        return;
      }
      const leRmTag = t.closest('[data-le-rm-tag]');
      if (leRmTag && _logEditDraft) {
        _logEditDraft.hashtags.splice(Number(leRmTag.dataset.leRmTag), 1);
        patchTagPickerDOM('le', _logEditDraft.kind, _logEditDraft.hashtags);
        return;
      }
      if (t.closest('#le-add-tag-btn') && _logEditDraft) {
        const inp = _host.querySelector('#le-tag-input');
        if (inp && inp.value.trim()) {
          const clean = _core.hashtags.cleanTagLabel(inp.value);
          if (clean) {
            _logEditDraft.hashtags = _core.hashtags.deduplicateTags([..._logEditDraft.hashtags, clean]);
            inp.value = '';
            patchTagPickerDOM('le', _logEditDraft.kind, _logEditDraft.hashtags);
            inp.focus();
          }
        }
        return;
      }

      // أحداث نموذج الهدف
      if (t.closest('#g27-gf-back') || t.closest('#g27-gf-cancel')) {
        await requestCloseGoalForm();
        return;
      }
      if (t.closest('#g27-gf-top-save') || t.closest('#g27-gf-bottom-save')) {
        await saveGoalForm();
        return;
      }
      const gfPil = t.closest('[data-g27-gf-pillar]');
      if (gfPil && _goalFormDraft) {
        syncGoalFormInputs();
        _goalFormDraft.pillar = gfPil.dataset.g27GfPillar;
        _host.querySelectorAll('[data-g27-gf-pillar]').forEach((b) => {
          b.classList.toggle('selected', b.dataset.g27GfPillar === _goalFormDraft.pillar);
        });
        return;
      }

      // أحداث تبويب اليوميات
      if (t.closest('#g27-diary-prev')) {
        _diaryDate = shiftYMD(_core, _diaryDate || _core.time.toLocalYMD(), -1);
        _diaryTagFilter = '';
        render();
        return;
      }
      if (t.closest('#g27-diary-next')) {
        const next = shiftYMD(_core, _diaryDate || _core.time.toLocalYMD(), 1);
        if (next <= _core.time.toLocalYMD()) {
          _diaryDate = next;
          _diaryTagFilter = '';
          render();
        }
        return;
      }
      if (t.closest('#g27-diary-today')) {
        _diaryDate = _core.time.toLocalYMD();
        _diaryTagFilter = '';
        render();
        return;
      }

      const kindBtn = t.closest('[data-g27-kind]');
      if (kindBtn) {
        _composerKind = kindBtn.dataset.g27Kind;
        _composerTags = [];
        render();
        return;
      }

      const dDur = t.closest('[data-diary-dur]');
      if (dDur) {
        _composerDuration = Number(dDur.dataset.diaryDur) || 30;
        patchDurationPillsOnly('diary', _composerDuration);
        return;
      }

      const wasteBtn = t.closest('[data-g27-waste-cat]');
      if (wasteBtn) {
        _composerWasteCat = wasteBtn.dataset.g27WasteCat;
        _host.querySelectorAll('[data-g27-waste-cat]').forEach((btn) => {
          btn.classList.toggle('selected', btn.dataset.g27WasteCat === _composerWasteCat);
        });
        return;
      }

      const dPickTag = t.closest('[data-diary-pick-tag]');
      if (dPickTag) {
        const tag = _core.hashtags.cleanTagLabel(dPickTag.dataset.diaryPickTag);
        if (tag) {
          _composerTags = _core.hashtags.deduplicateTags([..._composerTags, tag]);
          patchTagPickerDOM('diary', _composerKind, _composerTags);
        }
        return;
      }
      const dRmTag = t.closest('[data-diary-rm-tag]');
      if (dRmTag) {
        _composerTags.splice(Number(dRmTag.dataset.diaryRmTag), 1);
        patchTagPickerDOM('diary', _composerKind, _composerTags);
        return;
      }
      if (t.closest('#diary-add-tag-btn')) {
        const inp = _host.querySelector('#diary-tag-input');
        if (inp && inp.value.trim()) {
          const clean = _core.hashtags.cleanTagLabel(inp.value);
          if (clean) {
            _composerTags = _core.hashtags.deduplicateTags([..._composerTags, clean]);
            inp.value = '';
            patchTagPickerDOM('diary', _composerKind, _composerTags);
            inp.focus();
          }
        }
        return;
      }

      const dTagFilter = t.closest('[data-g27-dtag]');
      if (dTagFilter) {
        _diaryTagFilter = dTagFilter.dataset.g27Dtag || '';
        render();
        return;
      }

      const delLog = t.closest('[data-g27-del-log]');
      if (delLog) {
        _data.logs = _data.logs.filter((l) => l.id !== delLog.dataset.g27DelLog);
        await _core.storage.save(_data);
        render();
        _core.ui.toast('تم حذف القيد من اليوميات.', 'info', 1800);
        return;
      }

      const rateBtn = t.closest('[data-g27-rate]');
      if (rateBtn) {
        const rating = Number(rateBtn.dataset.g27Rate) || 3;
        const ymd = _diaryDate || _core.time.toLocalYMD();
        const cur = _data.dayCloseouts[ymd] || { rating: 0, highlight: '' };
        const hlInput = _host.querySelector('#g27-closeout-highlight');
        _data.dayCloseouts[ymd] = {
          rating,
          highlight: hlInput ? hlInput.value.trim() : cur.highlight,
          updatedAt: new Date().toISOString(),
        };
        _core.ui.haptic(14);
        _host.querySelectorAll('[data-g27-rate]').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.g27Rate) <= rating);
        });
        await _core.storage.save(_data);
        return;
      }

      const trBtn = t.closest('[data-g27-trange]');
      if (trBtn) {
        _trackRange = trBtn.dataset.g27Trange;
        render();
        return;
      }

      // جسور التكامل الذكي مع المنصات الأخرى
      const wasteToDh = t.closest('[data-g27-waste-to-dhunub]');
      if (wasteToDh) {
        const log = _data.logs.find((l) => l.id === wasteToDh.dataset.g27WasteToDhunub);
        if (log) {
          _core.intents.send('dhunub', 'create-entry', {
            title: `تضييع ${formatMinutes(log.minutes)} على ${log.wasteCategory || 'التشتّت'}`,
            category: 'time_wealth',
            details: log.note || `رُصد في يوميات أهداف 2027 بتاريخ ${log.date} لمدة ${formatMinutes(log.minutes)}.`,
            triggers: ['التصفح العشوائي'],
            hashtags: log.hashtags || (log.wasteCategory ? [log.wasteCategory] : []),
            date: log.date,
            sourceRef: { platformId: 'goals2027', type: 'diary', id: log.id, date: log.date, label: `${log.wasteCategory} (${formatMinutes(log.minutes)})` },
          });
        }
        return;
      }

      if (t.closest('#g27-detail-send-shukr') && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        if (g) {
          const st = computeGoalStats(g, _data.logs);
          flushPlanAutoSaveNow();
          _core.intents.send('shukr', 'add-story', {
            title: g.status === 'completed' ? `توفيق الله في إتمام هدف: ${g.title}` : `توفيق وتيسير في هدف: ${g.title}`,
            body: `وصلت بحمد الله إلى ${st.progress}% (${formatMinutes(st.loggedMinutes)} من العمل المركّز و${st.doneTasks} أهداف فرعية مكتملة).`,
            category: 'tawfiq',
            hashtags: ['أهداف 2027', getPillarObj(g.pillar).label],
            sourceRef: { platformId: 'goals2027', type: 'goal', id: g.id, label: g.title },
          });
        }
        return;
      }

      if (t.closest('#g27-detail-send-basira') && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        if (g) {
          flushPlanAutoSaveNow();
          _core.intents.send('basira', 'distill-experience', {
            title: `درس من مسار: ${g.title}`,
            situation: g.plan || g.why || '',
            domain: 'decisions',
            hashtags: ['أهداف 2027', getPillarObj(g.pillar).label],
            sourceRef: { platformId: 'goals2027', type: 'goal', id: g.id, label: g.title },
          });
        }
        return;
      }

      if (t.closest('#g27-closeout-to-shukr')) {
        const ymd = _diaryDate || _core.time.toLocalYMD();
        const ds = computeDayStats(ymd, _data);
        const hl = _host.querySelector('#g27-closeout-highlight')?.value.trim();
        _core.intents.send('shukr', 'add-gratitude', {
          text: hl || `التوفيق لإنجاز ${formatMinutes(ds.workMin)} من العمل المركّز اليوم`,
          category: 'tawfiq',
        });
        return;
      }

      if (t.closest('#g27-closeout-to-basira')) {
        const ymd = _diaryDate || _core.time.toLocalYMD();
        const ds = computeDayStats(ymd, _data);
        const hl = _host.querySelector('#g27-closeout-highlight')?.value.trim();
        _core.intents.send('basira', 'distill-experience', {
          title: hl ? hl.slice(0, 56) : `خلاصة يوم ${ymd}`,
          situation: `مُثمر: ${formatMinutes(ds.workMin)} • ضائع: ${formatMinutes(ds.wasteMin)}. ${hl || ''}`,
          domain: 'time_wealth',
          hashtags: ['مراجعة يومية'],
        });
        return;
      }

      const jumpDay = t.closest('[data-g27-jump-day]');
      if (jumpDay) {
        _diaryDate = jumpDay.dataset.g27JumpDay;
        _diaryTagFilter = '';
        _activeTab = 'diary';
        render();
      }
    };

    const onSubmit = async (ev) => {
      const formId = ev.target.id;

      // حفظ تعديل مهمة يومية inline
      if (ev.target.dataset && ev.target.dataset.g27TtEditForm) {
        ev.preventDefault();
        const id = ev.target.dataset.g27TtEditForm;
        const val = _host.querySelector('#g27-tt-edit-input')?.value.trim() || '';
        if (val) {
          const item = (_data.todayTasks || []).find((x) => x.id === id);
          if (item) {
            item.text = val;
            await _core.storage.save(_data);
          }
        }
        _editingTodayTaskId = null;
        patchTodayTasksCardOnly();
        return;
      }

      // إضافة مهمة يومية جديدة في «☑️ مهمات اليوم»
      if (formId === 'g27-add-today-task-form') {
        ev.preventDefault();
        const inp = _host.querySelector('#g27-tt-input');
        const text = inp ? inp.value.trim() : '';
        if (!text) {
          _core.ui.toast('اكتب نص مهمة اليوم أولاً.', 'warning');
          return;
        }
        _data.todayTasks = Array.isArray(_data.todayTasks) ? _data.todayTasks : [];
        _data.todayTasks.unshift({
          id: _core.id('tt27'),
          date: _core.time.toLocalYMD(),
          text,
          goalId: _todayTaskGoalId || '',
          priority: Boolean(_todayTaskStar),
          done: false,
          createdAt: new Date().toISOString(),
          doneAt: null,
        });
        inp.value = '';
        _todayTaskStar = false;
        const starBtn = _host.querySelector('#g27-tt-star-btn');
        if (starBtn) starBtn.classList.remove('active');
        _core.ui.haptic(14);
        patchTodayTasksCardOnly();
        await _core.storage.save(_data);
        inp.focus();
        return;
      }

      if (formId === 'g27-qw-form') {
        ev.preventDefault();
        const hVal = Number(_host.querySelector('#g27-qw-hours')?.value || 0);
        const mVal = Number(_host.querySelector('#g27-qw-mins')?.value || 0);
        const totalMin = combineHoursMinutes(hVal, mVal, MAX_LOG_HOURS);
        if (totalMin < 1) {
          _core.ui.toast('أدخل مدة العمل (دقيقة واحدة على الأقل).', 'warning');
          _host.querySelector('#g27-qw-mins')?.focus();
          return;
        }

        const note = _host.querySelector('#g27-qw-note')?.value.trim() || '';
        const freeTitle = _host.querySelector('#g27-qw-free-title')?.value.trim() || '';
        const pendingTag = _host.querySelector('#qw-tag-input')?.value.trim() || '';
        if (pendingTag) {
          const clean = _core.hashtags.cleanTagLabel(pendingTag);
          if (clean) _qwTags = _core.hashtags.deduplicateTags([..._qwTags, clean]);
        }
        const inlineTags = extractInlineTags(_core, `${freeTitle} ${note}`);
        const finalTags = _core.hashtags.deduplicateTags([..._qwTags, ...inlineTags]);

        const todayYMD = _core.time.toLocalYMD();
        const now = new Date().toISOString();
        let targetGoal = null;
        let targetTask = null;
        let labelForToast = '';

        if (_qwMode === 'goal') {
          targetGoal = _data.goals.find((x) => x.id === _qwGoalId) || null;
          if (!targetGoal) {
            _core.ui.toast('اختر هدفاً أو بدّل إلى «كتابة حرة».', 'warning');
            return;
          }
          if (_qwTaskId) {
            targetTask = (targetGoal.tasks || []).find((x) => x.id === _qwTaskId) || null;
          }
          labelForToast = targetTask ? `${targetGoal.title} — ${targetTask.text}` : targetGoal.title;
        } else {
          if (!freeTitle && !note) {
            _core.ui.toast('اكتب ما اشتغلت عليه أولاً.', 'warning');
            _host.querySelector('#g27-qw-free-title')?.focus();
            return;
          }
          labelForToast = freeTitle || note.slice(0, 48);
        }

        _data.logs.unshift({
          id: _core.id('l27'),
          date: todayYMD,
          kind: 'work',
          goalId: targetGoal ? targetGoal.id : '',
          taskId: targetTask ? targetTask.id : '',
          freeTitle: targetGoal ? '' : freeTitle,
          minutes: totalMin,
          wasteCategory: '',
          hashtags: finalTags,
          note,
          createdAt: now,
        });

        const shouldMarkTaskDone = Boolean(targetGoal && targetTask && _qwMarkDone && !targetTask.done);
        if (shouldMarkTaskDone) {
          targetTask.done = true;
          targetTask.doneAt = now;
          targetGoal.updatedAt = now;
        }

        rememberTagsForKind('work', finalTags);
        _qwOpen = false;
        _qwTags = [];
        _qwTaskId = '';
        _qwFreeTitle = '';
        _qwNote = '';
        _qwMarkDone = false;

        await _core.storage.save(_data);
        render();

        triggerSmallCelebration(
          `+${formatMinutes(totalMin)} عمل مركّز!`,
          labelForToast
        );

        if (shouldMarkTaskDone) {
          await finalizeSubgoalCompletion(targetGoal, targetTask, { skipAutoCredit: true });
        }
        return;
      }

      if (formId === 'g27-subgoal-editor-form') {
        ev.preventDefault();
        await saveSubgoalEditor();
        return;
      }

      if (formId === 'g27-log-editor-form') {
        ev.preventDefault();
        await saveLogEditor();
        return;
      }

      if (formId === 'g27-ci-waste-form' || formId === 'g27-ci-other-form') {
        ev.preventDefault();
        const todayYMD = _core.time.toLocalYMD();
        const now = new Date().toISOString();
        const note = _host.querySelector('#g27-ci-note')?.value.trim() || '';
        const pendingTag = _host.querySelector('#ci-tag-input')?.value.trim() || '';
        if (pendingTag) {
          const clean = _core.hashtags.cleanTagLabel(pendingTag);
          if (clean) _ciTags = _core.hashtags.deduplicateTags([..._ciTags, clean]);
        }
        const inlineTags = extractInlineTags(_core, note);
        const finalTags = _core.hashtags.deduplicateTags([..._ciTags, ...inlineTags]);

        if (formId === 'g27-ci-work-form') {
          const g = _data.goals.find((x) => x.id === _ciGoalId);
          if (!g) return;
          const mins = Math.max(1, Number(_host.querySelector('#ci-custom-min')?.value || _ciDuration) || 30);
          _data.logs.unshift({
            id: _core.id('l27'),
            date: todayYMD,
            kind: 'work',
            goalId: g.id,
            taskId: _ciTaskId || '',
            minutes: mins,
            wasteCategory: '',
            hashtags: finalTags,
            note,
            createdAt: now,
          });
          if (_ciTaskId && _ciMarkDone) {
            const tk = (g.tasks || []).find((x) => x.id === _ciTaskId);
            if (tk && !tk.done) {
              tk.done = true;
              tk.doneAt = now;
              g.updatedAt = now;
            }
          }
          rememberTagsForKind('work', finalTags);
          _ciLastSummary = `أُضيف ${formatMinutes(mins)} على «${g.title}»`;
        } else if (formId === 'g27-ci-waste-form') {
          const mins = Math.max(1, Number(_host.querySelector('#ci-custom-min')?.value || _ciDuration) || 30);
          const autoTag = _ciWasteCat ? [_ciWasteCat] : [];
          const mergedWasteTags = _core.hashtags.deduplicateTags([...finalTags, ...autoTag]);
          _data.logs.unshift({
            id: _core.id('l27'),
            date: todayYMD,
            kind: 'waste',
            goalId: '',
            taskId: '',
            minutes: mins,
            wasteCategory: _ciWasteCat || 'وقت ضائع',
            hashtags: mergedWasteTags,
            note,
            createdAt: now,
          });
          rememberTagsForKind('waste', mergedWasteTags);
          _ciLastSummary = `تم رصد ${formatMinutes(mins)} (${_ciWasteCat}) بصدق`;
        } else {
          if (!note && finalTags.length === 0) {
            _core.ui.toast('اكتب سطراً أو اختر هاشتاج أولاً.', 'warning');
            return;
          }
          _data.logs.unshift({
            id: _core.id('l27'),
            date: todayYMD,
            kind: 'note',
            goalId: '',
            taskId: '',
            minutes: 0,
            wasteCategory: '',
            hashtags: finalTags,
            note: note || finalTags.map((t) => `#${t}`).join(' '),
            createdAt: now,
          });
          rememberTagsForKind('note', finalTags);
          _ciLastSummary = 'تم حفظ تقييد اليوم في يومياتك';
        }

        _ciTags = [];
        _ciTaskId = '';
        _ciMarkDone = false;
        _checkinStep = 'done';
        await _core.storage.save(_data);
        playSoundSoftSave();
        _core.ui.haptic(14);
        render();
        return;
      }

      if (formId === 'g27-add-task-form' && _activeGoalId) {
        ev.preventDefault();
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        const inp = _host.querySelector('#g27-new-task-input');
        const phaseInp = _host.querySelector('#g27-new-task-phase');
        const estHInp = _host.querySelector('#g27-new-task-est-hours');
        const estMInp = _host.querySelector('#g27-new-task-est-mins');
        const text = inp ? inp.value.trim() : '';
        if (!g || !text) {
          _core.ui.toast('اكتب عنوان الهدف الفرعي أولاً.', 'warning');
          return;
        }
        const estMinutes = combineHoursMinutes(
          estHInp ? estHInp.value : 0,
          estMInp ? estMInp.value : 0,
          MAX_SUBGOAL_HOURS
        );
        g.tasks = Array.isArray(g.tasks) ? g.tasks : [];
        g.tasks.push({
          id: _core.id('t27'),
          text,
          phase: phaseInp ? phaseInp.value.trim() : '',
          estMinutes,
          notes: '',
          deadline: '',
          priority: 'normal',
          done: false,
          createdAt: new Date().toISOString(),
          doneAt: null,
        });
        g.updatedAt = new Date().toISOString();
        inp.value = '';
        if (estHInp) estHInp.value = '';
        if (estMInp) estMInp.value = '';
        _core.ui.haptic(12);
        patchGoalTasksAndHeaderOnly();
        await _core.storage.save(_data);
        inp.focus();
      } else if (formId === 'g27-diary-composer') {
        ev.preventDefault();
        const ymd = _diaryDate || _core.time.toLocalYMD();
        const noteEl = _host.querySelector('#g27-log-note');
        const note = noteEl ? noteEl.value.trim() : '';
        const pendingTag = _host.querySelector('#diary-tag-input')?.value.trim() || '';
        if (pendingTag) {
          const clean = _core.hashtags.cleanTagLabel(pendingTag);
          if (clean) _composerTags = _core.hashtags.deduplicateTags([..._composerTags, clean]);
        }
        const inlineTags = extractInlineTags(_core, note);
        const finalTags = _core.hashtags.deduplicateTags([..._composerTags, ...inlineTags]);

        const customMinEl = _host.querySelector('#diary-custom-min');
        const mins = Math.max(1, Number(customMinEl ? customMinEl.value : _composerDuration) || 15);
        const now = new Date().toISOString();

        if (_composerKind === 'work') {
          const g = _data.goals.find((x) => x.id === _composerGoalId);
          if (!g) {
            _core.ui.toast('أضف هدفاً أولاً لتسجيل العمل عليه.', 'warning');
            return;
          }
          _data.logs.unshift({
            id: _core.id('l27'),
            date: ymd,
            kind: 'work',
            goalId: g.id,
            taskId: _composerTaskId || '',
            minutes: mins,
            wasteCategory: '',
            hashtags: finalTags,
            note,
            createdAt: now,
          });
          if (_composerTaskId && _composerMarkDone) {
            const task = (g.tasks || []).find((x) => x.id === _composerTaskId);
            if (task && !task.done) {
              task.done = true;
              task.doneAt = now;
              g.updatedAt = now;
            }
          }
          rememberTagsForKind('work', finalTags);
          _composerTags = [];
          _composerMarkDone = false;
          await _core.storage.save(_data);
          _core.ui.haptic(20);
          render();
          _core.ui.toast(`✓ تم تسجيل ${formatMinutes(mins)} على «${g.title}»`, 'success', 2400);
        } else if (_composerKind === 'waste') {
          const customCat = _host.querySelector('#g27-log-waste-custom')?.value.trim();
          const category = customCat || _composerWasteCat || 'وقت ضائع';
          const mergedTags = _core.hashtags.deduplicateTags([...finalTags, category]);
          _data.logs.unshift({
            id: _core.id('l27'),
            date: ymd,
            kind: 'waste',
            goalId: '',
            taskId: '',
            minutes: mins,
            wasteCategory: category,
            hashtags: mergedTags,
            note,
            createdAt: now,
          });
          rememberTagsForKind('waste', mergedTags);
          _composerTags = [];
          await _core.storage.save(_data);
          _core.ui.haptic(14);
          render();
          _core.ui.toast(`تم رصد ${formatMinutes(mins)} (${category})`, 'info', 2400);
        } else {
          if (!note && finalTags.length === 0) {
            _core.ui.toast('اكتب ما حدث اليوم في المذكّرة أولاً.', 'warning');
            return;
          }
          _data.logs.unshift({
            id: _core.id('l27'),
            date: ymd,
            kind: 'note',
            goalId: '',
            taskId: '',
            minutes: 0,
            wasteCategory: '',
            hashtags: finalTags,
            note: note || finalTags.map((t) => `#${t}`).join(' '),
            createdAt: now,
          });
          rememberTagsForKind('note', finalTags);
          _composerTags = [];
          await _core.storage.save(_data);
          _core.ui.haptic(12);
          render();
          _core.ui.toast('تم حفظ اليومية بنجاح.', 'success', 2000);
        }
      } else if (formId === 'g27-closeout-form') {
        ev.preventDefault();
        const ymd = _diaryDate || _core.time.toLocalYMD();
        const cur = _data.dayCloseouts[ymd] || { rating: 0, highlight: '' };
        const hl = _host.querySelector('#g27-closeout-highlight')?.value.trim() || '';
        _data.dayCloseouts[ymd] = {
          rating: cur.rating || 4,
          highlight: hl,
          updatedAt: new Date().toISOString(),
        };
        await _core.storage.save(_data);
        _core.ui.haptic(16);
        _core.ui.toast('🌙 تم حفظ إغلاق اليوم وخلاصته.', 'success', 2200);
      }
    };

    const onChange = (ev) => {
      const id = ev.target.id;
      if (id === 'g27-log-goal-select') {
        _composerGoalId = ev.target.value;
        _composerTaskId = '';
        _composerMarkDone = false;
        patchDiaryComposerTaskSelect();
      } else if (id === 'g27-log-task-select') {
        _composerTaskId = ev.target.value;
        _composerMarkDone = false;
        patchDiaryComposerTaskSelect();
      } else if (id === 'g27-log-markdone') {
        _composerMarkDone = ev.target.checked;
      } else if (id === 'g27-qw-task-select') {
        _qwTaskId = ev.target.value;
        _qwMarkDone = false;
        patchQuickWorkSubgoalsDOM();
      } else if (id === 'g27-qw-markdone') {
        _qwMarkDone = ev.target.checked;

      } else if (id === 'g27-tt-goal-select') {
        _todayTaskGoalId = ev.target.value;
      } else if (id === 'g27-le-goal' && _logEditDraft) {
        _logEditDraft.goalId = ev.target.value;
        _logEditDraft.taskId = '';
        patchLogEditTaskSelect();
      } else if (id === 'g27-le-task' && _logEditDraft) {
        _logEditDraft.taskId = ev.target.value;
      } else if (id === 'g27-gf-pinned' && _goalFormDraft) {
        _goalFormDraft.pinned = ev.target.checked;
      }
    };

    const onInput = (ev) => {
      const id = ev.target.id;
      if (id === 'g27-detail-plan-input' && _activeGoalId) {
        const g = _data.goals.find((x) => x.id === _activeGoalId);
        if (!g) return;
        g.plan = ev.target.value;
        const pill = _host.querySelector('#g27-plan-autosave');
        if (pill) {
          pill.classList.remove('hidden');
          pill.classList.add('saving');
          pill.textContent = 'جارٍ الحفظ...';
        }
        clearTimeout(_planAutoSaveTimer);
        _planAutoSaveTimer = setTimeout(async () => {
          _planAutoSaveTimer = null;
          g.updatedAt = new Date().toISOString();
          await _core.storage.save(_data);
          const p2 = _host?.querySelector('#g27-plan-autosave');
          if (p2) {
            p2.classList.remove('saving');
            p2.textContent = '✓ حُفظت الخطة';
          }
        }, 380);
      } else if (id === 'diary-custom-min') {
        const v = Number(ev.target.value);
        if (v > 0) {
          _composerDuration = v;
          patchDurationPillsOnly('diary', _composerDuration);
        }
      } else if (id === 'g27-qw-hours') {
        _qwHours = Math.max(0, Math.min(MAX_LOG_HOURS, Number(ev.target.value || 0)));
        patchQuickWorkTimeDOM();
      } else if (id === 'g27-qw-mins') {
        _qwMins = Math.max(0, Math.min(59, Number(ev.target.value || 0)));
        patchQuickWorkTimeDOM();
      } else if (id === 'ci-custom-min') {
        const v = Number(ev.target.value);
        if (v > 0) {
          _ciDuration = v;
          patchDurationPillsOnly('ci', _ciDuration);
        }
      }
    };

    const onKeydown = (ev) => {
      const id = ev.target.id;
      if ((id === 'diary-tag-input' || id === 'ci-tag-input' || id === 'le-tag-input' || id === 'qw-tag-input') && (ev.key === 'Enter' || ev.key === ',' || ev.key === '،')) {
        ev.preventDefault();
        const val = ev.target.value.trim();
        if (!val) return;
        const clean = _core.hashtags.cleanTagLabel(val);
        if (!clean) return;
        ev.target.value = '';
        if (id === 'diary-tag-input') {
          _composerTags = _core.hashtags.deduplicateTags([..._composerTags, clean]);
          patchTagPickerDOM('diary', _composerKind, _composerTags);
        } else if (id === 'ci-tag-input') {
          _ciTags = _core.hashtags.deduplicateTags([..._ciTags, clean]);
          const k = _checkinStep === 'waste' ? 'waste' : _checkinStep === 'other' ? 'note' : 'work';
          patchTagPickerDOM('ci', k, _ciTags);
        } else if (id === 'le-tag-input' && _logEditDraft) {
          _logEditDraft.hashtags = _core.hashtags.deduplicateTags([..._logEditDraft.hashtags, clean]);
          patchTagPickerDOM('le', _logEditDraft.kind, _logEditDraft.hashtags);
        } else if (id === 'qw-tag-input') {
          _qwTags = _core.hashtags.deduplicateTags([..._qwTags, clean]);
          patchTagPickerDOM('qw', 'work', _qwTags);
        }
      }
    };

    _host.addEventListener('click', onClick);
    _host.addEventListener('submit', onSubmit);
    _host.addEventListener('change', onChange);
    _host.addEventListener('input', onInput);
    const onDocKeydown = (ev) => {
      if (ev.key === 'Escape') {
        const bigCel = document.getElementById('g27-big-celebrate-overlay');
        if (bigCel) {
          ev.stopPropagation();
          bigCel.remove();
          return;
        }
        if (_qwOpen) {
          ev.stopPropagation();
          closeQuickWorkSheet();
        }
      }
    };

    _host.addEventListener('keydown', onKeydown);
    document.addEventListener('keydown', onDocKeydown, true);

    _cleanupFns = [
      () => _host.removeEventListener('click', onClick),
      () => _host.removeEventListener('submit', onSubmit),
      () => _host.removeEventListener('change', onChange),
      () => _host.removeEventListener('input', onInput),
      () => _host.removeEventListener('keydown', onKeydown),
      () => document.removeEventListener('keydown', onDocKeydown, true),
    ];
  }

  /* ========================================================================
     عقد المنصة القياسي لـ ManasatCore v5.1
     ======================================================================== */
  const Goals2027Platform = {
    id: 'goals2027',
    name: 'أهداف 2027',
    subtitle: 'الأهداف، الخطط التفصيلية، ومهمات ويوميات التركيز',
    icon: '◎',
    version: '1.7.0',
    accent: '#0F6B7A',
    accentHover: '#0B5562',
    accentDark: '#4DC4D6',
    accentDarkHover: '#6CD2E2',
    accentSoft: 'rgba(15, 107, 122, 0.11)',
    accentBorder: 'rgba(15, 107, 122, 0.28)',

    styles: `
      [data-platform="goals2027"] {
        padding-bottom: calc(var(--bottom-nav-height) + var(--safe-bottom) + 6rem);
      }
      [data-platform="goals2027"] .g27-page-stack {
        display: flex;
        flex-direction: column;
        gap: 1.15rem;
      }
      [data-platform="goals2027"] .g27-mono {
        font-family: var(--font-mono);
        font-variant-numeric: tabular-nums;
      }
      [data-platform="goals2027"] .g27-tabs-bar {
        display: flex;
        gap: 0.45rem;
        overflow-x: auto;
        padding-bottom: 0.35rem;
        margin-bottom: 1rem;
        scrollbar-width: none;
      }
      [data-platform="goals2027"] .g27-tabs-bar::-webkit-scrollbar { display: none; }
      @media (max-width: 720px) {
        [data-platform="goals2027"] .g27-tabs-bar { display: none; }
      }

      /* ====================================================================
         1. Sculpted Luxury Minimalist Surfaces (Light, Dark, AMOLED)
         ==================================================================== */
      [data-platform="goals2027"] .g27-panel {
        position: relative;
        overflow: hidden;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: 22px;
        padding: 1.15rem 1.2rem;
        box-shadow: 0 4px 20px rgba(15, 28, 25, 0.045), 0 1px 2px rgba(15, 28, 25, 0.03);
      }
      [data-theme="dark"] [data-platform="goals2027"] .g27-panel,
      [data-theme="amoled"] [data-platform="goals2027"] .g27-panel {
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 8px 24px rgba(0, 0, 0, 0.32);
      }
      [data-platform="goals2027"] .g27-panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
      }
      [data-platform="goals2027"] .g27-sec-title {
        margin: 0;
        font-size: var(--text-base);
        font-weight: 700;
        color: var(--text-primary);
        letter-spacing: -0.015em;
      }
      [data-platform="goals2027"] .g27-sec-title-lg {
        margin: 0;
        font-size: calc(1.06rem * var(--font-scale));
        font-weight: 800;
        color: var(--text-primary);
        letter-spacing: -0.02em;
      }
      [data-platform="goals2027"] .g27-count-mono {
        font-family: var(--font-mono);
        font-variant-numeric: tabular-nums;
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--text-muted);
      }
      [data-platform="goals2027"] .g27-count-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 24px;
        height: 22px;
        padding: 0 0.48rem;
        border-radius: var(--radius-pill);
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        font-size: 0.7rem;
        font-weight: 700;
        color: var(--text-secondary);
      }
      [data-platform="goals2027"] .g27-add-pill-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.34rem 0.85rem;
        border-radius: var(--radius-pill);
        background: var(--accent-primary-soft);
        border: 1px solid var(--accent-primary-border);
        color: var(--accent-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-add-pill-btn:hover {
        background: var(--accent-primary);
        color: #FAF9F7;
        border-color: var(--accent-primary);
      }
      [data-platform="goals2027"] .g27-ghost-link {
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--text-secondary);
        padding: 0.25rem 0.5rem;
        border-radius: 8px;
        transition: color var(--dur-fast) var(--ease-calm), background var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-ghost-link:hover {
        background: var(--bg-surface-soft);
        color: var(--text-primary);
      }
      [data-platform="goals2027"] .g27-ghost-link.primary {
        color: var(--accent-primary);
        font-weight: 700;
      }
      [data-platform="goals2027"] .g27-soft-badge {
        display: inline-flex;
        align-items: center;
        padding: 0.22rem 0.65rem;
        border-radius: var(--radius-pill);
        font-size: 0.72rem;
        font-weight: 700;
        background: var(--bg-surface-soft);
        color: var(--text-secondary);
      }
      [data-platform="goals2027"] .g27-soft-badge.accent {
        background: var(--accent-primary-soft);
        color: var(--accent-primary);
      }
      [data-platform="goals2027"] .g27-soft-badge.gold {
        background: var(--accent-gold-soft);
        color: var(--accent-gold);
      }
      [data-platform="goals2027"] .g27-soft-badge.danger {
        background: var(--status-danger-soft);
        color: var(--status-danger);
      }

      /* ====================================================================
         2. SIGNATURE SCULPTED GOAL CARDS (Large, Airy, High-Craft Minimal)
         ==================================================================== */
      [data-platform="goals2027"] .g27-goals-list {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
        gap: 0.8rem;
      }
      [data-platform="goals2027"] .g27-goal-card {
        position: relative;
        overflow: hidden;
        min-height: 146px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 1.2rem 1.3rem 1.15rem;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: 22px;
        box-shadow: 0 8px 26px rgba(15, 107, 122, 0.065), 0 1px 3px rgba(15, 28, 25, 0.04);
        cursor: pointer;
        transition: transform var(--dur-normal) var(--ease-calm),
                    border-color var(--dur-normal) var(--ease-calm),
                    box-shadow var(--dur-normal) var(--ease-calm);
      }
      [data-theme="dark"] [data-platform="goals2027"] .g27-goal-card,
      [data-theme="amoled"] [data-platform="goals2027"] .g27-goal-card {
        background: linear-gradient(155deg, var(--bg-surface) 0%, var(--bg-surface-soft) 100%);
        border-color: rgba(77, 196, 214, 0.16);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 10px 28px rgba(0, 0, 0, 0.42);
      }
      [data-platform="goals2027"] .g27-goal-card:hover {
        transform: translateY(-2px);
        border-color: var(--accent-primary-border);
        box-shadow: 0 12px 32px rgba(15, 107, 122, 0.11), 0 2px 6px rgba(15, 28, 25, 0.05);
      }
      [data-platform="goals2027"] .g27-goal-card:active {
        transform: scale(0.988);
      }
      [data-platform="goals2027"] .g27-goal-card.is-completed {
        border-color: var(--status-success-border);
      }
      [data-platform="goals2027"] .g27-goal-aura {
        position: absolute;
        top: -42px;
        inset-inline-end: -42px;
        width: 155px;
        height: 155px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(15, 107, 122, 0.09) 0%, rgba(15, 107, 122, 0) 72%);
        pointer-events: none;
      }
      [data-theme="dark"] [data-platform="goals2027"] .g27-goal-aura,
      [data-theme="amoled"] [data-platform="goals2027"] .g27-goal-aura {
        background: radial-gradient(circle, rgba(77, 196, 214, 0.13) 0%, rgba(77, 196, 214, 0) 72%);
      }
      [data-platform="goals2027"] .g27-goal-top {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
      }
      [data-platform="goals2027"] .g27-goal-index-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.24rem 0.65rem;
        border-radius: var(--radius-pill);
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--text-secondary);
      }
      [data-platform="goals2027"] .g27-goal-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent-primary);
      }
      [data-platform="goals2027"] .g27-goal-card.is-pinned .g27-goal-dot {
        background: var(--accent-gold);
      }
      [data-platform="goals2027"] .g27-goal-card.is-completed .g27-goal-dot {
        background: var(--status-success);
      }
      [data-platform="goals2027"] .g27-ring-wrap {
        position: relative;
        width: 46px;
        height: 46px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      [data-platform="goals2027"] .g27-ring-svg {
        width: 46px;
        height: 46px;
        transform: rotate(-90deg);
      }
      [data-platform="goals2027"] .g27-ring-track {
        fill: none;
        stroke: var(--bg-surface-muted);
        stroke-width: 3.2;
      }
      [data-platform="goals2027"] .g27-ring-fill {
        fill: none;
        stroke: var(--accent-primary);
        stroke-width: 3.2;
        stroke-linecap: round;
        transition: stroke-dashoffset var(--dur-slow) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-goal-card.is-completed .g27-ring-fill {
        stroke: var(--status-success);
      }
      [data-platform="goals2027"] .g27-ring-label {
        position: absolute;
        font-size: 0.66rem;
        font-weight: 800;
        color: var(--text-primary);
      }
      [data-platform="goals2027"] .g27-goal-title {
        position: relative;
        z-index: 1;
        margin: 0.85rem 0 1.05rem;
        font-size: calc(1.2rem * var(--font-scale));
        font-weight: 700;
        color: var(--text-primary);
        line-height: 1.48;
        letter-spacing: -0.015em;
      }
      [data-platform="goals2027"] .g27-goal-foot {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      [data-platform="goals2027"] .g27-goal-bar-track {
        flex: 1;
        height: 4.5px;
        border-radius: var(--radius-pill);
        background: var(--bg-surface-muted);
        overflow: hidden;
      }
      [data-platform="goals2027"] .g27-goal-bar-fill {
        height: 100%;
        border-radius: var(--radius-pill);
        background: linear-gradient(90deg, var(--accent-primary) 0%, #3CB9CC 100%);
        transition: width var(--dur-slow) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-goal-card.is-completed .g27-goal-bar-fill {
        background: var(--status-success);
      }
      [data-platform="goals2027"] .g27-goal-enter-btn {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        color: var(--text-secondary);
        display: grid;
        place-items: center;
        font-size: 0.85rem;
        flex-shrink: 0;
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-goal-card:hover .g27-goal-enter-btn {
        background: var(--accent-primary);
        border-color: var(--accent-primary);
        color: #FFFFFF;
        transform: translateX(-2px);
      }

      /* ====================================================================
         3. Thin Progress Tracks
         ==================================================================== */
      [data-platform="goals2027"] .g27-thin-track {
        height: 4px;
        border-radius: var(--radius-pill);
        background: var(--bg-surface-muted);
        overflow: hidden;
      }
      [data-platform="goals2027"] .g27-thin-fill {
        height: 100%;
        border-radius: var(--radius-pill);
        background: var(--accent-primary);
        transition: width var(--dur-slow) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-thin-fill.gradient {
        background: linear-gradient(90deg, var(--accent-primary) 0%, #3CB9CC 100%);
      }
      [data-platform="goals2027"] .g27-thin-fill.muted {
        background: var(--text-muted);
        opacity: 0.52;
      }

      /* ====================================================================
         4. Today's Tasks Card (Sculpted, Serene, Direct)
         ==================================================================== */
      [data-platform="goals2027"] .g27-today-tasks-card {
        display: flex;
        flex-direction: column;
        gap: 0.8rem;
      }
      [data-platform="goals2027"] .g27-tt-form {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      [data-platform="goals2027"] .g27-inline-capture {
        display: flex;
        align-items: center;
        gap: 0.38rem;
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        border-radius: 15px;
        padding: 0.32rem 0.42rem 0.32rem 0.32rem;
        transition: border-color var(--dur-fast) var(--ease-calm), box-shadow var(--dur-fast) var(--ease-calm), background var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-inline-capture:focus-within {
        border-color: var(--accent-primary-border);
        background: var(--bg-surface);
        box-shadow: 0 0 0 3px var(--accent-primary-soft);
      }
      [data-platform="goals2027"] .g27-inline-input {
        flex: 1;
        min-width: 0;
        border: none;
        background: transparent;
        color: var(--text-primary);
        font-size: var(--text-sm);
        padding: 0.42rem 0.5rem;
        outline: none;
      }
      [data-platform="goals2027"] .g27-inline-input::placeholder {
        color: var(--text-muted);
      }
      [data-platform="goals2027"] .g27-inline-opt-btn {
        width: 32px;
        height: 32px;
        border-radius: 10px;
        color: var(--text-muted);
        display: grid;
        place-items: center;
        font-size: 1rem;
        flex-shrink: 0;
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-inline-opt-btn:hover,
      [data-platform="goals2027"] .g27-inline-opt-btn.active {
        background: var(--accent-primary-soft);
        color: var(--accent-primary);
      }
      [data-platform="goals2027"] .g27-inline-submit {
        height: 34px;
        padding: 0 0.9rem;
        border-radius: 11px;
        background: var(--accent-primary);
        color: #FAF9F7;
        font-size: var(--text-xs);
        font-weight: 700;
        flex-shrink: 0;
        box-shadow: 0 2px 8px rgba(15, 107, 122, 0.2);
        transition: background var(--dur-fast) var(--ease-calm), transform var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-inline-submit:hover { background: var(--accent-primary-hover); }
      [data-platform="goals2027"] .g27-inline-submit:active { transform: scale(0.96); }
      [data-platform="goals2027"] .g27-tt-opts-drawer {
        display: flex;
        align-items: center;
        gap: 0.42rem;
        flex-wrap: wrap;
        padding: 0.1rem 0.05rem;
      }
      [data-platform="goals2027"] .g27-chip-toggle {
        padding: 0.26rem 0.68rem;
        border-radius: var(--radius-pill);
        border: 1px solid var(--border-subtle);
        background: var(--bg-surface-soft);
        color: var(--text-secondary);
        font-size: var(--text-xs);
        font-weight: 600;
      }
      [data-platform="goals2027"] .g27-chip-toggle.active {
        border-color: var(--accent-primary-border);
        background: var(--accent-primary-soft);
        color: var(--accent-primary);
      }
      [data-platform="goals2027"] .g27-compact-select {
        flex: 1;
        min-width: 140px;
        min-height: 34px;
        padding: 0.22rem 0.6rem;
        font-size: var(--text-xs);
        border-radius: 10px;
      }
      [data-platform="goals2027"] .g27-tt-list {
        display: flex;
        flex-direction: column;
      }
      [data-platform="goals2027"] .g27-tt-empty {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        font-size: var(--text-xs);
        color: var(--text-muted);
        padding: 0.65rem 0.4rem 0.25rem;
      }
      [data-platform="goals2027"] .g27-empty-glyph {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: var(--accent-primary-soft);
        color: var(--accent-primary);
        display: grid;
        place-items: center;
        font-size: 0.68rem;
        font-weight: 800;
        flex-shrink: 0;
      }
      [data-platform="goals2027"] .g27-tt-row,
      [data-platform="goals2027"] .g27-sub-row {
        display: flex;
        align-items: flex-start;
        gap: 0.7rem;
        padding: 0.72rem 0.2rem;
        border-top: 1px solid var(--border-subtle);
      }
      [data-platform="goals2027"] .g27-tt-row:first-child,
      [data-platform="goals2027"] .g27-sub-row:first-child {
        border-top: none;
        padding-top: 0.25rem;
      }
      [data-platform="goals2027"] .g27-tt-row:last-child,
      [data-platform="goals2027"] .g27-sub-row:last-child {
        padding-bottom: 0.1rem;
      }
      [data-platform="goals2027"] .g27-tt-row.done .g27-tt-text,
      [data-platform="goals2027"] .g27-sub-row.done .g27-tt-text {
        text-decoration: line-through;
        color: var(--text-muted);
      }
      [data-platform="goals2027"] .g27-check {
        width: 21px;
        height: 21px;
        margin-top: 2px;
        border-radius: 50%;
        border: 1.6px solid var(--border-strong);
        background: transparent;
        color: #FFFFFF;
        display: grid;
        place-items: center;
        font-size: 0.72rem;
        font-weight: 800;
        flex-shrink: 0;
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-tt-row.done .g27-check,
      [data-platform="goals2027"] .g27-sub-row.done .g27-check {
        background: var(--accent-primary);
        border-color: var(--accent-primary);
        box-shadow: 0 2px 6px rgba(15, 107, 122, 0.25);
      }
      [data-platform="goals2027"] .g27-tt-body,
      [data-platform="goals2027"] .g27-task-body {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.18rem;
      }
      [data-platform="goals2027"] .g27-tt-text {
        font-size: var(--text-sm);
        color: var(--text-primary);
        line-height: 1.5;
        word-break: break-word;
      }
      [data-platform="goals2027"] .g27-prio-dot {
        display: inline-block;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent-gold);
        margin-inline-end: 0.35rem;
        vertical-align: middle;
      }
      [data-platform="goals2027"] .g27-tt-goal-tag {
        font-size: 0.7rem;
        color: var(--accent-primary);
        font-weight: 600;
      }
      [data-platform="goals2027"] .g27-tt-edit-row {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.45rem 0;
      }
      [data-platform="goals2027"] .g27-row-actions {
        display: flex;
        align-items: center;
        gap: 0.18rem;
        flex-shrink: 0;
      }
      [data-platform="goals2027"] .g27-icon-act {
        width: 29px;
        height: 29px;
        border-radius: 9px;
        color: var(--text-muted);
        display: grid;
        place-items: center;
        font-size: 0.84rem;
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-icon-act:hover {
        background: var(--bg-surface-soft);
        color: var(--text-primary);
      }
      [data-platform="goals2027"] .g27-icon-act.danger:hover {
        background: var(--status-danger-soft);
        color: var(--status-danger);
      }
      [data-platform="goals2027"] .g27-task-meta {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        flex-wrap: wrap;
        font-size: 0.7rem;
        color: var(--text-muted);
      }
      [data-platform="goals2027"] .g27-meta-tag {
        padding: 0.06rem 0.48rem;
        border-radius: 6px;
        background: var(--bg-surface-soft);
        color: var(--text-secondary);
        font-weight: 600;
      }
      [data-platform="goals2027"] .g27-meta-tag.gold { background: var(--accent-gold-soft); color: var(--accent-gold); }
      [data-platform="goals2027"] .g27-meta-tag.danger { background: var(--status-danger-soft); color: var(--status-danger); }

      /* ====================================================================
         5. Bento KPI Tiles (Year Progress Bottom Card & Tracking Tab)
         ==================================================================== */
      [data-platform="goals2027"] .g27-bento-kpis {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.5rem;
      }
      [data-platform="goals2027"] .g27-bento-kpis.cols-3 {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      [data-platform="goals2027"] .g27-bento-tile {
        padding: 0.78rem 0.5rem;
        border-radius: 15px;
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 0.16rem;
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-bento-tile.clickable:hover {
        border-color: var(--accent-primary-border);
        background: var(--bg-surface);
      }
      [data-platform="goals2027"] .g27-kpi-val {
        font-family: var(--font-mono);
        font-variant-numeric: tabular-nums;
        font-size: 1rem;
        font-weight: 800;
        color: var(--text-primary);
        line-height: 1.2;
      }
      [data-platform="goals2027"] .g27-kpi-val.good { color: var(--status-success); }
      [data-platform="goals2027"] .g27-kpi-val.bad { color: var(--status-danger); }
      [data-platform="goals2027"] .g27-kpi-val.accent { color: var(--accent-primary); }
      [data-platform="goals2027"] .g27-kpi-val.gold { color: var(--accent-gold); }
      [data-platform="goals2027"] .g27-kpi-lbl {
        font-size: 0.69rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      @media (max-width: 520px) {
        [data-platform="goals2027"] .g27-bento-kpis:not(.cols-3) {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      /* Year Progress Executive Card (Bottom of Today Screen) */
      [data-platform="goals2027"] .g27-year-card {
        padding: 1.2rem 1.25rem;
      }
      [data-platform="goals2027"] .g27-year-aura {
        position: absolute;
        bottom: -55px;
        inset-inline-start: -45px;
        width: 180px;
        height: 180px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(15, 107, 122, 0.08) 0%, rgba(15, 107, 122, 0) 70%);
        pointer-events: none;
      }

      /* ====================================================================
         6. Interactive Check-in Tactile Card
         ==================================================================== */
      [data-platform="goals2027"] .g27-checkin-card {
        border-color: var(--accent-primary-border);
      }
      [data-platform="goals2027"] .g27-ci-collapsed-bar {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.7rem;
        padding: 0.92rem 1.15rem;
        border-radius: 20px;
        background: var(--bg-surface);
        border: 1px solid var(--accent-primary-border);
        box-shadow: 0 4px 18px rgba(15, 107, 122, 0.06);
        color: var(--text-primary);
        transition: transform var(--dur-fast) var(--ease-calm), box-shadow var(--dur-fast) var(--ease-calm), border-color var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-ci-collapsed-bar:hover {
        transform: translateY(-1px);
        box-shadow: 0 8px 24px rgba(15, 107, 122, 0.10);
      }
      [data-platform="goals2027"] .g27-ci-collapsed-left {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }
      [data-platform="goals2027"] .g27-ci-pulse-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--accent-primary);
        box-shadow: 0 0 0 4px var(--accent-primary-soft);
        flex-shrink: 0;
      }
      [data-platform="goals2027"] .g27-ci-collapsed-title {
        font-size: var(--text-sm);
        font-weight: 700;
        color: var(--text-primary);
      }
      [data-platform="goals2027"] .g27-ci-pill-cta {
        padding: 0.28rem 0.72rem;
        border-radius: var(--radius-pill);
        background: var(--accent-primary-soft);
        color: var(--accent-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        flex-shrink: 0;
      }
      [data-platform="goals2027"] .g27-ci-options { display: flex; flex-direction: column; gap: 0.5rem; }
      [data-platform="goals2027"] .g27-ci-choice {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.78rem 0.95rem;
        border-radius: 15px;
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        text-align: right;
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-ci-choice:hover { border-color: var(--accent-primary-border); background: var(--bg-surface); }
      [data-platform="goals2027"] .g27-ci-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
      [data-platform="goals2027"] .g27-ci-dot.primary { background: var(--accent-primary); }
      [data-platform="goals2027"] .g27-ci-dot.warn { background: var(--status-danger); }
      [data-platform="goals2027"] .g27-ci-dot.neutral { background: var(--status-info); }
      [data-platform="goals2027"] .g27-ci-choice strong { display: block; font-size: var(--text-sm); color: var(--text-primary); }
      [data-platform="goals2027"] .g27-ci-choice small { display: block; font-size: 0.7rem; color: var(--text-muted); }

      /* ====================================================================
         7. Goal Detail Hero Card (Signature Deep Teal Obsidian Aesthetic)
         ==================================================================== */
      [data-platform="goals2027"] .g27-detail-hero-card {
        position: relative;
        overflow: hidden;
        border-radius: 22px;
        padding: 1.3rem 1.35rem;
        background: linear-gradient(140deg, #0F6B7A 0%, #094651 100%);
        color: #F4FAFB;
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
        box-shadow: 0 12px 30px rgba(15, 107, 122, 0.22);
      }
      [data-theme="dark"] [data-platform="goals2027"] .g27-detail-hero-card,
      [data-theme="amoled"] [data-platform="goals2027"] .g27-detail-hero-card {
        background: linear-gradient(145deg, #0F3942 0%, #081C21 100%);
        border: 1px solid rgba(77, 196, 214, 0.24);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 12px 32px rgba(0, 0, 0, 0.5);
      }
      [data-platform="goals2027"] .g27-detail-hero-glow {
        position: absolute;
        top: -50px;
        inset-inline-start: -30px;
        width: 190px;
        height: 190px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(139, 230, 243, 0.24) 0%, rgba(139, 230, 243, 0) 70%);
        pointer-events: none;
      }
      [data-platform="goals2027"] .g27-hero-kicker {
        font-size: 0.72rem;
        opacity: 0.78;
        margin-bottom: 0.12rem;
      }
      [data-platform="goals2027"] .g27-hero-pct {
        font-size: 1.95rem;
        font-weight: 800;
        line-height: 1.1;
        color: #FFFFFF;
      }
      [data-platform="goals2027"] .g27-hero-time {
        font-size: 1.05rem;
        font-weight: 700;
        color: #FFFFFF;
      }
      [data-platform="goals2027"] .g27-hero-time-sub {
        font-size: 0.78rem;
        opacity: 0.72;
        font-weight: 500;
      }
      [data-platform="goals2027"] .g27-hero-bar-track {
        height: 6px;
        border-radius: var(--radius-pill);
        background: rgba(255, 255, 255, 0.18);
        overflow: hidden;
      }
      [data-platform="goals2027"] .g27-hero-bar-fill {
        height: 100%;
        border-radius: var(--radius-pill);
        background: linear-gradient(90deg, #8BE6F3 0%, #FFFFFF 100%);
        transition: width var(--dur-slow) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-hero-seg {
        display: inline-flex;
        gap: 0.2rem;
        padding: 0.2rem;
        border-radius: 11px;
        background: rgba(0, 0, 0, 0.2);
      }
      [data-platform="goals2027"] .g27-hero-seg-btn {
        padding: 0.28rem 0.68rem;
        border-radius: 8px;
        font-size: 0.74rem;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.78);
        transition: all var(--dur-fast) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-hero-seg-btn.active {
        background: #FFFFFF;
        color: #094651;
        font-weight: 800;
      }
      [data-platform="goals2027"] .g27-hero-action-btn {
        padding: 0.4rem 0.95rem;
        border-radius: var(--radius-pill);
        background: #FFFFFF;
        color: #094651;
        font-size: var(--text-xs);
        font-weight: 800;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }

      /* Segmented Inline & Notes */
      [data-platform="goals2027"] .g27-seg-inline {
        display: inline-flex;
        gap: 0.2rem;
        padding: 0.2rem;
        border-radius: 11px;
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
      }
      [data-platform="goals2027"] .g27-seg-pill {
        padding: 0.28rem 0.68rem;
        border-radius: 8px;
        font-size: 0.74rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      [data-platform="goals2027"] .g27-seg-pill.active {
        background: var(--bg-surface);
        color: var(--text-primary);
        font-weight: 700;
        box-shadow: var(--shadow-xs);
      }
      [data-platform="goals2027"] .g27-why-note {
        padding: 0.88rem 1.05rem;
        border-radius: 16px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-inline-start: 3px solid var(--accent-primary);
        font-size: var(--text-xs);
        color: var(--text-secondary);
        line-height: 1.7;
      }
      [data-platform="goals2027"] .g27-mini-log-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.65rem;
        padding: 0.6rem 0.15rem;
        border-top: 1px solid var(--border-subtle);
      }
      [data-platform="goals2027"] .g27-mini-log-row:first-child { border-top: none; padding-top: 0.2rem; }

      /* ====================================================================
         8. Diary & Tracking Polish
         ==================================================================== */
      [data-platform="goals2027"] .g27-tag-sug {
        padding: 0.18rem 0.58rem;
        border-radius: var(--radius-pill);
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        color: var(--text-secondary);
        font-size: 0.7rem;
        font-weight: 600;
      }
      [data-platform="goals2027"] .g27-tag-sug:hover { border-color: var(--accent-primary-border); color: var(--accent-primary); }
      [data-platform="goals2027"] .g27-split-bar { display: flex; height: 8px; border-radius: var(--radius-pill); overflow: hidden; background: var(--bg-surface-muted); gap: 2px; }
      [data-platform="goals2027"] .g27-split-work { background: linear-gradient(90deg, var(--accent-primary), #3CB9CC); height: 100%; transition: width var(--dur-slow) var(--ease-calm); }
      [data-platform="goals2027"] .g27-split-waste { background: var(--status-danger); height: 100%; transition: width var(--dur-slow) var(--ease-calm); }
      [data-platform="goals2027"] .g27-log-item {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: 18px;
        padding: 0.92rem 1.05rem;
        box-shadow: 0 2px 10px rgba(15, 28, 25, 0.03);
      }
      [data-platform="goals2027"] .g27-log-item.kind-work { border-inline-start: 3px solid var(--accent-primary); }
      [data-platform="goals2027"] .g27-log-item.kind-waste { border-inline-start: 3px solid var(--status-danger); }
      [data-platform="goals2027"] .g27-log-item.kind-note { border-inline-start: 3px solid var(--status-info); }
      [data-platform="goals2027"] .g27-rate-btn { font-size: 1.2rem; color: var(--border-strong); line-height: 1; padding: 0.1rem; }
      [data-platform="goals2027"] .g27-rate-btn.active { color: var(--accent-gold); }
      [data-platform="goals2027"] .g27-mgrid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
      [data-platform="goals2027"] .g27-mcell { aspect-ratio: 1 / 1; max-height: 40px; border-radius: 10px; display: grid; place-items: center; font-size: 0.72rem; font-weight: 700; border: 1px solid var(--border-subtle); }
      [data-platform="goals2027"] .g27-mcell.m-empty { background: var(--bg-surface-soft); color: var(--text-muted); }
      [data-platform="goals2027"] .g27-mcell.m-won { background: var(--accent-primary); border-color: var(--accent-primary); color: #FAF8F3; }
      [data-platform="goals2027"] .g27-mcell.m-good { background: var(--accent-primary-soft); border-color: var(--accent-primary-border); color: var(--accent-primary); }
      [data-platform="goals2027"] .g27-mcell.m-mixed { background: var(--status-warning-soft); border-color: var(--accent-gold-border); color: var(--status-warning); }
      [data-platform="goals2027"] .g27-mcell.m-waste { background: var(--status-danger-soft); border-color: var(--status-danger-border); color: var(--status-danger); }
      [data-platform="goals2027"] .g27-mcell.is-today { box-shadow: 0 0 0 2px var(--accent-gold); }
      [data-platform="goals2027"] .g27-14-chart { display: grid; grid-template-columns: repeat(14, minmax(0, 1fr)); align-items: end; gap: 4px; height: 122px; padding-top: 0.5rem; }
      [data-platform="goals2027"] .g27-14-col { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; height: 100%; }
      [data-platform="goals2027"] .g27-14-bars { width: 100%; flex: 1; display: flex; align-items: flex-end; justify-content: center; gap: 2px; }
      [data-platform="goals2027"] .g27-14-bar { flex: 1; max-width: 10px; min-height: 3px; border-radius: 4px 4px 1px 1px; }
      [data-platform="goals2027"] .g27-14-bar.work { background: var(--accent-primary); }
      [data-platform="goals2027"] .g27-14-bar.waste { background: var(--status-danger); opacity: 0.85; }
      [data-platform="goals2027"] .g27-14-bar.empty { background: var(--bg-surface-muted); }
      [data-platform="goals2027"] .g27-waste-fill { background: var(--status-danger) !important; }

      /* ====================================================================
         9. Quick Work Bottom-Sheet (+ تسجيل) & Celebrations (v1.7.0)
         ==================================================================== */
      [data-platform="goals2027"] .g27-qw-backdrop {
        position: fixed;
        inset: 0;
        z-index: 95;
        background: var(--bg-overlay);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 0.75rem;
        animation: fadeIn var(--dur-fast) var(--ease-calm);
      }
      @media (min-width: 640px) {
        [data-platform="goals2027"] .g27-qw-backdrop {
          align-items: center;
        }
      }
      [data-platform="goals2027"] .g27-qw-sheet {
        width: min(500px, 100%);
        max-height: 88dvh;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: 24px;
        padding: 0.65rem 1.2rem calc(1.1rem + var(--safe-bottom));
        box-shadow: 0 20px 52px rgba(0, 0, 0, 0.28);
        display: flex;
        flex-direction: column;
        animation: fadeInUp var(--dur-normal) var(--ease-calm);
      }
      [data-platform="goals2027"] .g27-qw-handle {
        width: 38px;
        height: 4px;
        border-radius: var(--radius-pill);
        background: var(--border-strong);
        margin: 0 auto 0.75rem;
      }
      [data-platform="goals2027"] .g27-qw-scroll {
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 0.8rem;
        padding-inline-end: 0.1rem;
      }
      [data-platform="goals2027"] .g27-qw-time-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      [data-platform="goals2027"] .g27-qw-time-box {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.45rem;
        padding: 0.35rem 0.75rem;
        border-radius: 13px;
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
      }
      [data-platform="goals2027"] .g27-qw-time-box:focus-within {
        border-color: var(--accent-primary-border);
        background: var(--bg-surface);
      }
      [data-platform="goals2027"] .g27-qw-num-input {
        width: 100%;
        min-width: 0;
        border: none;
        background: transparent;
        color: var(--text-primary);
        font-size: 1.05rem;
        font-weight: 800;
        outline: none;
      }

      /* Floating Small Celebration Pill */
      .g27-mini-celebrate {
        position: fixed;
        top: calc(1rem + env(safe-area-inset-top, 0px));
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000;
        display: flex;
        align-items: center;
        gap: 0.65rem;
        padding: 0.72rem 1.1rem;
        border-radius: 999px;
        background: var(--bg-surface);
        border: 1px solid var(--accent-primary-border);
        box-shadow: 0 12px 34px rgba(15, 107, 122, 0.22), 0 2px 8px rgba(0, 0, 0, 0.12);
        max-width: min(92vw, 420px);
        animation: g27CelSlideIn 320ms var(--ease-calm) both;
      }
      .g27-mini-celebrate.is-leaving {
        opacity: 0;
        transform: translate(-50%, -14px);
        transition: opacity 240ms ease, transform 240ms ease;
      }
      .g27-mc-icon {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: var(--accent-primary);
        color: #FAF9F7;
        display: grid;
        place-items: center;
        font-size: 0.9rem;
        flex-shrink: 0;
      }
      .g27-mc-body {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .g27-mc-body strong {
        font-size: 0.84rem;
        font-weight: 800;
        color: var(--text-primary);
        line-height: 1.25;
      }
      .g27-mc-body span {
        font-size: 0.72rem;
        color: var(--text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      @keyframes g27CelSlideIn {
        from { opacity: 0; transform: translate(-50%, -18px) scale(0.95); }
        to { opacity: 1; transform: translate(-50%, 0) scale(1); }
      }

      /* Full-Screen Yearly Goal Big Celebration Modal */
      .g27-big-cel-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9998;
        background: rgba(8, 16, 15, 0.72);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.25rem;
        animation: fadeIn 260ms var(--ease-calm);
      }
      .g27-big-cel-card {
        position: relative;
        overflow: hidden;
        width: min(410px, 100%);
        background: var(--bg-surface);
        border: 1px solid var(--accent-gold-border);
        border-radius: 26px;
        padding: 1.8rem 1.45rem 1.45rem;
        text-align: center;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.65rem;
        animation: fadeInUp 340ms var(--ease-calm);
      }
      .g27-big-cel-glow {
        position: absolute;
        top: -60px;
        left: 50%;
        transform: translateX(-50%);
        width: 240px;
        height: 240px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(212, 174, 106, 0.25) 0%, rgba(15, 107, 122, 0.08) 48%, transparent 72%);
        pointer-events: none;
      }
      .g27-big-cel-emblem {
        position: relative;
        z-index: 1;
        width: 68px;
        height: 68px;
        border-radius: 22px;
        background: linear-gradient(145deg, var(--accent-gold-soft), var(--accent-primary-soft));
        border: 1px solid var(--accent-gold-border);
        display: grid;
        place-items: center;
        font-size: 2rem;
        margin-bottom: 0.2rem;
      }
      .g27-big-cel-kicker {
        position: relative;
        z-index: 1;
        font-size: 0.74rem;
        font-weight: 800;
        color: var(--accent-gold);
        letter-spacing: 0.02em;
      }
      .g27-big-cel-title {
        position: relative;
        z-index: 1;
        margin: 0;
        font-size: 1.32rem;
        font-weight: 800;
        color: var(--text-primary);
        line-height: 1.4;
      }
      .g27-big-cel-stats {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        flex-wrap: wrap;
        margin: 0.25rem 0;
      }
      .g27-big-cel-stat {
        padding: 0.26rem 0.68rem;
        border-radius: var(--radius-pill);
        background: var(--bg-surface-soft);
        border: 1px solid var(--border-subtle);
        font-family: var(--font-mono);
        font-size: 0.74rem;
        font-weight: 700;
        color: var(--text-primary);
      }
      .g27-big-cel-msg {
        position: relative;
        z-index: 1;
        margin: 0 0 0.55rem;
        font-size: 0.82rem;
        color: var(--text-secondary);
        line-height: 1.65;
      }
      .g27-big-cel-actions {
        position: relative;
        z-index: 1;
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 0.48rem;
      }
    `,


    supportedIntents: ['add-task', 'open-goal', 'open-diary'],

    async handleIntent(core, action, payload = {}) {
      if (action === 'open-goal' && payload.id) {
        openGoalDetail(payload.id);
      } else if (action === 'open-diary') {
        _diaryDate = payload.date || core.time.toLocalYMD();
        _activeTab = 'diary';
        render();
      } else if (action === 'add-task') {
        const taskText = String(payload.text || '').trim();
        if (!taskText) return;
        const activeGoals = _data.goals.filter((g) => g.status === 'active');
        if (activeGoals.length === 0) {
          core.ui.toast('أضف هدفاً في 2027 أولاً لترحيل الهدف الفرعي إليه.', 'warning');
          openGoalForm();
          return;
        }

        let targetGoal = activeGoals[0];
        if (activeGoals.length > 1) {
          const picked = await core.ui.choiceModal({
            title: '🎯 ترحيل المهمة إلى هدف في 2027',
            message: `اختر الهدف الذي تريد إضافة «${taskText}» إليه:`,
            choices: [
              ...activeGoals.slice(0, 6).map((g) => ({
                value: g.id,
                label: `${getPillarObj(g.pillar).icon} ${g.title}`,
                variant: 'btn-secondary',
              })),
              { value: '__cancel', label: 'إلغاء', variant: 'btn-ghost' },
            ],
          });
          if (!picked || picked === '__cancel') return;
          targetGoal = activeGoals.find((g) => g.id === picked) || activeGoals[0];
        }

        const newTaskId = core.id('t27');
        targetGoal.tasks = Array.isArray(targetGoal.tasks) ? targetGoal.tasks : [];
        targetGoal.tasks.unshift({
          id: newTaskId,
          text: taskText,
          phase: payload.phase || 'من المحاسبة',
          estMinutes: Number(payload.estMinutes || 0),
          notes: '',
          deadline: '',
          priority: 'normal',
          done: false,
          createdAt: new Date().toISOString(),
          doneAt: null,
        });
        targetGoal.updatedAt = new Date().toISOString();
        await core.storage.save(_data);

        if (payload.sourceRef && core.links?.add) {
          await core.links.add(
            payload.sourceRef,
            { platformId: 'goals2027', type: 'goal', id: targetGoal.id, label: `${targetGoal.title} — ${taskText.slice(0, 36)}` },
            'action-task'
          );
        }

        openGoalDetail(targetGoal.id);
        core.ui.toast(`✓ أُضيفت المهمة إلى هدف «${targetGoal.title}» بنجاح!`, 'success', 3200);
      }
    },

    getDailySignals(core, fromYMD, toYMD) {
      const data = loadData(core);
      const map = {};
      const ensure = (ymd) => {
        if (!map[ymd]) map[ymd] = { focusMin: 0, leakMin: 0, hashtags: [], timeline: [] };
        return map[ymd];
      };

      data.logs.forEach((l) => {
        const ymd = l.date || core.time.toLocalYMD(new Date(l.createdAt));
        if (!ymd || ymd < fromYMD || ymd > toYMD) return;
        const slot = ensure(ymd);
        const mins = Number(l.minutes || 0);

        if (l.kind === 'work') {
          slot.focusMin += mins;
          (l.hashtags || []).forEach((t) => slot.hashtags.push({ tag: t, kind: 'work', minutes: mins }));
          const g = data.goals.find((x) => x.id === l.goalId);
          slot.timeline.push({
            type: 'diary',
            id: l.id,
            date: ymd,
            kindLabel: `إنجاز • ${formatMinutes(mins)}`,
            title: g ? g.title : (l.freeTitle || 'عمل مركّز'),
            snippet: l.note || '',
            timeLabel: l.createdAt ? core.time.formatTime(new Date(l.createdAt)) : '',
            sortKey: l.createdAt || `${ymd}T12:00:00`,
          });
        } else if (l.kind === 'waste') {
          slot.leakMin += mins;
          const tags = Array.isArray(l.hashtags) && l.hashtags.length ? l.hashtags : (l.wasteCategory ? [l.wasteCategory] : []);
          tags.forEach((t) => slot.hashtags.push({ tag: t, kind: 'waste', minutes: mins }));
          slot.timeline.push({
            type: 'diary',
            id: l.id,
            date: ymd,
            kindLabel: `وقت ضائع • ${formatMinutes(mins)}`,
            title: l.wasteCategory || 'تشتّت',
            snippet: l.note || '',
            timeLabel: l.createdAt ? core.time.formatTime(new Date(l.createdAt)) : '',
            sortKey: l.createdAt || `${ymd}T12:00:00`,
          });
        } else {
          (l.hashtags || []).forEach((t) => slot.hashtags.push({ tag: t, kind: 'general', minutes: 0 }));
          slot.timeline.push({
            type: 'diary',
            id: l.id,
            date: ymd,
            kindLabel: 'يومية',
            title: (l.note || '').slice(0, 64),
            snippet: '',
            timeLabel: l.createdAt ? core.time.formatTime(new Date(l.createdAt)) : '',
            sortKey: l.createdAt || `${ymd}T12:00:00`,
          });
        }
      });

      (data.todayTasks || []).forEach((tt) => {
        if (!tt.done) return;
        const ymd = tt.date || (tt.doneAt ? core.time.toLocalYMD(new Date(tt.doneAt)) : '');
        if (!ymd || ymd < fromYMD || ymd > toYMD) return;
        const slot = ensure(ymd);
        slot.timeline.push({
          type: 'today-task',
          id: tt.id,
          date: ymd,
          kindLabel: 'مهمة يوم مكتملة ✓',
          title: tt.text,
          snippet: '',
          timeLabel: tt.doneAt ? core.time.formatTime(new Date(tt.doneAt)) : '',
          sortKey: tt.doneAt || `${ymd}T12:00:00`,
        });
      });

      return map;
    },

    getBadge(core) {
      const data = loadData(core);
      const streak = computeMomentumStreak(core, data);
      if (streak > 0) return `🔥${streak}`;
      const active = data.goals.filter((g) => g.status === 'active').length;
      return active > 0 ? String(active) : '';
    },

    getTodayPulse(core, todayYMD) {
      const data = loadData(core);
      const ds = computeDayStats(todayYMD, data);
      const todayDoneTasks = (data.todayTasks || []).filter((t) => t.date === todayYMD && t.done).length;
      return {
        label: 'أهداف 2027',
        done: ds.workMin > 0 || todayDoneTasks > 0,
        count: ds.logs.length + todayDoneTasks,
      };
    },

    search(core, normQuery) {
      const data = loadData(core);
      const hits = [];
      data.goals.forEach((g) => {
        const taskTexts = (g.tasks || []).map((t) => `${t.text} ${t.notes || ''}`).join(' ');
        const hay = core.hashtags.normalizeArabic(`${g.title} ${g.why} ${g.plan} ${taskTexts}`);
        if (hay.includes(normQuery)) {
          const st = computeGoalStats(g, data.logs);
          hits.push({
            type: 'goal',
            id: g.id,
            kindLabel: `هدف 2027 (${st.progress}%)`,
            title: g.title,
            snippet: (g.why || g.plan || '').slice(0, 90),
            dateLabel: formatMinutes(st.loggedMinutes),
          });
        }
      });
      data.logs.forEach((l) => {
        const g = data.goals.find((x) => x.id === l.goalId);
        const tagsStr = (l.hashtags || []).join(' ');
        const hay = core.hashtags.normalizeArabic(`${l.freeTitle || ''} ${l.note} ${l.wasteCategory} ${tagsStr} ${g ? g.title : ''}`);
        if (hay.includes(normQuery)) {
          hits.push({
            type: 'diary',
            id: l.id,
            date: l.date,
            kindLabel: l.kind === 'work' ? 'إنجاز يومي' : l.kind === 'waste' ? 'وقت ضائع' : 'يومية',
            title: l.kind === 'work' ? `${g ? g.title : (l.freeTitle || 'عمل مركّز')} (${formatMinutes(l.minutes)})` : l.kind === 'waste' ? `${l.wasteCategory} (${formatMinutes(l.minutes)})` : (l.note || '').slice(0, 56),
            snippet: `${(l.hashtags || []).map((t) => '#' + t).join(' ')} ${l.note || ''}`.trim().slice(0, 90),
            dateLabel: l.date,
          });
        }
      });
      (data.todayTasks || []).forEach((tt) => {
        if (core.hashtags.normalizeArabic(tt.text).includes(normQuery)) {
          hits.push({
            type: 'today-task',
            id: tt.id,
            kindLabel: tt.done ? 'مهمة يوم مكتملة' : 'مهمة يوم',
            title: tt.text,
            snippet: tt.date || '',
            dateLabel: tt.date || '',
          });
        }
      });
      return hits;
    },

    openSearchResult(_core, item) {
      if (item.type === 'goal') {
        openGoalDetail(item.id);
      } else if (item.type === 'diary') {
        _diaryDate = item.date || _core.time.toLocalYMD();
        _diaryTagFilter = '';
        _activeTab = 'diary';
        render();
      } else if (item.type === 'today-task') {
        _activeTab = 'today';
        render();
      }
    },

    getMonthlyHighlights(core, curMonthKey, prevMonthKey) {
      const data = loadData(core);
      const inMonth = (v, key) => core.time.getHijriMonthInfo(parseDate(core, v)).key === key;
      const curLogs = data.logs.filter((l) => inMonth(l.date || l.createdAt, curMonthKey));
      const prevLogs = data.logs.filter((l) => inMonth(l.date || l.createdAt, prevMonthKey));

      const workMin = curLogs.filter((l) => l.kind === 'work').reduce((s, l) => s + Number(l.minutes || 0), 0);
      const wasteMin = curLogs.filter((l) => l.kind === 'waste').reduce((s, l) => s + Number(l.minutes || 0), 0);

      const goalMins = new Map();
      curLogs.filter((l) => l.kind === 'work' && l.goalId).forEach((l) => {
        goalMins.set(l.goalId, (goalMins.get(l.goalId) || 0) + Number(l.minutes || 0));
      });
      const topItems = Array.from(goalMins.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([gid, mins]) => {
          const g = data.goals.find((x) => x.id === gid);
          return { title: g ? g.title : 'هدف', sub: formatMinutes(mins) };
        });

      return {
        summary: `مُثمر ${formatMinutes(workMin)} • ضائع ${formatMinutes(wasteMin)}`,
        curDates: curLogs.map((l) => l.date),
        prevDates: prevLogs.map((l) => l.date),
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
      const yearLogs = data.logs.filter((l) => inYear(l.date || l.createdAt));
      const workMin = yearLogs.filter((l) => l.kind === 'work').reduce((s, l) => s + Number(l.minutes || 0), 0);
      const wasteMin = yearLogs.filter((l) => l.kind === 'waste').reduce((s, l) => s + Number(l.minutes || 0), 0);

      const topGoals = [...data.goals]
        .map((g) => ({ g, st: computeGoalStats(g, yearLogs) }))
        .sort((a, b) => b.st.loggedMinutes - a.st.loggedMinutes)
        .slice(0, 4)
        .map(({ g, st }) => ({ title: g.title, sub: `${st.progress}% • ${formatMinutes(st.loggedMinutes)}` }));

      return {
        totalCount: yearLogs.length,
        summary: `مُثمر ${formatMinutes(workMin)} • ضائع ${formatMinutes(wasteMin)} • ${data.goals.length} هدف`,
        activityDates: yearLogs.map((l) => l.date),
        topItems: topGoals,
      };
    },

    getInsights(core, rangeDays) {
      const data = loadData(core);
      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const logs = cutoff
        ? data.logs.filter((l) => parseDate(core, l.date || l.createdAt).getTime() >= cutoff)
        : data.logs;

      const workMin = logs.filter((l) => l.kind === 'work').reduce((s, l) => s + Number(l.minutes || 0), 0);
      const wasteMin = logs.filter((l) => l.kind === 'waste').reduce((s, l) => s + Number(l.minutes || 0), 0);
      const totalTime = workMin + wasteMin;
      const ratio = totalTime > 0 ? Math.round((workMin / totalTime) * 100) : 0;
      const overallPct = computeOverall2027Progress(data);

      const insights = [];
      if (data.goals.length === 0) {
        insights.push('أضف أهدافك الرئيسية لعام 2027 وابدأ بتسجيل «ماذا فعلت اليوم» لبناء زخم يومي حقيقي.');
      } else {
        insights.push(`إنجاز أهداف 2027 وصل إلى ${overallPct}% مع ${formatMinutes(workMin)} من العمل المركّز (نسبة تركيز ${ratio}%).`);
        if (wasteMin > workMin && wasteMin > 0) {
          insights.push(`الوقت الضائع (${formatMinutes(wasteMin)}) تجاوز الوقت المُثمر — راجع «كاشف تسريب الوقت» وهاشتاجات الضياع.`);
        }
      }

      const goalDates = data.goals
        .filter((g) => !cutoff || new Date(g.createdAt).getTime() >= cutoff)
        .map((g) => core.time.toLocalYMD(new Date(g.createdAt)));
      return {
        totalCount: logs.length > 0 ? logs.length : data.goals.length,
        summaryLine: `${overallPct}% إنجاز 2027 • مُثمر ${formatMinutes(workMin)}`,
        activityDates: [...logs.map((l) => l.date), ...goalDates],
        kpis: [
          { label: 'إنجاز 2027', value: `${overallPct}%` },
          { label: 'وقت مُثمر', value: formatMinutes(workMin) },
          { label: 'نسبة التركيز', value: `${ratio}%` },
        ],
        insights,
      };
    },

    /* ---- تقرير PDF تنفيذي ملون شامل لكل الأهداف والأهداف الفرعية ومهمات اليوم وكامل اليوميات وإغلاقات الأيام ---- */
    getPdfSection(core, rangeDays, hideDetails = false, opts = {}) {
      const esc = core.ui.escapeHTML;
      const data = loadData(core);
      const mode = opts.mode || (hideDetails ? 'summary' : 'full');
      const includeStats = opts.includeStats !== false;
      const includeFullText = opts.includeFullText !== undefined ? Boolean(opts.includeFullText) : (mode === 'full' && !hideDetails);
      const includeTasksAndCovenants = opts.includeTasksAndCovenants !== undefined ? Boolean(opts.includeTasksAndCovenants) : true;
      const includeDailyLogs = opts.includeDailyLogs !== undefined ? Boolean(opts.includeDailyLogs) : (mode !== 'summary');
      const hideSensitive = Boolean(opts.hideSensitive || hideDetails);

      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const logs = cutoff
        ? data.logs.filter((l) => parseDate(core, l.date || l.createdAt).getTime() >= cutoff)
        : data.logs;
      const todayTasks = cutoff
        ? (data.todayTasks || []).filter((t) => parseDate(core, t.date || t.createdAt).getTime() >= cutoff)
        : (data.todayTasks || []);
      const closeouts = Object.entries(data.dayCloseouts || {})
        .filter(([ymd, c]) => c && (c.highlight || c.rating) && (!cutoff || parseDate(core, ymd).getTime() >= cutoff))
        .sort((a, b) => String(b[0]).localeCompare(String(a[0])));

      const workMin = logs.filter((l) => l.kind === 'work').reduce((s, l) => s + Number(l.minutes || 0), 0);
      const wasteMin = logs.filter((l) => l.kind === 'waste').reduce((s, l) => s + Number(l.minutes || 0), 0);
      const focusRatio = workMin + wasteMin > 0 ? Math.round((workMin / (workMin + wasteMin)) * 100) : 0;
      const overallPct = computeOverall2027Progress(data);

      const goalRows = data.goals
        .map((g) => {
          const st = computeGoalStats(g, data.logs);
          const pil = getPillarObj(g.pillar);
          const statusLbl = g.status === 'completed' ? 'مكتمل ✓' : g.status === 'paused' ? 'مؤجّل' : 'نشط';
          const subList = includeTasksAndCovenants && Array.isArray(g.tasks) && g.tasks.length > 0
            ? `<ul style="margin:4px 0 0;padding-inline-start:16px;font-size:10px;color:#2E3B37;">
                ${g.tasks
                  .map((t) => {
                    const tm = computeTaskMinutes(g.id, t.id, data.logs);
                    return `<li style="margin-bottom:2px;">${t.done ? '✓' : '○'} <strong>${esc(t.text)}</strong>${t.phase ? ` [${esc(t.phase)}]` : ''}${t.estMinutes ? ` — المقدّر: ${formatMinutes(t.estMinutes)}` : ''}${tm > 0 ? ` (أُنجز: ${formatMinutes(tm)})` : ''}${t.deadline ? ` · حتى ${esc(t.deadline)}` : ''}${includeFullText && !hideSensitive && t.notes ? `<div style="color:#52615C;font-size:9.6px;white-space:pre-line;">${esc(t.notes)}</div>` : ''}</li>`;
                  })
                  .join('')}
               </ul>`
            : '';
          return `
            <tr>
              <td>
                <strong>${esc(g.title)}</strong> <span style="font-size:9.5px;color:#0F6B7A;">(${statusLbl})</span>
                ${includeFullText && !hideSensitive && g.why ? `<div style="color:#0B5562;font-size:9.8px;margin-top:2px;"><strong>الدافع:</strong> ${esc(g.why)}</div>` : ''}
                ${includeFullText && !hideSensitive && g.plan ? `<div style="color:#465450;font-size:10px;margin-top:3px;white-space:pre-line;"><strong>الخطة:</strong> ${esc(g.plan)}</div>` : ''}
                ${subList}
              </td>
              <td>${esc(pil.icon)} ${esc(pil.label)}<div style="font-size:9.5px;color:#7B8883;">${esc(getQuarterLabel(g.quarter))}${g.deadline ? `<br/>حتى ${esc(g.deadline)}` : ''}</div></td>
              <td>${st.doneTasks}/${st.tasksCount}</td>
              <td>${formatMinutes(st.loggedMinutes)}${g.targetHours ? `<div style="font-size:9.5px;color:#7B8883;">من ${g.targetHours} س</div>` : ''}</td>
              <td><strong>${st.progress}%</strong></td>
            </tr>`;
        })
        .join('');

      const logRows = logs
        .map((l) => {
          const g = l.goalId ? data.goals.find((x) => x.id === l.goalId) : null;
          const tk = g && l.taskId ? (g.tasks || []).find((x) => x.id === l.taskId) : null;
          const kindBadge =
            l.kind === 'work'
              ? '<span class="pdf-pill repented">🎯 عمل</span>'
              : l.kind === 'waste'
              ? '<span class="pdf-pill pending">⏳ تشتّت</span>'
              : '<span class="pdf-pill reviewing">📝 يومية</span>';
          const titleCell =
            l.kind === 'work'
              ? `<strong>${esc(g ? g.title : (l.freeTitle || 'عمل مركّز'))}</strong>${tk ? `<div style="font-size:10px;color:#0F6B7A;">☑️ ${esc(tk.text)}</div>` : ''}`
              : l.kind === 'waste'
              ? `<strong style="color:#A63C30;">${esc(l.wasteCategory || 'وقت ضائع')}</strong>`
              : '<strong>مذكّرة يومية</strong>';
          const tagsHtml = (l.hashtags || [])
            .map((t) => `<span class="pdf-tag" style="background:#E8F4F6 !important;color:#0B5562 !important;">#${esc(t)}</span>`)
            .join('');
          return `
            <tr>
              <td style="white-space:nowrap;">${esc(l.date || '')}</td>
              <td>${kindBadge}</td>
              <td>
                ${titleCell}
                ${includeFullText && !hideSensitive && l.note ? `<div style="color:#465450;font-size:10px;margin-top:2px;white-space:pre-line;">${esc(l.note)}</div>` : ''}
                ${tagsHtml ? `<div style="margin-top:2px;">${tagsHtml}</div>` : ''}
              </td>
              <td style="white-space:nowrap;"><strong>${l.minutes > 0 ? formatMinutes(l.minutes) : '—'}</strong></td>
            </tr>`;
        })
        .join('');

      const ttHtml = includeTasksAndCovenants && todayTasks.length > 0
        ? `<div class="pdf-card-box">
             <strong style="color:#0F6B7A;font-size:11.5px;display:block;margin-bottom:5px;">☑️ مهمات الأيام المسجّلة (${todayTasks.length}):</strong>
             <ul style="margin:0;padding-inline-start:18px;font-size:10.5px;color:#2C3834;">
               ${todayTasks
                 .map((t) => `<li>${t.done ? '✓' : '○'} <strong>${esc(t.text)}</strong> <span style="color:#7B8883;">(${esc(t.date || '')})</span></li>`)
                 .join('')}
             </ul>
           </div>`
        : '';

      const closeoutsHtml = includeFullText && !hideSensitive && closeouts.length > 0
        ? `<div class="pdf-card-box">
             <strong style="color:#0F6B7A;font-size:11.5px;display:block;margin-bottom:5px;">🌙 خلاصات وإغلاقات الأيام (${closeouts.length}):</strong>
             <ul style="margin:0;padding-inline-start:18px;font-size:10.5px;color:#2C3834;">
               ${closeouts
                 .map(([ymd, c]) => `<li><strong>${esc(ymd)}</strong> ${c.rating ? `(${'★'.repeat(Number(c.rating))})` : ''}: ${esc(c.highlight || '—')}</li>`)
                 .join('')}
             </ul>
           </div>`
        : '';

      return `
        <div class="pdf-platform-block" style="border-top-color:#0F6B7A;">
          <div class="pdf-platform-header" style="background:#EBF6F8 !important;color:#0B4B57 !important;border-inline-start:5px solid #0F6B7A;">
            <h2>◎ منصة أهداف 2027 — الأهداف، الخطط، واليوميات</h2>
            <span>${data.goals.length} هدف • ${logs.length} قيد يومي • نسبة التركيز ${focusRatio}%</span>
          </div>

          ${
            includeStats
              ? `<div class="pdf-kpi-grid">
                   <div class="pdf-kpi info"><div class="pdf-kpi-label">متوسط إنجاز 2027</div><div class="pdf-kpi-val">${overallPct}%</div></div>
                   <div class="pdf-kpi success"><div class="pdf-kpi-label">الوقت المُثمر</div><div class="pdf-kpi-val">${formatMinutes(workMin)}</div></div>
                   <div class="pdf-kpi danger"><div class="pdf-kpi-label">الوقت الضائع</div><div class="pdf-kpi-val">${formatMinutes(wasteMin)}</div></div>
                   <div class="pdf-kpi gold"><div class="pdf-kpi-label">نسبة التركيز الصافي</div><div class="pdf-kpi-val">${focusRatio}%</div></div>
                 </div>`
              : ''
          }

          ${
            data.goals.length > 0
              ? `<div class="pdf-section">
                   <h3 class="pdf-section-title" style="color:#0F6B7A;">🏔️ خريطة أهداف 2027 وخططها والأهداف الفرعية (${data.goals.length})</h3>
                   <table class="pdf-table">
                     <thead>
                       <tr>
                         <th style="width:48%;background:#0F6B7A !important;">الهدف والخطة والأهداف الفرعية</th>
                         <th style="width:16%;background:#0F6B7A !important;">المحور</th>
                         <th style="width:11%;background:#0F6B7A !important;">الفرعية</th>
                         <th style="width:14%;background:#0F6B7A !important;">الوقت</th>
                         <th style="width:11%;background:#0F6B7A !important;">الإنجاز</th>
                       </tr>
                     </thead>
                     <tbody>${goalRows}</tbody>
                   </table>
                 </div>`
              : '<p style="font-size:11.5px;color:#5C6B66;">لا توجد أهداف مسجّلة لعام 2027 بعد.</p>'
          }

          ${ttHtml}
          ${closeoutsHtml}

          ${
            includeDailyLogs && logs.length > 0
              ? `<div class="pdf-section">
                   <h3 class="pdf-section-title" style="color:#0F6B7A;">📓 سجل اليوميات الكامل (${logs.length})</h3>
                   <table class="pdf-table">
                     <thead>
                       <tr>
                         <th style="width:13%;background:#0F6B7A !important;">التاريخ</th>
                         <th style="width:15%;background:#0F6B7A !important;">النوع</th>
                         <th style="width:59%;background:#0F6B7A !important;">التفاصيل والهاشتاجات</th>
                         <th style="width:13%;background:#0F6B7A !important;">المدة</th>
                       </tr>
                     </thead>
                     <tbody>${logRows}</tbody>
                   </table>
                 </div>`
              : ''
          }
        </div>
      `;
    },

    flushBeforeSync() {
      flushPlanAutoSaveNow();
    },

    mount(container, core) {
      _host = container;
      _core = core;
      _data = loadData(core);
      _activeTab = 'today';
      _diaryDate = core.time.toLocalYMD();
      _diaryTagFilter = '';
      _goalsFiltersOpen = false;
      _checkinDisplay = 'minimized';
      _checkinStep = 'ask';
      _ciTags = [];
      _composerTags = [];
      _editingTodayTaskId = null;
      _todayTaskOptsOpen = false;
      _subgoalQuickMetaOpen = false;
      _qwOpen = false;
      _qwTags = [];
      _subMode = null;
      _activeGoalId = null;
      _goalFormDraft = null;
      _subgoalDraft = null;
      _logEditDraft = null;
      _exitModalOpen = false;
      render();
      attachEvents();
    },

    unmount() {
      clearFxVisuals();
      _qwOpen = false;
      flushPlanAutoSaveNow();
      _cleanupFns.forEach((fn) => fn());
      _cleanupFns = [];
      _host = null;
      _core = null;
      _subMode = null;
      _activeGoalId = null;
      _goalFormDraft = null;
      _subgoalDraft = null;
      _logEditDraft = null;
      _exitModalOpen = false;
    },
  };

  if (root.ManasatCore && typeof root.ManasatCore.register === 'function') {
    root.ManasatCore.register(Goals2027Platform);
  }
})(window);
