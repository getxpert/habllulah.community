import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { WordCsvRow } from '../../../models/CSVs';
import { QuranDB } from '../../../services/quran-db.service';
import { AppState } from '../../../services/app-state.service';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Observable, Subject, merge } from 'rxjs';
import { map, startWith, debounceTime } from 'rxjs/operators';
import { AsyncPipe } from '@angular/common';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { toArabic } from '../../../Libs/buckwalter';

export interface SearchResult {
    matchedValue: string;
    matchedField: string;
    count: number;
    sampleWords: WordCsvRow[];
}



@Component({
    selector: 'app-search',
    imports: [
        FormsModule,
        MatFormFieldModule,
        MatInputModule,
        MatAutocompleteModule,
        ReactiveFormsModule,
        AsyncPipe,
        MatIconModule,
        MatChipsModule,
        MatButtonToggleModule,
        MatButtonModule,
        MatTooltipModule,
    ],
    templateUrl: './search.html',
    styleUrl: './search.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Search implements OnInit {
    // ===== Search Tab =====
    englishSearchControl = new FormControl('');
    arabicSearchControl = new FormControl('');
    selectedSearchResults = signal<WordCsvRow[]>([]);
    selectedSearchLabel = signal<string>('');
    showBuckwalterHelp = signal<boolean>(false);
    viewMode = signal<'grid' | 'table'>('grid');

    // Keyboard History for Undo / Redo
    searchHistory = signal<string[]>(['']);
    historyIndex = signal<number>(0);
    private isUndoRedo = false;

    selectedFilters = new FormControl(['word', 'lemma', 'root_letters', 'phonetic', 'translation']);

    filteredEnglishResults$: Observable<SearchResult[]> = merge(
        this.englishSearchControl.valueChanges.pipe(startWith('')),
        this.selectedFilters.valueChanges.pipe(map(() => this.englishSearchControl.value || ''))
    ).pipe(
        debounceTime(300),
        map(value => this._filterWordsByGroup(typeof value === 'string' ? value : '', 'English'))
    );

    filteredArabicResults$: Observable<SearchResult[]> = merge(
        this.arabicSearchControl.valueChanges.pipe(startWith('')),
        this.selectedFilters.valueChanges.pipe(map(() => this.arabicSearchControl.value || ''))
    ).pipe(
        debounceTime(300),
        map(value => {
            const ascii = typeof value === 'string' ? value : '';
            return this._filterWordsByGroup(ascii, 'Arabic');
        })
    );

    constructor(public quranDB: QuranDB) { }
    appState = inject(AppState);

    ngOnInit() {
        // Convert any English ASCII characters to Arabic instantly as the user types
        this.arabicSearchControl.valueChanges.subscribe(val => {
            if (typeof val === 'string') {
                const arabicVal = toArabic(val);
                if (val !== arabicVal) {
                    this.arabicSearchControl.setValue(arabicVal, { emitEvent: true });
                } else if (!this.isUndoRedo) {
                    const currentHistory = this.searchHistory();
                    const currentIndex = this.historyIndex();
                    if (currentHistory[currentIndex] !== val) {
                        const newHistory = currentHistory.slice(0, currentIndex + 1);
                        newHistory.push(val);
                        this.searchHistory.set(newHistory);
                        this.historyIndex.set(newHistory.length - 1);
                    }
                }
            }
            this.isUndoRedo = false;
        });
    }

    insertBuckwalterChar(char: string) {
        const currentVal = this.arabicSearchControl.value || '';
        this.arabicSearchControl.setValue(currentVal + char);
    }

    undo() {
        if (this.historyIndex() > 0) {
            this.isUndoRedo = true;
            this.historyIndex.update(i => i - 1);
            const val = this.searchHistory()[this.historyIndex()];
            this.arabicSearchControl.setValue(val);
        }
    }

    redo() {
        if (this.historyIndex() < this.searchHistory().length - 1) {
            this.isUndoRedo = true;
            this.historyIndex.update(i => i + 1);
            const val = this.searchHistory()[this.historyIndex()];
            this.arabicSearchControl.setValue(val);
        }
    }

    backspace() {
        const currentVal = this.arabicSearchControl.value || '';
        if (currentVal.length > 0) {
            this.arabicSearchControl.setValue(currentVal.slice(0, -1));
        }
    }



    private _filterWordsByGroup(input: string, group: 'Arabic' | 'English'): SearchResult[] {
        const trimmed = input.trim();
        if (trimmed.length < 1) return [];

        // For Arabic group, convert Buckwalter ASCII → Arabic before matching
        const searchTerm = group === 'Arabic' ? toArabic(trimmed) : trimmed.toLowerCase();

        // For translation (contains mode): strip punctuation for fuzzy matching
        const noPuncInput = searchTerm.replace(/[^a-z0-9\s\u0600-\u06FF]/gi, '');

        const words = this.quranDB.QDB?.words || [];

        // Map: "field::value" → { count, sampleWords }
        const grouped = new Map<string, { field: string; value: string; count: number; samples: WordCsvRow[] }>();

        const activeFilters = this.selectedFilters.value || [];
        const enabledFields: { key: keyof WordCsvRow, label: string, contains: boolean }[] = [];

        if (group === 'Arabic') {
            if (activeFilters.includes('word')) enabledFields.push({ key: 'word', label: 'Word (عربي)', contains: true });
            if (activeFilters.includes('lemma')) enabledFields.push({ key: 'lemma', label: 'Lemma', contains: true });
            if (activeFilters.includes('root_letters')) enabledFields.push({ key: 'root_letters', label: 'Root Letters', contains: false });
        } else {
            if (activeFilters.includes('phonetic')) enabledFields.push({ key: 'phonetic', label: 'Phonetic', contains: false });
            if (activeFilters.includes('translation')) enabledFields.push({ key: 'translation', label: 'Translation', contains: true });
            if (activeFilters.includes('lemma')) enabledFields.push({ key: 'LEM', label: 'LEM', contains: false });
            if (activeFilters.includes('root_letters')) enabledFields.push({ key: 'ROOT', label: 'ROOT', contains: false });
        }

        if (enabledFields.length === 0) return [];

        for (const w of words) {
            for (const sf of enabledFields) {
                const fieldVal = (w[sf.key] || '').toString();
                if (!fieldVal) continue;

                let matches: boolean;
                if (group === 'Arabic') {
                    // Arabic fields: compare directly (Arabic chars), startsWith
                    matches = fieldVal.startsWith(searchTerm);
                } else {
                    // English fields: case-insensitive
                    const fieldLower = fieldVal.toLowerCase();
                    matches = sf.contains
                        ? fieldLower.replace(/[^a-z0-9\s\u0600-\u06FF]/gi, '').includes(noPuncInput)
                        : fieldLower.startsWith(searchTerm);
                }

                if (matches) {
                    const key = `${sf.label}::${fieldVal}`;
                    const existing = grouped.get(key);
                    if (existing) {
                        existing.count++;
                        if (existing.samples.length < 5) existing.samples.push(w);
                    } else {
                        grouped.set(key, { field: sf.label, value: fieldVal, count: 1, samples: [w] });
                    }
                }
            }
        }

        // Convert to array, sort by count desc, cap at 50
        return Array.from(grouped.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 50)
            .map(g => ({
                matchedValue: g.value,
                matchedField: g.field,
                count: g.count,
                sampleWords: g.samples
            }));
    }

    onSearchOptionSelected(result: SearchResult) {
        let key: keyof WordCsvRow | null = null;
        switch (result.matchedField) {
            case 'Word (عربي)': key = 'word'; break;
            case 'Lemma': key = 'lemma'; break;
            case 'Root Letters': key = 'root_letters'; break;
            case 'Phonetic': key = 'phonetic'; break;
            case 'Translation': key = 'translation'; break;
            case 'LEM': key = 'LEM'; break;
            case 'ROOT': key = 'ROOT'; break;
        }
        if (!key) return;
        const words = this.quranDB.QDB?.words || [];
        const matches = words.filter(w => (w[key!] || '').toString() === result.matchedValue);
        this.selectedSearchResults.set(matches);
        this.selectedSearchLabel.set(`${result.matchedField}: "${result.matchedValue}" — ${matches.length} occurrences`);

        // Push all matched word positions to AppState for page-level highlighting
        const searchWords = matches.map(w => ({
            surah: parseInt(w.surah, 10),
            ayah: parseInt(w.ayah, 10),
            wordIndex: parseInt(w.ayah_index, 10) - 1,
        }));
        this.appState.setSearchHighlightWords(searchWords);
    }

    displaySearchFn(result: any): string {
        if (!result) return '';
        if (typeof result === 'string') return result;
        return result.matchedValue || '';
    }

    /** Look up surah name from surah index number */
    getSurahName(surahIndex: string): string {
        const surahs = this.quranDB.QDB?.surah || [];
        const s = surahs.find(s => s.index === surahIndex);
        return s ? s.name : surahIndex;
    }

    /**
     * Navigate the Mushaf to a specific word from the search results.
     * Only underlines the ayah — the search-highlight on the page already marks matches.
     */
    goToWordInMushaf(word: WordCsvRow) {
        const ayahs = this.quranDB.QDB?.ayah || [];
        const surahIndex = parseInt(word.surah, 10) - 1;
        const ayahIndex = parseInt(word.ayah, 10) - 1;

        // Find the page from the ayah data
        const target = ayahs.find(
            a => parseInt(a.surah, 10) - 1 === surahIndex && parseInt(a.surah_index, 10) - 1 === ayahIndex
        );
        const page = target ? parseInt(target.page, 10) : 1;

        this.appState.navigateToPage({
            page,
            underlineAyahs: [{ surahIndex, ayahIndex }],
            source: 'search',
        });
    }
}
