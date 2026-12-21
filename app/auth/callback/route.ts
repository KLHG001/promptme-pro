import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

function safeNext(raw: string | null): string {
  const t = (raw ?? "").trim();
  if (!t || !t.startsWith("/") || t.startsWith("//") || t.includes("\\")) return "/workspace";
  return t;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));

  if (code) {
    try {
      const supabase = await createServerSupabase();
      await supabase.auth.exchangeCodeForSession(code);
    } catch {
      return NextResponse.redirect(`${url.origin}/auth?error=oauth_exchange`);
    }
  }

  return NextResponse.redirect(`${url.origin}${next}`);
}
