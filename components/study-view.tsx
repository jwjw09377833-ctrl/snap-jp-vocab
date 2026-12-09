"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, SectionTitle, SpeakerButton, type ToastTone } from "./ui";
import { deckStats, makeWord } from "@/lib/deck";
import { shuffle } from "@/lib/format";
import { CATEGORIES, type Deck, type Word } from "@/lib/types";

type Tab = "list" | "flash" | "quiz";

interface StudyViewProps {
  deck: Deck;
  onBack: () => void;
  onUpdateDeck: (updater: (deck: Deck) => Deck) => void;
  notify: (text: string, tone?: ToastTone) => void;
}

export default function StudyView({ deck, onBack, onUpdateDeck, notify }: StudyViewProps) {
  const [tab, setTab] = useState<Tab>("list");
  const [editor, setEditor] = useState<{ open: boolean; word: Word | null }>({
    open: false,
    word: null,
  });
  const stats = deckStats(deck);

  // 이 단어장을 열었다는 것만 기록 (하루에 한 번만)
  useEffect(() => {
    onUpdateDeck((current) => ({ ...current, lastStudiedAt: Date.now() }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id]);

  function patchWord(wordId: string, patch: Partial<Word>) {
    onUpdateDeck((current) => ({
      ...current,
      updatedAt: Date.now(),
      words: current.words.map((word) =>
        word.id === wordId ? { ...word, ...patch, updatedAt: Date.now() } : word,
      ),
    }));
  }

  function toggleMemorized(wordId: string) {
    const target = deck.words.find((word) => word.id === wordId);
    if (!target) return;
    patchWord(wordId, { memorized: !target.memorized });
  }

  function markMemorized(wordId: string, memorized: boolean) {
    patchWord(wordId, { memorized });
  }

  function deleteWord(wordId: string) {
    onUpdateDeck((current) => ({
      ...current,
      updatedAt: Date.now(),
      words: current.words.filter((word) => word.id !== wordId),
    }));
    notify("단어를 삭제했어요.", "warn");
  }

  function saveWord(input: {
    japanese: string;
    reading: string;
    meaning: string;
    category: string;
    memo: string;
    memorized?: boolean;
  }) {
    if (editor.word) {
      patchWord(editor.word.id, {
        japanese: input.japanese.trim(),
        reading: input.reading.trim(),
        meaning: input.meaning.trim(),
        category: input.category as Word["category"],
        memo: input.memo.trim(),
      });
      notify("단어를 고쳤어요.");
    } else {
      const word = makeWord(input);
      onUpdateDeck((current) => ({
        ...current,
        updatedAt: Date.now(),
        words: [word, ...current.words],
      }));
      notify("단어를 추가했어요.");
    }
    setEditor({ open: false, word: null });
  }

  const tabs: Array<{ id: Tab; label: string; short: string; icon: string }> = [
    { id: "list", label: "전체 목록", short: "목록", icon: "📋" },
    { id: "flash", label: "플래시카드", short: "카드", icon: "🃏" },
    { id: "quiz", label: "4지선다 퀴즈", short: "퀴즈", icon: "⚡" },
  ];

  return (
    <div className="animate-in">
      <div className="mb-4 flex items-start justify-between gap-2">
        <button type="button" className="btn btn-sm btn-ghost" onClick={onBack}>
          ← 단어장
        </button>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => setEditor({ open: true, word: null })}
        >
          ＋ 단어 추가
        </button>
      </div>

      <header className="card mb-3 p-3.5 sm:p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)] text-2xl">
            {deck.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-black tracking-tight sm:text-xl">{deck.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="badge">전체 {stats.total}</span>
              <span className="badge badge-green">외움 {stats.memorized}</span>
              <span className="badge badge-yellow">남음 {stats.remaining}</span>
              {deck.lastQuiz ? (
                <span className="badge badge-blue">
                  최근 퀴즈 {deck.lastQuiz.correct}/{deck.lastQuiz.total}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="mt-2.5">
          <div className="mb-1 flex justify-between text-[11px] font-bold text-[var(--ink-faint)]">
            <span>암기 진도</span>
            <span>{stats.percent}%</span>
          </div>
          <div className="progress">
            <span style={{ width: `${stats.percent}%` }} />
          </div>
        </div>
      </header>

      <div className="sticky top-16 z-30 -mx-1 mb-4 overflow-x-auto px-1 py-1 hide-scrollbar">
        <div
          role="tablist"
          aria-label="공부 방법"
          className="flex w-max min-w-full gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-1.5 shadow-[var(--shadow-soft)]"
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={tab === item.id}
              type="button"
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-extrabold whitespace-nowrap transition ${
                tab === item.id
                  ? "bg-[var(--accent)] text-[#3a2d00] shadow-[0_2px_0_var(--accent-2)]"
                  : "text-[var(--ink-soft)] hover:bg-[var(--paper-2)]"
              }`}
              onClick={() => setTab(item.id)}
            >
              <span aria-hidden>{item.icon}</span>
              <span className="sm:hidden">{item.short}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {tab === "list" ? (
        <WordListTab
          words={deck.words}
          onToggle={toggleMemorized}
          onEdit={(word) => setEditor({ open: true, word })}
          onDelete={deleteWord}
          onAdd={() => setEditor({ open: true, word: null })}
        />
      ) : null}

      {tab === "flash" ? (
        <FlashcardsTab
          words={deck.words}
          onMark={markMemorized}
          onSaveMemo={(wordId, memo) => patchWord(wordId, { memo })}
          notify={notify}
        />
      ) : null}

      {tab === "quiz" ? (
        <QuizTab
          words={deck.words}
          onMarkWrong={(wordId) => markMemorized(wordId, false)}
          onFinish={(correct, total) =>
            onUpdateDeck((current) => ({
              ...current,
              lastStudiedAt: Date.now(),
              lastQuiz: { at: Date.now(), correct, total },
            }))
          }
          onGoList={() => setTab("list")}
          notify={notify}
        />
      ) : null}

      {editor.open ? (
        <WordEditor
          initial={editor.word}
          onClose={() => setEditor({ open: false, word: null })}
          onSave={saveWord}
        />
      ) : null}
    </div>
  );
}

/* ─────────────────────── 전체 목록 ─────────────────────── */

function WordListTab({
  words,
  onToggle,
  onEdit,
  onDelete,
  onAdd,
}: {
  words: Word[];
  onToggle: (wordId: string) => void;
  onEdit: (word: Word) => void;
  onDelete: (wordId: string) => void;
  onAdd: () => void;
}) {
  const [query, setQuery] = useState("");
  const [hideJapanese, setHideJapanese] = useState(false);
  const [hideMeaning, setHideMeaning] = useState(false);
  const [filter, setFilter] = useState<"all" | "remaining" | "memorized">("all");
  const [sortMode, setSortMode] = useState<"recommended" | "newest" | "oldest">("recommended");
  const [peeked, setPeeked] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<Word | null>(null);

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const filtered = words.filter((word) => {
      if (filter === "remaining" && word.memorized) return false;
      if (filter === "memorized" && !word.memorized) return false;
      if (!keyword) return true;
      return [word.japanese, word.reading, word.meaning, word.memo]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    });
    const list = [...filtered];
    if (sortMode === "newest") {
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } else if (sortMode === "oldest") {
      list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    } else {
      // 추천순: 미암기 우선 -> 메모/해설 있는 핵심 우선 -> 최신순
      const catRank: Record<string, number> = { 조사: 0, 문법: 1, 표현: 2, 단어: 3 };
      list.sort((a, b) => {
        if (a.memorized !== b.memorized) return a.memorized ? 1 : -1;
        const ca = catRank[a.category] ?? 9;
        const cb = catRank[b.category] ?? 9;
        if (ca !== cb) return ca - cb;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    }
    return list;
  }, [filter, query, sortMode, words]);

  function togglePeek(wordId: string) {
    setPeeked((previous) => {
      const next = new Set(previous);
      if (next.has(wordId)) next.delete(wordId);
      else next.add(wordId);
      return next;
    });
  }

  if (words.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 p-10 text-center">
        <div className="text-4xl" aria-hidden>
          📝
        </div>
        <p className="text-lg font-extrabold">아직 단어가 없어요</p>
        <p className="max-w-sm text-sm text-[var(--ink-soft)]">
          사진으로 단어를 한 번에 모으거나, 지금 바로 하나씩 추가해 보세요.
        </p>
        <button type="button" className="btn btn-primary mt-1" onClick={onAdd}>
          ＋ 첫 단어 추가
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* 도구 */}
      <div className="card p-3">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm" aria-hidden>
            🔍
          </span>
          <input
            className="input !pl-9"
            placeholder="일본어·읽기·뜻·메모로 찾기"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="단어 검색"
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", `전체 ${words.length}`],
              ["remaining", `미암기 ${words.filter((word) => !word.memorized).length}`],
              ["memorized", `외움 ${words.filter((word) => word.memorized).length}`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`chip ${filter === value ? "chip-active" : ""}`}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-[var(--line)]" aria-hidden />
          <button
            type="button"
            className={`chip ${hideJapanese ? "chip-active" : ""}`}
            aria-pressed={hideJapanese}
            onClick={() => {
              setHideJapanese((value) => !value);
              setPeeked(new Set());
            }}
          >
            👁 일본어 가리기
          </button>
          <button
            type="button"
            className={`chip ${hideMeaning ? "chip-active" : ""}`}
            aria-pressed={hideMeaning}
            onClick={() => {
              setHideMeaning((value) => !value);
              setPeeked(new Set());
            }}
          >
            👁 뜻 가리기
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-2">
          <span className="mr-1 text-[11px] font-extrabold text-[var(--ink-faint)]">정렬</span>
          {(
            [
              ["recommended", "✨ 추천순"],
              ["newest", "🆕 최신순"],
              ["oldest", "📜 오래된순"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`chip ${sortMode === value ? "chip-active" : ""}`}
              aria-pressed={sortMode === value}
              onClick={() => setSortMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card p-8 text-center text-sm text-[var(--ink-soft)]">
          조건에 맞는 단어가 없어요. 검색어나 필터를 바꿔 보세요.
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((word, index) => {
            const isPeeked = peeked.has(word.id);
            return (
              <li
                key={word.id}
                className="card group flex items-start gap-2.5 p-3 transition hover:border-[var(--line-strong)]"
              >
                <button
                  type="button"
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-black transition ${
                    word.memorized
                      ? "border-[var(--green)] bg-[var(--green)] text-white"
                      : "border-[var(--line-strong)] text-transparent hover:border-[var(--green)]"
                  }`}
                  aria-label={word.memorized ? "외움 취소" : "외웠음 표시"}
                  aria-pressed={word.memorized}
                  title={word.memorized ? "외움 취소" : "외웠음 표시"}
                  onClick={() => onToggle(word.id)}
                >
                  ✓
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <button
                      type="button"
                      className={`text-left text-[17px] leading-snug font-extrabold tracking-tight ${
                        hideJapanese && !isPeeked ? "masked" : ""
                      }`}
                      onClick={() => hideJapanese && togglePeek(word.id)}
                      title={hideJapanese ? "눌러서 잠깐 보기" : undefined}
                      tabIndex={hideJapanese ? 0 : -1}
                    >
                      {word.japanese}
                    </button>
                    {word.reading ? (
                      <span
                        className={`text-[12px] font-semibold text-[var(--ink-soft)] ${
                          hideJapanese && !isPeeked ? "masked" : ""
                        }`}
                      >
                        {word.reading}
                      </span>
                    ) : null}
                    <span className="badge badge-yellow">{word.category}</span>
                    <span className="text-[10px] font-bold text-[var(--ink-faint)]">#{index + 1}</span>
                  </div>
                  <p
                    className={`mt-0.5 text-[14px] font-semibold ${
                      hideMeaning && !isPeeked ? "masked" : ""
                    }`}
                    onClick={() => hideMeaning && togglePeek(word.id)}
                  >
                    {word.meaning}
                  </p>
                  {word.memo ? (
                    <p className="mt-1 rounded-lg bg-[var(--paper-2)] px-2 py-1 text-[11.5px] leading-relaxed text-[var(--ink-soft)]">
                      {word.memo}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-0.5 sm:opacity-70 sm:transition sm:group-hover:opacity-100">
                  <SpeakerButton text={word.japanese} />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${word.japanese} 수정`}
                    onClick={() => onEdit(word)}
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    className="icon-btn hover:!text-[var(--red)]"
                    aria-label={`${word.japanese} 삭제`}
                    onClick={() => setConfirmDelete(word)}
                  >
                    🗑️
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="btn btn-ghost w-full" onClick={onAdd}>
        ＋ 단어 직접 추가
      </button>

      {confirmDelete ? (
        <Modal
          title="이 단어를 삭제할까요?"
          onClose={() => setConfirmDelete(null)}
          footer={
            <>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmDelete(null)}>
                취소
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onDelete(confirmDelete.id);
                  setConfirmDelete(null);
                }}
              >
                삭제
              </button>
            </>
          }
        >
          <div className="card-soft p-3">
            <p className="text-lg font-extrabold">{confirmDelete.japanese}</p>
            <p className="text-sm text-[var(--ink-soft)]">
              {confirmDelete.reading} · {confirmDelete.meaning}
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

/* ─────────────────────── 플래시카드 ─────────────────────── */

function FlashcardsTab({
  words,
  onMark,
  onSaveMemo,
  notify,
}: {
  words: Word[];
  onMark: (wordId: string, memorized: boolean) => void;
  onSaveMemo: (wordId: string, memo: string) => void;
  notify: (text: string, tone?: ToastTone) => void;
}) {
  const [mode, setMode] = useState<"remaining" | "all">("remaining");
  const [cards, setCards] = useState<Word[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState(0);
  const [finished, setFinished] = useState(false);
  const [started, setStarted] = useState(false);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const initialised = useRef(false);

  function start(nextMode: "remaining" | "all") {
    const pool = nextMode === "remaining" ? words.filter((word) => !word.memorized) : words;
    if (pool.length === 0) {
      notify("미암기 단어가 없어서 전체 단어로 시작할게요 😄", "warn");
      setMode("all");
      setCards(shuffle(words));
    } else {
      setMode(nextMode);
      setCards(shuffle(pool));
    }
    setIndex(0);
    setFlipped(false);
    setKnown(0);
    setAgain(0);
    setFinished(false);
    setStarted(true);
  }

  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;
    if (words.length > 0) {
      const pool = words.filter((word) => !word.memorized);
      setCards(shuffle(pool.length > 0 ? pool : words));
      if (pool.length === 0) setMode("all");
      setStarted(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = cards[index];
  const currentAnswer = current ? answers[current.id] ?? current.memo : "";
  const progress = cards.length === 0 ? 0 : Math.round(((index + (finished ? 1 : 0)) / cards.length) * 100);

  async function askCurrentCard() {
    if (!current || asking) return;
    const q = question.trim() || "이 단어 쉽게 설명해 주세요";
    setAsking(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          japanese: current.japanese,
          reading: current.reading,
          meaning: current.meaning,
          category: current.category,
          memo: current.memo,
          question: q,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; answer?: string; error?: string };
      if (!res.ok || !data.ok || !data.answer) {
        notify(data.error ?? "해설을 가져오지 못했어요.", "warn");
        return;
      }
      setAnswers((prev) => ({ ...prev, [current.id]: data.answer! }));
      onSaveMemo(current.id, data.answer);
      setQuestion("");
    } catch {
      notify("연결이 잠시 고르지 않아요. 다시 눌러 주세요.", "warn");
    } finally {
      setAsking(false);
    }
  }

  function advance(memorized: boolean) {
    if (!current || finished) return;
    onMark(current.id, memorized);
    if (memorized) setKnown((value) => value + 1);
    else setAgain((value) => value + 1);
    setQuestion("");
    if (index + 1 >= cards.length) {
      setFinished(true);
      setFlipped(false);
    } else {
      setIndex((value) => value + 1);
      setFlipped(false);
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!started || finished) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (event.code === "Space") {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        advance(true);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        advance(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (words.length === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="text-lg font-extrabold">외울 단어가 없어요</p>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">목록 탭에서 단어를 먼저 추가해 주세요.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            className={`chip ${mode === "remaining" ? "chip-active" : ""}`}
            onClick={() => start("remaining")}
          >
            미암기만
          </button>
          <button
            type="button"
            className={`chip ${mode === "all" ? "chip-active" : ""}`}
            onClick={() => start("all")}
          >
            전체
          </button>
        </div>
        <p className="text-[11px] font-bold text-[var(--ink-faint)]">
          {finished ? `${cards.length}장 완료` : `${index + 1} / ${cards.length}장`}
        </p>
      </div>
      <div className="progress">
        <span style={{ width: `${finished ? 100 : progress}%` }} />
      </div>

      {finished ? (
        <div className="card pop-in flex flex-col items-center gap-3 p-8 text-center">
          <div className="text-4xl" aria-hidden>
            🎉
          </div>
          <p className="text-xl font-black">
            {cards.length}장 끝! 외운 것 {known} · 헷갈린 것 {again}
          </p>
          <p className="max-w-sm text-[13px] leading-relaxed text-[var(--ink-soft)]">
            {again === 0
              ? "오늘 이 단어장은 완벽해요! 퀴즈로 한 번 더 확인해 볼까요?"
              : "헷갈린 단어는 '미암기만'으로 다시 돌리면 기억에 오래 남아요."}
          </p>
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-primary" onClick={() => start("remaining")}>
              헷갈린 단어 다시
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => start("all")}>
              전체 한 번 더
            </button>
          </div>
        </div>
      ) : current ? (
        <>
          <div className="flip-scene h-[290px] sm:h-[340px]">
            <div
              className={`flip-inner ${flipped ? "is-flipped" : ""}`}
              role="button"
              tabIndex={0}
              aria-label="카드를 눌러 뜻 보기"
              onClick={() => setFlipped((value) => !value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setFlipped((value) => !value);
                }
              }}
            >
              <div className="flip-face">
                <span className="badge badge-yellow">{current.category}</span>
                <p className="text-4xl leading-tight font-black tracking-tight sm:text-5xl">
                  {current.japanese}
                </p>
                {current.reading ? (
                  <p className="text-sm font-semibold text-[var(--ink-soft)]">{current.reading}</p>
                ) : null}
                <div className="mt-3 flex items-center gap-2">
                  <SpeakerButton text={current.japanese} />
                  <span className="text-[11px] font-bold text-[var(--ink-faint)]">눌러서 뜻 보기 · Space</span>
                </div>
              </div>
              <div className="flip-face flip-back">
                <span className="badge badge-yellow">{current.category}</span>
                <p className="text-lg font-extrabold tracking-tight sm:text-xl">{current.japanese}</p>
                <p className="text-[13px] font-bold text-[var(--ink-soft)]">{current.reading}</p>
                <p className="text-2xl leading-snug font-black tracking-tight sm:text-3xl">{current.meaning}</p>
                {current.memo ? (
                  <p className="mt-1 max-w-sm rounded-xl bg-[var(--paper-2)] px-3 py-2 text-[12px] leading-relaxed text-[var(--ink-soft)]">
                    {current.memo}
                  </p>
                ) : null}
                <SpeakerButton text={current.japanese} className="mt-1" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="btn btn-lg btn-danger"
              onClick={() => advance(false)}
              aria-label="헷갈려요"
            >
              😵 헷갈려요 <span className="hidden text-[11px] opacity-60 sm:inline">←</span>
            </button>
            <button
              type="button"
              className="btn btn-lg btn-green"
              onClick={() => advance(true)}
              aria-label="외웠어요"
            >
              ✅ 외웠어요 <span className="hidden text-[11px] opacity-60 sm:inline">→</span>
            </button>
          </div>

          <div className="card space-y-2.5 p-3.5">
            <label htmlFor="flash-ask-input" className="block text-[12px] font-extrabold text-[var(--ink-soft)]">
              💬 이 카드에서 궁금한 점 (바로 답변이 떠요)
            </label>
            <div className="flex gap-2">
              <input
                id="flash-ask-input"
                type="text"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void askCurrentCard();
                  }
                }}
                placeholder="예: 비슷한 말과 차이, 쓰임새, 예문 등"
                className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--paper-2)] px-3 py-2 text-[13px] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                disabled={asking}
                onClick={() => void askCurrentCard()}
                className="btn btn-sm btn-primary shrink-0"
              >
                {asking ? "답변 중..." : "질문하기"}
              </button>
            </div>
            {currentAnswer ? (
              <div className="rounded-xl border border-[var(--line)] bg-[var(--accent-soft)] p-3 text-[13px] leading-relaxed whitespace-pre-line">
                <p className="mb-1 text-[11px] font-extrabold text-[var(--accent-2)]">💡 해설</p>
                {currentAnswer}
              </div>
            ) : null}
          </div>

          <p className="text-center text-[11px] text-[var(--ink-faint)]">
            카드를 눌러 뒤집고, 기억나면 ‘외웠어요’를 눌러 주세요. 외운 단어는 ‘미암기만’에서 빠져요.
          </p>
        </>
      ) : null}
    </div>
  );
}

/* ─────────────────────── 4지선다 퀴즈 ─────────────────────── */

interface QuizQuestion {
  word: Word;
  direction: "jp2kr" | "kr2jp";
  prompt: string;
  answer: string;
  options: string[];
}

function buildQuiz(quizWords: Word[], allWords: Word[]): QuizQuestion[] {
  const asked = shuffle(quizWords).slice(0, 10);
  return asked.map((word) => {
    const direction: QuizQuestion["direction"] = Math.random() < 0.5 ? "jp2kr" : "kr2jp";
    const answer = direction === "jp2kr" ? word.meaning : word.japanese;
    const candidates: string[] = [];
    for (const other of shuffle(allWords)) {
      if (other.id === word.id) continue;
      const value = direction === "jp2kr" ? other.meaning : other.japanese;
      if (value && value !== answer && !candidates.includes(value)) candidates.push(value);
      if (candidates.length >= 3) break;
    }
    // 그래도 3개가 안 되면 읽기·메모에서 보충한다.
    for (const other of allWords) {
      if (candidates.length >= 3) break;
      const fallback = direction === "jp2kr" ? other.japanese : other.meaning;
      if (fallback && fallback !== answer && !candidates.includes(fallback)) candidates.push(fallback);
    }
    return {
      word,
      direction,
      prompt: direction === "jp2kr" ? word.japanese : word.meaning,
      answer,
      options: shuffle([answer, ...candidates.slice(0, 3)]),
    };
  });
}

function QuizTab({
  words,
  onMarkWrong,
  onFinish,
  onGoList,
  notify,
}: {
  words: Word[];
  onMarkWrong: (wordId: string) => void;
  onFinish: (correct: number, total: number) => void;
  onGoList: () => void;
  notify: (text: string, tone?: ToastTone) => void;
}) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);
  const [finished, setFinished] = useState(false);
  const [started, setStarted] = useState(false);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected !== null) {
      feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [selected]);

  useEffect(() => {
    if (words.length >= 4) {
      setQuestions(buildQuiz(words, words));
      setStarted(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function restart(pool: Word[]) {
    setQuestions(buildQuiz(pool, words));
    setIndex(0);
    setSelected(null);
    setCorrectCount(0);
    setWrongWords([]);
    setFinished(false);
    setStarted(true);
  }

  const question = questions[index];
  const isLast = index + 1 >= questions.length;

  function choose(option: string) {
    if (selected !== null || !question) return;
    setSelected(option);
    if (option === question.answer) {
      setCorrectCount((value) => value + 1);
    } else {
      onMarkWrong(question.word.id);
      setWrongWords((previous) =>
        previous.some((word) => word.id === question.word.id) ? previous : [...previous, question.word],
      );
    }
  }

  function next() {
    if (selected === null) return;
    if (isLast) {
      setFinished(true);
      onFinish(correctCount, questions.length);
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  }

  if (words.length < 4) {
    return (
      <div className="card p-10 text-center">
        <div className="text-4xl" aria-hidden>
          🧩
        </div>
        <p className="mt-2 text-lg font-extrabold">퀴즈는 단어 4개부터 만들 수 있어요</p>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">
          지금 {words.length}개. 목록 탭에서 단어를 조금 더 모아 주세요.
        </p>
        <button type="button" className="btn btn-primary mt-3" onClick={onGoList}>
          목록으로 가서 추가하기
        </button>
      </div>
    );
  }

  if (finished) {
    const percent = questions.length === 0 ? 0 : Math.round((correctCount / questions.length) * 100);
    return (
      <div className="space-y-3">
        <div className="card pop-in p-6 text-center">
          <p className="text-[11px] font-extrabold tracking-[0.18em] text-[var(--ink-faint)] uppercase">
            Quiz result
          </p>
          <p className="mt-2 text-4xl font-black tracking-tight">
            {correctCount}
            <span className="text-xl text-[var(--ink-faint)]"> / {questions.length}</span>
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--ink-soft)]">
            {percent === 100
              ? "완벽해요! 이 단어장은 이제 내 것이에요 🏆"
              : percent >= 70
                ? "좋아요! 틀린 단어만 다시 잡으면 끝이에요 💪"
                : "괜찮아요. 틀린 단어는 자동으로 미암기로 남겨 뒀어요."}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="card-soft px-2 py-2">
              <p className="text-lg font-black">{questions.length}</p>
              <p className="text-[10px] font-bold text-[var(--ink-faint)]">문제</p>
            </div>
            <div className="card-soft px-2 py-2">
              <p className="text-lg font-black text-[var(--green)]">{correctCount}</p>
              <p className="text-[10px] font-bold text-[var(--ink-faint)]">정답</p>
            </div>
            <div className="card-soft px-2 py-2">
              <p className="text-lg font-black text-[var(--red)]">{wrongWords.length}</p>
              <p className="text-[10px] font-bold text-[var(--ink-faint)]">틀림</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-primary" onClick={() => restart(words)}>
              새 퀴즈 10문제
            </button>
            {wrongWords.length > 0 ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (words.length < 4) {
                    notify("단어가 4개 이상이어야 퀴즈를 만들 수 있어요.", "warn");
                    return;
                  }
                  restart(wrongWords);
                }}
              >
                틀린 단어만 다시 ({wrongWords.length})
              </button>
            ) : null}
            <button type="button" className="btn btn-ghost" onClick={onGoList}>
              단어장 목록으로
            </button>
          </div>
        </div>

        {wrongWords.length > 0 ? (
          <div className="card p-4">
            <SectionTitle eyebrow="Review">틀린 단어는 미암기로 남았어요</SectionTitle>
            <ul className="divide-y divide-[var(--line)]">
              {wrongWords.map((word) => (
                <li key={word.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-extrabold">{word.japanese}</p>
                    <p className="truncate text-[11.5px] text-[var(--ink-soft)]">
                      {word.reading} · {word.meaning}
                    </p>
                  </div>
                  <SpeakerButton text={word.japanese} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    );
  }

  if (!started || !question) {
    return <div className="card p-10 text-center text-sm text-[var(--ink-soft)]">퀴즈를 준비하고 있어요…</div>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink-faint)]">
        <span>
          문제 {index + 1} / {questions.length}
        </span>
        <span>지금까지 {correctCount}개 정답</span>
      </div>
      <div className="progress">
        <span style={{ width: `${Math.round((index / questions.length) * 100)}%` }} />
      </div>

      <div className="card mt-3 border-t-4 border-t-[var(--accent)] p-5 sm:p-6">
        <p className="text-[11px] font-extrabold tracking-wide text-[var(--ink-faint)]">
          {question.direction === "jp2kr" ? "이 일본어의 뜻은?" : "이 뜻의 일본어는?"}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <p className="text-2xl leading-snug font-black tracking-tight sm:text-3xl">{question.prompt}</p>
          {question.direction === "jp2kr" ? <SpeakerButton text={question.word.japanese} /> : null}
        </div>
        {question.direction === "kr2jp" && question.word.reading ? (
          <p className="mt-1 text-[11px] font-bold text-[var(--ink-faint)]">힌트: {question.word.category}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        {question.options.map((option, optionIndex) => {
          const isAnswer = option === question.answer;
          const isSelected = option === selected;
          const state =
            selected === null
              ? ""
              : isAnswer
                ? "is-correct"
                : isSelected
                  ? "is-wrong"
                  : "is-dim";
          return (
            <button
              key={`${option}-${optionIndex}`}
              type="button"
              className={`quiz-option ${state}`}
              disabled={selected !== null}
              onClick={() => choose(option)}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--paper-2)] text-[12px] font-black">
                {["①", "②", "③", "④"][optionIndex] ?? optionIndex + 1}
              </span>
              <span className="flex-1 text-[14.5px]">{option}</span>
              {selected !== null && isAnswer ? <span aria-hidden>✅</span> : null}
              {selected !== null && isSelected && !isAnswer ? <span aria-hidden>❌</span> : null}
            </button>
          );
        })}
      </div>

      {selected !== null ? (
        <div ref={feedbackRef} className="card pop-in p-4">
          <p className={`text-sm font-extrabold ${selected === question.answer ? "text-[var(--green)]" : "text-[var(--red)]"}`}>
            {selected === question.answer ? "정답이에요! 🎯" : "아쉬워요 — 이 단어는 미암기로 남겨 뒀어요."}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <p className="text-[15px] font-bold">
              {question.word.japanese}
              {question.word.reading ? (
                <span className="ml-1.5 text-[12px] font-semibold text-[var(--ink-soft)]">
                  {question.word.reading}
                </span>
              ) : null}
              <span className="mx-1.5 text-[var(--ink-faint)]">·</span>
              {question.word.meaning}
            </p>
            <SpeakerButton text={question.word.japanese} />
          </div>
          {question.word.memo ? (
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--ink-soft)]">{question.word.memo}</p>
          ) : null}
          <button type="button" className="btn btn-primary mt-3 w-full" onClick={next}>
            {isLast ? "결과 보기" : "다음 문제 →"}
          </button>
        </div>
      ) : (
        <p className="text-center text-[11px] text-[var(--ink-faint)]">
          보기 4개 중 정답을 눌러 주세요. 틀린 단어는 자동으로 미암기로 돌아가요.
        </p>
      )}
    </div>
  );
}

/* ─────────────────────── 단어 추가·수정 ─────────────────────── */

function WordEditor({
  initial,
  onClose,
  onSave,
}: {
  initial: Word | null;
  onClose: () => void;
  onSave: (input: {
    japanese: string;
    reading: string;
    meaning: string;
    category: string;
    memo: string;
  }) => void;
}) {
  const [japanese, setJapanese] = useState(initial?.japanese ?? "");
  const [reading, setReading] = useState(initial?.reading ?? "");
  const [meaning, setMeaning] = useState(initial?.meaning ?? "");
  const [category, setCategory] = useState(initial?.category ?? "단어");
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [error, setError] = useState("");

  function submit() {
    if (!japanese.trim() || !meaning.trim()) {
      setError("일본어와 뜻은 꼭 채워 주세요.");
      return;
    }
    onSave({ japanese, reading, meaning, category, memo });
  }

  return (
    <Modal
      title={initial ? "단어 고치기" : "단어 추가"}
      subtitle={initial ? "바꾼 내용은 바로 저장돼요." : "사진 없이 직접 넣을 수도 있어요."}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
            취소
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={submit}>
            저장
          </button>
        </>
      }
    >
      <div className="space-y-2.5">
        <div>
          <label className="text-[11px] font-extrabold text-[var(--ink-soft)]" htmlFor="word-jp">
            일본어 *
          </label>
          <input
            id="word-jp"
            className="input mt-1"
            value={japanese}
            autoFocus
            placeholder="예: 約束"
            onChange={(event) => setJapanese(event.target.value)}
          />
        </div>
        <div>
          <label className="text-[11px] font-extrabold text-[var(--ink-soft)]" htmlFor="word-reading">
            읽기 (히라가나)
          </label>
          <input
            id="word-reading"
            className="input mt-1"
            value={reading}
            placeholder="예: やくそく"
            onChange={(event) => setReading(event.target.value)}
          />
        </div>
        <div>
          <label className="text-[11px] font-extrabold text-[var(--ink-soft)]" htmlFor="word-meaning">
            뜻 *
          </label>
          <input
            id="word-meaning"
            className="input mt-1"
            value={meaning}
            placeholder="예: 약속"
            onChange={(event) => setMeaning(event.target.value)}
          />
        </div>
        <div>
          <label className="text-[11px] font-extrabold text-[var(--ink-soft)]" htmlFor="word-category">
            분류
          </label>
          <select
            id="word-category"
            className="select mt-1"
            value={category}
            onChange={(event) => setCategory(event.target.value as Word["category"])}
          >
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[11px] font-extrabold text-[var(--ink-soft)]" htmlFor="word-memo">
            메모
          </label>
          <input
            id="word-memo"
            className="input mt-1"
            value={memo}
            placeholder="예문·활용·주의점"
            onChange={(event) => setMemo(event.target.value)}
          />
        </div>
        {error ? <p className="text-[12px] font-bold text-[var(--red)]">{error}</p> : null}
      </div>
    </Modal>
  );
}
