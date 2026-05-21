import { inject, Injectable, signal } from '@angular/core';
import { iQuranDB } from '../models/CSVs';
import { DataService } from './data.service';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

// ── New unified engine
import { AdvancedRelationalSearchService } from '../Libs/search-crossfilter';

/**
 * QuranDB — central data store and engine initialisation point.
 *
 * Migration notes (from old CrossFilter):
 *  - `this.crossFilter`  is now `this.arss.engine`  for low-level access.
 *  - `this.arss`         is the new recommended API for all consumers.
 *  - The old CrossFilter class is kept in crossfilter.ts for backwards
 *    compatibility but is no longer instantiated here.
 */
@Injectable({
  providedIn: 'root',
})
export class QuranDB {

  constructor(private dataService: DataService, private router: Router) {
    console.log('QuranDB constructor');
    this.initDB();
  }

  authService = inject(AuthService);

  /** Full raw dataset as loaded from CSV files. */
  public QDB!: iQuranDB;

  /**
   * The unified Advanced Relational Search Service.
   * Use this as the single source-of-truth for filtering, search, and analytics.
   */
  public arss = inject(AdvancedRelationalSearchService);

  /**
   * Legacy alias — keeps existing analytics.ts code working during migration.
   * Points to the engine's underlying CrossFilterEngine which exposes the
   * same `countBy` / `getTable` (via `getFilteredData`) API.
   *
   * @deprecated Use `this.arss` directly.
   */
  public get crossFilter() {
    return new LegacyCrossFilterAdapter(this.arss);
  }

  public signals = {
    readingSurahIndex:   signal<number>(0),
    currentAyahInSurah: signal<number>(0),
    globalAyahNumber:   signal<number>(1),
  };

  public status = signal<string>('Initializing QuranDB...');
  public ready  = signal<boolean>(false);

  // ─────────────────────────────────────────────────────────────────────────
  // INIT
  // ─────────────────────────────────────────────────────────────────────────

  initDB() {
    this.status.set('Loading data...');
    this.dataService.getAllData().subscribe((data) => {

      this.QDB = data;
      this.status.set('Search engine initialising...');
      this.initEngine();
      this.status.set('Starting...');
      this.authService.activate();
      this.ready.set(true);
    });
  }

