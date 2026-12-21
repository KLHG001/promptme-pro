"use client";

import Link from "next/link";
import { Briefcase, Mail, Search, ShieldCheck, UserCircle2 } from "lucide-react";
import { resolveHubOrigin, resolvePromptMeOrigin } from "@/lib/supabase/client";

interface TopNavProps {
  activeView: "seeker" | "workspace" | "auth";
  userEmail?: string | null;
  onOpenEnvelope: () => void;
}

export function TopNav({ activeView, userEmail, onOpenEnvelope }: TopNavProps) {
  const vaultOrigin = resolveHubOrigin();
  const promptMeOrigin = resolvePromptMeOrigin();

  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Link href="/" className="flex items-baseline gap-1.5">
            <span className="font-serif text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              PromptMe<span className="text-cranberry">.</span>
            </span>
            <span className="rounded-full bg-cranberry/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-cranberry">
              Professional
            </span>
          </Link>
        </div>

        {/* Seeker vs Practitioner Workspace Switcher */}
        <nav
          aria-label="PromptMe Professional views"
          className="order-3 flex w-full items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-paper p-1 sm:order-2 sm:w-auto"
        >
          <Link
            href="/"
            className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:flex-initial sm:text-sm ${
              activeView === "seeker"
                ? "bg-ink text-cream shadow-sm"
                : "text-ink-soft hover:bg-warm-mid/50"
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            Find My Match
          </Link>
          <Link
            href="/workspace"
            className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:flex-initial sm:text-sm ${
              activeView === "workspace"
                ? "bg-cranberry text-white shadow-sm"
                : "text-ink-soft hover:bg-warm-mid/50"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Pro &amp; L.E.E. Workspace
          </Link>
        </nav>

        {/* Ecosystem Navigation & Sign In */}
        <div className="order-2 flex items-center gap-2 sm:order-3 sm:gap-3">
          <button
            type="button"
            onClick={onOpenEnvelope}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-ink/15 bg-paper px-3 py-1 text-xs font-medium text-ink-soft transition hover:bg-warm-mid"
            title="Read The 1975 Sealed Envelope Story"
          >
            <Mail className="h-3.5 w-3.5 text-cranberry" />
            <span className="hidden md:inline">1975 Story</span>
          </button>

          <a
            href={vaultOrigin}
            className="text-xs font-medium text-ink-soft underline decoration-ink/25 underline-offset-4 transition hover:text-ink whitespace-nowrap"
          >
            ← Vault
          </a>
          <a
            href={promptMeOrigin}
            className="hidden text-xs font-medium text-ink-soft underline decoration-ink/25 underline-offset-4 transition hover:text-ink whitespace-nowrap sm:inline"
          >
            PromptMe.ai
          </a>

          {userEmail ? (
            <Link
              href="/auth"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              <span className="max-w-[110px] truncate">{userEmail.split("@")[0]}</span>
            </Link>
          ) : (
            <Link
              href="/auth"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-paper px-3.5 py-1 text-xs font-semibold text-ink shadow-sm ring-1 ring-ink/15 transition hover:bg-warm-mid whitespace-nowrap"
            >
              <UserCircle2 className="h-3.5 w-3.5 text-cranberry" />
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
