"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient, resolveHubOrigin, resolvePromptMeOrigin } from "@/lib/supabase/client";

function safeNextPath(raw: string | null): string {
  const t = (raw ?? "").trim();
  if (!t || !t.startsWith("/") || t.startsWith("//") || t.includes("\\")) return "/workspace";
  return t;
}

function HandoffInner() {
  const router = useRouter();
  const started = useRef(false);
  const [status, setStatus] = useState("Signing you in with PromptMe MasterVault…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const sp = new URLSearchParams(window.location.search);
    const token = sp.get("token")?.trim() ?? "";
    let tokenHash = sp.get("token_hash")?.trim() ?? "";
    const next = safeNextPath(sp.get("next"));

    window.history.replaceState({}, "", "/auth/handoff");

    if (!token && !tokenHash) {
      setError("Missing MasterVault handoff token.");
      return;
    }

    (async () => {
      if (!tokenHash) {
        const res = await fetch(`${resolveHubOrigin()}/api/ecosystem-handoff/redeem`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          tokenHash?: string;
          error?: string;
        } | null;
        if (!res.ok || !data?.ok || !data.tokenHash) {
          throw new Error(data?.error || "Could not redeem MasterVault handoff link.");
        }
        tokenHash = data.tokenHash;
      }

      setStatus("Opening PromptMe Professional…");
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: "magiclink",
      });
      if (otpErr) throw otpErr;

      router.replace(next);
    })().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not complete MasterVault sign-in.");
    });
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="pro-card w-full max-w-md p-7 text-center">
        <p className="font-serif text-2xl font-medium text-ink">
          PromptMe<span className="text-cranberry">.</span> Professional
        </p>
        {!error ? (
          <p className="mt-3 text-sm text-ink-soft">{status}</p>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-cranberry">{error}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/auth"
                className="inline-flex min-h-[42px] items-center rounded-full bg-cranberry px-5 py-2 text-xs font-semibold text-white"
              >
                Sign in manually
              </Link>
              <a
                href={resolveHubOrigin()}
                className="inline-flex min-h-[42px] items-center rounded-full border border-ink/15 bg-paper px-4 py-2 text-xs font-medium text-ink"
              >
                ← Vault
              </a>
              <a
                href={resolvePromptMeOrigin()}
                className="inline-flex min-h-[42px] items-center rounded-full border border-ink/15 bg-paper px-4 py-2 text-xs font-medium text-ink"
              >
                PromptMe.ai
              </a>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function AuthHandoffPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Preparing Vault session…</div>}>
      <HandoffInner />
    </Suspense>
  );
}
