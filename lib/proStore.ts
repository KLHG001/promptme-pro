import { createClient } from "@/lib/supabase/client";
import { moodBandFromScore, type MoodMode, type NeuroDomainId } from "@/lib/mirroredIntake";
import {
  SEED_PRACTITIONERS,
  type MatchRequestItem,
  type PractitionerProfile,
  type SeekerProfile,
} from "@/lib/matching";
import type { UrgentPledgeBlock } from "@/lib/urgentPledge";
import { YIELD_RULES, getTierProgress, type YieldEvent, type YieldEventKey } from "@/lib/yieldPoints";

const LS_PRO_PROFILE = "pm_pro_practitioner_v1";
const LS_PRO_INBOX = "pm_pro_inbox_v1";
const LS_PRO_YIELD = "pm_pro_yield_v1";
const LS_SEEKER = "pm_pro_seeker_v1";

export interface VaultUserSnapshot {
  userId: string | null;
  email: string | null;
  displayName: string | null;
  moodScore: number;
  mode: MoodMode;
  vaultCoinBalance: number;
  lrmContactsCount: number;
  sdaDomains: NeuroDomainId[];
  sdaSourceLabel: string;
}

export const DEFAULT_PRACTITIONER_DRAFT: PractitionerProfile = {
  userId: "local-pro-draft",
  displayName: "",
  roleKind: "lee",
  headline: "",
  bio: "",
  locationCity: "",
  locationState: "TX",
  remoteAvailable: true,
  acceptingClients: true,
  slidingScale: true,
  zeroJargonPledge: true,
  rateLabel: "$65 / session · Sliding scale",
  lovePacing: "Gentle grounding first — zero pressure on action lists today",
  herePacing: "Balanced 20-minute reflection + 1–2 concrete experiments for the week",
  livePacing: "High-clarity sprint — lock priorities, cut noise, and build momentum fast",
  communicationStyles: ["direct_action", "warm_reflective"],
  communicationChannels: ["Video", "Text", "Voice"],
  neuroFamiliarity: {
    adhd: 5,
    executive_function: 4,
    rejection_sensitivity: 4,
    impostor_syndrome: 4,
  },
  livedDomains: ["adhd"],
  credential: {
    pathway: "lee",
    licenseType: "LCSW",
    licenseNumber: "",
    issuingState: "TX",
    npiNumber: "",
    npiLookupStatus: "not_checked",
    certificationOrg: "3F Strategies / FreeWay thru LeeWay Founding LEE",
    certificationId: "",
    isFoundingLee: true,
    nonClinicalAttested: false,
    reviewStatus: "pending_review",
  },
  verificationStatus: "pending_review",
  urgentPhone: "",
  urgentPledges: [
    {
      id: "pledge-tue",
      dayOfWeek: 2,
      startTime: "18:00",
      endTime: "21:00",
      timezone: "America/Chicago",
      channel: "both",
      isActive: true,
    },
    {
      id: "pledge-thu",
      dayOfWeek: 4,
      startTime: "18:00",
      endTime: "21:00",
      timezone: "America/Chicago",
      channel: "both",
      isActive: true,
    },
  ],
  yieldPoints: 0,
  featuredBoost: false,
  directoryVisible: false,
};

export const DEFAULT_SEEKER_PROFILE: SeekerProfile = {
  alias: "Guest Explorer",
  moodScore: 5,
  mode: "here",
  preferredStyles: ["direct_action", "warm_reflective"],
  preferredChannels: ["Video", "Text"],
  sdaDomains: ["adhd", "executive_function", "rejection_sensitivity"],
  sourceLabel: "Interactive Nquizzy Profile",
};

