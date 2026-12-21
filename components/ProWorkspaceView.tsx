"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BadgeCheck,
  Check,
  Clock,
  Eye,
  EyeOff,
  Inbox,
  Loader2,
  Plus,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { MOOD_MODES } from "@/lib/mirroredIntake";
import type { MatchRequestItem, PractitionerProfile } from "@/lib/matching";
import {
  DAY_NAMES_SHORT,
  SUPPORTED_TIMEZONES,
  formatPledgeSummary,
  isUrgentWindowActiveNow,
  type UrgentPledgeBlock,
} from "@/lib/urgentPledge";
import {
  COACH_CERT_ORGS,
  LICENSE_TYPES,
  US_STATES,
  getTrustBadge,
  isValidNpiFormat,
  type VerificationStatus,
} from "@/lib/verification";
import { getTierProgress, type YieldEvent, type YieldEventKey } from "@/lib/yieldPoints";
import {
  DEFAULT_PRACTITIONER_DRAFT,
  SEED_INBOX_REQUESTS,
  awardLocalYieldEvent,
  loadLocalInbox,
  loadLocalPractitioner,
  loadLocalYieldEvents,
  loadVaultUserSnapshot,
  saveLocalInbox,
  syncPractitionerToMasterVault,
  type VaultUserSnapshot,
} from "@/lib/proStore";
import { resolveLrmOrigin } from "@/lib/supabase/client";
import { MirroredIntakeWizard } from "@/components/MirroredIntakeWizard";
import { SafetyGuardrailBanner } from "@/components/SafetyGuardrailBanner";

type WorkspaceTab = "inbox" | "intake" | "credentials" | "urgent_yield";

interface NpiApiResponse {
  ok: boolean;
  status: string;
  npi?: string;
  providerName?: string;
  taxonomy?: string;
  npiState?: string;
  npiLicenseOnFile?: string | null;
  message?: string;
  error?: string;
}

