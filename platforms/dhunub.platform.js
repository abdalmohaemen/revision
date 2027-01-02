/**
 * dhunub.platform.js — «منصة الذنوب» (الإصدار 12 مفصول كملف مستقل 100%)
 * - نفس التصميم والمزايا والألوان والهيكل من الإصدار 12 حرفياً دون أي تعديل شكلي
 * - معزولة بالكامل في ملف مستقل قابل للاستيراد أو الإخفاء أو التحديث عبر ManasatCore
 */
(function (global) {
  'use strict';

  const DHUNUB_TEMPLATE_HTML = "\n    <!-- شريط التنقل (سطح المكتب والتابلت) -->\n    <nav class=\"nav-bar\" style=\"margin-top:0;\" aria-label=\"الأقسام الرئيسية\">\n      <div class=\"nav-tabs\" role=\"tablist\">\n        <button type=\"button\" class=\"nav-tab active\" role=\"tab\" aria-selected=\"true\" data-view=\"dashboard\">🌿 لوحة السكينة</button>\n        <button type=\"button\" class=\"nav-tab\" role=\"tab\" aria-selected=\"false\" data-view=\"log\">\n          📒 سجل المحاسبة <span class=\"tab-badge\" id=\"tab-log-badge\">0</span>\n        </button>\n        <button type=\"button\" class=\"nav-tab\" role=\"tab\" aria-selected=\"false\" data-view=\"analytics\">📊 التحليلات والأنماط</button>\n        <button type=\"button\" class=\"nav-tab\" role=\"tab\" aria-selected=\"false\" data-view=\"covenants\">🤝 المواثيق والعهود</button>\n        <button type=\"button\" class=\"nav-tab\" role=\"tab\" aria-selected=\"false\" data-view=\"spiritual\">✨ النفحات الروحية</button>\n      </div>\n    </nav>\n\n    <div class=\"app-main\" style=\"padding-top:0;\">\n\n      <!-- القسم 1: لوحة السكينة -->\n      <section id=\"view-dashboard\" class=\"view-section active\">\n        <div class=\"stack\">\n          <!-- تنبيه حماية الخزنة المشفّرة في حالة القراءة الآمنة -->\n          <div id=\"vault-readonly-banner\" class=\"vault-warning-banner hidden\">\n            <div style=\"min-width:0;flex:1;\">\n              <strong style=\"color:var(--status-danger);font-size:var(--text-sm);\">🔒 وضع الحماية للقراءة فقط</strong>\n              <div id=\"vault-readonly-text\" class=\"text-xs text-secondary\"></div>\n            </div>\n            <button type=\"button\" id=\"vault-retry-btn\" class=\"btn btn-sm btn-secondary\">إعادة المحاولة ↻</button>\n          </div>\n\n          <!-- شريط حضور اليوم الصامت عبر جميع المنصات -->\n          <div id=\"dashboard-today-pulse\" class=\"today-pulse-bar\" aria-label=\"حضور اليوم عبر المنصات\"></div>\n\n          <!-- شريط استرجاع المسودة التلقائية المحفوظة آنياً -->\n          <div id=\"draft-recovery-banner\" class=\"draft-recovery-banner hidden\">\n            <div style=\"min-width:0;\">\n              <div style=\"font-weight:700;font-size:var(--text-sm);\">📝 لديك مسودة وقفة محفوظة تلقائياً</div>\n              <div id=\"draft-recovery-snippet\" class=\"text-xs text-secondary\"></div>\n            </div>\n            <div class=\"flex-row\">\n              <button type=\"button\" id=\"draft-resume-btn\" class=\"btn btn-sm btn-primary\">استكمال الكتابة</button>\n              <button type=\"button\" id=\"draft-discard-btn\" class=\"btn btn-sm btn-ghost\">مسح</button>\n            </div>\n          </div>\n\n          <article class=\"card spiritual-card\">\n            <div class=\"flex-between\">\n              <span id=\"hero-spiritual-tag\" class=\"spiritual-tag\"></span>\n              <button type=\"button\" id=\"next-wisdom-btn\" class=\"btn btn-sm btn-ghost\">نفحة أخرى ↻</button>\n            </div>\n            <p id=\"hero-spiritual-text\" class=\"spiritual-text\"></p>\n            <div id=\"hero-spiritual-source\" class=\"spiritual-source\"></div>\n          </article>\n\n          <div class=\"grid grid-4\">\n            <div class=\"card stat-card stat-accent-gold\">\n              <span class=\"stat-label\">أيام الثبات المتواصلة</span>\n              <span id=\"kpi-steadfast-days\" class=\"stat-value\">0 يوم</span>\n              <span id=\"kpi-steadfast-meta\" class=\"stat-meta\"></span>\n            </div>\n            <div class=\"card stat-card stat-accent-success\">\n              <span class=\"stat-label\">معدل المراجعة</span>\n              <span id=\"kpi-review-rate\" class=\"stat-value\">0%</span>\n              <span id=\"kpi-review-meta\" class=\"stat-meta\"></span>\n            </div>\n            <div class=\"card stat-card stat-accent-emerald\">\n              <span class=\"stat-label\">وقفات قيد المتابعة</span>\n              <span id=\"kpi-pending-count\" class=\"stat-value\">0</span>\n              <span id=\"kpi-pending-meta\" class=\"stat-meta\"></span>\n            </div>\n            <div class=\"card stat-card stat-accent-info\">\n              <span class=\"stat-label\">جلسات المحاسبة</span>\n              <span id=\"kpi-sessions-count\" class=\"stat-value\">0</span>\n              <span id=\"kpi-sessions-meta\" class=\"stat-meta\"></span>\n            </div>\n          </div>\n\n          <!-- عدّاد الاستغفار الصغير في الصفحة الرئيسية -->\n          <div class=\"istighfar-dash-card\" aria-label=\"عدّاد الاستغفار اليومي\">\n            <div class=\"istighfar-dash-info\">\n              <button type=\"button\" id=\"dash-istighfar-formula-btn\" class=\"istighfar-dash-formula\" title=\"اضغط لتبديل صيغة الذكر\">\n                <span id=\"dash-istighfar-formula-text\">أستغفر الله ربي وأتوب إليه</span>\n              </button>\n              <div class=\"istighfar-dash-controls\">\n                <span>📿 استغفار سريع</span>\n                <div id=\"dash-istighfar-goal-group\" class=\"flex-row\" style=\"gap:0.22rem;\"></div>\n                <button type=\"button\" id=\"dash-istighfar-reset-btn\" class=\"btn btn-sm btn-ghost\" style=\"min-height:24px;padding:0.1rem 0.45rem;\" title=\"تصفير العدّاد\">↺</button>\n              </div>\n            </div>\n            <button type=\"button\" id=\"dash-istighfar-tap-btn\" class=\"istighfar-dash-circle\" aria-label=\"استغفار +1\">\n              <svg class=\"istighfar-ring-svg\" viewBox=\"0 0 64 64\" aria-hidden=\"true\">\n                <circle class=\"istighfar-ring-bg\" cx=\"32\" cy=\"32\" r=\"27\"></circle>\n                <circle id=\"dash-istighfar-ring-progress\" class=\"istighfar-ring-progress\" cx=\"32\" cy=\"32\" r=\"27\"></circle>\n              </svg>\n              <span class=\"istighfar-dash-num\">\n                <span id=\"dash-istighfar-count\">0</span>\n                <span id=\"dash-istighfar-goal\" class=\"istighfar-dash-den\">/ 33</span>\n              </span>\n            </button>\n          </div>\n\n          <div class=\"insight-box flex-between\">\n            <span>💡 <span id=\"dashboard-insight-text\"></span></span>\n            <button type=\"button\" id=\"quick-pdf-btn\" class=\"btn btn-sm btn-secondary\">📄 تقرير PDF سريع</button>\n          </div>\n\n          <div>\n            <div class=\"flex-between\" style=\"margin-bottom:0.85rem;\">\n              <h2 style=\"margin:0;font-size:var(--text-lg);\">أحدث وقفات المحاسبة</h2>\n              <button type=\"button\" class=\"btn btn-sm btn-ghost\" data-action=\"goto-log\">عرض السجل الكامل ←</button>\n            </div>\n            <div id=\"dashboard-recent-list\" class=\"stack\"></div>\n          </div>\n        </div>\n      </section>\n\n      <!-- القسم 2: سجل المحاسبة والهاشتاجات -->\n      <section id=\"view-log\" class=\"view-section\">\n        <div class=\"stack\">\n          <div class=\"card card-soft\">\n            <div class=\"filter-bar\">\n              <div class=\"field\">\n                <label for=\"filter-search\">بحث ذكي في السجل</label>\n                <input type=\"search\" id=\"filter-search\" class=\"input\" placeholder=\"ابحث في العنوان، التفاصيل، المحفّزات، أو الهاشتاج...\" />\n              </div>\n              <div class=\"field\">\n                <label for=\"filter-category\">التصنيف</label>\n                <select id=\"filter-category\" class=\"select\"></select>\n              </div>\n              <div class=\"field\">\n                <label for=\"filter-status\">حالة التوبة والمراجعة</label>\n                <select id=\"filter-status\" class=\"select\"></select>\n              </div>\n              <button type=\"button\" id=\"filter-reset-btn\" class=\"btn btn-secondary\">مسح الفلتر</button>\n            </div>\n\n            <div style=\"margin-top:1rem;padding-top:0.85rem;border-top:1px dashed var(--border-subtle);\">\n              <div class=\"flex-between\" style=\"margin-bottom:0.5rem;\">\n                <span class=\"text-xs text-muted\">الهاشتاجات الذكية (اضغط للفلترة الفورية):</span>\n                <button type=\"button\" class=\"btn btn-sm btn-secondary\" data-open-hashtags>🏷️ إدارة ومسح الهاشتاجات</button>\n              </div>\n              <div id=\"log-hashtag-bar\" class=\"flex-row\"></div>\n            </div>\n          </div>\n\n          <div class=\"flex-between\">\n            <span id=\"log-result-count\" class=\"text-sm text-secondary\"></span>\n            <button type=\"button\" class=\"btn btn-sm btn-primary\" data-action=\"open-new-entry\">+ إضافة وقفة جديدة</button>\n          </div>\n\n          <div id=\"log-entries-list\" class=\"stack\"></div>\n        </div>\n      </section>\n\n      <!-- القسم 3: التحليلات والأنماط -->\n      <section id=\"view-analytics\" class=\"view-section\">\n        <div class=\"stack\">\n          <div class=\"card\">\n            <div class=\"card-header\">\n              <div>\n                <h2 class=\"card-title\">توصيات عملية مستخلصة من نمطك</h2>\n                <p class=\"card-subtitle\">تحليل محلي هادئ مبني على وقت وتاريخ وقوع الموقف الفعلي</p>\n              </div>\n            </div>\n            <div id=\"analytics-insights-list\" class=\"stack\"></div>\n          </div>\n\n          <div class=\"grid grid-2\">\n            <div class=\"card\">\n              <div class=\"card-header\">\n                <div>\n                  <h3 class=\"card-title\">توزيع مجالات المحاسبة</h3>\n                  <p class=\"card-subtitle\">المواضع التي تحتاج مزيداً من المجاهدة</p>\n                </div>\n              </div>\n              <div id=\"analytics-categories\" class=\"bar-list\"></div>\n            </div>\n\n            <div class=\"card\">\n              <div class=\"card-header\">\n                <div>\n                  <h3 class=\"card-title\">خريطة المحفّزات المتكررة</h3>\n                  <p class=\"card-subtitle\">الأسباب والظروف التي تسبق الزلّة غالباً</p>\n                </div>\n              </div>\n              <div id=\"analytics-triggers\" class=\"bar-list\"></div>\n            </div>\n          </div>\n\n          <div class=\"grid grid-2\">\n            <div class=\"card\">\n              <div class=\"card-header\">\n                <div>\n                  <h3 class=\"card-title\">توزيع أوقات اليوم الحساسة</h3>\n                  <p class=\"card-subtitle\">محسوب بدقة حسب وقت وقوع الذنب الفعلي وليس وقت تسجيله</p>\n                </div>\n              </div>\n              <div id=\"analytics-time-periods\" class=\"bar-list\"></div>\n            </div>\n\n            <div class=\"card\">\n              <div class=\"card-header\">\n                <div>\n                  <h3 class=\"card-title\">مؤشر آخر 14 يوماً</h3>\n                  <p class=\"card-subtitle\">الهدف تراجع الأعمدة وتزايد أيام الثبات</p>\n                </div>\n              </div>\n              <div id=\"analytics-trend-chart\" class=\"trend-chart\"></div>\n            </div>\n          </div>\n        </div>\n      </section>\n\n      <!-- القسم 4: المواثيق والعهود العملية -->\n      <section id=\"view-covenants\" class=\"view-section\">\n        <div class=\"grid grid-2\" style=\"align-items:start;\">\n          <div class=\"card\">\n            <div class=\"card-header\">\n              <div>\n                <h2 class=\"card-title\">عهد جديد مع النفس</h2>\n                <p class=\"card-subtitle\">العهد الواضح المقترن بعادة بديلة صالحة أدوم للثبات</p>\n              </div>\n            </div>\n            <form id=\"covenant-form\" class=\"stack\">\n              <div class=\"field\">\n                <label for=\"cov-title\">نص العهد</label>\n                <input type=\"text\" id=\"cov-title\" class=\"input\" placeholder=\"مثال: إغلاق الهاتف خارج غرفة النوم الساعة 11 مساءً\" required />\n              </div>\n              <div class=\"field\">\n                <label for=\"cov-replacement\">العادة البديلة الصالحة</label>\n                <input type=\"text\" id=\"cov-replacement\" class=\"input\" placeholder=\"مثال: قراءة صفحة قرآن أو الاستغفار قبل النوم\" />\n              </div>\n              <div class=\"field\">\n                <label for=\"cov-notes\">تذكير لنفسي (اختياري)</label>\n                <textarea id=\"cov-notes\" class=\"textarea\" style=\"min-height:70px;\" placeholder=\"لماذا هذا العهد مهم لقلبي وسكينتي؟\"></textarea>\n              </div>\n              <button type=\"submit\" class=\"btn btn-primary\">توثيق العهد</button>\n            </form>\n          </div>\n\n          <div id=\"covenants-list\" class=\"stack\"></div>\n        </div>\n      </section>\n\n      <!-- القسم 5: بنك النفحات الروحية -->\n      <section id=\"view-spiritual\" class=\"view-section\">\n        <div class=\"stack\">\n          <div class=\"card card-soft\">\n            <div class=\"flex-between\">\n              <div>\n                <h2 class=\"card-title\">بنك الآيات القرآنية وروايات أهل البيت (ع)</h2>\n                <p class=\"card-subtitle\">مجموعة منتقاة في التوبة والرجاء والمحاسبة — يمكنك إضافة مقتبساتك المفضلة</p>\n              </div>\n              <select id=\"spiritual-type-filter\" class=\"select\" style=\"width:auto;\">\n                <option value=\"all\">الكل</option>\n                <option value=\"quran\">آيات قرآنية فقط</option>\n                <option value=\"hadith\">روايات مأثورة فقط</option>\n              </select>\n            </div>\n          </div>\n\n          <div class=\"card\">\n            <h3 class=\"card-title\" style=\"margin-bottom:0.85rem;\">إضافة آية أو رواية مفضلة</h3>\n            <form id=\"spiritual-add-form\" class=\"grid grid-2\">\n              <div class=\"field\">\n                <label for=\"sp-type\">النوع</label>\n                <select id=\"sp-type\" class=\"select\">\n                  <option value=\"quran\">آية قرآنية</option>\n                  <option value=\"hadith\">رواية مأثورة</option>\n                </select>\n              </div>\n              <div class=\"field\">\n                <label for=\"sp-theme\">المحور</label>\n                <input type=\"text\" id=\"sp-theme\" class=\"input\" placeholder=\"مثال: الرجاء، الثبات، محاسبة النفس\" />\n              </div>\n              <div class=\"field\" style=\"grid-column:1 / -1;\">\n                <label for=\"sp-text\">النص</label>\n                <textarea id=\"sp-text\" class=\"textarea\" style=\"min-height:76px;\" placeholder=\"اكتب نص الآية أو الرواية هنا...\" required></textarea>\n              </div>\n              <div class=\"field\">\n                <label for=\"sp-source\">المصدر</label>\n                <input type=\"text\" id=\"sp-source\" class=\"input\" placeholder=\"مثال: سورة آل عمران — الآية 135\" />\n              </div>\n              <div class=\"field\" style=\"justify-content:flex-end;\">\n                <button type=\"submit\" class=\"btn btn-primary\">حفظ في البنك الروحي</button>\n              </div>\n            </form>\n          </div>\n\n          <div id=\"spiritual-library-list\" class=\"grid grid-2\"></div>\n        </div>\n      </section>\n\n      <!-- ====================================================================\n           الصفحة المستقلة 1: صفحة الوقفة الاحترافية الكاملة (#view-entry)\n           ==================================================================== -->\n      <section id=\"view-entry\" class=\"view-section\">\n        <div class=\"subpage-header\">\n          <div class=\"subpage-title-group\">\n            <button type=\"button\" class=\"back-btn\" data-nav-back>\n              <span>→</span>\n              <span>رجوع</span>\n            </button>\n            <div style=\"min-width:0;\">\n              <div class=\"flex-row\" style=\"gap:0.45rem;\">\n                <h2 id=\"entry-page-heading\" class=\"subpage-title\">وقفة محاسبة وتوبة</h2>\n                <span id=\"entry-autosave-status\" class=\"autosave-pill hidden\">✓ حُفظت المسودة آنياً</span>\n              </div>\n              <span id=\"entry-page-subtitle\" class=\"subpage-subtitle\">حفظ آني تلقائي أثناء الكتابة</span>\n            </div>\n          </div>\n          <button type=\"button\" id=\"entry-top-save-btn\" class=\"btn btn-sm btn-primary\">حفظ</button>\n        </div>\n\n        <form id=\"entry-form\" class=\"workspace-narrow stack\">\n          <!-- البطاقة 1: جوهر الوقفة والتصنيف -->\n          <div class=\"section-card\">\n            <div class=\"section-card-head\">\n              <span class=\"section-card-label\"><span class=\"section-icon\">✍️</span> جوهر الوقفة</span>\n            </div>\n\n            <div class=\"field\">\n              <label for=\"entry-title\">عنوان الوقفة *</label>\n              <input type=\"text\" id=\"entry-title\" class=\"input\" placeholder=\"مثال: تضييع وقت طويل في التصفح، أو غيبة في مجلس...\" required />\n            </div>\n\n            <div class=\"field\">\n              <label>المجال / التصنيف</label>\n              <div id=\"entry-category-grid\" class=\"category-grid\"></div>\n            </div>\n\n            <div class=\"field\">\n              <label>حالة التوبة والمراجعة</label>\n              <div id=\"entry-status-segment\" class=\"segment-group cols-4\"></div>\n            </div>\n\n            <div class=\"field\">\n              <label>درجة الوقفة</label>\n              <div id=\"entry-severity-segment\" class=\"segment-group\"></div>\n            </div>\n          </div>\n\n          <!-- البطاقة 2: وقت وتاريخ وقوع الذنب الفعلي (لإحصائيات دقيقة 100%) -->\n          <div class=\"section-card\">\n            <div class=\"section-card-head\">\n              <span class=\"section-card-label\"><span class=\"section-icon\">🕒</span> متى وقع الموقف؟</span>\n              <span id=\"entry-occurrence-preview\" class=\"occurrence-preview\"></span>\n            </div>\n\n            <div class=\"field\">\n              <label>التاريخ</label>\n              <div id=\"entry-date-presets\" class=\"choice-grid\"></div>\n            </div>\n\n            <!-- يظهر عند اختيار \"من كام يوم\" -->\n            <div id=\"entry-custom-date-box\" class=\"stack hidden\" style=\"gap:0.65rem;padding:0.75rem;border-radius:var(--radius-md);background:var(--bg-surface-soft);border:1px dashed var(--border-strong);\">\n              <div class=\"days-ago-bar\">\n                <span class=\"text-xs text-secondary\" style=\"font-weight:600;\">قبل كم يوم؟</span>\n                <input type=\"number\" id=\"entry-days-ago-input\" class=\"days-ago-input\" min=\"0\" max=\"365\" value=\"3\" />\n                <span class=\"text-xs text-muted\">أيام</span>\n                <button type=\"button\" class=\"choice-pill\" data-occ-days-ago=\"3\">3 أيام</button>\n                <button type=\"button\" class=\"choice-pill\" data-occ-days-ago=\"4\">4 أيام</button>\n                <button type=\"button\" class=\"choice-pill\" data-occ-days-ago=\"7\">أسبوع</button>\n              </div>\n              <div class=\"field\">\n                <label for=\"entry-occurred-date\" class=\"text-xs\">أو اختر تاريخاً محدداً</label>\n                <input type=\"date\" id=\"entry-occurred-date\" class=\"input\" />\n              </div>\n            </div>\n\n            <div class=\"field\">\n              <label>الوقت (ليُحسب بدقة في إحصائيات الأوقات الحساسة)</label>\n              <div id=\"entry-time-presets\" class=\"choice-grid\"></div>\n            </div>\n\n            <div class=\"field\">\n              <label for=\"entry-occurred-time\" class=\"text-xs\">تحديد الساعة بدقة (اختياري)</label>\n              <input type=\"time\" id=\"entry-occurred-time\" class=\"input\" style=\"max-width:200px;\" />\n            </div>\n          </div>\n\n          <!-- البطاقة 3: التأمل، المحفزات، والهاشتاجات -->\n          <div class=\"section-card\">\n            <div class=\"section-card-head\">\n              <span class=\"section-card-label\"><span class=\"section-icon\">🔎</span> تفاصيل الموقف والمحفّزات</span>\n            </div>\n\n            <div class=\"field\">\n              <label for=\"entry-details\">تفاصيل الموقف وما سبقه (اختياري)</label>\n              <textarea id=\"entry-details\" class=\"textarea\" placeholder=\"صف الموقف بهدوء وصدق دون جلد للذات... يمكنك أيضاً كتابة #[هاشتاج بمسافات] داخل النص.\"></textarea>\n            </div>\n\n            <div class=\"field\">\n              <label>المحفّزات التي سبقت الزلّة</label>\n              <div id=\"entry-triggers-grid\" class=\"choice-grid\"></div>\n            </div>\n\n            <div class=\"field\">\n              <div class=\"flex-between\">\n                <label for=\"entry-hashtag-input\">الهاشتاجات الذكية (يدعم المسافات)</label>\n                <button type=\"button\" class=\"btn btn-sm btn-ghost\" data-open-hashtags>🏷️ إدارة الهاشتاجات</button>\n              </div>\n              <div class=\"tag-input-box\">\n                <div id=\"entry-hashtag-chips\" class=\"flex-row\"></div>\n                <input type=\"text\" id=\"entry-hashtag-input\" placeholder=\"اكتب واضغط Enter مثل: سهر الليل...\" autocomplete=\"off\" />\n                <button type=\"button\" id=\"entry-add-tag-btn\" class=\"btn btn-sm btn-ghost\">+ أضف</button>\n                <div id=\"entry-tag-suggestions\" class=\"tag-suggestions hidden\"></div>\n              </div>\n            </div>\n          </div>\n\n          <!-- البطاقة 4: الخطة العملية + بوكس الكتابة + مهام To-Do + الفرع الداخلي -->\n          <div class=\"section-card\">\n            <div class=\"section-card-head\">\n              <span class=\"section-card-label\"><span class=\"section-icon\">🌱</span> الخطة العملية والإصلاح</span>\n              <span id=\"entry-todo-progress\" class=\"badge badge-neutral\">0 مهام</span>\n            </div>\n\n            <div class=\"branch-launch-card\">\n              <div style=\"min-width:0;\">\n                <div style=\"font-weight:700;font-size:var(--text-sm);\">مساحة الخطة العملية المستقلة</div>\n                <div id=\"entry-branch-meta\" class=\"text-xs text-secondary\">افتح مساحة مركّزة لكتابة خطتك ومهامك وخطة الوقاية</div>\n              </div>\n              <button type=\"button\" id=\"open-action-plan-branch-btn\" class=\"btn btn-sm btn-primary\">\n                فتح في فرع داخلي ↗\n              </button>\n            </div>\n\n            <div class=\"field\">\n              <label>خطوات التوبة السريعة</label>\n              <div id=\"entry-remedies-grid\" class=\"choice-grid\"></div>\n            </div>\n\n            <div class=\"field\">\n              <label for=\"entry-remedy-notes\">كتابة الخطة العملية وملاحظات الإصلاح</label>\n              <textarea id=\"entry-remedy-notes\" class=\"textarea\" placeholder=\"اكتب خطتك العملية بوضوح: ما الذي ستفعله الآن، وكيف ستحمي نفسك مستقبلاً؟\"></textarea>\n            </div>\n\n            <div class=\"field\">\n              <label for=\"entry-todo-input\">مهام عملية للتنفيذ (To-Do)</label>\n              <div class=\"todo-add-row\">\n                <input type=\"text\" id=\"entry-todo-input\" class=\"input\" placeholder=\"+ أضف مهمة عملية محددة (مثال: صلاة ركعتين، إخراج صدقة)...\" />\n                <button type=\"button\" id=\"entry-todo-add-btn\" class=\"btn btn-secondary\">إضافة</button>\n              </div>\n              <div id=\"entry-todo-list\" class=\"todo-list\" style=\"margin-top:0.55rem;\"></div>\n            </div>\n          </div>\n\n          <!-- جسور التكامل الذكي مع المنصات الأخرى والروابط العكسية -->\n          <div id=\"entry-synapse-bar\" class=\"synapse-actions-bar hidden\"></div>\n          <div id=\"entry-inline-lutf-wrap\" class=\"hidden\"></div>\n          <div id=\"entry-backlinks-wrap\" class=\"synapse-backlinks hidden\"></div>\n\n          <!-- نهاية صفحة الوقفة: عدّاد الاستغفار الدائري الكبير والمريح للضغط -->\n          <div class=\"istighfar-entry-card\" aria-label=\"عدّاد الاستغفار\">\n            <button type=\"button\" id=\"istighfar-formula-btn\" class=\"istighfar-formula-btn\" title=\"اضغط لتبديل صيغة الذكر\">\n              <span id=\"istighfar-formula-text\">أستغفر الله ربي وأتوب إليه</span>\n              <span class=\"istighfar-formula-hint\">📿 اضغط على النص لتبديل صيغة الاستغفار</span>\n            </button>\n\n            <button type=\"button\" id=\"istighfar-tap-btn\" class=\"istighfar-circle-btn\" aria-label=\"تسبيح واستغفار +1\">\n              <svg class=\"istighfar-ring-svg\" viewBox=\"0 0 122 122\" aria-hidden=\"true\">\n                <circle class=\"istighfar-ring-bg\" cx=\"61\" cy=\"61\" r=\"52\"></circle>\n                <circle id=\"istighfar-ring-progress\" class=\"istighfar-ring-progress\" cx=\"61\" cy=\"61\" r=\"52\"></circle>\n              </svg>\n              <span class=\"istighfar-circle-inner\">\n                <span id=\"istighfar-tap-count\" class=\"istighfar-circle-num\">0</span>\n                <span id=\"istighfar-tap-goal\" class=\"istighfar-circle-sub\">/ 70</span>\n                <span class=\"istighfar-circle-tap-label\">اضغط للعدّ</span>\n              </span>\n            </button>\n\n            <div class=\"istighfar-meta-bar\">\n              <div class=\"flex-row\" style=\"gap:0.35rem;\">\n                <span>الهدف:</span>\n                <div id=\"istighfar-goal-group\" class=\"flex-row\" style=\"gap:0.28rem;\"></div>\n              </div>\n              <button type=\"button\" id=\"istighfar-reset-btn\" class=\"btn btn-sm btn-ghost\" style=\"min-height:28px;padding:0.15rem 0.55rem;\">تصفير ↺</button>\n            </div>\n          </div>\n        </form>\n\n        <!-- شريط الحفظ السفلي الثابت -->\n        <div class=\"entry-sticky-bar\">\n          <div class=\"entry-sticky-inner\">\n            <button type=\"button\" class=\"btn btn-secondary\" data-nav-back style=\"flex:0.42;\">رجوع</button>\n            <button type=\"button\" id=\"entry-bottom-save-btn\" class=\"btn btn-primary\" style=\"flex:1;\">حفظ الوقفة</button>\n          </div>\n        </div>\n      </section>\n\n      <!-- ====================================================================\n           الصفحة المستقلة 2: الفرع الداخلي للخطة العملية (#view-action-plan)\n           ==================================================================== -->\n      <section id=\"view-action-plan\" class=\"view-section\">\n        <div class=\"subpage-header\">\n          <div class=\"subpage-title-group\">\n            <button type=\"button\" class=\"back-btn\" data-nav-back>\n              <span>→</span>\n              <span id=\"branch-back-label\">الوقفة</span>\n            </button>\n            <div style=\"min-width:0;\">\n              <h2 class=\"subpage-title\">الخطة العملية والإصلاح</h2>\n              <span class=\"subpage-subtitle\">فرع داخلي مركّز لتحويل الندم إلى خطوات واقعية</span>\n            </div>\n          </div>\n          <button type=\"button\" id=\"branch-save-btn\" class=\"btn btn-sm btn-primary\">اعتماد</button>\n        </div>\n\n        <div class=\"workspace-narrow stack\">\n          <div class=\"branch-context-banner\">\n            <div class=\"flex-between\">\n              <span style=\"font-size:var(--text-xs);opacity:0.86;\">🌿 الخطة المرتبطة بالوقفة:</span>\n              <span id=\"branch-progress-text\" style=\"font-size:var(--text-xs);font-weight:700;\"></span>\n            </div>\n            <h3 id=\"branch-entry-title\" style=\"margin:0;color:#FAF8F3;font-size:var(--text-lg);\"></h3>\n            <div class=\"branch-progress-track\">\n              <div id=\"branch-progress-fill\" class=\"branch-progress-fill\" style=\"width:0%;\"></div>\n            </div>\n          </div>\n\n          <div class=\"section-card\">\n            <div class=\"section-card-head\">\n              <span class=\"section-card-label\"><span class=\"section-icon\">☑️</span> قائمة المهام العملية (To-Do)</span>\n            </div>\n            <div class=\"todo-add-row\">\n              <input type=\"text\" id=\"branch-todo-input\" class=\"input\" placeholder=\"+ أضف خطوة عملية جديدة واضغط Enter...\" />\n              <button type=\"button\" id=\"branch-todo-add-btn\" class=\"btn btn-primary\">إضافة</button>\n            </div>\n            <div id=\"branch-todo-list\" class=\"todo-list\"></div>\n\n            <div style=\"padding-top:0.4rem;border-top:1px dashed var(--border-subtle);\">\n              <div class=\"text-xs text-muted\" style=\"margin-bottom:0.45rem;\">إضافة سريعة من خطوات التوبة العملية:</div>\n              <div id=\"branch-quick-templates\" class=\"choice-grid\"></div>\n            </div>\n          </div>\n\n          <div class=\"section-card\">\n            <div class=\"section-card-head\">\n              <span class=\"section-card-label\"><span class=\"section-icon\">📝</span> تفاصيل الخطة العملية</span>\n            </div>\n            <div class=\"field\">\n              <label for=\"branch-remedy-notes\">ملاحظات التنفيذ والمتابعة</label>\n              <textarea id=\"branch-remedy-notes\" class=\"textarea\" style=\"min-height:115px;\" placeholder=\"اكتب خطتك بتفصيل واضح ومتدرج...\"></textarea>\n            </div>\n            <div class=\"field\">\n              <label for=\"branch-ifthen-input\">قاعدة الوقاية الذكية (إذا حدث المحفّز ← سأفعل فوراً...)</label>\n              <textarea id=\"branch-ifthen-input\" class=\"textarea\" style=\"min-height:82px;\" placeholder=\"مثال: إذا شعرت بالملل أو الوحدة بعد الساعة 11 مساءً ← سأضع الهاتف في غرفة أخرى وأتوضأ وأقرأ صفحتين.\"></textarea>\n            </div>\n          </div>\n\n          <div class=\"flex-between\" style=\"padding-bottom:0.5rem;\">\n            <div class=\"flex-row\">\n              <button type=\"button\" id=\"branch-mark-reviewing-btn\" class=\"btn btn-sm btn-secondary\">🔍 يتم المراجعة</button>\n              <button type=\"button\" id=\"branch-mark-repented-btn\" class=\"btn btn-sm btn-gold\">✓ تمت التوبة</button>\n            </div>\n            <button type=\"button\" class=\"btn btn-secondary\" data-nav-back>العودة</button>\n          </div>\n        </div>\n      </section>\n\n      <!-- ====================================================================\n           الصفحة المستقلة 3: إدارة ومسح الهاشتاجات (#view-hashtags)\n           ==================================================================== -->\n      <section id=\"view-hashtags\" class=\"view-section\">\n        <div class=\"subpage-header\">\n          <div class=\"subpage-title-group\">\n            <button type=\"button\" class=\"back-btn\" data-nav-back>\n              <span>→</span>\n              <span>رجوع</span>\n            </button>\n            <div style=\"min-width:0;\">\n              <h2 class=\"subpage-title\">إدارة الهاشتاجات</h2>\n              <span id=\"hm-total-count\" class=\"subpage-subtitle\">إجمالي الهاشتاجات: 0</span>\n            </div>\n          </div>\n        </div>\n\n        <div class=\"workspace-narrow stack\">\n          <div class=\"section-card\">\n            <form id=\"hm-add-form\" class=\"todo-add-row\">\n              <input type=\"text\" id=\"hm-new-tag-input\" class=\"input\" placeholder=\"أضف هاشتاجاً جديداً (يدعم المسافات مثل: التقصير في الصلاة)...\" />\n              <button type=\"submit\" class=\"btn btn-primary\">+ إضافة</button>\n            </form>\n            <div class=\"field\">\n              <input type=\"search\" id=\"hm-search-input\" class=\"input\" placeholder=\"ابحث داخل الهاشتاجات للتعديل أو المسح...\" />\n            </div>\n          </div>\n\n          <div id=\"hm-tags-list\" class=\"stack\" style=\"gap:0.6rem;\"></div>\n        </div>\n      </section>\n\n    </div>\n\n    ";

  const SUBPAGES = new Set(['entry', 'action-plan', 'hashtags']);

  let _host = null;
  let _core = null;
  let _cleanupFns = [];

  let navStack = ['dashboard'];
  let currentView = 'dashboard';
  let currentWisdomId = '';
  let dashIstighfar = { count: 0, goal: 33, formulaIdx: 0 };

  let activeFilters = {
    search: '',
    category: 'all',
    status: 'all',
    hashtag: '',
  };

  let hashtagManagerSearch = '';
  let entryDraft = null;
  let entryInitialSnapshot = '';
  let branchMode = 'draft';
  let autoSaveTimer = null;
  let exitPromptOpen = false;

  // إشارة مباشرة إلى وحدات النواة الموحّدة عند التركيب
  let Manasat = null;
  let CATEGORIES = [];
  let SEVERITIES = [];
  let STATUSES = [];
  let TRIGGER_PRESETS = [];
  let REMEDY_PRESETS = [];
  let ISTIGHFAR_FORMULAS = [];
  let ISTIGHFAR_GOALS = [];
  let OCCURRENCE_TIME_PRESETS = [];

  function initConfigRefs() {
    Manasat = global.Manasat;
    ({
      CATEGORIES,
      SEVERITIES,
      STATUSES,
      TRIGGER_PRESETS,
      REMEDY_PRESETS,
      ISTIGHFAR_FORMULAS,
      ISTIGHFAR_GOALS,
      OCCURRENCE_TIME_PRESETS,
    } = Manasat.Config);
    if (!entryDraft) entryDraft = createBlankDraft();
  }

  function toast(msg, type = 'info', dur = 3200) {
    Manasat?.UI?.toast?.(msg, type, dur);
  }
  function showModal(opts) {
    return Manasat.UI.showModal(opts);
  }
  function showChoiceModal(opts) {
    return Manasat.UI.showChoiceModal(opts);
  }

  /* ========================================================================
     أدوات التاريخ والوقت المحلي لوقت وقوع الموقف الفعلي
     ======================================================================== */
  function toLocalYMD(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function toLocalHM(date = new Date()) {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }

  function dateDaysAgoYMD(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - Math.max(0, Number(daysAgo || 0)));
    return toLocalYMD(d);
  }

  function diffDaysFromToday(ymd) {
    if (!ymd) return 0;
    const parts = ymd.split('-').map(Number);
    if (parts.length !== 3) return 0;
    const today = new Date();
    const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const t1 = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
    return Math.round((t0 - t1) / (24 * 60 * 60 * 1000));
  }

  function buildOccurredAtIso(ymd, hm) {
    const dParts = String(ymd || toLocalYMD()).split('-').map(Number);
    const tParts = String(hm || toLocalHM()).split(':').map(Number);
    if (dParts.length !== 3 || tParts.length < 2 || dParts.some(Number.isNaN) || tParts.some(Number.isNaN)) {
      return new Date().toISOString();
    }
    const localDt = new Date(dParts[0], dParts[1] - 1, dParts[2], tParts[0], tParts[1], 0, 0);
    return Number.isNaN(localDt.getTime()) ? new Date().toISOString() : localDt.toISOString();
  }

  function detectDateMode(ymd, isNowDefault = false) {
    const diff = diffDaysFromToday(ymd);
    if (diff === 0) return isNowDefault ? 'now' : 'today';
    if (diff === 1) return 'yesterday';
    if (diff === 2) return '2days';
    return 'custom';
  }

  function createBlankDraft() {
    const now = new Date();
    return {
      editingId: null,
      title: '',
      category: 'other',
      severity: 'moderate',
      status: 'pending',
      details: '',
      selectedTriggers: [],
      selectedRemedies: [],
      hashtags: [],
      remedyNotes: '',
      ifThenPlan: '',
      todos: [],
      istighfarCount: 0,
      istighfarGoal: ISTIGHFAR_GOALS[1] || 70,
      istighfarFormulaIdx: 0,
      occurredDate: toLocalYMD(now),
      occurredTime: toLocalHM(now),
      dateMode: 'now',
      daysAgo: 3,
    };
  }

  function draftCanonicalString(d) {
    return JSON.stringify({
      editingId: d.editingId || null,
      title: String(d.title || '').trim(),
      category: d.category || 'other',
      severity: d.severity || 'moderate',
      status: d.status || 'pending',
      details: String(d.details || '').trim(),
      selectedTriggers: [...(d.selectedTriggers || [])],
      selectedRemedies: [...(d.selectedRemedies || [])],
      hashtags: [...(d.hashtags || [])],
      remedyNotes: String(d.remedyNotes || '').trim(),
      ifThenPlan: String(d.ifThenPlan || '').trim(),
      todos: (d.todos || []).map((t) => ({ id: t.id, text: t.text, done: Boolean(t.done) })),
      istighfarCount: Number(d.istighfarCount || 0),
      occurredDate: d.occurredDate || '',
      occurredTime: d.occurredTime || '',
    });
  }

  function hasDraftContent(d) {
    if (!d) return false;
    return Boolean(
      String(d.title || '').trim() ||
      String(d.details || '').trim() ||
      String(d.remedyNotes || '').trim() ||
      String(d.ifThenPlan || '').trim() ||
      (d.todos && d.todos.length > 0) ||
      (d.selectedTriggers && d.selectedTriggers.length > 0) ||
      (d.selectedRemedies && d.selectedRemedies.length > 0) ||
      (d.hashtags && d.hashtags.length > 0) ||
      Number(d.istighfarCount || 0) > 0
    );
  }

  function isEntryDirty() {
    if (currentView === 'entry') syncEntryInputsToDraft();
    if (currentView === 'action-plan') syncBranchInputsToDraft();
    return draftCanonicalString(entryDraft) !== entryInitialSnapshot;
  }

  /* ========================================================================
     الحفظ الآني للمسودة (Real-time Auto-Save)
     ======================================================================== */
  function setAutoSaveIndicator(state, labelText) {
    const el = document.getElementById('entry-autosave-status');
    if (!el) return;
    if (state === 'hidden') {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.classList.toggle('saving', state === 'saving');
    el.textContent = labelText;
  }

  function flushDraftAutoSave() {
    clearTimeout(autoSaveTimer);
    if (currentView === 'entry') syncEntryInputsToDraft();
    if (currentView === 'action-plan') syncBranchInputsToDraft();

    if (branchMode === 'direct') return; // الفرع المباشر يحفظ مباشرة في السجل

    if (hasDraftContent(entryDraft) && isEntryDirty()) {
      Manasat.Storage.saveEntryDraft(entryDraft);
      setAutoSaveIndicator('saved', '✓ حُفظت المسودة آنياً');
    }
  }

  function scheduleDraftAutoSave(immediate = false) {
    if (branchMode === 'direct') return;
    clearTimeout(autoSaveTimer);
    if (immediate) {
      flushDraftAutoSave();
      return;
    }
    setAutoSaveIndicator('saving', 'جارٍ الحفظ الآني...');
    autoSaveTimer = setTimeout(() => {
      flushDraftAutoSave();
    }, 260);
  }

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


  function syncMobileChrome() {
    if (!_core) return;
    if (SUBPAGES.has(currentView)) {
      _core.ui.setBottomNav(null);
      _core.ui.setFab(null);
      return;
    }
    const openCount = Manasat.Storage.getEntries().filter((e) => e.status === 'pending' || e.status === 'reviewing').length;
    _core.ui.setBottomNav(
      [
        { id: 'dashboard', icon: '🌿', label: 'السكينة', active: currentView === 'dashboard' },
        { id: 'log', icon: '📒', label: 'السجل', badge: openCount || '', active: currentView === 'log' },
        { id: 'analytics', icon: '📊', label: 'التحليل', active: currentView === 'analytics' },
        { id: 'covenants', icon: '🤝', label: 'العهود', active: currentView === 'covenants' },
        { id: 'spiritual', icon: '✨', label: 'النفحات', active: currentView === 'spiritual' },
      ],
      (viewId) => switchView(viewId)
    );
    _core.ui.setFab({
      icon: '+',
      label: 'وقفة جديدة',
      onClick: () => openEntryPage(),
    });
  }

  function activateView(viewId) {
    currentView = viewId;
    if (_core) _core.nav.setSubpageMode(SUBPAGES.has(viewId));
    syncMobileChrome();

    if (_host) {
      _host.querySelectorAll('.nav-tab').forEach((btn) => {
        const active = btn.dataset.view === viewId;
        btn.classList.toggle('active', active);
        if (btn.hasAttribute('aria-selected')) btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      _host.querySelectorAll('.view-section').forEach((sec) => {
        sec.classList.toggle('active', sec.id === `view-${viewId}`);
      });
    }

    global.scrollTo({ top: 0, behavior: 'auto' });

    if (viewId === 'entry') renderEntryPage();
    else if (viewId === 'action-plan') renderActionPlanBranch();
    else if (viewId === 'hashtags') renderHashtagsManagerView();
    else refreshAll();
  }

  function switchView(viewId) {
    if (currentView === 'entry') {
      syncEntryInputsToDraft();
      scheduleDraftAutoSave(true);
    }
    if (currentView === 'action-plan') {
      syncBranchInputsToDraft();
      scheduleDraftAutoSave(true);
    }

    if (viewId === currentView) {
      activateView(viewId);
      return;
    }

    if (!SUBPAGES.has(viewId)) {
      if (_core) _core.nav.clearSubpages();
      navStack = viewId === 'dashboard' ? ['dashboard'] : ['dashboard', viewId];
      activateView(viewId);
      return;
    }

    navStack.push(viewId);
    if (_core) {
      _core.nav.pushSubpage(() => {
        if (currentView === 'entry' && isEntryDirty()) {
          promptExitFromEntry();
          return false;
        }
        if (currentView === 'action-plan') {
          syncBranchInputsToDraft();
          scheduleDraftAutoSave(true);
        }
        if (navStack.length > 1) navStack.pop();
        const prev = navStack[navStack.length - 1] || 'dashboard';
        activateView(prev);
        return true;
      });
    }
    activateView(viewId);
  }

  async function promptExitFromEntry() {
    if (exitPromptOpen) return;
    exitPromptOpen = true;
    const choice = await showChoiceModal({
      title: 'تأكيد الخروج من الوقفة',
      message: 'لديك كتابات لم تُحفظ في السجل بعد. هل ترغب في الحفظ والخروج، أم الخروج بدون حفظ؟',
      choices: [
        { value: 'save', label: '✓ حفظ الوقفة والخروج', variant: 'btn-primary' },
        { value: 'discard', label: 'الخروج بدون حفظ (مسح المسودة)', variant: 'btn-danger' },
        { value: 'stay', label: 'البقاء واستكمال الكتابة', variant: 'btn-secondary' },
      ],
    });
    exitPromptOpen = false;

    if (choice === 'save') {
      await saveCurrentEntryForm();
    } else if (choice === 'discard') {
      Manasat.Storage.clearEntryDraft();
      leaveCurrentSubpage();
      toast('تم الخروج بدون حفظ.', 'info', 2000);
    }
  }

  function leaveCurrentSubpage() {
    if (navStack.length > 1) navStack.pop();
    const prev = navStack[navStack.length - 1] || 'dashboard';
    if (_core) _core.nav.closeSubpage(false);
    activateView(prev);
  }

  function goBack(skipConfirm = false) {
    if (!skipConfirm && currentView === 'entry' && isEntryDirty()) {
      promptExitFromEntry();
      return;
    }
    if (currentView === 'action-plan') {
      syncBranchInputsToDraft();
      scheduleDraftAutoSave(true);
    }
    if (SUBPAGES.has(currentView)) {
      leaveCurrentSubpage();
      return;
    }
    if (currentView !== 'dashboard') {
      navStack = ['dashboard'];
      activateView('dashboard');
    }
  }

  /* ========================================================================
     لوحة السكينة + شريط استرجاع المسودة المحفوظة آنياً
     ======================================================================== */
  function renderSpiritualHero(item = null) {
    const wisdom = item || Manasat.SpiritualData.getDailyWisdom();
    currentWisdomId = wisdom.id;
    const tagEl = document.getElementById('hero-spiritual-tag');
    const textEl = document.getElementById('hero-spiritual-text');
    const srcEl = document.getElementById('hero-spiritual-source');

    if (tagEl) {
      tagEl.textContent = `${wisdom.type === 'quran' ? '📖 آية قرآنية' : '✨ من روايات أهل البيت (ع)'} • ${wisdom.themeLabel}`;
    }
    if (textEl) textEl.textContent = wisdom.text;
    if (srcEl) srcEl.textContent = wisdom.source;
  }

  function renderDraftRecoveryBanner() {
    const banner = document.getElementById('draft-recovery-banner');
    const snippetEl = document.getElementById('draft-recovery-snippet');
    if (!banner) return;

    const saved = Manasat.Storage.loadEntryDraft();
    if (!saved || !hasDraftContent(saved)) {
      banner.classList.add('hidden');
      return;
    }

    const label = saved.title?.trim() || saved.details?.trim()?.slice(0, 42) || 'وقفة قيد الكتابة';
    const timeStr = saved.savedAt ? Manasat.SessionTimer.formatTime(new Date(saved.savedAt)) : '';
    if (snippetEl) {
      snippetEl.textContent = `«${label}»${timeStr ? ` • آخر حفظ تلقائي ${timeStr}` : ''}`;
    }
    banner.classList.remove('hidden');
  }

  function renderDashboard() {
    const entries = Manasat.Storage.getEntries();
    const sessions = Manasat.Storage.getSessions();
    const covenants = Manasat.Storage.getCovenants();
    const summary = Manasat.Analytics.computeSummary(entries, sessions, covenants);

    const vaultLock = Manasat.Storage.isVaultLocked();
    const vaultBanner = document.getElementById('vault-readonly-banner');
    const vaultBannerText = document.getElementById('vault-readonly-text');
    if (vaultBanner) {
      vaultBanner.classList.toggle('hidden', !vaultLock.locked);
      if (vaultBannerText && vaultLock.locked) vaultBannerText.textContent = vaultLock.reason;
    }

    renderDraftRecoveryBanner();
    renderDashboardIstighfar();
    global.ManasatCore?.renderTodayPulse?.();

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('kpi-steadfast-days', `${summary.steadfastDays} يوم`);
    setTxt('kpi-steadfast-meta', `أطول مدة ثبات: ${summary.longestGapDays} يوم`);

    // معدل المراجعة مع عرض تفصيل (يتم المراجعة + تمت التوبة)
    setTxt('kpi-review-rate', `${summary.reviewRate}%`);
    setTxt(
      'kpi-review-meta',
      `${summary.reviewingCount} يتم المراجعة • ${summary.repentedCount} تمت التوبة`
    );

    setTxt('kpi-pending-count', String(summary.pendingCount + summary.reviewingCount + summary.inProgressCount));
    setTxt(
      'kpi-pending-meta',
      summary.pendingCount > 0 ? `${summary.pendingCount} تحتاج وقفة` : 'كل الوقفات قيد المراجعة أو التوبة'
    );

    setTxt('kpi-sessions-count', String(summary.totalSessions));
    setTxt('kpi-sessions-meta', `إجمالي التأمل: ${Manasat.SessionTimer.formatDuration(summary.totalSessionSec)}`);

    const logBadge = document.getElementById('tab-log-badge');
    if (logBadge) logBadge.textContent = String(entries.length);
    const mobileLogBadge = document.getElementById('bnav-log-badge');
    if (mobileLogBadge) {
      mobileLogBadge.textContent = String(entries.length);
      mobileLogBadge.classList.toggle('hidden', entries.length === 0);
    }

    const recentContainer = document.getElementById('dashboard-recent-list');
    if (recentContainer) {
      if (entries.length === 0) {
        recentContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">🌿</div>
            <p style="font-weight:600;margin-bottom:0.4rem;">مساحتك هادئة ونقية</p>
            <p class="text-sm text-muted" style="margin-bottom:1rem;">ابدأ بتسجيل أول وقفة محاسبة في صفحة مستقلة هادئة مع حفظ تلقائي فوري.</p>
            <button type="button" class="btn btn-primary" data-action="open-new-entry">+ تسجيل وقفة محاسبة</button>
          </div>
        `;
      } else {
        recentContainer.innerHTML = entries.slice(0, 3).map(renderEntryCardHTML).join('');
      }
    }

    const quickInsightEl = document.getElementById('dashboard-insight-text');
    if (quickInsightEl) quickInsightEl.textContent = summary.insights[0] || '';
  }

  function renderEntryCardHTML(entry) {
    const catLabel = Manasat.Analytics.getCategoryLabel(entry.category);
    const statusObj = STATUSES.find((s) => s.id === entry.status) || STATUSES[0];
    const sevObj = SEVERITIES.find((s) => s.id === entry.severity) || SEVERITIES[1];
    const dt = new Date(entry.occurredAt || entry.createdAt);
    const periodObj = Manasat.Analytics.getPeriodForHour(dt.getHours());
    const dateStr = `${Manasat.SessionTimer.formatGregorianDate(dt)} • ${Manasat.SessionTimer.formatTime(dt)}`;

    const tagsHtml = (entry.hashtags || [])
      .map(
        (t) =>
          `<button type="button" class="hashtag-chip" data-action="filter-hashtag" data-tag="${escapeHTML(t)}">#${escapeHTML(t)}</button>`
      )
      .join('');

    const triggersHtml = (entry.triggers || [])
      .map((tr) => `<span class="badge badge-neutral">⚡ ${escapeHTML(tr)}</span>`)
      .join('');

    const todos = Array.isArray(entry.todos) ? entry.todos : [];
    const doneTodos = todos.filter((t) => t.done).length;
    const todoBadge =
      todos.length > 0
        ? `<span class="badge ${doneTodos === todos.length ? 'badge-repented' : 'badge-neutral'}">☑️ ${doneTodos}/${todos.length} مهام</span>`
        : '';

    const istighfarBadge =
      Number(entry.istighfarCount || 0) > 0
        ? `<span class="badge badge-gold">📿 ${Number(entry.istighfarCount)} استغفار</span>`
        : '';

    return `
      <article class="entry-card" data-entry-id="${escapeHTML(entry.id)}">
        <div class="flex-between" style="margin-bottom:0.45rem;">
          <div class="flex-row">
            <span class="badge badge-neutral">${escapeHTML(catLabel)}</span>
            <span class="badge ${escapeHTML(statusObj.badgeClass)}">${escapeHTML(statusObj.label)}</span>
            <span class="text-xs text-muted">${escapeHTML(sevObj.label)}</span>
          </div>
          <span class="text-xs text-muted" title="وقت وقوع الموقف: ${escapeHTML(periodObj.label)}">${escapeHTML(dateStr)}</span>
        </div>

        <h3 class="entry-title">${escapeHTML(entry.title)}</h3>
        ${entry.details ? `<p class="entry-excerpt">${escapeHTML(entry.details)}</p>` : ''}

        ${
          triggersHtml || todoBadge || istighfarBadge
            ? `<div class="flex-row" style="margin-bottom:0.65rem;">${triggersHtml}${todoBadge}${istighfarBadge}</div>`
            : ''
        }

        ${
          entry.remedyNotes
            ? `<div class="text-xs text-secondary" style="background:var(--bg-surface-soft);padding:0.55rem 0.75rem;border-radius:10px;margin-bottom:0.65rem;">
                 <strong>الخطة العملية:</strong> ${escapeHTML(entry.remedyNotes)}
               </div>`
            : ''
        }

        <div class="entry-footer">
          <div class="flex-row">${tagsHtml || '<span class="text-xs text-muted">بدون هاشتاجات</span>'}</div>
          <div class="flex-row">
            <button type="button" class="btn btn-sm btn-secondary" data-action="open-entry-branch" data-id="${escapeHTML(entry.id)}">🌿 الخطة</button>
            ${
              entry.status !== 'repented'
                ? `<button type="button" class="btn btn-sm btn-gold" data-action="quick-repent" data-id="${escapeHTML(entry.id)}">✓ توبة</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-secondary" data-action="edit-entry" data-id="${escapeHTML(entry.id)}">فتح / تعديل</button>
            <button type="button" class="btn btn-sm btn-ghost" data-action="delete-entry" data-id="${escapeHTML(entry.id)}" title="حذف">حذف</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderLogView() {
    const entries = Manasat.Storage.getEntries();
    const tagStats = Manasat.Hashtags.getTagStats(entries);

    const tagBar = document.getElementById('log-hashtag-bar');
    if (tagBar) {
      if (tagStats.length === 0) {
        tagBar.innerHTML = '<span class="text-xs text-muted">ستظهر هاشتاجاتك هنا تلقائياً — يمكنك إدارتها من زر «إدارة ومسح الهاشتاجات».</span>';
      } else {
        const allChip = `<button type="button" class="hashtag-chip ${!activeFilters.hashtag ? 'active' : ''}" data-action="filter-hashtag" data-tag="">الكل (${entries.length})</button>`;
        const chips = tagStats
          .slice(0, 18)
          .map((t) => {
            const isActive =
              activeFilters.hashtag &&
              Manasat.Hashtags.normalizeArabic(activeFilters.hashtag) === t.key;
            return `<button type="button" class="hashtag-chip ${isActive ? 'active' : ''}" data-action="filter-hashtag" data-tag="${escapeHTML(t.label)}">#${escapeHTML(t.label)} <span>(${t.count})</span></button>`;
          })
          .join('');
        tagBar.innerHTML = allChip + chips;
      }
    }

    const q = Manasat.Hashtags.normalizeArabic(activeFilters.search);
    const filtered = entries.filter((e) => {
      if (activeFilters.category !== 'all' && e.category !== activeFilters.category) return false;
      if (activeFilters.status !== 'all' && e.status !== activeFilters.status) return false;
      if (!Manasat.Hashtags.matchesTagFilter(e, activeFilters.hashtag)) return false;
      if (q) {
        const haystack = Manasat.Hashtags.normalizeArabic(
          `${e.title} ${e.details} ${(e.hashtags || []).join(' ')} ${(e.triggers || []).join(' ')} ${e.remedyNotes}`
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const listEl = document.getElementById('log-entries-list');
    const countEl = document.getElementById('log-result-count');
    if (countEl) countEl.textContent = `يعرض ${filtered.length} من أصل ${entries.length} سجل`;

    if (listEl) {
      if (filtered.length === 0) {
        listEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">🔍</div>
            <p style="font-weight:600;margin-bottom:0.35rem;">لا توجد سجلات مطابقة لخيارات البحث الحالية</p>
            <p class="text-sm text-muted">جرّب مسح الفلترة أو إضافة وقفة محاسبة جديدة.</p>
          </div>
        `;
      } else {
        listEl.innerHTML = filtered.map(renderEntryCardHTML).join('');
      }
    }
  }

  /* ========================================================================
     1. صفحة الوقفة المستقلة بالكامل (#view-entry) + اختيار الوقت والتاريخ
     ======================================================================== */
  function hydrateDraftFromEntry(entry) {
    const fIdx = Math.max(0, ISTIGHFAR_FORMULAS.indexOf(entry.istighfarFormula));
    const dt = new Date(entry.occurredAt || entry.createdAt || Date.now());
    const ymd = toLocalYMD(dt);
    const hm = toLocalHM(dt);
    const diff = diffDaysFromToday(ymd);
    return {
      editingId: entry.id,
      title: entry.title || '',
      category: entry.category || 'other',
      severity: entry.severity || 'moderate',
      status: entry.status || 'pending',
      details: entry.details || '',
      selectedTriggers: [...(entry.triggers || [])],
      selectedRemedies: [...(entry.remedyPlan || [])],
      hashtags: [...(entry.hashtags || [])],
      remedyNotes: entry.remedyNotes || '',
      ifThenPlan: entry.ifThenPlan || '',
      todos: (entry.todos || []).map((t) => ({ ...t })),
      istighfarCount: Number(entry.istighfarCount || 0),
      istighfarGoal: Number(entry.istighfarCount || 0) > 70 ? 100 : Number(entry.istighfarCount || 0) > 33 ? 70 : 33,
      istighfarFormulaIdx: fIdx,
      occurredDate: ymd,
      occurredTime: hm,
      dateMode: detectDateMode(ymd, false),
      daysAgo: diff >= 3 ? diff : 3,
    };
  }

  function openEntryPage(entryId = null, resumeSavedDraft = false) {
    branchMode = 'draft';
    const savedDraft = Manasat.Storage.loadEntryDraft();

    if (resumeSavedDraft && savedDraft && hasDraftContent(savedDraft)) {
      const baseBlank = createBlankDraft();
      entryDraft = { ...baseBlank, ...savedDraft };
      // المرجع الابتدائي لـ isEntryDirty يكون فارغاً (أو الأصل قبل التعديل) حتى يطلب التأكيد عند الخروج
      if (entryDraft.editingId) {
        const orig = Manasat.Storage.getEntryById(entryDraft.editingId);
        entryInitialSnapshot = orig ? draftCanonicalString(hydrateDraftFromEntry(orig)) : draftCanonicalString(baseBlank);
      } else {
        entryInitialSnapshot = draftCanonicalString(baseBlank);
      }
      switchView('entry');
      setAutoSaveIndicator('saved', '✓ تم استرجاع مسودتك تلقائياً');
      return;
    }

    if (entryId) {
      const entry = Manasat.Storage.getEntryById(entryId);
      if (entry) {
        const origDraft = hydrateDraftFromEntry(entry);
        entryInitialSnapshot = draftCanonicalString(origDraft);
        if (savedDraft && savedDraft.editingId === entry.id && hasDraftContent(savedDraft)) {
          entryDraft = { ...origDraft, ...savedDraft };
          switchView('entry');
          setAutoSaveIndicator('saved', '✓ تم استرجاع تعديلاتك غير المحفوظة');
          toast('تم استرجاع التعديلات التي كنت تكتبها تلقائياً.', 'info', 2500);
          return;
        }
        entryDraft = origDraft;
      } else {
        entryDraft = createBlankDraft();
        entryInitialSnapshot = draftCanonicalString(entryDraft);
      }
    } else {
      const blank = createBlankDraft();
      entryInitialSnapshot = draftCanonicalString(blank);
      if (savedDraft && !savedDraft.editingId && hasDraftContent(savedDraft)) {
        entryDraft = { ...blank, ...savedDraft };
        switchView('entry');
        setAutoSaveIndicator('saved', '✓ تم استرجاع مسودتك تلقائياً');
        toast('تم استرجاع مسودة الوقفة التي كنت تكتبها تلقائياً.', 'info', 2600);
        return;
      }
      entryDraft = blank;
    }

    switchView('entry');
    setAutoSaveIndicator('hidden', '');
  }


  function openEntryPageWithPreset(preset = {}) {
    branchMode = 'draft';
    const blank = createBlankDraft();
    entryInitialSnapshot = draftCanonicalString(blank);
    const ymd = preset.date || blank.occurredDate;
    entryDraft = {
      ...blank,
      title: String(preset.title || '').trim(),
      category: preset.category || 'other',
      details: String(preset.details || '').trim(),
      selectedTriggers: Array.isArray(preset.triggers) ? [...preset.triggers] : [],
      hashtags: Array.isArray(preset.hashtags) ? Manasat.Hashtags.deduplicateTags(preset.hashtags) : [],
      occurredDate: ymd,
      dateMode: detectDateMode(ymd, ymd === toLocalYMD()),
      sourceRef: preset.sourceRef || null,
    };
    switchView('entry');
    setAutoSaveIndicator('saved', '🔗 تم تعبئة الوقفة من منصة أخرى');
  }

  function syncEntryInputsToDraft() {
    const titleEl = document.getElementById('entry-title');
    const detailsEl = document.getElementById('entry-details');
    const notesEl = document.getElementById('entry-remedy-notes');
    const dateEl = document.getElementById('entry-occurred-date');
    const timeEl = document.getElementById('entry-occurred-time');
    if (titleEl) entryDraft.title = titleEl.value;
    if (detailsEl) entryDraft.details = detailsEl.value;
    if (notesEl) entryDraft.remedyNotes = notesEl.value;
    if (dateEl && dateEl.value) entryDraft.occurredDate = dateEl.value;
    if (timeEl && timeEl.value) entryDraft.occurredTime = timeEl.value;
  }

  function renderOccurrencePicker() {
    const datePresetsEl = document.getElementById('entry-date-presets');
    const timePresetsEl = document.getElementById('entry-time-presets');
    const customBox = document.getElementById('entry-custom-date-box');
    const daysAgoInput = document.getElementById('entry-days-ago-input');
    const dateInput = document.getElementById('entry-occurred-date');
    const timeInput = document.getElementById('entry-occurred-time');
    const previewEl = document.getElementById('entry-occurrence-preview');

    const dateOptions = [
      { id: 'now', label: '⚡ دلوقتي' },
      { id: 'today', label: 'النهاردة' },
      { id: 'yesterday', label: 'امبارح' },
      { id: '2days', label: 'من يومين' },
      { id: 'custom', label: 'من كام يوم 📅' },
    ];

    if (datePresetsEl) {
      datePresetsEl.innerHTML = dateOptions
        .map(
          (o) =>
            `<button type="button" class="choice-pill ${entryDraft.dateMode === o.id ? 'selected' : ''}" data-occ-date-mode="${o.id}">${o.label}</button>`
        )
        .join('');
    }

    // تحديد الفترة الزمنية المطابقة للساعة المختارة
    const curHour = Number(String(entryDraft.occurredTime || '12:00').split(':')[0] || 12);
    const activePeriod = Manasat.Analytics.getPeriodForHour(curHour);

    if (timePresetsEl) {
      timePresetsEl.innerHTML = OCCURRENCE_TIME_PRESETS.map(
        (p) =>
          `<button type="button" class="choice-pill ${activePeriod.id === p.id ? 'selected' : ''}" data-occ-time="${p.time}">${p.icon} ${p.label}</button>`
      ).join('');
    }

    if (customBox) {
      customBox.classList.toggle('hidden', entryDraft.dateMode !== 'custom');
    }
    if (daysAgoInput && document.activeElement !== daysAgoInput) {
      const diff = diffDaysFromToday(entryDraft.occurredDate);
      daysAgoInput.value = String(diff >= 1 ? diff : entryDraft.daysAgo || 3);
    }
    if (dateInput) {
      dateInput.max = toLocalYMD();
      if (document.activeElement !== dateInput) dateInput.value = entryDraft.occurredDate || toLocalYMD();
    }
    if (timeInput && document.activeElement !== timeInput) {
      timeInput.value = entryDraft.occurredTime || toLocalHM();
    }

    if (previewEl) {
      const iso = buildOccurredAtIso(entryDraft.occurredDate, entryDraft.occurredTime);
      const dt = new Date(iso);
      const diff = diffDaysFromToday(entryDraft.occurredDate);
      const dayLabel =
        entryDraft.dateMode === 'now'
          ? 'الآن'
          : diff === 0
          ? 'النهاردة'
          : diff === 1
          ? 'امبارح'
          : diff === 2
          ? 'من يومين'
          : diff > 2
          ? `قبل ${diff} أيام`
          : Manasat.SessionTimer.formatGregorianDate(dt);
      const pPreset = OCCURRENCE_TIME_PRESETS.find((x) => x.id === activePeriod.id);
      previewEl.textContent = `🕒 ${dayLabel} • ${pPreset ? pPreset.label : ''} (${Manasat.SessionTimer.formatTime(dt)})`;
    }
  }

  function setOccurrenceDateMode(mode) {
    entryDraft.dateMode = mode;
    if (mode === 'now') {
      const now = new Date();
      entryDraft.occurredDate = toLocalYMD(now);
      entryDraft.occurredTime = toLocalHM(now);
    } else if (mode === 'today') {
      entryDraft.occurredDate = dateDaysAgoYMD(0);
    } else if (mode === 'yesterday') {
      entryDraft.occurredDate = dateDaysAgoYMD(1);
    } else if (mode === '2days') {
      entryDraft.occurredDate = dateDaysAgoYMD(2);
    } else if (mode === 'custom') {
      const dAgo = Math.max(3, Number(entryDraft.daysAgo || 3));
      entryDraft.daysAgo = dAgo;
      if (diffDaysFromToday(entryDraft.occurredDate) < 3) {
        entryDraft.occurredDate = dateDaysAgoYMD(dAgo);
      }
    }
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function setOccurrenceDaysAgo(days) {
    const n = Math.max(0, Math.min(365, Number(days) || 0));
    entryDraft.daysAgo = n;
    entryDraft.occurredDate = dateDaysAgoYMD(n);
    entryDraft.dateMode = n === 0 ? 'today' : n === 1 ? 'yesterday' : n === 2 ? '2days' : 'custom';
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function setOccurrenceTime(hm) {
    if (!hm) return;
    entryDraft.occurredTime = hm;
    if (entryDraft.dateMode === 'now') {
      entryDraft.dateMode = 'today';
    }
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function setOccurrenceDateExact(ymd) {
    if (!ymd) return;
    entryDraft.occurredDate = ymd;
    const diff = diffDaysFromToday(ymd);
    entryDraft.daysAgo = Math.max(0, diff);
    entryDraft.dateMode = diff === 0 ? 'today' : diff === 1 ? 'yesterday' : diff === 2 ? '2days' : 'custom';
    renderOccurrencePicker();
    scheduleDraftAutoSave(true);
  }

  function renderEntryPage() {
    const heading = document.getElementById('entry-page-heading');
    const sub = document.getElementById('entry-page-subtitle');
    if (heading) heading.textContent = entryDraft.editingId ? 'تعديل وقفة المحاسبة' : 'وقفة محاسبة وتوبة';
    if (sub) {
      sub.textContent = entryDraft.editingId
        ? 'راجع تفاصيل الوقفة وطوّر خطتك العملية'
        : 'حفظ آني تلقائي أثناء الكتابة — لا تقلق عند الخروج المؤقت';
    }

    const titleEl = document.getElementById('entry-title');
    const detailsEl = document.getElementById('entry-details');
    const notesEl = document.getElementById('entry-remedy-notes');
    if (titleEl) titleEl.value = entryDraft.title || '';
    if (detailsEl) detailsEl.value = entryDraft.details || '';
    if (notesEl) notesEl.value = entryDraft.remedyNotes || '';

    renderEntrySelectors();
    renderOccurrencePicker();
    renderEntryHashtagChips();
    renderEntryTodos();
    renderIstighfarMini();

    renderEntrySynapseSection();

    const sugBox = document.getElementById('entry-tag-suggestions');
    if (sugBox) sugBox.classList.add('hidden');
  }

  function renderEntrySynapseSection() {
    const bar = document.getElementById('entry-synapse-bar');
    const lutfWrap = document.getElementById('entry-inline-lutf-wrap');
    const linksWrap = document.getElementById('entry-backlinks-wrap');
    if (lutfWrap) {
      lutfWrap.innerHTML = '';
      lutfWrap.classList.add('hidden');
    }

    const canBasira = Boolean(global.ManasatCore?.canHandleIntent?.('basira', 'distill-experience'));
    const hasShukrLutf = Boolean(global.ManasatCore?.queryPlatform?.('shukr', 'randomLutf'));

    if (bar) {
      const btns = [];
      if (canBasira) {
        btns.push('<button type="button" id="entry-send-basira-btn" class="btn btn-sm btn-secondary">🧭 قطّر منها قاعدة في البصيرة</button>');
      }
      if (hasShukrLutf) {
        btns.push('<button type="button" id="entry-pull-lutf-btn" class="btn btn-sm btn-gold">🌟 تذكير من خزانة اللطف</button>');
      }
      bar.innerHTML = btns.join('');
      bar.classList.toggle('hidden', btns.length === 0);
    }

    if (linksWrap) {
      const links = entryDraft.editingId
        ? Manasat.Storage.getLinksForItem('dhunub', entryDraft.editingId)
        : [];
      if (links.length === 0) {
        linksWrap.innerHTML = '';
        linksWrap.classList.add('hidden');
      } else {
        linksWrap.innerHTML = links
          .map((lk) => {
            const other = lk.from.platformId === 'dhunub' && lk.from.id === entryDraft.editingId ? lk.to : lk.from;
            const meta = global.ManasatCore?.getPlatformMeta?.(other.platformId) || { icon: '🔗', name: other.platformId };
            return `<button type="button" class="backlink-chip" data-open-link-platform="${escapeHTML(other.platformId)}" data-open-link-type="${escapeHTML(other.type)}" data-open-link-id="${escapeHTML(other.id)}">🔗 ${escapeHTML(meta.icon)} ${escapeHTML(other.label || meta.name)}</button>`;
          })
          .join('');
        linksWrap.classList.remove('hidden');
      }
    }
  }

  function renderEntrySelectors() {
    const catGrid = document.getElementById('entry-category-grid');
    if (catGrid) {
      catGrid.innerHTML = CATEGORIES.map(
        (c) => `
        <button type="button" class="category-pill ${entryDraft.category === c.id ? 'selected' : ''}" data-pick-category="${escapeHTML(c.id)}">
          <span>${c.icon}</span>
          <span>${escapeHTML(c.label)}</span>
        </button>`
      ).join('');
    }

    const statusSeg = document.getElementById('entry-status-segment');
    if (statusSeg) {
      statusSeg.innerHTML = STATUSES.map(
        (s) => `
        <button type="button" class="segment-btn ${entryDraft.status === s.id ? 'selected' : ''}" data-status="${escapeHTML(s.id)}" data-pick-status="${escapeHTML(s.id)}">
          ${escapeHTML(s.label)}
        </button>`
      ).join('');
    }

    const sevSeg = document.getElementById('entry-severity-segment');
    if (sevSeg) {
      sevSeg.innerHTML = SEVERITIES.map(
        (sv) => `
        <button type="button" class="segment-btn ${entryDraft.severity === sv.id ? 'selected' : ''}" data-pick-severity="${escapeHTML(sv.id)}" title="${escapeHTML(sv.desc)}">
          ${escapeHTML(sv.label)}
        </button>`
      ).join('');
    }

    const trigBox = document.getElementById('entry-triggers-grid');
    if (trigBox) {
      trigBox.innerHTML = TRIGGER_PRESETS.map((t) => {
        const sel = entryDraft.selectedTriggers.includes(t);
        return `<button type="button" class="choice-pill ${sel ? 'selected' : ''}" data-choice-type="trigger" data-val="${escapeHTML(t)}">${escapeHTML(t)}</button>`;
      }).join('');
    }

    const remBox = document.getElementById('entry-remedies-grid');
    if (remBox) {
      remBox.innerHTML = REMEDY_PRESETS.map((r) => {
        const sel = entryDraft.selectedRemedies.includes(r);
        return `<button type="button" class="choice-pill ${sel ? 'selected' : ''}" data-choice-type="remedy" data-val="${escapeHTML(r)}">${escapeHTML(r)}</button>`;
      }).join('');
    }
  }

  function renderEntryHashtagChips() {
    const container = document.getElementById('entry-hashtag-chips');
    if (!container) return;
    container.innerHTML = entryDraft.hashtags
      .map(
        (tag, idx) => `
        <span class="hashtag-chip">
          #${escapeHTML(tag)}
          <button type="button" class="chip-remove" data-remove-tag-idx="${idx}" aria-label="إزالة الهاشتاج">×</button>
        </span>`
      )
      .join('');
  }

  function renderTagSuggestions(query = '') {
    const box = document.getElementById('entry-tag-suggestions');
    if (!box) return;
    const suggestions = Manasat.Hashtags.getSuggestions(
      query,
      Manasat.Storage.getEntries(),
      entryDraft.hashtags
    );
    if (!suggestions.length) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.innerHTML = suggestions
      .map(
        (s) =>
          `<button type="button" class="hashtag-chip" data-pick-suggestion="${escapeHTML(s)}">+ #${escapeHTML(s)}</button>`
      )
      .join('');
    box.classList.remove('hidden');
  }

  function addEntryHashtag(raw) {
    const cleaned = Manasat.Hashtags.cleanTagLabel(raw);
    if (!cleaned) return;
    entryDraft.hashtags = Manasat.Hashtags.deduplicateTags([...entryDraft.hashtags, cleaned]);
    renderEntryHashtagChips();
    scheduleDraftAutoSave(true);
  }

  /* ---- مهام الخطة العملية (To-Do) ---- */
  function renderTodoItemsHTML(todos) {
    if (!todos || todos.length === 0) {
      return '<p class="text-xs text-muted" style="margin:0.2rem 0;">لا توجد مهام عملية مضافة بعد — أضف خطوة صغيرة ومحددة للبدء.</p>';
    }
    return todos
      .map(
        (t) => `
        <div class="todo-item ${t.done ? 'done' : ''}">
          <button type="button" class="todo-check" data-todo-toggle="${escapeHTML(t.id)}" aria-label="تبديل حالة المهمة">${t.done ? '✓' : ''}</button>
          <span class="todo-text">${escapeHTML(t.text)}</span>
          ${global.ManasatCore?.canHandleIntent?.('goals2027', 'add-task') ? `<button type="button" class="todo-del-btn" data-todo-to-2027="${escapeHTML(t.id)}" title="ترحيل كمهمة في أهداف 2027" aria-label="ترحيل لأهداف 2027">🎯</button>` : ''}
          <button type="button" class="todo-del-btn" data-todo-delete="${escapeHTML(t.id)}" aria-label="حذف المهمة">✕</button>
        </div>`
      )
      .join('');
  }

  function renderEntryTodos() {
    const listEl = document.getElementById('entry-todo-list');
    const progEl = document.getElementById('entry-todo-progress');
    const branchMeta = document.getElementById('entry-branch-meta');

    const total = entryDraft.todos.length;
    const done = entryDraft.todos.filter((t) => t.done).length;

    if (listEl) listEl.innerHTML = renderTodoItemsHTML(entryDraft.todos);
    if (progEl) progEl.textContent = total > 0 ? `${done}/${total} مكتمل` : '0 مهام';
    if (branchMeta) {
      branchMeta.textContent =
        total > 0
          ? `${done} من ${total} مهمة مكتملة${entryDraft.ifThenPlan ? ' • خطة وقاية مضافة' : ''}`
          : 'افتح مساحة مركّزة لكتابة خطتك ومهامك وخطة الوقاية';
    }
  }

  function addDraftTodo(text) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    entryDraft.todos.push({
      id: Manasat.Storage.generateId('td'),
      text: clean,
      done: false,
      createdAt: new Date().toISOString(),
    });
    renderEntryTodos();
    renderActionPlanBranch();
    if (branchMode === 'direct' && entryDraft.editingId) persistDirectBranch();
    else scheduleDraftAutoSave(true);
    return true;
  }

  function toggleDraftTodo(todoId) {
    const item = entryDraft.todos.find((t) => t.id === todoId);
    if (!item) return;
    item.done = !item.done;
    haptic(10);
    renderEntryTodos();
    renderActionPlanBranch();
    if (branchMode === 'direct' && entryDraft.editingId) persistDirectBranch();
    else scheduleDraftAutoSave(true);
  }

  function deleteDraftTodo(todoId) {
    entryDraft.todos = entryDraft.todos.filter((t) => t.id !== todoId);
    renderEntryTodos();
    renderActionPlanBranch();
    if (branchMode === 'direct' && entryDraft.editingId) persistDirectBranch();
    else scheduleDraftAutoSave(true);
  }

  /* ---- عدّاد الاستغفار الدائري الكبير (نهاية صفحة الوقفة) + المصغّر (الصفحة الرئيسية) ---- */
  function renderIstighfarMini() {
    const formulaText = document.getElementById('istighfar-formula-text');
    const tapCount = document.getElementById('istighfar-tap-count');
    const tapGoal = document.getElementById('istighfar-tap-goal');
    const ring = document.getElementById('istighfar-ring-progress');
    const goalGroup = document.getElementById('istighfar-goal-group');

    const formula = ISTIGHFAR_FORMULAS[entryDraft.istighfarFormulaIdx % ISTIGHFAR_FORMULAS.length];
    const count = entryDraft.istighfarCount || 0;
    const goal = entryDraft.istighfarGoal || 70;
    const ratio = Math.min(1, count / Math.max(1, goal));

    if (formulaText) formulaText.textContent = formula;
    if (tapCount) tapCount.textContent = String(count);
    if (tapGoal) tapGoal.textContent = `/ ${goal}`;

    if (ring) {
      const r = 52;
      const circ = 2 * Math.PI * r;
      ring.style.strokeDasharray = `${circ.toFixed(2)}`;
      ring.style.strokeDashoffset = `${(circ * (1 - ratio)).toFixed(2)}`;
    }

    if (goalGroup) {
      goalGroup.innerHTML = ISTIGHFAR_GOALS.map(
        (g) =>
          `<button type="button" class="istighfar-goal-pill ${g === goal ? 'active' : ''}" data-istighfar-goal="${g}">${g}</button>`
      ).join('');
    }
  }

  function incrementIstighfar() {
    entryDraft.istighfarCount = (entryDraft.istighfarCount || 0) + 1;
    haptic(14);
    renderIstighfarMini();
    scheduleDraftAutoSave(true);
    if (entryDraft.istighfarCount === entryDraft.istighfarGoal) {
      haptic(35);
      toast(`تقبّل الله استغفارك — أتممت ${entryDraft.istighfarGoal} بحمد الله.`, 'success', 2600);
    }
  }

  function cycleIstighfarFormula() {
    entryDraft.istighfarFormulaIdx = (entryDraft.istighfarFormulaIdx + 1) % ISTIGHFAR_FORMULAS.length;
    renderIstighfarMini();
    scheduleDraftAutoSave(true);
  }

  function setIstighfarGoal(goal) {
    entryDraft.istighfarGoal = Number(goal) || 70;
    renderIstighfarMini();
  }

  function resetIstighfar() {
    entryDraft.istighfarCount = 0;
    renderIstighfarMini();
    scheduleDraftAutoSave(true);
  }

  /* ---- عدّاد الاستغفار الصغير في الصفحة الرئيسية (محفوظ محلياً) ---- */
  function renderDashboardIstighfar() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    const formulaText = document.getElementById('dash-istighfar-formula-text');
    const countEl = document.getElementById('dash-istighfar-count');
    const goalEl = document.getElementById('dash-istighfar-goal');
    const ring = document.getElementById('dash-istighfar-ring-progress');
    const goalGroup = document.getElementById('dash-istighfar-goal-group');

    const formula = ISTIGHFAR_FORMULAS[dashIstighfar.formulaIdx % ISTIGHFAR_FORMULAS.length];
    const count = dashIstighfar.count || 0;
    const goal = dashIstighfar.goal || 33;
    const ratio = Math.min(1, count / Math.max(1, goal));

    if (formulaText) formulaText.textContent = formula;
    if (countEl) countEl.textContent = String(count);
    if (goalEl) goalEl.textContent = `/ ${goal}`;

    if (ring) {
      const r = 27;
      const circ = 2 * Math.PI * r;
      ring.style.strokeDasharray = `${circ.toFixed(2)}`;
      ring.style.strokeDashoffset = `${(circ * (1 - ratio)).toFixed(2)}`;
    }

    if (goalGroup) {
      goalGroup.innerHTML = ISTIGHFAR_GOALS.map(
        (g) =>
          `<button type="button" class="istighfar-goal-pill ${g === goal ? 'active' : ''}" data-dash-istighfar-goal="${g}">${g}</button>`
      ).join('');
    }
  }

  function incrementDashIstighfar() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.count = (dashIstighfar.count || 0) + 1;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    haptic(14);
    renderDashboardIstighfar();
    if (dashIstighfar.count === dashIstighfar.goal) {
      haptic(35);
      toast(`تقبّل الله استغفارك — أتممت ${dashIstighfar.goal} بحمد الله.`, 'success', 2600);
    }
  }

  function cycleDashIstighfarFormula() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.formulaIdx = (dashIstighfar.formulaIdx + 1) % ISTIGHFAR_FORMULAS.length;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    renderDashboardIstighfar();
  }

  function setDashIstighfarGoal(goal) {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.goal = Number(goal) || 33;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    renderDashboardIstighfar();
  }

  function resetDashIstighfar() {
    dashIstighfar = Manasat.Storage.loadDashIstighfar();
    dashIstighfar.count = 0;
    Manasat.Storage.saveDashIstighfar(dashIstighfar);
    renderDashboardIstighfar();
  }

  /* ========================================================================
     2. الفرع الداخلي المستقل للخطة العملية (#view-action-plan)
     ======================================================================== */
  function openActionPlanBranch(entryId = null) {
    if (entryId) {
      const entry = Manasat.Storage.getEntryById(entryId);
      if (!entry) return;
      branchMode = 'direct';
      entryDraft = hydrateDraftFromEntry(entry);
    } else {
      syncEntryInputsToDraft();
      scheduleDraftAutoSave(true);
      branchMode = 'draft';
    }

    switchView('action-plan');
  }

  function syncBranchInputsToDraft() {
    const notesEl = document.getElementById('branch-remedy-notes');
    const ifThenEl = document.getElementById('branch-ifthen-input');
    if (notesEl) entryDraft.remedyNotes = notesEl.value;
    if (ifThenEl) entryDraft.ifThenPlan = ifThenEl.value;
  }

  async function persistDirectBranch() {
    if (!entryDraft.editingId) return;
    syncBranchInputsToDraft();
    await Manasat.Storage.saveEntry({
      id: entryDraft.editingId,
      remedyNotes: entryDraft.remedyNotes,
      ifThenPlan: entryDraft.ifThenPlan,
      todos: entryDraft.todos,
      remedyPlan: entryDraft.selectedRemedies,
      status: entryDraft.status,
    });
  }

  function renderActionPlanBranch() {
    if (currentView !== 'action-plan') return;

    const titleEl = document.getElementById('branch-entry-title');
    const metaEl = document.getElementById('branch-progress-text');
    const fillEl = document.getElementById('branch-progress-fill');
    const notesEl = document.getElementById('branch-remedy-notes');
    const ifThenEl = document.getElementById('branch-ifthen-input');
    const todoListEl = document.getElementById('branch-todo-list');
    const quickBox = document.getElementById('branch-quick-templates');
    const saveBtn = document.getElementById('branch-save-btn');
    const backLabel = document.getElementById('branch-back-label');

    const total = entryDraft.todos.length;
    const done = entryDraft.todos.filter((t) => t.done).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    if (titleEl) titleEl.textContent = entryDraft.title.trim() || 'وقفة قيد الكتابة';
    if (metaEl) metaEl.textContent = total > 0 ? `تم إنجاز ${done} من ${total} مهمة (${pct}%)` : 'أضف مهامك العملية لتتبع التقدم هنا';
    if (fillEl) fillEl.style.width = `${pct}%`;

    if (notesEl && document.activeElement !== notesEl) notesEl.value = entryDraft.remedyNotes || '';
    if (ifThenEl && document.activeElement !== ifThenEl) ifThenEl.value = entryDraft.ifThenPlan || '';
    if (todoListEl) todoListEl.innerHTML = renderTodoItemsHTML(entryDraft.todos);

    if (quickBox) {
      quickBox.innerHTML = REMEDY_PRESETS.map(
        (r) => `<button type="button" class="choice-pill" data-branch-quick-todo="${escapeHTML(r)}">+ ${escapeHTML(r)}</button>`
      ).join('');
    }

    if (saveBtn) saveBtn.textContent = branchMode === 'direct' ? 'حفظ الخطة' : 'اعتماد والعودة للوقفة';
    if (backLabel) backLabel.textContent = branchMode === 'direct' ? 'رجوع' : 'الوقفة';
  }

  /* ========================================================================
     3. صفحة إدارة الهاشتاجات (#view-hashtags)
     ======================================================================== */
  function openHashtagsManager() {
    hashtagManagerSearch = '';
    const inp = document.getElementById('hm-search-input');
    if (inp) inp.value = '';
    switchView('hashtags');
  }

  function renderHashtagsManagerView() {
    const entries = Manasat.Storage.getEntries();
    const allTags = Manasat.Hashtags.getManagedTags(entries);
    const q = Manasat.Hashtags.normalizeArabic(hashtagManagerSearch);

    const filtered = allTags.filter((t) => !q || t.key.includes(q));
    const countEl = document.getElementById('hm-total-count');
    const listEl = document.getElementById('hm-tags-list');

    if (countEl) countEl.textContent = `إجمالي الهاشتاجات: ${allTags.length}`;
    if (!listEl) return;

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🏷️</div>
          <p style="font-weight:600;margin-bottom:0.35rem;">لا توجد هاشتاجات مطابقة</p>
          <p class="text-sm text-muted">أضف هاشتاجاً جديداً من الحقل أعلاه (يدعم المسافات مثل: التقصير في الصلاة).</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map(
        (t) => `
        <div class="managed-tag-row">
          <div style="min-width:0;">
            <div style="font-weight:700;color:var(--accent-primary);word-break:break-word;">#${escapeHTML(t.label)}</div>
            <div class="text-xs text-muted">
              ${t.count > 0 ? `مستخدم في ${t.count} وقفة` : t.source === 'custom' ? 'هاشتاج مخصص محفوظ' : 'مقترح جاهز'}
            </div>
          </div>
          <div class="flex-row" style="flex-shrink:0;">
            ${
              t.count > 0
                ? `<button type="button" class="btn btn-sm btn-ghost" data-hm-filter="${escapeHTML(t.label)}">عرض</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-ghost" data-open-tag-explorer="${escapeHTML(t.label)}" title="عرض كل السجلات بهذا الهاشتاج عبر جميع المنصات">🌐 الكل</button>
            <button type="button" class="btn btn-sm btn-secondary" data-hm-rename="${escapeHTML(t.label)}">تعديل</button>
            <button type="button" class="btn btn-sm btn-danger" data-hm-delete="${escapeHTML(t.label)}">مسح</button>
          </div>
        </div>`
      )
      .join('');
  }

  /* ========================================================================
     التحليلات، المواثيق، النفحات، والإعدادات
     ======================================================================== */
  function renderAnalyticsView() {
    const entries = Manasat.Storage.getEntries();
    const sessions = Manasat.Storage.getSessions();
    const covenants = Manasat.Storage.getCovenants();
    const stats = Manasat.Analytics.computeSummary(entries, sessions, covenants);

    const renderBars = (items, colorClass = '') => {
      if (!items || items.length === 0) {
        return '<p class="text-sm text-muted">لا توجد بيانات كافية للتحليل بعد.</p>';
      }
      return items
        .slice(0, 7)
        .map(
          (item) => `
          <div class="bar-row">
            <div class="bar-meta">
              <span>${escapeHTML(item.label)}</span>
              <strong>${item.count} (${item.percent}%)</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill ${colorClass}" style="width:${Math.max(item.count > 0 ? 6 : 0, item.percent)}%"></div>
            </div>
          </div>`
        )
        .join('');
    };

    const catEl = document.getElementById('analytics-categories');
    const trigEl = document.getElementById('analytics-triggers');
    const timeEl = document.getElementById('analytics-time-periods');
    const trendEl = document.getElementById('analytics-trend-chart');
    const insightsEl = document.getElementById('analytics-insights-list');

    if (catEl) catEl.innerHTML = renderBars(stats.categories);
    if (trigEl) trigEl.innerHTML = renderBars(stats.triggers, 'gold');
    if (timeEl) timeEl.innerHTML = renderBars(stats.timePeriods, 'info');

    if (trendEl) {
      const maxVal = Math.max(1, ...stats.trend14.map((d) => d.count));
      trendEl.innerHTML = stats.trend14
        .map((d) => {
          const pct = Math.round((d.count / maxVal) * 100);
          return `
            <div class="trend-col" title="${escapeHTML(d.isoDay)}: ${d.count} وقفة">
              <div class="trend-bar ${d.count > 0 ? 'has-value' : ''}" style="height:${d.count > 0 ? Math.max(14, pct) : 5}%"></div>
              <span class="trend-label">${escapeHTML(d.label)}</span>
            </div>`;
        })
        .join('');
    }

    if (insightsEl) {
      insightsEl.innerHTML = stats.insights
        .map((txt) => `<div class="insight-box">💡 ${escapeHTML(txt)}</div>`)
        .join('');
    }
  }

  function renderCovenantsView() {
    const covenants = Manasat.Storage.getCovenants();
    const listEl = document.getElementById('covenants-list');
    if (!listEl) return;

    const today = new Date().toISOString().slice(0, 10);

    if (covenants.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🤝</div>
          <p style="font-weight:600;margin-bottom:0.35rem;">لم تكتب أي عهد عملي بعد</p>
          <p class="text-sm text-muted">اكتب عهداً واضحاً وبسيطاً مع نفسك وتابع ثباتك يوماً بيوم.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = covenants
      .map((c) => {
        const checkedToday = c.lastCheckedDate === today;
        return `
          <article class="card covenant-card">
            <div class="flex-between">
              <h3 style="margin:0;">${escapeHTML(c.title)}</h3>
              <span class="streak-pill">🔥 ${c.streakDays || 0} يوم ثبات</span>
            </div>
            ${
              c.replacementHabit
                ? `<p class="text-sm text-secondary" style="margin:0;"><strong>العادة البديلة الصالحة:</strong> ${escapeHTML(c.replacementHabit)}</p>`
                : ''
            }
            ${c.notes ? `<p class="text-xs text-muted" style="margin:0;">${escapeHTML(c.notes)}</p>` : ''}
            <div class="flex-between" style="padding-top:0.5rem;border-top:1px dashed var(--border-subtle);">
              <span class="text-xs text-muted">أفضل سلسلة ثبات: ${c.bestStreakDays || 0} يوم • البداية: ${escapeHTML(c.startDate)}</span>
              <div class="flex-row">
                <button type="button" class="btn btn-sm ${checkedToday ? 'btn-secondary' : 'btn-primary'}" data-action="checkin-covenant" data-id="${escapeHTML(c.id)}" ${checkedToday ? 'disabled' : ''}>
                  ${checkedToday ? '✓ تم توثيق ثبات اليوم' : '✓ ثبتّ اليوم بفضل الله'}
                </button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="reset-covenant" data-id="${escapeHTML(c.id)}">تصفير العدّاد</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="delete-covenant" data-id="${escapeHTML(c.id)}">حذف</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderSpiritualView() {
    const listEl = document.getElementById('spiritual-library-list');
    if (!listEl) return;

    const filterType = document.getElementById('spiritual-type-filter')?.value || 'all';
    const items = Manasat.SpiritualData.getAll().filter(
      (i) => filterType === 'all' || i.type === filterType
    );

    listEl.innerHTML = items
      .map(
        (item) => `
        <article class="card spiritual-card">
          <div class="flex-between">
            <span class="spiritual-tag">${item.type === 'quran' ? '📖 قرآن كريم' : '✨ رواية مأثورة'} • ${escapeHTML(item.themeLabel)}</span>
            ${
              item.custom
                ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-spiritual" data-id="${escapeHTML(item.id)}">حذف</button>`
                : ''
            }
          </div>
          <p class="spiritual-text" style="font-size:calc(1.22rem * var(--font-scale));">${escapeHTML(item.text)}</p>
          <div class="spiritual-source">${escapeHTML(item.source)}</div>
        </article>`
      )
      .join('');
  }


  function hydrateStaticSelects() {
    const filterCat = document.getElementById('filter-category');
    if (filterCat) {
      filterCat.innerHTML =
        '<option value="all">جميع التصنيفات</option>' +
        CATEGORIES.map((c) => `<option value="${c.id}">${c.icon} ${c.label}</option>`).join('');
    }
    const filterStatus = document.getElementById('filter-status');
    if (filterStatus) {
      filterStatus.innerHTML =
        '<option value="all">جميع الحالات</option>' +
        STATUSES.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
    }
  }


  function setFilter(key, value) {
    activeFilters[key] = value;
    renderLogView();
  }

  function resetFilters() {
    activeFilters = { search: '', category: 'all', status: 'all', hashtag: '' };
    const s = document.getElementById('filter-search');
    const c = document.getElementById('filter-category');
    const st = document.getElementById('filter-status');
    if (s) s.value = '';
    if (c) c.value = 'all';
    if (st) st.value = 'all';
    renderLogView();
  }

  function setHashtagManagerSearch(val) {
    hashtagManagerSearch = val || '';
    renderHashtagsManagerView();
  }

  function nextWisdom() {
    renderSpiritualHero(Manasat.SpiritualData.getRandom(currentWisdomId));
  }


  function refreshAll() {
    if (!_host) return;
    renderDashboard();
    renderLogView();
    renderAnalyticsView();
    renderCovenantsView();
    renderSpiritualView();
    if (currentView === 'hashtags') renderHashtagsManagerView();
    syncMobileChrome();
    if (_core) _core.refreshShelf();
  }

  async function saveCurrentEntryForm() {
    syncEntryInputsToDraft();

    const tagInput = document.getElementById('entry-hashtag-input');
    if (tagInput && tagInput.value.trim()) {
      addEntryHashtag(tagInput.value);
      tagInput.value = '';
    }

    const title = String(entryDraft.title || '').trim();
    if (!title) {
      toast('يرجى كتابة عنوان مختصر للوقفة أولاً قبل الحفظ.', 'warning');
      document.getElementById('entry-title')?.focus();
      return false;
    }

    const details = String(entryDraft.details || '').trim();
    const inlineTags = Manasat.Hashtags.extractFromText(`${title} ${details}`);
    const mergedTags = Manasat.Hashtags.deduplicateTags([...entryDraft.hashtags, ...inlineTags]);
    const formula =
      ISTIGHFAR_FORMULAS[(entryDraft.istighfarFormulaIdx || 0) % ISTIGHFAR_FORMULAS.length];
    const occurredAt = buildOccurredAtIso(entryDraft.occurredDate, entryDraft.occurredTime);

    const savedEntry = await Manasat.Storage.saveEntry({
      id: entryDraft.editingId,
      title,
      category: entryDraft.category,
      severity: entryDraft.severity,
      status: entryDraft.status,
      occurredAt,
      details,
      triggers: entryDraft.selectedTriggers,
      remedyPlan: entryDraft.selectedRemedies,
      remedyNotes: String(entryDraft.remedyNotes || '').trim(),
      ifThenPlan: String(entryDraft.ifThenPlan || '').trim(),
      todos: entryDraft.todos,
      istighfarCount: Number(entryDraft.istighfarCount || 0),
      istighfarFormula: formula,
      hashtags: mergedTags,
      sessionDurationSec: entryDraft.editingId ? undefined : Manasat.SessionTimer.getElapsedSeconds(),
    });

    if (entryDraft.sourceRef && savedEntry && savedEntry.id) {
      await Manasat.Storage.addSynapseLink(
        entryDraft.sourceRef,
        { platformId: 'dhunub', type: 'entry', id: savedEntry.id, label: savedEntry.title },
        'accountability'
      );
    }
    Manasat.Storage.clearEntryDraft();

    if (!entryDraft.editingId) {
      Manasat.SessionTimer.recordEntryInSession();
    }

    toast(
      entryDraft.editingId ? 'تم تحديث وقفة المحاسبة بنجاح.' : 'تم حفظ الوقفة وخطتها العملية — ثبّتك الله.',
      'success'
    );
    goBack(true);
    return true;
  }

  function bindDhunubEvents() {
    if (!_host) return;
    const on = (el, evt, fn) => {
      if (!el) return;
      el.addEventListener(evt, fn);
      _cleanupFns.push(() => el.removeEventListener(evt, fn));
    };

    // تبويبات سطح المكتب
    _host.querySelectorAll('.nav-tab').forEach((btn) => {
      on(btn, 'click', () => switchView(btn.dataset.view));
    });

    // أزرار الرجوع
    _host.querySelectorAll('[data-nav-back]').forEach((btn) => {
      on(btn, 'click', () => goBack());
    });

    // المسودة في لوحة السكينة
    on(_host.querySelector('#draft-resume-btn'), 'click', () => openEntryPage(null, true));
    on(_host.querySelector('#draft-discard-btn'), 'click', async () => {
      const ok = await showModal({
        title: 'مسح المسودة المحفوظة',
        message: 'هل تريد حذف مسودة الوقفة غير المكتملة؟',
        confirmText: 'مسح المسودة',
        danger: true,
      });
      if (ok) {
        Manasat.Storage.clearEntryDraft();
        refreshAll();
        toast('تم مسح المسودة.', 'info', 1800);
      }
    });

    on(_host.querySelector('#next-wisdom-btn'), 'click', () => nextWisdom());
    on(_host.querySelector('#quick-pdf-btn'), 'click', () => {
      const settings = Manasat.Storage.getSettings();
      Manasat.PdfExport.generateReport({ range: '30', hideDetails: Boolean(settings.hideDetailsInPdf), scope: 'all' });
    });
    on(_host.querySelector('#vault-retry-btn'), 'click', () => global.location.reload());

    // فلاتر السجل وإدارة الهاشتاجات
    on(_host.querySelector('#filter-search'), 'input', (e) => setFilter('search', e.target.value));
    on(_host.querySelector('#filter-category'), 'change', (e) => setFilter('category', e.target.value));
    on(_host.querySelector('#filter-status'), 'change', (e) => setFilter('status', e.target.value));
    on(_host.querySelector('#filter-reset-btn'), 'click', () => resetFilters());
    _host.querySelectorAll('[data-open-hashtags]').forEach((btn) => {
      on(btn, 'click', () => openHashtagsManager());
    });

    // تفويض أحداث البطاقات والأزرار داخل المنصة
    on(_host, 'click', async (ev) => {
      // جسور التكامل في صفحة الوقفة
      if (ev.target.closest('#entry-send-basira-btn')) {
        syncEntryInputsToDraft();
        const trigTxt = (entryDraft.selectedTriggers || []).length ? `المحفّزات: ${entryDraft.selectedTriggers.join('، ')}` : '';
        const sit = [entryDraft.details, trigTxt, entryDraft.remedyNotes ? `الخطة: ${entryDraft.remedyNotes}` : ''].filter(Boolean).join('\n');
        _core.intents.send('basira', 'distill-experience', {
          title: entryDraft.title ? `درس من وقفة: ${entryDraft.title}` : 'درس مستخلص من وقفة محاسبة',
          situation: sit,
          rule: entryDraft.ifThenPlan || '',
          domain: 'self',
          hashtags: entryDraft.hashtags || [],
          sourceRef: entryDraft.editingId ? { platformId: 'dhunub', type: 'entry', id: entryDraft.editingId, label: entryDraft.title } : null,
        });
        return;
      }

      if (ev.target.closest('#entry-pull-lutf-btn')) {
        const story = _core.intents.query('shukr', 'randomLutf');
        const wrap = _host.querySelector('#entry-inline-lutf-wrap');
        if (story && wrap) {
          wrap.innerHTML = `
            <div class="inline-lutf-card">
              <div class="flex-between" style="margin-bottom:0.3rem;">
                <strong style="color:var(--accent-gold);font-size:var(--text-sm);">🌟 تذكير من خزانة اللطف: ${escapeHTML(story.title)}</strong>
                <button type="button" class="btn btn-sm btn-ghost" data-close-inline-lutf style="min-height:24px;">✕</button>
              </div>
              ${story.body ? `<p class="text-xs text-secondary" style="margin:0 0 0.3rem;white-space:pre-line;">${escapeHTML(story.body)}</p>` : ''}
              ${story.lesson ? `<div class="text-xs" style="color:var(--accent-gold);font-weight:600;">💛 ${escapeHTML(story.lesson)}</div>` : ''}
            </div>`;
          wrap.classList.remove('hidden');
        } else {
          toast('أضف موقفاً في خزانة اللطف بمنصة الشكر ليظهر لك هنا عند الحاجة.', 'info');
        }
        return;
      }

      if (ev.target.closest('[data-close-inline-lutf]')) {
        _host.querySelector('#entry-inline-lutf-wrap')?.classList.add('hidden');
        return;
      }

      const to2027 = ev.target.closest('[data-todo-to-2027]');
      if (to2027) {
        const td = (entryDraft.todos || []).find((x) => x.id === to2027.dataset.todoTo2027);
        if (td) {
          _core.intents.send('goals2027', 'add-task', {
            text: td.text,
            phase: 'إصلاح عملي',
            sourceRef: entryDraft.editingId ? { platformId: 'dhunub', type: 'entry', id: entryDraft.editingId, label: entryDraft.title } : null,
          });
        }
        return;
      }

      const tgl = ev.target.closest('[data-todo-toggle]');
      if (tgl) { toggleDraftTodo(tgl.dataset.todoToggle); return; }
      const del = ev.target.closest('[data-todo-delete]');
      if (del) { deleteDraftTodo(del.dataset.todoDelete); return; }
      const quickTodo = ev.target.closest('[data-branch-quick-todo]');
      if (quickTodo) {
        addDraftTodo(quickTodo.dataset.branchQuickTodo);
        toast('تمت إضافة المهمة إلى خطتك العملية.', 'success', 1800);
        return;
      }

      const btn = ev.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === 'open-new-entry') {
        openEntryPage();
      } else if (action === 'goto-log') {
        switchView('log');
      } else if (action === 'edit-entry') {
        openEntryPage(id);
      } else if (action === 'open-entry-branch') {
        openActionPlanBranch(id);
      } else if (action === 'delete-entry') {
        const ok = await showModal({
          title: 'حذف الوقفة من السجل',
          message: 'هل تريد حذف هذا السجل نهائياً؟ لا يمكن التراجع عن الحذف إلا من نسخة احتياطية.',
          confirmText: 'حذف السجل',
          danger: true,
        });
        if (ok) {
          await Manasat.Storage.deleteEntry(id);
          refreshAll();
          toast('تم حذف السجل بهدوء.', 'info');
        }
      } else if (action === 'quick-repent') {
        const note = await showModal({
          title: 'توثيق إتمام التوبة والخطوة العملية',
          message: 'تقبّل الله توبتك. يمكنك كتابة ملاحظة قصيرة عمّا قمت به (اختياري):',
          confirmText: 'تأكيد إتمام التوبة',
          inputPlaceholder: 'مثال: صليت ركعتين وأخرجت صدقة وعزمت على ترك السبب...',
        });
        if (note !== null) {
          await Manasat.Storage.markEntryRepented(id, typeof note === 'string' ? note : '');
          refreshAll();
          toast('هنيئاً لك خطوة التوبة — إنّ الله يحبّ التوابين.', 'success');
        }
      } else if (action === 'filter-hashtag') {
        const tag = btn.dataset.tag || '';
        switchView('log');
        setFilter('hashtag', tag);
      } else if (action === 'checkin-covenant') {
        const res = await Manasat.Storage.checkInCovenant(id);
        if (res.updated) {
          refreshAll();
          toast(`ثبّتك الله! وصلت إلى ${res.covenant.streakDays} يوم من الالتزام.`, 'success');
        }
      } else if (action === 'reset-covenant') {
        const ok = await showModal({
          title: 'إعادة ضبط عدّاد العهد',
          message: 'لا بأس بالبداية من جديد — هل تريد تصفير عدّاد الأيام الحالي مع الاحتفاظ بأفضل رقم حققته؟',
          confirmText: 'إعادة البداية',
        });
        if (ok) {
          await Manasat.Storage.resetCovenantStreak(id);
          refreshAll();
          toast('تم تجديد العهد — بداية جديدة موفّقة بإذن الله.', 'info');
        }
      } else if (action === 'delete-covenant') {
        const ok = await showModal({
          title: 'حذف العهد',
          message: 'هل تريد إزالة هذا العهد من قائمة مواثيقك؟',
          confirmText: 'حذف',
          danger: true,
        });
        if (ok) {
          await Manasat.Storage.deleteCovenant(id);
          refreshAll();
        }
      } else if (action === 'delete-spiritual') {
        Manasat.SpiritualData.deleteCustom(id);
        refreshAll();
        toast('تم حذف المقتبس الشخصي.', 'info');
      }
    });

    // أحداث صفحة الوقفة (#view-entry)
    const entryView = _host.querySelector('#view-entry');
    on(entryView, 'click', (ev) => {
      const occMode = ev.target.closest('[data-occ-date-mode]');
      if (occMode) { setOccurrenceDateMode(occMode.dataset.occDateMode); return; }
      const occTime = ev.target.closest('[data-occ-time]');
      if (occTime) { setOccurrenceTime(occTime.dataset.occTime); return; }
      const occQuickDays = ev.target.closest('[data-occ-days-ago]');
      if (occQuickDays) { setOccurrenceDaysAgo(occQuickDays.dataset.occDaysAgo); return; }

      const catBtn = ev.target.closest('[data-pick-category]');
      if (catBtn) { entryDraft.category = catBtn.dataset.pickCategory; renderEntrySelectors(); scheduleDraftAutoSave(true); return; }
      const stBtn = ev.target.closest('[data-pick-status]');
      if (stBtn) { entryDraft.status = stBtn.dataset.pickStatus; renderEntrySelectors(); scheduleDraftAutoSave(true); return; }
      const svBtn = ev.target.closest('[data-pick-severity]');
      if (svBtn) { entryDraft.severity = svBtn.dataset.pickSeverity; renderEntrySelectors(); scheduleDraftAutoSave(true); return; }

      const pill = ev.target.closest('[data-choice-type]');
      if (pill) {
        const type = pill.dataset.choiceType;
        const val = pill.dataset.val;
        const arr = type === 'trigger' ? entryDraft.selectedTriggers : entryDraft.selectedRemedies;
        const idx = arr.indexOf(val);
        if (idx === -1) arr.push(val);
        else arr.splice(idx, 1);
        renderEntrySelectors();
        scheduleDraftAutoSave(true);
        return;
      }

      const rmTag = ev.target.closest('[data-remove-tag-idx]');
      if (rmTag) { entryDraft.hashtags.splice(Number(rmTag.dataset.removeTagIdx), 1); renderEntryHashtagChips(); scheduleDraftAutoSave(true); return; }

      const sugBtn = ev.target.closest('[data-pick-suggestion]');
      if (sugBtn) {
        addEntryHashtag(sugBtn.dataset.pickSuggestion);
        const inp = _host.querySelector('#entry-hashtag-input');
        if (inp) { inp.value = ''; inp.focus(); }
        renderTagSuggestions('');
        return;
      }

      const goalBtn = ev.target.closest('[data-istighfar-goal]');
      if (goalBtn) { setIstighfarGoal(goalBtn.dataset.istighfarGoal); }
    });

    ['#entry-title', '#entry-details', '#entry-remedy-notes'].forEach((sel) => {
      on(_host.querySelector(sel), 'input', () => {
        syncEntryInputsToDraft();
        scheduleDraftAutoSave(false);
      });
    });

    on(_host.querySelector('#entry-days-ago-input'), 'input', (e) => { if (e.target.value !== '') setOccurrenceDaysAgo(e.target.value); });
    on(_host.querySelector('#entry-occurred-date'), 'change', (e) => setOccurrenceDateExact(e.target.value));
    on(_host.querySelector('#entry-occurred-time'), 'change', (e) => setOccurrenceTime(e.target.value));

    const tagInput = _host.querySelector('#entry-hashtag-input');
    on(tagInput, 'focus', () => renderTagSuggestions(tagInput.value));
    on(tagInput, 'input', () => renderTagSuggestions(tagInput.value));
    on(tagInput, 'keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ',' || ev.key === '،') {
        ev.preventDefault();
        if (tagInput.value.trim()) {
          addEntryHashtag(tagInput.value);
          tagInput.value = '';
          renderTagSuggestions('');
        }
      } else if (ev.key === 'Backspace' && !tagInput.value) {
        if (entryDraft.hashtags.length > 0) {
          entryDraft.hashtags.pop();
          renderEntryHashtagChips();
          scheduleDraftAutoSave(true);
        }
      }
    });
    on(_host.querySelector('#entry-add-tag-btn'), 'click', () => {
      if (tagInput && tagInput.value.trim()) {
        addEntryHashtag(tagInput.value);
        tagInput.value = '';
        renderTagSuggestions('');
      }
    });

    const entryTodoInput = _host.querySelector('#entry-todo-input');
    const addEntryTodoAction = () => {
      if (entryTodoInput && addDraftTodo(entryTodoInput.value)) {
        entryTodoInput.value = '';
        entryTodoInput.focus();
      }
    };
    on(_host.querySelector('#entry-todo-add-btn'), 'click', addEntryTodoAction);
    on(entryTodoInput, 'keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addEntryTodoAction(); } });
    on(_host.querySelector('#open-action-plan-branch-btn'), 'click', () => openActionPlanBranch());

    // عدّادا الاستغفار
    on(_host.querySelector('#istighfar-tap-btn'), 'click', () => incrementIstighfar());
    on(_host.querySelector('#istighfar-formula-btn'), 'click', () => cycleIstighfarFormula());
    on(_host.querySelector('#istighfar-reset-btn'), 'click', () => resetIstighfar());

    on(_host.querySelector('#dash-istighfar-tap-btn'), 'click', () => incrementDashIstighfar());
    on(_host.querySelector('#dash-istighfar-formula-btn'), 'click', () => cycleDashIstighfarFormula());
    on(_host.querySelector('#dash-istighfar-reset-btn'), 'click', () => resetDashIstighfar());
    on(_host.querySelector('#dash-istighfar-goal-group'), 'click', (ev) => {
      const btn = ev.target.closest('[data-dash-istighfar-goal]');
      if (btn) setDashIstighfarGoal(btn.dataset.dashIstighfarGoal);
    });

    // حفظ الوقفة
    on(_host.querySelector('#entry-form'), 'submit', (ev) => { ev.preventDefault(); saveCurrentEntryForm(); });
    on(_host.querySelector('#entry-top-save-btn'), 'click', saveCurrentEntryForm);
    on(_host.querySelector('#entry-bottom-save-btn'), 'click', saveCurrentEntryForm);

    // فرع خطة الإصلاح (#view-action-plan)
    const branchTodoInput = _host.querySelector('#branch-todo-input');
    const addBranchTodoAction = () => {
      if (branchTodoInput && addDraftTodo(branchTodoInput.value)) {
        branchTodoInput.value = '';
        branchTodoInput.focus();
      }
    };
    on(_host.querySelector('#branch-todo-add-btn'), 'click', addBranchTodoAction);
    on(branchTodoInput, 'keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addBranchTodoAction(); } });
    on(_host.querySelector('#branch-remedy-notes'), 'input', () => { syncBranchInputsToDraft(); scheduleDraftAutoSave(false); });
    on(_host.querySelector('#branch-ifthen-input'), 'input', () => { syncBranchInputsToDraft(); scheduleDraftAutoSave(false); });

    on(_host.querySelector('#branch-save-btn'), 'click', async () => {
      syncBranchInputsToDraft();
      if (branchMode === 'direct') {
        await persistDirectBranch();
        toast('تم حفظ الخطة العملية والمهام بنجاح.', 'success');
      } else {
        scheduleDraftAutoSave(true);
        toast('تم اعتماد الخطة داخل الوقفة.', 'success', 1800);
      }
      goBack();
    });
    on(_host.querySelector('#branch-mark-reviewing-btn'), 'click', async () => {
      entryDraft.status = 'reviewing';
      syncBranchInputsToDraft();
      if (branchMode === 'direct' && entryDraft.editingId) {
        await persistDirectBranch();
        toast('تم تحديث الحالة إلى «يتم المراجعة».', 'info');
      } else {
        scheduleDraftAutoSave(true);
        toast('تم تعيين حالة الوقفة إلى «يتم المراجعة».', 'info');
      }
    });
    on(_host.querySelector('#branch-mark-repented-btn'), 'click', async () => {
      entryDraft.status = 'repented';
      syncBranchInputsToDraft();
      if (branchMode === 'direct' && entryDraft.editingId) {
        await persistDirectBranch();
        toast('تقبّل الله توبتك — تم إغلاق الوقفة بسلام.', 'success');
        goBack();
      } else {
        scheduleDraftAutoSave(true);
        toast('تم تعيين حالة الوقفة إلى «تمت التوبة».', 'success');
      }
    });

    // إدارة الهاشتاجات (#view-hashtags)
    on(_host.querySelector('#hm-search-input'), 'input', (e) => setHashtagManagerSearch(e.target.value));
    on(_host.querySelector('#hm-add-form'), 'submit', (ev) => {
      ev.preventDefault();
      const inp = _host.querySelector('#hm-new-tag-input');
      try {
        const added = Manasat.Hashtags.addManagedTag(inp.value);
        inp.value = '';
        renderHashtagsManagerView();
        toast(`تمت إضافة الهاشتاج #${added}`, 'success');
      } catch (err) {
        toast(err.message, 'warning');
      }
    });
    on(_host.querySelector('#hm-tags-list'), 'click', async (ev) => {
      const filterBtn = ev.target.closest('[data-hm-filter]');
      if (filterBtn) { switchView('log'); setFilter('hashtag', filterBtn.dataset.hmFilter); return; }

      const renameBtn = ev.target.closest('[data-hm-rename]');
      if (renameBtn) {
        const oldTag = renameBtn.dataset.hmRename;
        const newTag = await showModal({
          title: `تعديل الهاشتاج #${oldTag}`,
          message: 'سيتم تحديث الاسم الجديد تلقائياً في كافة الوقفات المرتبطة به:',
          confirmText: 'حفظ الاسم الجديد',
          inputPlaceholder: 'الاسم الجديد (يدعم المسافات)...',
          inputDefault: oldTag,
        });
        if (newTag && newTag.trim() && newTag.trim() !== oldTag) {
          try {
            const res = await Manasat.Hashtags.renameManagedTag(oldTag, newTag);
            renderHashtagsManagerView();
            toast(`تم تحديث الهاشتاج إلى #${res.newLabel}${res.affected > 0 ? ` (${res.affected} سجل)` : ''}.`, 'success');
          } catch (err) { toast(err.message, 'warning'); }
        }
        return;
      }

      const delBtn = ev.target.closest('[data-hm-delete]');
      if (delBtn) {
        const tag = delBtn.dataset.hmDelete;
        const ok = await showModal({
          title: `مسح الهاشتاج #${tag}`,
          message: 'هل تريد مسح هذا الهاشتاج نهائياً من قائمة المقترحات وإزالته من جميع السجلات المرتبطة به؟ (لن تُحذف السجلات نفسها)',
          confirmText: 'مسح الهاشتاج',
          danger: true,
        });
        if (ok) {
          const res = await Manasat.Hashtags.deleteManagedTag(tag);
          const norm = Manasat.Hashtags.normalizeArabic(tag);
          entryDraft.hashtags = entryDraft.hashtags.filter((t) => Manasat.Hashtags.normalizeArabic(t) !== norm);
          renderHashtagsManagerView();
          toast(`تم مسح #${tag} نهائياً${res.affected > 0 ? ` (أُزيل من ${res.affected} وقفة)` : ''}.`, 'info');
        }
      }
    });

    // المواثيق والنفحات
    on(_host.querySelector('#covenant-form'), 'submit', async (ev) => {
      ev.preventDefault();
      const titleEl = _host.querySelector('#cov-title');
      const habitEl = _host.querySelector('#cov-replacement');
      const notesEl = _host.querySelector('#cov-notes');
      if (!titleEl.value.trim()) { toast('يرجى كتابة عنوان العهد أولاً.', 'warning'); return; }
      await Manasat.Storage.saveCovenant({ title: titleEl.value, replacementHabit: habitEl.value, notes: notesEl.value });
      ev.target.reset();
      refreshAll();
      toast('تم توثيق العهد الجديد — أعانك الله على الوفاء به.', 'success');
    });

    on(_host.querySelector('#spiritual-type-filter'), 'change', () => refreshAll());
    on(_host.querySelector('#spiritual-add-form'), 'submit', (ev) => {
      ev.preventDefault();
      try {
        Manasat.SpiritualData.addCustom({
          type: _host.querySelector('#sp-type').value,
          themeLabel: _host.querySelector('#sp-theme').value,
          text: _host.querySelector('#sp-text').value,
          source: _host.querySelector('#sp-source').value,
        });
        ev.target.reset();
        refreshAll();
        toast('تمت إضافة النفحة الروحية إلى بنكك الخاص.', 'success');
      } catch (err) { toast(err.message, 'warning'); }
    });

    // إغلاق اقتراحات الهاشتاج عند النقر خارجها + حفظ المسودة عند مغادرة التبويب
    on(document, 'click', (ev) => {
      const box = _host?.querySelector('.tag-input-box');
      const sug = _host?.querySelector('#entry-tag-suggestions');
      if (sug && box && !box.contains(ev.target)) sug.classList.add('hidden');
    });
    on(document, 'visibilitychange', () => { if (document.hidden) flushDraftAutoSave(); });
    on(global, 'pagehide', () => flushDraftAutoSave());
  }

  const DhunubPlatform = {
    id: 'dhunub',
    name: 'منصة الذنوب',
    subtitle: 'محاسبة النفس والتوبة والمتابعة العملية',
    icon: '🌿',
    version: '1.1.0',
    accent: '#1E5647',
    accentHover: '#164236',
    accentDark: '#4DA88D',
    accentDarkHover: '#61BB9F',
    accentSoft: 'rgba(30, 86, 71, 0.11)',
    accentBorder: 'rgba(30, 86, 71, 0.28)',

    supportedIntents: ['create-entry', 'open-entry', 'open-new-entry'],

    getBadge() {
      const M = global.Manasat;
      if (!M?.Storage) return '';
      const open = M.Storage.getEntries().filter((e) => e.status === 'pending' || e.status === 'reviewing').length;
      return open > 0 ? String(open) : '';
    },

    getTodayPulse(_core, todayYMD) {
      const M = global.Manasat;
      const entries = M.Storage.getEntries();
      const sessions = M.Storage.getSessions();
      const covenants = M.Storage.getCovenants();
      const eToday = entries.filter((e) => toLocalYMD(new Date(e.createdAt)) === todayYMD).length;
      const sToday = sessions.filter((s) => toLocalYMD(new Date(s.date)) === todayYMD).length;
      const cToday = covenants.filter((c) => c.lastCheckedDate === todayYMD).length;
      const total = eToday + sToday + cToday;
      return { label: 'محاسبة اليوم', done: total > 0, count: total };
    },

    handleIntent(_core, action, payload = {}) {
      if (action === 'open-new-entry') {
        openEntryPage();
      } else if (action === 'open-entry' && payload.id) {
        openEntryPage(payload.id);
      } else if (action === 'create-entry') {
        openEntryPageWithPreset(payload);
      }
    },

    getDailySignals(_core, fromYMD, toYMD) {
      const M = global.Manasat;
      const map = {};
      const ensure = (ymd) => {
        if (!map[ymd]) map[ymd] = { frictionCount: 0, hashtags: [], timeline: [] };
        return map[ymd];
      };
      const pickYMD = (evDate, crDate) => {
        const evYMD = evDate ? toLocalYMD(M.SessionTimer.parseDateSafe(evDate)) : '';
        const crYMD = crDate ? toLocalYMD(M.SessionTimer.parseDateSafe(crDate)) : '';
        if (evYMD && evYMD >= fromYMD && evYMD <= toYMD) return evYMD;
        if (crYMD && crYMD >= fromYMD && crYMD <= toYMD) return crYMD;
        return '';
      };

      M.Storage.getEntries().forEach((e) => {
        const dt = M.SessionTimer.parseDateSafe(e.occurredAt || e.createdAt);
        const ymd = pickYMD(e.occurredAt, e.createdAt);
        if (!ymd) return;
        const slot = ensure(ymd);
        slot.frictionCount += 1;
        (e.hashtags || []).forEach((t) => slot.hashtags.push({ tag: t, kind: 'friction' }));
        slot.timeline.push({
          type: 'entry',
          id: e.id,
          kindLabel: M.Analytics.getCategoryLabel(e.category),
          title: e.title,
          snippet: (e.details || e.remedyNotes || '').slice(0, 95),
          timeLabel: M.SessionTimer.formatTime(dt),
          sortKey: dt.toISOString(),
        });
      });

      M.Storage.getSessions().forEach((s) => {
        const dt = M.SessionTimer.parseDateSafe(s.date || s.createdAt);
        const ymd = toLocalYMD(dt);
        if (!ymd || ymd < fromYMD || ymd > toYMD) return;
        const slot = ensure(ymd);
        slot.timeline.push({
          type: 'session',
          id: s.id || ymd,
          kindLabel: 'جلسة محاسبة',
          title: `جلسة محاسبة (${Math.max(1, Math.round(Number(s.durationSec || 60) / 60))} د)`,
          snippet: (s.note || '').slice(0, 90),
          timeLabel: M.SessionTimer.formatTime(dt),
          sortKey: dt.toISOString(),
        });
      });
      return map;
    },

    search(_core, normQuery) {
      const M = global.Manasat;
      const hits = [];
      M.Storage.getEntries().forEach((e) => {
        const hay = M.Hashtags.normalizeArabic(
          `${e.title} ${e.details} ${e.remedyNotes} ${e.ifThenPlan || ''} ${(e.hashtags || []).join(' ')} ${(e.triggers || []).join(' ')}`
        );
        if (hay.includes(normQuery)) {
          const dt = new Date(e.occurredAt || e.createdAt);
          hits.push({
            type: 'entry',
            id: e.id,
            kindLabel: 'وقفة محاسبة',
            title: e.title,
            snippet: (e.details || e.remedyNotes || '').slice(0, 90),
            dateLabel: M.SessionTimer.formatGregorianDate(dt),
          });
        }
      });
      M.Storage.getCovenants().forEach((c) => {
        const hay = M.Hashtags.normalizeArabic(`${c.title} ${c.replacementHabit} ${c.notes}`);
        if (hay.includes(normQuery)) {
          hits.push({
            type: 'covenant',
            id: c.id,
            kindLabel: 'عهد عملي',
            title: c.title,
            snippet: c.replacementHabit || c.notes || '',
            dateLabel: `${c.streakDays || 0} يوم`,
          });
        }
      });
      return hits;
    },

    openSearchResult(_core, item) {
      if (item.type === 'entry') openEntryPage(item.id);
      else if (item.type === 'covenant') switchView('covenants');
    },

    getInsights(_core, rangeDays) {
      const M = global.Manasat;
      const all = M.Storage.getEntries();
      const cutoff = rangeDays ? Date.now() - rangeDays * 86400000 : 0;
      const entries = cutoff
        ? all.filter((e) => new Date(e.occurredAt || e.createdAt).getTime() >= cutoff)
        : all;
      const summary = M.Analytics.computeSummary(entries, M.Storage.getSessions(), M.Storage.getCovenants(), all);
      return {
        totalCount: entries.length,
        summaryLine: `${summary.steadfastDays} يوم ثبات • معدل المراجعة ${summary.reviewRate}%`,
        activityDates: entries.map((e) => e.occurredAt || e.createdAt),
        kpis: [
          { label: 'أيام الثبات', value: `${summary.steadfastDays} يوم` },
          { label: 'معدل المراجعة', value: `${summary.reviewRate}%` },
          { label: 'الوقفات', value: String(entries.length) },
        ],
        insights: summary.insights,
      };
    },

    getPdfSection(_core, rangeDays, hideDetails, opts = {}) {
      const M = global.Manasat;
      const range = rangeDays ? String(rangeDays) : 'all';
      return M.PdfExport?.buildDhunubSection ? M.PdfExport.buildDhunubSection(range, hideDetails, opts) : '';
    },

    flushBeforeSync() {
      flushDraftAutoSave();
    },

    refresh() {
      refreshAll();
    },

    mount(container, core) {
      _host = container;
      _core = core;
      initConfigRefs();
      navStack = ['dashboard'];
      currentView = 'dashboard';
      exitPromptOpen = false;
      _host.innerHTML = DHUNUB_TEMPLATE_HTML;
      hydrateStaticSelects();
      renderSpiritualHero();
      bindDhunubEvents();
      activateView('dashboard');
    },

    unmount() {
      flushDraftAutoSave();
      clearTimeout(autoSaveTimer);
      _cleanupFns.forEach((fn) => fn());
      _cleanupFns = [];
      _host = null;
      _core = null;
      navStack = ['dashboard'];
      currentView = 'dashboard';
      exitPromptOpen = false;
    },
  };

  if (global.ManasatCore && typeof global.ManasatCore.register === 'function') {
    global.ManasatCore.register(DhunubPlatform);
  }
})(window);
