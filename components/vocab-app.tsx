"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import HomeView from "./home-view";
import StudyView from "./study-view";
import UploadView from "./upload-view";
import { Toast, type ToastTone } from "./ui";
import { makeDeck, uniqueDeckName } from "@/lib/deck";
import { downloadJson, loadData, mergeDecks, parseImport, saveData } from "@/lib/storage";
import type { AppData, Deck, Word } from "@/lib/types";

type View = "home" | "upload" | "study";
type ToastState = { id: number; text: string; tone: ToastTone };

export default function VocabApp() {
  const [data, setData] = useState<AppData | null>(null);
  const [view, setView] = useState<View>("home");
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    setData(loadData());
  }, []);

  useEffect(() => {
    if (data) saveData(data);
  }, [data]);

  const notify = useCallback((text: string, tone: ToastTone = "ok") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const decks = useMemo(() => data?.decks ?? [], [data]);
  const activeDeck = useMemo(() => {
    if (!data) return null;
    return data.decks.find((deck) => deck.id === data.activeDeckId) ?? data.decks[0] ?? null;
  }, [data]);

  const openDeck = useCallback((deckId: string) => {
    setData((previous) =>
      previous ? { ...previous, activeDeckId: deckId } : previous,
    );
    setView("study");
  }, []);

  const createDeck = useCallback(
    (name: string, words: Word[] = [], emoji?: string) => {
      setData((previous) => {
        if (!previous) return previous;
        const deck = makeDeck(uniqueDeckName(previous.decks, name), words, emoji);
        return {
          ...previous,
          decks: [deck, ...previous.decks],
          activeDeckId: deck.id,
          welcomeDismissed: true,
        };
      });
      setView("study");
    },
    [],
  );

  const updateDeck = useCallback((deckId: string, updater: (deck: Deck) => Deck) => {
    setData((previous) =>
      previous
        ? {
            ...previous,
            decks: previous.decks.map((deck) => (deck.id === deckId ? updater(deck) : deck)),
          }
        : previous,
    );
  }, []);

  const appendToDeck = useCallback(
    (deckId: string, newWords: Word[]) => {
      let addedCount = 0;
      let skippedCount = 0;
      let targetName = "";
      setData((previous) => {
        if (!previous) return previous;
        const decks = previous.decks.map((deck) => {
          if (deck.id !== deckId) return deck;
          targetName = deck.name;
          const existingKeys = new Set(deck.words.map((w) => w.japanese.trim()));
          const uniqueNew = newWords.filter((w) => {
            const key = w.japanese.trim();
            if (!key || existingKeys.has(key)) {
              skippedCount += 1;
              return false;
            }
            existingKeys.add(key);
            return true;
          });
          addedCount = uniqueNew.length;
          return {
            ...deck,
            words: [...deck.words, ...uniqueNew],
            updatedAt: Date.now(),
          };
        });
        return { ...previous, decks, activeDeckId: deckId };
      });
      setView("study");
      if (addedCount === 0) {
        notify(`이미 다 있는 단어예요 (${skippedCount}개 중복 제외).`, "warn");
      } else if (skippedCount > 0) {
        notify(`${targetName || "단어장"}에 ${addedCount}개 추가했어요! (중복 ${skippedCount}개 제외)`);
      } else {
        notify(`${targetName || "단어장"}에 ${addedCount}개를 추가했어요!`);
      }
    },
    [notify],
  );

  const deleteDeck = useCallback(
    (deckId: string) => {
      setData((previous) => {
        if (!previous) return previous;
        const nextDecks = previous.decks.filter((deck) => deck.id !== deckId);
        const nextActive =
          previous.activeDeckId === deckId ? nextDecks[0]?.id ?? null : previous.activeDeckId;
        return { ...previous, decks: nextDecks, activeDeckId: nextActive };
      });
      setView("home");
      notify("단어장을 삭제했어요.", "warn");
    },
    [notify],
  );

  const renameDeck = useCallback(
    (deckId: string, name: string) => {
      updateDeck(deckId, (deck) => ({ ...deck, name: name.trim() || deck.name, updatedAt: Date.now() }));
      notify("이름을 바꿨어요.");
    },
    [notify, updateDeck],
  );

  const dismissWelcome = useCallback(() => {
    setData((previous) => (previous ? { ...previous, welcomeDismissed: true } : previous));
  }, []);

  const exportAll = useCallback(() => {
    if (!data) return;
    downloadJson(data);
    notify("백업 파일을 내려받았어요.");
  }, [data, notify]);

  const exportDeck = useCallback(
    (deck: Deck) => {
      if (!data) return;
      downloadJson({ ...data, decks: [deck], activeDeckId: deck.id });
      notify(`'${deck.name}' 단어장을 내보냈어요.`);
    },
    [data, notify],
  );

  const importFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const { decks: imported } = parseImport(text);
        setData((previous) =>
          previous
            ? {
                ...previous,
                decks: mergeDecks(previous.decks, imported),
                activeDeckId: previous.activeDeckId,
                welcomeDismissed: true,
              }
            : previous,
        );
        notify(`단어장 ${imported.length}개를 가져왔어요.`);
        setView("home");
      } catch (error) {
        notify(error instanceof Error ? error.message : "파일을 가져오지 못했어요.", "error");
      }
    },
    [notify],
  );

  if (!data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent)] text-3xl shadow-[0_10px_30px_-14px_rgba(120,90,0,0.9)]">
          📒
        </div>
        <div>
          <p className="text-lg font-extrabold">스냅 일본어 단어장</p>
          <p className="mt-1 text-sm text-[var(--ink-soft)]">단어장을 펼치는 중…</p>
        </div>
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header
        className="sticky top-0 z-40 border-b border-[var(--line)] backdrop-blur-md"
        style={{ backgroundColor: "color-mix(in srgb, var(--paper) 86%, transparent)" }}
      >
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
          <button
            type="button"
            className="flex items-center gap-2.5 rounded-xl px-1 py-1 text-left"
            onClick={() => setView("home")}
            aria-label="홈으로"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--line-strong)] text-lg shadow-[0_3px_0_var(--accent)]">
              🌸
            </span>
            <span className="leading-tight whitespace-nowrap">
              <span className="block text-[15px] font-extrabold tracking-tight">
                <span className="sm:hidden">스냅 단어장</span>
                <span className="hidden sm:block">스냅 일본어 단어장</span>
              </span>
              <span className="hidden text-[11px] font-semibold text-[var(--ink-faint)] sm:block">
                사진 한 장 → 나만의 암기장
              </span>
            </span>
          </button>

          <nav className="flex items-center gap-1.5">
            <button
              type="button"
              className={`btn btn-sm ${view === "home" ? "btn-soft" : "btn-ghost"}`}
              onClick={() => setView("home")}
            >
              <span aria-hidden>📚</span>
              <span className="hidden md:inline">내 단어장</span>
              <span className="md:hidden">단어장</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${view === "upload" ? "btn-soft" : "btn-primary"}`}
              onClick={() => setView("upload")}
            >
              <span aria-hidden>📷</span>
              <span className="hidden sm:inline">사진으로 만들기</span>
              <span className="sm:hidden">사진</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-3 pt-5 pb-16 sm:px-6 sm:pt-8">
        {view === "home" ? (
          <HomeView
            data={data}
            onOpenDeck={openDeck}
            onStartUpload={() => setView("upload")}
            onCreateDeck={(name) => createDeck(name)}
            onRenameDeck={renameDeck}
            onDeleteDeck={deleteDeck}
            onExportDeck={exportDeck}
            onExportAll={exportAll}
            onImportFile={importFile}
            onDismissWelcome={dismissWelcome}
            notify={notify}
          />
        ) : null}

        {view === "upload" ? (
          <UploadView
            decks={data.decks.map((d) => ({ id: d.id, name: d.name, emoji: d.emoji, count: d.words.length }))}
            defaultDeckId={data.activeDeckId}
            onCancel={() => setView("home")}
            onSave={(name, words, emoji) => createDeck(name, words, emoji)}
            onAppend={appendToDeck}
            notify={notify}
          />
        ) : null}

        {view === "study" && activeDeck ? (
          <StudyView
            key={activeDeck.id}
            deck={activeDeck}
            onBack={() => setView("home")}
            onUpdateDeck={(updater) => updateDeck(activeDeck.id, updater)}
            notify={notify}
          />
        ) : null}

        {view === "study" && !activeDeck ? (
          <div className="card p-8 text-center">
            <p className="text-lg font-bold">단어장이 없어요.</p>
            <button type="button" className="btn btn-primary mt-4" onClick={() => setView("upload")}>
              사진으로 첫 단어장 만들기
            </button>
          </div>
        ) : null}
      </main>

      <footer className="mx-auto w-full max-w-5xl px-4 pb-8 text-center text-[11px] leading-relaxed text-[var(--ink-faint)]">
        단어장은 이 브라우저에 저장돼요 · 다른 기기로 옮길 땐 <b className="text-[var(--ink-soft)]">백업 파일</b>을
        쓰세요
        <br />
        사진 인식: Google Gemini · 이 사이트는 학습용으로 자유롭게 쓰셔도 돼요
      </footer>

      {toast ? <Toast key={toast.id} text={toast.text} tone={toast.tone} /> : null}
    </div>
  );
}
