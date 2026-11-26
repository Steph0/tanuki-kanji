import { OpenRouterCore } from "@openrouter/sdk/core.js";
import { chatSend } from "@openrouter/sdk/funcs/chatSend.js";
import type {
  ChatRequest,
  ChatRequestPlugin,
  ChatRequestReasoningEffort,
  Modality,
  ResponseFormat,
} from "@openrouter/sdk/models/chatrequest.js";
import type { ChatResult } from "@openrouter/sdk/models/chatresult.js";
import { OpenRouterError } from "@openrouter/sdk/models/errors/openroutererror.js";
import type { ProviderPreferences } from "@openrouter/sdk/models/providerpreferences.js";
import type { KanjiInput } from "../../domain/kanji-input/KanjiInput.ts";
import type { OpenRouterSession } from "../../domain/openrouter-session/OpenRouterSession.ts";
import { TanukiKanjiLesson } from "../../domain/tanuki-kanji-lesson/TanukiKanjiLesson.ts";
import { logEngineFailure } from "../logging/logEngineFailure.ts";
import { LESSON_JSON_SCHEMA } from "./lessonJsonSchema.ts";
import { InvalidLessonResponse, parseLessonResponse } from "./parseLessonResponse.ts";
import { readSession } from "./sessionStore.ts";
import {
  createMissingApiKeyError,
  createTruncatedAnswerError,
  createUnexpectedAnswerError,
  TanukiKanjiLessonProviderError,
} from "./TanukiKanjiLessonProviderError.ts";
import { buildLessonUserMessage, LESSON_SYSTEM_INSTRUCTIONS } from "./tanukiKanjiLessonPrompt.ts";

const LESSON_MODEL = "openrouter/free";
const LESSON_MAX_ATTEMPTS = 2;
const LESSON_MODALITIES: Modality[] = ["text"];
const LESSON_REASONING_EFFORT: ChatRequestReasoningEffort = "medium";
const LESSON_TIMEOUT_MS = 240000;
const APP_TITLE = "Tanuki Kanji";
const LESSON_RESPONSE_FORMAT: ResponseFormat = {
  type: "json_schema",
  jsonSchema: {
    name: "tanuki_kanji_lesson",
    description: "One educational Tanuki Kanji lesson.",
    strict: true,
    schema: LESSON_JSON_SCHEMA,
  },
};
const LESSON_PROVIDER_PREFERENCES: ProviderPreferences = { requireParameters: true };
const LESSON_PLUGINS: ChatRequestPlugin[] = [{ id: "response-healing" }];
const LESSON_FAILURE_LOG = "Tanuki Kanji lesson provider request failed";
const NON_RETRYABLE_STATUS_CODES = [401, 402, 403];

export const getTanukiKanjiLesson = async (provenKanjiInput: KanjiInput): Promise<TanukiKanjiLesson> => {
  const session = readSession();
  if (session === null) {
    throw createMissingApiKeyError();
  }
  const lessonWord = provenKanjiInput.firstKanjiWord;
  return requestLesson(createOpenRouterClient(session), lessonWord, provenKanjiInput);
};

function createOpenRouterClient(session: OpenRouterSession): OpenRouterCore {
  return new OpenRouterCore({
    apiKey: session.apiKey,
    httpReferer: window.location.origin,
    appTitle: APP_TITLE,
  });
}

async function requestLesson(
  client: OpenRouterCore,
  lessonWord: string,
  provenKanjiInput: KanjiInput,
): Promise<TanukiKanjiLesson> {
  const chatRequest = buildChatRequest(lessonWord, provenKanjiInput);
  let failure = createUnexpectedAnswerError();

  for (let attempt = 1; attempt <= LESSON_MAX_ATTEMPTS; attempt += 1) {
    const result = await chatSend(
      client,
      { chatRequest },
      { retries: { strategy: "none" }, timeoutMs: LESSON_TIMEOUT_MS },
    );

    if (!result.ok) {
      logEngineFailure(LESSON_FAILURE_LOG, result.error);
      failure = sanitizeProviderError(result.error);
      if (isRetryableProviderError(result.error)) {
        continue;
      }
      break;
    }

    try {
      return mapToLesson(result.value as ChatResult, lessonWord);
    } catch (error) {
      if (error instanceof InvalidLessonResponse) {
        logEngineFailure(LESSON_FAILURE_LOG, error);
        failure = createUnexpectedAnswerError();
      } else if (error instanceof TanukiKanjiLessonProviderError) {
        logEngineFailure(LESSON_FAILURE_LOG, error);
        failure = error;
      } else {
        throw error;
      }
    }
  }

  throw failure;
}

function buildChatRequest(lessonWord: string, provenKanjiInput: KanjiInput): ChatRequest & { stream: false } {
  return {
    model: LESSON_MODEL,
    modalities: LESSON_MODALITIES,
    plugins: LESSON_PLUGINS,
    provider: LESSON_PROVIDER_PREFERENCES,
    reasoningEffort: LESSON_REASONING_EFFORT,
    responseFormat: LESSON_RESPONSE_FORMAT,
    stream: false,
    messages: [
      { role: "system", content: LESSON_SYSTEM_INSTRUCTIONS },
      { role: "user", content: buildLessonUserMessage(lessonWord, provenKanjiInput.value) },
    ],
  };
}

function mapToLesson(response: ChatResult, lessonWord: string): TanukiKanjiLesson {
  const choice = response.choices[0];
  if (choice?.finishReason === "length") {
    throw createTruncatedAnswerError();
  }
  const content = choice?.message.content;
  if (typeof content !== "string") {
    throw createUnexpectedAnswerError();
  }
  return TanukiKanjiLesson.create(parseLessonResponse(content, lessonWord));
}

function isRetryableProviderError(providerError: Error): boolean {
  if (providerError instanceof OpenRouterError) {
    return !NON_RETRYABLE_STATUS_CODES.includes(providerError.statusCode);
  }
  return true;
}

function sanitizeProviderError(providerError: Error): TanukiKanjiLessonProviderError {
  if (providerError instanceof OpenRouterError) {
    return new TanukiKanjiLessonProviderError(`http ${providerError.statusCode}`);
  }
  return new TanukiKanjiLessonProviderError(providerError.name);
}
