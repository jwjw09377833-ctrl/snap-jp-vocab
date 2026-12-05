import { NextResponse } from "next/server";
import { DEMO_DECK_NAME, DEMO_NOTICE, DEMO_WORDS } from "@/lib/demo-words";
import { ExtractError, extractWordsFromImages, type GeminiImage } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_IMAGES = 4;
const MAX_BASE64_CHARS = 5_500_000; // 사진 한 장(약 4MB)까지
const MAX_TOTAL_CHARS = 7_000_000; // 요청 전체(약 5MB)까지

/**
 * 아주 단순한 메모리 기반 요청 제한.
 * 공개 사이트에서 주인장의 API 키가 무한정 쓰이지 않도록 막아 주는 안전장치입니다.
 * 서버리스 인스턴스가 새로 뜨면 초기화되므로 완벽한 제한은 아니에요.
 */
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 30;
const requestLog = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = requestLog.get(ip);
  if (!entry || entry.resetAt < now) {
    requestLog.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (requestLog.size > 500) {
      for (const [key, value] of requestLog) {
        if (value.resetAt < now) requestLog.delete(key);
      }
    }
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

function stripDataUrl(value: string): string {
  const comma = value.indexOf(",");
  if (value.startsWith("data:") && comma !== -1) return value.slice(comma + 1);
  return value;
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", error: "요청 내용을 읽지 못했어요." },
      { status: 400 },
    );
  }

  const body = (payload ?? {}) as { images?: unknown };
  const rawImages = Array.isArray(body.images) ? body.images : [];
  if (rawImages.length === 0) {
    return NextResponse.json(
      { ok: false, code: "no_image", error: "사진이 없어요. 사진을 한 장 이상 올려 주세요." },
      { status: 400 },
    );
  }
  if (rawImages.length > MAX_IMAGES) {
    return NextResponse.json(
      {
        ok: false,
        code: "too_many_images",
        error: `한 번에 사진 ${MAX_IMAGES}장까지 읽을 수 있어요. 나머지는 다음에 올려 주세요.`,
      },
      { status: 413 },
    );
  }

  const images: GeminiImage[] = [];
  let totalChars = 0;
  for (const item of rawImages) {
    if (!item || typeof item !== "object") {
      return NextResponse.json(
        { ok: false, code: "bad_image", error: "사진 형식이 올바르지 않아요." },
        { status: 400 },
      );
    }
    const row = item as Record<string, unknown>;
    const mimeType = String(row.mimeType ?? "image/jpeg");
    const base64 = stripDataUrl(String(row.base64 ?? "")).replace(/\s/g, "");
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json(
        { ok: false, code: "bad_image", error: "사진 파일만 올릴 수 있어요." },
        { status: 415 },
      );
    }
    if (!base64) {
      return NextResponse.json(
        { ok: false, code: "bad_image", error: "사진 데이터가 비어 있어요." },
        { status: 400 },
      );
    }
    if (base64.length > MAX_BASE64_CHARS) {
      return NextResponse.json(
        { ok: false, code: "too_large", error: "사진 한 장이 너무 커요. 조금 작은 사진으로 다시 시도해 주세요." },
        { status: 413 },
      );
    }
    totalChars += base64.length;
    images.push({ mimeType, base64 });
  }

  if (totalChars > MAX_TOTAL_CHARS) {
    return NextResponse.json(
      {
        ok: false,
        code: "too_large",
        error: "사진 여러 장의 용량이 너무 커요. 장수를 줄이거나 한 장씩 올려 주세요.",
      },
      { status: 413 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    // 키가 없을 때는 AI를 부르지 않으므로 요청 제한 없이 데모 결과를 준다.
    return NextResponse.json({
      ok: true,
      demo: true,
      model: "demo",
      deckNameSuggestion: DEMO_DECK_NAME,
      words: DEMO_WORDS,
      notice: DEMO_NOTICE,
    });
  }

  if (isRateLimited(clientIp(request))) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        error: "요청이 너무 잦아요. 10분쯤 뒤에 다시 시도해 주세요.",
      },
      { status: 429 },
    );
  }

  try {
    const result = await extractWordsFromImages(
      images,
      apiKey,
      process.env.GEMINI_MODEL?.trim() || undefined,
    );
    return NextResponse.json({
      ok: true,
      demo: false,
      model: result.model,
      deckNameSuggestion: result.deckNameSuggestion,
      words: result.words,
    });
  } catch (error) {
    if (error instanceof ExtractError) {
      return NextResponse.json(
        { ok: false, code: error.code, error: error.message },
        { status: error.status },
      );
    }
    console.error("[extract] unexpected error", error);
    return NextResponse.json(
      {
        ok: false,
        code: "unknown",
        error: "사진을 읽는 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.",
      },
      { status: 500 },
    );
  }
}