export const SEED_INBOX_REQUESTS: MatchRequestItem[] = [
  {
    id: "req-seed-1",
    practitionerUserId: "local-pro-draft",
    practitionerName: "Your Workspace",
    memberAlias: "Alex R. (LRM Verified)",
    consentedMode: "love",
    consentedMoodScore: 3,
    consentedSdaHighlights: ["ADHD & Attention Rhythm", "Rejection Sensitivity (RSD)"],
    matchScore: 93,
    matchReasons: [
      "Tuned for your Love (1–4) pace",
      "Direct & warm communication — zero clinical jargon",
      "Deep lived ADHD + RSD familiarity",
    ],
    preferredChannel: "Text",
    memberNote: "Rough week with work deadlines stacking up. Text warmup before a call would feel much safer.",
    status: "pending",
    createdAt: "2026-12-21T16:15:00.000Z",
  },
  {
    id: "req-seed-2",
    practitionerUserId: "local-pro-draft",
    practitionerName: "Your Workspace",
    memberAlias: "Samira K.",
    consentedMode: "here",
    consentedMoodScore: 6,
    consentedSdaHighlights: ["Executive Function & Follow-Through", "Impostor Syndrome & Self-Doubt"],
    matchScore: 88,
    matchReasons: [
      "Tuned for your Here (5–6) pace",
      "Visual & story-driven frameworks",
    ],
    preferredChannel: "Video",
    memberNote: "Just finished Nquizzy's 6-minute check-in and want steady help building a realistic week.",
    status: "accepted",
    createdAt: "2026-12-21T04:00:00.000Z",
  },
];

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage quota errors */
  }
}

export function loadLocalSeeker(): SeekerProfile {
  return safeRead<SeekerProfile>(LS_SEEKER, DEFAULT_SEEKER_PROFILE);
}

export function saveLocalSeeker(seeker: SeekerProfile) {
  safeWrite(LS_SEEKER, seeker);
}

/** Map Nquizzy assessment slugs into Track 3 neuro domains cleanly. */
function mapSlugToDomain(raw: string): NeuroDomainId | null {
  const s = raw.toLowerCase();
  if (s.includes("adhd")) return "adhd";
  if (s.includes("autism")) return "autism";
  if (s.includes("executive")) return "executive_function";
  if (s.includes("rejection")) return "rejection_sensitivity";
  if (s.includes("sensory")) return "sensory_processing";
  if (s.includes("impostor") || s.includes("imposter")) return "impostor_syndrome";
  if (s.includes("ocpd") || s.includes("perfect")) return "ocpd";
  if (s.includes("social")) return "social_anxiety";
  if (s.includes("dyslex") || s.includes("dyscalc") || s.includes("dysprax")) return "learning_differences";
  if (s.includes("collect") || s.includes("hoard")) return "collecting";
  return null;
}

