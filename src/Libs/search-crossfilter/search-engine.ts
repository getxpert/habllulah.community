/**
 * @file search-engine.ts
 * @description Advanced multilingual search engine supporting Arabic harakaat-aware
 * matching, English regex search, and multiple match modes.
 *
 * Architecture decisions:
 *
 * - The engine is a pure stateless class — no internal state, only methods.
 *   State (filters, tables) lives in CrossFilterEngine.  This makes the search
 *   engine trivially testable in isolation.
 *
 * - Arabic fields are detected at query time via `isArabicText` so the caller
 *   does not need to tag fields with a language; the engine auto-selects the
 *   correct normalisation path per field.
 *
 * - Normalisation is applied symmetrically to BOTH the query and the field
 *   value before comparison so that e.g. stripping harakaat from the query
 *   correctly matches against harakaat-stripped dataset values.
 *
 * - Scoring is intentionally simple (1 = exact, 0.9 = whole-word / starts-with,
 *   0.7 = contains) because the primary consumer is a filter list, not a
 *   relevance-ranked search result page.  Elevate to TF-IDF or BM25 if needed.
 */

import {
  MatchMode,
  SearchField,
  SearchRequest,
  SearchResult,
} from './types';

import {
  normaliseArabic,
  isArabicText,
  isWholeWordMatch,
  escapeRegex,
  safeCompileRegex,
  buildRegexFlags,
  stripHarakaat,
} from './arabic-utils';

// ─────────────────────────────────────────────────────────────────────────────
// 1. INTERNAL HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalises a field value or query string according to the search request options.
 *
 * For Arabic text: applies harakaat stripping + full normalisation.
 * For Latin text:  applies lowercase when case-insensitive mode is on.
 */
function normaliseValue(
  value: string,
  isArabic: boolean,
  req: SearchRequest
): string {
  if (!value) return '';
  if (isArabic) {
    const base = req.ignoreHarakaat !== false
      ? normaliseArabic(value)          // strip diacritics + alef/ya variants
      : normaliseArabic(value, { stripDiacritics: false }); // keep diacritics
    return base;
  }
  // Latin path
  return req.caseSensitive ? value : value.toLowerCase();
}

/**
 * Normalises the search query once for each "language path"
 * (Arabic vs Latin) to avoid recomputing per row.
 */
interface NormalisedQuery {
  arabicQuery: string;
  latinQuery: string;
  compiledRegex: RegExp | null;
}

