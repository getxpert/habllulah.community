/**
 * Buckwalter Arabic Transliteration
 * Converts ASCII characters to Arabic script using the standard Buckwalter mapping.
 * Reference: https://en.wikipedia.org/wiki/Buckwalter_transliteration
 */

/** ASCII → Arabic mapping */
const buckwalterToArabic: Record<string, string> = {
    "'": '\u0621', // ء  Hamza
    '|': '\u0622', // آ  Alef with Madda
    '>': '\u0623', // أ  Alef with Hamza Above
    'O': '\u0623', // أ  Alef with Hamza Above (alt)
    '&': '\u0624', // ؤ  Waw with Hamza Above
    'W': '\u0624', // ؤ  Waw with Hamza Above (alt)
    '<': '\u0625', // إ  Alef with Hamza Below
    'I': '\u0625', // إ  Alef with Hamza Below (alt)
    '}': '\u0626', // ئ  Yeh with Hamza Above
    'A': '\u0627', // ا  Alef
    'b': '\u0628', // ب  Beh
    'p': '\u0629', // ة  Teh Marbuta
    't': '\u062A', // ت  Teh
    'v': '\u062B', // ث  Theh
    'j': '\u062C', // ج  Jeem
    'H': '\u062D', // ح  Hah
    'x': '\u062E', // خ  Khah
    'd': '\u062F', // د  Dal
    '*': '\u0630', // ذ  Thal
    'r': '\u0631', // ر  Reh
    'z': '\u0632', // ز  Zain
    's': '\u0633', // س  Seen
    '$': '\u0634', // ش  Sheen
    'S': '\u0635', // ص  Sad
    'D': '\u0636', // ض  Dad
    'T': '\u0637', // ط  Tah
    'Z': '\u0638', // ظ  Zah
    'E': '\u0639', // ع  Ain
    'g': '\u063A', // غ  Ghain
    '_': '\u0640', // ـ  Tatweel
    'f': '\u0641', // ف  Feh
    'q': '\u0642', // ق  Qaf
    'k': '\u0643', // ك  Kaf
    'l': '\u0644', // ل  Lam
    'm': '\u0645', // م  Meem
    'n': '\u0646', // ن  Noon
    'h': '\u0647', // ه  Heh
    'w': '\u0648', // و  Waw
    'Y': '\u0649', // ى  Alef Maksura
    'y': '\u064A', // ي  Yeh
    'F': '\u064B', // ً  Fathatan
    'N': '\u064C', // ٌ  Dammatan
    'K': '\u064D', // ٍ  Kasratan
    'a': '\u064E', // َ  Fatha
    'u': '\u064F', // ُ  Damma
    'i': '\u0650', // ِ  Kasra
    '~': '\u0651', // ّ  Shadda
    'o': '\u0652', // ْ  Sukun
    '`': '\u0670', // ٰ  Superscript Alef
    '{': '\u0671', // ٱ  Alef Wasla
};

/** Arabic → ASCII reverse mapping (built from the primary map) */
const arabicToBuckwalter: Record<string, string> = {};
// Build reverse map, preferring shorter/primary keys
for (const [ascii, arabic] of Object.entries(buckwalterToArabic)) {
    if (!(arabic in arabicToBuckwalter)) {
        arabicToBuckwalter[arabic] = ascii;
    }
}

/**
 * Convert Buckwalter ASCII text to Arabic script.
 * Characters not in the mapping are passed through unchanged.
 */
export function toArabic(ascii: string): string {
    let result = '';
    for (const ch of ascii) {
        result += buckwalterToArabic[ch] ?? ch;
    }
    return result;
}

/**
 * Convert Arabic script to Buckwalter ASCII.
 * Characters not in the mapping are passed through unchanged.
 */
export function toAscii(arabic: string): string {
    let result = '';
    for (const ch of arabic) {
        result += arabicToBuckwalter[ch] ?? ch;
    }
    return result;
}
