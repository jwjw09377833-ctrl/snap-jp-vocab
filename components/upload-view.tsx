"use client";

import { useRef, useState } from "react";
import { Modal, type ToastTone } from "./ui";
import { makeWord } from "@/lib/deck";
import { formatBytes, prepareImage, type PreparedImage } from "@/lib/image";
import { todayDeckName } from "@/lib/format";
import { CATEGORIES, type ExtractResponse, type ExtractWord, type Word } from "@/lib/types";

const MAX_IMAGES = 6;
const BATCH_SIZE = 2;

interface ExistingDeckOption {
  id: string;
  name: string;
  emoji: string;
  count: number;
}

interface UploadViewProps {
  decks: ExistingDeckOption[];
  defaultDeckId: string | null;
  onCancel: () => void;
  onSave: (deckName: string, words: Word[], emoji?: string) => void;
  onAppend: (deckId: string, words: Word[]) => void;
  notify: (text: string, tone?: ToastTone) => void;
}

type EditableRow = ExtractWord & { key: string };

interface ExtractSummary {
  demo: boolean;
  notice?: string;
  model?: string;
  count: number;
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

export default function UploadView({
  decks,
  defaultDeckId,
  onCancel,
  onSave,
  onAppend,
  notify,
}: UploadViewProps) {
  const [images, setImages] = useState<PreparedImage[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [batch, setBatch] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [summary, setSummary] = useState<ExtractSummary | null>(null);
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [saveMode, setSaveMode] = useState<"new" | "append">("new");
  const [targetDeckId, setTargetDeckId] = useState<string>(defaultDeckId ?? decks[0]?.id ?? "");
  const [deckName, setDeckName] = useState("");
  const [showGuide, setShowGuide] = useState(false);

  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const totalOriginal = images.reduce((sum, image) => sum + image.originalBytes, 0);
  const totalCompressed = images.reduce((sum, image) => sum + image.bytes, 0);
  const step = summary ? 1 : images.length > 0 ? 0 : -1;

  async function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      notify(`사진은 한 번에 ${MAX_IMAGES}장까지 올릴 수 있어요.`, "warn");
      return;
    }
    const files = Array.from(fileList).slice(0, room);
    setPreparing(true);
    setError(null);
    const added: PreparedImage[] = [];
    const failures: string[] = [];

    for (const file of files) {
      try {
        added.push(await prepareImage(file));
      } catch (caught) {
        failures.push(caught instanceof Error ? caught.message : `${file.name} 사진을 읽지 못했어요.`);
      }
    }

    setImages((previous) => [...previous, ...added]);
    setPreparing(false);
    if (failures.length > 0) {
      setError({ message: failures[0] });
      notify(failures.length > 1 ? `${failures.length}장 중 일부 사진을 읽지 못했어요.` : "사진을 읽지 못했어요.", "error");
    } else if (added.length > 0) {
      notify(`사진 ${added.length}장을 준비했어요.`);
    }
  }

