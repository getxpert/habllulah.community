// crossfilter.types.ts
export type TableName = 'juz' | 'surah' | 'ayah' | 'words' | 'muqattaat';

export interface Relation {
  fromTable: TableName;
  fromColumn: string;
  toTable: TableName;
  toColumn: string;
  bidirectional?: boolean;
}

export interface GroupByOptions {
  table: TableName;
  groupByColumns: string[];
  selectColumns?: string[];
}

export interface JoinResult {
  [key: string]: any;
}

// Filter types
export type FilterOperator =
  | 'eq'      // equals
  | 'ne'      // not equals
  | 'in'      // in array
  | 'nin'     // not in array
  | 'gt'      // greater than
  | 'gte'     // greater than or equal
  | 'lt'      // less than
  | 'lte'     // less than or equal
  | 'contains' // string contains
  | 'startsWith' // string starts with
  | 'endsWith'; // string ends with

export interface FilterCondition {
  column: string;
  operator: FilterOperator;
  value: any;
}

export interface FilterOptions {
  table: TableName;
  conditions: FilterCondition[];
  logic?: 'AND' | 'OR'; // How to combine multiple conditions
}

export interface AggregateOptions {
  table: TableName;
  groupBy: string[];
  aggregations: {
    type: 'count' | 'sum' | 'avg' | 'min' | 'max' | 'list';
    column?: string; // Optional: column to aggregate (not needed for count)
    alias?: string;  // Optional: name for the result
  }[];
}

// crossfilter.class.ts
export class CrossFilter {
  private tables: Map<TableName, any[]> = new Map();
  private relations: Relation[] = [];
  private relationIndex: Map<string, Relation[]> = new Map();
  private activeFilters: Map<TableName, FilterCondition[]> = new Map();

  /**
   * Register a table with its data
   */
  public registerTable(tableName: TableName, data: any[]): void {
    if (!data || !Array.isArray(data)) {
      throw new Error(`Invalid data for table ${tableName}`);
    }
    this.tables.set(tableName, data);
    console.log(`Table '${tableName}' registered with ${data.length} rows`);
  }

  /**
   * Define a relationship between two tables
   */
  public addRelation(
    fromTable: TableName,
    fromColumn: string,
    toTable: TableName,
    toColumn: string,
    bidirectional: boolean = false
  ): void {
    const relation: Relation = {
      fromTable,
      fromColumn,
      toTable,
      toColumn,
      bidirectional
    };

    this.relations.push(relation);

    // Index relations by table for faster lookup (forward direction)
    const forwardKey = `${fromTable}:${toTable}`;
    if (!this.relationIndex.has(forwardKey)) {
      this.relationIndex.set(forwardKey, []);
    }
    this.relationIndex.get(forwardKey)!.push(relation);

    // If bidirectional, also index the reverse direction
    if (bidirectional) {
      const reverseRelation: Relation = {
        fromTable: toTable,
        fromColumn: toColumn,
        toTable: fromTable,
        toColumn: fromColumn,
        bidirectional: true
      };
      this.relations.push(reverseRelation);

      const reverseKey = `${toTable}:${fromTable}`;
      if (!this.relationIndex.has(reverseKey)) {
        this.relationIndex.set(reverseKey, []);
      }
      this.relationIndex.get(reverseKey)!.push(reverseRelation);

      console.log(`Bidirectional relation added: ${fromTable}.${fromColumn} <=> ${toTable}.${toColumn}`);
    } else {
      console.log(`Relation added: ${fromTable}.${fromColumn} => ${toTable}.${toColumn}`);
    }
  }

  /**
   * Apply a filter condition to a table
   */
  public filter(options: FilterOptions): this {
    const { table, conditions, logic = 'AND' } = options;

    if (!this.activeFilters.has(table)) {
      this.activeFilters.set(table, []);
    }

    // Store the logic type with conditions
    conditions.forEach(condition => {
      (condition as any)._logic = logic;
    });

    this.activeFilters.get(table)!.push(...conditions);

    console.log(`Filter applied to '${table}': ${conditions.length} condition(s)`);
    return this;
  }

