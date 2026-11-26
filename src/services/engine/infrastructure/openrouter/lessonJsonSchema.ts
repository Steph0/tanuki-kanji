export const LESSON_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["word", "reading", "meaning", "memorizationTip", "blocks"],
  properties: {
    word: {
      type: "string",
      description:
        "Exactly the text inside <lesson-word>, copied unchanged. Surrounding whitespace is ignored. It must contain at least one kanji.",
    },
    reading: {
      type: "string",
      description: "Hiragana reading of word. Hiragana and the prolonged sound mark only.",
    },
    meaning: {
      type: "string",
      description: "One short English sentence giving the common meaning or meanings of word.",
    },
    memorizationTip: {
      type: "string",
      description:
        "One short, concrete story for the whole word that connects the block stories, naming each character by a simple everyday role first and its glyph in parentheses, built from the true histories and meanings of its characters.",
    },
    blocks: {
      type: "array",
      description:
        "Kanji blocks in word order. Concatenating every text value must equal every kanji in word, in order, with kana removed.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", "type", "characters", "memorizationTip"],
        properties: {
          text: {
            type: "string",
            description: "Exact kanji text of this block as it appears in word. Kanji only.",
          },
          type: {
            type: "string",
            enum: ["tankanji", "jukugo"],
            description:
              "tankanji when text is exactly one kanji. jukugo when text is two or more adjacent kanji forming one compound morpheme.",
          },
          characters: {
            type: "array",
            description: "Every kanji in text, in order. Concatenating every character value must equal text.",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["character", "onyomi", "kunyomi", "radicals"],
              properties: {
                character: {
                  type: "string",
                  description: "Exactly one kanji from this block.",
                },
                onyomi: {
                  type: "array",
                  description:
                    "Every on'yomi reading of character, as hiragana or katakana strings. Use an empty array when the character has none.",
                  items: {
                    type: "string",
                  },
                },
                kunyomi: {
                  type: "array",
                  description:
                    "Every kun'yomi reading of character, as hiragana strings. Use an empty array when the character has none.",
                  items: {
                    type: "string",
                  },
                },
                radicals: {
                  type: "array",
                  description:
                    "Radicals or etymological components of character. Use the character itself when it has no smaller meaningful component.",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["radical", "meaning", "history"],
                    properties: {
                      radical: {
                        type: "string",
                        description: "Radical or component as written, for example 氵, 耳, 又, 亼, or 皀.",
                      },
                      meaning: {
                        type: "string",
                        description: "Short English gloss of this radical or component.",
                      },
                      history: {
                        type: "string",
                        description:
                          "One to three accurate English sentences about the real history and etymology of this radical or component.",
                      },
                    },
                  },
                },
              },
            },
          },
          memorizationTip: {
            type: "string",
            description:
              "One short, concrete story for this block alone that features every character in the block, naming each by a simple everyday role first and its glyph in parentheses, built from the true histories and meanings of its characters.",
          },
        },
      },
    },
  },
} as const;