  async function handleExtract() {
    if (images.length === 0) return;
    setExtracting(true);
    setError(null);
    const batches = chunk(images, BATCH_SIZE);
    setBatch({ done: 0, total: batches.length });

    try {
      let collected: ExtractWord[] = [];
      let demo = false;
      let notice: string | undefined;
      let model: string | undefined;
      let suggestion = "";

      for (let index = 0; index < batches.length; index += 1) {
        setBatch({ done: index, total: batches.length });
        const response = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            images: batches[index].map((image) => ({
              mimeType: image.mimeType,
              base64: image.base64,
            })),
          }),
        });

        let payload: ExtractResponse | null = null;
        try {
          payload = (await response.json()) as ExtractResponse;
        } catch {
          payload = null;
        }

        if (!response.ok || !payload?.ok) {
          throw Object.assign(new Error(payload?.error ?? "사진을 읽지 못했어요. 잠시 뒤 다시 시도해 주세요."), {
            code: payload?.code,
          });
        }

        demo = demo || Boolean(payload.demo);
        notice = payload.notice ?? notice;
        model = payload.model ?? model;
        suggestion = suggestion || payload.deckNameSuggestion || "";
        collected = collected.concat(payload.words ?? []);
      }

      const seen = new Set<string>();
      const deduped: ExtractWord[] = [];
      for (const word of collected) {
        const key = `${word.japanese}||${word.meaning}`;
        if (seen.has(key)) continue;
        seen.add(key);
        deduped.push(word);
      }

      if (deduped.length === 0) {
        throw new Error("사진에서 일본어 단어를 찾지 못했어요. 글자가 크고 또렷한 사진으로 다시 시도해 주세요.");
      }

      setSummary({ demo, notice, model, count: deduped.length });
      setRows(deduped.map((word, index) => ({ ...word, key: `row-${index}-${Date.now()}` })));
      setDeckName(suggestion.trim() || todayDeckName());
      setBatch({ done: batches.length, total: batches.length });
    } catch (caught) {
      setError({
        message: caught instanceof Error ? caught.message : "사진을 읽지 못했어요.",
        code: (caught as { code?: string }).code,
      });
    } finally {
      setExtracting(false);
    }
  }

  function updateRow(key: string, patch: Partial<ExtractWord>) {
    setRows((previous) => previous.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function removeRow(key: string) {
    setRows((previous) => previous.filter((row) => row.key !== key));
  }

  function addRow() {
    setRows((previous) => [
      ...previous,
      { key: `row-new-${Date.now()}`, japanese: "", reading: "", meaning: "", category: "단어", memo: "" },
    ]);
  }

  function resetAll() {
    setImages([]);
    setRows([]);
    setSummary(null);
    setDeckName("");
    setError(null);
  }

  function handleSave() {
    const validRows = rows.filter((row) => row.japanese.trim() && row.meaning.trim());
    if (validRows.length === 0) {
      notify("일본어와 뜻이 채워진 단어가 하나도 없어요.", "error");
      return;
    }
    const words = validRows.map((row) =>
      makeWord({
        japanese: row.japanese,
        reading: row.reading,
        meaning: row.meaning,
        category: row.category,
        memo: row.memo,
      }),
    );
    if (saveMode === "append" && decks.length > 0) {
      const resolvedId = targetDeckId || decks[0].id;
      onAppend(resolvedId, words);
      return;
    }
    onSave(deckName.trim() || todayDeckName(), words, "🗾");
  }

  const chipSteps = ["사진 올리기", "단어 확인·수정", "저장하고 공부"];

  return (
    <div className="animate-in space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.18em] text-[var(--ink-faint)] uppercase">
            Photo → Deck
          </p>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">사진으로 단어장 만들기</h1>
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={onCancel}>
          ← 단어장 목록
        </button>
      </div>

      {/* 단계 표시 */}
      <ol className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
        {chipSteps.map((label, index) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`chip ${index === step ? "chip-active" : ""}`}>
              <span className="opacity-70">{index < step ? "✓" : index + 1}</span> {label}
            </span>
            {index < chipSteps.length - 1 ? <span className="text-[var(--ink-faint)]">›</span> : null}
          </li>
        ))}
      </ol>

      {error ? (
        <div className="card border-[var(--red)] bg-[var(--red-soft)] p-4">
          <p className="text-sm font-extrabold text-[var(--red)]">사진을 읽지 못했어요</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink)]">{error.message}</p>
          {error.code === "invalid_key" || error.code === "forbidden" ? (
            <button type="button" className="btn btn-sm btn-ghost mt-3" onClick={() => setShowGuide(true)}>
              🔑 API 키 설정 방법 보기
            </button>
          ) : null}
        </div>
      ) : null}

      {!summary ? (
        <>
          {/* 사진 고르기 */}
          <section
            className={`card relative p-4 transition sm:p-5 ${
              dragOver ? "border-[var(--accent-2)] ring-4 ring-[var(--accent-soft)]" : ""
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              void addFiles(event.dataTransfer.files);
            }}
          >
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(event) => {
                void addFiles(event.target.files);
                event.target.value = "";
              }}
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => {
                void addFiles(event.target.files);
                event.target.value = "";
              }}
            />

            {images.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--line-strong)] px-4 py-10 text-center">
                <div className="text-4xl" aria-hidden>
                  📷
                </div>
                <p className="text-[15px] font-extrabold">프린트·교재·손글씨 단어장을 찍어 올리세요</p>
                <p className="-mt-1 max-w-md text-[12.5px] leading-relaxed text-[var(--ink-soft)]">
                  사진은 올리기 전에 자동으로 줄여서 빠르게 보내요. 여러 장을 한 번에 올리면 한 단어장으로
                  합쳐 드려요.
                </p>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => cameraRef.current?.click()}>
                    📸 카메라로 찍기
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => galleryRef.current?.click()}>
                    🖼️ 갤러리에서 고르기
                  </button>
                </div>
                <p className="text-[11px] text-[var(--ink-faint)]">
                  PC에서는 사진을 이 칸에 끌어다 놓아도 돼요 · 사진 {MAX_IMAGES}장까지
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {images.map((image) => (
                    <figure
                      key={image.id}
                      className="group relative overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper-2)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.previewUrl}
                        alt={image.name}
                        className="h-32 w-full bg-white object-contain sm:h-36"
                      />
                      <button
                        type="button"
                        aria-label="사진 빼기"
                        className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-xs text-white backdrop-blur"
                        onClick={() => setImages((previous) => previous.filter((item) => item.id !== image.id))}
                      >
                        ✕
                      </button>
                      <figcaption className="absolute inset-x-0 bottom-0 bg-black/45 px-2 py-1 text-[10px] font-semibold text-white">
                        {formatBytes(image.bytes)} · {image.width}×{image.height}
                      </figcaption>
                    </figure>
                  ))}

                  {images.length < MAX_IMAGES ? (
                    <button
                      type="button"
                      className="flex h-32 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[var(--line-strong)] text-[12px] font-bold text-[var(--ink-soft)] hover:bg-[var(--card-2)] sm:h-36"
                      onClick={() => galleryRef.current?.click()}
                    >
                      <span className="text-xl" aria-hidden>
                        ＋
                      </span>
                      사진 더 추가
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-[var(--ink-faint)]">
                    {images.length}장 · 원본 {formatBytes(totalOriginal)} → 전송 {formatBytes(totalCompressed)}
                    {preparing ? " · 사진 준비 중…" : ""}
                  </p>
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-sm btn-ghost" onClick={resetAll}>
                      비우기
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={extracting || preparing}
                      onClick={() => void handleExtract()}
                    >
                      {extracting ? (
                        <>
                          <span className="spinner" /> 사진 읽는 중…
                        </>
                      ) : (
                        <>✨ AI로 단어 뽑기</>
                      )}
                    </button>
                  </div>
                </div>

                {extracting ? (
                  <div className="rounded-xl bg-[var(--accent-soft)] p-3">
                    <div className="flex items-center justify-between text-[11.5px] font-bold text-[var(--accent-ink)]">
                      <span>
                        사진 {Math.min(batch.done + 1, batch.total)} / {batch.total} 묶음 읽는 중
                      </span>
                      <span>잠시만요</span>
                    </div>
                    <div className="progress mt-2">
                      <span
                        style={{
                          width: `${batch.total === 0 ? 8 : Math.round((batch.done / batch.total) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-[var(--accent-ink)]/80">
                      화면을 닫지 마세요. 사진 한 장에 5~15초쯤 걸려요.
                    </p>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          <div className="card-soft flex items-start gap-3 p-3.5 text-[12px] leading-relaxed text-[var(--ink-soft)]">
            <span aria-hidden>💡</span>
            <p>
              글자가 잘 보이게 <b className="text-[var(--ink)]">위에서 수평으로, 그림자 없이</b> 찍으면 인식률이
              좋아요. 손글씨도 읽지만, 흐리면 결과가 달라질 수 있어요. 잘못 읽은 단어는 다음 화면에서 고칠 수
              있어요.
            </p>
          </div>
        </>
      ) : (
        <>
          {/* 추출 결과 안내 */}
          {summary.demo ? (
            <div className="card border-[var(--line-strong)] bg-[var(--accent-soft)] p-4">
              <p className="text-sm font-extrabold text-[var(--accent-ink)]">🧪 데모 모드로 체험 중이에요</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--accent-ink)]/85">
                {summary.notice ??
                  "GEMINI_API_KEY가 없어 예시 단어를 보여 드려요. 키를 넣으면 올린 사진에서 진짜 단어를 뽑아요."}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setShowGuide(true)}>
                  🔑 API 키 넣는 방법
                </button>
                <a
                  className="btn btn-sm btn-ghost"
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google AI Studio 열기 ↗
                </a>
              </div>
            </div>
          ) : (
            <div className="card flex flex-wrap items-center justify-between gap-2 border-[var(--green)] bg-[var(--green-soft)] p-3.5">
              <p className="text-[13px] font-bold text-[var(--green)]">
                ✅ 사진에서 단어 {summary.count}개를 찾았어요. 잘못 읽은 건 고쳐 주세요.
              </p>
              <span className="badge">{summary.model}</span>
            </div>
          )}

          {/* 저장 위치: 새 단어장 vs 기존 단어장에 추가 */}
          <section className="card space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={`btn btn-sm ${saveMode === "new" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setSaveMode("new")}
              >
                ✨ 새 단어장 만들기
              </button>
              {decks.length > 0 ? (
                <button
                  type="button"
                  className={`btn btn-sm ${saveMode === "append" ? "btn-primary" : "btn-ghost"}`}
                  onClick={() => {
                    setSaveMode("append");
                    if (!targetDeckId && decks[0]) setTargetDeckId(decks[0].id);
                  }}
                >
                  ➕ 기존 단어장에 추가
                </button>
              ) : null}
            </div>

            {saveMode === "new" ? (
              <div>
                <label htmlFor="deck-name" className="text-xs font-extrabold text-[var(--ink-soft)]">
                  새 단어장 이름
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="deck-name"
                    className="input"
                    value={deckName}
                    maxLength={40}
                    placeholder="예: 학원 프린트 5과"
                    onChange={(event) => setDeckName(event.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="target-deck" className="text-xs font-extrabold text-[var(--ink-soft)]">
                  추가할 기존 단어장 (중복 단어는 자동으로 빼고 추가돼요)
                </label>
                <select
                  id="target-deck"
                  className="input mt-1.5"
                  value={targetDeckId || decks[0]?.id || ""}
                  onChange={(event) => setTargetDeckId(event.target.value)}
                >
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.emoji} {d.name} ({d.count}개)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>

          {/* 올린 사진 확인 */}
          <details className="card p-3">
            <summary className="cursor-pointer text-[12px] font-extrabold text-[var(--ink-soft)]">
              📷 올린 사진 {images.length}장 보기
            </summary>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {images.map((image) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={image.id}
                  src={image.previewUrl}
                  alt={image.name}
                  className="h-20 w-full rounded-lg border border-[var(--line)] bg-white object-contain"
                />
              ))}
            </div>
          </details>

          {/* 단어 수정 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">
                단어 확인 <span className="text-[var(--ink-faint)]">({rows.length}개)</span>
              </h2>
              <button type="button" className="btn btn-sm btn-ghost" onClick={addRow}>
                ＋ 단어 추가
              </button>
            </div>

            <div className="space-y-2">
              {rows.map((row, index) => (
                <div key={row.key} className="card p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-[var(--ink-faint)]">#{index + 1}</span>
                    <button
                      type="button"
                      className="icon-btn !h-7 !w-7 !text-[var(--red)]"
                      aria-label={`${row.japanese || "새 단어"} 삭제`}
                      onClick={() => removeRow(row.key)}
                    >
                      ✕
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      className="input"
                      aria-label="일본어"
                      placeholder="일본어 (예: 約束)"
                      value={row.japanese}
                      onChange={(event) => updateRow(row.key, { japanese: event.target.value })}
                    />
                    <input
                      className="input"
                      aria-label="한국어 발음"
                      placeholder="한국어 발음 (예: 사가스)"
                      value={row.reading}
                      onChange={(event) => updateRow(row.key, { reading: event.target.value })}
                    />
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_8.5rem]">
                    <input
                      className="input"
                      aria-label="뜻"
                      placeholder="뜻 (예: 약속)"
                      value={row.meaning}
                      onChange={(event) => updateRow(row.key, { meaning: event.target.value })}
                    />
                    <select
                      className="select"
                      aria-label="분류"
                      value={row.category}
                      onChange={(event) => updateRow(row.key, { category: event.target.value })}
                    >
                      {CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    className="input mt-2"
                    aria-label="메모"
                    placeholder="메모 (예: 約束を守る = 약속을 지키다)"
                    value={row.memo}
                    onChange={(event) => updateRow(row.key, { memo: event.target.value })}
                  />
                </div>
              ))}
            </div>
          </section>

          <div className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line-strong)] bg-[var(--card)] p-2.5 shadow-[0_16px_34px_-20px_rgba(0,0,0,0.45)]">
            <div className="flex gap-2">
              <button type="button" className="btn btn-sm btn-ghost" onClick={resetAll}>
                ← 사진 다시 고르기
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={addRow}>
                ＋ 단어
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[var(--ink-faint)]">
                {rows.filter((row) => row.japanese.trim() && row.meaning.trim()).length}개 저장
              </span>
              <button type="button" className="btn btn-primary" onClick={handleSave}>
                {saveMode === "append" ? "➕ 기존 단어장에 추가" : "📒 단어장에 저장"}
              </button>
            </div>
          </div>
        </>
      )}

      {showGuide ? (
        <Modal
          title="사진 인식 켜는 방법 (1분)"
          subtitle="사이트 주인만 하면 되는 한 번의 설정이에요."
          onClose={() => setShowGuide(false)}
          wide
          footer={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowGuide(false)}>
              알겠어요
            </button>
          }
        >
          <ol className="space-y-3 text-[13px] leading-relaxed">
            <li>
              <b>1.</b>{" "}
              <a
                className="font-bold underline decoration-[var(--accent-2)] underline-offset-4"
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
              >
                Google AI Studio
              </a>
              에 구글 계정으로 로그인하고 <b>Create API key</b>를 누릅니다. (무료)
            </li>
            <li>
              <b>2.</b> 만들어진 키(<code className="rounded bg-[var(--paper-2)] px-1">AIza…</code>)를
              복사합니다.
            </li>
            <li>
              <b>3.</b> Vercel 프로젝트 → <b>Settings → Environment Variables</b>에서 이름{" "}
              <code className="rounded bg-[var(--paper-2)] px-1">GEMINI_API_KEY</code>, 값에 붙여 넣고 저장합니다.
            </li>
            <li>
              <b>4.</b> <b>Deployments → Redeploy</b>를 한 번 누르면 끝! 이제 사진에서 진짜 단어를 읽어요.
            </li>
          </ol>
          <p className="mt-3 rounded-xl bg-[var(--paper-2)] p-3 text-[12px] text-[var(--ink-soft)]">
            내 PC에서만 테스트할 땐 프로젝트 폴더의 <code>.env.local</code> 파일에{" "}
            <code>GEMINI_API_KEY=복사한키</code>를 넣고 <code>npm run dev</code>를 다시 켜면 됩니다.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
