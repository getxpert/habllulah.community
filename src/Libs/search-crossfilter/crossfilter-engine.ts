/**
 * @file crossfilter-engine.ts
 * @description Generic relational crossfilter engine with BFS propagation.
 *
 * Core design principles:
 *
 * 1. INDEXES — Every join key used during propagation is indexed as a
 *    Map<value, row[]>. Indexes are built lazily on first use and cached,
 *    turning O(n) linear scans into O(1) look-ups.
 *
 * 2. BFS PROPAGATION — When a filter changes on table T, the engine runs BFS
 *    over the relationship graph from T outward.  At each hop it computes the
 *    set of valid foreign-key values from the already-filtered source table
 *    and applies a `set` filter to the target table.  A `visited` set prevents
 *    infinite loops in cyclic graphs.
 *
 * 3. FILTER TRANSACTIONS — Multiple filter mutations can be batched inside a
 *    transaction.  Analytics recomputation (event emission) only fires after
 *    commit(), preventing recomputation storms during interactive filtering.
 *
 * 4. `ignoreOwnFilterColumn` — When computing a dimension's own chart data,
 *    the engine temporarily excludes that dimension's filter so that selected
 *    bars do not collapse (the "crossfilter" invariant).
 *
 * 5. GENERIC — Tables are `Map<string, FilterableTable<any>>`.  No Quran-
 *    specific names are embedded; all domain knowledge lives in the service
 *    layer above.
 */

import {
  FilterableTable,
  FilterDefinition,
  FilterOperator,
  FilterTransaction,
  TableName,
  RelationshipEdge,
  EngineEvent,
  EngineEventType,
  AggregateQuery,
  AggregateRow,
  AggregationSpec,
  TableRelationship,
} from './types';

import { RelationGraph } from './relation-graph';

// ─────────────────────────────────────────────────────────────────────────────
// 1. FILTER EVALUATOR (row-level)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Evaluates a single FilterDefinition against one row.
 * Inlined here (not imported) so the engine has zero circular deps.
 */
function evaluateFilter(row: Record<string, any>, f: FilterDefinition): boolean {
  const rowVal = row[f.column];

  switch (f.operator as FilterOperator) {
    case 'eq':         return rowVal == f.value;
    case 'ne':         return rowVal != f.value;
    case 'in':         return Array.isArray(f.value) && f.value.includes(rowVal);
    case 'nin':        return Array.isArray(f.value) && !f.value.includes(rowVal);
    case 'gt':         return Number(rowVal) > Number(f.value);
    case 'gte':        return Number(rowVal) >= Number(f.value);
    case 'lt':         return Number(rowVal) < Number(f.value);
    case 'lte':        return Number(rowVal) <= Number(f.value);
    case 'contains':   return String(rowVal).includes(String(f.value));
    case 'startsWith': return String(rowVal).startsWith(String(f.value));
    case 'endsWith':   return String(rowVal).endsWith(String(f.value));
    case 'regex':      return (f.value instanceof RegExp) ? f.value.test(String(rowVal)) : false;
    case 'set':        return (f.value instanceof Set) ? f.value.has(rowVal) : false;
    default:           return true;
  }
}

/**
 * Applies an array of FilterDefinitions to `data`.
 * AND conditions are evaluated first; OR conditions are unioned at the end.
 * An optional column can be excluded (for the "ignore own filter" crossfilter trick).
 */
