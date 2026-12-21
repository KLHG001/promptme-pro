import { createBrowserClient } from "@supabase/ssr";

export const DEFAULT_HUB_ORIGIN = "https://www.promptmevault.com";
export const DEFAULT_PROMPTME_ORIGIN = "https://promptme.ai";
export const DEFAULT_NQUIZZY_ORIGIN = "https://nquizzy.com";
export const DEFAULT_LRM_ORIGIN = "https://lrmvault.com";

export function resolveHubOrigin(): string {
  const configured =
    process.env.NEXT_PUBLIC_VAULT_HUB_URL?.trim() ||
    process.env.NEXT_PUBLIC_HUB_ORIGIN?.trim();
  return (configured || DEFAULT_HUB_ORIGIN).replace(/\/+$/, "");
}

export function resolvePromptMeOrigin(): string {
  return (process.env.NEXT_PUBLIC_PROMPTME_ORIGIN?.trim() || DEFAULT_PROMPTME_ORIGIN).replace(/\/+$/, "");
}

export function resolveNquizzyOrigin(): string {
  return (process.env.NEXT_PUBLIC_NQUIZZY_ORIGIN?.trim() || DEFAULT_NQUIZZY_ORIGIN).replace(/\/+$/, "");
}

export function resolveLrmOrigin(): string {
  return (process.env.NEXT_PUBLIC_LRM_ORIGIN?.trim() || DEFAULT_LRM_ORIGIN).replace(/\/+$/, "");
}

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  return createBrowserClient(url, key);
}