  /**
   * Clear all filters
   */
  public clearFilters(table?: TableName): this {
    if (table) {
      this.activeFilters.delete(table);
      console.log(`Filters cleared for '${table}'`);
    } else {
      this.activeFilters.clear();
      console.log('All filters cleared');
    }
    return this;
  }

  /**
   * Get filtered data from a table
   */
  public getTable(tableName: TableName, applyFilters: boolean = true, ignoreColumn?: string): any[] {
    const table = this.tables.get(tableName);
    if (!table) {
      throw new Error(`Table '${tableName}' not found`);
    }

    if (!applyFilters || !this.activeFilters.has(tableName)) {
      return table;
    }

    const filters = this.activeFilters.get(tableName)!;
    if (ignoreColumn) {
      const activeFiltersToApply = filters.filter(f => f.column !== ignoreColumn);
      return this.applyFiltersToData(table, activeFiltersToApply);
    }
    return this.applyFiltersToData(table, filters);
  }

  /**
   * Apply filter conditions to data
   */
  private applyFiltersToData(data: any[], conditions: FilterCondition[]): any[] {
    if (conditions.length === 0) {
      return data;
    }

    // Group conditions by logic type
    const andConditions = conditions.filter(c => (c as any)._logic === 'AND');
    const orConditions = conditions.filter(c => (c as any)._logic === 'OR');

    return data.filter(row => {
      // All AND conditions must be true
      const andResult = andConditions.length === 0 ||
        andConditions.every(condition => this.evaluateCondition(row, condition));

      // At least one OR condition must be true (if any OR conditions exist)
      const orResult = orConditions.length === 0 ||
        orConditions.some(condition => this.evaluateCondition(row, condition));

      return andResult && orResult;
    });
  }

  /**
   * Evaluate a single filter condition
   */
  private evaluateCondition(row: any, condition: FilterCondition): boolean {
    const { column, operator, value } = condition;
    const rowValue = row[column];

    switch (operator) {
      case 'eq':
        return rowValue == value;

      case 'ne':
        return rowValue != value;

      case 'in':
        return Array.isArray(value) && value.includes(rowValue);

      case 'nin':
        return Array.isArray(value) && !value.includes(rowValue);

      case 'gt':
        return Number(rowValue) > Number(value);

      case 'gte':
        return Number(rowValue) >= Number(value);

      case 'lt':
        return Number(rowValue) < Number(value);

      case 'lte':
        return Number(rowValue) <= Number(value);

      case 'contains':
        return String(rowValue).includes(String(value));

      case 'startsWith':
        return String(rowValue).startsWith(String(value));

      case 'endsWith':
        return String(rowValue).endsWith(String(value));

      default:
        console.warn(`Unknown operator: ${operator}`);
        return false;
    }
  }

  /**
   * Perform aggregations with grouping
   */
  public aggregate(options: AggregateOptions & { ignoreColumn?: string }): any[] {
    const { table, groupBy, aggregations, ignoreColumn } = options;
    const data = this.getTable(table, true, ignoreColumn); // Apply active filters

    if (data.length === 0) {
      return [];
    }

    // Group data
    const grouped = new Map<string, any[]>();

    data.forEach(row => {
      const key = groupBy.map(col => row[col]).join('|');
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(row);
    });

    // Perform aggregations
    const results: any[] = [];

    grouped.forEach((items, key) => {
      const keyValues = key.split('|');
      const result: any = {};

      // Add group by columns
      groupBy.forEach((col, index) => {
        result[col] = keyValues[index];
      });

      // Calculate aggregations
      aggregations.forEach(agg => {
        const alias = agg.alias || `${agg.type}_${agg.column || 'all'}`;

        switch (agg.type) {
          case 'count':
            result[alias] = items.length;
            break;

          case 'sum':
            result[alias] = items.reduce((sum, item) =>
              sum + (Number(item[agg.column!]) || 0), 0);
            break;

          case 'avg':
            const sum = items.reduce((s, item) =>
              s + (Number(item[agg.column!]) || 0), 0);
            result[alias] = items.length > 0 ? sum / items.length : 0;
            break;

          case 'min':
            result[alias] = Math.min(...items.map(item =>
              Number(item[agg.column!]) || Infinity));
            break;

          case 'max':
            result[alias] = Math.max(...items.map(item =>
              Number(item[agg.column!]) || -Infinity));
            break;

          case 'list':
            result[alias] = items.map(item => item[agg.column!]);
            break;
        }
      });

      results.push(result);
    });

    return results;
  }

