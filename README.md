# darsulquran
1. CSV column headers
1.1 ayah.csv
Column	Description
index	Unique ID of the ayah across the entire Qur’ān
juz	Juz number (1‑30) that the ayah belongs to
juz_index	Sequence of the ayah within its Juz
surah	Surah number (1‑114)
surah_index	Sequence of the ayah within its Surah
mark	Marker or delimiter (e.g. verse ending)
text	Arabic text of the ayah
1.2 juz.csv
Column	Description
index	Juz number (1‑30)
name	Juz name (traditional Arabic name)
start_surah	Surah number where the Juz starts
start_surah_name	Name of the surah where the Juz starts (appears twice in the header; likely a duplication error)
start_verse	Ayah number within the starting surah
end_surah	Surah number where the Juz ends
end_verse	Ayah number within the ending surah
phonetic	Phonetic transliteration of the Juz name
english	English translation of the Juz name

Note: The header start_surah_name appears twice in the provided list. It is likely that the second occurrence should be end_surah_name or that the first is a duplicate. Ensure the CSV file has unique column names before parsing.

1.3 Surah.csv
Column	Description
index	Surah number (1‑114)
name	Arabic name of the surah
latin	Latin transliteration (Romanisation)
phonetic	Phonetic transcription
revelation_place	Mecca or Medina
revelation_order	Order in which the surah was revealed
bismillah_pre	Whether “Bismillah” precedes the surah (0/1)
verses_count	Number of verses in the surah
translated_name	English name
manzil	Manzil (division used in recitation)
1.4 words.csv

This file lists individual words along with morphological analysis.

Column	Description
index	Unique ID for the word across the Qur’ān
juz	Juz number where the word occurs
juz_index	Sequence of the word within the Juz
surah	Surah number where the word occurs
surah_index	Sequence of the word within the Surah
ayah	Verse number within the Surah (this is Surah‑relative)
ayah_index	Sequence of the word within the verse
ayah_id	Global ayah index (foreign key to ayah.csv)
word	Arabic word
phonetic	Phonetic transcription
translation	English translation
lemma	Lemma form of the word
LEM	Lemma ID or code (may duplicate lemma)
root_letters	Three‑letter Arabic root
ROOT	Root ID or code
POS	Part of speech
PRON	Pronoun status or morphological tag
FORM	Morphological form (e.g., tense, mood)
morphology	Full morphological tag
1.5 muqattaat.csv
Column	Description
index	Unique record ID
surah_name	Name of the surah
surah	Surah number (foreign key)
phonetic	Phonetic transcription of the muqaṭṭaʿāt
muqaṭṭaāt	Disconnected letter(s) for that surah
complete_ayah	Ayah text that contains the muqaṭṭaʿāt