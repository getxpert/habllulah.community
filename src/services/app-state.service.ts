import { Injectable, signal, computed, effect } from '@angular/core';

// ─── Word reference: points to a specific word in the Mushaf ──────────
export interface WordRef {
  surah: number;        // 1-based surah number
  ayah: number;         // 1-based ayah number within the surah
  wordIndex?: number;   // 0-based word position within the ayah
  page: number;         // Mushaf page number (1–604)
  word?: string;        // The Arabic word text (display only)
  translation?: string; // English translation (display only)
}

// ─── A named list of word references ──────────────────────────────────
export type WordListCategory =
  | 'search'
  | 'analytics'
  | 'muqattaat'
  | 'rukuh'
  | 'sujood'
  | 'grammar'
  | 'bookmarks'
  | 'notes'
  | 'custom';

export interface WordList {
  id: string;
  name: string;
  category: WordListCategory;
  words: WordRef[];
  timestamp: number;
}

// ─── Navigation command – tells the Mushaf where to jump ──────────────
export interface MushafNavigationCommand {
  page: number;
  /** Ayahs to underline (surahIndex 0-based, ayahIndex 0-based) */
  underlineAyahs?: { surahIndex: number; ayahIndex: number }[];
  /** Individual words to highlight (surahIndex 0-based, ayahIndex 0-based, wordIndex 0-based) */
  highlightWords?: { surahIndex: number; ayahIndex: number; wordIndex: number }[];
  /** Source that triggered this navigation */
  source?: string;
  /** Unique timestamp so repeated clicks on the same item still fire */
  ts: number;
}

// ─── Last-read bookmark persisted to localStorage ─────────────────────
export interface LastRead {
  page: number;
  timestamp: number;
}

const LAST_READ_KEY = 'darsulquran_last_read';
const WORD_LISTS_KEY = 'darsulquran_word_lists';

@Injectable({ providedIn: 'root' })
export class AppState {

  // ── 1. Current visible Mushaf page ────────────────────────────────
  readonly currentPage = signal<number>(1);

  // ── 2. Collection of word lists ───────────────────────────────────
  readonly wordLists = signal<WordList[]>([]);

  // ── 3. Navigation command (Mushaf listens to this) ────────────────
  readonly navigationCommand = signal<MushafNavigationCommand | null>(null);

  // ── 4. Active word list (currently displayed in sidebar grid) ──────
  readonly activeWordListId = signal<string | null>(null);

  readonly activeWordList = computed(() => {
    const id = this.activeWordListId();
    if (!id) return null;
    return this.wordLists().find(l => l.id === id) ?? null;
  });

  // ── 5. Last-read bookmark ─────────────────────────────────────────
  readonly lastRead = signal<LastRead | null>(null);

  // ── 6. Active right panel (so Mushaf knows when search is visible) ─
  readonly activeRightPanel = signal<string>('search');

  // ── 7. Current search result words (for highlighting on visible page) ─
  readonly searchHighlightWords = signal<{ surah: number; ayah: number; wordIndex: number }[]>([]);

  constructor() {
    // Restore last-read from localStorage
    this._loadLastRead();
    // Restore word lists from localStorage
    this._loadWordLists();

    // Persist last-read whenever it changes
    effect(() => {
      const lr = this.lastRead();
      if (lr) {
        localStorage.setItem(LAST_READ_KEY, JSON.stringify(lr));
      }
    });

    // Persist word lists whenever they change
    effect(() => {
      const lists = this.wordLists();
      localStorage.setItem(WORD_LISTS_KEY, JSON.stringify(lists));
    });
  }

  // ── Navigation helpers ────────────────────────────────────────────

  /**
   * Navigate to a specific page, optionally highlighting words / underlining ayahs.
   */
  navigateToPage(cmd: Omit<MushafNavigationCommand, 'ts'>) {
    this.navigationCommand.set({ ...cmd, ts: Date.now() });
  }

  /**
   * Navigate to a WordRef – derives page, ayah underlines, and word highlight.
   */
  navigateToWordRef(ref: WordRef, source: string = 'unknown') {
    this.navigateToPage({
      page: ref.page,
      underlineAyahs: [{ surahIndex: ref.surah - 1, ayahIndex: ref.ayah - 1 }],
      highlightWords: ref.wordIndex !== undefined
        ? [{ surahIndex: ref.surah - 1, ayahIndex: ref.ayah - 1, wordIndex: ref.wordIndex }]
        : undefined,
      source,
    });
  }

  // ── Page tracking ─────────────────────────────────────────────────

  /**
   * Called by Mushaf on MANUAL page changes (next/prev, scroll, keyboard).
   * Updates both currentPage and the last-read bookmark.
   */
  updateCurrentPageManual(page: number) {
    this.currentPage.set(page);
    this.lastRead.set({ page, timestamp: Date.now() });
  }

  /**
   * Called by Mushaf on PROGRAMMATIC jumps (bookmark, search, highlight click).
   * Updates currentPage but does NOT touch the last-read bookmark.
   */
  updateCurrentPageProgrammatic(page: number) {
    this.currentPage.set(page);
  }

  /**
   * Returns the last-read page number, or 1 if never set.
   */
  getLastReadPage(): number {
    return this.lastRead()?.page ?? 1;
  }

  /**
   * Set the search highlight words (called by Search component when results change).
   */
  setSearchHighlightWords(words: { surah: number; ayah: number; wordIndex: number }[]) {
    this.searchHighlightWords.set(words);
  }

  // ── Word list management ──────────────────────────────────────────

  private _generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  addWordList(name: string, category: WordListCategory, words: WordRef[]): string {
    const id = this._generateId();
    const list: WordList = { id, name, category, words, timestamp: Date.now() };
    this.wordLists.update(lists => [...lists, list]);
    return id;
  }

  /**
   * Add or replace a word list. If one with the same name & category exists, replace it.
   */
  upsertWordList(name: string, category: WordListCategory, words: WordRef[]): string {
    const existing = this.wordLists().find(l => l.name === name && l.category === category);
    if (existing) {
      this.wordLists.update(lists =>
        lists.map(l => l.id === existing.id ? { ...l, words, timestamp: Date.now() } : l)
      );
      return existing.id;
    }
    return this.addWordList(name, category, words);
  }

  removeWordList(id: string) {
    this.wordLists.update(lists => lists.filter(l => l.id !== id));
    if (this.activeWordListId() === id) this.activeWordListId.set(null);
  }

  setActiveWordList(id: string | null) {
    this.activeWordListId.set(id);
  }

  // ── Private persistence ───────────────────────────────────────────

  private _loadLastRead() {
    try {
      const raw = localStorage.getItem(LAST_READ_KEY);
      if (raw) this.lastRead.set(JSON.parse(raw));
    } catch { /* ignore */ }
  }

  private _loadWordLists() {
    try {
      const raw = localStorage.getItem(WORD_LISTS_KEY);
      if (raw) this.wordLists.set(JSON.parse(raw));
    } catch { /* ignore */ }
  }
}
