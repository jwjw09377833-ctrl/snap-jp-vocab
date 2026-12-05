"use client";

import { useMemo, useRef, useState } from "react";
import { Modal, SectionTitle, type ToastTone } from "./ui";
import { deckStats } from "@/lib/deck";
import { timeAgo } from "@/lib/format";
import type { AppData, Deck } from "@/lib/types";

interface HomeViewProps {
  data: AppData;
  onOpenDeck: (deckId: string) => void;
  onStartUpload: () => void;
  onCreateDeck: (name: string) => void;
  onRenameDeck: (deckId: string, name: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onExportDeck: (deck: Deck) => void;
  onExportAll: () => void;
  onImportFile: (file: File) => void | Promise<void>;
  onDismissWelcome: () => void;
  notify: (text: string, tone?: ToastTone) => void;
}

export default function HomeView({
  data,
  onOpenDeck,
  onStartUpload,
  onCreateDeck,
  onRenameDeck,
  onDeleteDeck,
  onExportDeck,
  onExportAll,
  onImportFile,
  onDismissWelcome,
  notify,
}: HomeViewProps) {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<Deck | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Deck | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  const totals = useMemo(() => {
    let words = 0;
    let memorized = 0;
    for (const deck of data.decks) {
      const stats = deckStats(deck);
      words += stats.total;
      memorized += stats.memorized;
    }
    return { decks: data.decks.length, words, memorized };
  }, [data.decks]);

  const sampleDeck = data.decks.find((deck) => deck.sample);

  return (
    <div className="animate-in space-y-8">
      {/* 히어로 */}
      <section className="grid items-center gap-6 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--card)] px-3 py-1 text-[11px] font-extrabold tracking-wide text-[var(--ink-soft)]">
            <span aria-hidden>✨</span> 사진 → AI → 암기장
          </p>
          <h1 className="text-[28px] leading-[1.25] font-black tracking-tight sm:text-4xl">
            프린트 사진 한 장이면,
            <br />
            <span className="mark">나만의 일본어 단어장</span>
          </h1>
          <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-[var(--ink-soft)] sm:text-[15px]">
            학원 프린트·교재·손글씨 단어장을 찍어 올리세요. AI가 일본어 단어와 읽기·뜻을 뽑아서
            <b className="text-[var(--ink)]"> 목록·플래시카드·4지선다 퀴즈</b>까지 바로 만들어 드려요.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-lg" onClick={onStartUpload}>
              <span aria-hidden>📷</span> 사진으로 단어장 만들기
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-lg"
              onClick={() => {
                setNameInput("");
                setCreateOpen(true);
              }}
            >
              <span aria-hidden>✏️</span> 직접 만들기
            </button>
          </div>
          <p className="mt-3 text-[11px] text-[var(--ink-faint)]">
            회원가입 없이 바로 · 무료 · 단어장은 내 브라우저에 저장
          </p>
        </div>

        {/* 노트 미리보기 */}
        <div className="relative mx-auto hidden w-full max-w-sm px-4 md:block" aria-hidden>
          <div className="card-soft rotate-[-2deg] p-4 shadow-[var(--shadow)]">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-extrabold text-[var(--ink-soft)]">학원 프린트 5과</span>
              <span className="badge badge-yellow">32단어</span>
            </div>
            <div className="ruled space-y-1.5 text-[13px]">
              <div className="flex items-baseline justify-between pr-1">
                <span className="font-bold">約束</span>
                <span className="text-[11px] text-[var(--ink-soft)]">やくそく · 약속</span>
              </div>
              <div className="flex items-baseline justify-between pr-1">
                <span className="font-bold">準備</span>
                <span className="text-[11px] text-[var(--ink-soft)]">じゅんび · 준비</span>
              </div>
              <div className="flex items-baseline justify-between pr-1">
                <span className="font-bold">遅刻</span>
                <span className="text-[11px] text-[var(--ink-soft)]">ちこく · 지각</span>
              </div>
              <div className="flex items-baseline justify-between pr-1">
                <span className="font-bold">～ながら</span>
                <span className="text-[11px] text-[var(--ink-soft)]">~하면서</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-dashed border-[var(--line-strong)] pt-2">
              <span className="text-[10px] font-bold text-[var(--ink-faint)]">오늘의 암기 기록</span>
              <span className="badge badge-green">외웠어요 ✓</span>
            </div>
          </div>
        </div>
      </section>

      {/* 첫 방문 안내 */}
      {!data.welcomeDismissed && sampleDeck ? (
        <div className="card flex flex-col gap-3 border-[var(--line-strong)] bg-[var(--accent-soft)] p-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="text-sm font-extrabold text-[var(--accent-ink)]">
              📌 처음 오셨네요! 샘플 단어장을 하나 넣어 뒀어요
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--accent-ink)]/85">
              바로 눌러서 플래시카드와 퀴즈를 체험해 보세요. 사진을 올리면 내 단어장이 새로 생겨요.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onOpenDeck(sampleDeck.id)}>
              샘플로 공부해 보기
            </button>
            <button type="button" className="icon-btn" onClick={onDismissWelcome} aria-label="안내 닫기">
              ✕
            </button>
          </div>
        </div>
      ) : null}

      {/* 숫자 요약 */}
      <section className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: "단어장", value: `${totals.decks}개`, icon: "📚" },
          { label: "모은 단어", value: `${totals.words}개`, icon: "🗂️" },
          { label: "외운 단어", value: `${totals.memorized}개`, icon: "✅" },
        ].map((item) => (
          <div key={item.label} className="card px-3 py-3 text-center sm:px-4 sm:py-4">
            <div className="text-lg" aria-hidden>
              {item.icon}
            </div>
            <div className="mt-0.5 text-lg font-black tracking-tight sm:text-2xl">{item.value}</div>
            <div className="text-[11px] font-bold text-[var(--ink-faint)]">{item.label}</div>
          </div>
        ))}
      </section>

      {/* 단어장 목록 */}
      <section>
        <SectionTitle
          eyebrow="My decks"
          action={
            <button type="button" className="btn btn-sm btn-ghost" onClick={onStartUpload}>
              <span aria-hidden>＋</span> 새 단어장
            </button>
          }
        >
          내 단어장
        </SectionTitle>

        {data.decks.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 p-10 text-center">
            <div className="text-4xl" aria-hidden>
              🗒️
            </div>
            <p className="text-lg font-extrabold">아직 단어장이 없어요</p>
            <p className="max-w-sm text-sm text-[var(--ink-soft)]">
              사진을 올려 첫 단어장을 만들거나, 직접 단어를 입력해 보세요.
            </p>
            <button type="button" className="btn btn-primary mt-1" onClick={onStartUpload}>
              📷 사진으로 만들기
            </button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.decks.map((deck) => {
              const stats = deckStats(deck);
              const menuOpen = menuOpenId === deck.id;
              return (
                <article
                  key={deck.id}
                  className="card relative flex flex-col gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(74,58,0,0.6)]"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenDeck(deck.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      aria-label={`${deck.name} 열기`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--accent-soft)] text-xl">
                        {deck.emoji}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold tracking-tight">
                          {deck.name}
                        </span>
                        <span className="mt-0.5 block text-[11.5px] font-semibold text-[var(--ink-soft)]">
                          {stats.total}단어
                          {stats.total > 0
                            ? stats.remaining === 0
                              ? " · 다 외웠어요 🎉"
                              : ` · 남은 ${stats.remaining}개`
                            : " · 단어를 추가해 보세요"}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn -mt-1 -mr-1 shrink-0"
                      aria-label="단어장 메뉴"
                      aria-expanded={menuOpen}
                      onClick={() => setMenuOpenId(menuOpen ? null : deck.id)}
                    >
                      ⋯
                    </button>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[var(--ink-faint)]">
                      <span>{deck.sample ? "샘플 단어장" : timeAgo(deck.lastStudiedAt)}</span>
                      <span>{stats.percent}% 외움</span>
                    </div>
                    <div className="progress">
                      <span style={{ width: `${stats.percent}%` }} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--ink-faint)]">
                      {deck.lastQuiz
                        ? `최근 퀴즈 ${deck.lastQuiz.correct}/${deck.lastQuiz.total}`
                        : "퀴즈 기록 없음"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-soft"
                      onClick={() => onOpenDeck(deck.id)}
                    >
                      공부하기 →
                    </button>
                  </div>

                  {menuOpen ? (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-10 cursor-default"
                        aria-label="메뉴 닫기"
                        onClick={() => setMenuOpenId(null)}
                      />
                      <div className="deck-menu pop-in">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            setNameInput(deck.name);
                            setRenameTarget(deck);
                          }}
                        >
                          <span aria-hidden>✏️</span> 이름 바꾸기
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            onExportDeck(deck);
                          }}
                        >
                          <span aria-hidden>⬇️</span> 이 단어장만 내보내기
                        </button>
                        <button
                          type="button"
                          className="!text-[var(--red)]"
                          onClick={() => {
                            setMenuOpenId(null);
                            setDeleteTarget(deck);
                          }}
                        >
                          <span aria-hidden>🗑️</span> 삭제
                        </button>
                      </div>
                    </>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 백업 */}
      <section className="card p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-extrabold">💾 백업 & 다른 기기로 옮기기</p>
            <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-[var(--ink-soft)]">
              단어장과 외움 체크는 이 브라우저에 저장돼요. 파일로 내려받아 두면 폰을 바꾸거나 PC에서도
              그대로 이어서 공부할 수 있어요.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onExportAll}>
              ⬇️ 전체 백업
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => importRef.current?.click()}
            >
              ⬆️ 백업 불러오기
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void onImportFile(file);
                else notify("파일을 선택하지 않았어요.", "warn");
              }}
            />
          </div>
        </div>
      </section>

      {/* 이름 바꾸기 */}
      {renameTarget ? (
        <Modal
          title="단어장 이름 바꾸기"
          onClose={() => setRenameTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRenameTarget(null)}>
                취소
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!nameInput.trim()}
                onClick={() => {
                  onRenameDeck(renameTarget.id, nameInput);
                  setRenameTarget(null);
                }}
              >
                저장
              </button>
            </>
          }
        >
          <label className="text-xs font-bold text-[var(--ink-soft)]" htmlFor="rename-input">
            새 이름
          </label>
          <input
            id="rename-input"
            className="input mt-1.5"
            value={nameInput}
            maxLength={40}
            autoFocus
            onChange={(event) => setNameInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && nameInput.trim()) {
                onRenameDeck(renameTarget.id, nameInput);
                setRenameTarget(null);
              }
            }}
          />
        </Modal>
      ) : null}

      {/* 삭제 확인 */}
      {deleteTarget ? (
        <Modal
          title="단어장을 삭제할까요?"
          subtitle="삭제한 단어장은 되돌릴 수 없어요. 필요하면 먼저 백업해 두세요."
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteTarget(null)}>
                취소
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onDeleteDeck(deleteTarget.id);
                  setDeleteTarget(null);
                }}
              >
                삭제
              </button>
            </>
          }
        >
          <div className="card-soft p-3 text-sm">
            <p className="font-extrabold">
              {deleteTarget.emoji} {deleteTarget.name}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-soft)]">
              단어 {deleteTarget.words.length}개 · {timeAgo(deleteTarget.lastStudiedAt)}
            </p>
          </div>
        </Modal>
      ) : null}

      {/* 새 단어장 */}
      {createOpen ? (
        <Modal
          title="새 단어장 만들기"
          subtitle="이름을 정하고 단어를 직접 채워 넣을 수 있어요."
          onClose={() => setCreateOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreateOpen(false)}>
                취소
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onCreateDeck(nameInput.trim() || "새 단어장");
                  setCreateOpen(false);
                }}
              >
                만들기
              </button>
            </>
          }
        >
          <label className="text-xs font-bold text-[var(--ink-soft)]" htmlFor="create-input">
            단어장 이름
          </label>
          <input
            id="create-input"
            className="input mt-1.5"
            placeholder="예: JLPT N3 12과"
            value={nameInput}
            maxLength={40}
            autoFocus
            onChange={(event) => setNameInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onCreateDeck(nameInput.trim() || "새 단어장");
                setCreateOpen(false);
              }
            }}
          />
          <p className="mt-2 text-[11px] text-[var(--ink-faint)]">
            만든 뒤 단어장 안에서 단어를 하나씩 추가할 수 있어요.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
