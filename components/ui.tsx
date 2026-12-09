"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const modalNode = (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`card pop-in w-full ${wide ? "max-w-2xl" : "max-w-md"} max-h-[88dvh] overflow-y-auto p-5 sm:p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
            {subtitle ? <p className="mt-1 text-xs text-[var(--ink-soft)]">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div>{children}</div>
        {footer ? <div className="mt-5 flex justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );

  if (!mounted) return null;
  return createPortal(modalNode, document.body);
}

export type ToastTone = "ok" | "warn" | "error";

export function Toast({ text, tone }: { text: string; tone: ToastTone }) {
  const toneClass =
    tone === "error"
      ? "border-[var(--red)] text-[var(--red)]"
      : tone === "warn"
        ? "border-[var(--line-strong)] text-[var(--ink)]"
        : "border-[var(--green)] text-[var(--green)]";
  const icon = tone === "error" ? "⚠️" : tone === "warn" ? "📌" : "✅";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(6.2rem,calc(env(safe-area-inset-bottom)+5.6rem))] z-[70] flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className={`pop-in flex max-w-md items-center gap-2 rounded-2xl border bg-[var(--card)] px-4 py-2.5 text-sm font-semibold shadow-[0_18px_40px_-20px_rgba(0,0,0,0.5)] ${toneClass}`}
      >
        <span aria-hidden>{icon}</span>
        <span className="text-[var(--ink)]">{text}</span>
      </div>
    </div>
  );
}

export function SpeakerButton({
  text,
  className = "",
  label = "일본어 듣기",
}: {
  text: string;
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={`icon-btn shrink-0 ${className}`}
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.stopPropagation();
        speakJapanese(text);
      }}
    >
      <span aria-hidden>🔊</span>
    </button>
  );
}

export function speakJapanese(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = text.replace(/[～~]/g, "").trim();
  if (!clean) return;
  try {
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "ja-JP";
    utterance.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  } catch {
    // 음성 합성을 지원하지 않는 브라우저는 조용히 넘어간다.
  }
}

export function SectionTitle({
  eyebrow,
  children,
  action,
}: {
  eyebrow?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        {eyebrow ? (
          <p className="text-[11px] font-extrabold tracking-[0.18em] text-[var(--ink-faint)] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">{children}</h2>
      </div>
      {action}
    </div>
  );
}
