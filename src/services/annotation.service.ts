import { Injectable, signal, effect } from '@angular/core';

export interface Annotation {
  id: string;
  surahIndex: number;
  ayahIndex: number;
  startWordIndex: number;
  endWordIndex: number;
  wordText?: string; // Optional: The text of the words annotated
  type: 'highlight' | 'underline';
  colorIndex: number; // 0–6
  heading?: string; // For comments
  text?: string;    // For comments
  timestamp: number;
  createdAt: number; // Added
  modifiedAt: number; // Added
  surahName?: string;
  userID?: string;
}

// 7 pastel colours for highlights
export const HIGHLIGHT_COLORS = [
  '#FFFACD', // Yellow
  '#FFE4E1', // Rose
  '#E0F7FA', // Cyan
  '#E8F5E9', // Green
  '#EDE7F6', // Purple
  '#FFF3E0', // Orange
  '#E3F2FD', // Blue
];

// 7 stronger colours for underlines
export const UNDERLINE_COLORS = [
  '#DAA520', // Yellow
  '#DC143C', // Rose
  '#00838F', // Cyan
  '#2E7D32', // Green
  '#6A1B9A', // Purple
  '#E65100', // Orange
  '#1565C0', // Blue
];

export const COLOR_LABELS = [
  'Yellow', 'Rose', 'Cyan', 'Green', 'Purple', 'Orange', 'Blue'
];

@Injectable({
  providedIn: 'root'
})
export class AnnotationService {
  annotations = signal<Annotation[]>([]);

  constructor() {
    this.loadAnnotations();

    effect(() => {
      this.saveAnnotations(this.annotations());
    });
  }

  private loadAnnotations() {
    const stored = localStorage.getItem('darsulquran_annotations');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const migrated = parsed.map((a: any) => {
          if (a.wordIndex !== undefined && a.startWordIndex === undefined) {
             a.startWordIndex = a.wordIndex;
             a.endWordIndex = a.wordIndex;
             delete a.wordIndex;
          }
          if (a.type === 'comment') {
            a.type = 'highlight'; // convert old stand-alone comments to highlight
            a.colorIndex = 0;
          }
          if (!a.id) a.id = this.generateId();
          if (!a.createdAt) a.createdAt = a.timestamp || Date.now();
          if (!a.modifiedAt) a.modifiedAt = a.createdAt;
          return a;
        });
        this.annotations.set(migrated);
      } catch (e) {
        console.error('Failed to parse annotations', e);
        this.annotations.set([]);
      }
    }
  }

  private saveAnnotations(annotations: Annotation[]) {
    localStorage.setItem('darsulquran_annotations', JSON.stringify(annotations));
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  addHighlight(surahIndex: number, ayahIndex: number, startWordIndex: number, endWordIndex: number, wordText: string, colorIndex: number, surahName?: string, heading?: string, text?: string): void {
    // Only remove exact identical ranges for the same type (to allow overlapping)
    const current = this.annotations().filter(
      a => !(a.surahIndex === surahIndex && a.ayahIndex === ayahIndex && a.startWordIndex === startWordIndex && a.endWordIndex === endWordIndex && a.type === 'highlight')
    );
    const now = Date.now();
    const annotation: Annotation = {
      id: this.generateId(),
      surahIndex,
      ayahIndex,
      startWordIndex,
      endWordIndex,
      wordText,
      type: 'highlight',
      colorIndex,
      heading,
      text,
      timestamp: now,
      createdAt: now,
      modifiedAt: now,
      surahName,
    };
    this.annotations.set([...current, annotation]);
  }

  addUnderline(surahIndex: number, ayahIndex: number, startWordIndex: number, endWordIndex: number, wordText: string, colorIndex: number, surahName?: string, heading?: string, text?: string): void {
    // Only remove exact identical ranges for the same type (to allow overlapping)
    const current = this.annotations().filter(
      a => !(a.surahIndex === surahIndex && a.ayahIndex === ayahIndex && a.startWordIndex === startWordIndex && a.endWordIndex === endWordIndex && a.type === 'underline')
    );
    const now = Date.now();
    const annotation: Annotation = {
      id: this.generateId(),
      surahIndex,
      ayahIndex,
      startWordIndex,
      endWordIndex,
      wordText,
      type: 'underline',
      colorIndex,
      heading,
      text,
      timestamp: now,
      createdAt: now,
      modifiedAt: now,
      surahName,
    };
    this.annotations.set([...current, annotation]);
  }

  updateAnnotation(id: string, updates: Partial<Annotation>): void {
    const current = this.annotations();
    const updated = current.map(a => {
      if (a.id === id) {
        return { ...a, ...updates, timestamp: Date.now(), modifiedAt: Date.now() };
      }
      return a;
    });
    this.annotations.set(updated);
  }

  removeAnnotation(id: string): void {
    this.annotations.set(this.annotations().filter(a => a.id !== id));
  }

  getAnnotationsForAyah(surahIndex: number, ayahIndex: number): Annotation[] {
    return this.annotations().filter(
      a => a.surahIndex === surahIndex && a.ayahIndex === ayahIndex
    );
  }

  // Gets all highlights that overlap with a specific word
  getHighlightsForWord(surahIndex: number, ayahIndex: number, wordIndex: number): Annotation[] {
    return this.annotations().filter(
      a => a.surahIndex === surahIndex && a.ayahIndex === ayahIndex &&
           a.startWordIndex <= wordIndex && a.endWordIndex >= wordIndex &&
           a.type === 'highlight'
    );
  }

  // Gets all underlines that overlap with a specific word
  getUnderlinesForWord(surahIndex: number, ayahIndex: number, wordIndex: number): Annotation[] {
    return this.annotations().filter(
      a => a.surahIndex === surahIndex && a.ayahIndex === ayahIndex &&
           a.startWordIndex <= wordIndex && a.endWordIndex >= wordIndex &&
           a.type === 'underline'
    );
  }

  // Gets all annotations that have comments overlapping a word
  getCommentsForWord(surahIndex: number, ayahIndex: number, wordIndex: number): Annotation[] {
    return this.annotations().filter(
      a => a.surahIndex === surahIndex && a.ayahIndex === ayahIndex &&
           a.startWordIndex <= wordIndex && a.endWordIndex >= wordIndex &&
           (a.text || a.heading)
    );
  }

  // Gets all comments in a surah
  getAllComments(surahIndex: number): Annotation[] {
    return this.annotations().filter(
      a => a.surahIndex === surahIndex && (a.text || a.heading)
    );
  }
}
