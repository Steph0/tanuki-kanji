const KANJI_PATTERN = /[\u4E00-\u9FFF]/u;

export function containsKanji(text: string): boolean {
  return KANJI_PATTERN.test(text);
}
