// ayah.ts
export interface iQuranDB {
    juz: JuzCsvRow[],
    surah: SurahCsvRow[],
    ayah: AyahCsvRow[],
    words: WordCsvRow[],
    muqattaat: MuqattaatCsvRow[],
    morphology_pos?: MorphologyPosCsvRow[]
}
export interface AyahCsvRow {
    index: string;
    juz: string;
    juz_index: string;
    surah: string;
    surah_index: string;
    page: string;
    mark: string;
    text: string;
}

// juz.ts
export interface JuzCsvRow {
    index: string;
    name: string;
    start_surah: string;
    start_surah_name: string;
    start_verse: string;
    end_surah: string;
    end_surah_name?: string; // optional to handle duplicate header
    end_verse: string;
    phonetic: string;
    english: string;
}

// surah.ts
export interface SurahCsvRow {
    index: string;
    name: string;
    latin: string;
    phonetic: string;
    revelation_place: string;
    revelation_order: string;
    bismillah_pre: string;
    verses_count: string;
    translated_name: string;
    manzil: string;
}

// word.ts
export interface WordCsvRow {
    index: string;
    juz: string;
    juz_index: string;
    surah: string;
    surah_index: string;
    ayah: string;
    ayah_index: string;
    ayah_id: string;
    word: string;
    phonetic: string;
    translation: string;
    lemma: string;
    LEM: string;
    root_letters: string;
    ROOT: string;
    POS: string;
    PRON: string;
    FORM: string;
    morphology: string;
}

// muqattaat.ts
export interface MuqattaatCsvRow {
    index: string;
    surah_name: string;
    surah: string;
    phonetic: string;
    muqattaat: string;
    complete_ayah: string;
}

// pages.ts Page,Start_Surah,Start_Ayah,End_Surah,End_Ayah
export interface PagesCsvRow {
    Page: number;
    Start_Surah: number;
    Start_Ayah: number;
    End_Surah: number;
    End_Ayah: number;
}

//Tag,Type,Arabic Name,Description
export interface MorphologyPosCsvRow {
    Tag: string;
    Type: string;
    Arabic_Name: string;
    Description: string;
}


//index,word,pause_mark
export interface PausesCsvRow {
    index: string;
    word: string;
    pause_mark: string;
}

//index,lemma,transliteration,meaning
export interface LemmasCsvRow {
    index: string;
    lemma: string;
    transliteration: string;
    meaning: string;
}   