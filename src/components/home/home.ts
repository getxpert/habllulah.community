
import { QuranDB } from '../../services/quran-db.service';
import { AppState } from '../../services/app-state.service';

import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, signal, computed, inject, effect } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

import { PixelItem } from '../../models/pixelitem';
import { colourPalettes } from '../../Libs/colourPalettes';
import { MatIconModule } from '@angular/material/icon';
import { Grammar } from '../grammar/grammar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';


import { Mushaf } from '../mushaf/mushaf';
import { Bookmarks } from '../sidebar/annotation/bookmarks/bookmarks';
import { Search } from '../sidebar/search/search';
import { Analytics } from "../analytics/analytics";
import { Tajweed } from '../tajweed/tajweed';

@Component({
  selector: 'app-home',
  imports: [Mushaf, Bookmarks, Search,
    MatButtonModule, MatCardModule,
    Analytics, MatIconModule, Grammar, MatProgressSpinnerModule, Tajweed],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})

export class Home implements OnInit, OnDestroy {
  palettes: string[] = colourPalettes.colours;

  // ── Panel content selectors ────────────────────────────────
  leftPanel  = signal<string>('mushaf');
  rightPanel = signal<string>('search');

  // ── Split / collapse state ─────────────────────────────────
  splitPercent        = signal(70);
  leftCollapsed       = signal(false);
  rightCollapsed      = signal(false);
  activePortraitPanel = signal<'left' | 'right'>('left');
  isPortrait          = signal(false);
  isSmallPortrait     = signal(false);

  leftPanelSize = computed(() => {
    if (this.isSmallPortrait()) return this.activePortraitPanel() === 'left' ? 100 : 0;
    if (this.leftCollapsed())   return 0;
    if (this.rightCollapsed())  return 100;
    return this.splitPercent();
  });

  rightPanelSize = computed(() => {
    if (this.isSmallPortrait()) return this.activePortraitPanel() === 'right' ? 100 : 0;
    if (this.rightCollapsed())  return 0;
    if (this.leftCollapsed())   return 100;
    return 100 - this.splitPercent();
  });

  leftCollapseIcon = computed(() =>
    this.isPortrait()
      ? (this.leftCollapsed()  ? 'expand_more'  : 'expand_less')
      : (this.leftCollapsed()  ? 'chevron_right' : 'chevron_left'));

  rightCollapseIcon = computed(() =>
    this.isPortrait()
      ? (this.rightCollapsed() ? 'expand_less'  : 'expand_more')
      : (this.rightCollapsed() ? 'chevron_left' : 'chevron_right'));

  firstIcon = computed(() => {
    if (this.isPortrait()) {
      // Portrait: Left button collapses Top (Left panel)
      return this.leftCollapsed() ? 'chevron_right' : 'chevron_left';
    } else {
      // Landscape: Top button collapses Right
      return this.rightCollapsed() ? 'chevron_left' : 'chevron_right';
    }
  });

  secondIcon = computed(() => {
    if (this.isPortrait()) {
      // Portrait: Right button collapses Bottom (Right panel)
      return this.rightCollapsed() ? 'chevron_left' : 'chevron_right';
    } else {
      // Landscape: Bottom button collapses Left
      return this.leftCollapsed() ? 'chevron_right' : 'chevron_left';
    }
  });

  logoVisibleInLeft = computed(() => {
    if (this.isPortrait()) {
      return !this.leftCollapsed(); // Vertical: show in top (left) if visible
    } else {
      return this.rightCollapsed(); // Horizontal: show in left if right is collapsed
    }
  });

  logoVisibleInRight = computed(() => {
    if (this.isPortrait()) {
      return this.leftCollapsed(); // Vertical: show in bottom (right) if top is collapsed
    } else {
      return !this.rightCollapsed(); // Horizontal: show in right if not collapsed
    }
  });

  // ── Resizer drag ───────────────────────────────────────────
  private _dragging = false;

