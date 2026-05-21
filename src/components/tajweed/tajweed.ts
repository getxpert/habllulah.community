import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { AppState } from '../../services/app-state.service';
import { QuranDB } from '../../services/quran-db.service';

interface TajweedExample {
  text: string;
  surahIndex: number; // 0-based
  ayahIndex: number;  // 0-based
  surahName: string;
  ayahNumber: number; // 1-based
  wordIndices?: number[]; // 0-based index of the words to highlight
}

interface TajweedSubRule {
  name: string;
  description: string;
  example?: TajweedExample;
}

interface TajweedRule {
  id: number;
  arabicTitle: string;
  englishTitle: string;
  description: string;
  subRules?: TajweedSubRule[];
  example?: TajweedExample;
}

@Component({
  selector: 'app-tajweed',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule, MatButtonModule, MatExpansionModule],
  templateUrl: './tajweed.html',
  styleUrl: './tajweed.css',
})
export class Tajweed {
  appState = inject(AppState);
  quranDB = inject(QuranDB);

  rules: TajweedRule[] = [
    {
      id: 1,
      arabicTitle: "الاستعاذة والبسملة",
      englishTitle: "Al-Isti'aathah & Al-Basmalah",
      description: "Seeking refuge (Al-Isti'aathah) by reciting 'A'udhu billahi min ash-shaytan ir-rajim' and starting with 'Bismillah al-Rahman al-Rahim' (Al-Basmalah). Al-Isti'aathah is recommended at the start of recitation. Basmalah is mandatory at the beginning of every surah except Surah Al-Tawbah."
    },
    {
      id: 2,
      arabicTitle: "القلقلة",
      englishTitle: "Qalqalah - The Echoing Sound",
      description: "A vibration or echoing sound produced when one of the five Qalqalah letters (ق, ط, ب, ج, د - collected in the phrase Qutb Jadin) has a Sukoon.",
      example: {
        text: "الْفَلَقِ",
        surahIndex: 112, // 113 - 1
        ayahIndex: 0,   // 1 - 1
        surahName: "Al-Falaq",
        ayahNumber: 1,
        wordIndices: [3]
      }
    },
    {
      id: 3,
      arabicTitle: "أحكام النون الساكنة والتنوين",
      englishTitle: "Noon Saakin and Tanween",
      description: "Rules that apply to Noon with a Sukoon or Tanween.",
      subRules: [
        {
          name: "الإظهار (Izhar - Clear)",
          description: "Pronouncing the Noon clearly when followed by throat letters (ء, هـ, ع, ح, غ, خ).",
          example: { text: "مِنْ خَوْفٍ", surahIndex: 105, ayahIndex: 3, surahName: "Quraysh", ayahNumber: 4, wordIndices: [5, 6] }
        },
        {
          name: "الإدغام (Idgham - Merging)",
          description: "Merging the Noon into the following letter (ي, ر, م, ل, و, ن).",
          example: { text: "مَنْ يَقُولُ", surahIndex: 1, ayahIndex: 7, surahName: "Al-Baqarah", ayahNumber: 8, wordIndices: [2, 3] }
        },
        {
          name: "الإقلاب (Iqlab - Changing)",
          description: "Changing the Noon into a Meem when followed by 'ب'.",
          example: { text: "مِنْ بَعْدِ", surahIndex: 1, ayahIndex: 26, surahName: "Al-Baqarah", ayahNumber: 27, wordIndices: [4, 5] }
        },
        {
          name: "الإخفاء (Ikhfa - Hiding)",
          description: "Nasalizing the Noon when followed by any of the remaining 15 letters.",
          example: { text: "أَنْفُسَهُمْ", surahIndex: 1, ayahIndex: 8, surahName: "Al-Baqarah", ayahNumber: 9, wordIndices: [7] }
        }
      ]
    },
    {
      id: 4,
      arabicTitle: "أحكام الميم الساكنة",
      englishTitle: "Mim Sakinah - The Silent Meem",
      description: "Rules applying to Meem with a Sukoon.",
      subRules: [
        { name: "الإخفاء الشفوي (Ikhfa Shafawi)", description: "Hiding the Mim when followed by 'ب'." },
        { name: "الإدغام الشفوي (Idgham Shafawi)", description: "Merging the Mim into another Mim." },
        { name: "الإظهار الشفوي (Izhar Shafawi)", description: "Pronouncing the Mim clearly when followed by any other letter." }
      ]
    },
    {
      id: 5,
      arabicTitle: "التفخيم والترقيق",
      englishTitle: "Tafkhim and Tarqiq - Heavy and Light Letters",
      description: "Heavy letters (خص ضغط قظ) are pronounced with a full mouth, while others are generally light."
    },
    {
      id: 6,
      arabicTitle: "المد",
      englishTitle: "Madd - Elongation",
      description: "Extending the sound of the vowel letters (Alif, Waw, Ya) under specific conditions."
    },
    {
      id: 7,
      arabicTitle: "الغنة",
      englishTitle: "Ghunnah - Nasalization",
      description: "A nasal sound produced from the nose, lasting for two counts, specifically for Noon and Meem with a Shaddah."
    },
    {
      id: 8,
      arabicTitle: "النون والميم المشددتين",
      englishTitle: "Noon and Meem Mushaddad",
      description: "Letters Noon (نّ) and Meem (مّ) that carry a Shaddah must be pronounced with a Ghunnah for two counts."
    },
    {
      id: 9,
      arabicTitle: "أنواع المدود",
      englishTitle: "Mudood - Types of Elongation",
      description: "Various classifications of Madd such as Madd Tabee’i (Natural), Madd Muttasil (Connected), and Madd Munfasil (Disconnected)."
    },
    {
      id: 10,
      arabicTitle: "الوقف والابتداء",
      englishTitle: "Waqf and Ibtida - Stopping and Starting",
      description: "Rules governing where it is permissible, mandatory, or forbidden to stop during recitation and how to resume."
    },
    {
      id: 11,
      arabicTitle: "صفات الحروف",
      englishTitle: "Sifaat-al-Huroof - Characteristics of Letters",
      description: "The internal qualities of letters, such as Hams (Whisper), Jahr (Loudness), and Rakhawa (Softness)."
    },
    {
      id: 12,
      arabicTitle: "مخارج الحروف",
      englishTitle: "Makharij-al-Huroof - Points of Articulation",
      description: "The specific origin points in the mouth and throat for each letter.",
      example: {
        text: "قُلُوبِهِمْ",
        surahIndex: 1, // Al-Baqarah
        ayahIndex: 6,  // Ayah 7
        surahName: "Al-Baqarah",
        ayahNumber: 7,
        wordIndices: [3]
      }
    }
  ];