  /**
   * Count records by group
   */
  public countBy(table: TableName, groupByColumn: string, ignoreOwnFilter: boolean = false): any[] {
    return this.aggregate({
      table,
      groupBy: [groupByColumn],
      ignoreColumn: ignoreOwnFilter ? groupByColumn : undefined,
      aggregations: [
        { type: 'count', alias: 'count' }
      ]
    });
  }

  /**
   * Group data by specified columns
   */
  public groupBy(options: GroupByOptions): any[] {
    const { table, groupByColumns, selectColumns } = options;
    const data = this.getTable(table, true); // Apply active filters

    const grouped = new Map<string, any[]>();

    // Group the data
    data.forEach(row => {
      const key = groupByColumns.map(col => row[col]).join('|');
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(row);
    });

    // Convert to array of grouped results
    const results: any[] = [];
    grouped.forEach((items, key) => {
      const keyValues = key.split('|');
      const groupedRow: any = {
        _count: items.length,
        _items: items
      };

      // Add group by column values
      groupByColumns.forEach((col, index) => {
        groupedRow[col] = keyValues[index];
      });

      // Add selected columns if specified
      if (selectColumns && selectColumns.length > 0) {
        selectColumns.forEach(col => {
          groupedRow[col] = items.map(item => item[col]);
        });
      }

      results.push(groupedRow);
    });

    return results;
  }

  /**
   * Get words grouped by ayah
   */
  public getWordsByAyah(ayahId?: string): any[] {
    const words = this.getTable('words', true);
    const filteredWords = ayahId
      ? words.filter(w => w.ayah_id === ayahId)
      : words;

    const grouped = this.groupDataBy(filteredWords, ['ayah_id']);

    return grouped.map(group => ({
      ayah_id: group.key.ayah_id,
      word_count: group.items.length,
      words: group.items
    }));
  }

  /**
   * Get words grouped by lemma
   */
  public getWordsByLemma(lemma?: string): any[] {
    const words = this.getTable('words', true);
    const filteredWords = lemma
      ? words.filter(w => w.lemma === lemma)
      : words;

    const grouped = this.groupDataBy(filteredWords, ['lemma']);

    return grouped.map(group => ({
      lemma: group.key.lemma,
      occurrence_count: group.items.length,
      words: group.items
    }));
  }

  /**
   * Get words grouped by part of speech (POS)
   */
  public getWordsByPOS(pos?: string): any[] {
    const words = this.getTable('words', true);
    const filteredWords = pos
      ? words.filter(w => w.POS === pos)
      : words;

    const grouped = this.groupDataBy(filteredWords, ['POS']);

    return grouped.map(group => ({
      pos: group.key.POS,
      word_count: group.items.length,
      words: group.items
    }));
  }

