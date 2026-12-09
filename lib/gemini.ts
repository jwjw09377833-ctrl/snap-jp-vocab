import type { Category } from "./types";
import { hasKanji, kanaToKorean } from "./kana";

export interface GeminiImage {
  mimeType: string;
  base64: string;
}

export interface RawExtractWord {
  japanese: string;
  reading: string;
  meaning: string;
  category: Category;
  memo: string;
}

export interface ExtractResult {
  deckNameSuggestion: string;
  words: RawExtractWord[];
  model: string;
}

export class ExtractError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const CATEGORY_SET = new Set(["단어", "조사", "문법", "표현"]);

const MODEL_CANDIDATES = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.0-flash"];

const PROMPT = `너는 일본어 학습자를 위한 단어장 제작 도우미다. 사용자가 일본어 교재, 학원 프린트, 손글씨 단어장, 칠판, 문제집 사진을 올린다.
사진에 실제로 보이는 일본어 학습 항목을 빠짐없이 뽑아 JSON으로만 답한다.

[규칙]
1. 사진에 적힌 것만 뽑는다. 보이지 않는 단어를 추측해 만들지 않는다.
2. japanese: 사진에 적힌 일본어 표기를 그대로 쓴다. (예: 学校, ～てください, おはようございます)
3. reading: 사진 속 단어의 정확한 히라가나 읽기만 적는다. (예: 学校 → がっこう, さがす → さがす, さかんだ → さかんだ, は(조사) → わ, を → お, へ(조사) → え). 한국어 발음은 적지 않는다(서버에서 자동 변환함).
4. meaning: 한국어 뜻. 짧고 자연스럽게. 뜻이 여럿이면 쉼표로 구분한다. (예: "외우다, 기억하다")
5. category: "단어" | "조사" | "문법" | "표현" 중 정확히 하나. 명사·동사·형용사·부사는 "단어".
6. memo: 한자가 포함된 단어면 각 한자의 뜻과 음(훈음)을 반드시 적는다(예: "배울 학(学) + 학교 교(校)"). 사진에 예문·활용·주의점이 있으면 함께 한국어로 짧게 적는다. 한자도 없고 특이사항도 없으면 빈 문자열 "".
7. 표제어 위주로 뽑는다. 예문 속에만 나오는 단어는 따로 넣지 않는다.
8. 같은 항목이 여러 번 나오면 한 번만 넣는다.
9. 사진이 여러 장이면 전체를 합쳐 하나의 목록으로 만든다.
10. 항목은 최대 120개까지.
11. deckNameSuggestion: 사진에서 단원·과·주제를 알 수 있으면 "학원 프린트 5과", "JLPT N3 12과"처럼 한국어로 15자 이내. 모르면 "사진 단어장".

[출력 형식]
{"deckNameSuggestion": "사진 단어장", "words": [{"japanese": "学校", "reading": "がっこう", "meaning": "학교", "category": "단어", "memo": "배울 학(学) + 학교 교(校)"}]}`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    deckNameSuggestion: { type: "STRING" },
    words: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          japanese: { type: "STRING" },
          reading: { type: "STRING" },
          meaning: { type: "STRING" },
          category: { type: "STRING", enum: ["단어", "조사", "문법", "표현"] },
          memo: { type: "STRING" },
        },
        required: ["japanese", "reading", "meaning", "category", "memo"],
        propertyOrdering: ["japanese", "reading", "meaning", "category", "memo"],
      },
    },
  },
  required: ["deckNameSuggestion", "words"],
  propertyOrdering: ["deckNameSuggestion", "words"],
} as const;

interface GeminiApiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
}

function extractJsonBlock(text: string): string | null {
  let cleaned = text.trim();
  // ```json ... ``` 같은 코드 펜스를 걷어낸다.
  cleaned = cleaned.replace(/^```(?:json|JSON)?\s*/m, "").replace(/```\s*$/m, "").trim();

  const start = cleaned.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < cleaned.length; index += 1) {
    const char = cleaned[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return cleaned.slice(start, index + 1);
    }
  }
  return null;
}

function parseJsonLoose(text: string): unknown {
  const block = extractJsonBlock(text);
  if (!block) throw new Error("JSON 블록을 찾지 못했습니다.");
  try {
    return JSON.parse(block);
  } catch {
    // 모델이 가끔 붙이는 후행 쉼표를 정리하고 다시 시도한다.
    const repaired = block.replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(repaired);
  }
}

