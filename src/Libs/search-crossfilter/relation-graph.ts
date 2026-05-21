/**
 * @file relation-graph.ts
 * @description Manages the directed relationship graph used for filter propagation.
 *
 * Architecture rationale:
 *
 * Relationships are stored as directed edges in an adjacency list
 * (Map<tableName, RelationshipEdge[]>).  Both directions of a bidirectional
 * relationship are stored as separate edges so that the BFS propagation
 * algorithm only needs to traverse `outEdges` — keeping the algorithm simple
 * and the graph consistent.
 *
 * Index building is deferred to propagation time so registration is O(1),
 * but once built the indexes are cached on the `FilterableTable` objects
 * (in the CrossFilterEngine) for subsequent O(1) look-ups.
 */

import { RelationshipEdge, TableRelationship, TableName } from './types';

export class RelationGraph {
  /**
   * Adjacency list: fromTable → array of outgoing edges.
   * Both directions of a bidirectional edge are stored explicitly.
   */
  private readonly adjacency = new Map<TableName, RelationshipEdge[]>();

  /**
   * All unique relationship declarations as originally provided.
   * Kept for introspection / serialisation.
   */
  private readonly declarations: TableRelationship[] = [];

  // ─────────────────────────────────────────────────────────────────────────
  // REGISTRATION
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Register a relationship between two tables.
   *
   * Automatically registers the reverse edge when `bidirectional` is true
   * (default).  Duplicate edges are silently ignored.
   */
  public addRelationship(rel: TableRelationship): void {
    const bidirectional = rel.bidirectional !== false; // default true

    this.declarations.push(rel);

    this.addEdge({
      fromTable: rel.sourceTable,
      fromKey:   rel.sourceKey,
      toTable:   rel.targetTable,
      toKey:     rel.targetKey,
    });

    if (bidirectional) {
      this.addEdge({
        fromTable: rel.targetTable,
        fromKey:   rel.targetKey,
        toTable:   rel.sourceTable,
        toKey:     rel.sourceKey,
      });
    }
  }

  /** Low-level edge insertion with duplicate guard. */
  private addEdge(edge: RelationshipEdge): void {
    if (!this.adjacency.has(edge.fromTable)) {
      this.adjacency.set(edge.fromTable, []);
    }
    const existing = this.adjacency.get(edge.fromTable)!;

    // Guard against duplicate edges
    const isDuplicate = existing.some(
      e => e.fromKey === edge.fromKey &&
           e.toTable === edge.toTable &&
           e.toKey   === edge.toKey
    );
    if (!isDuplicate) {
      existing.push(edge);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // QUERY
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Returns all outgoing edges from `tableName`.
   * O(1) look-up via Map.
   */
  public getEdgesFrom(tableName: TableName): RelationshipEdge[] {
    return this.adjacency.get(tableName) ?? [];
  }

  /** Returns every table name that has at least one outgoing edge. */
  public getTableNames(): TableName[] {
    return Array.from(this.adjacency.keys());
  }

  /** True if at least one edge exists from `tableName`. */
  public hasEdgesFrom(tableName: TableName): boolean {
    return (this.adjacency.get(tableName)?.length ?? 0) > 0;
  }

  /** Returns the original relationship declarations for debugging. */
  public getDeclarations(): ReadonlyArray<TableRelationship> {
    return this.declarations;
  }

  /**
   * Returns the single edge from `fromTable` to `toTable` using the given
   * source key, or `undefined` if no such edge exists.
   */
  public findEdge(
    fromTable: TableName,
    toTable: TableName,
    fromKey?: string
  ): RelationshipEdge | undefined {
    const edges = this.adjacency.get(fromTable) ?? [];
    return edges.find(
      e => e.toTable === toTable && (!fromKey || e.fromKey === fromKey)
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // BFS ORDER
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Returns a BFS-ordered list of table names reachable from `startTable`,
   * including `startTable` itself at index 0.
   *
   * This is used by the propagation engine to process tables in wave-front
   * order so that each table is filtered before its dependants are visited.
   */
  public bfsOrder(startTable: TableName): TableName[] {
    const visited = new Set<TableName>();
    const queue: TableName[] = [startTable];
    const order: TableName[] = [];

    visited.add(startTable);

    while (queue.length > 0) {
      const current = queue.shift()!;
      order.push(current);

      for (const edge of this.getEdgesFrom(current)) {
        if (!visited.has(edge.toTable)) {
          visited.add(edge.toTable);
          queue.push(edge.toTable);
        }
      }
    }

    return order;
  }
}