  goToExample(surahIndex: number, ayahIndex: number, exampleText?: string) {
    const ayahs = this.quranDB.QDB?.ayah || [];
    const target = ayahs.find(
      a => parseInt(a.surah, 10) - 1 === surahIndex && parseInt(a.surah_index, 10) - 1 === ayahIndex
    );
    const page = target ? parseInt(target.page, 10) : 1;

    let highlightWords: { surahIndex: number; ayahIndex: number; wordIndex: number }[] | undefined = undefined;

    if (target && exampleText) {
      const ayahWords = target.text.split(' ');
      const exampleWords = exampleText.split(' ');

      const exactMatches = this.findAllSubsequences(ayahWords, exampleWords, false);
      let matchIndices: number[] = [];

      if (exactMatches.length === 1) {
        matchIndices = exactMatches[0];
      } else if (exactMatches.length === 0) {
        const noTashkeelMatches = this.findAllSubsequences(ayahWords, exampleWords, true);
        if (noTashkeelMatches.length === 1) {
          matchIndices = noTashkeelMatches[0];
        }
      }

      if (matchIndices.length > 0) {
        highlightWords = matchIndices.map(w => ({ surahIndex, ayahIndex, wordIndex: w }));
      }
    }

    this.appState.navigateToPage({
      page,
      underlineAyahs: [{ surahIndex, ayahIndex }],
      highlightWords: highlightWords,
      source: 'tajweed'
    });
  }

  stripTashkeel(text: string): string {
    return text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g, '');
  }

  findAllSubsequences(ayahWords: string[], exampleWords: string[], ignoreTashkeel: boolean): number[][] {
    const results: number[][] = [];
    if (exampleWords.length === 0 || ayahWords.length < exampleWords.length) return results;

    const normalize = (w: string) => ignoreTashkeel ? this.stripTashkeel(w) : w;
    const normExample = exampleWords.map(normalize);
    const normAyah = ayahWords.map(normalize);

    for (let i = 0; i <= normAyah.length - normExample.length; i++) {
      let match = true;
      for (let j = 0; j < normExample.length; j++) {
        if (normAyah[i + j] !== normExample[j]) {
          match = false;
          break;
        }
      }
      if (match) {
        const indices = [];
        for (let j = 0; j < normExample.length; j++) {
          indices.push(i + j);
        }
        results.push(indices);
      }
    }
    return results;
  }
}
