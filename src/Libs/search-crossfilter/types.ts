/**
 * @file types.ts
 * @description Core type definitions for the AdvancedRelationalSearchEngine.
 *
 * Design decisions:
 * - All table names are open `string` (not a union enum) so the engine remains
 *   fully generic and is not coupled to any Quran-specific schema.
 * - `FilterLevel` controls the semantic boundary of a search-driven filter:
 *   WORD keeps only matching words; AYAH expands to whole ayahs that contain a match.
 * - `MatchMode` covers every realistic text-matching need without overlapping semantics.
 * - Relationships are directional but carry a `bidirectional` flag; the engine
 *   internalises the reverse edge so callers only declare a relationship once.
 */

// ─────────────────────────────────────────────────────────────────────────────
// 1. TABLE REGISTRY
// ─────────────────────────────────────────────────────────────────────────────

/** Opaque string alias for a registered table name. */
export type TableName = string;

/**
 * Internal representation of a registered table.
 *
 * `indexes` maps  column → value → rows  for O(1) look-ups during propagation.
 * They are built lazily the first time a column is referenced as a join key.
 */
export interface FilterableTable<T = Record<string, any>> {
  /** The complete, immutable dataset as originally loaded. */
  fullData: T[];

  /**
   * The dataset restricted ONLY by propagation constraints from other tables.
   * This does NOT include the table's own active filters.
   * Used as the clean baseline for applying 'ignoreFilterColumn'.
   */
  propagatedData: T[];

  /** The currently visible subset after ALL active filters and propagation constraints are applied. */
  filteredData: T[];

  /** All filter definitions currently active for this table. */
  activeFilters: FilterDefinition[];

  /**
   * Pre-built inverted indexes: column → (value → rows[]).
   * Populated lazily when a column is first used as a relationship key.
   */
  indexes: Map<string, Map<any, T[]>>;
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. RELATIONSHIPS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Declares a foreign-key relationship between two tables.
 *
 * Example — words.ayah_id → ayah.index:
 * ```ts
 * { sourceTable: 'words', sourceKey: 'ayah_id',
 *   targetTable: 'ayah',  targetKey: 'index', bidirectional: true }
 * ```
 */
export interface TableRelationship {
  sourceTable: TableName;
  sourceKey: string;
  targetTable: TableName;
  targetKey: string;

  /**
   * When true the engine registers BOTH directions automatically.
   * Default: true.  Set to false only for strictly one-directional propagation.
   */
  bidirectional?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. FILTER DEFINITIONS
// ─────────────────────────────────────────────────────────────────────────────

/** All comparison operators supported by the engine's filter evaluator. */
export type FilterOperator =
  | 'eq'          // strict equals  (==)
  | 'ne'          // not equals      (!=)
  | 'in'          // value is in an array
  | 'nin'         // value is NOT in an array
  | 'gt'          // numeric greater-than
  | 'gte'         // numeric greater-than-or-equal
  | 'lt'          // numeric less-than
  | 'lte'         // numeric less-than-or-equal
  | 'contains'    // substring match
  | 'startsWith'  // string prefix match
  | 'endsWith'    // string suffix match
  | 'regex'       // compiled RegExp match (supports Arabic unicode)
  | 'set';        // value is a member of a Set<any> (fast O(1) membership)

/**
 * A single filter predicate for one column.
 *
 * The `set` operator exists to support propagation efficiently:
 * rather than building an `in` array of thousands of IDs, the engine
 * passes a Set and resolves membership in O(1) per row.
 */
export interface FilterDefinition {
  column: string;
  operator: FilterOperator;
  value: any;

  /** For AND/OR grouping within the same table. Default: 'AND'. */
  logic?: 'AND' | 'OR';

