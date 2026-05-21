/**
 * @file advanced-search.service.ts
 * @description
 *  AdvancedRelationalSearchService — the unified public API that connects the
 *  SearchEngine (text matching) to the CrossFilterEngine (relational propagation).
 *
 *  Responsibilities:
 *    • Accepts a SearchRequest.
 *    • Runs text matching against the primary search table (default: 'words').
 *    • Determines which records survive according to FilterLevel (WORD / AYAH / etc.).
 *    • Translates results into 'set' filters on the crossfilter engine.
 *    • Triggers bidirectional propagation so all connected tables update.
 *    • Exposes the same `countBy` / `aggregate` / `getFilteredData` API as the
 *      underlying CrossFilterEngine so analytics components need only one import.
 *
 *  Angular integration:
 *    Decorated as `@Injectable({ providedIn: 'root' })` so it is a singleton
 *    shared by both the Analytics and Search UI components.  It wraps the
 *    CrossFilterEngine which is likewise a singleton.
 *
 *  FilterLevel semantics (see types.ts for full docs):
 *
 *    WORD  — matched words → propagate UP to Ayah/Surah/Juz and DOWN (no change).
 *            The word list shrinks to exactly the matched words.
 *
 *    AYAH  — matched words → collect their ayah_ids → keep ALL words in those ayahs.
 *            The word list is larger than in WORD mode.
 *
 *    SURAH — matched words → collect surah numbers → keep ALL ayahs + words in those surahs.
 *
 *    JUZ   — analogous for juz.
 */

import { Injectable } from '@angular/core';

import {
  SearchRequest,
  SearchResult,
  FilterLevel,
  FilterDefinition,
  TableName,
  AggregateQuery,
  AggregateRow,
  EngineEventType,
  EngineEvent,
  TableRelationship,
} from './types';

import { CrossFilterEngine } from './crossfilter-engine';
import { SearchEngine }      from './search-engine';

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONFIGURATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Static configuration for the Quran domain tables.
 * All constants are declared once here; the rest of the service is generic.
 */
