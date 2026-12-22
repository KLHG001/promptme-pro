"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  Filter,
  HeartHandshake,
  MapPin,
  MessageSquareText,
  Phone,
  Shield,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_STYLES,
  MOOD_MODES,
  NEURO_DOMAINS,
  moodBandFromScore,
  type CommunicationChannel,
  type CommunicationStyleId,
  type NeuroDomainId,
  type PractitionerRoleKind,
} from "@/lib/mirroredIntake";
import {
  computeBrainFitMatch,
  type MatchBreakdown,
  type MatchRequestItem,
  type PractitionerProfile,
  type SeekerProfile,
} from "@/lib/matching";
import { formatPledgeSummary } from "@/lib/urgentPledge";
import { getTrustBadge } from "@/lib/verification";
import { getTierProgress } from "@/lib/yieldPoints";
import {
  DEFAULT_SEEKER_PROFILE,
  loadDirectoryPractitioners,
  loadLocalSeeker,
  loadVaultUserSnapshot,
  saveLocalSeeker,
  submitConsentMatchRequest,
  type VaultUserSnapshot,
} from "@/lib/proStore";
import { resolveLrmOrigin, resolveNquizzyOrigin } from "@/lib/supabase/client";
import { SafetyGuardrailBanner } from "@/components/SafetyGuardrailBanner";

type RoleFilter = "all" | PractitionerRoleKind;

const FOUR_LANE_TABS: Array<{ id: RoleFilter; label: string; sub: string }> = [
  { id: "all", label: "All Guides & Pros", sub: "Live Urgent + Brain-Fit %" },
  { id: "lee", label: "Certified LEEs (Lived Experience)", sub: "Non-licensed Explorers, Educators & Entrepreneurs" },
  { id: "coach", label: "Coaches", sub: "Non-licensed ADHD, Exec Function & Life" },
  { id: "licensed", label: "Licensed Therapists & Doctors", sub: "State-licensed clinical & medical" },
];