function applyFilters<T extends Record<string, any>>(
  data: T[],
  filters: FilterDefinition[],
  ignoreColumn?: string
): T[] {
  const active = ignoreColumn
    ? filters.filter(f => f.column !== ignoreColumn)
    : filters;

  if (active.length === 0) return data;

  const andFilters = active.filter(f => f.logic !== 'OR');
  const orFilters  = active.filter(f => f.logic === 'OR');

  return data.filter(row => {
    const andOk = andFilters.every(f => evaluateFilter(row as any, f));
    const orOk  = orFilters.length === 0 || orFilters.some(f => evaluateFilter(row as any, f));
    return andOk && orOk;
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. INDEX BUILDER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds (or returns cached) an inverted index for `column` on `table`.
 * Map<columnValue, row[]> — O(n) to build, O(1) to query.
 */
function getOrBuildIndex<T extends Record<string, any>>(
  table: FilterableTable<T>,
  column: string
): Map<any, T[]> {
  if (table.indexes.has(column)) {
    return table.indexes.get(column)!;
  }

  const index = new Map<any, T[]>();
  for (const row of table.fullData) {
    const val = row[column];
    if (!index.has(val)) index.set(val, []);
    index.get(val)!.push(row);
  }

  table.indexes.set(column, index);
  return index;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. CROSS-FILTER ENGINE
// ─────────────────────────────────────────────────────────────────────────────

type EventListener = (event: EngineEvent) => void;

export class CrossFilterEngine {

  /** All registered tables. */
  private readonly tables = new Map<TableName, FilterableTable<any>>();

  /** The relationship graph used for propagation. */
  private readonly graph = new RelationGraph();

  /** Event listeners for analytics / UI reactive updates. */
  private readonly listeners = new Map<EngineEventType, EventListener[]>();

  /** Currently open transaction (if any). */
  private currentTransaction: FilterTransaction | null = null;

  /** Debounce timer ID for analytics notifications. */
  private analyticsDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  /** Debounce delay in ms for analytics recompute notifications. Default 80 ms. */
  public analyticsDebounceMs = 80;

  // ─────────────────────────────────────────────────────────────────────────
  // 3.1 REGISTRATION
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Register a table with its full dataset.
   * Overwrites any previously registered table with the same name.
   *
   * Calling this after data loads (e.g. in ngOnInit) is the intended pattern.
   */
  public registerTable<T extends Record<string, any>>(
    name: TableName,
    data: T[]
  ): void {
    if (!Array.isArray(data)) {
      throw new Error(`[CrossFilterEngine] registerTable: data for '${name}' must be an array`);
    }

    this.tables.set(name, {
      fullData:     data,
      propagatedData: data.slice(),
      filteredData: data.slice(),    // start unfiltered — slice() is O(n) but avoids aliasing
      activeFilters: [],
      indexes:      new Map(),
    });
  }

  /**
   * Register a relationship between two tables.
   * See `TableRelationship` in types.ts for field semantics.
   */
  public addRelationship(rel: TableRelationship): void {
    this.graph.addRelationship(rel);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.2 FILTER MANAGEMENT (single-shot, outside transactions)
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Add one or more filters to `tableName` and propagate changes.
   *
   * If a transaction is open, mutations are queued and propagation is deferred
   * until `commitTransaction()` is called.
   */
  public addFilter(tableName: TableName, filter: FilterDefinition): void {
    if (this.currentTransaction) {
      this.currentTransaction.mutations.push({ table: tableName, filter });
      return;
    }

    const table = this.requireTable(tableName);
    table.activeFilters.push(filter);
    this.refilterAndPropagate(tableName);
  }

  /**
   * Replace ALL filters on `tableName` with the provided array.
   * Useful when a UI component manages its own filter state and pushes the
   * whole state on each interaction.
   */
  public setFilters(tableName: TableName, filters: FilterDefinition[]): void {
    const table = this.requireTable(tableName);
    table.activeFilters = [...filters];
    this.refilterAndPropagate(tableName);
  }

  /**
   * Remove all filters from one or all tables.
   * If `tableName` is omitted, every table is cleared.
   * Propagation runs after clearing.
   */
  public clearFilters(tableName?: TableName): void {
    if (tableName) {
      const table = this.requireTable(tableName);
      table.activeFilters = [];
      // Restore full data, then propagate constraints from remaining filters
      table.filteredData = table.fullData.slice();
      this.propagateAll();
      this.scheduleAnalyticsUpdate([tableName]);
    } else {
      // Clear all — reset filteredData on every table
      this.tables.forEach((t, name) => {
        t.activeFilters = [];
        t.propagatedData = t.fullData.slice();
        t.filteredData  = t.fullData.slice();
      });
      this.emit('filterCleared', Array.from(this.tables.keys()));
      this.scheduleAnalyticsUpdate(Array.from(this.tables.keys()));
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.3 FILTER TRANSACTIONS (batch mutations)
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Open a filter transaction.  All subsequent `addFilter` / `clearFilters`
   * calls are queued until `commitTransaction()`.
   *
   * Prevents multiple propagation sweeps and analytics updates during a
   * batch of related filter changes (e.g. applying a search across multiple
   * tables simultaneously).
   */
  public beginTransaction(): void {
    if (this.currentTransaction) {
      console.warn('[CrossFilterEngine] beginTransaction called while a transaction is already open.  Ignoring.');
      return;
    }
    this.currentTransaction = {
      id: `txn-${Date.now()}`,
      mutations: [],
      clears: [],
    };
  }

  /**
   * Commit the open transaction: apply all queued mutations, run one
   * propagation sweep from every affected table, then emit a single
   * `transactionCommitted` event.
   */
  public commitTransaction(): void {
    if (!this.currentTransaction) {
      console.warn('[CrossFilterEngine] commitTransaction called with no open transaction.');
      return;
    }

    const txn = this.currentTransaction;
    this.currentTransaction = null;

    // 1. Apply clears
    for (const tableName of txn.clears) {
      const table = this.tables.get(tableName);
      if (table) {
        table.activeFilters = [];
        table.filteredData  = table.fullData.slice();
      }
    }

    // 2. Apply filter mutations (group by table)
    const affectedTables = new Set<TableName>(txn.clears);
    for (const { table: tableName, filter } of txn.mutations) {
      const table = this.requireTable(tableName);
      table.activeFilters.push(filter);
      affectedTables.add(tableName);
    }

    // 3. Apply direct filters to affected tables first
    for (const tableName of affectedTables) {
      const table = this.tables.get(tableName);
      if (table) {
        table.filteredData = applyFilters(table.fullData, table.activeFilters);
      }
    }

    // 4. Run fixed-point convergence propagation across ALL tables
    this.propagateAll();

    txn.commitTime = Date.now();
    this.emit('transactionCommitted', Array.from(affectedTables));
    this.scheduleAnalyticsUpdate(Array.from(affectedTables));
  }

  /**
   * Rollback (discard) the open transaction without applying any mutations.
   */
  public rollbackTransaction(): void {
    if (!this.currentTransaction) return;
    this.currentTransaction = null;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.4 DATA ACCESS
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Returns the currently filtered data for `tableName`.
   *
   * @param ignoreFilterColumn  When provided, the filter on this column is
   *   temporarily excluded — the "crossfilter" trick for bar chart highlighting.
   *   The result still respects propagation constraints from related tables.
   */
  public getFilteredData<T = Record<string, any>>(
    tableName: TableName,
    ignoreFilterColumn?: string
  ): T[] {
    const table = this.requireTable(tableName);
    if (!ignoreFilterColumn) return table.filteredData as T[];

    // We want the data as it would be WITHOUT the ignored column filter,
    // but still respecting all OTHER own filters AND propagation constraints.
    // Since `table.propagatedData` contains the baseline restricted ONLY by
    // propagation from OTHER tables (no own filters applied yet), we can simply
    // apply our own filters (excluding the ignored one) to it.
    return applyFilters(table.propagatedData, table.activeFilters, ignoreFilterColumn) as T[];
  }

  /** Returns the complete (unfiltered) dataset for `tableName`. */
  public getFullData<T = Record<string, any>>(tableName: TableName): T[] {
    return this.requireTable(tableName).fullData as T[];
  }

  /** Returns the active filter definitions for `tableName`. */
  public getActiveFilters(tableName: TableName): FilterDefinition[] {
    return this.requireTable(tableName).activeFilters;
  }

  /** True if `tableName` has at least one active filter. */
  public isFiltered(tableName: TableName): boolean {
    return this.requireTable(tableName).activeFilters.length > 0;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.5 AGGREGATION (for analytics)
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Performs a group-by + aggregation on the filtered data of a table.
   *
   * `ignoreOwnFilterColumn` enables the crossfilter chart invariant:
   * the chart for dimension D sees all filters EXCEPT its own, so selected
   * segments stay highlighted rather than collapsing to 100%.
   */
  public aggregate(query: AggregateQuery): AggregateRow[] {
    const data = this.getFilteredData(query.table, query.ignoreOwnFilterColumn);
    if (data.length === 0) return [];

    // Group rows by composite key
    const groups = new Map<string, Record<string, any>[]>();
    for (const row of data) {
      const key = query.groupBy.map(col => String((row as any)[col])).join('\x00');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row as any);
    }

    const results: AggregateRow[] = [];

    groups.forEach((rows, key) => {
      const keyParts = key.split('\x00');
      const result: AggregateRow = {};

      // Populate group-by columns
      query.groupBy.forEach((col, i) => { result[col] = keyParts[i]; });

      // Compute each aggregation
      for (const spec of query.aggregations) {
        const alias = spec.alias ?? `${spec.type}_${spec.column ?? 'all'}`;
        result[alias] = computeAggregation(rows, spec);
      }

      results.push(result);
    });

    return results;
  }

  /**
   * Convenience: group by `column` and return a count.
   * The `ignoreOwnFilter` flag applies the crossfilter chart invariant.
   */
  public countBy(
    tableName: TableName,
    column: string,
    ignoreOwnFilter: boolean = false
  ): Array<{ [key: string]: any; count: number }> {
    return this.aggregate({
      table:  tableName,
      groupBy: [column],
      aggregations: [{ type: 'count', alias: 'count' }],
      ignoreOwnFilterColumn: ignoreOwnFilter ? column : undefined,
    }) as any;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.6 STATISTICS / INTROSPECTION
  // ─────────────────────────────────────────────────────────────────────────

  public getStats(): Record<string, any> {
    const tableStats: Record<string, any> = {};

    this.tables.forEach((table, name) => {
      tableStats[name] = {
        total:    table.fullData.length,
        filtered: table.filteredData.length,
        filters:  table.activeFilters.length,
        indexed:  Array.from(table.indexes.keys()),
      };
    });

    return {
      tables:        tableStats,
      relationships: this.graph.getDeclarations().length,
    };
  }

  /** True if `tableName` has been registered. */
  public hasTable(tableName: TableName): boolean {
    return this.tables.has(tableName);
  }

  /** Resets all tables and relationships (useful for testing). */
  public reset(): void {
    this.tables.clear();
    this.rollbackTransaction();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.7 EVENTS
  // ─────────────────────────────────────────────────────────────────────────

  public on(eventType: EngineEventType, listener: EventListener): void {
    if (!this.listeners.has(eventType)) this.listeners.set(eventType, []);
    this.listeners.get(eventType)!.push(listener);
  }

  public off(eventType: EngineEventType, listener: EventListener): void {
    const list = this.listeners.get(eventType);
    if (!list) return;
    const idx = list.indexOf(listener);
    if (idx >= 0) list.splice(idx, 1);
  }

  private emit(type: EngineEventType, affectedTables: TableName[]): void {
    const event: EngineEvent = { type, affectedTables, timestamp: Date.now() };
    (this.listeners.get(type) ?? []).forEach(fn => fn(event));
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.8 INTERNAL — REFILTER + PROPAGATE
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Refilters `tableName` from its `fullData` using its `activeFilters`,
   * then runs full convergence propagation across all tables.
   */
  private refilterAndPropagate(tableName: TableName): void {
    const table = this.requireTable(tableName);
    table.filteredData = applyFilters(table.fullData, table.activeFilters);

    this.propagateAll();
    this.emit('filterApplied', [tableName]);
    this.scheduleAnalyticsUpdate([tableName]);
  }

  /**
   * Propagates constraints using an independent multi-source BFS intersection.
   *
   * This algorithm avoids the "optional table bounce-back" bug where an unfiltered
   * optional table (like `muqattaat`) would incorrectly restrict its parent (`surah`).
   *
   * Algorithm:
   * 1. Initialize all tables: `propagatedData` = `fullData`, `filteredData` = own filters only.
   * 2. Identify "sources" (tables with active filters).
   * 3. For each source, run a BFS to find the reachable subset of every other table
   *    (using `fullData` as the domain at each step).
   * 4. For each table, `propagatedData` is the intersection of reachable subsets from ALL sources.
   *    `filteredData` is `propagatedData` with own filters applied.
   */
  private propagateAll(): void {
    const allTableNames = Array.from(this.tables.keys());
    const sources: TableName[] = [];

    // Step 1: Initialize baseline and find sources
    for (const name of allTableNames) {
      const table = this.tables.get(name)!;
      table.propagatedData = table.fullData.slice();
      table.filteredData = applyFilters(table.fullData, table.activeFilters);
      if (table.activeFilters.length > 0) {
        sources.push(name);
      }
    }

    // Step 2: If no sources, we're done
    if (sources.length === 0) {
      this.emit('propagationComplete', allTableNames);
      return;
    }

    // Step 3: Run independent BFS from each source
    const accumulatedMasks = new Map<TableName, Set<any>[]>();

    for (const source of sources) {
      const visited = new Set<TableName>([source]);
      const queue: TableName[] = [source];
      const waveData = new Map<TableName, any[]>([
        [source, this.tables.get(source)!.filteredData]
      ]);

      while (queue.length > 0) {
        const curr = queue.shift()!;
        const currData = waveData.get(curr)!;

        for (const edge of this.graph.getEdgesFrom(curr)) {
          const next = edge.toTable;
          if (visited.has(next)) continue;
          visited.add(next);

          const tgtTable = this.tables.get(next);
          if (!tgtTable) continue;

          // Collect valid keys from the current table in this wave
          const validKeys = new Set<any>();
          for (const row of currData) {
            validKeys.add(row[edge.fromKey]);
          }

          // A table's reachable set is found by checking its fullData against the valid keys
          const nextData = tgtTable.fullData.filter(
            row => validKeys.has(row[edge.toKey])
          );

          waveData.set(next, nextData);
          queue.push(next);

          // Save the allowed rows by object identity
          if (!accumulatedMasks.has(next)) {
            accumulatedMasks.set(next, []);
          }
          accumulatedMasks.get(next)!.push(new Set(nextData));
        }
      }
    }

    // Step 4: Intersect all constraints
    for (const name of allTableNames) {
      const masks = accumulatedMasks.get(name);
      if (masks && masks.length > 0) {
        const table = this.tables.get(name)!;
        
        // Propagated data is the intersection of all masks
        table.propagatedData = table.fullData.filter(row => {
          for (const mask of masks) {
            if (!mask.has(row)) return false;
          }
          return true;
        });
        
        // Final filtered data applies own filters on top of propagated data
        table.filteredData = applyFilters(table.propagatedData, table.activeFilters);
      }
    }

    this.emit('propagationComplete', allTableNames);
  }

  /**
   * Collects all directed edges from the relationship graph.
   * Since relationships are bidirectional by default, both directions
   * are already registered as separate edges in the graph.
   */
  private collectAllEdges(): RelationshipEdge[] {
    const edges: RelationshipEdge[] = [];
    const seen = new Set<string>();

    for (const tableName of this.graph.getTableNames()) {
      for (const edge of this.graph.getEdgesFrom(tableName)) {
        const key = `${edge.fromTable}:${edge.fromKey}->${edge.toTable}:${edge.toKey}`;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push(edge);
        }
      }
    }

    return edges;
  }

  /**
   * Debounced analytics notification.
   * Multiple rapid filter changes coalesce into a single `analyticsReady` event.
   */
  private scheduleAnalyticsUpdate(affectedTables: TableName[]): void {
    if (this.analyticsDebounceTimer !== null) {
      clearTimeout(this.analyticsDebounceTimer);
    }
    this.analyticsDebounceTimer = setTimeout(() => {
      this.analyticsDebounceTimer = null;
      this.emit('analyticsReady', affectedTables);
    }, this.analyticsDebounceMs);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3.9 GUARD
  // ─────────────────────────────────────────────────────────────────────────

  private requireTable(tableName: TableName): FilterableTable<any> {
    const table = this.tables.get(tableName);
    if (!table) {
      throw new Error(`[CrossFilterEngine] Table '${tableName}' is not registered.`);
    }
    return table;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. AGGREGATION FUNCTION
// ─────────────────────────────────────────────────────────────────────────────

function computeAggregation(rows: Record<string, any>[], spec: AggregationSpec): any {
  switch (spec.type) {
    case 'count':
      return rows.length;

    case 'sum': {
      const col = spec.column!;
      return rows.reduce((s, r) => s + (Number(r[col]) || 0), 0);
    }

    case 'avg': {
      const col = spec.column!;
      const sum = rows.reduce((s, r) => s + (Number(r[col]) || 0), 0);
      return rows.length > 0 ? sum / rows.length : 0;
    }

    case 'min': {
      const col = spec.column!;
      return Math.min(...rows.map(r => Number(r[col]) || Infinity));
    }

    case 'max': {
      const col = spec.column!;
      return Math.max(...rows.map(r => Number(r[col]) || -Infinity));
    }

    case 'list': {
      const col = spec.column!;
      return rows.map(r => r[col]);
    }

    case 'distinct': {
      const col = spec.column!;
      return new Set(rows.map(r => r[col])).size;
    }

    default:
      return null;
  }
}
