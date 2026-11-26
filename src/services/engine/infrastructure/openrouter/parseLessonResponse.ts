import { containsKanji } from "../../domain/kanji-input/containsKanji.ts";

const HIRAGANA_PATTERN = /^[\u3041-\u309F\u30FC]+$/u;

type ParsedRadical = {
  radical: string;
  meaning: string;
  history: string;
};

type ParsedCharacter = {
  character: string;
  onyomi: string[];
  kunyomi: string[];
  radicals: ParsedRadical[];
};

type ParsedBlock = {
  text: string;
  type: "tankanji" | "jukugo";
  characters: ParsedCharacter[];
  memorizationTip: string;
};

type ParsedLesson = {
  word: string;
  reading: string;
  meaning: string;
  memorizationTip: string;
  blocks: ParsedBlock[];
};

export class InvalidLessonResponse extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidLessonResponse";
  }
}

export function parseLessonResponse(content: string, lessonWord: string): string {
  let parsedResponse: unknown;
  try {
    parsedResponse = JSON.parse(content);
  } catch {
    throw new InvalidLessonResponse("lesson response is not JSON");
  }
  const payload = asRecord(parsedResponse, "lesson");
  const word = readText(payload, "word");
  if (word !== lessonWord) {
    throw new InvalidLessonResponse("lesson word does not match the chosen word");
  }
  const reading = readText(payload, "reading");
  if (!HIRAGANA_PATTERN.test(reading)) {
    throw new InvalidLessonResponse("lesson reading is not hiragana");
  }
  const meaning = readText(payload, "meaning");
  const memorizationTip = readText(payload, "memorizationTip");
  const blocks = readBlocks(payload, word);
  const lesson: ParsedLesson = { word, reading, meaning, memorizationTip, blocks };
  return JSON.stringify(lesson);
}

function readBlocks(payload: Record<string, unknown>, word: string): ParsedBlock[] {
  const rawBlocks = payload.blocks;
  if (!Array.isArray(rawBlocks) || rawBlocks.length === 0) {
    throw new InvalidLessonResponse("lesson blocks are missing");
  }
  const kanjiEntries = [...word]
    .map((character, index) => ({ character, index }))
    .filter(({ character }) => containsKanji(character));
  const blocks: ParsedBlock[] = [];
  let cursor = 0;

  for (const rawBlock of rawBlocks) {
    const block = asRecord(rawBlock, "block");
    const text = readText(block, "text");
    const textCharacters = [...text];
    for (const [offset, textCharacter] of textCharacters.entries()) {
      const entry = kanjiEntries[cursor + offset];
      const previousEntry = kanjiEntries[cursor + offset - 1];
      if (entry === undefined || entry.character !== textCharacter) {
        throw new InvalidLessonResponse("lesson blocks do not cover the word kanji in order");
      }
      if (offset > 0 && (previousEntry === undefined || entry.index !== previousEntry.index + 1)) {
        throw new InvalidLessonResponse("lesson blocks cross kana");
      }
    }
    cursor += textCharacters.length;
    blocks.push({
      text,
      type: readBlockType(block, textCharacters.length),
      characters: readCharacters(block, text),
      memorizationTip: readText(block, "memorizationTip"),
    });
  }

  if (cursor !== kanjiEntries.length) {
    throw new InvalidLessonResponse("lesson blocks do not cover every word kanji exactly once");
  }
  return blocks;
}

function readBlockType(block: Record<string, unknown>, kanjiCount: number): "tankanji" | "jukugo" {
  const expectedType = kanjiCount === 1 ? "tankanji" : "jukugo";
  if (block.type !== expectedType) {
    throw new InvalidLessonResponse("lesson block type does not match its kanji count");
  }
  return expectedType;
}

function readCharacters(block: Record<string, unknown>, text: string): ParsedCharacter[] {
  const rawCharacters = block.characters;
  if (!Array.isArray(rawCharacters) || rawCharacters.length === 0) {
    throw new InvalidLessonResponse("lesson block characters are missing");
  }
  const characters = rawCharacters.map((rawCharacter) => {
    const character = asRecord(rawCharacter, "character");
    const characterText = readText(character, "character");
    if ([...characterText].length !== 1 || !containsKanji(characterText)) {
      throw new InvalidLessonResponse("lesson character is not exactly one kanji");
    }
    return {
      character: characterText,
      onyomi: readReadings(character, "onyomi"),
      kunyomi: readReadings(character, "kunyomi"),
      radicals: readRadicals(character),
    };
  });
  if (characters.map(({ character }) => character).join("") !== text) {
    throw new InvalidLessonResponse("lesson block characters do not concatenate to the block text");
  }
  return characters;
}

function readReadings(character: Record<string, unknown>, field: string): string[] {
  const readings = character[field];
  if (!Array.isArray(readings)) {
    throw new InvalidLessonResponse(`lesson character ${field} is not an array`);
  }
  return readings.map((reading) => {
    if (typeof reading !== "string") {
      throw new InvalidLessonResponse(`lesson character ${field} entry is not a string`);
    }
    const trimmed = reading.trim();
    if (trimmed.length === 0) {
      throw new InvalidLessonResponse(`lesson character ${field} entry is empty`);
    }
    return trimmed;
  });
}

function readRadicals(character: Record<string, unknown>): ParsedRadical[] {
  const rawRadicals = character.radicals;
  if (!Array.isArray(rawRadicals) || rawRadicals.length === 0) {
    throw new InvalidLessonResponse("lesson character radicals are missing");
  }
  return rawRadicals.map((rawRadical) => {
    const radical = asRecord(rawRadical, "radical");
    return {
      radical: readText(radical, "radical"),
      meaning: readText(radical, "meaning"),
      history: readText(radical, "history"),
    };
  });
}

function readText(record: Record<string, unknown>, field: string): string {
  const value = record[field];
  if (typeof value !== "string") {
    throw new InvalidLessonResponse(`lesson field ${field} is not a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new InvalidLessonResponse(`lesson field ${field} is empty`);
  }
  return trimmed;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InvalidLessonResponse(`lesson ${label} is not an object`);
  }
  return value as Record<string, unknown>;
}
