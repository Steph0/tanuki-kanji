import { describe, expect, test, vi } from "vitest";
import { KanjiInputValidationStatus } from "../../domain/kanji-input/validation/KanjiInputValidationStatus.ts";
import { TanukiKanjiLesson } from "../../domain/tanuki-kanji-lesson/TanukiKanjiLesson.ts";
import { tanukiKanjiLessonAPI } from "./runTanukiKanjiLessonApi.ts";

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

vi.mock("../../infrastructure/openrouter/getTanukiKanjiLesson.ts", () => ({
  getTanukiKanjiLesson: () => {
    const lesson = TanukiKanjiLesson.create(LESSON_CONTENT);
    return Promise.resolve(lesson);
  },
}));

describe("runTanukiKanjiLessonApi integration", () => {
  test("resolves the lesson JSON end to end", async () => {
    const lessonContent = await tanukiKanjiLessonAPI("注意報");

    expect(lessonContent).toBe(LESSON_CONTENT);
    expect(Object.keys(JSON.parse(lessonContent) as Record<string, unknown>)).toEqual([
      "word",
      "reading",
      "meaning",
      "memorizationTip",
      "blocks",
    ]);
  });

  test("rejects invalid input with the boundary error shape", async () => {
    await expect(tanukiKanjiLessonAPI("hello")).rejects.toMatchObject({
      name: "InvalidKanjiInput",
      status: KanjiInputValidationStatus.INVALID_CHARACTERS,
    });
  });
});
