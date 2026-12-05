import type { AppData, Category, Deck, Word } from "./types";
import { CATEGORIES, DECK_EMOJIS } from "./types";

export function newId(prefix = "id"): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function normalizeCategory(value: string | undefined | null): Category {
  const raw = (value ?? "").trim();
  if ((CATEGORIES as readonly string[]).includes(raw)) return raw as Category;
  if (/조사|particle/i.test(raw)) return "조사";
  if (/문법|grammar/i.test(raw)) return "문법";
  if (/표현|expression|phrase/i.test(raw)) return "표현";
  return "단어";
}

export function makeWord(input: {
  japanese: string;
  reading?: string;
  meaning: string;
  category?: string;
  memo?: string;
}): Word {
  const now = Date.now();
  return {
    id: newId("w"),
    japanese: input.japanese.trim(),
    reading: (input.reading ?? "").trim(),
    meaning: input.meaning.trim(),
    category: normalizeCategory(input.category),
    memo: (input.memo ?? "").trim(),
    memorized: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function makeDeck(name: string, words: Word[] = [], emoji?: string): Deck {
  const now = Date.now();
  const fallbackEmoji = DECK_EMOJIS[Math.floor(Math.random() * DECK_EMOJIS.length)];
  return {
    id: newId("d"),
    name: name.trim() || "새 단어장",
    emoji: emoji ?? fallbackEmoji,
    createdAt: now,
    updatedAt: now,
    lastStudiedAt: null,
    lastQuiz: null,
    words,
  };
}

export function deckStats(deck: Deck) {
  const total = deck.words.length;
  const memorized = deck.words.filter((word) => word.memorized).length;
  return {
    total,
    memorized,
    remaining: total - memorized,
    percent: total === 0 ? 0 : Math.round((memorized / total) * 100),
  };
}

/** 같은 이름이 있으면 "이름 (2)"처럼 번호를 붙인다. */
export function uniqueDeckName(decks: Deck[], name: string): string {
  const base = name.trim() || "새 단어장";
  const existing = new Set(decks.map((deck) => deck.name));
  if (!existing.has(base)) return base;
  let index = 2;
  while (existing.has(`${base} (${index})`)) index += 1;
  return `${base} (${index})`;
}

/** 실제로 한국어 수강생이 자주 만나는 기초 단어·조사·문법·표현 28개 */
const SAMPLE_WORDS: Array<[string, string, string, Category, string]> = [
  ["学校", "がっこう", "학교", "단어", ""],
  ["先生", "せんせい", "선생님", "단어", ""],
  ["友達", "ともだち", "친구", "단어", ""],
  ["時間", "じかん", "시간", "단어", ""],
  ["宿題", "しゅくだい", "숙제", "단어", ""],
  ["電車", "でんしゃ", "전철, 전차", "단어", ""],
  ["天気", "てんき", "날씨", "단어", ""],
  ["元気", "げんき", "건강함, 기운", "단어", "な형용사"],
  ["美味しい", "おいしい", "맛있다", "단어", "い형용사"],
  ["忙しい", "いそがしい", "바쁘다", "단어", "い형용사"],
  ["覚える", "おぼえる", "외우다, 기억하다", "단어", "2그룹 동사"],
  ["忘れる", "わすれる", "잊다", "단어", "2그룹 동사"],
  ["間に合う", "まにあう", "시간에 대다", "단어", "1그룹 동사"],
  ["風邪", "かぜ", "감기", "단어", "風邪をひく = 감기에 걸리다"],
  ["薬", "くすり", "약", "단어", ""],
  ["財布", "さいふ", "지갑", "단어", ""],
  ["は", "わ", "~은/는", "조사", "주제를 나타내요. 조사로 쓸 땐 '와'로 읽어요."],
  ["が", "が", "~이/가", "조사", "주어를 나타내요."],
  ["を", "お", "~을/를", "조사", "목적어를 나타내요. 조사로 쓸 땐 '오'로 읽어요."],
  ["に", "に", "~에, ~에게", "조사", "장소·시간·대상에 붙어요."],
  ["で", "で", "~에서, ~로(수단)", "조사", "장소나 방법을 나타내요."],
  ["へ", "え", "~쪽으로", "조사", "방향을 나타내요. 조사로 쓸 땐 '에'로 읽어요."],
  ["～てください", "てください", "~해 주세요", "문법", "동사 て형 + ください"],
  ["～たい", "たい", "~하고 싶다", "문법", "동사 ます형 줄임 + たい"],
  ["～ている", "ている", "~하고 있다, ~해 있다", "문법", "진행·상태를 나타내요."],
  ["～てもいい", "てもいい", "~해도 된다", "문법", "허가를 구하거나 줄 때"],
  ["～なければならない", "なければならない", "~해야 한다", "문법", "의무를 나타내요."],
  ["おはようございます", "おはようございます", "안녕하세요 (아침)", "표현", ""],
  ["ありがとうございます", "ありがとうございます", "감사합니다", "표현", ""],
  ["すみません", "すみません", "죄송합니다, 실례합니다", "표현", "부르거나 사과할 때 모두 써요."],
  ["いただきます", "いただきます", "잘 먹겠습니다", "표현", "식사 전에"],
  ["よろしくお願いします", "よろしくおねがいします", "잘 부탁드립니다", "표현", ""],
];

export function createSampleDeck(): Deck {
  const words = SAMPLE_WORDS.map(([japanese, reading, meaning, category, memo]) =>
    makeWord({ japanese, reading, meaning, category, memo }),
  );
  const deck = makeDeck("샘플 · 일본어 기초", words, "📒");
  deck.sample = true;
  deck.words[0].memorized = true;
  deck.words[1].memorized = true;
  deck.words[2].memorized = true;
  deck.words[16].memorized = true;
  return deck;
}

export function createInitialData(): AppData {
  const sample = createSampleDeck();
  return {
    version: 1,
    decks: [sample],
    activeDeckId: sample.id,
    welcomeDismissed: false,
  };
}
