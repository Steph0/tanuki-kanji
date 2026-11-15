import { containsKanji } from "./containsKanji.ts";

const JAPANESE_WORD_SEGMENTER: Intl.Segmenter | undefined =
  typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ja-JP", { granularity: "word" }) : undefined;

export function extractFirstKanjiWord(kanjiInput: string): string {
  if (JAPANESE_WORD_SEGMENTER === undefined) {
    throw new Error("Intl.Segmenter is unavailable in this browser");
  }
  for (const { segment, isWordLike } of JAPANESE_WORD_SEGMENTER.segment(kanjiInput)) {
    if (isWordLike && containsKanji(segment)) {
      return segment;
    }
  }
  throw new Error("Kanji input has no kanji-bearing word");
}
