"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { TopNav } from "@/components/TopNav";
import { Footer } from "@/components/Footer";
import { EnvelopeStoryModal } from "@/components/EnvelopeStoryModal";

interface AppShellProps {
  activeView: "seeker" | "workspace" | "auth";
  children: ReactNode;
}

export function AppShell({ activeView, children }: AppShellProps) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);

  useEffect(() => {
    try {
      const sb = createClient();
      sb.auth.getUser().then(({ data }) => {
        setUserEmail(data.user?.email ?? null);
      });
    } catch {
      /* ignore missing env during static build */
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav
        activeView={activeView}
        userEmail={userEmail}
        onOpenEnvelope={() => setEnvelopeOpen(true)}
      />
      <div className="flex-1">{children}</div>
      <Footer onOpenEnvelope={() => setEnvelopeOpen(true)} />
      <EnvelopeStoryModal open={envelopeOpen} onClose={() => setEnvelopeOpen(false)} />
    </div>
  );
}
