import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Bookmark, BookmarkService } from '../../../../services/bookmark.service';
import { QuranDB } from '../../../../services/quran-db.service';
import { AppState } from '../../../../services/app-state.service';
import { AnnotationService, Annotation, UNDERLINE_COLORS } from '../../../../services/annotation.service';
import { SyncService, SyncData } from '../../../../services/sync.service';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { ImportDialogComponent } from './import-dialog.component';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule } from '@angular/forms';

export interface ServerListMeta {
  title: string;
  description: string;
  created: number;
  modified: number;
  ustaad: string;
  downloaded: number;
  currentlyLive: boolean;
  fileNames: string[];
}

@Component({
  selector: 'app-bookmarks',
  standalone: true,
  imports: [
    CommonModule, MatListModule, MatIconModule, MatButtonModule,
    MatCardModule, MatInputModule, MatFormFieldModule, FormsModule,
    MatTooltipModule, MatDialogModule, MatMenuModule,
  ],
  templateUrl: './bookmarks.html',
  styleUrl: './bookmarks.css',
})
export class Bookmarks implements OnInit {
  bookmarkService = inject(BookmarkService);
  quranDB = inject(QuranDB);
  appState = inject(AppState);
  annotationService = inject(AnnotationService);
  syncService = inject(SyncService);
  dialog = inject(MatDialog);

  availableServerLists = signal<ServerListMeta[]>([]);

  bookmarks = this.bookmarkService.bookmarks;

  // Last-read quick-access
  lastRead = this.appState.lastRead;

  editingBookmark = signal<Bookmark | null>(null);
  editTitle = signal('');
  editComment = signal('');

  editingAnnotation = signal<Annotation | null>(null);
  editAnnotationHeading = signal('');
  editAnnotationText = signal('');

  /** Active view tab: 'bookmarks' | 'highlights' */
  activeTab = signal<'bookmarks' | 'highlights'>('bookmarks');

  /** Highlights grouped for the grid */
  highlightAnnotations = computed(() => {
    return this.annotationService.annotations()
      .filter(a => a.type === 'highlight' || a.type === 'underline')
      .sort((a, b) => b.timestamp - a.timestamp);
  });

  async ngOnInit() {
    try {
      const response = await fetch('/bookmarks/list.json');
      if (response.ok) {
        const lists = await response.json();
        this.availableServerLists.set(lists);
      }
    } catch (err) {
      console.error('Failed to load predefined bookmark lists', err);
    }
  }

  underlineColors = UNDERLINE_COLORS;

  startEdit(event: Event, bookmark: Bookmark) {
    event.stopPropagation();
    this.editingBookmark.set(bookmark);
    this.editTitle.set(bookmark.title || '');
    this.editComment.set(bookmark.comment || '');
  }

  cancelEdit() {
    this.editingBookmark.set(null);
  }

  saveEdit() {
    const bookmark = this.editingBookmark();
    if (bookmark) {
      this.bookmarkService.updateBookmark(bookmark.surahIndex, bookmark.ayahIndex, {
        title: this.editTitle(),
        comment: this.editComment()
      });
      this.editingBookmark.set(null);
    }
  }

  startEditAnnotation(event: Event, ann: Annotation) {
    event.stopPropagation();
    this.editingAnnotation.set(ann);
    this.editAnnotationHeading.set(ann.heading || '');
    this.editAnnotationText.set(ann.text || '');
  }

  cancelEditAnnotation() {
    this.editingAnnotation.set(null);
  }

  saveEditAnnotation() {
    const ann = this.editingAnnotation();
    if (ann) {
      this.annotationService.updateAnnotation(ann.id, {
        heading: this.editAnnotationHeading(),
        text: this.editAnnotationText()
      });
      this.editingAnnotation.set(null);
    }
  }

  getColorLabel(index: number): string {
    const labels = ['Yellow', 'Rose', 'Cyan', 'Green', 'Purple', 'Orange', 'Blue'];
    return labels[index] || 'Custom';
  }