export function ProWorkspaceView() {
  const [tab, setTab] = useState<WorkspaceTab>("inbox");
  const [profile, setProfile] = useState<PractitionerProfile>(DEFAULT_PRACTITIONER_DRAFT);
  const [inbox, setInbox] = useState<MatchRequestItem[]>(SEED_INBOX_REQUESTS);
  const [yieldEvents, setYieldEvents] = useState<YieldEvent[]>([]);
  const [snapshot, setSnapshot] = useState<VaultUserSnapshot | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // NPI Lookup State
  const [npiLoading, setNpiLoading] = useState(false);
  const [npiResult, setNpiResult] = useState<NpiApiResponse | null>(null);

  // New Urgent Pledge Form
  const [newDay, setNewDay] = useState<number>(2);
  const [newStart, setNewStart] = useState("18:00");
  const [newEnd, setNewEnd] = useState("21:00");
  const [newTz, setNewTz] = useState("America/Chicago");
  const [newChannel, setNewChannel] = useState<UrgentPledgeBlock["channel"]>("both");

  useEffect(() => {
    const localProfile = loadLocalPractitioner();
    setProfile(localProfile);
    setInbox(loadLocalInbox());
    setYieldEvents(loadLocalYieldEvents());

    loadVaultUserSnapshot().then((snap) => {
      setSnapshot(snap);
      if (snap.userId && !localProfile.displayName) {
        setProfile((prev) => ({
          ...prev,
          userId: snap.userId!,
          displayName: snap.displayName || prev.displayName,
        }));
      }
    });
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 5000);
  };

  const grantYield = async (
    eventKey: YieldEventKey,
    refId: string,
    baseProfile: PractitionerProfile,
  ): Promise<PractitionerProfile> => {
    const res = awardLocalYieldEvent(eventKey, refId);
    setYieldEvents(res.events);
    const updated = { ...baseProfile, yieldPoints: res.totalPoints };
    setProfile(updated);
    await syncPractitionerToMasterVault(updated);
    return updated;
  };

  const handleSaveIntake = async (updated: PractitionerProfile) => {
    const next = await grantYield("mirrored_onboarding", "mirrored_intake_v1", {
      ...updated,
      directoryVisible: updated.displayName.trim().length > 0 ? updated.directoryVisible : false,
    });
    setProfile(next);
    flash("Mirrored Nquizzy intake saved & synced (+100 Yield Points if first completion).");
    setTab("credentials");
  };

  const handleNpiLookup = async () => {
    const digits = profile.credential.npiNumber.replace(/\D/g, "");
    if (!isValidNpiFormat(digits)) {
      setNpiResult({
        ok: false,
        status: "invalid_format",
        error: "Enter a valid 10-digit US NPI starting with 1 or 2 (CMS Luhn check failed).",
      });
      return;
    }

    setNpiLoading(true);
    setNpiResult(null);
    try {
      const res = await fetch(
        `/api/verify-npi?npi=${encodeURIComponent(digits)}&state=${encodeURIComponent(
          profile.credential.issuingState,
        )}`,
      );
      const data = (await res.json()) as NpiApiResponse;
      setNpiResult(data);

      const lookupStatus =
        data.status === "matched"
          ? "matched"
          : data.status === "state_mismatch"
            ? "state_mismatch"
            : data.status === "not_found"
              ? "not_found"
              : "error";

      const nextStatus: VerificationStatus =
        lookupStatus === "matched" ? "npi_matched_pending_board" : "pending_review";

      const nextProfile: PractitionerProfile = {
        ...profile,
        verificationStatus: nextStatus,
        credential: {
          ...profile.credential,
          pathway: "licensed",
          npiNumber: digits,
          npiLookupStatus: lookupStatus,
          npiProviderName: data.providerName,
          npiTaxonomy: data.taxonomy,
          npiState: data.npiState,
          reviewStatus: nextStatus,
        },
      };
      setProfile(nextProfile);
      await syncPractitionerToMasterVault(nextProfile);
    } catch {
      setNpiResult({
        ok: false,
        status: "error",
        error: "Network error checking CMS NPPES Registry.",
      });
    } finally {
      setNpiLoading(false);
    }
  };

  const handleSubmitVerification = async () => {
    const isLicensed = profile.roleKind === "licensed";
    if (!isLicensed && !profile.credential.nonClinicalAttested) {
      flash("Please confirm the non-clinical guidance attestation before submitting.");
      return;
    }

    const nextStatus: VerificationStatus =
      isLicensed && profile.credential.npiLookupStatus === "matched"
        ? "npi_matched_pending_board"
        : "pending_review";

    const updated = await grantYield("credential_submitted", `cred_${profile.roleKind}`, {
      ...profile,
      verificationStatus: nextStatus,
      credential: {
        ...profile.credential,
        pathway: profile.roleKind,
        reviewStatus: nextStatus,
      },
    });
    setProfile(updated);
    flash("Credentials submitted for verification (+150 Yield Points).");
  };

  const handleAdminApproveToggle = async () => {
    const targetVerified: VerificationStatus =
      profile.roleKind === "licensed"
        ? "verified_license"
        : profile.roleKind === "coach"
          ? "verified_coach"
          : "certified_lee";

    const next = await grantYield("credential_verified", `verified_${profile.roleKind}`, {
      ...profile,
      verificationStatus: targetVerified,
      directoryVisible: true,
      credential: {
        ...profile.credential,
        pathway: profile.roleKind,
        reviewStatus: targetVerified,
      },
    });
    setProfile(next);
    flash(`Admin verification approved: ${getTrustBadge(targetVerified, next.roleKind).label} (+250 Yield)!`);
  };

  const handleInboxAction = async (id: string, status: MatchRequestItem["status"]) => {
    const nextInbox = inbox.map((item) => (item.id === id ? { ...item, status } : item));
    setInbox(nextInbox);
    saveLocalInbox(nextInbox);

    if (status === "completed") {
      await grantYield("session_checkin_logged", `session_${id}`, profile);
      flash("Session check-in logged & +40 Yield Points awarded.");
    } else if (status === "accepted") {
      flash("Match accepted — ready to continue inside LRM Connect / MasterVault.");
    }
  };

  const handleAddUrgentPledge = async () => {
    const block: UrgentPledgeBlock = {
      id: `pledge-${Date.now()}`,
      dayOfWeek: newDay,
      startTime: newStart,
      endTime: newEnd,
      timezone: newTz,
      channel: newChannel,
      isActive: true,
    };
    const nextPledges = [...profile.urgentPledges, block];
    const updated = await grantYield("urgent_pledge_active", "weekly_pledge_v1", {
      ...profile,
      urgentPledges: nextPledges,
    });
    setProfile(updated);
    flash("Urgent check-in pledge block added (+50 Yield Points).");
  };

  const handleTogglePledgeBlock = async (id: string) => {
    const nextPledges = profile.urgentPledges.map((b) =>
      b.id === id ? { ...b, isActive: !b.isActive } : b,
    );
    const updated = { ...profile, urgentPledges: nextPledges };
    setProfile(updated);
    await syncPractitionerToMasterVault(updated);
  };

  const handleRemovePledgeBlock = async (id: string) => {
    const nextPledges = profile.urgentPledges.filter((b) => b.id !== id);
    const updated = { ...profile, urgentPledges: nextPledges };
    setProfile(updated);
    await syncPractitionerToMasterVault(updated);
  };

  const tier = getTierProgress(profile.yieldPoints, snapshot?.vaultCoinBalance ?? 0);
  const badge = getTrustBadge(profile.verificationStatus, profile.roleKind);
  const liveNowBlock = isUrgentWindowActiveNow(profile.urgentPledges);
  const pendingInboxCount = inbox.filter((i) => i.status === "pending").length;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Workspace Header Card */}
      <section className="pro-card p-6 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-ink px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-cream">
                Dedicated Practitioner &amp; L.E.E. Workspace
              </span>
              <span className="rounded-full border border-cranberry/25 bg-cranberry/10 px-3 py-0.5 text-[11px] font-semibold text-cranberry">
                {badge.label}
              </span>
              {liveNowBlock && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  Live On-Call Now
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl font-medium text-ink sm:text-3xl">
              {profile.displayName.trim() || "Welcome, Practitioner / Certified L.E.E."}
            </h1>
            <p className="text-sm text-ink-soft">
              {profile.headline.trim() ||
                "Complete your mirrored Nquizzy onboarding, verify your license or L.E.E. standing, and manage consented member matches."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Public Visibility Toggle */}
            <button
              type="button"
              onClick={async () => {
                const updated = { ...profile, directoryVisible: !profile.directoryVisible };
                setProfile(updated);
                await syncPractitionerToMasterVault(updated);
                flash(
                  updated.directoryVisible
                    ? "Your profile is now visible in the Seeker Brain-Fit Directory."
                    : "Your profile is hidden from the public Seeker Directory.",
                );
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                profile.directoryVisible
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-ink/15 bg-cream text-ink-soft"
              }`}
            >
              {profile.directoryVisible ? (
                <>
                  <Eye className="h-4 w-4 text-emerald-700" /> Listed in Directory
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" /> Directory Draft (Hidden)
                </>
              )}
            </button>

            <div className="rounded-2xl border border-ink/10 bg-cream px-4 py-2 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
                Yield Tier · {tier.displayTierLabel}
              </p>
              <p className="font-serif text-xl font-semibold text-cranberry">
                {tier.points} pts · {tier.mileageCoins}🪙
              </p>
            </div>
          </div>
        </div>

        {/* Workspace Tab Bar */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-ink/10 pt-4">
          {(
            [
              {
                id: "inbox",
                label: `Match Inbox (${pendingInboxCount})`,
                icon: Inbox,
              },
              {
                id: "intake",
                label: "Mirrored Nquizzy Onboarding",
                icon: Sparkles,
              },
              {
                id: "credentials",
                label: "License & Credential Engine",
                icon: ShieldCheck,
              },
              {
                id: "urgent_yield",
                label: "Urgent Pledge & Yield Points",
                icon: Clock,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "border-cranberry bg-cranberry text-white shadow-sm"
                    : "border-ink/15 bg-paper text-ink-soft hover:bg-warm-mid/50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {toast && (
        <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950">
          {toast}
        </div>
      )}

      {/* TAB 1 — CLIENT / MEMBER MATCH INBOX */}
      {tab === "inbox" && (
        <section className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-medium text-ink">
                Consented Member Match Inbox
              </h2>
              <p className="text-xs text-ink-soft">
                Shows only what each member explicitly consented to share—their Love / Here / Live
                check-in state and Nquizzy match highlights.
              </p>
            </div>
            <a
              href={resolveLrmOrigin()}
              className="inline-flex min-h-[38px] items-center rounded-full border border-ink/15 bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-warm-mid"
            >
              Open LRM Vault Contacts →
            </a>
          </div>

          <div className="grid gap-4">
            {inbox.map((req) => {
              const moodMeta = req.consentedMode
                ? MOOD_MODES.find((m) => m.id === req.consentedMode)
                : null;
              return (
                <article key={req.id} className="pro-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-lg font-medium text-ink">
                          {req.memberAlias}
                        </h3>
                        <span className="rounded-full bg-cranberry/10 px-2.5 py-0.5 text-xs font-semibold text-cranberry">
                          {req.matchScore}% Brain-Fit Match
                        </span>
                        {moodMeta && req.consentedMoodScore && (
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${moodMeta.badgeClass}`}
                          >
                            {moodMeta.label} ({req.consentedMoodScore}/10)
                          </span>
                        )}
                        <span className="rounded-full border border-ink/15 bg-cream px-2.5 py-0.5 text-[11px] font-semibold uppercase text-ink-soft">
                          {req.status}
                        </span>
                      </div>
                      <p className="text-xs text-ink-soft">
                        To: <strong>{req.practitionerName}</strong> · Preferred channel:{" "}
                        <strong>{req.preferredChannel}</strong>
                      </p>
                    </div>
                  </div>

                  {req.consentedSdaHighlights.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {req.consentedSdaHighlights.map((h) => (
                        <span
                          key={h}
                          className="rounded-full border border-teal/25 bg-teal/10 px-2.5 py-0.5 text-[11px] font-medium text-teal"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                  )}

                  {req.memberNote && (
                    <p className="mt-3 rounded-2xl border border-ink/10 bg-cream px-3.5 py-2.5 text-sm text-ink">
                      &ldquo;{req.memberNote}&rdquo;
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {req.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInboxAction(req.id, "accepted")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-cranberry px-4 py-1.5 text-xs font-semibold text-white hover:bg-cranberry-deep"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept &amp; Open LRM Intro
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInboxAction(req.id, "declined")}
                          className="min-h-[40px] rounded-full border border-ink/15 bg-cream px-4 py-1.5 text-xs font-medium text-ink-soft"
                        >
                          Pass Politely
                        </button>
                      </>
                    )}
                    {req.status === "accepted" && (
                      <button
                        type="button"
                        onClick={() => handleInboxAction(req.id, "completed")}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-sage px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                      >
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Log Completed Session / Check-In (+40 Yield)
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2 — MIRRORED ONBOARDING */}
      {tab === "intake" && (
        <section className="mt-6">
          <MirroredIntakeWizard profile={profile} onSave={handleSaveIntake} />
        </section>
      )}

      {/* TAB 3 — LICENSE & CREDENTIAL VERIFICATION ENGINE */}
      {tab === "credentials" && (
        <section className="pro-card mt-6 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cranberry">
                Credential Verification Engine
              </p>
              <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
                {profile.roleKind === "licensed"
                  ? "Licensed Clinician: State License & CMS NPPES NPI Check"
                  : profile.roleKind === "coach"
                    ? "Verified Coach Credentials (Non-Clinical)"
                    : "Certified L.E.E. & Founding FreeWay thru LeeWay Check"}
              </h2>
            </div>
            <span className="rounded-full border border-ink/15 bg-cream px-3 py-1 text-xs font-semibold text-ink">
              Current Status: {badge.label}
            </span>
          </div>

          {profile.roleKind === "licensed" ? (
            <div className="mt-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    License Type
                  </label>
                  <select
                    value={profile.credential.licenseType}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        credential: { ...profile.credential, licenseType: e.target.value },
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3 py-2.5 text-sm outline-none focus:border-cranberry"
                  >
                    {LICENSE_TYPES.map((lt) => (
                      <option key={lt} value={lt}>
                        {lt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    License Number
                  </label>
                  <input
                    type="text"
                    value={profile.credential.licenseNumber}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        credential: { ...profile.credential, licenseNumber: e.target.value },
                      })
                    }
                    placeholder="e.g. TX-LCSW-54210"
                    className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3 py-2.5 text-sm outline-none focus:border-cranberry"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    Issuing State
                  </label>
                  <select
                    value={profile.credential.issuingState}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        credential: { ...profile.credential, issuingState: e.target.value },
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3 py-2.5 text-sm outline-none focus:border-cranberry"
                  >
                    {US_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    10-Digit NPI Number
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={profile.credential.npiNumber}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        credential: { ...profile.credential, npiNumber: e.target.value },
                      })
                    }
                    placeholder="e.g. 1234567893"
                    className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3 py-2.5 text-sm outline-none focus:border-cranberry"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleNpiLookup}
                  disabled={npiLoading}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-teal bg-teal/10 px-5 py-2 text-xs font-semibold text-teal transition hover:bg-teal/15"
                >
                  {npiLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <SearchCheck className="h-4 w-4" />
                  )}
                  Verify NPI via CMS NPPES Registry
                </button>

                <button
                  type="button"
                  onClick={handleSubmitVerification}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cranberry px-5 py-2 text-xs font-semibold text-white transition hover:bg-cranberry-deep"
                >
                  Submit License for Review (+150 Yield)
                </button>
              </div>

              {npiResult && (
                <div
                  className={`rounded-2xl border p-4 text-sm ${
                    npiResult.status === "matched"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                      : "border-amber-300 bg-amber-50 text-amber-950"
                  }`}
                >
                  <p className="font-semibold">
                    {npiResult.message || npiResult.error}
                  </p>
                  {npiResult.providerName && (
                    <p className="mt-1 text-xs">
                      Registry Record: <strong>{npiResult.providerName}</strong> ·{" "}
                      {npiResult.taxonomy} ({npiResult.npiState})
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    Training / Certification Pathway
                  </label>
                  <select
                    value={profile.credential.certificationOrg}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        credential: { ...profile.credential, certificationOrg: e.target.value },
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3 py-2.5 text-sm outline-none focus:border-cranberry"
                  >
                    {COACH_CERT_ORGS.map((org) => (
                      <option key={org} value={org}>
                        {org}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    Certificate ID or Cohort Reference
                  </label>
                  <input
                    type="text"
                    value={profile.credential.certificationId}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        credential: { ...profile.credential, certificationId: e.target.value },
                      })
                    }
                    placeholder="e.g. 3F-LEE-012 or ICF-ACC-..."
                    className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3 py-2.5 text-sm outline-none focus:border-cranberry"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={profile.credential.isFoundingLee}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      credential: { ...profile.credential, isFoundingLee: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-cranberry"
                />
                <span>
                  3F Strategies / FreeWay thru LeeWay Founding L.E.E. Cohort Member
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <input
                  type="checkbox"
                  checked={profile.credential.nonClinicalAttested}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      credential: {
                        ...profile.credential,
                        nonClinicalAttested: e.target.checked,
                      },
                    })
                  }
                  className="mt-1 h-4 w-4 accent-cranberry"
                />
                <span>
                  <strong>Non-Clinical Lived-Experience Attestation:</strong> I confirm my Coach /
                  Certified L.E.E. guidance is explicitly non-clinical peer or strategy support—not
                  medical diagnosis, prescribing, or clinical psychotherapy.
                </span>
              </label>

              <button
                type="button"
                onClick={handleSubmitVerification}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cranberry px-6 py-2 text-xs font-semibold text-white transition hover:bg-cranberry-deep"
              >
                Submit for {profile.roleKind === "lee" ? "Certified L.E.E." : "Verified Coach"} Review (+150 Yield)
              </button>
            </div>
          )}

          {/* Admin Review Checkoff / Workflow Preview */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-cream p-4">
            <div className="text-xs text-ink-soft">
              <strong className="text-ink">3F Admin Verification Gate:</strong> Once NPI / state
              board or Founding L.E.E. standing is confirmed, approve below to unlock the public
              verified badge &amp; +250 Yield Points.
            </div>
            <button
              type="button"
              onClick={handleAdminApproveToggle}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Mark Approved ({getTrustBadge(profile.roleKind === "licensed" ? "verified_license" : profile.roleKind === "coach" ? "verified_coach" : "certified_lee", profile.roleKind).label})
            </button>
          </div>
        </section>
      )}

      {/* TAB 4 — URGENT TEXT/CALL PLEDGE SCHEDULER & YIELD POINTS */}
      {tab === "urgent_yield" && (
        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Urgent Pledge Scheduler */}
          <div className="pro-card space-y-5 p-5 sm:p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal">
                Urgent Support Pledge Scheduler
              </p>
              <h2 className="mt-1 font-serif text-xl font-medium text-ink">
                Pledged On-Call Hours for Member Check-Ins
              </h2>
              <p className="mt-1 text-xs font-medium text-ink-soft">
                {formatPledgeSummary(profile.urgentPledges)}
              </p>
            </div>

            <SafetyGuardrailBanner compact />

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Direct SMS / Call Routing Number (Optional)
              </label>
              <input
                type="tel"
                value={profile.urgentPhone || ""}
                onChange={(e) => setProfile({ ...profile, urgentPhone: e.target.value })}
                placeholder="+1 (512) 555-0199"
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-cranberry"
              />
            </div>

            <div className="rounded-2xl border border-ink/10 bg-cream p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Add Weekly Pledged Window
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <select
                  value={newDay}
                  onChange={(e) => setNewDay(Number(e.target.value))}
                  className="rounded-xl border border-ink/15 bg-paper px-2.5 py-2 text-xs"
                >
                  {DAY_NAMES_SHORT.map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  className="rounded-xl border border-ink/15 bg-paper px-2.5 py-2 text-xs"
                />
                <input
                  type="time"
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  className="rounded-xl border border-ink/15 bg-paper px-2.5 py-2 text-xs"
                />
                <select
                  value={newTz}
                  onChange={(e) => setNewTz(e.target.value)}
                  className="rounded-xl border border-ink/15 bg-paper px-2.5 py-2 text-xs sm:col-span-2"
                >
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <option key={tz.id} value={tz.id}>
                      {tz.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value as UrgentPledgeBlock["channel"])}
                  className="rounded-xl border border-ink/15 bg-paper px-2.5 py-2 text-xs"
                >
                  <option value="both">Text &amp; Call</option>
                  <option value="sms">Urgent SMS Only</option>
                  <option value="call">Urgent Call Only</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleAddUrgentPledge}
                className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full bg-teal px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Urgent Pledge Block (+50 Yield)
              </button>
            </div>

            <div className="space-y-2">
              {profile.urgentPledges.map((block) => (
                <div
                  key={block.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-ink/10 bg-paper px-3.5 py-2.5 text-xs"
                >
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={block.isActive}
                      onChange={() => handleTogglePledgeBlock(block.id)}
                      className="h-4 w-4 accent-teal"
                    />
                    <span className="font-medium text-ink">
                      {DAY_NAMES_SHORT[block.dayOfWeek]} {block.startTime}–{block.endTime} (
                      {block.channel})
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemovePledgeBlock(block.id)}
                    aria-label="Delete block"
                    className="rounded-full p-1 text-ink-soft hover:bg-rose-50 hover:text-cranberry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={async () => {
                await grantYield(
                  "urgent_support_fulfilled",
                  `urgent_${Date.now()}`,
                  profile,
                );
                flash("Logged fulfilled Urgent Check-In block (+75 Yield Points)!");
              }}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <BadgeCheck className="h-4 w-4" />
              Log Completed Urgent Check-In Block (+75 Yield)
            </button>
          </div>

          {/* Yield Points & Mileage Card */}
          <div className="pro-card space-y-5 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cranberry">
                  Yield Points &amp; Ecosystem Mileage
                </p>
                <h2 className="mt-1 font-serif text-xl font-medium text-ink">
                  {tier.displayTierLabel}
                </h2>
              </div>
              <Award className="h-7 w-7 text-cranberry" />
            </div>

            <div className="rounded-2xl border border-ink/10 bg-cream p-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{tier.points} Yield Points</span>
                <span>
                  {tier.nextTier ? `${tier.pointsToNext} pts to ${tier.nextTier}` : "Max Founding Tier"}
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/10">
                <div
                  className="h-full rounded-full bg-cranberry transition-all"
                  style={{ width: `${tier.pct}%` }}
                />
              </div>
              <div className="mt-3 flex flex-wrap justify-between gap-2 text-[11px] text-ink-soft">
                <span>Explorer (0)</span>
                <span>Educator (400+)</span>
                <span>Entrepreneur / Founding Pro (1000+)</span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-ink/10 bg-paper p-4">
              <div>
                <p className="text-sm font-semibold text-ink">Featured Directory Boost</p>
                <p className="text-xs text-ink-soft">
                  {tier.featuredBoostUnlocked
                    ? "Unlocked! Priority placement on equal Brain-Fit scores."
                    : "Reach Educator (400 Yield Points) to unlock Featured Directory Boost."}
                </p>
              </div>
              <button
                type="button"
                disabled={!tier.featuredBoostUnlocked}
                onClick={async () => {
                  const updated = { ...profile, featuredBoost: !profile.featuredBoost };
                  setProfile(updated);
                  await syncPractitionerToMasterVault(updated);
                }}
                className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  profile.featuredBoost
                    ? "bg-cranberry text-white"
                    : "border border-ink/15 bg-cream text-ink-soft disabled:opacity-40"
                }`}
              >
                {profile.featuredBoost ? "Boost Active" : "Enable Boost"}
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Yield &amp; Mileage Activity
              </p>
              {yieldEvents.length === 0 ? (
                <p className="rounded-xl border border-ink/10 bg-cream px-3.5 py-3 text-xs text-ink-soft">
                  Complete your mirrored onboarding (+100), credential verification (+150/+250), or
                  urgent pledge (+50) to build Yield Points &amp; Vault mileage.
                </p>
              ) : (
                <ul className="max-h-60 space-y-2 overflow-y-auto">
                  {yieldEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between rounded-xl border border-ink/10 bg-cream px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-ink">{ev.label}</span>
                      <span className="font-semibold text-cranberry">+{ev.points} pts</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