  private _mqPortrait: MediaQueryList | null = null;
  private _mqSmall:    MediaQueryList | null = null;
  private _mqPortraitCb = (e: MediaQueryListEvent) => this.isPortrait.set(e.matches);
  private _mqSmallCb    = (e: MediaQueryListEvent) => this.isSmallPortrait.set(e.matches);

  private _onMouseMove = (e: MouseEvent) => { if (this._dragging) this._updateSplit(e.clientX, e.clientY); };
  private _onMouseUp   = () => { this._dragging = false; document.removeEventListener('mousemove', this._onMouseMove); document.removeEventListener('mouseup', this._onMouseUp); };
  private _onTouchMove = (e: TouchEvent) => { if (this._dragging) { e.preventDefault(); this._updateSplit(e.touches[0].clientX, e.touches[0].clientY); } };
  private _onTouchEnd  = () => { this._dragging = false; document.removeEventListener('touchmove', this._onTouchMove); document.removeEventListener('touchend', this._onTouchEnd); };

  private _updateSplit(cx: number, cy: number) {
    if (this.leftCollapsed()) this.leftCollapsed.set(false);
    if (this.rightCollapsed()) this.rightCollapsed.set(false);

    const ws = document.querySelector('.home-workspace') as HTMLElement;
    if (!ws) return;
    const r = ws.getBoundingClientRect();
    const pct = this.isPortrait()
      ? ((cy - r.top)  / r.height) * 100
      : ((cx - r.left) / r.width)  * 100;
    this.splitPercent.set(Math.max(15, Math.min(85, pct)));
  }

  onResizerMouseDown(e: MouseEvent) {
    e.preventDefault();
    this._dragging = true;
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('mouseup',   this._onMouseUp);
  }

  onResizerTouchStart(e: TouchEvent) {
    e.preventDefault();
    this._dragging = true;
    document.addEventListener('touchmove', this._onTouchMove, { passive: false });
    document.addEventListener('touchend',  this._onTouchEnd);
  }

  toggleLeft() {
    if (this.leftCollapsed()) { this.leftCollapsed.set(false); }
    else { this.leftCollapsed.set(true); this.rightCollapsed.set(false); }
  }

  toggleRight() {
    if (this.rightCollapsed()) { this.rightCollapsed.set(false); }
    else { this.rightCollapsed.set(true); this.leftCollapsed.set(false); }
  }

  collapseFirst() {
    if (this.isPortrait()) this.toggleLeft();
    else this.toggleRight();
  }

  collapseSecond() {
    if (this.isPortrait()) this.toggleRight();
    else this.toggleLeft();
  }


  //cf: CrossFilter = new CrossFilter();
  exampleQueries() {
    // Get words grouped by ayah
    const wordsByAyah = this.quranDB.crossFilter.getWordsByAyah();

    // Get words for a specific ayah
    const wordsInAyah1 = this.quranDB.crossFilter.getWordsByAyah('1');

    // Get words grouped by lemma
    const wordsByLemma = this.quranDB.crossFilter.getWordsByLemma();

    // Get words grouped by POS
    const wordsByPOS = this.quranDB.crossFilter.getWordsByPOS();

    // Get words with their ayah information
    const wordsWithAyah = this.quranDB.crossFilter.getWordsWithAyah();

    // Get words with their surah information
    const wordsWithSurah = this.quranDB.crossFilter.getWordsWithSurah();

    // Custom grouping
    const customGroup = this.quranDB.crossFilter.groupBy({
      table: 'words',
      groupByColumns: ['surah', 'POS'],
      selectColumns: ['word', 'translation']
    });
    console.log(customGroup);
    // Get muqattaat with surah info
    const muqattaatWithSurah = this.quranDB.crossFilter.getMuqattaatWithSurah();
  }

