import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, map } from 'rxjs';
import { Papa } from 'ngx-papaparse';
import { JuzCsvRow, SurahCsvRow, AyahCsvRow, WordCsvRow, MuqattaatCsvRow, PagesCsvRow, MorphologyPosCsvRow, LemmasCsvRow, PausesCsvRow } from '../models/CSVs';

@Injectable({
    providedIn: 'root'
})
export class DataService {

    constructor(private http: HttpClient, private papa: Papa) {
        console.log('DataService constructor');
    }

    private loadCsv<T>(fileName: string): Observable<T[]> {
        console.log(`Loading ${fileName}...`);
        return this.http.get(`data/${fileName}.csv`, { responseType: 'text' }).pipe(
            map(csvText => {
                const parsed = this.papa.parse(csvText, {
                    header: true,
                    skipEmptyLines: true,
                    dynamicTyping: false // keep as strings to match interfaces initially
                });
                return parsed.data as T[];

            })
        );
    }

    getJuzData(): Observable<JuzCsvRow[]> {
        return this.loadCsv<JuzCsvRow>('juz');
    }

    getSurahData(): Observable<SurahCsvRow[]> {
        return this.loadCsv<SurahCsvRow>('surah');
    }

    getAyahData(): Observable<AyahCsvRow[]> {
        return this.loadCsv<AyahCsvRow>('ayah');
    }

    getWordsData(): Observable<WordCsvRow[]> {
        return this.loadCsv<WordCsvRow>('words');
    }

    getMuqattaatData(): Observable<MuqattaatCsvRow[]> {
        return this.loadCsv<MuqattaatCsvRow>('muqattaat');
    }

    getMushafPageData(): Observable<PagesCsvRow[]> {
        return this.loadCsv<PagesCsvRow>('pages');
    }

    getMorphologyPosData(): Observable<MorphologyPosCsvRow[]> {
        return this.loadCsv<MorphologyPosCsvRow>('morphology_pos');
    }

    getLemmaData(): Observable<LemmasCsvRow[]> {
        return this.loadCsv<LemmasCsvRow>('lemmas');
    }

    getPauseMarksData(): Observable<PausesCsvRow[]> {
        return this.loadCsv<PausesCsvRow>('pause_marks');
    }

    getAllData() {
        return forkJoin({
            juz: this.getJuzData(),
            surah: this.getSurahData(),
            ayah: this.getAyahData(),
            words: this.getWordsData(),
            muqattaat: this.getMuqattaatData(),
            pages: this.getMushafPageData(),
            morphology_pos: this.getMorphologyPosData(),
            lemmas: this.getLemmaData(),
            pauses: this.getPauseMarksData(),

        });
    }
}
