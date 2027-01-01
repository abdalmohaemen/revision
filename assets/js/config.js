/**
 * config.js — الإعدادات العامة وثوابت تطبيق «منصة الذنوب» والنواة الموحّدة
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});

  Manasat.Config = Object.freeze({
    APP_NAME: 'منصة الذنوب',
    APP_SUBTITLE: 'مساحة هادئة لمحاسبة النفس والتوبة والمتابعة العملية',
    APP_VERSION: '5.1.0',

    DEFAULT_PASSWORD_HASH: '',

    STORAGE_KEYS: {
      AUTH_HASH: 'manasat_auth_hash_v1',
      AUTH_SALT: 'manasat_auth_salt_v1',
      AUTH_ENABLED: 'manasat_auth_enabled_v1',
      BIOMETRIC_CRED: 'manasat_biometric_cred_v1',
      BIOMETRIC_ENABLED: 'manasat_biometric_enabled_v1',
      SETTINGS: 'manasat_settings_v1',
      FALLBACK_DB: 'manasat_fallback_db_v1',
      FALLBACK_PLUGINS: 'manasat_fallback_plugins_v1',
      ENTRY_DRAFT: 'manasat_entry_draft_v1',
      DASH_ISTIGHFAR: 'manasat_dash_istighfar_v1',
      PLATFORM_DRAFT_PREFIX: 'manasat_plat_draft_v1_',
      CUSTOM_SPIRITUAL: 'manasat_custom_spiritual_v1',
      CUSTOM_HASHTAGS: 'manasat_custom_hashtags_v1',
      HIDDEN_HASHTAGS: 'manasat_hidden_hashtags_v1',
      GITHUB_SYNC: 'manasat_github_sync_v1',
    },

    IDB: {
      NAME: 'ManasatAlDhunubDB',
      VERSION: 2,
      STORE: 'records',
      PLUGINS_STORE: 'plugins',
      META_STORE: 'meta',
    },

    DEFAULT_SETTINGS: {
      theme: 'light', // 'light' | 'dark' | 'amoled'
      fontScale: 1,
      autoLockMinutes: 5,
      enableAesSync: true,
      encryptLocalVault: true,
      autoSyncGist: false,
      showQuickSwitcher: true,
      hideDetailsInPdf: false,
      hijriOffsetDays: 0, // -2, -1, 0, +1, +2
    },

    CATEGORIES: [
      { id: 'tongue', label: 'آفات اللسان', icon: '🗣️' },
      { id: 'gaze', label: 'البصر والسمع', icon: '👁️' },
      { id: 'heart', label: 'أمراض القلب', icon: '🫀' },
      { id: 'worship', label: 'العبادات والتقصير', icon: '🕌' },
      { id: 'relations', label: 'حقوق الناس', icon: '🤝' },
      { id: 'solitude', label: 'الخلوات والهاتف', icon: '🌙' },
      { id: 'time_wealth', label: 'الوقت والمال', icon: '⏳' },
      { id: 'other', label: 'مواضع أخرى', icon: '🌿' },
    ],

    SEVERITIES: [
      { id: 'minor', label: 'هفوة عابرة', desc: 'تنبيه لطيف ومبادرة للاستغفار' },
      { id: 'moderate', label: 'زلّة واضحة', desc: 'تحتاج وقفة ومراجعة للمحفّز' },
      { id: 'struggle', label: 'تحتاج مجاهدة', desc: 'خطة عملية متدرجة وعهد ثابت' },
    ],

    STATUSES: [
      { id: 'pending', label: 'تحتاج وقفة', badgeClass: 'badge-pending' },
      { id: 'reviewing', label: 'يتم المراجعة', badgeClass: 'badge-reviewing' },
      { id: 'in_progress', label: 'في طريق الإصلاح', badgeClass: 'badge-in-progress' },
      { id: 'repented', label: 'تمت التوبة', badgeClass: 'badge-repented' },
    ],

    TRIGGER_PRESETS: [
      'الوحدة',
      'السهر وآخر الليل',
      'الغضب والانفعال',
      'الملل والفراغ',
      'الإرهاق والتعب',
      'التصفح العشوائي',
      'ضغط العمل والدراسة',
      'مجالسة الغافلين',
      'القلق وتقلب المزاج',
    ],

    REMEDY_PRESETS: [
      'الاستغفار والندم الصادق',
      'صلاة ركعتين قربةً إلى الله',
      'إخراج صدقة سرّ',
      'الاعتذار أو ردّ الحق لأهله',
      'قطع المحفّز أو تغيير المكان',
      'قراءة صفحة من القرآن أو دعاء',
      'استبدال العادة بعمل صالح فوري',
    ],

    SUGGESTED_HASHTAGS: [
      'سهر الليل',
      'خلوة الهاتف',
      'ضغط العمل',
      'حفظ اللسان',
      'التقصير في الصلاة',
      'مجاهدة النفس',
      'عهد جديد',
      'أثر الصحبة',
    ],

    ISTIGHFAR_FORMULAS: [
      'أستغفر الله ربي وأتوب إليه',
      'لا إله إلا أنت سبحانك إني كنت من الظالمين',
      'اللهم صلِّ على محمد وآل محمد',
    ],

    ISTIGHFAR_GOALS: [33, 70, 100],

    OCCURRENCE_TIME_PRESETS: [
      { id: 'dawn', label: 'الفجر', icon: '🌅', time: '05:30' },
      { id: 'morning', label: 'الصباح', icon: '☀️', time: '09:30' },
      { id: 'afternoon', label: 'الظهيرة والعصر', icon: '🌤️', time: '14:30' },
      { id: 'evening', label: 'المساء', icon: '🌆', time: '19:30' },
      { id: 'night', label: 'آخر الليل', icon: '🌙', time: '23:30' },
    ],

    TIME_PERIODS: [
      { id: 'dawn', label: 'الفجر (4 - 7 ص)', start: 4, end: 7 },
      { id: 'morning', label: 'الصباح (7 - 12 ظ)', start: 7, end: 12 },
      { id: 'afternoon', label: 'الظهيرة والعصر (12 - 5 م)', start: 12, end: 17 },
      { id: 'evening', label: 'المساء (5 - 10 م)', start: 17, end: 22 },
      { id: 'night', label: 'آخر الليل (10 م - 4 ص)', start: 22, end: 4 },
    ],
  });
})(window);
