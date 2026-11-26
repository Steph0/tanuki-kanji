import { beforeEach, describe, expect, test, vi } from "vitest";
import { KanjiInput } from "../../domain/kanji-input/KanjiInput.ts";
import { KanjiInputValidationStatus } from "../../domain/kanji-input/validation/KanjiInputValidationStatus.ts";
import { TanukiKanjiLesson } from "../../domain/tanuki-kanji-lesson/TanukiKanjiLesson.ts";
import { InvalidKanjiInput, runTanukiKanjiLesson } from "./runTanukiKanjiLessonController.ts";

const LESSON_CONTENT = JSON.stringify({
  word: "注意報",
  reading: "ちゅういほう",
  meaning: "A weather warning or advisory.",
  memorizationTip: "Imagine a water pourer (注) with a listening heart (意) while a messenger (報) warns of weather.",
  blocks: [
    {
      text: "注意",
      type: "jukugo",
      characters: [
        {
          character: "注",
          onyomi: ["チュウ"],
          kunyomi: ["そそぐ"],
          radicals: [{ radical: "氵", meaning: "water", history: "The water radical 氵 began as a drawing of water." }],
        },
        {
          character: "意",
          onyomi: ["イ"],
          kunyomi: [],
          radicals: [{ radical: "心", meaning: "heart", history: "The character 心 began as a drawing of a heart." }],
        },
      ],
      memorizationTip: "Imagine a water pourer (注) with a listening heart (意).",
    },
    {
      text: "報",
      type: "tankanji",
      characters: [
        {
          character: "報",
          onyomi: ["ホウ"],
          kunyomi: ["むくいる"],
          radicals: [
            { radical: "又", meaning: "hand", history: "The character 又 began as a drawing of a right hand." },
          ],
        },
      ],
      memorizationTip: "Imagine a messenger (報) raising a hand to shout a weather warning.",
    },
  ],
});

const { getLessonMock } = vi.hoisted(() => ({
  getLessonMock: vi.fn<(provenKanjiInput: KanjiInput) => Promise<TanukiKanjiLesson>>(),
}));

vi.mock("../../infrastructure/openrouter/getTanukiKanjiLesson.ts", () => ({
  getTanukiKanjiLesson: getLessonMock,
}));

describe("runTanukiKanjiLessonController unit", () => {
  beforeEach(() => {
    getLessonMock.mockReset();
    getLessonMock.mockResolvedValue(TanukiKanjiLesson.create(LESSON_CONTENT));
  });

  describe("lesson contract", () => {
    describe("nominal", () => {
      test("resolves the lesson JSON verbatim", async () => {
        await expect(runTanukiKanjiLesson("注意報")).resolves.toBe(LESSON_CONTENT);
      });

      test("resolves the five top-level lesson fields in the agreed order", async () => {
        const lessonContent = await runTanukiKanjiLesson("注意報");

        expect(Object.keys(JSON.parse(lessonContent) as Record<string, unknown>)).toEqual([
          "word",
          "reading",
          "meaning",
          "memorizationTip",
          "blocks",
        ]);
      });

      test("resolves one whole-word tip before blocks carrying both block types", async () => {
        const lessonContent = await runTanukiKanjiLesson("注意報");

        const parsed = JSON.parse(lessonContent) as {
          memorizationTip: string;
          blocks: Array<{
            type: string;
            characters: Array<{ onyomi: string[]; kunyomi: string[] }>;
            memorizationTip: string;
          }>;
        };
        expect(parsed.memorizationTip).toBe(
          "Imagine a water pourer (注) with a listening heart (意) while a messenger (報) warns of weather.",
        );
        expect(parsed.blocks.map((block) => block.type)).toEqual(["jukugo", "tankanji"]);
        expect(parsed.blocks[0].memorizationTip).toBe("Imagine a water pourer (注) with a listening heart (意).");
        expect(parsed.blocks[1].memorizationTip).toBe(
          "Imagine a messenger (報) raising a hand to shout a weather warning.",
        );
        expect(parsed.blocks[0].characters[0]).toMatchObject({ onyomi: ["チュウ"], kunyomi: ["そそぐ"] });
        expect(parsed.blocks[0].characters[1].kunyomi).toEqual([]);
      });
    });

    describe("errors", () => {
      test.each([
        ["", KanjiInputValidationStatus.EMPTY],
        ["hello", KanjiInputValidationStatus.INVALID_CHARACTERS],
        ["かな", KanjiInputValidationStatus.MISSING_KANJI],
        ["森".repeat(22), KanjiInputValidationStatus.TOO_LONG],
      ])("rejects %s with the %s boundary error", async (raw, status) => {
        const pending = runTanukiKanjiLesson(raw);

        await expect(pending).rejects.toBeInstanceOf(InvalidKanjiInput);
        await expect(pending).rejects.toMatchObject({ name: "InvalidKanjiInput", status });
      });

      test("never calls the provider for an invalid word", async () => {
        await expect(runTanukiKanjiLesson("hello")).rejects.toBeInstanceOf(InvalidKanjiInput);

        expect(getLessonMock).not.toHaveBeenCalled();
      });

      test("propagates the provider rejection untouched", async () => {
        const failure = new Error("provider unavailable");
        getLessonMock.mockRejectedValueOnce(failure);

        await expect(runTanukiKanjiLesson("森")).rejects.toBe(failure);
      });
    });
  });

  describe("interaction with the domain", () => {
    test("hands the raw text to the creator untouched", async () => {
      const createSpy = vi.spyOn(KanjiInput, "create");

      await runTanukiKanjiLesson("  森  ");

      expect(createSpy).toHaveBeenCalledWith("  森  ");
    });

    test("hands the proven KanjiInput to the provider", async () => {
      await runTanukiKanjiLesson("注意報");

      expect(getLessonMock).toHaveBeenCalledTimes(1);
      const provenKanjiInput = getLessonMock.mock.calls[0][0];
      expect(provenKanjiInput).toBeInstanceOf(KanjiInput);
      expect(provenKanjiInput.value).toBe("注意報");
    });

    test("hands the full input, not just the lesson word, to the provider", async () => {
      await runTanukiKanjiLesson("私は田中さんです");

      expect(getLessonMock).toHaveBeenCalledTimes(1);
      const provenKanjiInput = getLessonMock.mock.calls[0][0];
      expect(provenKanjiInput).toBeInstanceOf(KanjiInput);
      expect(provenKanjiInput.value).toBe("私は田中さんです");
    });
  });
});