function buildNormalisedQuery(req: SearchRequest): NormalisedQuery {
  const { query, useRegex, caseSensitive, ignoreHarakaat } = req;

  // Arabic normalisation of the query itself
  const arabicQuery = ignoreHarakaat !== false
    ? normaliseArabic(query)
    : normaliseArabic(query, { stripDiacritics: false });

  // Latin normalisation
  const latinQuery = caseSensitive ? query : query.toLowerCase();

  // Regex compilation — only compiled once, reused per row
  let compiledRegex: RegExp | null = null;
  if (useRegex || req.matchMode === MatchMode.REGEX) {
    const flags = buildRegexFlags(caseSensitive ?? false);
    compiledRegex = safeCompileRegex(query, flags);
  }

  return { arabicQuery, latinQuery, compiledRegex };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. MATCH EVALUATORS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Evaluates whether `normValue` matches `normQuery` under `mode`.
 *
 * Returns a score in [0, 1] or 0 if no match.
 *
 * `isArabic`    indicates whether the field content is Arabic (for whole-word).
 * `rawValue`    is the original (un-normalised) value, used only for regex.
 * `compiledRx`  pre-compiled regex, used only in REGEX mode.
 */
function evaluateMatch(
  normValue: string,
  normQuery: string,
  mode: MatchMode,
  isArabic: boolean,
  rawValue: string,
  compiledRx: RegExp | null
): number {
  if (!normValue) return 0;

  // An exact match is always the most relevant result, whatever the mode
  // (regex excepted, where the query is a pattern rather than a value).
  if (mode !== MatchMode.REGEX && normValue === normQuery) return 1;

  switch (mode) {
    case MatchMode.EXACT:
      return normValue === normQuery ? 1 : 0;

    case MatchMode.STRICT:
      // Like EXACT but also trims whitespace from both sides before comparing.
      // Useful when CSV data has trailing spaces.
      return normValue.trim() === normQuery.trim() ? 1 : 0;

    case MatchMode.CONTAINS:
      return normValue.includes(normQuery) ? 0.7 : 0;

    case MatchMode.STARTS_WITH:
      return normValue.startsWith(normQuery) ? 0.9 : 0;

    case MatchMode.ENDS_WITH:
      return normValue.endsWith(normQuery) ? 0.9 : 0;

    case MatchMode.WHOLE_WORD:
      return isWholeWordMatch(normValue, normQuery, isArabic) ? 0.95 : 0;

    case MatchMode.REGEX:
      if (!compiledRx) return 0; // invalid regex — degrade gracefully
      // Test against rawValue so unicode escapes work correctly in the regex.
      return compiledRx.test(rawValue) ? 0.8 : 0;

    default:
      return 0;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. MAIN ENGINE CLASS
// ─────────────────────────────────────────────────────────────────────────────

export class SearchEngine {

  /**
   * Searches `records` according to `req` and returns matching results
   * sorted by descending score.
   *
   * Complexity: O(R × F) where R = records.length, F = targetFields.length.
   * For 80 000 words × 3 fields = 240 000 comparisons; each is O(n) in
   * string length.  In practice < 50 ms on V8 for typical Arabic word lengths.
   *
   * @param records     The full data array (typically WordCsvRow[]).
   * @param req         The search request.
   */
  public search<T extends Record<string, any>>(
    records: T[],
    req: SearchRequest
  ): SearchResult<T>[] {
    const { targetFields } = req;

    if (!req.query || !req.query.trim()) return [];
    if (!targetFields || targetFields.length === 0) return [];

    const mode      = req.matchMode ?? MatchMode.CONTAINS;
    const normQuery = buildNormalisedQuery(req);

    const results: SearchResult<T>[] = [];

    for (const record of records) {
      let bestScore = 0;
      let bestField: SearchField = targetFields[0];
      let bestValue = '';

      for (const field of targetFields) {
        const rawValue = String(record[field] ?? '');
        if (!rawValue) continue;

        const isArabic    = isArabicText(rawValue);
        const queryForField = isArabic ? normQuery.arabicQuery : normQuery.latinQuery;
        const normValue   = normaliseValue(rawValue, isArabic, req);

        const score = evaluateMatch(
          normValue,
          queryForField,
          mode,
          isArabic,
          rawValue,
          normQuery.compiledRegex
        );

        if (score > bestScore) {
          bestScore = score;
          bestField = field;
          bestValue = rawValue;
        }
      }

      if (bestScore > 0) {
        results.push({
          record,
          matchedField: bestField,
          matchedValue: bestValue,
          score: bestScore,
        });
      }
    }

    // Sort descending by score for relevance ordering
    results.sort((a, b) => b.score - a.score);
    return results;
  }

  /**
   * Quick filter variant: returns only the matching records (no score metadata).
   *
   * Used internally by the crossfilter engine for propagation-mode searches
   * where the score is irrelevant and allocation must be minimised.
   */
  public filter<T extends Record<string, any>>(
    records: T[],
    req: SearchRequest
  ): T[] {
    if (!req.query || !req.query.trim()) return records;

    const { targetFields } = req;
    if (!targetFields || targetFields.length === 0) return records;

    const mode      = req.matchMode ?? MatchMode.CONTAINS;
    const normQuery = buildNormalisedQuery(req);

    return records.filter(record => {
      for (const field of targetFields) {
        const rawValue = String(record[field] ?? '');
        if (!rawValue) continue;

        const isArabic      = isArabicText(rawValue);
        const queryForField = isArabic ? normQuery.arabicQuery : normQuery.latinQuery;
        const normValue     = normaliseValue(rawValue, isArabic, req);

        const score = evaluateMatch(
          normValue,
          queryForField,
          mode,
          isArabic,
          rawValue,
          normQuery.compiledRegex
        );

        if (score > 0) return true;
      }
      return false;
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // UTILITY: Build a FilterDefinition-compatible predicate for inline use
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Returns a predicate function equivalent to the search request that can
   * be used directly in Array.filter() calls without the SearchEngine overhead.
   *
   * Useful for caching a compiled search for repeated application.
   */
  public buildPredicate<T extends Record<string, any>>(
    req: SearchRequest
  ): (record: T) => boolean {
    const { targetFields } = req;
    const mode      = req.matchMode ?? MatchMode.CONTAINS;
    const normQuery = buildNormalisedQuery(req);

    return (record: T): boolean => {
      for (const field of targetFields) {
        const rawValue = String(record[field] ?? '');
        if (!rawValue) continue;

        const isArabic      = isArabicText(rawValue);
        const queryForField = isArabic ? normQuery.arabicQuery : normQuery.latinQuery;
        const normValue     = normaliseValue(rawValue, isArabic, req);

        const score = evaluateMatch(
          normValue,
          queryForField,
          mode,
          isArabic,
          rawValue,
          normQuery.compiledRegex
        );

        if (score > 0) return true;
      }
      return false;
    };
  }
}