  example1_FilterBySurahs() {
    this.quranDB.crossFilter.clearFilters(); // Clear any existing filters

    // Filter words by surah
    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'surah', operator: 'in', value: ['1', '4', '5'] }
      ]
    });

    const filteredWords = this.quranDB.crossFilter.getTable('words');
    console.log(filteredWords);
    // Get stats
    console.log(this.quranDB.crossFilter.getStats());
  }

  // ============================================
  // EXAMPLE 2: Filter by POS = 'N' (Noun)
  // ============================================
  example2_FilterByPOS() {
    this.quranDB.crossFilter.clearFilters();

    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'POS', operator: 'eq', value: 'N' }
      ]
    });
    this.quranDB.crossFilter.filter({
      table: 'surah',
      conditions: [
        { column: 'index', operator: 'eq', value: '1' }
      ]
    });
    const nouns = this.quranDB.crossFilter.getTable('words');
    const surahs = this.quranDB.crossFilter.getTable('surah');
    console.log("nouns in surah 1", nouns);
    console.log("surahs", surahs);
    // Get first 5 nouns
    /* nouns.slice(0, 5).map(w => ({
      word: w.word,
      translation: w.translation,
      surah: w.surah
    })) */
  }

  // ============================================
  // EXAMPLE 3: Combined Filters - Surahs AND POS
  // ============================================
  example3_CombinedFilters() {
    this.quranDB.crossFilter.clearFilters();

    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'surah', operator: 'in', value: ['1', '4', '5'] },
        { column: 'POS', operator: 'eq', value: 'N' }
      ],
      logic: 'AND' // Both conditions must be true
    });

    const filteredNouns = this.quranDB.crossFilter.getTable('words');
  }

  // ============================================
  // EXAMPLE 4: Count by Lemma (with filters)
  // ============================================
  example4_CountByLemma() {
    this.quranDB.crossFilter.clearFilters();

    // Optional: Apply filters first
    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'POS', operator: 'eq', value: 'N' }
      ]
    });

    const lemmaCounts = this.quranDB.crossFilter.countBy('words', 'lemma');

    // Sort by count descending
    lemmaCounts.sort((a, b) => b.count - a.count);

    return lemmaCounts;
  }

  // ============================================
  // EXAMPLE 5: Advanced Aggregations
  // ============================================
  example5_AdvancedAggregations() {
    this.quranDB.crossFilter.clearFilters();

    // Filter for specific surahs
    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'surah', operator: 'in', value: ['1', '2', '3'] }
      ]
    });

    // Aggregate by surah and POS
    const stats = this.quranDB.crossFilter.aggregate({
      table: 'words',
      groupBy: ['surah', 'POS'],
      aggregations: [
        { type: 'count', alias: 'word_count' },
        { type: 'list', column: 'lemma', alias: 'lemmas' }
      ]
    });
  }

  // ============================================
  // EXAMPLE 6: OR Logic Filters
  // ============================================
  example6_OrLogicFilters() {
    this.quranDB.crossFilter.clearFilters();

    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'POS', operator: 'eq', value: 'N' },
        { column: 'POS', operator: 'eq', value: 'V' }
      ],
      logic: 'OR' // Either condition can be true
    });

    const nounsOrVerbs = this.quranDB.crossFilter.getTable('words');

    // Count by POS
    const posCounts = this.quranDB.crossFilter.countBy('words', 'POS');
  }

  // ============================================
  // EXAMPLE 7: Complex Query - Filtered Join
  // ============================================
  example7_FilteredJoin() {
    this.quranDB.crossFilter.clearFilters();

    // Filter words by POS
    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'POS', operator: 'eq', value: 'N' }
      ]
    });

    // Filter surahs by revelation place
    this.quranDB.crossFilter.filter({
      table: 'surah',
      conditions: [
        { column: 'revelation_place', operator: 'eq', value: 'Makkah' }
      ]
    });

    // Join filtered tables
    const result = this.quranDB.crossFilter.getWordsWithSurah();
  }

  // ============================================
  // EXAMPLE 8: Count Words by Lemma in Specific Surahs
  // ============================================
  example8_LemmaCountInSurahs() {
    this.quranDB.crossFilter.clearFilters();

    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'surah', operator: 'in', value: ['1', '4', '5'] }
      ]
    });

    const lemmaStats = this.quranDB.crossFilter.aggregate({
      table: 'words',
      groupBy: ['lemma'],
      aggregations: [
        { type: 'count', alias: 'total_count' },
        { type: 'list', column: 'surah', alias: 'appears_in_surahs' }
      ]
    });

    // Sort by count
    lemmaStats.sort((a, b) => b.total_count - a.total_count);
  }

  // ============================================
  // EXAMPLE 9: Multiple Filters with Different Logic
  // ============================================
  example9_MixedLogic() {
    this.quranDB.crossFilter.clearFilters();

    // We want: (Surah in [1,2,3]) AND (POS = N OR POS = V)
    // Note: Current implementation handles AND/OR per filter call
    // For complex logic, apply filters in stages or use multiple getTable calls

    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'surah', operator: 'in', value: ['1', '2', '3'] }
      ],
      logic: 'AND'
    });

    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'POS', operator: 'eq', value: 'N' },
        { column: 'POS', operator: 'eq', value: 'V' }
      ],
      logic: 'OR'
    });

    const results = this.quranDB.crossFilter.getTable('words');

    // Group by POS to see breakdown
    const breakdown = this.quranDB.crossFilter.countBy('words', 'POS');
  }

  // ============================================
  // EXAMPLE 10: String Operations
  // ============================================
  example10_StringFilters() {
    this.quranDB.crossFilter.clearFilters();

    // Find words that contain a specific pattern in translation
    this.quranDB.crossFilter.filter({
      table: 'words',
      conditions: [
        { column: 'translation', operator: 'contains', value: 'God' }
      ]
    });

    const wordsAboutGod = this.quranDB.crossFilter.getTable('words');

    // Count by lemma
    const lemmaCount = this.quranDB.crossFilter.countBy('words', 'lemma');
  }

  // ============================================
  // Run all examples
  // ============================================
  runAllExamples() {


    this.example1_FilterBySurahs();
    this.example2_FilterByPOS();
    this.example3_CombinedFilters();
    this.example4_CountByLemma();
    this.example5_AdvancedAggregations();
    this.example6_OrLogicFilters();
    this.example7_FilteredJoin();
    this.example8_LemmaCountInSurahs();
    this.example9_MixedLogic();
    this.example10_StringFilters();
  }


  constructor(public quranDB: QuranDB) {
    console.log('Home constructor');

    // Sync right panel selection to AppState so Mushaf knows when search is active
    const appState = inject(AppState);
    effect(() => {
      appState.activeRightPanel.set(this.rightPanel());
    });

    //this.artxt = this.quranDB.QDB.surah[0].name;
    //this.quranDB.initDB();
    //this.inputText = this.quranDB.QDB.ayah[0].text;
    //this.processText();
    //this.selectedAyah = this.quranDB.QDB.ayah.filter(x => x.surah == '1').map(x => x.text);
    //this.rowData = this.quranDB.QDB.juz;
  }
  async ngOnInit() {
    console.log("Home ngOnInit");

    // Set up orientation / small-screen media queries
    this._mqPortrait = window.matchMedia('(orientation: portrait)');
    this._mqSmall    = window.matchMedia('(orientation: portrait) and (max-width: 600px)');
    this.isPortrait.set(this._mqPortrait.matches);
    this.isSmallPortrait.set(this._mqSmall.matches);
    this._mqPortrait.addEventListener('change', this._mqPortraitCb);
    this._mqSmall.addEventListener('change', this._mqSmallCb);
  }

  ngOnDestroy() {
    this._mqPortrait?.removeEventListener('change', this._mqPortraitCb);
    this._mqSmall?.removeEventListener('change', this._mqSmallCb);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('mouseup',   this._onMouseUp);
    document.removeEventListener('touchmove', this._onTouchMove);
    document.removeEventListener('touchend',  this._onTouchEnd);
  }
}