/** Loads MasterVault user snapshot (check-in mood, LRM contacts count, Nquizzy SDA profile, Coins). */
export async function loadVaultUserSnapshot(): Promise<VaultUserSnapshot> {
  const fallback: VaultUserSnapshot = {
    userId: null,
    email: null,
    displayName: null,
    moodScore: 5,
    mode: "here",
    vaultCoinBalance: 0,
    lrmContactsCount: 0,
    sdaDomains: ["adhd", "executive_function", "rejection_sensitivity"],
    sdaSourceLabel: "Default Nquizzy Preview",
  };

  try {
    const sb = createClient();
    const { data: userRes } = await sb.auth.getUser();
    const user = userRes?.user;
    if (!user) return fallback;

    const uid = user.id;
    let displayName: string | null =
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email?.split("@")[0] ||
      null;

    // Parallel non-fatal reads across shared MasterVault spine tables
    const [profileRes, checkinRes, contactsRes, coinsRes, focusRes, assessRes] = await Promise.all([
      sb.from("profiles").select("full_name, display_name").eq("id", uid).maybeSingle(),
      sb
        .from("check_ins")
        .select("mood_score, created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      sb.from("contacts").select("id", { count: "exact", head: true }).eq("user_id", uid),
      sb.from("coin_ledger").select("amount").eq("user_id", uid),
      sb.from("focus_profiles").select("focus_areas, primary_challenge").eq("user_id", uid).maybeSingle(),
      sb
        .from("assessment_responses")
        .select("assessment_type, category")
        .eq("user_id", uid)
        .limit(12),
    ]);

    if (profileRes.data) {
      displayName =
        (profileRes.data.display_name as string | null) ||
        (profileRes.data.full_name as string | null) ||
        displayName;
    }

    const rawMood = Number(checkinRes.data?.mood_score ?? 5);
    const moodScore = Number.isFinite(rawMood) && rawMood >= 1 && rawMood <= 10 ? Math.round(rawMood) : 5;
    const mode = moodBandFromScore(moodScore);

    const vaultCoinBalance = Array.isArray(coinsRes.data)
      ? coinsRes.data.reduce((sum, row) => sum + Number((row as { amount?: number }).amount ?? 0), 0)
      : 0;

    const foundDomains = new Set<NeuroDomainId>();
    const focusAreas = (focusRes.data?.focus_areas as unknown) ?? [];
    if (Array.isArray(focusAreas)) {
      for (const f of focusAreas) {
        if (typeof f === "string") {
          const d = mapSlugToDomain(f);
          if (d) foundDomains.add(d);
        }
      }
    }
    if (Array.isArray(assessRes.data)) {
      for (const row of assessRes.data as Array<{ assessment_type?: string; category?: string }>) {
        const d = mapSlugToDomain(`${row.assessment_type ?? ""} ${row.category ?? ""}`);
        if (d) foundDomains.add(d);
      }
    }

    const sdaDomains: NeuroDomainId[] =
      foundDomains.size > 0
        ? Array.from(foundDomains).slice(0, 4)
        : ["adhd", "executive_function", "rejection_sensitivity"];

    return {
      userId: uid,
      email: user.email ?? null,
      displayName,
      moodScore,
      mode,
      vaultCoinBalance,
      lrmContactsCount: contactsRes.count ?? 0,
      sdaDomains,
      sdaSourceLabel:
        foundDomains.size > 0
          ? "Synced from MasterVault / Nquizzy SDA"
          : "Synced from MasterVault (Default SDA domains)",
    };
  } catch {
    return fallback;
  }
}

export function loadLocalPractitioner(): PractitionerProfile {
  return safeRead<PractitionerProfile>(LS_PRO_PROFILE, DEFAULT_PRACTITIONER_DRAFT);
}

export function saveLocalPractitioner(profile: PractitionerProfile) {
  safeWrite(LS_PRO_PROFILE, profile);
}

export function loadLocalYieldEvents(): YieldEvent[] {
  return safeRead<YieldEvent[]>(LS_PRO_YIELD, []);
}

export function awardLocalYieldEvent(
  eventKey: YieldEventKey,
  refId: string,
): { events: YieldEvent[]; totalPoints: number; added: boolean } {
  const current = loadLocalYieldEvents();
  if (current.some((e) => e.eventKey === eventKey && e.refId === refId)) {
    return {
      events: current,
      totalPoints: current.reduce((s, e) => s + e.points, 0),
      added: false,
    };
  }
  const rule = YIELD_RULES[eventKey];
  const next: YieldEvent[] = [
    {
      id: `${eventKey}-${Date.now()}`,
      eventKey,
      label: rule.label,
      points: rule.points,
      refId,
      createdAt: new Date().toISOString(),
    },
    ...current,
  ];
  safeWrite(LS_PRO_YIELD, next);
  return {
    events: next,
    totalPoints: next.reduce((s, e) => s + e.points, 0),
    added: true,
  };
}

export function loadLocalInbox(): MatchRequestItem[] {
  return safeRead<MatchRequestItem[]>(LS_PRO_INBOX, SEED_INBOX_REQUESTS);
}

export function saveLocalInbox(items: MatchRequestItem[]) {
  safeWrite(LS_PRO_INBOX, items);
}

/** Saves practitioner intake + credential + urgent pledges to MasterVault if signed in (graceful fallback if schema not applied). */
export async function syncPractitionerToMasterVault(profile: PractitionerProfile): Promise<void> {
  saveLocalPractitioner(profile);
  try {
    const sb = createClient();
    const { data: userRes } = await sb.auth.getUser();
    const uid = userRes?.user?.id;
    if (!uid) return;

    const tierInfo = getTierProgress(profile.yieldPoints);

    await sb.from("pro_mirrored_intakes").upsert(
      {
        user_id: uid,
        display_name: profile.displayName,
        role_kind: profile.roleKind,
        headline: profile.headline,
        bio: profile.bio,
        location_city: profile.locationCity,
        location_state: profile.locationState,
        remote_available: profile.remoteAvailable,
        accepting_clients: profile.acceptingClients,
        sliding_scale: profile.slidingScale,
        zero_jargon_pledge: profile.zeroJargonPledge,
        rate_label: profile.rateLabel,
        love_pacing: profile.lovePacing,
        here_pacing: profile.herePacing,
        live_pacing: profile.livePacing,
        communication_styles: profile.communicationStyles,
        communication_channels: profile.communicationChannels,
        neuro_familiarity: profile.neuroFamiliarity,
        lived_domains: profile.livedDomains,
        verification_status: profile.verificationStatus,
        yield_points: profile.yieldPoints,
        yield_tier: tierInfo.tier,
        featured_boost: profile.featuredBoost,
        directory_visible: profile.directoryVisible,
        urgent_phone: profile.urgentPhone || null,
        urgent_sms_enabled: profile.urgentPledges.some((p) => p.isActive && (p.channel === "sms" || p.channel === "both")),
        urgent_call_enabled: profile.urgentPledges.some((p) => p.isActive && (p.channel === "call" || p.channel === "both")),
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    await sb.from("pro_credential_verifications").upsert(
      {
        user_id: uid,
        pathway: profile.credential.pathway,
        license_type: profile.credential.licenseType || null,
        license_number: profile.credential.licenseNumber || null,
        issuing_state: profile.credential.issuingState || null,
        npi_number: profile.credential.npiNumber || null,
        npi_lookup_status: profile.credential.npiLookupStatus,
        certification_org: profile.credential.certificationOrg || null,
        certification_id: profile.credential.certificationId || null,
        is_founding_lee: profile.credential.isFoundingLee,
        non_clinical_attested: profile.credential.nonClinicalAttested,
        review_status: profile.verificationStatus,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    await sb.from("pro_urgent_pledges").delete().eq("user_id", uid);
    if (profile.urgentPledges.length > 0) {
      await sb.from("pro_urgent_pledges").insert(
        profile.urgentPledges.map((b: UrgentPledgeBlock) => ({
          user_id: uid,
          day_of_week: b.dayOfWeek,
          start_time: b.startTime,
          end_time: b.endTime,
          timezone: b.timezone,
          channel: b.channel,
          is_active: b.isActive,
        })),
      );
    }
  } catch {
    /* keep local state if live DB migration hasn't been applied yet */
  }
}

/** Merges live visible directory practitioners (if table exists) + local draft (when visible) + seed pros. */
export async function loadDirectoryPractitioners(): Promise<PractitionerProfile[]> {
  const localPro = loadLocalPractitioner();
  const list = [...SEED_PRACTITIONERS];

  if (localPro.directoryVisible && localPro.displayName.trim()) {
    list.unshift(localPro);
  }

  try {
    const sb = createClient();
    const { data, error } = await sb
      .from("pro_mirrored_intakes")
      .select("*")
      .eq("directory_visible", true)
      .limit(24);
    if (!error && Array.isArray(data)) {
      for (const row of data as Array<Record<string, unknown>>) {
        const uid = String(row.user_id ?? "");
        if (!uid || list.some((p) => p.userId === uid)) continue;
        const { data: pledgeRows } = await sb
          .from("pro_urgent_pledges")
          .select("*")
          .eq("user_id", uid)
          .eq("is_active", true);
        list.unshift({
          userId: uid,
          displayName: String(row.display_name || "PromptMe Verified Pro"),
          roleKind: (row.role_kind as PractitionerProfile["roleKind"]) || "lee",
          headline: String(row.headline || ""),
          bio: String(row.bio || ""),
          locationCity: String(row.location_city || ""),
          locationState: String(row.location_state || ""),
          remoteAvailable: Boolean(row.remote_available ?? true),
          acceptingClients: Boolean(row.accepting_clients ?? true),
          slidingScale: Boolean(row.sliding_scale ?? false),
          zeroJargonPledge: Boolean(row.zero_jargon_pledge ?? true),
          rateLabel: String(row.rate_label || "Contact for rates"),
          lovePacing: String(row.love_pacing || ""),
          herePacing: String(row.here_pacing || ""),
          livePacing: String(row.live_pacing || ""),
          communicationStyles: (row.communication_styles as PractitionerProfile["communicationStyles"]) || [],
          communicationChannels: (row.communication_channels as PractitionerProfile["communicationChannels"]) || ["Video"],
          neuroFamiliarity: (row.neuro_familiarity as PractitionerProfile["neuroFamiliarity"]) || {},
          livedDomains: (row.lived_domains as PractitionerProfile["livedDomains"]) || [],
          credential: {
            ...DEFAULT_PRACTITIONER_DRAFT.credential,
            pathway: (row.role_kind as PractitionerProfile["roleKind"]) || "lee",
            reviewStatus: (row.verification_status as PractitionerProfile["verificationStatus"]) || "pending_review",
          },
          verificationStatus: (row.verification_status as PractitionerProfile["verificationStatus"]) || "pending_review",
          urgentPhone: typeof row.urgent_phone === "string" ? row.urgent_phone : undefined,
          urgentPledges: Array.isArray(pledgeRows)
            ? pledgeRows.map((p: Record<string, unknown>) => ({
                id: String(p.id),
                dayOfWeek: Number(p.day_of_week ?? 2),
                startTime: String(p.start_time ?? "18:00"),
                endTime: String(p.end_time ?? "21:00"),
                timezone: String(p.timezone ?? "America/Chicago"),
                channel: (p.channel as UrgentPledgeBlock["channel"]) || "both",
                isActive: Boolean(p.is_active ?? true),
              }))
            : [],
          yieldPoints: Number(row.yield_points ?? 0),
          featuredBoost: Boolean(row.featured_boost ?? false),
          directoryVisible: Boolean(row.directory_visible ?? true),
        });
      }
    }
  } catch {
    /* non-fatal fallback to local + seed directory */
  }

  return list;
}

/** Sends a consent-scoped intro request into MasterVault (when signed in) and local inbox. */
export async function submitConsentMatchRequest(req: MatchRequestItem): Promise<void> {
  const existing = loadLocalInbox();
  saveLocalInbox([req, ...existing]);

  try {
    const sb = createClient();
    const { data: userRes } = await sb.auth.getUser();
    const uid = userRes?.user?.id;
    if (!uid || req.practitionerUserId.startsWith("seed-") || req.practitionerUserId === "local-pro-draft") {
      return;
    }

    await sb.from("pro_match_requests").insert({
      member_user_id: uid,
      practitioner_user_id: req.practitionerUserId,
      member_alias: req.memberAlias,
      consented_mode: req.consentedMode,
      consented_mood_score: req.consentedMoodScore,
      consented_sda_highlights: req.consentedSdaHighlights,
      match_score: req.matchScore,
      match_reasons: req.matchReasons,
      preferred_channel: req.preferredChannel,
      member_note: req.memberNote,
      status: "pending",
    });
  } catch {
    /* local inbox still retains request smoothly */
  }
}
