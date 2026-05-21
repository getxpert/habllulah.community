/**
 * @file index.ts
 * @description Public barrel export for the search-crossfilter library.
 *
 * Consumers should import exclusively from this file to maintain a stable
 * public API surface.  Internal implementation files may change without
 * breaking the import surface here.
 *
 * Usage:
 *   import { AdvancedRelationalSearchService, MatchMode, FilterLevel } from '../Libs/search-crossfilter';
 */

// ── Types (always import types first to avoid circular ref issues in TS)
export type {
  TableName,
  FilterableTable,
  TableRelationship,
  FilterDefinition,
  FilterOperator,
  FilterTransaction,
  SearchField,
  SearchRequest,
  SearchResult,
  AggregateQuery,
  AggregateRow,
  AggregationSpec,
  AggregationType,
  RelationshipEdge,
  EngineEvent,
  EngineEventType,
} from './types';

export { MatchMode, FilterLevel } from './types';

// ── Core engines (for advanced consumers who need direct engine access)
export { CrossFilterEngine }           from './crossfilter-engine';
export { RelationGraph }               from './relation-graph';
export { SearchEngine }                from './search-engine';

// ── Arabic utilities (exposed for direct use in UI pipes / components)
export {
  stripHarakaat,
  stripTatweel,
  normaliseAlef,
  normaliseYa,
  normaliseTaMarbuta,
  normaliseArabic,
  hasHarakaat,
  isArabicText,
  containsArabic,
  isWholeWordMatch,
  escapeRegex,
  safeCompileRegex,
  buildRegexFlags,
} from './arabic-utils';

export type { ArabicNormaliseOptions } from './arabic-utils';

// ── Primary Angular service (the recommended integration point)
export { AdvancedRelationalSearchService } from './advanced-search.service';