export function normalizeExtractWords(input: unknown): RawExtractWord[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const words: RawExtractWord[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const japanese = String(row.japanese ?? "").trim();
    const meaning = String(row.meaning ?? "").trim();
    if (!japanese || !meaning) continue;
    const key = `${japanese}||${meaning}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rawCategory = String(row.category ?? "단어").trim();
    const category = (CATEGORY_SET.has(rawCategory) ? rawCategory : "단어") as Category;
    const rawReading = String(row.reading ?? "").trim().replace(/\s*\([^)]*\)\s*/g, "").trim();
    const koreanReading = rawReading ? kanaToKorean(rawReading) : "";
    const formattedReading = hasKanji(japanese) && rawReading && koreanReading
      ? `${rawReading} (${koreanReading})`
      : koreanReading || rawReading;
    words.push({
      japanese: japanese.slice(0, 120),
      reading: formattedReading.slice(0, 160),
      meaning: meaning.slice(0, 200),
      category,
      memo: String(row.memo ?? "").trim().slice(0, 300),
    });
    if (words.length >= 120) break;
  }
  return words;
}

function apiErrorMessage(status: number, body: GeminiApiResponse, fallback: string): ExtractError {
  const detail = body.error?.message ?? fallback;
  const statusText = body.error?.status ?? "";
  if (status === 400 && /API key not valid|API_KEY_INVALID|invalid api key/i.test(detail + statusText)) {
    return new ExtractError(
      "invalid_key",
      "AI API 키가 올바르지 않아요. Vercel 환경변수의 GEMINI_API_KEY 값을 Google AI Studio에서 다시 복사해 넣어 주세요.",
      400,
    );
  }
  if (status === 403) {
    return new ExtractError(
      "forbidden",
      "AI API 키가 이 요청을 허용하지 않아요. 키가 사용 중지되었는지, Gemini API가 활성화된 프로젝트인지 확인해 주세요.",
      403,
    );
  }
  if (status === 429) {
    return new ExtractError(
      "quota",
      "AI 무료 사용량을 모두 썼어요. 잠시 뒤 다시 시도하거나 Google AI Studio에서 결제 설정을 확인해 주세요.",
      429,
    );
  }
  if (status >= 500) {
    return new ExtractError(
      "busy",
      "AI 서버가 잠시 바빠요. 30초 뒤에 다시 시도해 주세요.",
      503,
    );
  }
  return new ExtractError("upstream", `AI가 사진을 읽지 못했어요. (${detail.slice(0, 200)})`, 502);
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  images: GeminiImage[],
  signal: AbortSignal,
): Promise<GeminiApiResponse> {
  const parts: Array<Record<string, unknown>> = [{ text: PROMPT }];
  for (const image of images) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.base64 } });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          topP: 0.9,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
        ],
      }),
      signal,
      cache: "no-store",
    },
  );

  const text = await response.text();
  let body: GeminiApiResponse = {};
  try {
    body = text ? (JSON.parse(text) as GeminiApiResponse) : {};
  } catch {
    body = {};
  }

  if (!response.ok) {
    const error = apiErrorMessage(response.status, body, text.slice(0, 200));
    throw error;
  }
  return body;
}

function isModelUnavailable(error: unknown): boolean {
  if (!(error instanceof ExtractError)) return false;
  return error.code === "not_found" || /not found|not supported|does not exist|no longer available/i.test(error.message);
}

export async function extractWordsFromImages(
  images: GeminiImage[],
  apiKey: string,
  preferredModel?: string,
): Promise<ExtractResult> {
  const models = Array.from(
    new Set([preferredModel, ...MODEL_CANDIDATES].filter((value): value is string => Boolean(value))),
  );

  let lastError: unknown = null;
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55_000);
    try {
      const body = await callGeminiModel(model, apiKey, images, controller.signal);

      if (body.promptFeedback?.blockReason) {
        throw new ExtractError(
          "blocked",
          "사진이 안전 정책에 걸려 AI가 읽지 못했어요. 다른 사진으로 시도해 주세요.",
          422,
        );
      }

      const candidate = body.candidates?.[0];
      const text =
        candidate?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";

      if (!text.trim()) {
        if (candidate?.finishReason === "MAX_TOKENS") {
          throw new ExtractError(
            "too_many",
            "사진에 단어가 너무 많아 한 번에 다 읽지 못했어요. 사진을 반으로 나눠서 올려 주세요.",
            422,
          );
        }
        throw new ExtractError("empty", "AI가 사진에서 글자를 찾지 못했어요.", 422);
      }

      let parsed: unknown;
      try {
        parsed = parseJsonLoose(text);
      } catch {
        throw new ExtractError(
          "parse",
          "AI 응답을 단어장 형식으로 바꾸지 못했어요. 다시 한 번 시도해 주세요.",
          502,
        );
      }

      const data = parsed as { deckNameSuggestion?: unknown; words?: unknown };
      const words = normalizeExtractWords(data.words);
      if (words.length === 0) {
        throw new ExtractError(
          "no_words",
          "사진에서 일본어 단어를 찾지 못했어요. 글자가 크고 또렷하게 나온 사진으로 다시 시도해 주세요.",
          422,
        );
      }

      const suggestion = String(data.deckNameSuggestion ?? "").trim();
      return {
        deckNameSuggestion: suggestion.slice(0, 40) || "사진 단어장",
        words,
        model,
      };
    } catch (error) {
      lastError = error;
      if (error instanceof ExtractError && isModelUnavailable(error)) {
        continue;
      }
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new ExtractError(
          "timeout",
          "사진 읽는 시간이 너무 오래 걸려요. 사진 수를 줄이거나 잠시 뒤 다시 시도해 주세요.",
          504,
        );
      }
      if (error instanceof TypeError) {
        // fetch 자체 실패(네트워크)
        throw new ExtractError(
          "network",
          "AI 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.",
          502,
        );
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastError instanceof ExtractError) throw lastError;
  throw new ExtractError(
    "model",
    "사용할 수 있는 AI 모델을 찾지 못했어요. GEMINI_MODEL 환경변수를 gemini-3.8-flash로 설정해 주세요.",
    500,
  );
}
