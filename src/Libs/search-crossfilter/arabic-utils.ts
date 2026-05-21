/**
 * @file arabic-utils.ts
 * @description Production-grade Arabic text normalisation utilities.
 *
 * Unicode ranges used:
 *
 *   Harakaat (vowel diacritics):
 *     U+064B  ARABIC FATHATAN
 *     U+064C  ARABIC DAMMATAN
 *     U+064D  ARABIC KASRATAN
 *     U+064E  ARABIC FATHAH
 *     U+064F  ARABIC DAMMAH
 *     U+0650  ARABIC KASRAH
 *     U+0651  ARABIC SHADDA
 *     U+0652  ARABIC SUKUN
 *     U+0653  ARABIC MADDAH ABOVE
 *     U+0654  ARABIC HAMZA ABOVE
 *     U+0655  ARABIC HAMZA BELOW
 *     U+0670  ARABIC LETTER SUPERSCRIPT ALEF
 *
 *   Tatweel (kashida):
 *     U+0640  ARABIC TATWEEL
 *
 *   Alef variants:
 *     U+0622  ARABIC LETTER ALEF WITH MADDA ABOVE   (آ)
 *     U+0623  ARABIC LETTER ALEF WITH HAMZA ABOVE   (أ)
 *     U+0625  ARABIC LETTER ALEF WITH HAMZA BELOW   (إ)
 *     U+0671  ARABIC LETTER ALEF WASLA              (ٱ)
 *     U+0627  ARABIC LETTER ALEF                    (ا)
 *
 *   Ya variants:
 *     U+0649  ARABIC LETTER ALEF MAQSURA            (ى)
 *     U+064A  ARABIC LETTER YEH                     (ي)
 *
 *   Ta Marbuta:
 *     U+0629  ARABIC LETTER TEH MARBUTA             (ة)
 *     U+062A  ARABIC LETTER TEH                     (ت)
 *
 * Design decisions:
 * - `normaliseArabic` provides configurable normalisation so callers opt in to
 *   exactly the transformations they need rather than getting a one-size-fits-all
 *   lossy transform.
 * - `stripHarakaat` is kept separate from alef normalisation so search can
 *   independently control each dimension.
 * - All functions are pure (no side-effects) and O(n) in string length.
 */

// ─────────────────────────────────────────────────────────────────────────────
// 1. CHARACTER RANGES AS CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * RegExp matching every Arabic diacritic / harakaat codepoint.
 * The `g` flag is intentionally omitted here; callers use .replace() with a
 * fresh regex each call to avoid stateful lastIndex bugs.
 */
const HARAKAAT_REGEX = /[\u064B-\u065F\u0670]/g;

/** Tatweel (kashida) used for visual stretching of words. */
const TATWEEL_REGEX = /\u0640/g;

/** Alef variants that should all resolve to plain alef ا (U+0627). */
const ALEF_VARIANTS_REGEX = /[\u0622\u0623\u0625\u0671]/g;

/** Ya / alef-maqsura: normalise ى → ي */
const YA_VARIANTS_REGEX = /\u0649/g;

/** Ta marbuta: normalise ة → ت (used in some root-matching contexts) */
const TA_MARBUTA_REGEX = /\u0629/g;

// ─────────────────────────────────────────────────────────────────────────────
// 2. CORE UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns `true` if the string contains any Arabic harakaat codepoints.
 *
 * Use this to auto-detect whether the user typed a harakaat-qualified query
 * and therefore potentially wants harakaat-sensitive matching.
 *
 * @example
 * hasHarakaat('رَحْمَة') // true
 * hasHarakaat('رحمة')   // false
 */
export function hasHarakaat(text: string): boolean {
  return /[\u064B-\u065F\u0670]/.test(text);
}

/**
 * Removes all Arabic diacritics (harakaat) from `text`.
 *
 * Also removes the superscript alef (U+0670) which is technically a
 * diacritic used in Quranic orthography (e.g. in أَنَا˰).
 *
 * @example
 * stripHarakaat('رَحْمَةً') // 'رحمة'
 */
export function stripHarakaat(text: string): string {
  return text.replace(HARAKAAT_REGEX, '');
}

/**
 * Removes tatweel (kashida / U+0640) from `text`.
 *
 * Tatweel is a purely visual stretching character with no lexical meaning.
 * It must be stripped before any semantic comparison.
 */
export function stripTatweel(text: string): string {
  return text.replace(TATWEEL_REGEX, '');
}

/**
 * Normalises all alef variants (آ أ إ ٱ) to plain alef (ا).
 *
 * Rationale: many Quranic datasets use hamza-carrying or wasla alef forms
 * for precision; when the user types a plain ا they still expect matches.
 */
export function normaliseAlef(text: string): string {
  return text.replace(ALEF_VARIANTS_REGEX, '\u0627');
}

/**
 * Normalises alef-maqsura (ى) to ya (ي).
 *
 * In classical Arabic the distinction is significant, but for broad search
 * purposes (especially when users type on keyboards that conflate them)
 * this normalisation prevents missed matches.
 */
export function normaliseYa(text: string): string {
  return text.replace(YA_VARIANTS_REGEX, '\u064A');
}

/**
 * Normalises ta-marbuta (ة) to ta (ت).
 *
 * This is OPTIONAL and off by default in `normaliseArabic` because in Quranic
 * text the distinction carries meaning (e.g. رَحْمَة vs رَحْمَت).
 * Enable it only when you want pure root-level matching.
 */
