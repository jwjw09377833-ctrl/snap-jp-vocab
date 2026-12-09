import { createInitialData, makeDeck, makeWord, normalizeCategory, uniqueDeckName } from "./deck";
import { hasKanji } from "./kana";
import type { AppData, Deck, Word } from "./types";
import { CATEGORIES, DECK_EMOJIS } from "./types";

export const STORAGE_KEY = "snap-jp-vocab.v1";

function isDeck(value: unknown): value is Deck {
  if (!value || typeof value !== "object") return false;
  const deck = value as Partial<Deck>;
  return typeof deck.name === "string" && Array.isArray(deck.words);
}

function toWords(raw: unknown): Word[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const japanese = String(row.japanese ?? "").trim();
      const meaning = String(row.meaning ?? "").trim();
      if (!japanese || !meaning) return null;
      const rawReading = String(row.reading ?? "").trim();
      const strippedParen = rawReading.replace(/\s*\([가-힣\s,-]+\)\s*$/g, "").trim();
      const isPureKana = !hasKanji(japanese) && /^[ぁ-んァ-ヶー〜~\s/]+$/.test(japanese);
      const isParticle = String(row.category ?? "") === "조사" || /^[はへ]$/.test(japanese.trim());
      const hasHangul = /[가-힣]/.test(strippedParen);
      const fixedReading = isPureKana && !isParticle && (hasHangul || !strippedParen)
        ? japanese.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
        : strippedParen || rawReading;
      const word = makeWord({
        japanese,
        reading: fixedReading,
        meaning,
        category: String(row.category ?? "단어"),
        memo: String(row.memo ?? ""),
      });
      if (typeof row.id === "string" && row.id) word.id = row.id;
      word.memorized = Boolean(row.memorized);
      if (typeof row.createdAt === "number") word.createdAt = row.createdAt;
      word.updatedAt = typeof row.updatedAt === "number" ? row.updatedAt : word.createdAt;
      return word;
    })
    .filter((word): word is Word => Boolean(word));
}

/** 불러온 JSON(백업 파일·단일 덱·덱 배열)을 앱 데이터로 바꾼다. */
export function parseImport(raw: string): { decks: Deck[]; kind: "backup" | "deck" } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("JSON 파일을 읽을 수 없어요. 백업할 때 받은 .json 파일인지 확인해 주세요.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("파일 안에 단어장 정보가 없어요.");
  }

  const unknownDecks: unknown[] = [];
  if (Array.isArray(parsed)) {
    unknownDecks.push(...parsed);
  } else {
    const data = parsed as Record<string, unknown>;
    if (Array.isArray(data.decks)) unknownDecks.push(...data.decks);
    else if (isDeck(parsed)) unknownDecks.push(parsed);
    else if (Array.isArray(data.words)) unknownDecks.push(parsed);
  }

  const decks = unknownDecks
    .filter(isDeck)
    .map((deck) => {
      const words = toWords(deck.words);
      if (words.length === 0 && typeof deck.name !== "string") return null;
      const restored = makeDeck(
        String(deck.name ?? "가져온 단어장"),
        words,
        typeof deck.emoji === "string" ? deck.emoji : undefined,
      );
      if (typeof deck.lastStudiedAt === "number") restored.lastStudiedAt = deck.lastStudiedAt;
      if (deck.lastQuiz && typeof deck.lastQuiz === "object") {
        const quiz = deck.lastQuiz as unknown as Record<string, unknown>;
        const correct = Number(quiz.correct);
        const total = Number(quiz.total);
        if (Number.isFinite(correct) && Number.isFinite(total) && total > 0) {
          restored.lastQuiz = {
            at: typeof quiz.at === "number" ? quiz.at : Date.now(),
            correct,
            total,
          };
        }
      }
      return restored;
    })
    .filter((deck): deck is Deck => Boolean(deck));

  if (decks.length === 0) {
    throw new Error("단어장을 찾지 못했어요. 이 앱에서 내보낸 백업 파일인지 확인해 주세요.");
  }

  return { decks, kind: Array.isArray(parsed) || "decks" in (parsed as object) ? "backup" : "deck" };
}

export function loadData(): AppData {
  if (typeof window === "undefined") return createInitialData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || !Array.isArray(parsed.decks)) return createInitialData();

    const decks = parsed.decks
      .filter(isDeck)
      .map((deck) => ({
        ...deck,
        id: typeof deck.id === "string" && deck.id ? deck.id : makeDeck(deck.name).id,
        emoji: typeof deck.emoji === "string" ? deck.emoji : DECK_EMOJIS[0],
        createdAt: typeof deck.createdAt === "number" ? deck.createdAt : Date.now(),
        updatedAt: typeof deck.updatedAt === "number" ? deck.updatedAt : Date.now(),
        lastStudiedAt: typeof deck.lastStudiedAt === "number" ? deck.lastStudiedAt : null,
        lastQuiz: deck.lastQuiz ?? null,
        words: toWords(deck.words),
      }));

    if (decks.length === 0) return createInitialData();

    const activeDeckId =
      typeof parsed.activeDeckId === "string" && decks.some((deck) => deck.id === parsed.activeDeckId)
        ? parsed.activeDeckId
        : decks[0].id;

    return {
      version: 1,
      decks,
      activeDeckId,
      welcomeDismissed: Boolean(parsed.welcomeDismissed),
    };
  } catch {
    return createInitialData();
  }
}

export function saveData(data: AppData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("단어장 저장에 실패했어요", error);
  }
}

export function backupFileName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `snap-jp-vocab-backup-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}.json`;
}

export function downloadJson(data: AppData): void {
  const payload = {
    app: "snap-jp-vocab",
    exportedAt: new Date().toISOString(),
    version: 1,
    decks: data.decks,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = backupFileName();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 가져온 덱 이름이 기존과 겹치지 않게 바꿔 준다. */
export function mergeDecks(current: Deck[], imported: Deck[]): Deck[] {
  let decks = [...current];
  for (const deck of imported) {
    const renamed = makeDeck(uniqueDeckName(decks, deck.name), deck.words, deck.emoji);
    renamed.lastStudiedAt = deck.lastStudiedAt;
    renamed.lastQuiz = deck.lastQuiz;
    decks = [...decks, renamed];
  }
  return decks;
}

export function categoryOptions(): readonly string[] {
  return CATEGORIES;
}

export function sanitizeCategory(value: string): string {
  return normalizeCategory(value);
}
