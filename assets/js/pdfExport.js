/**
 * pdfExport.js — محرك التقرير الشامل الاحترافي الملون بصيغة PDF لجميع المنصات (v12)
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
    return entries.filter((e) => new Date(e.occurredAt || e.createdAt).getTime() >= cutoff);
  }

  function buildExecutiveRibbon(rangeDays) {
    const inv = Manasat.Storage.getBackupInventorySummary();
    const allEntries = Manasat.Storage.getEntries();
    const dhStats = Manasat.Analytics.computeSummary(
      filterByRange(allEntries, rangeDays),
      Manasat.Storage.getSessions(),
      Manasat.Storage.getCovenants(),
      allEntries
    );
    return `
      <div class="pdf-exec-ribbon">
        <div class="pdf-exec-card p-dhunub">
          <div class="pdf-exec-head">🌿 منصة الذنوب</div>
          <div class="pdf-exec-stat">${inv.dhunubEntries} وقفة</div>
          <div class="pdf-exec-sub">${dhStats.steadfastDays} يوم ثبات • ${inv.dhunubCovenants} عهد • مراجعة ${dhStats.reviewRate}%</div>
        </div>
        <div class="pdf-exec-card p-goals2027">
          <div class="pdf-exec-head">🎯 أهداف 2027</div>
          <div class="pdf-exec-stat">${inv.goals2027Goals} هدف</div>
          <div class="pdf-exec-sub">${inv.goals2027Logs} يومية • ${inv.goals2027TodayTasks} مهمة يومية</div>
        </div>
        <div class="pdf-exec-card p-shukr">
          <div class="pdf-exec-head">✨ منصة الشكر</div>
          <div class="pdf-exec-stat">${inv.shukrGratitudes + inv.shukrStories} قيد</div>
          <div class="pdf-exec-sub">${inv.shukrGratitudes} نعمة • ${inv.shukrStories} موقف لطف</div>
        </div>
        <div class="pdf-exec-card p-basira">
          <div class="pdf-exec-head">🧭 منصة البصيرة</div>
          <div class="pdf-exec-stat">${inv.basiraExperiences} تجربة</div>
          <div class="pdf-exec-sub">${inv.basiraCapsules} كبسولة زمنية • ${inv.synapseLinks} رابط تكامل</div>
        </div>
      </div>
    `;
  }

  function buildDhunubSection(range, hideDetails) {
    const allEntries = Manasat.Storage.getEntries();
    const filtered = filterByRange(allEntries, range);
    const sessions = Manasat.Storage.getSessions();
    const covenants = Manasat.Storage.getCovenants();
    const stats = Manasat.Analytics.computeSummary(filtered, sessions, covenants, allEntries);

    const catBars = stats.categories.slice(0, 6).map(
      (c) => `
      <div class="pdf-bar-item">
        <div class="pdf-bar-head"><span>${escapeHTML(c.label)}</span><strong>${c.count} (${c.percent}%)</strong></div>
        <div class="pdf-bar-bg"><div class="pdf-bar-val" style="width:${Math.max(4, c.percent)}%"></div></div>
      </div>`
    ).join('') || '<p style="font-size:11px;color:#5C6B66;margin:0;">لا توجد تصنيفات ضمن هذه الفترة.</p>';

    const trigBars = stats.triggers.slice(0, 6).map(
      (t) => `
      <div class="pdf-bar-item">
        <div class="pdf-bar-head"><span>${escapeHTML(t.label)}</span><strong>${t.count} (${t.percent}%)</strong></div>
        <div class="pdf-bar-bg"><div class="pdf-bar-val gold" style="width:${Math.max(4, t.percent)}%"></div></div>
      </div>`
    ).join('') || '<p style="font-size:11px;color:#5C6B66;margin:0;">لا توجد محفّزات مسجّلة ضمن هذه الفترة.</p>';

    const rowsHtml = filtered.map((e) => {
      const dt = new Date(e.occurredAt || e.createdAt);
      const dateStr = `${Manasat.SessionTimer.formatGregorianDate(dt)}<br/><span style="color:#7B8883;font-size:9.5px;">${Manasat.SessionTimer.formatTime(dt)}</span>`;
      const catLabel = Manasat.Analytics.getCategoryLabel(e.category);
      const tags = (e.hashtags || []).map((t) => `<span class="pdf-tag">#${escapeHTML(t)}</span>`).join('');
      const remedies = (e.remedyPlan || []).map(escapeHTML).join('، ');
      const triggers = (e.triggers || []).map(escapeHTML).join('، ');
      const todos = Array.isArray(e.todos) ? e.todos : [];
      const todosListHtml = !hideDetails && todos.length > 0
        ? `<ul style="margin:4px 0 0;padding-inline-start:15px;font-size:10px;color:#2E3B37;">${todos.map((td) => `<li>${td.done ? '✓' : '○'} ${escapeHTML(td.text)}</li>`).join('')}</ul>`
        : todos.length > 0
        ? `<div style="color:#1E5647;font-size:10px;margin-top:3px;">مهام عملية: ${todos.filter((t) => t.done).length}/${todos.length}</div>`
        : '';
      const istighfarBadge = Number(e.istighfarCount || 0) > 0 ? `<div style="color:#9E7432;font-size:9.5px;margin-top:2px;">الاستغفار: ${Number(e.istighfarCount)}</div>` : '';
      return `
        <tr>
          <td style="white-space:nowrap;">${dateStr}</td>
          <td>
            <strong>${escapeHTML(e.title)}</strong>
            ${!hideDetails && e.details ? `<div style="color:#465450;margin-top:3px;white-space:pre-line;">${escapeHTML(e.details)}</div>` : ''}
            ${!hideDetails && triggers ? `<div style="color:#8F6422;font-size:9.8px;margin-top:3px;"><strong>المحفّزات:</strong> ${triggers}</div>` : ''}
            ${!hideDetails && e.ifThenPlan ? `<div style="color:#1E5647;font-size:9.8px;margin-top:2px;"><strong>قاعدة (لو تكرّر):</strong> ${escapeHTML(e.ifThenPlan)}</div>` : ''}
            ${tags ? `<div style="margin-top:3px;">${tags}</div>` : ''}
          </td>
          <td>${escapeHTML(catLabel)}</td>
          <td><span class="pdf-pill ${escapeHTML(e.status)}">${statusArabic(e.status)}</span>${istighfarBadge}</td>
          <td>
            ${remedies ? `<div style="font-size:10px;">${remedies}</div>` : ''}
            ${!hideDetails && e.remedyNotes ? `<div style="color:#52615C;font-size:10px;margin-top:3px;white-space:pre-line;">${escapeHTML(e.remedyNotes)}</div>` : ''}
            ${todosListHtml}
          </td>
        </tr>`;
    }).join('');

    const covenantsHtml = covenants.length > 0
      ? `<div class="pdf-section">
           <h3 class="pdf-section-title">🤝 العهود العملية النشطة (${covenants.length})</h3>
           <table class="pdf-table">
             <thead><tr><th style="width:30%;">العهد</th><th style="width:34%;">البديل الصالح / الخطة</th><th style="width:14%;">الثبات</th><th style="width:22%;">ملاحظات</th></tr></thead>
             <tbody>
               ${covenants.map((c) => `
                 <tr>
                   <td><strong>${escapeHTML(c.title)}</strong></td>
                   <td>${escapeHTML(c.replacementHabit || '—')}</td>
                   <td><strong>${Number(c.streakDays || 0)} يوم</strong></td>
                   <td style="font-size:10px;color:#52615C;">${!hideDetails ? escapeHTML(c.notes || '—') : '—'}</td>
                 </tr>`).join('')}
             </tbody>
           </table>
         </div>`
      : '';

    return `
      <div class="pdf-platform-block" style="border-top-color:#1E5647;">
        <div class="pdf-platform-header" style="background:#EEF5F2 !important;color:#143A30 !important;border-inline-start:5px solid #1E5647;">
          <h2>🌿 منصة الذنوب — محاسبة النفس والتوبة والمتابعة</h2>
          <span>${filtered.length} وقفة • ${covenants.length} عهد • ${sessions.length} جلسة محاسبة</span>
        </div>

        <div class="pdf-kpi-grid">
          <div class="pdf-kpi"><div class="pdf-kpi-label">إجمالي الوقفات</div><div class="pdf-kpi-val">${stats.total}</div></div>
          <div class="pdf-kpi success"><div class="pdf-kpi-label">معدل المراجعة والإصلاح</div><div class="pdf-kpi-val">${stats.reviewRate}%</div></div>
          <div class="pdf-kpi gold"><div class="pdf-kpi-label">أيام الثبات الحالية</div><div class="pdf-kpi-val">${stats.steadfastDays} يوم</div></div>
          <div class="pdf-kpi info"><div class="pdf-kpi-label">العهود / الجلسات</div><div class="pdf-kpi-val">${stats.activeCovenants} / ${sessions.length}</div></div>
        </div>

        <div class="pdf-section pdf-two-col">
          <div class="pdf-card-box"><h3 class="pdf-section-title">التوزيع حسب التصنيف</h3>${catBars}</div>
          <div class="pdf-card-box"><h3 class="pdf-section-title">أبرز المحفّزات والأسباب</h3>${trigBars}</div>
        </div>

        <div class="pdf-section">
          <h3 class="pdf-section-title">سجل الوقفات التفصيلي (${filtered.length})</h3>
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
              : '<p style="font-size:11.5px;color:#5C6B66;">لا توجد وقفات مسجّلة ضمن النطاق الزمني المحدد.</p>'
          }
        </div>
        ${covenantsHtml}
      </div>
    `;
  }

  function generateReport({ range = 'all', hideDetails = false, scope = 'all' } = {}) {
    const rangeDays = range === 'all' ? null : Number(range);
    const rangeLabel =
      range === '7' ? 'آخر 7 أيام'
      : range === '30' ? 'آخر 30 يوماً'
      : range === '365' ? 'آخر سنة (365 يوماً)'
      : 'كامل السجل';

    const now = new Date();
    const hijri = Manasat.SessionTimer.formatHijriDate(now);
    const greg = Manasat.SessionTimer.formatGregorianDate(now);
    const wisdom = Manasat.SpiritualData.getDailyWisdom();

    const pluginSections = global.ManasatCore?.collectPdfSections
      ? global.ManasatCore.collectPdfSections(rangeDays, hideDetails, scope)
      : [];
    const hasDhunubPluginSection = pluginSections.some((s) => s.id === 'dhunub');
    const includeDhunubFallback = !hasDhunubPluginSection && (scope === 'all' || scope === 'dhunub');

    const scopeTitle =
      scope === 'all' ? 'التقرير التنفيذي الشامل — مراجعة (جميع المنصات)'
      : `تقرير ${pluginSections[0]?.name || 'المنصة'} — مراجعة`;

    const ribbonHtml = scope === 'all' ? buildExecutiveRibbon(rangeDays) : '';
    const dhunubHtml = includeDhunubFallback ? buildDhunubSection(range, hideDetails) : '';
    const pluginsHtml = pluginSections.map((s) => s.html).join('');

    const html = `
      <div class="pdf-banner">
        <div>
          <h1>${escapeHTML(scopeTitle)}</h1>
          <p>تقرير شخصي خاص مُولّد محلياً بالكامل • النطاق: ${escapeHTML(rangeLabel)}${hideDetails ? ' • وضع إخفاء التفاصيل' : ' • شامل كافة المدخلات'}</p>
        </div>
        <div class="pdf-meta-box">
          <div>${escapeHTML(hijri)}</div>
          <div>${escapeHTML(greg)}</div>
        </div>
      </div>

      ${ribbonHtml}
      ${dhunubHtml}
      ${pluginsHtml}

      <div class="pdf-quote">
        <div class="pdf-quote-text">${escapeHTML(wisdom.text)}</div>
        <div style="font-size:11px;color:#7C5C24;font-weight:600;">${escapeHTML(wisdom.source)}</div>
      </div>

      <div class="pdf-footer">
        <span>مراجعة — التقرير الشامل لجميع المنصات (محلي 100%)</span>
        <span>«إنّ الله يحبّ التوابين ويحبّ المتطهرين»</span>
      </div>
    `;

    const root = document.getElementById('print-report-root');
    if (!root) return;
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
            ${list ? `<ul style="margin:0;padding-inline-start:18px;font-size:11.5px;">${list}</ul>` : '<p style="font-size:11px;color:#5C6B66;margin:0;">لا توجد قيود مضافة خلال هذا الشهر.</p>'}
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
        <p style="font-size:12px;margin:0 0 5px;">${escapeHTML(digest.trendLabel)}</p>
        <p style="font-size:11.5px;color:#52615C;margin:0;">
          <strong>أكثر مجال مجاهدة:</strong> ${digest.topCategory ? escapeHTML(`${digest.topCategory.label} (${digest.topCategory.count})`) : '—'}
          &nbsp;•&nbsp;
          <strong>أبرز محفّز:</strong> ${digest.topTrigger ? escapeHTML(`${digest.topTrigger.label} (${digest.topTrigger.count})`) : '—'}
        </p>
      </div>
      ${platBlocks}
      <div class="pdf-quote">
        <div class="pdf-quote-text">${escapeHTML(wisdom.text)}</div>
        <div style="font-size:11px;color:#7C5C24;font-weight:600;">${escapeHTML(wisdom.source)}</div>
      </div>
      <div class="pdf-footer"><span>ملخص الشهر الهجري — مراجعة (محلي 100%)</span><span>«لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ»</span></div>
    `;

    const root = document.getElementById('print-report-root');
    if (!root) return;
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
            ${list ? `<ul style="margin:0;padding-inline-start:18px;font-size:11.5px;">${list}</ul>` : '<p style="font-size:11px;color:#5C6B66;margin:0;">لا توجد قيود مضافة خلال هذا العام.</p>'}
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
        <p style="font-size:12px;margin:0 0 5px;">${escapeHTML(digest.yearTrendLabel)}</p>
        <p style="font-size:11.5px;color:#52615C;margin:0;">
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
        <div style="font-size:11px;color:#7C5C24;font-weight:600;">${escapeHTML(wisdom.source)}</div>
      </div>
      <div class="pdf-footer"><span>التقرير السنوي الشامل — مراجعة (محلي 100%)</span><span>«والذين جاهدوا فينا لنهدينّهم سبلنا»</span></div>
    `;

    const root = document.getElementById('print-report-root');
    if (!root) return;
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
