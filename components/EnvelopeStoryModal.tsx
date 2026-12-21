"use client";

import { useEffect, useState } from "react";
import { MailOpen, X } from "lucide-react";

interface EnvelopeStoryModalProps {
  open: boolean;
  onClose: () => void;
}

export function EnvelopeStoryModal({ open, onClose }: EnvelopeStoryModalProps) {
  const [unsealed, setUnsealed] = useState(false);

  useEffect(() => {
    if (!open) {
      setUnsealed(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-envelope-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-ink/10 bg-cream p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Seal the envelope"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 bg-paper text-ink-soft transition hover:bg-warm-mid"
        >
          <X className="h-5 w-5" />
        </button>

        {!unsealed ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-5 flex h-24 w-36 flex-col items-center justify-center rounded-2xl border border-ink/15 bg-gradient-to-b from-[#efe3cf] to-[#e6d6bc] shadow-inner">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cranberry text-xs font-semibold text-white shadow">
                1975
              </div>
              <span className="mt-2 text-[11px] font-medium uppercase tracking-widest text-ink-soft">
                open me
              </span>
            </div>

            <h2
              id="pro-envelope-title"
              className="font-serif text-2xl font-medium text-ink sm:text-3xl"
            >
              The Envelope That Waited <span className="italic text-cranberry">50 Years</span>
            </h2>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
              Why PromptMe Professional asks practitioners how their brain works—not just what
              degrees hang on the wall.
            </p>
            <button
              type="button"
              onClick={() => setUnsealed(true)}
              className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-cranberry px-7 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-cranberry-deep"
            >
              <MailOpen className="h-4 w-4" />
              Tap to unseal
            </button>
          </div>
        ) : (
          <div className="pt-2">
            <div className="mb-5 overflow-hidden rounded-2xl border border-ink/10 bg-paper p-2 shadow-sm">
              <img
                src="/blue-letter-1975_revised.png"
                alt="The 1975 psychiatrist letter found inside the sealed envelope"
                className="mx-auto max-h-56 w-full rounded-xl object-contain"
              />
            </div>

            <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">
              The Founder&apos;s Story · L.E.E. (Lived Experience Expert)
            </p>
            <h2
              id="pro-envelope-title"
              className="mt-1 font-serif text-2xl font-medium text-ink"
            >
              Why Discovery Before Diagnosis Matters
            </h2>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-soft">
              <p>
                In 2022, our founder&apos;s mother passed away and left behind an envelope he
                couldn&apos;t bring himself to open. For three years it stayed sealed.
              </p>
              <p>
                In 2025, he finally unsealed it. Inside was a{" "}
                <strong className="text-ink">psychiatrist&apos;s letter from 1975</strong>—written
                when he was six years old—describing ADHD in clinical detail. He lived undiagnosed
                until age 44.
              </p>
              <blockquote className="rounded-2xl border-l-4 border-cranberry bg-paper px-4 py-3 font-serif text-base italic text-ink">
                &ldquo;I built this so no one has to wait 50 years to understand themselves.&rdquo;
              </blockquote>
              <p>
                Track 3 pairs licensed clinicians, ADHD coaches, and{" "}
                <strong className="text-ink">Certified L.E.E.s</strong> by lived communication
                rhythm and brain fit—without clinical coldness.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full border border-ink/10 bg-paper px-3 py-1 text-xs font-medium text-ink-soft">
                Built by ADHD
              </span>
              <span className="rounded-full border border-ink/10 bg-paper px-3 py-1 text-xs font-medium text-ink-soft">
                L.E.E. — Lived Experience Expert
              </span>
              <span className="rounded-full border border-ink/10 bg-paper px-3 py-1 text-xs font-medium text-ink-soft">
                3F Strategies LLC
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4">
              <a
                href="https://nquizzy.com/story"
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-cranberry underline underline-offset-4 hover:text-cranberry-deep"
              >
                Read the full story at nquizzy.com/story →
              </a>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-full border border-ink/15 bg-paper px-5 py-2 text-sm font-medium text-ink transition hover:bg-warm-mid"
              >
                Seal the envelope
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
