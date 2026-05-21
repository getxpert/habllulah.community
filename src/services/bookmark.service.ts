import { Injectable, signal, effect } from '@angular/core';

export interface Bookmark {
    id: string; // Added UUID
    surahIndex: number;
    ayahIndex: number; // 0-based index within the Surah
    timestamp: number;
    createdAt: number; // Added
    modifiedAt: number; // Added
    userID?: string; // Added
    surahName?: string; // Optional: cached name for display
    verseNumber?: number; // Optional: 1-based verse number
    title?: string;
    comment?: string;
}

@Injectable({
    providedIn: 'root'
})
export class BookmarkService {
    bookmarks = signal<Bookmark[]>([]);

    constructor() {
        this.loadBookmarks();

        // Auto-save whenever bookmarks change
        effect(() => {
            this.saveBookmarks(this.bookmarks());
        });
    }

    generateId(): string {
        return typeof crypto !== 'undefined' && crypto.randomUUID 
            ? crypto.randomUUID() 
            : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    private loadBookmarks() {
        const stored = localStorage.getItem('darsulquran_bookmarks');
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                // Migrate old bookmarks
                const migrated: Bookmark[] = parsed.map((b: any) => {
                    if (!b.id) b.id = this.generateId();
                    if (!b.createdAt) b.createdAt = b.timestamp || Date.now();
                    if (!b.modifiedAt) b.modifiedAt = b.createdAt;
                    // Provide a default empty userID or fetch from a persistent store later if needed
                    return b;
                });
                this.bookmarks.set(migrated);
            } catch (e) {
                console.error('Failed to parse bookmarks', e);
                this.bookmarks.set([]);
            }
        }
    }

    private saveBookmarks(bookmarks: Bookmark[]) {
        localStorage.setItem('darsulquran_bookmarks', JSON.stringify(bookmarks));
    }

    addBookmark(surahIndex: number, ayahIndex: number, surahName: string) {
        const current = this.bookmarks();
        if (!this.isBookmarked(surahIndex, ayahIndex)) {
            const now = Date.now();
            const newBookmark: Bookmark = {
                id: this.generateId(),
                surahIndex,
                ayahIndex,
                timestamp: now,
                createdAt: now,
                modifiedAt: now,
                surahName,
                verseNumber: ayahIndex + 1
            };
            this.bookmarks.set([...current, newBookmark]);
        }
    }

    removeBookmark(surahIndex: number, ayahIndex: number) {
        const current = this.bookmarks();
        this.bookmarks.set(current.filter(b => !(b.surahIndex === surahIndex && b.ayahIndex === ayahIndex)));
    }

    updateBookmark(surahIndex: number, ayahIndex: number, updates: Partial<Bookmark>) {
        const current = this.bookmarks();
        const updated = current.map(b => {
            if (b.surahIndex === surahIndex && b.ayahIndex === ayahIndex) {
                return { ...b, ...updates, modifiedAt: Date.now() };
            }
            return b;
        });
        this.bookmarks.set(updated);
    }

    toggleBookmark(surahIndex: number, ayahIndex: number, surahName: string) {
        if (this.isBookmarked(surahIndex, ayahIndex)) {
            this.removeBookmark(surahIndex, ayahIndex);
        } else {
            this.addBookmark(surahIndex, ayahIndex, surahName);
        }
    }

    isBookmarked(surahIndex: number, ayahIndex: number): boolean {
        return this.bookmarks().some(b => b.surahIndex === surahIndex && b.ayahIndex === ayahIndex);
    }

    getBookmarks() {
        return this.bookmarks;
    }
}
