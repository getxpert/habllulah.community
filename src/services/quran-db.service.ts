import { inject, Injectable, signal } from '@angular/core';
import { iQuranDB } from '../models/CSVs';
import { DataService } from './data.service';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

// ── New unified engine
import { AdvancedRelationalSearchService } from '../Libs/search-crossfilter';

/**
 * QuranDB — central data store and engine initialisation point.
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
