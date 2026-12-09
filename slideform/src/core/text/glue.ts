/**
 * Rules that keep words together on one line (no break between them):
 * short prepositions/conjunctions with the next word, numbers with units,
 * dashes with the previous word, initials with surnames, № with numbers.
 */

const SHORT_BEFORE = new Set([
  // ru
  "а",
  "в",
  "и",
  "к",
  "о",
  "с",
  "у",
  "я",
  "во",
  "за",
  "из",
  "ко",
  "на",
  "не",
  "ни",
  "но",
  "об",
  "от",
  "по",
  "со",
  "до",
  "то",
  "же",
  "ли",
  "бы",
  "да",
  "из-за",
  "под",
  "над",
  "при",
  "для",
  "без",
  "про",
  "как",
  "что",
  // en
  "a",
  "an",
  "the",
  "of",
  "to",
  "in",
  "on",
  "at",
  "by",
  "or",
  "and",
  "for",
  "is",
  "i",
  // misc
  "№",
  "§",
]);

const UNITS = new Set([
  "%",
  "‰",
  "₽",
  "$",
  "€",
  "£",
  "¥",
  "руб",
  "руб.",
  "р.",
  "тыс",
  "тыс.",
  "млн",
  "млн.",
  "млрд",
  "млрд.",
  "трлн",
  "кг",
  "г",
  "г.",
  "гг.",
  "т",
  "км",
  "м",
  "см",
  "мм",
  "л",
  "мл",
  "ч",
  "мин",
  "сек",
  "с",
  "дн",
  "дн.",
  "лет",
  "года",
  "год",
  "чел",
  "чел.",
  "шт",
  "шт.",
  "pp",
  "п.п.",
  "x",
  "×",
  "k",
  "m",
  "bn",
  "kg",
  "km",
  "ms",
  "s",
  "h",
]);

const DASH = /^[—–]/;
const NUMBER = /^[+\-−]?[$€£₽]?\d[\d\s.,]*[%x×]?$/;
const INITIAL = /^[A-ZА-ЯЁ]\.$/;

function core(word: string): string {
  return word
    .toLowerCase()
    .replace(/^[«"“„(\[]+/, "")
    .replace(/[»"”)\],;:!?]+$/, "");
}

/** True when there must be no line break between `left` and `right`. */
export function mustGlue(left: string, right: string): boolean {
  if (DASH.test(right)) return true;
  const l = core(left);
  if (SHORT_BEFORE.has(l) && !/[,;:.!?]$/.test(left)) return true;
  if (NUMBER.test(left) && UNITS.has(core(right))) return true;
  if (INITIAL.test(left)) return true;
  return false;
}
