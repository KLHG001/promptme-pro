"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { createClient, resolveHubOrigin, resolvePromptMeOrigin } from "@/lib/supabase/client";
import { AppShell } from "@/components/AppShell";

function safeNext(raw: string | null): string {
  const t = (raw ?? "").trim();
  if (!t || !t.startsWith("/") || t.startsWith("//") || t.includes("\\")) return "/workspace";
  return t;
}

function AuthInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextPath = safeNext(sp.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const hubOrigin = resolveHubOrigin();
  const returnUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${nextPath}`
      : nextPath;

  useEffect(() => {
    try {
      const sb = createClient();
      sb.auth.getUser().then(({ data }) => {
        setSignedInEmail(data.user?.email ?? null);
      });
    } catch {
      /* ignore */
    }
  }, []);

  const handleGoogle = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const sb = createClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error) setStatus(error.message);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not start Google sign-in.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const sb = createClient();
      const { error } = await sb.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setStatus(error.message);
      } else {
        router.replace(nextPath);
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      const sb = createClient();
      await sb.auth.signOut({ scope: "local" });
      setSignedInEmail(null);
      setStatus("Signed out cleanly.");
    } catch {
      /* ignore */
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="pro-card p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-cranberry">
          MasterVault Single Sign-On
        </p>
        <h1 className="mt-1 font-serif text-2xl font-medium text-ink">
          Sign in to PromptMe Professional
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          One account connects Nquizzy Self-Discovery, LRM Contacts, Reflexsion Mileage, and your
          Track 3 Workspace.
        </p>

        {signedInEmail ? (
          <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <ShieldCheck className="h-5 w-5 text-emerald-700" />
              Signed in as {signedInEmail}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => router.push(nextPath)}
                className="min-h-[42px] flex-1 rounded-full bg-cranberry px-4 py-2 text-xs font-semibold text-white"
              >
                Continue to Workspace
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-full border border-ink/15 bg-paper px-4 py-2 text-xs font-medium text-ink"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <a
              href={`${hubOrigin}/auth/login?from=promptme-pro&returnTo=${encodeURIComponent(returnUrl)}`}
              className="flex min-h-[48px] w-full items-center justify-center rounded-full bg-cranberry px-5 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-cranberry-deep"
            >
              Continue via PromptMe Vault SSO →
            </a>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-ink/15 bg-paper px-5 py-2 text-sm font-semibold text-ink transition hover:bg-warm-mid/50"
            >
              Continue with Google
            </button>

            <div className="relative py-2 text-center text-xs text-ink-soft">
              <span className="bg-paper px-2">or sign in with email</span>
            </div>

            <form onSubmit={handlePasswordSignIn} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
              />
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] w-full rounded-full bg-ink px-5 py-2 text-sm font-semibold text-cream transition hover:bg-ink-soft disabled:opacity-50"
              >
                {loading ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>
        )}

        {status && (
          <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-cranberry">{status}</p>
        )}

        <div className="mt-6 flex items-center justify-center gap-4 border-t border-ink/10 pt-4 text-xs text-ink-soft">
          <a href={hubOrigin} className="underline underline-offset-4 hover:text-ink">
            ← Vault
          </a>
          <span>·</span>
          <a href={resolvePromptMeOrigin()} className="underline underline-offset-4 hover:text-ink">
            PromptMe.ai
          </a>
        </div>
      </div>
    </main>
  );
}

export default function AuthPage() {
  return (
    <AppShell activeView="auth">
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading sign-in…</div>}>
        <AuthInner />
      </Suspense>
    </AppShell>
  );
}
