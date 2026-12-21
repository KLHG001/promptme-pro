"use client";

import { resolveHubOrigin, resolveNquizzyOrigin, resolvePromptMeOrigin } from "@/lib/supabase/client";

interface FooterProps {
  onOpenEnvelope: () => void;
}

export function Footer({ onOpenEnvelope }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-ink/10 bg-paper/70 px-4 py-8 text-center">
      <div className="mx-auto max-w-4xl space-y-3">
        <p className="font-serif text-sm font-medium text-ink sm:text-base">
          Built by ADHD · Made for Everyone · Discovery Before Diagnosis
        </p>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-ink-soft">
          <a
            href={resolveHubOrigin()}
            className="font-medium underline decoration-ink/25 underline-offset-4 hover:text-ink"
          >
            ← Vault
          </a>
          <span aria-hidden="true" className="opacity-40">·</span>
          <a
            href={resolvePromptMeOrigin()}
            className="font-medium underline decoration-ink/25 underline-offset-4 hover:text-ink"
          >
            PromptMe.ai
          </a>
          <span aria-hidden="true" className="opacity-40">·</span>
          <a
            href={`${resolveNquizzyOrigin()}/assessment`}
            className="font-medium underline decoration-ink/25 underline-offset-4 hover:text-ink"
          >
            Nquizzy SDA Assessments
          </a>
          <span aria-hidden="true" className="opacity-40">·</span>
          <button
            type="button"
            onClick={onOpenEnvelope}
            className="font-medium text-cranberry underline decoration-cranberry/40 underline-offset-4 hover:text-cranberry-deep"
          >
            The 1975 Sealed Envelope Story
          </button>
        </div>

        <p className="text-[11px] text-ink-soft/75">
          PromptMe Professional (Track 3) · Operated by 3F Strategies LLC · MasterVault Single Sign-On
        </p>
      </div>
    </footer>
  );
}
