/**
 * @file search-crossfilter.spec.ts
 * @description Comprehensive test suite for the search-crossfilter library.
 *
 * Run with:  npx vitest  OR  npx jest  (both work; Vitest recommended for Vite projects,
 *            but Angular projects with Jest also supported — import paths are identical).
 *
 * Coverage targets:
 *  • Arabic normalisation utilities
 *  • SearchEngine match modes
 *  • CrossFilterEngine filter propagation
 *  • Cyclic relationship guard
 *  • FilterLevel expansion (WORD vs AYAH)
 *  • Analytics aggregation
 *  • Regex safety
 *  • Transaction batching
 */

import { describe, it, expect, beforeEach } from 'vitest';

import {
  normaliseArabic,
  stripHarakaat,
  hasHarakaat,
  isArabicText,
  isWholeWordMatch,
  safeCompileRegex,
  normaliseAlef,
  normaliseYa,
} from './arabic-utils';

import { SearchEngine } from './search-engine';
import { CrossFilterEngine } from './crossfilter-engine';
import { MatchMode, FilterLevel, SearchRequest } from './types';

// ─────────────────────────────────────────────────────────────────────────────
// 1. ARABIC UTILITY TESTS
// ─────────────────────────────────────────────────────────────────────────────

describe('Arabic Utilities', () => {

  describe('hasHarakaat', () => {
    it('returns true for text with fathah', () => expect(hasHarakaat('رَحْمَة')).toBe(true));
    it('returns true for text with shadda', () => expect(hasHarakaat('اللَّه')).toBe(true));
    it('returns false for bare consonants', () => expect(hasHarakaat('رحمة')).toBe(false));
    it('returns false for empty string', () => expect(hasHarakaat('')).toBe(false));
    it('returns false for Latin text', () => expect(hasHarakaat('hello')).toBe(false));
  });

  describe('stripHarakaat', () => {
    it('strips fathah, kasrah, dammah', () => expect(stripHarakaat('رَحِيمٌ')).toBe('رحيم'));
    it('strips shadda', () => expect(stripHarakaat('اللَّه')).toBe('الله'));
    it('strips sukun', () => expect(stripHarakaat('مِنْ')).toBe('من'));
    it('is a no-op for bare consonants', () => expect(stripHarakaat('كتاب')).toBe('كتاب'));
    it('does not alter Latin characters', () => expect(stripHarakaat('abc')).toBe('abc'));
  });

  describe('normaliseAlef', () => {
    it('normalises alef with hamza above (أ → ا)', () => expect(normaliseAlef('أرض')).toBe('ارض'));
    it('normalises alef with madda (آ → ا)', () => expect(normaliseAlef('آمن')).toBe('امن'));
    it('normalises alef with hamza below (إ → ا)', () => expect(normaliseAlef('إلى')).toBe('الى'));
    it('normalises alef wasla (ٱ → ا)', () => expect(normaliseAlef('ٱللَّه')).toBe('اللَّه'));
  });

  describe('normaliseYa', () => {
    it('normalises alef maqsura (ى → ي)', () => expect(normaliseYa('على')).toBe('علي'));
    it('does not touch regular yaa', () => expect(normaliseYa('يد')).toBe('يد'));
  });

  describe('normaliseArabic (composite)', () => {
    it('strips harakaat and normalises alef', () => {
      const result = normaliseArabic('آرَاءُ');
      expect(result).toBe('اراء');
    });
    it('handles superscript alef (U+0670)', () => {
      // مَا with superscript alef above alef
      const input = 'مَا\u0670';
      expect(normaliseArabic(input)).toBe('ما');
    });
    it('is idempotent for already normalised text', () => {
      const clean = 'كتاب';
      expect(normaliseArabic(clean)).toBe(clean);
    });
    it('respects stripDiacritics: false', () => {
      const result = normaliseArabic('رَحْمَة', { stripDiacritics: false });
      expect(result).toContain('\u064E'); // fathah preserved
    });
  });

  describe('isArabicText', () => {
    it('identifies pure Arabic', () => expect(isArabicText('بسم الله')).toBe(true));
    it('identifies mixed Arabic/numeral', () => expect(isArabicText('سورة 1')).toBe(true));
    it('rejects pure Latin', () => expect(isArabicText('hello world')).toBe(false));
    it('rejects empty string', () => expect(isArabicText('')).toBe(false));
  });

  describe('isWholeWordMatch', () => {
    it('matches a standalone Arabic word', () =>
      expect(isWholeWordMatch('بسم الله الرحمن', 'الله', true)).toBe(true));
    it('does not match a mid-word substring', () =>
      expect(isWholeWordMatch('الرحمن', 'حمن', true)).toBe(false));
    it('matches Latin whole word', () =>
      expect(isWholeWordMatch('the earth is wide', 'earth', false)).toBe(true));
    it('does not match Latin partial word', () =>
      expect(isWholeWordMatch('earthquake', 'earth', false)).toBe(false));
  });

  describe('safeCompileRegex', () => {
    it('compiles a valid regex', () => {
      const rx = safeCompileRegex('رحم.*');
      expect(rx).toBeInstanceOf(RegExp);
    });
    it('returns null for invalid regex', () => {
      expect(safeCompileRegex('[')).toBeNull();
    });
    it('returns null for oversized pattern', () => {
      expect(safeCompileRegex('a'.repeat(501))).toBeNull();
    });
    it('rejects catastrophic backtracking', () => {
      expect(safeCompileRegex('(a+)+')).toBeNull();
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. SEARCH ENGINE TESTS
// ─────────────────────────────────────────────────────────────────────────────

describe('SearchEngine', () => {
  const engine = new SearchEngine();

  const sampleWords = [
    { index: '1', word: 'رَحْمَة', lemma: 'رَحِمَ', translation: 'mercy', LEM: 'mercy' },
    { index: '2', word: 'أَرْض', lemma: 'أَرْض', translation: 'earth', LEM: 'earth' },
    { index: '3', word: 'سَمَاء', lemma: 'سَمَاء', translation: 'sky', LEM: 'sky' },
    { index: '4', word: 'مَاء', lemma: 'مَاء', translation: 'water', LEM: 'water' },
    { index: '5', word: 'نَار', lemma: 'نَار', translation: 'fire', LEM: 'fire' },
  ];

  const makeReq = (overrides: Partial<SearchRequest>): SearchRequest => ({
    query: '',
    targetFields: ['translation'],
    matchMode: MatchMode.CONTAINS,
    ...overrides,
  });

  it('CONTAINS: finds "earth" in translation', () => {
    const results = engine.search(sampleWords, makeReq({ query: 'earth' }));
    expect(results).toHaveLength(1);
    expect(results[0].record.index).toBe('2');
  });

  it('EXACT: matches full translation string', () => {
    const results = engine.search(sampleWords, makeReq({
      query: 'mercy', matchMode: MatchMode.EXACT,
    }));
    expect(results).toHaveLength(1);
    expect(results[0].record.index).toBe('1');
  });

  it('EXACT: does not match partial', () => {
    const results = engine.search(sampleWords, makeReq({
      query: 'ear', matchMode: MatchMode.EXACT,
    }));
    expect(results).toHaveLength(0);
  });

  it('STARTS_WITH: finds "mer" → mercy', () => {
    const results = engine.search(sampleWords, makeReq({
      query: 'mer', matchMode: MatchMode.STARTS_WITH,
    }));
    expect(results[0].record.index).toBe('1');
  });

  it('ENDS_WITH: finds "ter" → water', () => {
    const results = engine.search(sampleWords, makeReq({
      query: 'ter', matchMode: MatchMode.ENDS_WITH,
    }));
    expect(results[0].record.index).toBe('4');
  });

  it('REGEX: matches pattern "e.rth"', () => {
    const results = engine.search(sampleWords, makeReq({
      query: 'e.rth', matchMode: MatchMode.REGEX, useRegex: true,
    }));
    expect(results).toHaveLength(1);
    expect(results[0].record.index).toBe('2');
  });

  it('returns empty for empty query', () => {
    expect(engine.search(sampleWords, makeReq({ query: '' }))).toHaveLength(0);
  });

  it('ignoreHarakaat: Arabic harakaat-insensitive', () => {
    const results = engine.search(sampleWords, makeReq({
      query: 'رحمة',          // no harakaat
      targetFields: ['word'],
      matchMode: MatchMode.EXACT,
      ignoreHarakaat: true,
    }));
    expect(results).toHaveLength(1);
    expect(results[0].record.index).toBe('1');
  });

  it('harakaat-sensitive: mismatch when harakaat differ', () => {
    const results = engine.search(sampleWords, makeReq({
      query: 'رحمه',         // wrong letter at end
      targetFields: ['word'],
      matchMode: MatchMode.EXACT,
      ignoreHarakaat: true,
    }));
    expect(results).toHaveLength(0);
  });

  it('results sorted by descending score', () => {
    const data = [
      { index: 'a', translation: 'fire is hot' },
      { index: 'b', translation: 'fire' },
    ];
    const results = engine.search(data, makeReq({ query: 'fire' }));
    // 'fire' (exact) should score higher than 'fire is hot' (contains)
    expect(results[0].record.index).toBe('b');
  });

  it('WHOLE_WORD: Latin word boundary', () => {
    const data = [
      { index: '1', translation: 'earthquake' },
      { index: '2', translation: 'the earth shook' },
    ];
    const results = engine.search(data, makeReq({
      query: 'earth', matchMode: MatchMode.WHOLE_WORD,
    }));
    expect(results).toHaveLength(1);
    expect(results[0].record.index).toBe('2');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. CROSSFILTER ENGINE TESTS
// ─────────────────────────────────────────────────────────────────────────────

describe('CrossFilterEngine', () => {

  // ── Test data representing a tiny Quran slice
  const juz = [{ index: '1', name: 'Alif Lam Mim' }, { index: '2', name: 'Sayaqul' }];
  const surah = [{ index: '1', name: 'Al-Fatiha', revelation_place: 'Makkah' },
  { index: '2', name: 'Al-Baqarah', revelation_place: 'Madinah' }];
  const ayah = [
    { index: '1:1', surah: '1', juz: '1', surah_index: '1' },
    { index: '1:2', surah: '1', juz: '1', surah_index: '2' },
    { index: '2:1', surah: '2', juz: '1', surah_index: '1' },
    { index: '2:255', surah: '2', juz: '2', surah_index: '255' },
  ];
  const words = [
    { index: '1', ayah_id: '1:1', surah: '1', juz: '1', word: 'بِسْمِ', lemma: 'اسم', translation: 'In (the) name' },
    { index: '2', ayah_id: '1:1', surah: '1', juz: '1', word: 'اللَّهِ', lemma: 'الله', translation: 'of Allah' },
    { index: '3', ayah_id: '1:2', surah: '1', juz: '1', word: 'الْحَمْدُ', lemma: 'حمد', translation: 'All praise' },
    { index: '4', ayah_id: '2:1', surah: '2', juz: '1', word: 'الم', lemma: 'الم', translation: 'Alif Lam Mim' },
    { index: '5', ayah_id: '2:255', surah: '2', juz: '2', word: 'اللَّهُ', lemma: 'الله', translation: 'Allah' },
  ];

  function buildEngine(): CrossFilterEngine {
    const cf = new CrossFilterEngine();
    cf.analyticsDebounceMs = 0; // disable debounce in tests
    cf.registerTable('juz', juz);
    cf.registerTable('surah', surah);
    cf.registerTable('ayah', ayah);
    cf.registerTable('words', words);

    cf.addRelationship({ sourceTable: 'words', sourceKey: 'ayah_id', targetTable: 'ayah', targetKey: 'index', bidirectional: true });
    cf.addRelationship({ sourceTable: 'words', sourceKey: 'surah', targetTable: 'surah', targetKey: 'index', bidirectional: true });
    cf.addRelationship({ sourceTable: 'words', sourceKey: 'juz', targetTable: 'juz', targetKey: 'index', bidirectional: true });
    cf.addRelationship({ sourceTable: 'ayah', sourceKey: 'surah', targetTable: 'surah', targetKey: 'index', bidirectional: true });

    return cf;
  }

  it('registerTable: stores full data', () => {
    const cf = buildEngine();
    expect(cf.getFullData('words')).toHaveLength(5);
  });

  it('getFilteredData: returns all rows when no filter', () => {
    const cf = buildEngine();
    expect(cf.getFilteredData('words')).toHaveLength(5);
  });

  it('addFilter eq: filters primary table', () => {
    const cf = buildEngine();
    cf.addFilter('words', { column: 'surah', operator: 'eq', value: '1' });
    expect(cf.getFilteredData('words')).toHaveLength(3);
  });

  it('clearFilters: restores full data', () => {
    const cf = buildEngine();
    cf.addFilter('words', { column: 'surah', operator: 'eq', value: '1' });
    cf.clearFilters('words');
    expect(cf.getFilteredData('words')).toHaveLength(5);
  });

  // ── PROPAGATION TESTS

  it('propagation DOWN: filter surah → fewer words', () => {
    const cf = buildEngine();
    cf.addFilter('surah', { column: 'index', operator: 'eq', value: '1' });
    // All words in surah 1 = indices 1,2,3
    expect(cf.getFilteredData('words')).toHaveLength(3);
  });

  it('propagation UP: filter word juz:2 → surah has surah 2 only', () => {
    const cf = buildEngine();
    cf.addFilter('words', { column: 'juz', operator: 'eq', value: '2' });
    // Only word 5 (juz 2) → surah should filter to '2'
    const surahs = cf.getFilteredData('surah');
    expect(surahs).toHaveLength(1);
    expect((surahs[0] as any).index).toBe('2');
  });

  it('propagation: filter juz propagates down to words', () => {
    const cf = buildEngine();
    cf.addFilter('juz', { column: 'index', operator: 'eq', value: '2' });
    // Only word index 5 is in juz 2
    const filtered = cf.getFilteredData('words');
    expect(filtered).toHaveLength(1);
    expect((filtered[0] as any).index).toBe('5');
  });

  // ── CYCLIC RELATIONSHIP GUARD

  it('handles cyclic relationships without infinite loop', () => {
    const cf = new CrossFilterEngine();
    cf.registerTable('A', [{ id: '1', b_id: 'x' }, { id: '2', b_id: 'y' }]);
    cf.registerTable('B', [{ id: 'x', a_id: '1' }, { id: 'y', a_id: '2' }]);
    cf.addRelationship({ sourceTable: 'A', sourceKey: 'b_id', targetTable: 'B', targetKey: 'id', bidirectional: true });

    // Should not throw or hang
    expect(() => cf.addFilter('A', { column: 'id', operator: 'eq', value: '1' })).not.toThrow();
    expect(cf.getFilteredData('B')).toHaveLength(1);
  });

  // ── ANALYTICS

  it('countBy: counts words per surah', () => {
    const cf = buildEngine();
    const counts = cf.countBy('words', 'surah');
    const surah1 = counts.find((c: any) => c.surah === '1');
    expect(surah1?.count).toBe(3);
  });

  it('countBy ignoreOwnFilter: shows own column unfiltered for chart', () => {
    const cf = buildEngine();
    cf.addFilter('words', { column: 'surah', operator: 'eq', value: '1' });
    // Without ignoreOwnFilter: only surah '1' visible
    const withFilter = cf.countBy('words', 'surah', false);
    expect(withFilter).toHaveLength(1);
    // With ignoreOwnFilter: both surahs visible for the chart
    const withIgnore = cf.countBy('words', 'surah', true);
    expect(withIgnore.length).toBeGreaterThan(1);
  });

  // ── TRANSACTIONS

  it('transaction: batches multiple mutations into one propagation', () => {
    const cf = buildEngine();
    let eventCount = 0;
    cf.on('transactionCommitted', () => eventCount++);

    cf.beginTransaction();
    cf.addFilter('words', { column: 'surah', operator: 'eq', value: '1' });
    cf.addFilter('words', { column: 'juz', operator: 'eq', value: '1' });
    cf.commitTransaction();

    expect(eventCount).toBe(1); // single event, not two
    expect(cf.getFilteredData('words')).toHaveLength(3);
  });

  it('transaction rollback: no mutations applied', () => {
    const cf = buildEngine();
    cf.beginTransaction();
    cf.addFilter('words', { column: 'surah', operator: 'eq', value: '1' });
    cf.rollbackTransaction();

    expect(cf.getFilteredData('words')).toHaveLength(5); // unchanged
  });

  // ── OPERATOR TESTS

  it('operator IN: filters by array of values', () => {
    const cf = buildEngine();
    cf.addFilter('words', { column: 'surah', operator: 'in', value: ['1', '2'] });
    expect(cf.getFilteredData('words')).toHaveLength(5);
  });

  it('operator NIN: excludes values', () => {
    const cf = buildEngine();
    cf.addFilter('words', { column: 'surah', operator: 'nin', value: ['2'] });
    expect(cf.getFilteredData('words')).toHaveLength(3);
  });

  it('operator CONTAINS: partial string match', () => {
    const cf = buildEngine();
    cf.addFilter('words', { column: 'translation', operator: 'contains', value: 'Allah' });
    expect(cf.getFilteredData('words')).toHaveLength(2);
  });

  // ── THROWS

  it('throws on unregistered table access', () => {
    const cf = new CrossFilterEngine();
    expect(() => cf.getFilteredData('nonexistent')).toThrow();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. FILTER LEVEL TESTS (WORD vs AYAH expansion)
// ─────────────────────────────────────────────────────────────────────────────

describe('FilterLevel expansion (word vs ayah boundary)', () => {
  /**
   * Scenario from the spec:
   * Search "allah" in translation field.
   * Words 2 and 5 match ("of Allah", "Allah").
   *
   * WORD level  → 2 words survive.
   * AYAH level  → ayahs 1:1 (contains word 2) and 2:255 (contains word 5) survive.
   *               All words in those ayahs remain visible: words 1, 2, 5 → 3 words.
   */
  const words = [
    { index: '1', ayah_id: '1:1', surah: '1', juz: '1', word: 'بِسْمِ', translation: 'In (the) name' },
    { index: '2', ayah_id: '1:1', surah: '1', juz: '1', word: 'اللَّهِ', translation: 'of Allah' },
    { index: '3', ayah_id: '1:2', surah: '1', juz: '1', word: 'الْحَمْدُ', translation: 'All praise' },
    { index: '5', ayah_id: '2:255', surah: '2', juz: '2', word: 'اللَّهُ', translation: 'Allah' },
  ];
  const searchEngine = new SearchEngine();

  const req = (level: FilterLevel): SearchRequest => ({
    query: 'Allah', targetFields: ['translation'], matchMode: MatchMode.CONTAINS,
    targetFilterLevel: level, ignoreHarakaat: true, caseSensitive: false,
  });

  it('WORD level: only matched words survive', () => {
    const matches = searchEngine.search(words, req(FilterLevel.WORD));
    expect(matches).toHaveLength(2);
    const indices = matches.map(m => m.record.index).sort();
    expect(indices).toEqual(['2', '5']);
  });

  it('AYAH level: matched ayahs → all their words survive (larger set)', () => {
    // Simulate what AdvancedRelationalSearchService does for AYAH level:
    // collect matched ayah_ids, then expand to all words in those ayahs.
    const matches = searchEngine.search(words, req(FilterLevel.AYAH));
    // matches: words 2 and 5
    const matchedAyahIds = new Set(matches.map(m => (m.record as any).ayah_id));
    const survivors = words.filter(w => matchedAyahIds.has(w.ayah_id));
    // Word 1 is in ayah 1:1 (same as word 2), so it survives at AYAH level
    expect(survivors).toHaveLength(3);
    expect(survivors.map(w => w.index).sort()).toEqual(['1', '2', '5']);
  });

  it('AYAH result set is a superset of WORD result set', () => {
    const wordMatches = searchEngine.search(words, req(FilterLevel.WORD)).map(m => m.record.index);

    const ayahMatches = searchEngine.search(words, req(FilterLevel.AYAH));
    const matchedAyahIds = new Set(ayahMatches.map(m => (m.record as any).ayah_id));
    const ayahSurvivors = words.filter(w => matchedAyahIds.has(w.ayah_id)).map(w => w.index);

    // Every WORD-level result must appear in AYAH-level results
    expect(wordMatches.every(i => ayahSurvivors.includes(i))).toBe(true);
    // AYAH set is larger or equal
    expect(ayahSurvivors.length).toBeGreaterThanOrEqual(wordMatches.length);
  });
});