  getWordPreview(ann: Annotation): string {
    if (!ann.wordText) return '';

    // If it's just a single word, return the exact text
    if (ann.startWordIndex === ann.endWordIndex) {
      return ann.wordText;
    }

    // It's multiple words. Split by spaces (including non-breaking and zero-width spaces)
    const chunks = ann.wordText.trim().split(/[\s\u200B-\u200D\uFEFF\u00A0]+/);
    if (chunks.length > 1) {
      return chunks[0] + ' ...';
    }

    // Fallback: If split didn't find spaces but indices say it's multiple words,
    // we fetch the exact first word from QuranDB.
    if (this.quranDB.QDB) {
      const targetSurah = (ann.surahIndex + 1).toString();
      const targetAyah = (ann.ayahIndex + 1).toString();
      const ayahWords = this.quranDB.QDB.words.filter(w => w.surah === targetSurah && w.surah_index === targetAyah);
      if (ayahWords && ayahWords.length > ann.startWordIndex) {
        return ayahWords[ann.startWordIndex].word + ' ...';
      }
    }

    // Absolute fallback if everything else fails
    return chunks[0] + ' ...';
  }

  /**
   * Navigate to a bookmark – looks up the page from ayah data,
   * then tells AppState to navigate the Mushaf there with the ayah underlined.
   */
  /** Return the page number for a given surah/ayah index */
  getPage(surahIndex: number, ayahIndex: number): number {
    const ayahs = this.quranDB.QDB?.ayah || [];
    const target = ayahs.find(
      a => parseInt(a.surah, 10) - 1 === surahIndex && parseInt(a.surah_index, 10) - 1 === ayahIndex
    );
    return target ? parseInt(target.page, 10) : 1;
  }

  /** Return the page number for a given bookmark */
  getPageNumber(bookmark: Bookmark): number {
    return this.getPage(bookmark.surahIndex, bookmark.ayahIndex);
  }

  /** Return the page number for a given annotation */
  getAnnotationPageNumber(ann: Annotation): number {
    return this.getPage(ann.surahIndex, ann.ayahIndex);
  }

  goToBookmark(surahIndex: number, ayahIndex: number) {
    const ayahs = this.quranDB.QDB?.ayah || [];
    const target = ayahs.find(
      a => parseInt(a.surah, 10) - 1 === surahIndex && parseInt(a.surah_index, 10) - 1 === ayahIndex
    );
    const page = target ? parseInt(target.page, 10) : 1;

    this.appState.navigateToPage({
      page,
      underlineAyahs: [{ surahIndex, ayahIndex }],
      source: 'bookmark',
    });
  }

  /**
   * Navigate to a highlight/underline annotation in the Mushaf.
   * Only underlines the ayah — the annotation's own colors show the highlight.
   */
  goToAnnotation(ann: Annotation) {
    const ayahs = this.quranDB.QDB?.ayah || [];
    const target = ayahs.find(
      a => parseInt(a.surah, 10) - 1 === ann.surahIndex && parseInt(a.surah_index, 10) - 1 === ann.ayahIndex
    );
    const page = target ? parseInt(target.page, 10) : 1;

    this.appState.navigateToPage({
      page,
      underlineAyahs: [{ surahIndex: ann.surahIndex, ayahIndex: ann.ayahIndex }],
      source: 'highlight',
    });
  }

  /** Navigate to the last-read page */
  goToLastRead() {
    const lr = this.lastRead();
    if (lr) {
      this.appState.navigateToPage({ page: lr.page, source: 'last-read' });
    }
  }

  deleteBookmark(event: Event, surahIndex: number, ayahIndex: number) {
    event.stopPropagation();
    this.bookmarkService.removeBookmark(surahIndex, ayahIndex);
  }

  deleteAnnotation(event: Event, id: string) {
    event.stopPropagation();
    this.annotationService.removeAnnotation(id);
  }

  exportData() {
    this.syncService.exportData();
  }

  triggerImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;

      try {
        const syncData = await this.syncService.parseImportFile(file);
        
        const dialogRef = this.dialog.open(ImportDialogComponent, {
          width: '500px',
          data: syncData
        });

        dialogRef.afterClosed().subscribe(strategy => {
          if (strategy) {
            this.syncService.applyImport(syncData, strategy);
          }
        });
      } catch (err) {
        console.error('Failed to parse file', err);
        alert('Failed to parse the file. Please ensure it is a valid export file.');
      }
    };
    input.click();
  }

  resetData() {
    if (confirm('Are you sure you want to delete all bookmarks and highlights? This cannot be undone.')) {
      this.syncService.resetData();
    }
  }

  async loadServerList(fileName: string) {
    try {
      const response = await fetch(`/bookmarks/files/${fileName}`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      
      const dialogRef = this.dialog.open(ImportDialogComponent, {
        width: '500px',
        data: data as SyncData
      });

      dialogRef.afterClosed().subscribe(strategy => {
        if (strategy) {
          this.syncService.applyImport(data, strategy);
        }
      });
    } catch (error) {
      console.error('Error fetching server list:', error);
      alert('Could not load the server list.');
    }
  }
}
