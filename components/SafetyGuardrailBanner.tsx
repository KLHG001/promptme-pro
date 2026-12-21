"use client";

import { AlertTriangle, PhoneCall } from "lucide-react";
import { URGENT_SAFETY_GUARDRAIL } from "@/lib/urgentPledge";

interface SafetyGuardrailBannerProps {
  compact?: boolean;
}

export function SafetyGuardrailBanner({ compact = false }: SafetyGuardrailBannerProps) {
  return (
    <div
      className={`rounded-2xl border border-amber-300/80 bg-amber-50/90 text-amber-950 ${
        compact ? "p-3.5 text-xs" : "p-4 text-sm"
      }`}
      role="note"
      aria-label="Emergency Safety Guardrail"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="space-y-1.5">
          <p className="font-semibold text-amber-950">{URGENT_SAFETY_GUARDRAIL.headline}</p>
          <p className="leading-relaxed text-amber-900/90">{URGENT_SAFETY_GUARDRAIL.body}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href="tel:988"
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-900 px-3 py-1 text-xs font-semibold text-white transition hover:bg-amber-800"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Call or Text 988
            </a>
            <a
              href="tel:911"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-900/25 bg-white px-3 py-1 text-xs font-semibold text-amber-950 transition hover:bg-amber-100"
            >
              Emergency: 911
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
