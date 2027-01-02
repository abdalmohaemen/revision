/**
 * pdfExport.js — استوديو التقرير الشامل الاحترافي والبسيط بصيغة PDF لجميع المنصات (v12.7)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function statusArabic(status) {
    const map = {
      repented: 'تمت التوبة',
      reviewing: 'يتم المراجعة',
      in_progress: 'في طريق الإصلاح',
      pending: 'تحتاج وقفة',
    };
    return map[status] || status;
  }

  function filterByRange(entries, rangeDays) {
    if (!rangeDays || rangeDays === 'all') return entries;
    const days = Number(rangeDays);
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return entries.filter((e) => {
      const evT = e.occurredAt ? Manasat.SessionTimer.parseDateSafe(e.occurredAt).getTime() : 0;
      const crT = e.createdAt ? new Date(e.createdAt).getTime() : 0;
      return evT >= cutoff || crT >= cutoff;
    });
  }

  function buildExecutiveRibbon(rangeDays, selectedSet) {
    const inv = Manasat.Storage.getBackupInventorySummary();
    const allEntries = Manasat.Storage.getEntries();
    const dhStats = Manasat.Analytics.computeSummary(
      filterByRange(allEntries, rangeDays),
      Manasat.Storage.getSessions(),
      Manasat.Storage.getCovenants(),
      allEntries
    );
    const cards = [];
    if (!selectedSet || selectedSet.has('dhunub')) {
      cards.push(`
        <div class="pdf-exec-card p-dhunub">
          <div class="pdf-exec-head">🌿 منصة الذنوب</div>
          <div class="pdf-exec-stat">${inv.dhunubEntries} وقفة</div>
          <div class="pdf-exec-sub">${dhStats.steadfastDays} يوم ثبات • ${inv.dhunubCovenants} عهد • مراجعة ${dhStats.reviewRate}%</div>
        </div>`);
    }
    if (!selectedSet || selectedSet.has('goals2027')) {
      cards.push(`
        <div class="pdf-exec-card p-goals2027">
          <div class="pdf-exec-head">◎ أهداف 2027</div>
          <div class="pdf-exec-stat">${inv.goals2027Goals} هدف</div>
          <div class="pdf-exec-sub">${inv.goals2027Logs} يومية • ${inv.goals2027TodayTasks} مهمة يومية</div>
        </div>`);
    }
    if (!selectedSet || selectedSet.has('shukr')) {
      cards.push(`
        <div class="pdf-exec-card p-shukr">
          <div class="pdf-exec-head">✨ منصة الشكر</div>
          <div class="pdf-exec-stat">${inv.shukrGratitudes + inv.shukrStories} قيد</div>
          <div class="pdf-exec-sub">${inv.shukrGratitudes} نعمة • ${inv.shukrStories} موقف لطف</div>
        </div>`);
    }
    if (!selectedSet || selectedSet.has('basira')) {
      cards.push(`
        <div class="pdf-exec-card p-basira">
          <div class="pdf-exec-head">🧭 منصة البصيرة</div>
          <div class="pdf-exec-stat">${inv.basiraExperiences} تجربة</div>
          <div class="pdf-exec-sub">${inv.basiraCapsules} كبسولة زمنية • ${inv.synapseLinks} رابط تكامل</div>
        </div>`);
    }
    if (cards.length === 0) return '';
    return `<div class="pdf-exec-ribbon" style="grid-template-columns:repeat(${Math.min(4, cards.length)},1fr);">${cards.join('')}</div>`;
  }

  function buildRadarPdfBlock(rangeDays, isMinimal) {
    const snap = global.ManasatCore?.getBalanceRadarSnapshot?.(rangeDays);
    if (!snap || !Array.isArray(snap.axes) || snap.axes.length === 0) return '';

    const cx = 90;
    const cy = 90;
    const maxR = 60;
    const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    const pt = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    const padded = [
      snap.axes[0] || { label: 'الإنجاز', score: 0, accent: '#0F6B7A' },
      snap.axes[1] || { label: 'النقاء', score: 0, accent: '#1E5647' },
      snap.axes[2] || { label: 'الامتنان', score: 0, accent: '#9E7027' },
      snap.axes[3] || { label: 'الوضوح', score: 0, accent: '#3A5284' },
    ];

    const gridPolys = [0.25, 0.5, 0.75, 1]
      .map((f) => `<polygon points="${angles.map((a) => pt(maxR * f, a)).join(' ')}" fill="none" stroke="#DAD5C8" stroke-width="1"></polygon>`)
      .join('');
    const dataPts = padded.map((ax, i) => pt(maxR * Math.max(0.06, ax.score / 100), angles[i]));
    const polyFill = isMinimal ? 'rgba(30,30,30,0.12)' : 'rgba(15,107,122,0.18)';
    const polyStroke = isMinimal ? '#222222' : '#0F6B7A';

    const dots = padded
      .map((ax, i) => {
        const r = maxR * Math.max(0.06, ax.score / 100);
        const fill = isMinimal ? '#222222' : (ax.score > 0 ? ax.accent : '#9DA6A2');
        return `<circle cx="${(cx + r * Math.cos(angles[i])).toFixed(1)}" cy="${(cy + r * Math.sin(angles[i])).toFixed(1)}" r="3.6" fill="${fill}"></circle>`;
      })
      .join('');

    return `
      <div class="pdf-radar-box">
        <div style="text-align:center;">
          <svg class="pdf-radar-svg" viewBox="0 0 180 180">
            ${gridPolys}
            ${angles.map((a) => `<line x1="${cx}" y1="${cy}" x2="${(cx + maxR * Math.cos(a)).toFixed(1)}" y2="${(cy + maxR * Math.sin(a)).toFixed(1)}" stroke="#E4DFD3" stroke-width="1"></line>`).join('')}
            <polygon points="${dataPts.join(' ')}" fill="${polyFill}" stroke="${polyStroke}" stroke-width="2"></polygon>
            ${dots}
            <text x="${cx}" y="18" text-anchor="middle" font-size="9.5" font-weight="700" fill="#2A312F">${escapeHTML(padded[0].label.split(' ')[0])}</text>
            <text x="166" y="${cy + 3}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#2A312F">${escapeHTML(padded[1].label.split(' ')[0])}</text>
            <text x="${cx}" y="170" text-anchor="middle" font-size="9.5" font-weight="700" fill="#2A312F">${escapeHTML(padded[2].label.split(' ')[0])}</text>
            <text x="14" y="${cy + 3}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#2A312F">${escapeHTML(padded[3].label.split(' ')[0])}</text>
          </svg>
          <div style="font-size:10px;font-weight:800;color:#1D2724;margin-top:2px;">التوازن العام: ${snap.overallScore} / 100</div>
        </div>
        <div>
          <div style="font-size:12px;font-weight:800;color:#1D2724;margin-bottom:7px;">🕸️ رادار التوازن الرباعي عبر المنصات</div>
          <div class="pdf-radar-axes">
            ${snap.axes
              .map(
                (ax) => `
                <div class="pdf-radar-ax">
                  <div class="pdf-radar-ax-head">
                    <span>${ax.icon} ${escapeHTML(ax.label)}</span>
                    <strong style="color:${isMinimal ? '#181C1B' : escapeHTML(ax.accent)};">${ax.score}%</strong>
                  </div>
                  <div class="pdf-bar-bg"><div class="pdf-bar-val" style="width:${Math.max(4, ax.score)}%;background:${isMinimal ? '#333333' : escapeHTML(ax.accent)} !important;"></div></div>
                  <div class="pdf-radar-ax-sub">${escapeHTML(ax.detail)}</div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  function buildDhunubSection(range, hideDetails = false, opts = {}) {
    const mode = opts.mode || (hideDetails ? 'summary' : 'full');
    const includeStats = opts.includeStats !== false;
    const includeFullText = opts.includeFullText !== undefined ? Boolean(opts.includeFullText) : (mode === 'full' && !hideDetails);
    const includeTasksAndCovenants = opts.includeTasksAndCovenants !== undefined ? Boolean(opts.includeTasksAndCovenants) : true;
    const includeDailyLogs = opts.includeDailyLogs !== undefined ? Boolean(opts.includeDailyLogs) : (mode !== 'summary');
    const hideSensitive = Boolean(opts.hideSensitive || hideDetails);

    const allEntries = Manasat.Storage.getEntries();
    const filtered = filterByRange(allEntries, range);
    const sessions = Manasat.Storage.getSessions();
    const filteredSessions = !range || range === 'all'
      ? sessions
      : sessions.filter((s) => new Date(s.date || s.createdAt).getTime() >= Date.now() - Number(range) * 86400000);
    const covenants = Manasat.Storage.getCovenants();
    const stats = Manasat.Analytics.computeSummary(filtered, filteredSessions, covenants, allEntries);

    const catBars = stats.categories.slice(0, 6).map(
      (c) => `
      <div class="pdf-bar-item">
        <div class="pdf-bar-head"><span>${escapeHTML(c.label)}</span><strong>${c.count} (${c.percent}%)</strong></div>
        <div class="pdf-bar-bg"><div class="pdf-bar-val" style="width:${Math.max(4, c.percent)}%"></div></div>
      </div>`
    ).join('') || '<p style="font-size:10.5px;color:#5C6B66;margin:0;">لا توجد تصنيفات ضمن هذه الفترة.</p>';

    const trigBars = stats.triggers.slice(0, 6).map(
      (t) => `
      <div class="pdf-bar-item">
        <div class="pdf-bar-head"><span>${escapeHTML(t.label)}</span><strong>${t.count} (${t.percent}%)</strong></div>
        <div class="pdf-bar-bg"><div class="pdf-bar-val gold" style="width:${Math.max(4, t.percent)}%"></div></div>
      </div>`
    ).join('') || '<p style="font-size:10.5px;color:#5C6B66;margin:0;">لا توجد محفّزات مسجّلة ضمن هذه الفترة.</p>';

    const rowsHtml = filtered.map((e) => {
      const dt = Manasat.SessionTimer.parseDateSafe(e.occurredAt || e.createdAt);
      const dateStr = `${Manasat.SessionTimer.formatGregorianDate(dt)}<br/><span style="color:#7B8883;font-size:9.3px;">${Manasat.SessionTimer.formatTime(dt)}</span>`;
      const catLabel = Manasat.Analytics.getCategoryLabel(e.category);
      const tags = (e.hashtags || []).map((t) => `<span class="pdf-tag">#${escapeHTML(t)}</span>`).join('');
      const remedies = (e.remedyPlan || []).map(escapeHTML).join('، ');
      const triggers = (e.triggers || []).map(escapeHTML).join('، ');
      const todos = Array.isArray(e.todos) ? e.todos : [];
      const todosListHtml = includeTasksAndCovenants && !hideSensitive && todos.length > 0
        ? `<ul style="margin:4px 0 0;padding-inline-start:15px;font-size:9.8px;color:#2E3B37;">${todos.map((td) => `<li>${td.done ? '✓' : '○'} ${escapeHTML(td.text)}</li>`).join('')}</ul>`
        : todos.length > 0
        ? `<div style="color:#1E5647;font-size:9.8px;margin-top:3px;">مهام عملية: ${todos.filter((t) => t.done).length}/${todos.length}</div>`
        : '';
      const istighfarBadge = Number(e.istighfarCount || 0) > 0 ? `<div style="color:#9E7432;font-size:9.4px;margin-top:2px;">الاستغفار: ${Number(e.istighfarCount)}</div>` : '';
      return `
        <tr>
          <td style="white-space:nowrap;">${dateStr}</td>
          <td>
            <strong>${escapeHTML(e.title)}</strong>
            ${includeFullText && !hideSensitive && e.details ? `<div style="color:#465450;margin-top:3px;white-space:pre-line;">${escapeHTML(e.details)}</div>` : ''}
            ${includeFullText && !hideSensitive && triggers ? `<div style="color:#8F6422;font-size:9.6px;margin-top:3px;"><strong>المحفّزات:</strong> ${triggers}</div>` : ''}
            ${includeFullText && !hideSensitive && e.ifThenPlan ? `<div style="color:#1E5647;font-size:9.6px;margin-top:2px;"><strong>قاعدة (لو تكرّر):</strong> ${escapeHTML(e.ifThenPlan)}</div>` : ''}
            ${tags ? `<div style="margin-top:3px;">${tags}</div>` : ''}
          </td>
          <td>${escapeHTML(catLabel)}</td>
          <td><span class="pdf-pill ${escapeHTML(e.status)}">${statusArabic(e.status)}</span>${istighfarBadge}</td>
          <td>
            ${remedies ? `<div style="font-size:9.8px;">${remedies}</div>` : ''}
            ${includeFullText && !hideSensitive && e.remedyNotes ? `<div style="color:#52615C;font-size:9.8px;margin-top:3px;white-space:pre-line;">${escapeHTML(e.remedyNotes)}</div>` : ''}
            ${todosListHtml}
          </td>
        </tr>`;
    }).join('');

    const covenantsHtml = includeTasksAndCovenants && covenants.length > 0
      ? `<div class="pdf-section">
           <h3 class="pdf-section-title">🤝 العهود العملية النشطة (${covenants.length})</h3>
           <table class="pdf-table">
             <thead><tr><th style="width:28%;">العهد</th><th style="width:34%;">البديل الصالح / الخطة</th><th style="width:14%;">الثبات</th><th style="width:24%;">ملاحظات</th></tr></thead>
             <tbody>
               ${covenants.map((c) => `
                 <tr>
                   <td><strong>${escapeHTML(c.title)}</strong></td>
                   <td>${escapeHTML(c.replacementHabit || '—')}</td>
                   <td><strong>${Number(c.streakDays || 0)} يوم</strong></td>
                   <td style="font-size:9.8px;color:#52615C;white-space:pre-line;">${includeFullText && !hideSensitive ? escapeHTML(c.notes || '—') : '—'}</td>
                 </tr>`).join('')}
             </tbody>
           </table>
         </div>`
      : '';

    const sessionsHtml = includeDailyLogs && includeFullText && filteredSessions.length > 0
      ? `<div class="pdf-section pdf-card-box">
           <h3 class="pdf-section-title">🕯️ جلسات المحاسبة المسجّلة (${filteredSessions.length})</h3>
           <ul style="margin:0;padding-inline-start:18px;font-size:10.2px;color:#2C3834;">
             ${filteredSessions.slice(0, 40).map((s) => {
               const dt = Manasat.SessionTimer.parseDateSafe(s.date || s.createdAt);
               const mins = Math.max(1, Math.round(Number(s.durationSec || 60) / 60));
               return `<li style="margin-bottom:3px;"><strong>${escapeHTML(Manasat.SessionTimer.formatGregorianDate(dt))}</strong> — ${mins} دقيقة${!hideSensitive && s.note ? `: ${escapeHTML(s.note)}` : ''}</li>`;
             }).join('')}
           </ul>
         </div>`
      : '';

    return `
      <div class="pdf-platform-block" style="border-top-color:#1E5647;">
        <div class="pdf-platform-header" style="background:#EEF5F2 !important;color:#143A30 !important;border-inline-start:5px solid #1E5647;">
          <h2>🌿 منصة الذنوب — محاسبة النفس والتوبة والمتابعة</h2>
          <span>${filtered.length} وقفة • ${covenants.length} عهد • ${filteredSessions.length} جلسة محاسبة</span>
        </div>

        ${
          includeStats
            ? `<div class="pdf-kpi-grid">
                 <div class="pdf-kpi"><div class="pdf-kpi-label">إجمالي الوقفات</div><div class="pdf-kpi-val">${stats.total}</div></div>
                 <div class="pdf-kpi success"><div class="pdf-kpi-label">معدل المراجعة والإصلاح</div><div class="pdf-kpi-val">${stats.reviewRate}%</div></div>
                 <div class="pdf-kpi gold"><div class="pdf-kpi-label">أيام الثبات الحالية</div><div class="pdf-kpi-val">${stats.steadfastDays} يوم</div></div>
                 <div class="pdf-kpi info"><div class="pdf-kpi-label">العهود / الجلسات</div><div class="pdf-kpi-val">${stats.activeCovenants} / ${filteredSessions.length}</div></div>
               </div>
               <div class="pdf-section pdf-two-col">
                 <div class="pdf-card-box"><h3 class="pdf-section-title">التوزيع حسب التصنيف</h3>${catBars}</div>
                 <div class="pdf-card-box"><h3 class="pdf-section-title">أبرز المحفّزات والأسباب</h3>${trigBars}</div>
               </div>`
            : ''
        }

        <div class="pdf-section">
          <h3 class="pdf-section-title">${mode === 'summary' ? 'ملخص الوقفات' : 'سجل الوقفات التفصيلي'} (${filtered.length})</h3>
          ${
            filtered.length > 0
              ? `<table class="pdf-table">
                  <thead>
                    <tr>
                      <th style="width:13%;">التاريخ</th>
                      <th style="width:36%;">العنوان والتفاصيل والهاشتاجات</th>
                      <th style="width:12%;">التصنيف</th>
                      <th style="width:12%;">الحالة</th>
                      <th style="width:27%;">خطة الإصلاح والمهام</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>`
              : '<p style="font-size:11px;color:#5C6B66;">لا توجد وقفات مسجّلة ضمن النطاق الزمني المحدد.</p>'
          }
        </div>
        ${covenantsHtml}
        ${sessionsHtml}
      </div>
    `;
  }

  function generateReport(rawOpts = {}) {
    const {
      range = 'all',
      hideDetails = false,
      scope = 'all',
      platforms = null, // array of platform ids or null (all)
      style = 'pro', // 'pro' | 'minimal'
      mode = hideDetails ? 'summary' : 'full', // 'full' | 'summary' | 'custom'
      includeStats = true,
      includeFullText = mode === 'full' && !hideDetails,
      includeTasksAndCovenants = true,
      includeDailyLogs = mode !== 'summary',
      hideSensitive = Boolean(hideDetails),
    } = rawOpts;

    const rangeDays = range === 'all' ? null : Number(range);
    const rangeLabel =
      range === '7' ? 'آخر 7 أيام'
      : range === '30' ? 'آخر 30 يوماً'
      : range === '365' ? 'آخر سنة (365 يوماً)'
      : 'كامل السجل';

    const modeLabel =
      mode === 'full' ? 'شامل بالحرف (تفاصيل التفاصيل)'
      : mode === 'summary' ? 'خلاصة تنفيذية ذكية'
      : 'تقرير مخصّص';

    const styleLabel = style === 'minimal' ? 'تصميم بسيط هادئ' : 'تصميم احترافي ملوّن';
    const selectedSet = Array.isArray(platforms) && platforms.length > 0
      ? new Set(platforms)
      : (scope && scope !== 'all' ? new Set([scope]) : null);

    const sectionOpts = {
      mode,
      style,
      includeStats,
      includeFullText,
      includeTasksAndCovenants,
      includeDailyLogs,
      hideSensitive,
    };

    const now = new Date();
    const hijri = Manasat.SessionTimer.formatHijriDate(now);
    const greg = Manasat.SessionTimer.formatGregorianDate(now);
    const wisdom = Manasat.SpiritualData.getDailyWisdom();

    const pluginSections = global.ManasatCore?.collectPdfSections
      ? global.ManasatCore.collectPdfSections(rangeDays, hideSensitive, selectedSet || scope, sectionOpts)
      : [];
    const hasDhunubPluginSection = pluginSections.some((s) => s.id === 'dhunub');
    const includeDhunubFallback = !hasDhunubPluginSection && (!selectedSet || selectedSet.has('dhunub'));

    const isAllSelected = !selectedSet || selectedSet.size >= 4;
    const scopeTitle = isAllSelected
      ? 'التقرير الشامل — مراجعة (جميع المنصات)'
      : selectedSet.size === 1 && pluginSections[0]
      ? `تقرير ${pluginSections[0].name} — مراجعة`
      : `تقرير مخصّص (${pluginSections.length} منصات) — مراجعة`;

    const ribbonHtml = includeStats ? buildExecutiveRibbon(rangeDays, selectedSet) : '';
    const radarHtml = includeStats && isAllSelected ? buildRadarPdfBlock(rangeDays, style === 'minimal') : '';
    const dhunubHtml = includeDhunubFallback ? buildDhunubSection(range, hideSensitive, sectionOpts) : '';
    const pluginsHtml = pluginSections.map((s) => s.html).join('');

    const html = `
      <div class="pdf-banner">
        <div>
          <h1>${escapeHTML(scopeTitle)}</h1>
          <p>${escapeHTML(modeLabel)} • ${escapeHTML(styleLabel)} • النطاق: ${escapeHTML(rangeLabel)}${hideSensitive ? ' • مع إخفاء التفاصيل الحساسة' : ''}</p>
        </div>
        <div class="pdf-meta-box">
          <div>${escapeHTML(hijri)}</div>
          <div>${escapeHTML(greg)}</div>
        </div>
      </div>

      ${ribbonHtml}
      ${radarHtml}
      ${dhunubHtml}
      ${pluginsHtml}

      <div class="pdf-quote">
        <div class="pdf-quote-text">${escapeHTML(wisdom.text)}</div>
        <div style="font-size:10.5px;color:#7C5C24;font-weight:600;">${escapeHTML(wisdom.source)}</div>
      </div>

      <div class="pdf-footer">
        <span>مراجعة — استوديو التقارير الشاملة (محلي 100%)</span>
        <span>«إنّ الله يحبّ التوابين ويحبّ المتطهرين»</span>
      </div>
    `;

    const root = document.getElementById('print-report-root');
    if (!root) return;
    root.classList.toggle('pdf-minimal', style === 'minimal');
    root.innerHTML = html;
    setTimeout(() => global.print(), 140);
  }

  function generateMonthlyDigestReport(digest) {
    if (!digest) return;
    const now = new Date();
    const hijri = Manasat.SessionTimer.formatHijriDate(now);
    const greg = Manasat.SessionTimer.formatGregorianDate(now);
    const wisdom = Manasat.SpiritualData.getDailyWisdom();

    const platBlocks = (digest.platformHighlights || [])
      .map((ph) => {
        const list = (ph.topItems || [])
          .map((it) => `<li style="margin-bottom:5px;"><strong>${escapeHTML(it.title)}</strong>${it.sub ? ` — <span style="color:#52615C;">${escapeHTML(it.sub)}</span>` : ''}</li>`)
          .join('');
        return `
          <div class="pdf-section pdf-card-box" style="border-inline-start:4px solid ${escapeHTML(ph.accent || '#9E7027')};">
            <h2 class="pdf-section-title" style="color:${escapeHTML(ph.accent || '#9E7027')};">${escapeHTML(ph.icon)} ${escapeHTML(ph.name)} — ${escapeHTML(ph.summary || '')}</h2>
            ${list ? `<ul style="margin:0;padding-inline-start:18px;font-size:11px;">${list}</ul>` : '<p style="font-size:10.8px;color:#5C6B66;margin:0;">لا توجد قيود مضافة خلال هذا الشهر.</p>'}
          </div>`;
      })
      .join('');

    const html = `
      <div class="pdf-banner">
        <div>
          <h1>ملخص شهر ${escapeHTML(digest.curMonth.label)} — مراجعة</h1>
          <p>ملخص هجري شامل عبر جميع منصاتك • مقارنة بشهر ${escapeHTML(digest.prevMonth.label || 'السابق')}</p>
        </div>
        <div class="pdf-meta-box"><div>${escapeHTML(hijri)}</div><div>${escapeHTML(greg)}</div></div>
      </div>

      <div class="pdf-kpi-grid">
        <div class="pdf-kpi"><div class="pdf-kpi-label">أيام الحضور بالشهر</div><div class="pdf-kpi-val">${digest.activeDays} يوم</div></div>
        <div class="pdf-kpi success"><div class="pdf-kpi-label">معدل المراجعة</div><div class="pdf-kpi-val">${digest.reviewRate}%</div></div>
        <div class="pdf-kpi gold"><div class="pdf-kpi-label">وقفات المحاسبة</div><div class="pdf-kpi-val">${digest.dhunubCount}</div></div>
        <div class="pdf-kpi info"><div class="pdf-kpi-label">الشهر السابق</div><div class="pdf-kpi-val">${digest.prevDhunubCount}</div></div>
      </div>

      <div class="pdf-card-box">
        <h2 class="pdf-section-title">📈 خلاصة المقارنة الشهرية</h2>
        <p style="font-size:11.5px;margin:0 0 5px;">${escapeHTML(digest.trendLabel)}</p>
        <p style="font-size:11px;color:#52615C;margin:0;">
          <strong>أكثر مجال مجاهدة:</strong> ${digest.topCategory ? escapeHTML(`${digest.topCategory.label} (${digest.topCategory.count})`) : '—'}
          &nbsp;•&nbsp;
          <strong>أبرز محفّز:</strong> ${digest.topTrigger ? escapeHTML(`${digest.topTrigger.label} (${digest.topTrigger.count})`) : '—'}
        </p>
      </div>
      ${platBlocks}
      <div class="pdf-quote">
        <div class="pdf-quote-text">${escapeHTML(wisdom.text)}</div>
        <div style="font-size:10.5px;color:#7C5C24;font-weight:600;">${escapeHTML(wisdom.source)}</div>
      </div>
      <div class="pdf-footer"><span>ملخص الشهر الهجري — مراجعة (محلي 100%)</span><span>«لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ»</span></div>
    `;

    const root = document.getElementById('print-report-root');
    if (!root) return;
    root.classList.remove('pdf-minimal');
    root.innerHTML = html;
    setTimeout(() => global.print(), 140);
  }

  function generateAnnualDigestReport(digest) {
    if (!digest) return;
    const now = new Date();
    const hijri = Manasat.SessionTimer.formatHijriDate(now);
    const greg = Manasat.SessionTimer.formatGregorianDate(now);
    const wisdom = Manasat.SpiritualData.getDailyWisdom();

    const monthRows = (digest.months || [])
      .map(
        (m) => `
        <tr>
          <td><strong>${escapeHTML(m.name)}</strong></td>
          <td>${m.activeDays} يوم</td>
          <td>${m.dhunubCount}</td>
          <td>${m.otherCount}</td>
          <td><strong>${m.total}</strong></td>
        </tr>`
      )
      .join('');

    const platBlocks = (digest.platformHighlights || [])
      .map((ph) => {
        const list = (ph.topItems || [])
          .map((it) => `<li style="margin-bottom:5px;"><strong>${escapeHTML(it.title)}</strong>${it.sub ? ` — <span style="color:#52615C;">${escapeHTML(it.sub)}</span>` : ''}</li>`)
          .join('');
        return `
          <div class="pdf-section pdf-card-box" style="border-inline-start:4px solid ${escapeHTML(ph.accent || '#9E7027')};">
            <h2 class="pdf-section-title" style="color:${escapeHTML(ph.accent || '#9E7027')};">${escapeHTML(ph.icon)} ${escapeHTML(ph.name)} — ${escapeHTML(ph.summary || '')}</h2>
            ${list ? `<ul style="margin:0;padding-inline-start:18px;font-size:11px;">${list}</ul>` : '<p style="font-size:10.8px;color:#5C6B66;margin:0;">لا توجد قيود مضافة خلال هذا العام.</p>'}
          </div>`;
      })
      .join('');

    const html = `
      <div class="pdf-banner">
        <div>
          <h1>التقرير السنوي الشامل لعام ${escapeHTML(digest.yearLabel)} — مراجعة</h1>
          <p>حصاد عام كامل عبر جميع منصاتك • ${digest.calMode === 'hijri' ? 'التقويم الهجري' : 'التقويم الميلادي'}</p>
        </div>
        <div class="pdf-meta-box"><div>${escapeHTML(hijri)}</div><div>${escapeHTML(greg)}</div></div>
      </div>

      <div class="pdf-kpi-grid">
        <div class="pdf-kpi"><div class="pdf-kpi-label">أيام الحضور السنوية</div><div class="pdf-kpi-val">${digest.activeDays} يوم</div></div>
        <div class="pdf-kpi success"><div class="pdf-kpi-label">معدل المراجعة</div><div class="pdf-kpi-val">${digest.reviewRate}%</div></div>
        <div class="pdf-kpi gold"><div class="pdf-kpi-label">وقفات المحاسبة</div><div class="pdf-kpi-val">${digest.dhunubCount}</div></div>
        <div class="pdf-kpi info"><div class="pdf-kpi-label">المنصات الأخرى</div><div class="pdf-kpi-val">${digest.otherPlatformsTotal}</div></div>
      </div>

      <div class="pdf-card-box">
        <h2 class="pdf-section-title">📈 قراءة الحصاد السنوي</h2>
        <p style="font-size:11.5px;margin:0 0 5px;">${escapeHTML(digest.yearTrendLabel)}</p>
        <p style="font-size:11px;color:#52615C;margin:0;">
          <strong>أكثر شهر حضوراً:</strong> ${digest.bestActiveMonth ? escapeHTML(`${digest.bestActiveMonth.name} (${digest.bestActiveMonth.activeDays} يوم)`) : '—'}
          &nbsp;•&nbsp;
          <strong>أكثر مجال مجاهدة:</strong> ${digest.topCategory ? escapeHTML(`${digest.topCategory.label} (${digest.topCategory.count})`) : '—'}
          &nbsp;•&nbsp;
          <strong>أطول سلسلة ثبات:</strong> ${digest.longestGapDays || 0} يوم
        </p>
      </div>

      <div class="pdf-section">
        <h2 class="pdf-section-title">🗓️ جدول الـ 12 شهراً لعام ${escapeHTML(digest.yearLabel)}</h2>
        <table class="pdf-table">
          <thead><tr><th style="width:28%;">الشهر</th><th style="width:18%;">أيام الحضور</th><th style="width:18%;">المحاسبة</th><th style="width:18%;">المنصات الأخرى</th><th style="width:18%;">الإجمالي</th></tr></thead>
          <tbody>${monthRows}</tbody>
        </table>
      </div>
      ${platBlocks}
      <div class="pdf-quote">
        <div class="pdf-quote-text">${escapeHTML(wisdom.text)}</div>
        <div style="font-size:10.5px;color:#7C5C24;font-weight:600;">${escapeHTML(wisdom.source)}</div>
      </div>
      <div class="pdf-footer"><span>التقرير السنوي الشامل — مراجعة (محلي 100%)</span><span>«والذين جاهدوا فينا لنهدينّهم سبلنا»</span></div>
    `;

    const root = document.getElementById('print-report-root');
    if (!root) return;
    root.classList.remove('pdf-minimal');
    root.innerHTML = html;
    setTimeout(() => global.print(), 140);
  }

  Manasat.PdfExport = {
    generateReport,
    generateMonthlyDigestReport,
    generateAnnualDigestReport,
    buildDhunubSection,
  };
})(window);
