import { beforeEach, describe, expect, test, vi } from "vitest";
import { extractFirstKanjiWord } from "./extractFirstKanjiWord.ts";
import { KanjiInput } from "./KanjiInput.ts";
import { KANJI_INPUT_MAX_LENGTH } from "./validation/KanjiInputValidationPolicy.ts";
import { KanjiInputValidationStatus } from "./validation/KanjiInputValidationStatus.ts";

vi.mock("./extractFirstKanjiWord.ts", () => ({ extractFirstKanjiWord: vi.fn(() => "私") }));

describe("KanjiInput", () => {
  beforeEach(() => {
    vi.mocked(extractFirstKanjiWord).mockClear();
  });

  test("does not derive the first word while validating", () => {
    const result = KanjiInput.create("私は田中さんです");
    expect(result.status).toBe(KanjiInputValidationStatus.VALID);
    expect(vi.mocked(extractFirstKanjiWord)).not.toHaveBeenCalled();
  });

  test("derives the first word on demand when the accessor is read", () => {
    const result = KanjiInput.create("私は田中さんです");
    expect(result.status).toBe(KanjiInputValidationStatus.VALID);
    if (result.status === KanjiInputValidationStatus.VALID) {
      expect(result.value.firstKanjiWord).toBe("私");
      expect(vi.mocked(extractFirstKanjiWord)).toHaveBeenCalledWith("私は田中さんです");
    }
  });

  test("hands back an instance with its proven text when valid", () => {
    const result = KanjiInput.create("森");
    expect(result.status).toBe(KanjiInputValidationStatus.VALID);
    if (result.status === KanjiInputValidationStatus.VALID) {
      expect(result.value).toBeInstanceOf(KanjiInput);
      expect(result.value.value).toBe("森");
    }
  });

  test("padded input behaves like trimmed input", () => {
    const padded = KanjiInput.create("  森  ");
    expect(padded.status).toBe(KanjiInputValidationStatus.VALID);
    if (padded.status === KanjiInputValidationStatus.VALID) {
      expect(padded.value.value).toBe("森");
    }
  });

  test("flags spaces-only as empty with no value", () => {
    expect(KanjiInput.create("   ")).toEqual({ status: KanjiInputValidationStatus.EMPTY });
  });

  test("flags foreign characters with no value", () => {
    expect(KanjiInput.create("hello")).toEqual({ status: KanjiInputValidationStatus.INVALID_CHARACTERS });
  });

  test("flags kana-only with no value", () => {
    expect(KanjiInput.create("ひらがな")).toEqual({ status: KanjiInputValidationStatus.MISSING_KANJI });
  });

  test("flags an overlong word with no value", () => {
    expect(KanjiInput.create("森".repeat(KANJI_INPUT_MAX_LENGTH + 1))).toEqual({
      status: KanjiInputValidationStatus.TOO_LONG,
    });
  });
});
