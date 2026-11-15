import { describe, expect, test } from "vitest";
import { containsKanji } from "./containsKanji.ts";

describe("containsKanji", () => {
  test.each([
    ["a single kanji", "森"],
    ["a whole jukugo", "注意報"],
    ["a kanji among hiragana", "ひらがな森"],
    ["a kanji after katakana", "カタカナ森"],
  ])("spots the kanji in %s", (_label, text) => {
    expect(containsKanji(text)).toBe(true);
  });

  test.each([
    ["hiragana only", "ひらがな"],
    ["katakana only", "カタカナ"],
    ["the iteration mark", "々"],
    ["the katakana ソ and ゾ", "ソゾ"],
    ["an empty text", ""],
  ])("reports no kanji in %s", (_label, text) => {
    expect(containsKanji(text)).toBe(false);
  });

  test("counts the edges of the unified ideograph range as kanji", () => {
    expect(containsKanji("\u4E00")).toBe(true);
    expect(containsKanji("\u9FFF")).toBe(true);
  });

  test("ignores characters just outside the unified ideograph range", () => {
    expect(containsKanji("\u4DFF")).toBe(false);
    expect(containsKanji("\uA000")).toBe(false);
  });
});
