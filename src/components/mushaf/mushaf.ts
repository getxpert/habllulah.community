import {
  Component, computed, inject, signal, HostListener,
  OnInit, OnDestroy, ChangeDetectionStrategy, ElementRef, ViewChild, effect
} from '@angular/core';
import { QuranDB } from '../../services/quran-db.service';
import { BookmarkService } from '../../services/bookmark.service';
import {
  AnnotationService, Annotation,
  UNDERLINE_COLORS, COLOR_LABELS
} from '../../services/annotation.service';
import { AppState, MushafNavigationCommand } from '../../services/app-state.service';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CommonModule } from '@angular/common';
import { AyahCsvRow, SurahCsvRow, WordCsvRow } from '../../models/CSVs';

export interface PageAyahItem {
  ayah: AyahCsvRow;
  surahIndex: number;         // 0-based
  ayahIndexInSurah: number;   // 0-based
  globalAyahNumber: number;
  words: WordCsvRow[];
  isFirstInSurah: boolean;
}

@Component({
  selector: 'app-mushaf',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatFormFieldModule, MatSelectModule,
    MatCardModule, MatIconModule, MatButtonModule, MatInputModule,
    MatTooltipModule
  ],
  templateUrl: './mushaf.html',
  styleUrl: './mushaf.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Mushaf implements OnInit, OnDestroy {

  public quranDB = inject(QuranDB);
  public bookmarkService = inject(BookmarkService);
  public annotationService = inject(AnnotationService);
  public appState = inject(AppState);

  @ViewChild('pageScroll') pageScrollRef!: ElementRef<HTMLElement>;

  // ===== Navigation highlight state (from AppState commands) =====
  navUnderlineAyahs = signal<Set<string>>(new Set());
  navHighlightWords = signal<Set<string>>(new Set());
  /** Tracks min/max word indices per ayah for continuous highlight spans */
  navHighlightRanges = signal<Map<string, { min: number; max: number }>>(new Map());
  private _lastNavTs = 0;

  // ===== Search highlighting on current page =====
  searchWordSet = computed(() => {
    if (this.appState.activeRightPanel() !== 'search') return new Set<string>();
    const items = this.appState.searchHighlightWords();
    const page = this.currentPage();
    const ayahs = this.quranDB.QDB?.ayah || [];
    // Build a set of page-visible search word keys
    const set = new Set<string>();
    for (const w of items) {
      // Find page for this word
      const target = ayahs.find(
        a => parseInt(a.surah, 10) === w.surah && parseInt(a.surah_index, 10) === w.ayah
      );
      if (target && parseInt(target.page, 10) === page) {
        set.add(`${w.surah - 1}-${w.ayah - 1}-${w.wordIndex}`);
      }
    }
    return set;
  });

  // ===== Font =====
  fonts = ['Calibri', 'KFC_naskh', 'me_quran', 'PDMS_Saleem', 'Scheherazade', 'AlMajeed'];
  selectedFont = signal<string>('Calibri');
  onFontChange(font: string) { this.selectedFont.set(font); }

  // ===== Page navigation =====
  currentPage = signal<number>(1);
  readonly totalPages = 604;

  // ===== Dropdown open state =====
  pageDropdownOpen = signal<boolean>(false);
  surahDropdownOpen = signal<boolean>(false);
  juzDropdownOpen = signal<boolean>(false);
  fontDropdownOpen = signal<boolean>(false);

  // ===== Source data shortcuts =====
  surahList = computed(() => this.quranDB.QDB?.surah || []);
  juzList = computed(() => this.quranDB.QDB?.juz || []);

  // ===== Precomputed word map =====
  wordsMap = computed(() => {
    const words = this.quranDB.QDB?.words || [];
    const map = new Map<string, WordCsvRow[]>();
    for (const w of words) {
      const key = `${w.surah}-${w.ayah}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(w);
    }
    return map;
  });

  // ===== Precomputed: page → start page number for each surah (0-based index → page) =====
  surahFirstPage = computed(() => {
    const ayahs = this.quranDB.QDB?.ayah || [];
    const map = new Map<number, number>(); // surahIndex (0-based) → first page
    for (const a of ayahs) {
      const si = parseInt(a.surah, 10) - 1;
      const pg = parseInt(a.page, 10);
      if (!map.has(si)) map.set(si, pg);
    }
    return map;
  });

  // ===== Precomputed: juz index (0-based) → first page =====
  juzFirstPage = computed(() => {
    const ayahs = this.quranDB.QDB?.ayah || [];
    const map = new Map<number, number>(); // juzIndex (0-based) → first page
    for (const a of ayahs) {
      const ji = parseInt(a.juz, 10) - 1;
      const pg = parseInt(a.page, 10);
      if (!map.has(ji)) map.set(ji, pg);
    }
    return map;
  });

  // ===== Global ayah number offset per ayah (1-based index = position in full quran) =====
  globalAyahMap = computed(() => {
    const ayahs = this.quranDB.QDB?.ayah || [];
    // key = "surah-surah_index" → global 1-based number
    const map = new Map<string, number>();
    for (let i = 0; i < ayahs.length; i++) {
      map.set(`${ayahs[i].surah}-${ayahs[i].surah_index}`, i + 1);
    }
    return map;
  });

  // ===== Ayahs on current page =====
  pageAyahs = computed((): PageAyahItem[] => {
    const ayahs = this.quranDB.QDB?.ayah || [];
    if (!ayahs.length) return [];
    const page = this.currentPage();
    const wMap = this.wordsMap();
    const gMap = this.globalAyahMap();

    const items: PageAyahItem[] = [];
    let prevSurah = '';

    for (const a of ayahs) {
      if (a.page !== String(page)) continue;
      const si = parseInt(a.surah, 10) - 1;
      const ai = parseInt(a.surah_index, 10) - 1;
      const isFirstInSurah = a.surah !== prevSurah;
      prevSurah = a.surah;
      const words = wMap.get(`${a.surah}-${a.surah_index}`) || [];
      const globalNum = gMap.get(`${a.surah}-${a.surah_index}`) || 0;
      items.push({ ayah: a, surahIndex: si, ayahIndexInSurah: ai, globalAyahNumber: globalNum, words, isFirstInSurah });
    }
    return items;
  });

  // ===== Page header info =====
  pageHeaderInfo = computed(() => {
    const items = this.pageAyahs();
    if (!items.length) return { juzNum: 0, juzName: '', surahNames: '', surahs: [] as SurahCsvRow[] };
    const surahs = this.surahList();
    const first = items[0];
    const juzNum = parseInt(first.ayah.juz, 10);
    const juzRow = this.juzList()[juzNum - 1];
    const juzName = juzRow?.name || `Juz ${juzNum}`;

    // Distinct surahs on this page (ordered)
    const seen = new Set<number>();
    const pageSurahs: SurahCsvRow[] = [];
    for (const it of items) {
      if (!seen.has(it.surahIndex)) {
        seen.add(it.surahIndex);
        if (surahs[it.surahIndex]) pageSurahs.push(surahs[it.surahIndex]);
      }
    }
    const surahNames = pageSurahs.map(s => s.name).join(' · ');
    return { juzNum, juzName, surahNames, surahs: pageSurahs };
  });

  // ===== Navigation =====
  goToPage(n: number) {
    const p = Math.max(1, Math.min(this.totalPages, n));
    this.currentPage.set(p);
    this.appState.updateCurrentPageManual(p);
    // Clear nav highlights when user manually navigates away
    this.navUnderlineAyahs.set(new Set());
    this.navHighlightWords.set(new Set());
    this.navHighlightRanges.set(new Map());
    this.closeAllDropdowns();
    this.pageScrollRef?.nativeElement?.scrollTo({ top: 0 });
  }

  nextPage() { this.goToPage(this.currentPage() + 1); }
  prevPage() { this.goToPage(this.currentPage() - 1); }

  goToSurah(surahIndex: number) {
    const pg = this.surahFirstPage().get(surahIndex);
    if (pg) this.goToPage(pg);
    else this.closeAllDropdowns();
  }

  goToJuz(juzIndex: number) {
    const pg = this.juzFirstPage().get(juzIndex);
    if (pg) this.goToPage(pg);
    else this.closeAllDropdowns();
  }

  // ===== Dropdown helpers =====
  scrollToActiveItem(dropdownClassName: string) {
    setTimeout(() => {
      const container = document.querySelector(`.${dropdownClassName} .dropdown-scroll`) as HTMLElement;
      const active = container?.querySelector('.active') as HTMLElement;
      if (container && active) {
        container.scrollTop = active.offsetTop - container.offsetTop;
      }
    }, 0);
  }

  togglePageDropdown() {
    const was = this.pageDropdownOpen();
    this.closeAllDropdowns();
    this.pageDropdownOpen.set(!was);
    if (!was) this.scrollToActiveItem('page-dropdown');
  }

  toggleSurahDropdown() {
    const was = this.surahDropdownOpen();
    this.closeAllDropdowns();
    this.surahDropdownOpen.set(!was);
    if (!was) this.scrollToActiveItem('surah-dropdown');
  }

  toggleJuzDropdown() {
    const was = this.juzDropdownOpen();
    this.closeAllDropdowns();
    this.juzDropdownOpen.set(!was);
    if (!was) this.scrollToActiveItem('juz-dropdown');
  }

  toggleFontDropdown() {
    const was = this.fontDropdownOpen();
    this.closeAllDropdowns();
    this.fontDropdownOpen.set(!was);
  }

  closeAllDropdowns() {
    this.pageDropdownOpen.set(false);
    this.surahDropdownOpen.set(false);
    this.juzDropdownOpen.set(false);
    this.fontDropdownOpen.set(false);
  }

  // Page list for dropdown (1–604)
  readonly pageNumbers = Array.from({ length: 604 }, (_, i) => i + 1);

  // ===== Page jump input =====
  pageInputValue = signal<string>('');
  onPageInputJump(val: string) {
    const n = parseInt(val, 10);
    if (!isNaN(n)) this.goToPage(n);
  }

  // ===== Comments for current page surahs =====
  currentComments = computed(() => {
    const items = this.pageAyahs();
    const seen = new Set<number>();
    const comments: ReturnType<AnnotationService['getAllComments']> = [];
    for (const it of items) {
      if (!seen.has(it.surahIndex)) {
        seen.add(it.surahIndex);
        comments.push(...this.annotationService.getAllComments(it.surahIndex));
      }
    }
    return comments;
  });

  // ===== Colours =====
  underlineColors = UNDERLINE_COLORS;
  colorLabels = COLOR_LABELS;

  // ===== Selection & Context Menu =====
  currentSelection = signal<{
    surahIndex: number; ayahIndex: number;
    startWordIndex: number; endWordIndex: number; text: string;
  } | null>(null);
  contextMenuVisible = signal<boolean>(false);
  contextMenuPosition = signal<{ x: number; y: number }>({ x: 0, y: 0 });

  // ===== Comment dialog =====
  commentDialogOpen = signal<boolean>(false);
  commentHeading = signal<string>('');
  commentText = signal<string>('');
  editingAnnotation = signal<Annotation | null>(null);

  constructor() {
    // Listen to navigation commands from AppState (must be in injection context)
    effect(() => {
      const cmd = this.appState.navigationCommand();
      if (!cmd || cmd.ts === this._lastNavTs) return;
      this._lastNavTs = cmd.ts;
      this._applyNavigationCommand(cmd);
    });
  }

  ngOnInit() {
    // Restore last-read page
    const lastPage = this.appState.getLastReadPage();
    if (lastPage > 0 && lastPage <= this.totalPages) {
      this.currentPage.set(lastPage);
    }
  }

  private _applyNavigationCommand(cmd: MushafNavigationCommand) {
    // Jump to the requested page (programmatic — does NOT update last-read)
    const p = Math.max(1, Math.min(this.totalPages, cmd.page));
    this.currentPage.set(p);
    this.appState.updateCurrentPageProgrammatic(p);
    this.closeAllDropdowns();
    this.pageScrollRef?.nativeElement?.scrollTo({ top: 0 });

    // Build highlight / underline sets and ranges
    const underlines = new Set<string>();
    const highlights = new Set<string>();
    const ranges = new Map<string, { min: number; max: number }>();

    if (cmd.underlineAyahs) {
      for (const a of cmd.underlineAyahs) {
        underlines.add(`${a.surahIndex}-${a.ayahIndex}`);
      }
    }
    if (cmd.highlightWords) {
      for (const w of cmd.highlightWords) {
        highlights.add(`${w.surahIndex}-${w.ayahIndex}-${w.wordIndex}`);
        underlines.add(`${w.surahIndex}-${w.ayahIndex}`);
        // Track range per ayah for continuous span
        const rKey = `${w.surahIndex}-${w.ayahIndex}`;
        const existing = ranges.get(rKey);
        if (existing) {
          existing.min = Math.min(existing.min, w.wordIndex);
          existing.max = Math.max(existing.max, w.wordIndex);
        } else {
          ranges.set(rKey, { min: w.wordIndex, max: w.wordIndex });
        }
      }
    }

    this.navUnderlineAyahs.set(underlines);
    this.navHighlightWords.set(highlights);
    this.navHighlightRanges.set(ranges);
  }

  /** Check if an ayah should be underlined from a navigation command */
  isNavUnderlined(surahIndex: number, ayahIndex: number): boolean {
    return this.navUnderlineAyahs().has(`${surahIndex}-${ayahIndex}`);
  }

  /** Check if a word should be highlighted from a navigation command */
  isNavHighlighted(surahIndex: number, ayahIndex: number, wordIndex: number): boolean {
    return this.navHighlightWords().has(`${surahIndex}-${ayahIndex}-${wordIndex}`);
  }

  /** Returns CSS class for continuous highlight span positioning */
  getNavHighlightPosition(surahIndex: number, ayahIndex: number, wordIndex: number): string {
    const range = this.navHighlightRanges().get(`${surahIndex}-${ayahIndex}`);
    if (!range) return '';
    if (range.min === range.max) return 'nav-highlight-single';
    if (wordIndex === range.min) return 'nav-highlight-start';
    if (wordIndex === range.max) return 'nav-highlight-end';
    if (wordIndex > range.min && wordIndex < range.max) return 'nav-highlight-mid';
    return '';
  }

  /** Check if a word is in the current search results on this page */
  isSearchHighlighted(surahIndex: number, ayahIndex: number, wordIndex: number): boolean {
    return this.searchWordSet().has(`${surahIndex}-${ayahIndex}-${wordIndex}`);
  }

  ngOnDestroy() {
    if (this.selectionTimeout) clearTimeout(this.selectionTimeout);
  }

  // ===== Document click → close menus / dropdowns =====
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const t = event.target as HTMLElement;
    // Close context menu if outside
    if (!t.closest('.quran-context-menu') && this.contextMenuVisible()) {
      if (!t.closest('.word-item')) {
        this.contextMenuVisible.set(false);
        window.getSelection()?.removeAllRanges();
        this.currentSelection.set(null);
      }
    }
    // Close dropdowns if clicking outside header nav
    if (!t.closest('.mushaf-page-header')) {
      this.closeAllDropdowns();
    }
  }

  // ===== Keyboard navigation =====
  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    if (this.commentDialogOpen()) return;
    if ((event.target as HTMLElement).tagName === 'INPUT' || (event.target as HTMLElement).tagName === 'TEXTAREA') return;
    if (event.key === 'ArrowRight') { this.prevPage(); }  // RTL: right = prev
    if (event.key === 'ArrowLeft') { this.nextPage(); }   // RTL: left = next
  }

  hexToRgba(hex: string, alpha: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // ===== Word click =====
  onWordClick(event: MouseEvent) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      const target = event.currentTarget as HTMLElement;
      const range = document.createRange();
      range.selectNodeContents(target);
      sel?.removeAllRanges();
      sel?.addRange(range);
      this.handleSelection();
    }
  }

  private selectionTimeout: any;

  handleSelection(forcedX?: number, forcedY?: number) {
    if (this.selectionTimeout) clearTimeout(this.selectionTimeout);
    const timeout = window.matchMedia('(pointer: coarse)').matches ? 150 : 50;
    this.selectionTimeout = setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.toString().trim().length) {
        if (forcedX === undefined) {
           this.currentSelection.set(null);
           this.contextMenuVisible.set(false);
        }
        return;
      }
      const startEl = selection.anchorNode?.parentElement?.closest('.word-item') as HTMLElement;
      const endEl = selection.focusNode?.parentElement?.closest('.word-item') as HTMLElement;

      if (startEl && endEl) {
        const sSurah = parseInt(startEl.getAttribute('data-surah') || '-1', 10);
        const sAyah = parseInt(startEl.getAttribute('data-ayah') || '-1', 10);
        const sWord = parseInt(startEl.getAttribute('data-word') || '-1', 10);
        const eSurah = parseInt(endEl.getAttribute('data-surah') || '-1', 10);
        const eAyah = parseInt(endEl.getAttribute('data-ayah') || '-1', 10);
        const eWord = parseInt(endEl.getAttribute('data-word') || '-1', 10);

        if (sSurah === eSurah && sAyah === eAyah && sSurah !== -1) {
          const startWord = Math.min(sWord, eWord);
          const endWord = Math.max(sWord, eWord);
          
          // Get exact words from wordsMap and join with standard spaces
          const wMap = this.wordsMap();
          const wordsArray = wMap.get(`${sSurah + 1}-${sAyah + 1}`) || [];
          let selectedText = '';
          if (wordsArray.length > 0 && startWord >= 0 && endWord < wordsArray.length) {
            const selectedWords = wordsArray.slice(startWord, endWord + 1);
            selectedText = selectedWords.map(w => w.word).join(' ');
          } else {
            selectedText = selection.toString().trim(); // Fallback
          }

          this.currentSelection.set({
            surahIndex: sSurah, ayahIndex: sAyah,
            startWordIndex: startWord,
            endWordIndex: endWord,
            text: selectedText
          });
          try {
            if (forcedX !== undefined && forcedY !== undefined) {
               this.contextMenuPosition.set({ x: forcedX, y: forcedY });
               this.contextMenuVisible.set(true);
            } else {
               const range = selection.getRangeAt(0);
               const rect = range.getBoundingClientRect();
               if (rect.width > 0) {
                 const isTouch = window.matchMedia('(pointer: coarse)').matches;
                 const mh = 160;
                 let y = rect.bottom + 10;
                 if (isTouch || y + mh > window.innerHeight) {
                   y = rect.top - mh - 10; if (y < 0) y = 10;
                 }
                 this.contextMenuPosition.set({
                   x: Math.max(10, Math.min(rect.left + rect.width / 2, window.innerWidth - 210)), 
                   y
                 });
                 this.contextMenuVisible.set(true);
               }
            }
          } catch (_) { }
        } else { if (forcedX === undefined) this.currentSelection.set(null); }
      } else { if (forcedX === undefined) this.currentSelection.set(null); }
    }, timeout);
  }

  onContextMenu(event: MouseEvent) {
    event.preventDefault(); // Always prevent native context menu
    const sel = window.getSelection();
    const target = event.target as HTMLElement;
    const wordTarget = target.closest('.word-item') as HTMLElement;

    // If there's an existing selection that contains the right-clicked node, show menu at cursor
    if (sel && !sel.isCollapsed && sel.containsNode(target, true)) {
       this.handleSelection(event.clientX, event.clientY);
       return;
    }

    // Otherwise, if right-clicked on a word, select the word first
    if (wordTarget) {
      const range = document.createRange();
      range.selectNodeContents(wordTarget);
      sel?.removeAllRanges();
      sel?.addRange(range);
      this.handleSelection(event.clientX, event.clientY);
    } else {
      // Right-clicked outside any word
      this.contextMenuVisible.set(false);
      this.currentSelection.set(null);
      sel?.removeAllRanges();
    }
  }

  // ===== Context Menu Actions =====
  private selSurahName(): string {
    const s = this.currentSelection();
    return s ? this.surahList()[s.surahIndex]?.name || '' : '';
  }

  applyHighlight(ci: number) {
    const s = this.currentSelection();
    if (s) this.annotationService.addHighlight(s.surahIndex, s.ayahIndex, s.startWordIndex, s.endWordIndex, s.text, ci, this.selSurahName());
    this.closeContextMenuAndSelection();
  }

  applyUnderline(ci: number) {
    const s = this.currentSelection();
    if (s) this.annotationService.addUnderline(s.surahIndex, s.ayahIndex, s.startWordIndex, s.endWordIndex, s.text, ci, this.selSurahName());
    this.closeContextMenuAndSelection();
  }

  clearSelectionAnnotations() {
    const s = this.currentSelection();
    if (s) {
      const h = this.annotationService.getHighlightsForWord(s.surahIndex, s.ayahIndex, s.startWordIndex);
      const u = this.annotationService.getUnderlinesForWord(s.surahIndex, s.ayahIndex, s.startWordIndex);
      [...h, ...u].forEach(a => this.annotationService.removeAnnotation(a.id));
    }
    this.closeContextMenuAndSelection();
  }

  openCommentFromMenu() {
    if (this.currentSelection()) {
      this.editingAnnotation.set(null);
      this.commentHeading.set(''); this.commentText.set('');
      this.commentDialogOpen.set(true);
      this.contextMenuVisible.set(false);
    }
  }

  closeContextMenuAndSelection() {
    this.contextMenuVisible.set(false);
    this.currentSelection.set(null);
    window.getSelection()?.removeAllRanges();
  }

  // ===== Annotation getters =====
  getWordHighlightStyles(si: number, ai: number, wi: number): string {
    const h = this.annotationService.getHighlightsForWord(si, ai, wi);
    if (!h.length) return 'transparent';
    return h.map(x => {
      const rgba = this.hexToRgba(UNDERLINE_COLORS[x.colorIndex], 0.3);
      return `linear-gradient(${rgba}, ${rgba})`;
    }).join(', ');
  }

  getWordUnderlineStyles(si: number, ai: number, wi: number): string {
    const u = this.annotationService.getUnderlinesForWord(si, ai, wi);
    if (!u.length) return 'none';
    return u.map((x, i) => `0 ${(i + 1) * 4}px 0 0 ${UNDERLINE_COLORS[x.colorIndex]}`).join(', ');
  }

  hasComment(si: number, ai: number, wi: number): boolean {
    return this.annotationService.getCommentsForWord(si, ai, wi).length > 0;
  }

  // ===== Comment Dialog =====
  saveComment() {
    const ed = this.editingAnnotation();
    if (ed) {
      this.annotationService.updateAnnotation(ed.id, { heading: this.commentHeading(), text: this.commentText() });
    } else {
      const s = this.currentSelection();
      if (s) {
        this.annotationService.addUnderline(s.surahIndex, s.ayahIndex, s.startWordIndex, s.endWordIndex,
          s.text, 0, this.selSurahName(), this.commentHeading(), this.commentText());
      }
    }
    this.commentDialogOpen.set(false);
    this.editingAnnotation.set(null);
    this.closeContextMenuAndSelection();
  }

  cancelComment() { this.commentDialogOpen.set(false); this.editingAnnotation.set(null); }
  deleteComment(a: Annotation) { this.annotationService.removeAnnotation(a.id); }
  editComment(a: Annotation) {
    this.editingAnnotation.set(a);
    this.commentHeading.set(a.heading || '');
    this.commentText.set(a.text || '');
    this.commentDialogOpen.set(true);
  }

  // ===== Bookmarks =====
  toggleBookmark(si: number, ai: number) {
    this.bookmarkService.toggleBookmark(si, ai, this.surahList()[si]?.name || '');
  }

  isBookmarked(si: number, ai: number): boolean {
    return this.bookmarkService.isBookmarked(si, ai);
  }

  getSurahFontName(surahIndex: number): string {
    const num = (surahIndex + 1).toString().padStart(3, '0');
    return `surah${num} surah-icon`;
  }

  trackByAyah(_index: number, item: PageAyahItem) {
    return `${item.surahIndex}-${item.ayahIndexInSurah}`;
  }
}