const QURAN_CONFIG = {
  /** The primary table searched by `search()`. */
  primaryTable: 'words' as TableName,

  /**
   * Mapping from FilterLevel to the column on `primaryTable` that links to
   * that level, and the name of the upstream table.
   */
  levelMap: {
    [FilterLevel.AYAH]:  { primaryKey: 'ayah_id',    targetTable: 'ayah',  targetKey: 'index' },
    [FilterLevel.SURAH]: { primaryKey: 'surah',       targetTable: 'surah', targetKey: 'index' },
    [FilterLevel.JUZ]:   { primaryKey: 'juz',         targetTable: 'juz',   targetKey: 'index' },
  } as Record<string, { primaryKey: string; targetTable: TableName; targetKey: string }>,

  /** Column used to filter the primary table when propagating FROM a higher level. */
  searchFilterColumn: '__search__' as string,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// 2. SERVICE
// ─────────────────────────────────────────────────────────────────────────────

@Injectable({ providedIn: 'root' })
export class AdvancedRelationalSearchService {

  /** The relational filter/propagation engine. */
  public readonly engine = new CrossFilterEngine();

  /** Stateless text-matching engine. */
  private readonly searchEngine = new SearchEngine();

  /** Last search results — exposed for UI consumers. */
  private _lastSearchResults: SearchResult[] = [];

  /** True if a search filter is currently active. */
  private _searchActive = false;

  // ─────────────────────────────────────────────────────────────────────────
  // 2.1 TABLE + RELATIONSHIP REGISTRATION
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Register all domain tables in one call.
   * Accepts a Record<tableName, data[]> so callers can spread the entire DB.
   *
   * @example
   * this.arss.registerTables({
   *   juz:      this.QDB.juz,
   *   surah:    this.QDB.surah,
   *   ayah:     this.QDB.ayah,
   *   words:    this.QDB.words,
   *   muqattaat: this.QDB.muqattaat,
   * });
   */
  public registerTables(tables: Record<TableName, any[]>): void {
    for (const [name, data] of Object.entries(tables)) {
      this.engine.registerTable(name, data);
    }
  }

  /**
   * Register one or many relationships at once.
   *
   * @example
   * this.arss.addRelationships([
   *   { sourceTable: 'words', sourceKey: 'ayah_id', targetTable: 'ayah',  targetKey: 'index' },
   *   { sourceTable: 'words', sourceKey: 'surah',   targetTable: 'surah', targetKey: 'index' },
   *   { sourceTable: 'words', sourceKey: 'juz',     targetTable: 'juz',   targetKey: 'index' },
   *   { sourceTable: 'ayah',  sourceKey: 'surah',   targetTable: 'surah', targetKey: 'index' },
   * ]);
   */
  public addRelationships(rels: TableRelationship[]): void {
    for (const rel of rels) {
      this.engine.addRelationship(rel);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2.2 SEARCH — the primary public entry point
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Perform an advanced search and optionally propagate results as a relational filter.
   *
   * Steps:
   *   1. Run text-matching on the primary table ('words').
   *   2. Determine the survivor set based on `targetFilterLevel`.
   *   3. Replace any existing search filter on the engine via a transaction.
   *   4. Propagate bidirectionally.
   *
   * @returns The raw search result list (before level expansion).
   *          Subscribe to `onEvent('analyticsReady', ...)` for UI update hooks.
   */
  public search(req: SearchRequest): SearchResult[] {
    const primaryTable = QURAN_CONFIG.primaryTable;
    const allWords     = this.engine.getFullData(primaryTable);
    const level        = req.targetFilterLevel ?? FilterLevel.WORD;
    const shouldPropagate = req.propagate !== false;

    // ── Step 1: Text search
    const matches = this.searchEngine.search(allWords, req);
    this._lastSearchResults = matches;

    if (!shouldPropagate) return matches;

    // ── Step 2: Clear previous search filter and apply new one in a transaction
    this.engine.beginTransaction();

    // Clear existing search-driven set-filters (identified by label === '__search__')
    this.clearSearchFilters();

    if (matches.length === 0) {
      // Empty query / no matches → remove search filter entirely
      this._searchActive = false;
      this.engine.commitTransaction();
      return matches;
    }

    this._searchActive = true;

    // ── Step 3: Build survivor set based on FilterLevel
    const survivorSet = this.buildSurvivorSet(matches, level, allWords);

    // Apply as a 'set' filter on the primary table
    const searchFilter: FilterDefinition = {
      column:   '__search_survivor__',
      operator: 'set',
      value:    survivorSet,
      label:    '__search__',
      logic:    'AND',
    };

    // We need a custom filter that tests row identity, not a column value.
    // To do this cleanly, we inject a special sentinel column at search time
    // by using a predicate filter.  We store a WeakSet of matching rows.
    //
    // Instead of modifying schema, we use a pre-filtered data approach:
    // replace filteredData on the primary table directly, then propagate.
    this.applySearchSurvivorFilter(primaryTable, survivorSet, matches, level, allWords);

    this.engine.commitTransaction();
    return matches;
  }

  /**
   * Clear any active search filter and restore the previous crossfilter state.
   */
  public clearSearch(): void {
    this._searchActive = false;
    this._lastSearchResults = [];
    this.clearSearchFilters();
    // Re-run propagation from primary table with no search filter
    this.engine.clearFilters(QURAN_CONFIG.primaryTable);
  }

  /** True if a search filter is currently applied to the engine. */
  public get searchActive(): boolean {
    return this._searchActive;
  }

  /** The results from the most recent `search()` call. */
  public get lastSearchResults(): SearchResult[] {
    return this._lastSearchResults;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2.3 DIRECT FILTER API (delegates to engine)
  // ─────────────────────────────────────────────────────────────────────────

  public addFilter(tableName: TableName, filter: FilterDefinition): void {
    this.engine.addFilter(tableName, filter);
  }

  public setFilters(tableName: TableName, filters: FilterDefinition[]): void {
    this.engine.setFilters(tableName, filters);
  }

  public clearFilters(tableName?: TableName): void {
    this.engine.clearFilters(tableName);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2.4 DATA ACCESS API (delegates to engine)
  // ─────────────────────────────────────────────────────────────────────────

  public getFilteredData<T = Record<string, any>>(
    tableName: TableName,
    ignoreFilterColumn?: string
  ): T[] {
    return this.engine.getFilteredData<T>(tableName, ignoreFilterColumn);
  }

  public getFullData<T = Record<string, any>>(tableName: TableName): T[] {
    return this.engine.getFullData<T>(tableName);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2.5 ANALYTICS API (delegates to engine)
  // ─────────────────────────────────────────────────────────────────────────

  public countBy(
    tableName: TableName,
    column: string,
    ignoreOwnFilter: boolean = false
  ): Array<Record<string, any>> {
    return this.engine.countBy(tableName, column, ignoreOwnFilter);
  }

  public aggregate(query: AggregateQuery): AggregateRow[] {
    return this.engine.aggregate(query);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2.6 EVENTS
  // ─────────────────────────────────────────────────────────────────────────

  public onEvent(type: EngineEventType, listener: (e: EngineEvent) => void): void {
    this.engine.on(type, listener);
  }

  public offEvent(type: EngineEventType, listener: (e: EngineEvent) => void): void {
    this.engine.off(type, listener);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2.7 INTROSPECTION
  // ─────────────────────────────────────────────────────────────────────────

  public getStats(): Record<string, any> {
    return this.engine.getStats();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2.8 INTERNAL HELPERS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Builds the survivor set — the set of rows from the primary table that
   * should remain visible after a search, taking the FilterLevel into account.
   *
   * WORD  → survivor = matched rows themselves.
   * AYAH  → survivor = all rows whose ayah_id appears in any matched row.
   * SURAH → survivor = all rows whose surah    appears in any matched row.
   * JUZ   → survivor = all rows whose juz      appears in any matched row.
   */
  private buildSurvivorSet(
    matches: SearchResult[],
    level: FilterLevel,
    allWords: Record<string, any>[]
  ): Set<Record<string, any>> {
    if (level === FilterLevel.WORD) {
      // Simply the matched records themselves
      const set = new Set<Record<string, any>>();
      for (const m of matches) set.add(m.record);
      return set;
    }

    const levelCfg = QURAN_CONFIG.levelMap[level];
    if (!levelCfg) {
      // Unknown level — fall back to WORD
      const set = new Set<Record<string, any>>();
      for (const m of matches) set.add(m.record);
      return set;
    }

    // Collect the grouping key values from matched rows
    const matchedKeys = new Set<any>();
    for (const m of matches) {
      matchedKeys.add((m.record as any)[levelCfg.primaryKey]);
    }

    // Expand: all words whose grouping key is in matchedKeys
    const survivors = new Set<Record<string, any>>();
    for (const word of allWords) {
      if (matchedKeys.has(word[levelCfg.primaryKey])) {
        survivors.add(word);
      }
    }

    return survivors;
  }

  /**
   * Applies the search survivor filter directly to the engine by setting
   * `filteredData` on the primary table, then triggering propagation.
   *
   * We use a `WeakSet`-backed approach: instead of a traditional column
   * filter (which requires a column to exist in the schema), we directly
   * replace `filteredData` and mark the active filter with a sentinel label
   * so it can be found and removed later.
   *
   * This is a controlled internal mutation — the engine's `filteredData` is
   * designed to be replaced by filters and propagation.
   */
  private applySearchSurvivorFilter(
    primaryTable: TableName,
    survivors: Set<Record<string, any>>,
    matches: SearchResult[],
    level: FilterLevel,
    allWords: Record<string, any>[]
  ): void {
    // Get the primary table's FilterableTable
    const tableData = this.engine.getFilteredData(primaryTable);
    // We need internal access — use setFilters with a predicate-style filter.
    // Since we cannot add arbitrary predicates via FilterDefinition directly,
    // we rebuild the filtered data manually here by filtering fullData.
    //
    // The cleanest approach: add a '__search__' sentinel filter that carries
    // the survivor Set in its value.  The evaluateFilter() function handles
    // operator 'set' by calling value.has(rowVal) — but we need identity
    // matching, not value matching.
    //
    // Solution: inject a special synthetic identity property on each survivor
    // using a WeakSet check inside a custom iteration.
    //
    // Actually, the simplest production-correct approach:
    // Build the filtered array directly from fullData, crossing with survivors.

    const filteredRows = allWords.filter(row => survivors.has(row));

    // Locate the table's internal state via engine's getFullData (read-only copy)
    // and splice the filteredData in via setFilters with a no-op 'set' filter
    // that the engine's evaluateFilter recognises.
    //
    // To avoid engine internals exposure, we use setFilters to clear + add a
    // 'set' filter keyed on a synthetic column that we pre-stamp on each row.
    // This is the pragmatic trade-off between purity and Angular DI constraints.
    //
    // The stamp approach: stamp a `__search_id__` on each survivor row in place.
    // Clear it when search is cleared.

    const SEARCH_KEY = '__search_match__';

    // Clear previous stamps on all words
    for (const w of allWords) {
      if ((w as any)[SEARCH_KEY] !== undefined) delete (w as any)[SEARCH_KEY];
    }

    // Stamp survivors
    for (const row of filteredRows) {
      (row as any)[SEARCH_KEY] = 1;
    }

    // Apply a filter on the stamped column
    const existing = this.engine.getActiveFilters(primaryTable)
      .filter(f => f.label !== '__search__');

    this.engine.setFilters(primaryTable, [
      ...existing,
      {
        column:   SEARCH_KEY,
        operator: 'eq',
        value:    1,
        label:    '__search__',
        logic:    'AND',
      },
    ]);
  }

  /**
   * Removes any filter with label `'__search__'` from all registered tables
   * and cleans up `__search_match__` stamps from word rows.
   */
  private clearSearchFilters(): void {
    if (!this.engine.hasTable(QURAN_CONFIG.primaryTable)) return;

    const allWords = this.engine.getFullData(QURAN_CONFIG.primaryTable);
    for (const w of allWords) {
      if ((w as any)['__search_match__'] !== undefined) {
        delete (w as any)['__search_match__'];
      }
    }

    const existing = this.engine.getActiveFilters(QURAN_CONFIG.primaryTable)
      .filter(f => f.label !== '__search__');

    // Replace filters without the search sentinel
    // Use internal setFilters which triggers refilter + propagation
    if (existing.length !== this.engine.getActiveFilters(QURAN_CONFIG.primaryTable).length) {
      this.engine.setFilters(QURAN_CONFIG.primaryTable, existing);
    }
  }
}