  /**
   * Join two tables based on their relationship
   */
  public join(
    leftTable: TableName,
    rightTable: TableName,
    options?: {
      leftColumns?: string[];
      rightColumns?: string[];
      type?: 'inner' | 'left';
    }
  ): JoinResult[] {
    const leftData = this.getTable(leftTable, true);
    const rightData = this.getTable(rightTable, true);

    // Find the relation between tables
    const relationKey = `${leftTable}:${rightTable}`;
    const relations = this.relationIndex.get(relationKey);

    if (!relations || relations.length === 0) {
      throw new Error(`No relation found between ${leftTable} and ${rightTable}`);
    }

    const relation = relations[0];
    const joinType = options?.type || 'inner';

    // Create index for faster lookup
    const rightIndex = new Map<string, any[]>();
    rightData.forEach(row => {
      const key = row[relation.toColumn];
      if (!rightIndex.has(key)) {
        rightIndex.set(key, []);
      }
      rightIndex.get(key)!.push(row);
    });

    const results: JoinResult[] = [];

    leftData.forEach(leftRow => {
      const joinKey = leftRow[relation.fromColumn];
      const rightRows = rightIndex.get(joinKey) || [];

      if (rightRows.length > 0) {
        rightRows.forEach(rightRow => {
          const joined: any = {};

          // Add left table columns
          if (options?.leftColumns) {
            options.leftColumns.forEach(col => {
              joined[`${leftTable}_${col}`] = leftRow[col];
            });
          } else {
            Object.keys(leftRow).forEach(key => {
              joined[`${leftTable}_${key}`] = leftRow[key];
            });
          }

          // Add right table columns
          if (options?.rightColumns) {
            options.rightColumns.forEach(col => {
              joined[`${rightTable}_${col}`] = rightRow[col];
            });
          } else {
            Object.keys(rightRow).forEach(key => {
              joined[`${rightTable}_${key}`] = rightRow[key];
            });
          }

          results.push(joined);
        });
      } else if (joinType === 'left') {
        const joined: any = {};
        Object.keys(leftRow).forEach(key => {
          joined[`${leftTable}_${key}`] = leftRow[key];
        });
        results.push(joined);
      }
    });

    return results;
  }

  /**
   * Get words with their ayah information
   */
  public getWordsWithAyah(): JoinResult[] {
    return this.join('words', 'ayah', {
      leftColumns: ['index', 'word', 'translation', 'ayah_id'],
      rightColumns: ['index', 'text', 'surah', 'surah_index']
    });
  }

  /**
   * Get words with their surah information
   */
  public getWordsWithSurah(): JoinResult[] {
    return this.join('words', 'surah', {
      leftColumns: ['index', 'word', 'translation', 'surah'],
      rightColumns: ['index', 'name', 'latin', 'translated_name']
    });
  }

  /**
   * Get ayahs with their surah information
   */
  public getAyahsWithSurah(): JoinResult[] {
    return this.join('ayah', 'surah', {
      leftColumns: ['index', 'text', 'surah_index'],
      rightColumns: ['index', 'name', 'latin', 'translated_name']
    });
  }

  /**
   * Get muqattaat with their surah information
   */
  public getMuqattaatWithSurah(): JoinResult[] {
    return this.join('muqattaat', 'surah', {
      leftColumns: ['index', 'surah_name', 'phonetic', 'muqaṭṭaāt'],
      rightColumns: ['index', 'name', 'latin', 'revelation_place']
    });
  }

  /**
   * Helper method to group data by specified columns
   */
  private groupDataBy(data: any[], columns: string[]): Array<{ key: any, items: any[] }> {
    const grouped = new Map<string, any[]>();

    data.forEach(row => {
      const keyObj: any = {};
      columns.forEach(col => {
        keyObj[col] = row[col];
      });
      const keyStr = JSON.stringify(keyObj);

      if (!grouped.has(keyStr)) {
        grouped.set(keyStr, []);
      }
      grouped.get(keyStr)!.push(row);
    });

    const results: Array<{ key: any, items: any[] }> = [];
    grouped.forEach((items, keyStr) => {
      results.push({
        key: JSON.parse(keyStr),
        items
      });
    });

    return results;
  }

  /**
   * Get statistics about registered tables
   */
  public getStats(): { [key: string]: any } {
    const stats: any = {
      tables: {},
      relations: this.relations.length,
      activeFilters: {}
    };

    this.tables.forEach((data, name) => {
      const filteredData = this.getTable(name, true);
      stats.tables[name] = {
        totalRows: data.length,
        filteredRows: filteredData.length,
        columns: data.length > 0 ? Object.keys(data[0]) : []
      };
    });

    this.activeFilters.forEach((conditions, table) => {
      stats.activeFilters[table] = conditions.length;
    });

    return stats;
  }

  /**
   * Clear all tables and relations
   */
  public clear(): void {
    this.tables.clear();
    this.relations = [];
    this.relationIndex.clear();
    this.activeFilters.clear();
  }
}