export function SeekerDirectoryView() {
  const [snapshot, setSnapshot] = useState<VaultUserSnapshot | null>(null);
  const [seeker, setSeeker] = useState<SeekerProfile>(DEFAULT_SEEKER_PROFILE);
  const [practitioners, setPractitioners] = useState<PractitionerProfile[]>([]);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [introTarget, setIntroTarget] = useState<{
    pro: PractitionerProfile;
    match: MatchBreakdown;
  } | null>(null);
  const [urgentTarget, setUrgentTarget] = useState<PractitionerProfile | null>(null);

  const [shareMood, setShareMood] = useState(true);
  const [shareSda, setShareSda] = useState(true);
  const [chosenChannel, setChosenChannel] = useState<CommunicationChannel>("Video");
  const [introNote, setIntroNote] = useState("");
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const savedSeeker = loadLocalSeeker();
    setSeeker(savedSeeker);
    Promise.all([loadVaultUserSnapshot(), loadDirectoryPractitioners()]).then(([snap, pros]) => {
      if (!mounted) return;
      setSnapshot(snap);
      setPractitioners(pros);
      if (snap.userId) {
        setSeeker((prev) => {
          const next: SeekerProfile = {
            ...prev,
            alias: snap.displayName || prev.alias,
            moodScore: snap.moodScore,
            mode: snap.mode,
            sdaDomains: snap.sdaDomains,
            sourceLabel: snap.sdaSourceLabel,
          };
          saveLocalSeeker(next);
          return next;
        });
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const updateSeeker = (patch: Partial<SeekerProfile>) => {
    setSeeker((prev) => {
      const next = { ...prev, ...patch };
      if (patch.moodScore !== undefined) {
        next.mode = moodBandFromScore(patch.moodScore);
      }
      saveLocalSeeker(next);
      return next;
    });
  };

  const toggleStyle = (id: CommunicationStyleId) => {
    const exists = seeker.preferredStyles.includes(id);
    const next = exists
      ? seeker.preferredStyles.filter((s) => s !== id)
      : [...seeker.preferredStyles, id];
    updateSeeker({ preferredStyles: next.length ? next : [id] });
  };

  const toggleDomain = (id: NeuroDomainId) => {
    const exists = seeker.sdaDomains.includes(id);
    const next = exists
      ? seeker.sdaDomains.filter((d) => d !== id)
      : [...seeker.sdaDomains, id].slice(0, 5);
    updateSeeker({ sdaDomains: next.length ? next : [id] });
  };

  const ranked = useMemo(() => {
    const now = new Date();
    return practitioners
      .map((pro) => ({
        pro,
        match: computeBrainFitMatch(seeker, pro, now),
        badge: getTrustBadge(pro.verificationStatus, pro.roleKind, pro.credential),
        tier: getTierProgress(pro.yieldPoints),
      }))
      .filter(({ pro, match }) => {
        if (roleFilter !== "all" && pro.roleKind !== roleFilter) return false;
        if (urgentOnly && match.activeUrgentBlock === null) return false;
        return true;
      })
      .sort((a, b) => {
        // Primary: Live Urgent Availability first, then Brain-Fit Match %, then Featured Boost
        const aUrgent = a.match.activeUrgentBlock ? 1 : 0;
        const bUrgent = b.match.activeUrgentBlock ? 1 : 0;
        if (bUrgent !== aUrgent) return bUrgent - aUrgent;
        if (b.match.overallScore !== a.match.overallScore) {
          return b.match.overallScore - a.match.overallScore;
        }
        if (a.pro.featuredBoost !== b.pro.featuredBoost) {
          return a.pro.featuredBoost ? -1 : 1;
        }
        return b.pro.yieldPoints - a.pro.yieldPoints;
      });
  }, [practitioners, seeker, roleFilter, urgentOnly]);

  const activeMoodMeta = MOOD_MODES.find((m) => m.id === seeker.mode) ?? MOOD_MODES[1];

  const handleSendIntro = async () => {
    if (!introTarget) return;
    const domainNames = seeker.sdaDomains.map(
      (id) => NEURO_DOMAINS.find((d) => d.id === id)?.label ?? id,
    );
    const req: MatchRequestItem = {
      id: `req-${Date.now()}`,
      practitionerUserId: introTarget.pro.userId,
      practitionerName: introTarget.pro.displayName,
      memberAlias: seeker.alias || "PromptMe Member",
      consentedMode: shareMood ? seeker.mode : null,
      consentedMoodScore: shareMood ? seeker.moodScore : null,
      consentedSdaHighlights: shareSda ? domainNames : [],
      matchScore: introTarget.match.overallScore,
      matchReasons: introTarget.match.reasons,
      preferredChannel: chosenChannel,
      memberNote: introNote.trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    await submitConsentMatchRequest(req);
    setSentNotice(
      `Consent-scoped intro sent to ${introTarget.pro.displayName} (and logged in your Match Inbox preview).`,
    );
    setIntroNote("");
    setIntroTarget(null);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Hero */}
      <section className="pro-card overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-cranberry/20 bg-cranberry/10 px-3 py-1 text-xs font-semibold text-cranberry">
              <Sparkles className="h-3.5 w-3.5" />
              Track 3 · Unified Guides &amp; Professionals Directory
            </div>
            <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              Find a Certified L.E.E., ADHD Coach, Therapist, or Doctor who fits how your brain works.
            </h1>
            <p className="text-sm leading-relaxed text-ink-soft sm:text-base">
              Non-licensed lived-experience guides, practical coaches, and state-licensed clinical
              or medical professionals compiled into one transparent directory—every card clearly
              marked with clinical vs. non-clinical scope and ranked by live urgent availability +
              Brain-Fit %.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 rounded-2xl border border-ink/10 bg-cream p-4 sm:min-w-[260px]">
            <div className="flex items-center justify-between text-xs font-medium text-ink-soft">
              <span>MasterVault Sync</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  snapshot?.userId
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {snapshot?.userId ? "Connected ✓" : "Preview Mode"}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs text-ink">
              <div>
                <p className="text-ink-soft">LRM Contacts</p>
                <p className="font-serif text-lg font-semibold">
                  {snapshot?.userId ? snapshot.lrmContactsCount : "—"}
                </p>
              </div>
              <div className="h-8 w-px bg-ink/10" />
              <div>
                <p className="text-ink-soft">Vault Mileage</p>
                <p className="font-serif text-lg font-semibold">
                  {snapshot?.userId ? `${snapshot.vaultCoinBalance}🪙` : "—"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={`${resolveNquizzyOrigin()}/assessment`}
                className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full border border-ink/15 bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-warm-mid"
              >
                Take Nquizzy SDA
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/workspace"
                className="inline-flex min-h-[36px] items-center justify-center rounded-full bg-cranberry px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-cranberry-deep"
              >
                Are you a Pro / L.E.E.?
              </Link>
            </div>
          </div>
        </div>
      </section>

      {sentNotice && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          <div className="flex items-center gap-2">
            <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-700" />
            <span>{sentNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSentNotice(null)}
            className="rounded-full p-1 hover:bg-emerald-100"
            aria-label="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Interactive Nquizzy SDA & Mood Calibrator */}
      <section className="pro-card mt-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-4">
          <div>
            <h2 className="font-serif text-lg font-medium text-ink">
              Your Live Brain-Fit Inputs ({seeker.sourceLabel})
            </h2>
            <p className="text-xs text-ink-soft">
              Adjust your arrival mode, preferred style, or Nquizzy focus areas to re-rank matches instantly.
            </p>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${activeMoodMeta.badgeClass}`}>
            {activeMoodMeta.label} · {seeker.moodScore}/10
          </span>
        </div>

        <div className="mt-4 grid gap-5 md:grid-cols-3">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              1. How You&apos;re Arriving Today
            </p>
            <div className="grid grid-cols-3 gap-2">
              {MOOD_MODES.map((m) => {
                const selected = seeker.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateSeeker({ mode: m.id, moodScore: m.defaultScore })}
                    className={`min-h-[48px] rounded-xl border px-2 py-2 text-left text-xs transition ${
                      selected
                        ? "border-cranberry bg-cranberry/10 font-semibold text-ink ring-1 ring-cranberry"
                        : "border-ink/10 bg-cream text-ink-soft hover:bg-warm-mid/50"
                    }`}
                  >
                    <div>{m.label.replace(" Mode", "")}</div>
                    <div className="text-[10px] opacity-75">{m.range}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              2. Communication Style
            </p>
            <div className="flex flex-wrap gap-2">
              {COMMUNICATION_STYLES.map((style) => {
                const active = seeker.preferredStyles.includes(style.id);
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => toggleStyle(style.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-ink bg-ink text-cream"
                        : "border-ink/15 bg-cream text-ink-soft hover:bg-warm-mid/50"
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    {style.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
              3. Nquizzy Focus Areas (Pick up to 5)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {NEURO_DOMAINS.slice(0, 10).map((dom) => {
                const active = seeker.sdaDomains.includes(dom.id);
                return (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => toggleDomain(dom.id)}
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? "border-teal bg-teal/15 text-teal"
                        : "border-ink/10 bg-cream text-ink-soft hover:bg-warm-mid/50"
                    }`}
                  >
                    <span>{dom.emoji}</span>
                    <span>{dom.label.split(" & ")[0].split(" (")[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Four-Lane Unified Filter Bar */}
      <section className="mt-6 space-y-3" aria-label="Directory category filters">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            <Filter className="h-3.5 w-3.5" />
            Four-Lane Unified Directory
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setUrgentOnly((v) => !v)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                urgentOnly
                  ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                  : "border-ink/15 bg-paper text-ink-soft hover:bg-warm-mid/40"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  urgentOnly ? "animate-pulse bg-emerald-500" : "bg-ink/25"
                }`}
              />
              Available Now Only
            </button>
            <span className="text-xs text-ink-soft">
              Showing <strong>{ranked.length}</strong> matches
            </span>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {FOUR_LANE_TABS.map((lane) => {
            const active = roleFilter === lane.id;
            return (
              <button
                key={lane.id}
                type="button"
                onClick={() => setRoleFilter(lane.id)}
                className={`flex min-h-[64px] flex-col items-start justify-center rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? "border-cranberry bg-cranberry text-white shadow-sm"
                    : "border-ink/15 bg-paper text-ink hover:bg-warm-mid/50"
                }`}
              >
                <span className="text-xs font-semibold sm:text-sm">{lane.label}</span>
                <span
                  className={`mt-0.5 text-[11px] leading-snug ${
                    active ? "text-white/85" : "text-ink-soft"
                  }`}
                >
                  {lane.sub}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compiled Directory Grid */}
      {loading ? (
        <div className="pro-card mt-6 p-12 text-center text-sm text-ink-soft">
          Compiling Certified L.E.E.s, Coaches, Therapists &amp; Doctors…
        </div>
      ) : ranked.length === 0 ? (
        <div className="pro-card mt-6 p-10 text-center text-sm text-ink-soft">
          No practitioners match this filter right now. Try disabling &ldquo;Available Now Only&rdquo;
          or switching back to <strong>All Guides &amp; Pros</strong>.
        </div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {ranked.map(({ pro, match, badge, tier }) => {
            const pledgeSummary = formatPledgeSummary(pro.urgentPledges);
            const hasUrgent = pro.urgentPledges.some((b) => b.isActive);
            const badgeToneClass =
              badge.tone === "emerald"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : badge.tone === "teal"
                  ? "border-teal/35 bg-teal/10 text-teal"
                  : badge.tone === "amber"
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-ink/15 bg-cream text-ink-soft";

            const leeTierLabel =
              tier.tier === "Founding Pro" ? "Entrepreneur / Founding L.E.E." : tier.tier;

            return (
              <article
                key={pro.userId}
                className="pro-card flex flex-col justify-between p-5 transition hover:border-cranberry/35 sm:p-6"
              >
                <div>
                  {/* Distinct Trust & Scope Badges + Brain-Fit Match % */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeToneClass}`}
                        >
                          <Shield className="h-3 w-3" />
                          {badge.label} · Sample Profile
                        </span>

                        {pro.roleKind === "licensed" && badge.detailTag && (
                          <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                            {badge.detailTag}
                          </span>
                        )}

                        {pro.roleKind === "lee" && (
                          <span className="rounded-full border border-amber-300 bg-amber-100/70 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                            {leeTierLabel}
                          </span>
                        )}

                        {pro.seatBadge && (
                          <span className="rounded-full border border-ink/15 bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                            {pro.seatBadge}
                          </span>
                        )}

                        {pro.roleKind === "coach" && pro.specialtyTag && (
                          <span className="rounded-full border border-teal/25 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-teal">
                            {pro.specialtyTag}
                          </span>
                        )}

                        {match.activeUrgentBlock && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                            Available Now for Urgent Check-In
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                        {badge.scopeTag}
                        {pro.roleKind === "lee" && pro.specialtyTag ? ` · ${pro.specialtyTag}` : ""}
                      </p>

                      <h3 className="font-serif text-xl font-medium text-ink">{pro.displayName}</h3>
                      <p className="text-sm font-medium text-cranberry">{pro.headline}</p>
                    </div>

                    <div className="rounded-2xl border border-cranberry/20 bg-cranberry/5 px-3.5 py-2 text-center">
                      <div className="font-serif text-2xl font-semibold text-cranberry">
                        {match.overallScore}%
                      </div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-soft">
                        Brain-Fit
                      </div>
                    </div>
                  </div>

                  {/* Bio & Location */}
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{pro.bio}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {pro.locationCity || "US"}, {pro.locationState || "Remote"}
                      {pro.remoteAvailable ? " · Remote Ready" : ""}
                    </span>
                    <span>{pro.rateLabel}</span>
                  </div>

                  {/* Transparent Sub-Score Bars */}
                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-ink/10 bg-cream p-3 text-[11px]">
                    <div>
                      <span className="text-ink-soft">Energy &amp; Pacing:</span>{" "}
                      <strong className="text-ink">{match.energyPacing}/30</strong>
                    </div>
                    <div>
                      <span className="text-ink-soft">Communication:</span>{" "}
                      <strong className="text-ink">{match.communication}/25</strong>
                    </div>
                    <div>
                      <span className="text-ink-soft">Neuro Familiarity:</span>{" "}
                      <strong className="text-ink">{match.neuroFamiliarity}/30</strong>
                    </div>
                    <div>
                      <span className="text-ink-soft">Trust &amp; Access:</span>{" "}
                      <strong className="text-ink">{match.accessibilityTrust}/15</strong>
                    </div>
                  </div>

                  {/* Why You Match */}
                  <div className="mt-4 space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                      Why You Match
                    </p>
                    <ul className="space-y-1">
                      {match.reasons.map((reason, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-ink">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Non-clinical badge distinction */}
                  {(pro.roleKind === "lee" || pro.roleKind === "coach") && (
                    <p className="mt-3 rounded-xl bg-warm-mid/50 px-3 py-1.5 text-[11px] text-ink-soft">
                      {badge.disclaimer}
                    </p>
                  )}

                  {hasUrgent && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft">
                      <Clock className="h-3.5 w-3.5 text-teal" />
                      {pledgeSummary}
                    </p>
                  )}
                </div>

                {/* Action Footer */}
                <div className="mt-5 flex flex-wrap gap-2.5 border-t border-ink/10 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setChosenChannel(pro.communicationChannels[0] ?? "Video");
                      setIntroTarget({ pro, match });
                    }}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-cranberry px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-cranberry-deep sm:text-sm"
                  >
                    <HeartHandshake className="h-4 w-4" />
                    Request Consented Intro
                  </button>

                  {hasUrgent && (
                    <button
                      type="button"
                      onClick={() => setUrgentTarget(pro)}
                      className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Urgent Text / Call
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Consent-Scoped Intro Modal */}
      {introTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Send consented intro request"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-ink/10 bg-cream p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cranberry">
                  Consent-Scoped Introduction · {introTarget.match.overallScore}% Fit
                </p>
                <h3 className="mt-1 font-serif text-2xl font-medium text-ink">
                  Connect with {introTarget.pro.displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIntroTarget(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/10 bg-paper"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-2xl border border-ink/10 bg-paper p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Choose exactly what to share from your Vault:
              </p>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={shareMood}
                  onChange={(e) => setShareMood(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-cranberry"
                />
                <span>
                  Share today&apos;s arrival check-in:{" "}
                  <strong>
                    {activeMoodMeta.label} ({seeker.moodScore}/10)
                  </strong>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={shareSda}
                  onChange={(e) => setShareSda(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-cranberry"
                />
                <span>
                  Share Nquizzy SDA highlights ({seeker.sdaDomains.length} focus areas)
                </span>
              </label>
            </div>

            <div className="mt-4 space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Preferred Channel
              </label>
              <div className="flex flex-wrap gap-2">
                {COMMUNICATION_CHANNELS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChosenChannel(ch)}
                    className={`min-h-[38px] rounded-full border px-3.5 py-1 text-xs font-semibold ${
                      chosenChannel === ch
                        ? "border-ink bg-ink text-cream"
                        : "border-ink/15 bg-paper text-ink-soft"
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Optional First Note
              </label>
              <textarea
                rows={3}
                value={introNote}
                onChange={(e) => setIntroNote(e.target.value)}
                placeholder="Share what feels helpful right now — zero clinical pressure."
                className="w-full rounded-2xl border border-ink/15 bg-paper p-3 text-sm text-ink outline-none focus:border-cranberry"
              />
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleSendIntro}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-cranberry px-6 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-cranberry-deep"
              >
                <Users className="h-4 w-4" />
                Send Consented Request
              </button>
              <button
                type="button"
                onClick={() => setIntroTarget(null)}
                className="min-h-[48px] rounded-full border border-ink/15 bg-paper px-5 py-2.5 text-sm font-medium text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Urgent Check-In Routing Modal with Built-in 988/911 Safety Guardrail */}
      {urgentTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Urgent check-in routing"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-ink/10 bg-cream p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Urgent Check-In Routing
                </p>
                <h3 className="mt-1 font-serif text-2xl font-medium text-ink">
                  {urgentTarget.displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUrgentTarget(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/10 bg-paper"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <SafetyGuardrailBanner />
            </div>

            <div className="mt-4 rounded-2xl border border-ink/10 bg-paper p-4 text-sm">
              <p className="font-semibold text-ink">
                {formatPledgeSummary(urgentTarget.urgentPledges)}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Route securely through your phone or LRM Connect so your check-in stays linked in
                MasterVault.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {urgentTarget.urgentPhone && (
                  <>
                    <a
                      href={`sms:${urgentTarget.urgentPhone}?body=${encodeURIComponent(
                        "Hi, reaching out from PromptMe Professional for a pledged Urgent Check-In.",
                      )}`}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                    >
                      <MessageSquareText className="h-4 w-4" />
                      Send Urgent SMS
                    </a>
                    <a
                      href={`tel:${urgentTarget.urgentPhone}`}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-ink/15 bg-cream px-4 py-2 text-xs font-semibold text-ink transition hover:bg-warm-mid"
                    >
                      <Phone className="h-4 w-4" />
                      Place Urgent Call
                    </a>
                  </>
                )}
                <a
                  href={resolveLrmOrigin()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-cranberry/30 bg-cranberry/10 px-4 py-2 text-xs font-semibold text-cranberry transition hover:bg-cranberry/15"
                >
                  Open LRM Connect / Contacts Spine →
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
