"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_STYLES,
  MOOD_MODES,
  NEURO_DOMAINS,
  PACE_OPTIONS_BY_MODE,
  type CommunicationChannel,
  type CommunicationStyleId,
  type NeuroDomainId,
  type PractitionerRoleKind,
} from "@/lib/mirroredIntake";
import type { PractitionerProfile } from "@/lib/matching";

interface MirroredIntakeWizardProps {
  profile: PractitionerProfile;
  onSave: (updated: PractitionerProfile) => Promise<void> | void;
}

const TOTAL_STEPS = 4;

export function MirroredIntakeWizard({ profile, onSave }: MirroredIntakeWizardProps) {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<PractitionerProfile>(profile);
  const [saving, setSaving] = useState(false);

  const toggleStyle = (id: CommunicationStyleId) => {
    const exists = draft.communicationStyles.includes(id);
    const next = exists
      ? draft.communicationStyles.filter((s) => s !== id)
      : [...draft.communicationStyles, id];
    setDraft({ ...draft, communicationStyles: next.length ? next : [id] });
  };

  const toggleChannel = (ch: CommunicationChannel) => {
    const exists = draft.communicationChannels.includes(ch);
    const next = exists
      ? draft.communicationChannels.filter((c) => c !== ch)
      : [...draft.communicationChannels, ch];
    setDraft({ ...draft, communicationChannels: next.length ? next : [ch] });
  };

  const setDomainDepth = (id: NeuroDomainId, depth: number) => {
    setDraft({
      ...draft,
      neuroFamiliarity: { ...draft.neuroFamiliarity, [id]: depth },
    });
  };

  const toggleLivedDomain = (id: NeuroDomainId) => {
    const exists = draft.livedDomains.includes(id);
    const next = exists
      ? draft.livedDomains.filter((d) => d !== id)
      : [...draft.livedDomains, id];
    setDraft({ ...draft, livedDomains: next });
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await onSave({
        ...draft,
        credential: { ...draft.credential, pathway: draft.roleKind },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pro-card p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-cranberry">
            Mirrored Nquizzy Onboarding · Step {step} of {TOTAL_STEPS}
          </p>
          <h2 className="mt-1 font-serif text-xl font-medium text-ink sm:text-2xl">
            {step === 1 && "1. Your Role, Name & Practical Focus"}
            {step === 2 && "2. Energy & Pacing Match (Love / Here / Live)"}
            {step === 3 && "3. Communication Style & Channels"}
            {step === 4 && "4. Mirrored Nquizzy Neurodivergent Familiarity"}
          </h2>
        </div>

        <div className="flex gap-1.5">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setStep(n)}
              aria-label={`Go to step ${n}`}
              className={`h-2.5 w-8 rounded-full transition ${
                n === step ? "bg-cranberry" : n < step ? "bg-sage" : "bg-ink/15"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Step 1: Role & Basics */}
      {step === 1 && (
        <div className="mt-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Choose Your Track 3 Pathway
            </label>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    id: "licensed" as PractitionerRoleKind,
                    title: "Licensed Clinical Pro",
                    desc: "Therapist, Doctor, LCSW, LPC, LMFT, PsyD, MD (NPI + State License)",
                  },
                  {
                    id: "coach" as PractitionerRoleKind,
                    title: "Verified ADHD Coach",
                    desc: "ICF, ADDCA, PAAC, or certified executive function coach (non-clinical)",
                  },
                  {
                    id: "lee" as PractitionerRoleKind,
                    title: "Certified L.E.E.",
                    desc: "3F Strategies / FreeWay thru LeeWay Founding Lived Experience Expert (non-clinical)",
                  },
                ] as const
              ).map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, roleKind: role.id })}
                  className={`rounded-2xl border p-4 text-left transition ${
                    draft.roleKind === role.id
                      ? "border-cranberry bg-cranberry/5 ring-1 ring-cranberry"
                      : "border-ink/10 bg-cream hover:bg-warm-mid/50"
                  }`}
                >
                  <p className="font-serif text-base font-medium text-ink">{role.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{role.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Public Display Name
              </label>
              <input
                type="text"
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                placeholder="e.g. Jordan Rivera, LCSW — or — Kevin Hall, Founding L.E.E."
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Plain-English Headline
              </label>
              <input
                type="text"
                value={draft.headline}
                onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                placeholder="e.g. Late-Discovery ADHD & Rejection Sensitivity Guide"
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                City &amp; State
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={draft.locationCity}
                  onChange={(e) => setDraft({ ...draft, locationCity: e.target.value })}
                  placeholder="City"
                  className="w-2/3 rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
                />
                <input
                  type="text"
                  maxLength={2}
                  value={draft.locationState}
                  onChange={(e) =>
                    setDraft({ ...draft, locationState: e.target.value.toUpperCase() })
                  }
                  placeholder="TX"
                  className="w-1/3 rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm uppercase outline-none focus:border-cranberry"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Session Rates / Sliding Scale
              </label>
              <input
                type="text"
                value={draft.rateLabel}
                onChange={(e) => setDraft({ ...draft, rateLabel: e.target.value })}
                placeholder="$120 / session · Sliding scale available"
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                {draft.roleKind === "lee"
                  ? "Decade / L.E.E. Seat Badge (Optional)"
                  : "Specialty Focus Tag (Optional)"}
              </label>
              <input
                type="text"
                value={draft.roleKind === "lee" ? draft.seatBadge || "" : draft.specialtyTag || ""}
                onChange={(e) =>
                  setDraft(
                    draft.roleKind === "lee"
                      ? { ...draft, seatBadge: e.target.value }
                      : { ...draft, specialtyTag: e.target.value },
                  )
                }
                placeholder={
                  draft.roleKind === "lee"
                    ? "e.g. 40s Voice or Bridge-Supported L.E.E."
                    : "e.g. Executive Function Coach or Adult ADHD Psychiatry"
                }
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
              How Your Brain Works &amp; Why You Do This Work
            </label>
            <textarea
              rows={3}
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              placeholder="Write like a real person — what makes working with you feel safe and effective?"
              className="mt-1.5 w-full rounded-2xl border border-ink/15 bg-cream p-3.5 text-sm outline-none focus:border-cranberry"
            />
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.remoteAvailable}
                onChange={(e) => setDraft({ ...draft, remoteAvailable: e.target.checked })}
                className="h-4 w-4 accent-cranberry"
              />
              Remote Sessions Ready
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.slidingScale}
                onChange={(e) => setDraft({ ...draft, slidingScale: e.target.checked })}
                className="h-4 w-4 accent-cranberry"
              />
              Sliding Scale / Community Access
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.acceptingClients}
                onChange={(e) => setDraft({ ...draft, acceptingClients: e.target.checked })}
                className="h-4 w-4 accent-cranberry"
              />
              Accepting New Matches
            </label>
          </div>
        </div>
      )}

      {/* Step 2: Love / Here / Live Energy & Pacing */}
      {step === 2 && (
        <div className="mt-5 space-y-5">
          <p className="text-sm text-ink-soft">
            Members check in on PromptMe with a 1–10 mood state. Define how you adapt your session
            pace across all three nervous-system rooms:
          </p>

          {MOOD_MODES.map((m) => {
            const val =
              m.id === "love"
                ? draft.lovePacing
                : m.id === "here"
                  ? draft.herePacing
                  : draft.livePacing;
            const setVal = (next: string) =>
              setDraft((prev) =>
                m.id === "love"
                  ? { ...prev, lovePacing: next }
                  : m.id === "here"
                    ? { ...prev, herePacing: next }
                    : { ...prev, livePacing: next },
              );

            return (
              <div key={m.id} className="rounded-2xl border border-ink/10 bg-cream p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-serif text-base font-medium text-ink">
                    {m.label} ({m.range})
                  </span>
                  <span className="text-xs text-ink-soft">{m.summary}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {PACE_OPTIONS_BY_MODE[m.id].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVal(preset)}
                      className={`rounded-full border px-3 py-1 text-left text-xs transition ${
                        val === preset
                          ? "border-cranberry bg-cranberry/10 font-semibold text-cranberry"
                          : "border-ink/10 bg-paper text-ink-soft hover:bg-warm-mid/50"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  className="mt-2.5 w-full rounded-xl border border-ink/15 bg-paper px-3 py-2 text-xs text-ink outline-none focus:border-cranberry"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Step 3: Communication Style */}
      {step === 3 && (
        <div className="mt-5 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Communication Style (Select 1 or more)
            </p>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
              {COMMUNICATION_STYLES.map((style) => {
                const active = draft.communicationStyles.includes(style.id);
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => toggleStyle(style.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-ink bg-ink text-cream shadow-sm"
                        : "border-ink/10 bg-cream text-ink hover:bg-warm-mid/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-base font-medium">{style.label}</span>
                      {active && <Check className="h-4 w-4" />}
                    </div>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed ${
                        active ? "text-cream/80" : "text-ink-soft"
                      }`}
                    >
                      {style.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              Channels You Offer (Mirrors Nquizzy &ldquo;How do you prefer to communicate?&rdquo;)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {COMMUNICATION_CHANNELS.map((ch) => {
                const active = draft.communicationChannels.includes(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => toggleChannel(ch)}
                    className={`min-h-[42px] rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-teal bg-teal text-white"
                        : "border-ink/15 bg-cream text-ink-soft"
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-ink/10 bg-cream p-4">
            <input
              type="checkbox"
              checked={draft.zeroJargonPledge}
              onChange={(e) => setDraft({ ...draft, zeroJargonPledge: e.target.checked })}
              className="mt-1 h-4 w-4 accent-cranberry"
            />
            <div>
              <p className="text-sm font-semibold text-ink">Zero Clinical Jargon Pledge</p>
              <p className="text-xs text-ink-soft">
                I commit to translating concepts into plain, human English—no intimidating DSM walls
                during Discovery Before Diagnosis conversations.
              </p>
            </div>
          </label>
        </div>
      )}

      {/* Step 4: Mirrored Nquizzy Neuro Familiarity */}
      {step === 4 && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-ink-soft">
            Rate your familiarity (1–5) across Nquizzy&apos;s exact Self-Discovery domains and check
            where you carry personal lived experience:
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            {NEURO_DOMAINS.map((dom) => {
              const depth = Number(draft.neuroFamiliarity[dom.id] ?? 0);
              const isLived = draft.livedDomains.includes(dom.id);
              return (
                <div
                  key={dom.id}
                  className="rounded-2xl border border-ink/10 bg-cream p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">
                        {dom.emoji} {dom.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-soft">
                        {dom.practitionerMirrorPrompt}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setDomainDepth(dom.id, n)}
                          className={`h-7 w-7 rounded-full border text-[11px] font-semibold transition ${
                            depth >= n
                              ? "border-cranberry bg-cranberry text-white"
                              : "border-ink/15 bg-paper text-ink-soft"
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={isLived}
                        onChange={() => toggleLivedDomain(dom.id)}
                        className="h-3.5 w-3.5 accent-teal"
                      />
                      Lived Experience
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-5">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-ink/15 bg-cream px-4 py-2 text-xs font-semibold text-ink disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        {step < TOTAL_STEPS ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-6 py-2 text-xs font-semibold text-cream transition hover:bg-ink-soft"
          >
            Next Step
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={handleFinish}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-cranberry px-6 py-2 text-sm font-semibold text-white shadow transition hover:bg-cranberry-deep disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {saving ? "Saving to MasterVault…" : "Save Mirrored Intake (+100 Yield)"}
          </button>
        )}
      </div>
    </div>
  );
}
