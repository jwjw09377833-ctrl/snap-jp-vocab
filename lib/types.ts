export const CATEGORIES = ["단어", "조사", "문법", "표현"] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Word {
  id: string;
  japanese: string;
  reading: string;
  meaning: string;
  category: Category;
  memo: string;
  memorized: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface QuizResult {
  at: number;
  correct: number;
  total: number;
}

export interface Deck {
  id: string;
  name: string;
  emoji: string;
  createdAt: number;
  updatedAt: number;
  lastStudiedAt: number | null;
  lastQuiz: QuizResult | null;
  words: Word[];
  /** 첫 방문 때 자동으로 넣어 주는 샘플 단어장인지 표시 */
  sample?: boolean;
}

export interface AppData {
  version: 1;
  decks: Deck[];
  activeDeckId: string | null;
  /** 샘플 단어장 안내 배너를 닫았는지 */
  welcomeDismissed: boolean;
}

/** /api/extract 응답의 단어 한 줄 */
export interface ExtractWord {
  japanese: string;
  reading: string;
  meaning: string;
  category: string;
  memo: string;
}

export interface ExtractResponse {
  ok: boolean;
  demo?: boolean;
  model?: string;
  deckNameSuggestion?: string;
  words?: ExtractWord[];
  notice?: string;
  error?: string;
  code?: string;
}

export const DECK_EMOJIS = [
  "📒",
  "🗾",
  "🌸",
  "🍜",
  "🚃",
  "📚",
  "✏️",
  "🎧",
  "🗼",
  "🍙",
] as const;