  private initEngine(): void {
    const arss = this.arss;

    // ── Register tables
    arss.registerTables({
      juz:       this.QDB.juz,
      surah:     this.QDB.surah,
      ayah:      this.QDB.ayah,
      words:     this.QDB.words,
      muqattaat: this.QDB.muqattaat,
    });

    // ── Register bidirectional relationships
    arss.addRelationships([
      // words ↔ ayah
      { sourceTable: 'words', sourceKey: 'ayah_id', targetTable: 'ayah',  targetKey: 'index',  bidirectional: true },
      // words ↔ surah
      { sourceTable: 'words', sourceKey: 'surah',   targetTable: 'surah', targetKey: 'index',  bidirectional: true },
      // words ↔ juz
      { sourceTable: 'words', sourceKey: 'juz',     targetTable: 'juz',   targetKey: 'index',  bidirectional: true },
      // ayah ↔ surah
      { sourceTable: 'ayah',  sourceKey: 'surah',   targetTable: 'surah', targetKey: 'index',  bidirectional: true },
      // ayah ↔ juz
      { sourceTable: 'ayah',  sourceKey: 'juz',     targetTable: 'juz',   targetKey: 'index',  bidirectional: true },
      // muqattaat ↔ surah
      { sourceTable: 'muqattaat', sourceKey: 'surah', targetTable: 'surah', targetKey: 'index', bidirectional: true },
    ]);

    console.log('AdvancedRelationalSearchService initialised!');
    console.log(arss.getStats());
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// LEGACY ADAPTER
// Keeps home.ts demo methods and any other old callers working without change.
// Remove once all consumers migrate to `arss` directly.
// ─────────────────────────────────────────────────────────────────────────────

class LegacyCrossFilterAdapter {
  constructor(private arss: AdvancedRelationalSearchService) {}

  getTable(name: string, applyFilters = true, ignoreColumn?: string): any[] {
    if (!applyFilters) return this.arss.getFullData(name);
    return this.arss.getFilteredData(name, ignoreColumn);
  }

  countBy(table: string, column: string, ignoreOwnFilter = false): any[] {
    return this.arss.countBy(table, column, ignoreOwnFilter);
  }

  filter(options: { table: string; conditions: any[]; logic?: 'AND' | 'OR' }): this {
    for (const c of options.conditions) {
      this.arss.addFilter(options.table, {
        column: c.column, operator: c.operator, value: c.value,
        logic: options.logic ?? 'AND',
      } as any);
    }
    return this;
  }

  clearFilters(table?: string): this {
    this.arss.clearFilters(table);
    return this;
  }

  aggregate(opts: { table: string; groupBy: string[]; aggregations: any[] }): any[] {
    return this.arss.aggregate(opts as any);
  }

  groupBy(opts: { table: string; groupByColumns: string[]; selectColumns?: string[] }): any[] {
    const data = this.arss.getFilteredData(opts.table) as any[];
    const groups = new Map<string, any[]>();
    for (const row of data) {
      const key = opts.groupByColumns.map(c => row[c]).join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    }
    const results: any[] = [];
    groups.forEach((items, key) => {
      const keyParts = key.split('|');
      const r: any = { _count: items.length, _items: items };
      opts.groupByColumns.forEach((col, i) => { r[col] = keyParts[i]; });
      opts.selectColumns?.forEach(col => { r[col] = items.map((it: any) => it[col]); });
      results.push(r);
    });
    return results;
  }

  getWordsByAyah(ayahId?: string): any[] {
    const words = this.arss.getFilteredData('words') as any[];
    const filtered = ayahId ? words.filter(w => w.ayah_id === ayahId) : words;
    const groups = new Map<string, any[]>();
    for (const w of filtered) {
      if (!groups.has(w.ayah_id)) groups.set(w.ayah_id, []);
      groups.get(w.ayah_id)!.push(w);
    }
    return Array.from(groups.entries()).map(([id, ws]) => ({ ayah_id: id, word_count: ws.length, words: ws }));
  }

  getWordsByLemma(lemma?: string): any[] {
    const words = this.arss.getFilteredData('words') as any[];
    const filtered = lemma ? words.filter(w => w.lemma === lemma) : words;
    const groups = new Map<string, any[]>();
    for (const w of filtered) {
      if (!groups.has(w.lemma)) groups.set(w.lemma, []);
      groups.get(w.lemma)!.push(w);
    }
    return Array.from(groups.entries()).map(([l, ws]) => ({ lemma: l, occurrence_count: ws.length, words: ws }));
  }

  getWordsByPOS(pos?: string): any[] {
    const words = this.arss.getFilteredData('words') as any[];
    const filtered = pos ? words.filter(w => w.POS === pos) : words;
    const groups = new Map<string, any[]>();
    for (const w of filtered) {
      if (!groups.has(w.POS)) groups.set(w.POS, []);
      groups.get(w.POS)!.push(w);
    }
    return Array.from(groups.entries()).map(([p, ws]) => ({ pos: p, word_count: ws.length, words: ws }));
  }

  getWordsWithAyah(): any[] {
    const words = this.arss.getFilteredData('words') as any[];
    const ayahs = this.arss.getFullData('ayah') as any[];
    const ayahMap = new Map(ayahs.map(a => [a.index, a]));
    return words.map(w => {
      const a = ayahMap.get(w.ayah_id) || {};
      return { words_index: w.index, words_word: w.word, words_translation: w.translation, words_ayah_id: w.ayah_id, ayah_index: a.index, ayah_text: a.text, ayah_surah: a.surah, ayah_surah_index: a.surah_index };
    });
  }

  getWordsWithSurah(): any[] {
    const words  = this.arss.getFilteredData('words') as any[];
    const surahs = this.arss.getFullData('surah') as any[];
    const surahMap = new Map(surahs.map(s => [s.index, s]));
    return words.map(w => {
      const s = surahMap.get(w.surah) || {};
      return { words_index: w.index, words_word: w.word, words_translation: w.translation, words_surah: w.surah, surah_index: s.index, surah_name: s.name, surah_latin: s.latin, surah_translated_name: s.translated_name };
    });
  }

  getMuqattaatWithSurah(): any[] {
    const muqs   = this.arss.getFilteredData('muqattaat') as any[];
    const surahs = this.arss.getFullData('surah') as any[];
    const surahMap = new Map(surahs.map(s => [s.index, s]));
    return muqs.map(m => {
      const s = surahMap.get(m.surah) || {};
      return { muqattaat_index: m.index, muqattaat_surah_name: m.surah_name, muqattaat_phonetic: m.phonetic, muqattaat_letters: m.muqattaat, surah_index: s.index, surah_name: s.name, surah_latin: s.latin, surah_revelation_place: s.revelation_place };
    });
  }

  getStats(): Record<string, any> {
    return this.arss.getStats();
  }
}

