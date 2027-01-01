/**
 * hashtags.js — محرك الهاشتاجات الذكي الداعم للمسافات + إدارة الهاشتاجات (إضافة / تعديل / حذف)
 */
(function (global) {
  'use strict';

  const Manasat = (global.Manasat = global.Manasat || {});
  const { STORAGE_KEYS, SUGGESTED_HASHTAGS } = Manasat.Config;

  function normalizeArabic(text) {
    return String(text || '')
      .trim()
      .replace(/^#+/, '')
      .replace(/\s+/g, ' ')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .toLowerCase();
  }

  function cleanTagLabel(raw) {
    return String(raw || '')
      .trim()
      .replace(/^#+/, '')
      .replace(/^\[|\]$/g, '')
      .replace(/\s+/g, ' ')
      .slice(0, 42);
  }

  function loadList(key) {
    try {
      const raw = global.localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveList(key, list) {
    try {
      global.localStorage.setItem(key, JSON.stringify(list));
    } catch (_) {}
  }

  function getCustomPresets() {
    return loadList(STORAGE_KEYS.CUSTOM_HASHTAGS);
  }

  function getHiddenPresets() {
    return loadList(STORAGE_KEYS.HIDDEN_HASHTAGS);
  }

  function extractFromText(text) {
    const found = [];
    const str = String(text || '');
    const bracketRegex = /#\[([^\]]+)\]/g;
    let m;
    while ((m = bracketRegex.exec(str)) !== null) {
      const cleaned = cleanTagLabel(m[1]);
      if (cleaned) found.push(cleaned);
    }

    const stripped = str.replace(bracketRegex, ' ');
    const simpleRegex = /#([\u0600-\u06FF\w_]+)/g;
    while ((m = simpleRegex.exec(stripped)) !== null) {
      const cleaned = cleanTagLabel(m[1].replace(/_/g, ' '));
      if (cleaned) found.push(cleaned);
    }

    return deduplicateTags(found);
  }

  function deduplicateTags(tags) {
    const seen = new Set();
    const out = [];
    (tags || []).forEach((t) => {
      const label = cleanTagLabel(t);
      if (!label) return;
      const key = normalizeArabic(label);
      if (!seen.has(key)) {
        seen.add(key);
        out.push(label);
      }
    });
    return out;
  }

  function getTagStats(entries) {
    const map = new Map();
    (entries || []).forEach((entry) => {
      (entry.hashtags || []).forEach((tag) => {
        const label = cleanTagLabel(tag);
        if (!label) return;
        const key = normalizeArabic(label);
        if (!map.has(key)) {
          map.set(key, { key, label, count: 0 });
        }
        map.get(key).count += 1;
      });
    });

    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'));
  }

  /**
   * جميع الهاشتاجات القابلة للإدارة (المستخدمة في السجلات + المحفوظة + الافتراضية غير المحذوفة)
   */
  function getManagedTags(entries) {
    const hiddenKeys = new Set(getHiddenPresets().map(normalizeArabic));
    const customList = getCustomPresets();
    const map = new Map();

    // 1. الهاشتاجات الموجودة في السجلات
    getTagStats(entries).forEach((s) => {
      map.set(s.key, { key: s.key, label: s.label, count: s.count, source: 'used' });
    });

    // 2. الهاشتاجات المضافة يدوياً في الإدارة
    customList.forEach((raw) => {
      const label = cleanTagLabel(raw);
      const key = normalizeArabic(label);
      if (!label) return;
      if (!map.has(key)) {
        map.set(key, { key, label, count: 0, source: 'custom' });
      }
    });

    // 3. الهاشتاجات الافتراضية (إن لم يحذفها المستخدم)
    (SUGGESTED_HASHTAGS || []).forEach((preset) => {
      const key = normalizeArabic(preset);
      if (hiddenKeys.has(key)) return;
      if (!map.has(key)) {
        map.set(key, { key, label: preset, count: 0, source: 'preset' });
      }
    });

    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'));
  }

  function addManagedTag(rawLabel) {
    const label = cleanTagLabel(rawLabel);
    if (!label) throw new Error('يرجى كتابة اسم الهاشتاج أولاً.');
    const key = normalizeArabic(label);

    // إزالة من قائمة المحذوفات إن وُجد
    const hidden = getHiddenPresets().filter((h) => normalizeArabic(h) !== key);
    saveList(STORAGE_KEYS.HIDDEN_HASHTAGS, hidden);

    const custom = getCustomPresets();
    if (!custom.some((c) => normalizeArabic(c) === key)) {
      custom.unshift(label);
      saveList(STORAGE_KEYS.CUSTOM_HASHTAGS, custom);
    }
    return label;
  }

  async function renameManagedTag(oldLabel, newLabel) {
    const cleanNew = cleanTagLabel(newLabel);
    if (!cleanNew) throw new Error('يرجى كتابة الاسم الجديد للهاشتاج.');
    const oldKey = normalizeArabic(oldLabel);
    const newKey = normalizeArabic(cleanNew);

    // تحديث القوائم المحفوظة والمخفية
    const custom = getCustomPresets().filter((c) => normalizeArabic(c) !== oldKey);
    if (!custom.some((c) => normalizeArabic(c) === newKey)) {
      custom.unshift(cleanNew);
    }
    saveList(STORAGE_KEYS.CUSTOM_HASHTAGS, custom);

    // إن كان القديم افتراضياً نخفيه حتى لا يعود للظهور
    if ((SUGGESTED_HASHTAGS || []).some((p) => normalizeArabic(p) === oldKey) && oldKey !== newKey) {
      const hidden = getHiddenPresets();
      if (!hidden.some((h) => normalizeArabic(h) === oldKey)) {
        hidden.push(oldLabel);
        saveList(STORAGE_KEYS.HIDDEN_HASHTAGS, hidden);
      }
    }

    const affected = await Manasat.Storage.renameHashtagAcrossEntries(oldLabel, cleanNew);
    return { newLabel: cleanNew, affected };
  }

  async function deleteManagedTag(tagLabel) {
    const key = normalizeArabic(tagLabel);
    if (!key) return { affected: 0 };

    // إزالة من المخصصة
    const custom = getCustomPresets().filter((c) => normalizeArabic(c) !== key);
    saveList(STORAGE_KEYS.CUSTOM_HASHTAGS, custom);

    // إخفاء إن كان ضمن المقترحات الافتراضية
    if ((SUGGESTED_HASHTAGS || []).some((p) => normalizeArabic(p) === key)) {
      const hidden = getHiddenPresets();
      if (!hidden.some((h) => normalizeArabic(h) === key)) {
        hidden.push(tagLabel);
        saveList(STORAGE_KEYS.HIDDEN_HASHTAGS, hidden);
      }
    }

    // حذف من جميع السجلات
    const affected = await Manasat.Storage.deleteHashtagAcrossEntries(tagLabel);
    return { affected };
  }

  function getSuggestions(query, entries, excludeTags = []) {
    const normQuery = normalizeArabic(query);
    const excludeKeys = new Set((excludeTags || []).map(normalizeArabic));
    const managed = getManagedTags(entries);

    return managed
      .filter((item) => !excludeKeys.has(item.key) && (!normQuery || item.key.includes(normQuery)))
      .slice(0, 8)
      .map((m) => m.label);
  }

  function matchesTagFilter(entry, activeTag) {
    if (!activeTag) return true;
    const target = normalizeArabic(activeTag);
    return (entry.hashtags || []).some((t) => normalizeArabic(t) === target);
  }

  Manasat.Hashtags = {
    normalizeArabic,
    cleanTagLabel,
    extractFromText,
    deduplicateTags,
    getTagStats,
    getManagedTags,
    addManagedTag,
    renameManagedTag,
    deleteManagedTag,
    getSuggestions,
    matchesTagFilter,
  };
})(window);