export function normaliseTaMarbuta(text: string): string {
  return text.replace(TA_MARBUTA_REGEX, '\u062A');
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. COMPOSITE NORMALISATION
// ─────────────────────────────────────────────────────────────────────────────

export interface ArabicNormaliseOptions {
  /** Strip harakaat (diacritics). Default: true. */
  stripDiacritics?: boolean;

  /** Remove tatweel. Default: true. */
  stripTatweel?: boolean;

  /** Collapse alef variants to plain alef. Default: true. */
  normaliseAlef?: boolean;

  /** Collapse ى → ي. Default: true. */
  normaliseYa?: boolean;

  /**
   * Collapse ة → ت.
   * Default: false — too destructive for meaning-sensitive search.
   */
  normaliseTaMarbuta?: boolean;
}

const DEFAULT_NORMALISE_OPTIONS: Required<ArabicNormaliseOptions> = {
  stripDiacritics: true,
  stripTatweel: true,
  normaliseAlef: true,
  normaliseYa: true,
  normaliseTaMarbuta: false,
};

/**
 * Comprehensive Arabic normalisation pipeline.
 *
 * Apply transformations in a stable order so that later steps always operate
 * on cleaned text (e.g. harakaat must be stripped before alef comparisons
 * to avoid hamza-above diacritic interference).
 *
 * @example
 * normaliseArabic('آرَاءُ')
 * // With defaults → 'اراء'  (alef variant + harakaat stripped)
 */
export function normaliseArabic(
  text: string,
  options: ArabicNormaliseOptions = {}
): string {
  const opts = { ...DEFAULT_NORMALISE_OPTIONS, ...options };

  let result = text;

  // Order matters: strip diacritics first so subsequent replacements work
  // on consonant skeletons only.
  if (opts.stripDiacritics)     result = result.replace(HARAKAAT_REGEX, '');
  if (opts.stripTatweel)        result = result.replace(TATWEEL_REGEX, '');
  if (opts.normaliseAlef)       result = result.replace(ALEF_VARIANTS_REGEX, '\u0627');
  if (opts.normaliseYa)         result = result.replace(YA_VARIANTS_REGEX, '\u064A');
  if (opts.normaliseTaMarbuta)  result = result.replace(TA_MARBUTA_REGEX, '\u062A');

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. LANGUAGE DETECTION HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Heuristically detects whether the string is (predominantly) Arabic.
 *
 * Uses the Arabic Unicode block U+0600–U+06FF plus extended Arabic.
 * A string is considered Arabic if > 30% of its non-whitespace characters
 * fall in Arabic ranges — matching users who mix Arabic with Latin numerals.
 */
export function isArabicText(text: string): boolean {
  if (!text) return false;
  const chars = text.replace(/\s+/g, '');
  if (chars.length === 0) return false;
  const arabicCount = (chars.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) || []).length;
  return arabicCount / chars.length > 0.3;
}

/**
 * True if the string contains ANY Arabic characters (not necessarily mostly Arabic).
 * Used to decide whether harakaat stripping is relevant for a query.
 */
export function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. WHOLE-WORD BOUNDARY HELPER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns `true` if `needle` appears as a whole word inside `haystack`.
 *
 * For Arabic text, "word boundary" is defined as being surrounded by
 * whitespace or string start/end (Arabic has no \b-compatible word boundary
 * in the JS regex engine because Arabic letters are \w in some engines but
 * not reliably so across all environments).
 *
 * For Latin text, the standard \b word-boundary regex is used.
 *
 * @param haystack  The text to search within.
 * @param needle    The term to find as a whole word.
 * @param arabic    If true, use whitespace-based boundaries (Arabic-safe).
 */
export function isWholeWordMatch(
  haystack: string,
  needle: string,
  arabic: boolean = false
): boolean {
  if (!needle || !haystack) return false;

  const escapedNeedle = escapeRegex(needle);
  const pattern = arabic
    ? `(^|\\s)${escapedNeedle}(\\s|$)`
    : `\\b${escapedNeedle}\\b`;

  try {
    return new RegExp(pattern, 'u').test(haystack);
  } catch {
    return haystack.includes(needle);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. REGEX UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Escapes a string so it can be safely embedded in a RegExp.
 * Follows ECMAScript spec for special regex characters.
 */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Attempts to compile `pattern` as a RegExp with `flags`.
 *
 * Returns `null` if the pattern is invalid (instead of throwing), enabling
 * graceful degradation (fall back to a literal-string search).
 *
 * Catastrophic backtracking cannot be fully prevented in JS without running
 * the match in a Worker, but we mitigate the worst cases by:
 *  1. Refusing patterns longer than 500 characters.
 *  2. Detecting obvious ReDoS patterns like (a+)+ or (a*)*
 */
export function safeCompileRegex(
  pattern: string,
  flags: string = 'u'
): RegExp | null {
  if (!pattern) return null;
  if (pattern.length > 500) {
    console.warn('[ArabicUtils] Regex pattern exceeds 500 chars — rejected.');
    return null;
  }

  // Naïve ReDoS guard: reject nested quantifiers like (x+)+  (x*)* etc.
  if (/(\(.*?\+\)[\+\*]|\(.*?\*\)[\+\*])/.test(pattern)) {
    console.warn('[ArabicUtils] Potentially catastrophic regex pattern rejected:', pattern);
    return null;
  }

  try {
    return new RegExp(pattern, flags);
  } catch (e) {
    console.warn('[ArabicUtils] Invalid regex pattern:', pattern, e);
    return null;
  }
}

/**
 * Builds the correct regex flags string based on search options.
 *
 * The `u` flag is ALWAYS included so that Arabic Unicode codepoints are
 * handled correctly (e.g. surrogate-pair safety).
 *
 * `i` is only added for Latin/case-insensitive searches; Arabic has no case.
 */
export function buildRegexFlags(caseSensitive: boolean = false, multiline: boolean = false): string {
  let flags = 'u';
  if (!caseSensitive) flags += 'i';
  if (multiline)      flags += 'm';
  return flags;
}