  /** Human-readable label used by the UI chip/badge layer. */
  label?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. SEARCH TYPES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The fields of WordCsvRow that are searchable.
 * String literals so callers get IDE autocomplete AND generics work.
 */
export type SearchField =
  | 'word'
  | 'lemma'
  | 'root_letters'
  | 'phonetic'
  | 'LEM'
  | 'translation'
  | string; // allow extension for generic datasets

/**
 * How to match the search query against a field value.
 *
 * EXACT        — character-for-character identity (after optional normalisation).
 * STRICT       — like EXACT but requires the field itself to be the full token (no trimming).
 * CONTAINS     — query appears anywhere in the field value.
 * STARTS_WITH  — field value starts with query.
 * ENDS_WITH    — field value ends with query.
 * WHOLE_WORD   — query appears as a whole word (bounded by whitespace or string edges).
 * REGEX        — interpret the query string as a JS RegExp.
 */
export enum MatchMode {
  EXACT      = 'EXACT',
  STRICT     = 'STRICT',
  CONTAINS   = 'CONTAINS',
  STARTS_WITH = 'STARTS_WITH',
  ENDS_WITH  = 'ENDS_WITH',
  WHOLE_WORD = 'WHOLE_WORD',
  REGEX      = 'REGEX'
}

/**
 * When a search produces matches, `FilterLevel` determines the propagation
 * boundary — i.e. which records are kept in *other* tables.
 *
 * WORD  → only the matched words survive.  The Ayah/Surah/Juz lists narrow to
 *         those that contain at least one matched word.
 *
 * AYAH  → every Ayah that contains at least one matched word survives in full.
 *         ALL words inside those Ayahs remain visible (not just the matched ones).
 *         This is the "ayah-level search" behaviour.
 *
 * SURAH / JUZ → analogous expansions at the respective hierarchy level.
 */
export enum FilterLevel {
  WORD  = 'WORD',
  AYAH  = 'AYAH',
  SURAH = 'SURAH',
  JUZ   = 'JUZ'
}

/**
 * The complete search request submitted to the engine.
 */
export interface SearchRequest {
  /** The raw query string (Arabic or English, with or without harakaat). */
  query: string;

  /** Which fields to search.  Must be non-empty. */
  targetFields: SearchField[];

  /**
   * How to match the query.
   * Default: MatchMode.CONTAINS
   */
  matchMode?: MatchMode;

  /**
   * If true, `query` is compiled as a RegExp and `matchMode` is ignored.
   * The regex flags will be set based on `caseSensitive` / Arabic unicode.
   */
  useRegex?: boolean;

  /**
   * For Arabic fields: strip harakaat (diacritics) before comparison.
   * Also strips from the query if the query itself contains harakaat.
   * Default: true (i.e. search is harakaat-insensitive by default).
   */
  ignoreHarakaat?: boolean;

  /**
   * Case sensitivity for English fields.
   * Arabic comparison is never case-sensitive (Arabic has no case).
   * Default: false (case-insensitive).
   */
  caseSensitive?: boolean;

  /**
   * When true, the matched results are propagated as relational filters.
   * Set to false to get raw search results without crossfilter side-effects.
   * Default: true.
   */
  propagate?: boolean;

  /**
   * Controls which records survive propagation after a search.
   * See `FilterLevel` docs.
   * Default: FilterLevel.WORD
   */
  targetFilterLevel?: FilterLevel;
}

/** A single search result entry before propagation. */
export interface SearchResult<T = Record<string, any>> {
  record: T;
  /** The field that produced this match. */
  matchedField: SearchField;
  /** The original (non-normalised) value of the matched field. */
  matchedValue: string;
  /** Score in [0, 1] — 1 for exact match, lower for partial. */
  score: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ANALYTICS
// ─────────────────────────────────────────────────────────────────────────────

/** Aggregation function types supported by the analytics layer. */
export type AggregationType = 'count' | 'sum' | 'avg' | 'min' | 'max' | 'list' | 'distinct';

export interface AggregationSpec {
  type: AggregationType;
  /** Source column.  Not required for `count`. */
  column?: string;
  /** Output key in the result object. */
  alias?: string;
}

export interface AggregateQuery {
  table: TableName;
  groupBy: string[];
  aggregations: AggregationSpec[];
  /**
   * When set, that column's own filters are temporarily excluded during
   * this aggregation — enabling the "cross" in crossfilter (each dimension
   * sees other filters but not its own, so selected bars stay visible).
   */
  ignoreOwnFilterColumn?: string;
}

export interface AggregateRow {
  [key: string]: any;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. ENGINE EVENTS
// ─────────────────────────────────────────────────────────────────────────────

/** Events emitted by the engine so Angular components can react reactively. */
export type EngineEventType =
  | 'filterApplied'
  | 'filterCleared'
  | 'propagationComplete'
  | 'analyticsReady'
  | 'searchComplete'
  | 'transactionCommitted';

export interface EngineEvent {
  type: EngineEventType;
  /** Tables whose `filteredData` changed during this event cycle. */
  affectedTables: TableName[];
  /** Wall-clock timestamp in milliseconds. */
  timestamp: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. PROPAGATION INTERNALS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Internal representation of a directed edge in the relationship graph.
 * Both directions of a bidirectional relationship are stored as separate edges.
 */
export interface RelationshipEdge {
  fromTable: TableName;
  fromKey: string;
  toTable: TableName;
  toKey: string;
}

/**
 * A "filter transaction" batches multiple filter mutations together.
 * Analytics recomputation only fires after `commit()`.
 */
export interface FilterTransaction {
  id: string;
  mutations: Array<{
    table: TableName;
    filter: FilterDefinition;
  }>;
  clears: TableName[]; // tables whose filters are cleared in this transaction
  commitTime?: number;
}
