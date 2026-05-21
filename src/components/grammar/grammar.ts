import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { AppState } from '../../services/app-state.service';
import { QuranDB } from '../../services/quran-db.service';

interface GrammarExample {
  text: string;
  surahIndex: number; // 0-based
  ayahIndex: number;  // 0-based
  surahName: string;
  ayahNumber: number; // 1-based display
  wordIndices?: number[]; // 0-based
}

interface GrammarSubTopic {
  name: string;
  arabicName: string;
  description: string;
  example?: GrammarExample;
}

interface GrammarTopic {
  id: number;
  arabicTitle: string;
  englishTitle: string;
  description: string;
  subTopics?: GrammarSubTopic[];
  example?: GrammarExample;
}

interface GrammarCategory {
  id: number;
  title: string;
  arabicTitle: string;
  icon: string;
  color: string;
  topics: GrammarTopic[];
}

@Component({
  selector: 'app-grammar',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatIconModule, MatButtonModule, MatExpansionModule],
  templateUrl: './grammar.html',
  styleUrl: './grammar.css',
})
export class Grammar {
  appState = inject(AppState);
  quranDB = inject(QuranDB);

  categories: GrammarCategory[] = [
    // ═══════════════════════════════════════════════════════════
    // 1. THE SYNTAX OF NOMINALS
    // ═══════════════════════════════════════════════════════════
    {
      id: 1,
      title: 'The Syntax of Nominals',
      arabicTitle: 'بناء الأسماء',
      icon: 'text_fields',
      color: '#1565c0',
      topics: [
        {
          id: 11,
          arabicTitle: 'الجنس',
          englishTitle: 'Gender',
          description: 'In Arabic linguistics, gender may refer to semantic, morphemic or grammatical gender. Nouns are tagged for grammatical gender since this determines syntactic function. Semantic gender is based on meaning, morphemic gender on word form (e.g. ta-marbuta suffix), and grammatical gender on syntactic function and agreement rules.',
          subTopics: [
            {
              name: 'Semantic Gender',
              arabicName: 'الجنس الدلالي',
              description: 'Determined by the meaning of a noun. E.g. حامل (pregnant) and بنت (girl) are feminine; ملائكة (angels) is masculine.',
            },
            {
              name: 'Morphemic Gender',
              arabicName: 'الجنس الصرفي',
              description: 'Specifies the form of the morpheme. The ta-marbuta and āt suffix are feminine morphemes. E.g. خليفة (Caliph) is morphemically feminine but semantically masculine.',
            },
            {
              name: 'Grammatical Gender',
              arabicName: 'الجنس النحوي',
              description: 'Determines how nouns and adjectives function syntactically. Rational plurals agree with semantic gender; irrational plurals take feminine singular adjectives.',
              example: { text: 'مُعَقِّبَـٰتٌ', surahIndex: 12, ayahIndex: 10, surahName: 'Ar-Ra\'d', ayahNumber: 11, wordIndices: [1] }
            }
          ]
        },
        {
          id: 12,
          arabicTitle: 'الصفة',
          englishTitle: 'Adjectives',
          description: 'An adjective depends on a nominal through a ṣifa (صفة) relation, following the noun it modifies. It agrees in gender, number, definiteness and grammatical case. An exception: a feminine singular adjective can describe an irrational plural noun.',
          example: { text: 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', surahIndex: 0, ayahIndex: 2, surahName: 'Al-Fatihah', ayahNumber: 3, wordIndices: [0, 1] }
        },
        {
          id: 13,
          arabicTitle: 'الإضافة',
          englishTitle: 'Possessives (Idāfa)',
          description: 'The iḍāfa (إضافة) construction relates two nouns in a possessive/genitive relation. The second noun (dependent) is always in the genitive case majrūr (مجرور). Three constraints: the head noun has no definite article, no tanwīn, and the dependent must be genitive.',
          example: { text: 'حَدِيثُ ٱلْغَـٰشِيَةِ', surahIndex: 87, ayahIndex: 0, surahName: 'Al-Ghashiyah', ayahNumber: 1, wordIndices: [2, 3] }
        },
        {
          id: 14,
          arabicTitle: 'البدل',
          englishTitle: 'Apposition (Badl)',
          description: 'Two nouns placed side by side with the same syntactic function and case ending. In traditional grammar known as badl (بدل). Both nouns must share the same grammatical case.',
          example: { text: 'نَاصِيَةٍ', surahIndex: 95, ayahIndex: 15, surahName: 'Al-Alaq', ayahNumber: 16, wordIndices: [0] }
        },
        {
          id: 15,
          arabicTitle: 'التمييز',
          englishTitle: 'Specification (Tamyīz)',
          description: 'The tamyīz (تمييز) relation places a dependent noun into the accusative case manṣūb (منصوب) and specifies the degree of the head word.',
          example: { text: 'سَبْعُونَ ذِرَاعًا', surahIndex: 68, ayahIndex: 31, surahName: 'Al-Haqqah', ayahNumber: 32, wordIndices: [4, 5] }
        },
        {
          id: 16,
          arabicTitle: 'المركب العددي',
          englishTitle: 'Numbers (Murakkab)',
          description: 'Cardinal numbers 13–19 are compound structures (murakkab) always in the accusative case. The first word has opposite gender of the counted noun; the second agrees in gender.',
          example: { text: 'تِسْعَةَ عَشَرَ', surahIndex: 73, ayahIndex: 29, surahName: 'Al-Muddaththir', ayahNumber: 30, wordIndices: [1, 2] }
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════
    // 2. VERBS, SUBJECTS AND OBJECTS
    // ═══════════════════════════════════════════════════════════
    {
      id: 2,
      title: 'Verbs, Subjects & Objects',
      arabicTitle: 'الأفعال والفاعل والمفعول',
      icon: 'edit_note',
      color: '#2e7d32',
      topics: [
        {
          id: 21,
          arabicTitle: 'أوزان الأفعال',
          englishTitle: 'Verb Forms (Awzān)',
          description: 'Words are derived from a root template of 3 or 4 radical letters. Using the pattern system فَعَلَ (F-ʿ-L), ten standard triliteral forms (I–X) and four quadriliteral forms are derived, each adding specific semantic nuance.',
          subTopics: [
            {
              name: 'Form I – Base',
              arabicName: 'فَعَلَ',
              description: 'The basic unaugmented verb form.',
              example: { text: 'كَتَبَ', surahIndex: 1, ayahIndex: 186, surahName: 'Al-Baqarah', ayahNumber: 187, wordIndices: [27] }
            },
            {
              name: 'Form II – Intensive/Causative',
              arabicName: 'فَعَّلَ',
              description: 'Intensity, making oneself do, or causative (making another do). E.g. عَلَّمَ (taught).',
              example: { text: 'عَلَّمَ', surahIndex: 95, ayahIndex: 3, surahName: 'Al-Alaq', ayahNumber: 4, wordIndices: [1] }
            },
            {
              name: 'Form IV – Causative',
              arabicName: 'أَفْعَلَ',
              description: 'Reflexive causative: making oneself do something transformative. E.g. يُهْلِكَ (destroys), أَرَادَ (intended).',
              example: { text: 'أَرَادَ', surahIndex: 11, ayahIndex: 24, surahName: 'Yusuf', ayahNumber: 25, wordIndices: [14] }
            },
            {
              name: 'Form X – Seeking/Reflexive',
              arabicName: 'اسْتَفْعَلَ',
              description: 'Seeking an action to be done, reflexive causative or transformative. E.g. اسْتَغْفِرِ (seek forgiveness).',
              example: { text: 'وَٱسْتَغْفِرِ', surahIndex: 3, ayahIndex: 105, surahName: 'An-Nisa', ayahNumber: 106, wordIndices: [0] }
            }
          ]
        },
        {
          id: 22,
          arabicTitle: 'الفاعل والمفعول به',
          englishTitle: 'Subjects & Objects',
          description: 'Every active verb must have a subject fāʿil (فاعل). Passive verbs have nāib fāʿil (نائب فاعل). Subjects are nominative marfūʿ (مرفوع); objects are accusative manṣūb (منصوب). Ditransitive verbs take two objects.',
          example: { text: 'زُلْزِلَتِ ٱلْأَرْضُ', surahIndex: 98, ayahIndex: 0, surahName: 'Az-Zalzalah', ayahNumber: 1, wordIndices: [1, 2] }
        },
        {
          id: 23,
          arabicTitle: 'كان وأخواتها',
          englishTitle: 'The Verb kāna (كان)',
          description: 'Certain verbs take a subject and predicate instead of subject and object. The subject ism kāna (اسم كان) is nominative; the predicate khabar kāna (خبر كان) is accusative. Related verbs: laysa, ṣāra, aṣbaḥa, ẓalla, etc.',
          example: { text: 'كَانَ تَوَّابًا', surahIndex: 109, ayahIndex: 2, surahName: 'An-Nasr', ayahNumber: 3, wordIndices: [5, 6] }
        },
        {
          id: 24,
          arabicTitle: 'المنصوب والمجزوم',
          englishTitle: 'Verb Moods',
          description: 'Imperfect verbs (فعل مضارع) have three moods: indicative marfūʿ (مرفوع), subjunctive manṣūb (منصوب), and jussive majzūm (مجزوم).',
          subTopics: [
            {
              name: 'Subjunctive Mood',
              arabicName: 'المنصوب',
              description: 'Used after particles like lan (لن), an (أن), and the purpose lām prefix. Indicates intent, purpose, expectation, or possibility.',
              example: { text: 'لَن نُّعْجِزَهُۥ', surahIndex: 71, ayahIndex: 11, surahName: 'Al-Jinn', ayahNumber: 12, wordIndices: [8, 9] }
            },
            {
              name: 'Jussive Mood',
              arabicName: 'المجزوم',
              description: 'Used after lam (لم), imperative lām, prohibition lā (لا), and in conditional clauses.',
              example: { text: 'أَلَمْ نَشْرَحْ', surahIndex: 93, ayahIndex: 0, surahName: 'Ash-Sharh', ayahNumber: 1, wordIndices: [0, 1] }
            }
          ]
        },
        {
          id: 25,
          arabicTitle: 'فعل الأمر',
          englishTitle: 'Imperative Verbs',
          description: 'Commands (أمر) and prohibitions (نهي). Commands use the imperative form or the lām prefix with a jussive verb. Prohibitions use lā + imperfect jussive.',
          subTopics: [
            {
              name: 'Command (Amr)',
              arabicName: 'أمر',
              description: 'Direct command using imperative verb form.',
              example: { text: 'سَبِّحِ ٱسْمَ رَبِّكَ', surahIndex: 86, ayahIndex: 0, surahName: 'Al-A\'la', ayahNumber: 1, wordIndices: [0, 1, 2] }
            },
            {
              name: 'Prohibition (Nahy)',
              arabicName: 'نهي',
              description: 'Negative imperative using لا + jussive verb. Translated as "do not".',
              example: { text: 'لَا تُطِعِ ٱلْمُكَذِّبِينَ', surahIndex: 67, ayahIndex: 7, surahName: 'Al-Qalam', ayahNumber: 8, wordIndices: [0, 1, 2] }
            }
          ]
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════
    // 3. PHRASES AND CLAUSES
    // ═══════════════════════════════════════════════════════════
    {
      id: 3,
      title: 'Phrases & Clauses',
      arabicTitle: 'الجمل والعبارات',
      icon: 'account_tree',
      color: '#6a1b9a',
      topics: [
        {
          id: 31,
          arabicTitle: 'الجار والمجرور',
          englishTitle: 'Preposition Phrases',
          description: 'Preposition phrases use the genitive case and can attach to nouns or verbs. The preposition governs the case of the following noun, placing it in the genitive majrūr (مجرور).',
          example: { text: 'بِسْمِ ٱللَّهِ', surahIndex: 0, ayahIndex: 0, surahName: 'Al-Fatihah', ayahNumber: 1, wordIndices: [0, 1] }
        },
        {
          id: 32,
          arabicTitle: 'حرف العطف',
          englishTitle: 'Coordinating Conjunctions',
          description: 'Connect two words, phrases or clauses (حرف عطف). Common conjunctions include wa (و), fa (ف), thumma (ثم), and aw (أو).',
        },
        {
          id: 33,
          arabicTitle: 'الجملة التابعة',
          englishTitle: 'Subordinate Clauses',
          description: 'Introduced by subordinating conjunctions like an (أن) or relative pronouns. These create dependent clauses within a larger sentence structure.',
        },
        {
          id: 34,
          arabicTitle: 'الشرط وجواب الشرط',
          englishTitle: 'Conditional Sentences',
          description: 'Formed of two clauses: the condition (شرط) and the result (جواب شرط). Conditional particles include in (إن), idhā (إذا), man (من), and mā (ما).',
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════
    // 4. ADVERBIAL EXPRESSIONS
    // ═══════════════════════════════════════════════════════════
    {
      id: 4,
      title: 'Adverbial Expressions',
      arabicTitle: 'المنصوبات',
      icon: 'swap_horiz',
      color: '#e65100',
      topics: [
        {
          id: 41,
          arabicTitle: 'الحال',
          englishTitle: 'Circumstantial Accusative (Ḥāl)',
          description: 'Describes the circumstances under which an action takes place. The dependent word is in the accusative case manṣūb (منصوب). Often an active participle depending on a verb.',
          example: { text: 'جَمْعًا', surahIndex: 99, ayahIndex: 4, surahName: 'Al-Adiyat', ayahNumber: 5, wordIndices: [2] }
        },
        {
          id: 42,
          arabicTitle: 'المفعول المطلق',
          englishTitle: 'Cognate Accusative (Mafʿūl Muṭlaq)',
          description: 'A verbal noun in the accusative used to emphasize the verb. Both share the same root and resonate phonetically. Known as mafʿūl muṭlaq (مفعول مطلق).',
          example: { text: 'صَبَبْنَا ٱلْمَآءَ صَبًّا', surahIndex: 79, ayahIndex: 24, surahName: 'Abasa', ayahNumber: 25, wordIndices: [1, 2, 3] }
        },
        {
          id: 43,
          arabicTitle: 'المفعول لأجله',
          englishTitle: 'Accusative of Purpose',
          description: 'The mafʿūl li-ajlihi (المفعول لأجله) expresses the reason or purpose of an action. The word is in the accusative case manṣūb (منصوب).',
        },
        {
          id: 44,
          arabicTitle: 'المفعول معه',
          englishTitle: 'Comitative Object',
          description: 'The mafʿūl maʿahu (المفعول معه) expresses accompaniment. It is in the accusative case and is introduced by the comitative wa (واو المعية).',
        }
      ]
    },

    // ═══════════════════════════════════════════════════════════
    // 5. THE SYNTAX OF PARTICLES
    // ═══════════════════════════════════════════════════════════
    {
      id: 5,
      title: 'The Syntax of Particles',
      arabicTitle: 'بناء الحروف',
      icon: 'hub',
      color: '#c62828',
      topics: [
        {
          id: 51,
          arabicTitle: 'همزة الاستفهام والتسوية',
          englishTitle: 'The Particle Alif (أ)',
          description: 'Used as an interrogative prefix (همزة استفهام) translated as "is", "are", "do", or as a particle of equalization (همزة التسوية) translated as "whether". The equalizational sense appears 6 times in the Quran.',
          subTopics: [
            {
              name: 'Interrogative Alif',
              arabicName: 'همزة الاستفهام',
              description: 'Forms a question. Over 500 occurrences in the Quran.',
              example: { text: 'أَلَيْسَ ٱللَّهُ', surahIndex: 94, ayahIndex: 7, surahName: 'At-Tin', ayahNumber: 8, wordIndices: [0, 1] }
            },
            {
              name: 'Alif of Equalization',
              arabicName: 'همزة التسوية',
              description: 'Not interrogative; indicates equality. Translated as "whether". Six occurrences: (2:6), (7:193), (14:21), (26:136), (36:10), (63:6).',
              example: { text: 'ءَأَنذَرْتَهُمْ', surahIndex: 1, ayahIndex: 5, surahName: 'Al-Baqarah', ayahNumber: 6, wordIndices: [5] }
            }
          ]
        },
        {
          id: 52,
          arabicTitle: 'إنّ وأخواتها',
          englishTitle: 'The Particle Inna (إنّ)',
          description: 'An accusative particle (حرف نصب) — verb-like (حرف مشبه بالفعل). Takes a subject ism inna (اسم إن) in the accusative and a predicate khabar inna (خبر إن) in the nominative. Sisters: anna, laʿalla, lākinna, ka-anna, layta.',
          example: { text: 'إِنَّ ٱلْإِنسَـٰنَ لِرَبِّهِۦ لَكَنُودٌ', surahIndex: 99, ayahIndex: 5, surahName: 'Al-Adiyat', ayahNumber: 6, wordIndices: [0, 1] }
        },
        {
          id: 53,
          arabicTitle: 'حرف الفاء',
          englishTitle: 'The Particle Fa (ف)',
          description: 'Functions as a conjunction, resumption particle, or cause particle (فاء السببية). As a cause particle, it places the following verb into the subjunctive mood.',
        },
        {
          id: 54,
          arabicTitle: 'حرف النداء',
          englishTitle: 'Vocative Particles',
          description: 'Used to call or address someone. Can place a noun into the nominative or accusative case depending on the construction.',
        },
        {
          id: 55,
          arabicTitle: 'الاستثناء',
          englishTitle: 'Exceptive Particles',
          description: 'Used for exception (الاستثناء). May place a noun into the accusative case depending on the type of exception — complete connected, complete disconnected, or incomplete.',
        }
      ]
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
      source: 'grammar'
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
