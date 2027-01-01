/**
 * spiritualData.js — بنك الآيات القرآنية وروايات أهل البيت (عليهم السلام)
 * مصفوفة منظمة قابلة للتوسعة وإضافة المقتبسات الخاصة بالمستخدم
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const { STORAGE_KEYS } = Manasat.Config;

  const CORE_ITEMS = [
    {
      id: 'q1',
      type: 'quran',
      theme: 'hope',
      themeLabel: 'الرحمة والرجاء',
      text: '﴿قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا ۚ إِنَّهُ هُوَ الْغَفُورُ الرَّحِيمُ﴾',
      source: 'سورة الزمر — الآية ٥٣',
    },
    {
      id: 'q2',
      type: 'quran',
      theme: 'repentance',
      themeLabel: 'التوبة الصادقة',
      text: '﴿إِلَّا مَن تَابَ وَآمَنَ وَعَمِلَ عَمَلًا صَالِحًا فَأُولَٰئِكَ يُبَدِّلُ اللَّهُ سَيِّئَاتِهِمْ حَسَنَاتٍ ۗ وَكَانَ اللَّهُ غَفُورًا رَّحِيمًا﴾',
      source: 'سورة الفرقان — الآية ٧٠',
    },
    {
      id: 'q3',
      type: 'quran',
      theme: 'accountability',
      themeLabel: 'محاسبة النفس',
      text: '﴿يَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ وَلْتَنظُرْ نَفْسٌ مَّا قَدَّمَتْ لِغَدٍ ۖ وَاتَّقُوا اللَّهَ ۚ إِنَّ اللَّهَ خَبِيرٌ بِمَا تَعْمَلُونَ﴾',
      source: 'سورة الحشر — الآية ١٨',
    },
    {
      id: 'q4',
      type: 'quran',
      theme: 'steadfastness',
      themeLabel: 'المجاهدة والثبات',
      text: '﴿وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا ۚ وَإِنَّ اللَّهَ لَمَعَ الْمُحْسِنِينَ﴾',
      source: 'سورة العنكبوت — الآية ٦٩',
    },
    {
      id: 'q5',
      type: 'quran',
      theme: 'repentance',
      themeLabel: 'أثر الحسنات',
      text: '﴿إِنَّ الْحَسَنَاتِ يُذْهِبْنَ السَّيِّئَاتِ ۚ ذَٰلِكَ ذِكْرَىٰ لِلذَّاكِرِينَ﴾',
      source: 'سورة هود — الآية ١١٤',
    },
    {
      id: 'q6',
      type: 'quran',
      theme: 'hope',
      themeLabel: 'محبة التوابين',
      text: '﴿إِنَّ اللَّهَ يُحِبُّ التَّوَّابِينَ وَيُحِبُّ الْمُتَطَهِّرِينَ﴾',
      source: 'سورة البقرة — الآية ٢٢٢',
    },
    {
      id: 'h1',
      type: 'hadith',
      theme: 'accountability',
      themeLabel: 'محاسبة النفس',
      text: '«لَيسَ مِنّا مَن لَم يُحاسِب نَفسَهُ في كُلِّ يَومٍ؛ فَإِن عَمِلَ حَسَناً استَزادَ اللّهَ، وَإِن عَمِلَ سَيِّئاً استَغفَرَ اللّهَ مِنهُ وَتابَ إِلَيهِ»',
      source: 'الإمام موسى الكاظم (عليه السلام) — الكافي',
    },
    {
      id: 'h2',
      type: 'hadith',
      theme: 'accountability',
      themeLabel: 'محاسبة النفس',
      text: '«مَن حاسَبَ نَفسَهُ رَبِحَ، وَمَن غَفَلَ عَنها خَسِرَ، وَمَن خافَ أَمِنَ، وَمَنِ اعتَبَرَ أَبصَرَ»',
      source: 'أمير المؤمنين علي بن أبي طالب (عليه السلام) — نهج البلاغة',
    },
    {
      id: 'h3',
      type: 'hadith',
      theme: 'hope',
      themeLabel: 'الرحمة والرجاء',
      text: '«التّائِبُ مِنَ الذَّنبِ كَمَن لا ذَنبَ لَهُ»',
      source: 'الإمام محمد الباقر (عليه السلام) — الكافي',
    },
    {
      id: 'h4',
      type: 'hadith',
      theme: 'repentance',
      themeLabel: 'التوبة الصادقة',
      text: '«إِنَّ اللّهَ أَشَدُّ فَرَحاً بِتَوبَةِ عَبدِهِ مِن رَجُلٍ أَضَلَّ راحِلَتَهُ وَزادَهُ في لَيلَةٍ ظَلماءَ فَوَجَدَها»',
      source: 'الإمام محمد الباقر (عليه السلام) — الكافي',
    },
    {
      id: 'h5',
      type: 'hadith',
      theme: 'repentance',
      themeLabel: 'دواء الذنوب',
      text: '«إِلٰهي أَلبَسَتني الخَطايا ثَوبَ مَذَلَّتي، وَجَلَّلَني التَّباعُدُ مِنكَ لِباسَ مَسكَنَتي... فَأَنا تائِبٌ إِلَيكَ، نادِمٌ عَلى ما فَرَّطتُ في جَنبِكَ»',
      source: 'الإمام علي بن الحسين السجاد (عليه السلام) — مناجاة التائبين',
    },
    {
      id: 'h6',
      type: 'hadith',
      theme: 'steadfastness',
      themeLabel: 'المجاهدة والثبات',
      text: '«التَّوبَةُ النَّصوحُ أَن يَكونَ الباطِنُ كَالظّاهِرِ وَأَفضَلَ مِن ذٰلِكَ»',
      source: 'الإمام جعفر الصادق (عليه السلام) — بحار الأنوار',
    },
    {
      id: 'h7',
      type: 'hadith',
      theme: 'tongue',
      themeLabel: 'صيانة النفس واللسان',
      text: '«لا يَستَقيمُ إيمانُ عَبدٍ حَتّى يَستَقيمَ قَلبُهُ، وَلا يَستَقيمُ قَلبُهُ حَتّى يَستَقيمَ لِسانُهُ»',
      source: 'أمير المؤمنين علي بن أبي طالب (عليه السلام) — غرر الحكم',
    },
    {
      id: 'h8',
      type: 'hadith',
      theme: 'steadfastness',
      themeLabel: 'حسن الظن بالله',
      text: '«أَحسِنِ الظَّنَّ بِاللّهِ، فَإِنَّ اللّهَ عَزَّ وَجَلَّ يَقولُ: أَنا عِندَ ظَنِّ عَبدِيَ المُؤمِنِ بي، إِن خَيراً فَخَيراً»',
      source: 'الإمام علي بن موسى الرضا (عليه السلام) — الكافي',
    },
  ];

  function loadCustomItems() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEYS.CUSTOM_SPIRITUAL);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomItems(list) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.CUSTOM_SPIRITUAL, JSON.stringify(list));
    } catch (_) {}
  }

  function getAll() {
    return [...loadCustomItems(), ...CORE_ITEMS];
  }

  function getDailyWisdom() {
    const all = getAll();
    const daySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
    return all[daySeed % all.length];
  }

  function getRandom(excludeId = '') {
    const all = getAll();
    const pool = all.length > 1 ? all.filter((i) => i.id !== excludeId) : all;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function addCustom({ type, text, source, themeLabel }) {
    const cleanText = String(text || '').trim();
    if (!cleanText) throw new Error('يرجى كتابة نص الآية أو الرواية.');
    const custom = loadCustomItems();
    const item = {
      id: `usr_${Date.now().toString(36)}`,
      type: type === 'quran' ? 'quran' : 'hadith',
      theme: 'custom',
      themeLabel: String(themeLabel || 'مقتبس شخصي').trim(),
      text: cleanText,
      source: String(source || 'إضافة شخصية').trim(),
      custom: true,
    };
    custom.unshift(item);
    saveCustomItems(custom);
    return item;
  }

  function deleteCustom(id) {
    const custom = loadCustomItems().filter((i) => i.id !== id);
    saveCustomItems(custom);
  }

  Manasat.SpiritualData = {
    getAll,
    getDailyWisdom,
    getRandom,
    addCustom,
    deleteCustom,
  };
})(window);
