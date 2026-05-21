/*
  CrossFilter Core Library (TypeScript)
  ----------------------------------
  Purpose:
  - Register multiple "tables" (datasets) by ID
  - Define relations between tables using foreign keys
  - Enable grouping across relations (e.g. words grouped by ayah, lemma, POS)
  - Filtering layer intentionally excluded for later extension

  Design goals:
  - Deterministic and explicit relations (no magic inference)
  - Immutable query outputs
  - Quran-domain friendly but domain-agnostic core
*/

export type TableId = string;
export type ColumnName = string;

export interface RelationDefinition {
  fromTable: TableId;
  fromColumn: ColumnName;
  toTable: TableId;
  toColumn: ColumnName;
}

export interface Table<T = any> {
  id: TableId;
  rows: T[];
}

export class CrossFilter_old {
  private tables: Map<TableId, any[]> = new Map();
  private relations: RelationDefinition[] = [];

  /* -----------------------------
     TABLE REGISTRATION
  ------------------------------*/

  registerTable<T>(tableId: TableId, rows: T[]): void {
    if (this.tables.has(tableId)) {
      throw new Error(`Table '${tableId}' already registered`);
    }
    this.tables.set(tableId, rows);
  }

  getTable<T>(tableId: TableId): T[] {
    const table = this.tables.get(tableId);
    if (!table) {
      throw new Error(`Table '${tableId}' not found`);
    }
    return table as T[];
  }

  /* -----------------------------
     RELATION REGISTRATION
  ------------------------------*/

  registerRelation(relation: RelationDefinition): void {
    const { fromTable, toTable } = relation;

    if (!this.tables.has(fromTable)) {
      throw new Error(`From-table '${fromTable}' not registered`);
    }

    if (!this.tables.has(toTable)) {
      throw new Error(`To-table '${toTable}' not registered`);
    }

    this.relations.push(relation);
  }

  getRelations(fromTable: TableId): RelationDefinition[] {
    return this.relations.filter(r => r.fromTable === fromTable);
  }

  /* -----------------------------
     JOIN & GROUP OPERATIONS
  ------------------------------*/

  /**
   * Resolve a relation and return joined rows
   */
  private resolveRelation(
    fromTableId: TableId,
    relation: RelationDefinition
  ): Array<{ left: any; right: any }> {
    const fromRows = this.getTable(fromTableId);
    const toRows = this.getTable(relation.toTable);

    const index = new Map<any, any>();
    for (const row of toRows) {
      index.set((row as any)[relation.toColumn], row);
    }

    return fromRows
      .map(left => ({
        left,
        right: index.get((left as any)[relation.fromColumn])
      }))
      .filter(pair => pair.right !== undefined);
  }

  /**
   * Group a table by one of its own columns
   */
  groupBy<T>(tableId: TableId, column: ColumnName): Map<any, T[]> {
    const rows = this.getTable<T>(tableId);
    const result = new Map<any, T[]>();

    for (const row of rows) {
      const key = (row as any)[column];
      if (!result.has(key)) {
        result.set(key, []);
      }
      result.get(key)!.push(row);
    }

    return result;
  }

  /**
   * Group a table by a related table's column
   * Example: words -> ayah -> ayah.id
   */
  groupByRelated(
    fromTableId: TableId,
    relatedTableId: TableId,
    relatedColumn: ColumnName
  ): Map<any, any[]> {
    const relation = this.relations.find(r =>
      r.fromTable === fromTableId && r.toTable === relatedTableId
    );

    if (!relation) {
      throw new Error(`No relation from '${fromTableId}' to '${relatedTableId}'`);
    }

    const joined = this.resolveRelation(fromTableId, relation);
    const result = new Map<any, any[]>();

    for (const { left, right } of joined) {
      const key = (right as any)[relatedColumn];
      if (!result.has(key)) {
        result.set(key, []);
      }
      result.get(key)!.push(left);
    }

    return result;
  }
}
/*
cf.registerTable('words', words);
cf.registerTable('ayah', ayahs);

cf.registerRelation({
  fromTable: 'words',
  fromColumn: 'ayah_id',
  toTable: 'ayah',
  toColumn: 'id'
});

const wordsByAyah = cf.groupByRelated('words', 'ayah', 'number');

*/