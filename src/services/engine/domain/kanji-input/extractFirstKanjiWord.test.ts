import { describe, expect, test } from "vitest";
import { extractFirstKanjiWord } from "./extractFirstKanjiWord.ts";

describe("extractFirstKanjiWord", () => {
  test.each([
    ["a sentence whose first word is a pronoun", "私は田中さんです", "私"],
    ["a sentence whose first word is one kanji", "入っている小包には取り扱い注意とかくべきです", "入"],
    ["two adjacent words where only the first is taught", "取り扱い注意", "取り扱い"],
    ["kana-only words before the first kanji word", "これは森です", "森"],
    ["a kanji word wearing kana", "お茶", "お茶"],
    ["one whole jukugo word", "注意報", "注意報"],
    ["one single kanji word", "森", "森"],
  ])("takes the first kanji-bearing word from %s", (_label, input, expected) => {
    expect(extractFirstKanjiWord(input)).toBe(expected);
  });

  test.each([
    ["kana only", "ひらがな"],
    ["empty", ""],
  ])("throws when the input has no kanji-bearing word: %s", (_label, input) => {
    expect(() => extractFirstKanjiWord(input)).toThrow("Kanji input has no kanji-bearing word");
  });
});
