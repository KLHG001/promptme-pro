import {
  COMMUNICATION_STYLES,
  NEURO_DOMAINS,
  moodBandFromScore,
  type CommunicationChannel,
  type CommunicationStyleId,
  type MoodMode,
  type NeuroDomainId,
  type PractitionerRoleKind,
} from "@/lib/mirroredIntake";
import type { UrgentPledgeBlock } from "@/lib/urgentPledge";
import { isUrgentWindowActiveNow } from "@/lib/urgentPledge";
import type { CredentialRecord, VerificationStatus } from "@/lib/verification";
import { getTrustBadge } from "@/lib/verification";

export interface SeekerProfile {
  alias: string;
  moodScore: number; // 1-10
  mode: MoodMode;
  preferredStyles: CommunicationStyleId[];
  preferredChannels: CommunicationChannel[];
  sdaDomains: NeuroDomainId[];
  sourceLabel: string;
}

export interface PractitionerProfile {
  userId: string;
  displayName: string;
  roleKind: PractitionerRoleKind;
  headline: string;
  bio: string;
  locationCity: string;
  locationState: string;
  remoteAvailable: boolean;
  acceptingClients: boolean;
  slidingScale: boolean;
  zeroJargonPledge: boolean;
  rateLabel: string;
  lovePacing: string;
  herePacing: string;
  livePacing: string;
  communicationStyles: CommunicationStyleId[];
  communicationChannels: CommunicationChannel[];
  /** Domain id -> depth 1..5 */
  neuroFamiliarity: Partial<Record<NeuroDomainId, number>>;
  /** Domains with personal lived experience */
  livedDomains: NeuroDomainId[];
  credential: CredentialRecord;
  verificationStatus: VerificationStatus;
  /** Decade / Seat badge for Founding 5 & Certified LEEs (e.g. "20s Voice", "Bridge-Supported L.E.E.") */
  seatBadge?: string;
  /** Tier or focus tag for LEEs & Coaches (e.g. "Explorer", "Executive Function Coach") */
  specialtyTag?: string;
  urgentPhone?: string;
  urgentPledges: UrgentPledgeBlock[];
  yieldPoints: number;
  featuredBoost: boolean;
  directoryVisible: boolean;
}

export interface MatchBreakdown {
  overallScore: number;
  energyPacing: number;
  communication: number;
  neuroFamiliarity: number;
  accessibilityTrust: number;
  reasons: string[];
  activeUrgentBlock: UrgentPledgeBlock | null;
}

export interface MatchRequestItem {
  id: string;
  practitionerUserId: string;
  practitionerName: string;
  memberAlias: string;
  consentedMode: MoodMode | null;
  consentedMoodScore: number | null;
  consentedSdaHighlights: string[];
  matchScore: number;
  matchReasons: string[];
  preferredChannel: CommunicationChannel;
  memberNote: string;
  status: "pending" | "accepted" | "declined" | "completed";
  createdAt: string;
}

/** Calculates deterministic Brain-Fit Match % (0–100) + plain-English "Why you match" bullets. */
export function computeBrainFitMatch(
  seeker: SeekerProfile,
  pro: PractitionerProfile,
  now: Date = new Date(),
): MatchBreakdown {
  const mode = seeker.mode || moodBandFromScore(seeker.moodScore);
  const modePacing =
    mode === "love" ? pro.lovePacing : mode === "here" ? pro.herePacing : pro.livePacing;

  // 1. Energy & Pacing Fit (0..30)
  let energyPacing = modePacing.trim().length > 10 ? 24 : 10;
  if (pro.zeroJargonPledge) energyPacing += 6;

  // 2. Communication Style & Channel Fit (0..25)
  const wantedStyles = seeker.preferredStyles.length
    ? seeker.preferredStyles
    : (["warm_reflective"] as CommunicationStyleId[]);
  const matchedStyles = wantedStyles.filter((s) => pro.communicationStyles.includes(s));
  const styleRatio = matchedStyles.length / wantedStyles.length;

  const wantedChannels = seeker.preferredChannels.length
    ? seeker.preferredChannels
    : (["Video"] as CommunicationChannel[]);
  const matchedChannels = wantedChannels.filter((c) => pro.communicationChannels.includes(c));
  const channelRatio = matchedChannels.length / wantedChannels.length;

  const communication = Math.round(styleRatio * 17 + channelRatio * 8);

  // 3. Neurodivergent Lived & Clinical Familiarity (0..30)
  const domains = seeker.sdaDomains.length
    ? seeker.sdaDomains
    : (["adhd", "executive_function"] as NeuroDomainId[]);
  let domainScoreSum = 0;
  const strongDomains: Array<{ id: NeuroDomainId; score: number; lived: boolean }> = [];

  for (const d of domains) {
    const depth = Math.max(0, Math.min(5, Number(pro.neuroFamiliarity[d] ?? 0)));
    const isLived = pro.livedDomains.includes(d);
    const weight = (depth / 5) * (isLived ? 1.0 : 0.85);
    domainScoreSum += weight;
    if (depth >= 3) {
      strongDomains.push({ id: d, score: depth, lived: isLived });
    }
  }
  const neuroFamiliarity = Math.min(30, Math.round((domainScoreSum / domains.length) * 30));

  // 4. Trust, Accessibility & Active Urgent Readiness (0..15)
  const badge = getTrustBadge(pro.verificationStatus, pro.roleKind, pro.credential);
  const activeUrgentBlock = isUrgentWindowActiveNow(pro.urgentPledges, now);
  let accessibilityTrust = badge.isVerified ? 9 : 4;
  if (pro.acceptingClients) accessibilityTrust += 2;
  if (pro.slidingScale || pro.remoteAvailable) accessibilityTrust += 2;
  if (activeUrgentBlock) accessibilityTrust += 2;
  accessibilityTrust = Math.min(15, accessibilityTrust);

  const overallScore = Math.max(
    18,
    Math.min(99, energyPacing + communication + neuroFamiliarity + accessibilityTrust),
  );

  const reasons: string[] = [];
  const modeLabel = mode === "love" ? "Love (1–4)" : mode === "here" ? "Here (5–6)" : "Live (7–10)";
  if (modePacing.trim()) {
    reasons.push(`Tuned for your ${modeLabel} pace: ${modePacing}`);
  }
  if (matchedStyles.length > 0) {
    const label =
      COMMUNICATION_STYLES.find((s) => s.id === matchedStyles[0])?.label ?? matchedStyles[0];
    reasons.push(
      `Matches your style (${label}${pro.zeroJargonPledge ? " — zero clinical jargon" : ""})`,
    );
  }
  if (strongDomains.length > 0) {
    const top = strongDomains.sort((a, b) => b.score - a.score).slice(0, 2);
    const names = top
      .map((item) => {
        const meta = NEURO_DOMAINS.find((n) => n.id === item.id);
        return `${meta?.label ?? item.id}${item.lived ? " (lived experience)" : ""}`;
      })
      .join(" & ");
    reasons.push(`Deep familiarity in ${names}`);
  }
  if (activeUrgentBlock) {
    reasons.push("On-call right now inside their pledged Urgent Check-In window");
  }

  return {
    overallScore,
    energyPacing,
    communication,
    neuroFamiliarity,
    accessibilityTrust,
    reasons: reasons.slice(0, 4),
    activeUrgentBlock,
  };
}

/**
 * Compiled Unified Directory Seeds:
 * - Founding 5 L.E.E. Seats (20s Explorer, 30s Educator, 40s Educator, 50s Entrepreneur, Bridge-Supported Incarcerated Advocate)
 * - 3 Non-Licensed Coaches
 * - 3 State-Licensed Therapists & Doctors
 */
export const SEED_PRACTITIONERS: PractitionerProfile[] = [
  // ── FOUNDING 5 L.E.E. SEATS (NON-LICENSED) ──────────────────────────────────
  {
    userId: "seed-lee-20s-maya",
    displayName: "Maya Lin — 20s Founding L.E.E.",
    roleKind: "lee",
    seatBadge: "20s Voice",
    specialtyTag: "Dubblee & Nquizzy Focus",
    headline: "Early-Career & Young Adult ADHD Navigation (Non-Clinical Peer Guide)",
    bio: "Diagnosed at 22 while barely holding down my first job. I help 20-somethings break task freeze with Dubblee body-doubling, Nquizzy self-discovery, and zero-shame starting rituals.",
    locationCity: "Austin",
    locationState: "TX",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$35 / peer check-in · Community sponsored slots",
    lovePacing: "Text first, camera off, pick one tiny win so today feels survivable.",
    herePacing: "Co-working sit session + breaking down tomorrow's first 15 minutes.",
    livePacing: "Fast job-hunt or study sprint using body-doubling momentum.",
    communicationStyles: ["direct_action", "visual_story"],
    communicationChannels: ["Text", "Video", "Voice"],
    neuroFamiliarity: {
      adhd: 5,
      executive_function: 5,
      rejection_sensitivity: 4,
      impostor_syndrome: 4,
      social_anxiety: 4,
    },
    livedDomains: ["adhd", "executive_function", "rejection_sensitivity"],
    credential: {
      pathway: "lee",
      licenseType: "",
      licenseNumber: "",
      issuingState: "TX",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "3F Strategies / FreeWay thru LeeWay Founding LEE",
      certificationId: "3F-LEE-20S-01",
      isFoundingLee: true,
      nonClinicalAttested: true,
      reviewStatus: "certified_lee",
    },
    verificationStatus: "certified_lee",
    urgentPhone: "+15125550112",
    urgentPledges: [
      { id: "p-lee-20s-1", dayOfWeek: 1, startTime: "09:00", endTime: "21:00", timezone: "America/Chicago", channel: "sms", isActive: true },
      { id: "p-lee-20s-2", dayOfWeek: 3, startTime: "18:00", endTime: "21:00", timezone: "America/Chicago", channel: "sms", isActive: true },
    ],
    yieldPoints: 240, // Explorer tier (0-399)
    featuredBoost: false,
    directoryVisible: true,
  },
  {
    userId: "seed-lee-30s-devon",
    displayName: "Devon Brooks — 30s Founding L.E.E.",
    roleKind: "lee",
    seatBadge: "30s Voice",
    specialtyTag: "Timelee & ImposterLi Focus",
    headline: "Building Businesses & Unlearning Burnout in Your 30s",
    bio: "Built two companies while secretly drowning in time blindness and impostor syndrome. Uses Timelee pacing and ImposterLi reflection so ambitious minds stop burning out.",
    locationCity: "Dallas",
    locationState: "TX",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$50 / peer session · Sliding scale open",
    lovePacing: "Pause the hustle noise — honest breath and resetting one realistic boundary.",
    herePacing: "Calibrate your week with Timelee blocks + drop the invisible mask.",
    livePacing: "Direct builder brainstorm — turn 12 half-ideas into one shipped priority.",
    communicationStyles: ["direct_action", "warm_reflective"],
    communicationChannels: ["Video", "Text", "Voice"],
    neuroFamiliarity: {
      adhd: 5,
      impostor_syndrome: 5,
      executive_function: 5,
      ocpd: 4,
      rejection_sensitivity: 4,
    },
    livedDomains: ["adhd", "impostor_syndrome", "executive_function"],
    credential: {
      pathway: "lee",
      licenseType: "",
      licenseNumber: "",
      issuingState: "TX",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "3F Strategies / FreeWay thru LeeWay Founding LEE",
      certificationId: "3F-LEE-30S-02",
      isFoundingLee: true,
      nonClinicalAttested: true,
      reviewStatus: "certified_lee",
    },
    verificationStatus: "certified_lee",
    urgentPhone: "+12145550134",
    urgentPledges: [
      { id: "p-lee-30s-1", dayOfWeek: 2, startTime: "17:00", endTime: "20:00", timezone: "America/Chicago", channel: "both", isActive: true },
      { id: "p-lee-30s-2", dayOfWeek: 4, startTime: "17:00", endTime: "20:00", timezone: "America/Chicago", channel: "both", isActive: true },
    ],
    yieldPoints: 580, // Educator tier (400-999)
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-lee-40s-tanya",
    displayName: "Tanya Morales — 40s Founding L.E.E.",
    roleKind: "lee",
    seatBadge: "40s Voice",
    specialtyTag: "Reflexsion & PromptMe Parent Focus",
    headline: "Late-Discovery Clarity & Neurodivergent Family Rhythms",
    bio: "Discovered my own ADHD at 41 right alongside my kids. Helps parents and late-discovery adults process grief, build visual Reflexsion boards, and bring peace back home.",
    locationCity: "Denver",
    locationState: "CO",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$55 / peer session · Parent & family friendly",
    lovePacing: "Warm, gentle reflection — safe place to put down the parent guilt first.",
    herePacing: "WeTalk translation practice + one calmer home rhythm for the week.",
    livePacing: "Action plan for school accommodations, chore flow, and family repair.",
    communicationStyles: ["warm_reflective", "visual_story"],
    communicationChannels: ["Video", "Voice", "Text"],
    neuroFamiliarity: {
      adhd: 5,
      rejection_sensitivity: 5,
      trauma: 4,
      sensory_processing: 4,
      autism: 4,
      collecting: 3,
    },
    livedDomains: ["adhd", "rejection_sensitivity", "trauma"],
    credential: {
      pathway: "lee",
      licenseType: "",
      licenseNumber: "",
      issuingState: "CO",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "3F Strategies / FreeWay thru LeeWay Founding LEE",
      certificationId: "3F-LEE-40S-03",
      isFoundingLee: true,
      nonClinicalAttested: true,
      reviewStatus: "certified_lee",
    },
    verificationStatus: "certified_lee",
    urgentPhone: "+13035550156",
    urgentPledges: [
      { id: "p-lee-40s-1", dayOfWeek: 1, startTime: "08:00", endTime: "20:00", timezone: "America/Denver", channel: "both", isActive: true },
      { id: "p-lee-40s-2", dayOfWeek: 3, startTime: "18:00", endTime: "20:30", timezone: "America/Denver", channel: "sms", isActive: true },
    ],
    yieldPoints: 720, // Educator tier (400-999)
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-lee-50s-marcus",
    displayName: "Marcus Vance — 50s Founding L.E.E.",
    roleKind: "lee",
    seatBadge: "50s Voice",
    specialtyTag: "LRM Vault & 3F Strategies Focus",
    headline: "Legacy Builder & Lived-Experience Mentor (3F Strategies Founding LEE)",
    bio: "Undiagnosed until 44 after decades of quiet struggle. Mentors founders, men, and families on anchoring core relationships inside LRM Vault and turning lived storms into lasting legacy.",
    locationCity: "Houston",
    locationState: "TX",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$65 / mentor session · Community sponsorship available",
    lovePacing: "Real talk & breathing room — text me before a call if speaking feels too heavy.",
    herePacing: "Cut the 10-item list to the 2 real relationship moves that anchor your week.",
    livePacing: "Direct & fast legacy sprint to ship the work that matters most.",
    communicationStyles: ["direct_action", "visual_story"],
    communicationChannels: ["Text", "Voice", "Video"],
    neuroFamiliarity: {
      adhd: 5,
      executive_function: 5,
      reentry_advocacy: 5,
      impostor_syndrome: 5,
      rejection_sensitivity: 4,
      trauma: 4,
      collecting: 4,
    },
    livedDomains: ["adhd", "executive_function", "reentry_advocacy", "impostor_syndrome"],
    credential: {
      pathway: "lee",
      licenseType: "",
      licenseNumber: "",
      issuingState: "TX",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "3F Strategies / FreeWay thru LeeWay Founding LEE",
      certificationId: "3F-LEE-50S-04",
      isFoundingLee: true,
      nonClinicalAttested: true,
      reviewStatus: "certified_lee",
    },
    verificationStatus: "certified_lee",
    urgentPhone: "+17135550192",
    urgentPledges: [
      { id: "p-lee-50s-1", dayOfWeek: 1, startTime: "07:00", endTime: "22:00", timezone: "America/Chicago", channel: "both", isActive: true },
      { id: "p-lee-50s-2", dayOfWeek: 5, startTime: "16:00", endTime: "20:00", timezone: "America/Chicago", channel: "sms", isActive: true },
    ],
    yieldPoints: 1240, // Entrepreneur / Founding Pro tier (1000+)
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-lee-bridge-ray",
    displayName: "Ray Carter & Bridge Partner — Advocate L.E.E.",
    roleKind: "lee",
    seatBadge: "Incarcerated Advocate Voice · Bridge-Supported L.E.E.",
    specialtyTag: "Advocacy Intellect & GatherLe Focus",
    headline: "Lived Justice & Self-Advocacy Support via Outside Bridge Partner",
    bio: "Inside voice paired with a dedicated outside 3F Bridge Partner for scheduling and GatherLe document readiness. Helping people navigate re-entry, family reconnection, and undiagnosed brain wiring without shame.",
    locationCity: "San Antonio",
    locationState: "TX",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "Community Sponsored · Bridge Partner Coordinated",
    lovePacing: "Grounded non-judgmental witness — coordinated calmly through your Bridge Partner.",
    herePacing: "Step-by-step GatherLe document checklist + realistic re-entry survival plan.",
    livePacing: "Clear self-advocacy prep and weekly accountability milestones.",
    communicationStyles: ["direct_action", "warm_reflective"],
    communicationChannels: ["Text", "Voice", "Video"],
    neuroFamiliarity: {
      reentry_advocacy: 5,
      trauma: 5,
      adhd: 5,
      rejection_sensitivity: 4,
      executive_function: 4,
    },
    livedDomains: ["reentry_advocacy", "trauma", "adhd"],
    credential: {
      pathway: "lee",
      licenseType: "",
      licenseNumber: "",
      issuingState: "TX",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "3F Strategies / FreeWay thru LeeWay Founding LEE",
      certificationId: "3F-LEE-BRIDGE-05",
      isFoundingLee: true,
      nonClinicalAttested: true,
      reviewStatus: "certified_lee",
    },
    verificationStatus: "certified_lee",
    urgentPhone: "+12105550177",
    urgentPledges: [
      { id: "p-lee-br-1", dayOfWeek: 2, startTime: "18:00", endTime: "20:00", timezone: "America/Chicago", channel: "sms", isActive: true },
      { id: "p-lee-br-2", dayOfWeek: 4, startTime: "18:00", endTime: "20:00", timezone: "America/Chicago", channel: "sms", isActive: true },
    ],
    yieldPoints: 510, // Educator tier
    featuredBoost: true,
    directoryVisible: true,
  },

  // ── NON-LICENSED COACHES (3 PROFILES) ────────────────────────────────────────
  {
    userId: "seed-coach-jordan-kim",
    displayName: "Jordan Kim, ACC",
    roleKind: "coach",
    specialtyTag: "Executive Function & Sensory Coach",
    headline: "Executive Function & Sensory-Friendly Workflow Coach (Non-Clinical)",
    bio: "ICF & ADDCA certified coach helping AuDHD adults and parents build gentle calendars, money routines, and camera-optional check-ins.",
    locationCity: "Chicago",
    locationState: "IL",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: false,
    zeroJargonPledge: true,
    rateLabel: "$95 / coaching session",
    lovePacing: "Camera optional, low-stim 25-minute check-in + written recap afterward.",
    herePacing: "Clean step-by-step calendar reset + sensory buffer planning.",
    livePacing: "Action kickoff + 48-hour text follow-through nudge.",
    communicationStyles: ["direct_action", "warm_reflective"],
    communicationChannels: ["Video", "Text"],
    neuroFamiliarity: {
      autism: 5,
      sensory_processing: 5,
      executive_function: 5,
      adhd: 4,
      learning_differences: 4,
      social_anxiety: 4,
      ocpd: 4,
    },
    livedDomains: ["autism", "sensory_processing", "executive_function"],
    credential: {
      pathway: "coach",
      licenseType: "",
      licenseNumber: "",
      issuingState: "IL",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "PAAC / ADDCA ADHD Coach",
      certificationId: "ICF-ACC-77219",
      isFoundingLee: false,
      nonClinicalAttested: true,
      reviewStatus: "verified_coach",
    },
    verificationStatus: "verified_coach",
    urgentPhone: "+13125550164",
    urgentPledges: [
      { id: "p-coach-jk", dayOfWeek: 1, startTime: "09:00", endTime: "21:00", timezone: "America/Chicago", channel: "sms", isActive: true },
    ],
    yieldPoints: 540,
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-coach-priya-nair",
    displayName: "Priya Nair, PCC",
    roleKind: "coach",
    specialtyTag: "Neurodivergent Business Coach",
    headline: "ADHD Founder & Blueprint Strategy Coach (Non-Clinical)",
    bio: "Works alongside Blueprint (bp.promptme.ai) and Udget to help creative entrepreneurs price fairly, finish proposals, and stop abandoning profitable work at 80%.",
    locationCity: "Seattle",
    locationState: "WA",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$110 / coaching session · Starter packs available",
    lovePacing: "Protect energy first — park non-urgent deliverables without guilt.",
    herePacing: "Visual one-page business bottleneck map + two concrete client moves.",
    livePacing: "High-leverage pricing, offer, and proposal sprint with tight follow-through.",
    communicationStyles: ["direct_action", "visual_story"],
    communicationChannels: ["Video", "Voice", "Text"],
    neuroFamiliarity: {
      adhd: 5,
      executive_function: 5,
      impostor_syndrome: 5,
      ocpd: 4,
      learning_differences: 3,
    },
    livedDomains: ["adhd", "impostor_syndrome"],
    credential: {
      pathway: "coach",
      licenseType: "",
      licenseNumber: "",
      issuingState: "WA",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "ICF (ACC / PCC / MCC)",
      certificationId: "ICF-PCC-89412",
      isFoundingLee: false,
      nonClinicalAttested: true,
      reviewStatus: "verified_coach",
    },
    verificationStatus: "verified_coach",
    urgentPledges: [
      { id: "p-coach-pn", dayOfWeek: 3, startTime: "16:00", endTime: "19:00", timezone: "America/Los_Angeles", channel: "sms", isActive: true },
    ],
    yieldPoints: 620,
    featuredBoost: false,
    directoryVisible: true,
  },
  {
    userId: "seed-coach-caleb-harris",
    displayName: "Caleb Harris, CLC",
    roleKind: "coach",
    specialtyTag: "ADHD Life & Habits Coach",
    headline: "Daily Rhythm, Sleep & Accountability Coach (Non-Clinical)",
    bio: "Practical accountability for adults who buy every planner and quit by Thursday. Simple morning anchors, phone boundaries, and shame-free resets.",
    locationCity: "Nashville",
    locationState: "TN",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$75 / coaching session",
    lovePacing: "Zero lecture — reset tonight's sleep and tomorrow's first hour.",
    herePacing: "Build a repeatable 3-anchor day tailored to your actual energy.",
    livePacing: "Fast habit stacking and honest daily text check-ins.",
    communicationStyles: ["direct_action", "warm_reflective"],
    communicationChannels: ["Text", "Voice", "Video"],
    neuroFamiliarity: {
      adhd: 5,
      executive_function: 5,
      collecting: 4,
      social_anxiety: 3,
    },
    livedDomains: ["adhd", "executive_function"],
    credential: {
      pathway: "coach",
      licenseType: "",
      licenseNumber: "",
      issuingState: "TN",
      npiNumber: "",
      npiLookupStatus: "not_checked",
      certificationOrg: "NBHWC Health & Wellness Coach",
      certificationId: "NBHWC-44108",
      isFoundingLee: false,
      nonClinicalAttested: true,
      reviewStatus: "verified_coach",
    },
    verificationStatus: "verified_coach",
    urgentPledges: [],
    yieldPoints: 360,
    featuredBoost: false,
    directoryVisible: true,
  },

  // ── STATE-LICENSED THERAPISTS & DOCTORS (3 PROFILES) ─────────────────────────
  {
    userId: "seed-pro-elena-morales",
    displayName: "Dr. Elena Morales, PsyD",
    roleKind: "licensed",
    specialtyTag: "Adult ADHD & Late-Discovery Psychology",
    headline: "Neuro-Affirming Adult ADHD & Late-Discovery Psychologist",
    bio: "14 years helping late-diagnosed adults untangle masking, RSD, and perfectionism without sterile clinical worksheets. Visual maps and honest conversation first.",
    locationCity: "Austin",
    locationState: "TX",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$145 / session · Sliding scale slots open",
    lovePacing: "Slow grounding first — zero homework if your battery is under 4.",
    herePacing: "20-minute visual brain map + one small weekly experiment.",
    livePacing: "Clear strategic priorities + protecting against overcommit burnout.",
    communicationStyles: ["warm_reflective", "visual_story"],
    communicationChannels: ["Video", "Text", "Voice"],
    neuroFamiliarity: {
      adhd: 5,
      executive_function: 5,
      rejection_sensitivity: 5,
      impostor_syndrome: 4,
      trauma: 5,
      autism: 4,
      ocpd: 4,
    },
    livedDomains: ["adhd", "rejection_sensitivity"],
    credential: {
      pathway: "licensed",
      licenseType: "PsyD",
      licenseNumber: "TX-PSY-38491",
      issuingState: "TX",
      npiNumber: "1234567893",
      npiLookupStatus: "matched",
      npiProviderName: "MORALES, ELENA",
      npiTaxonomy: "Clinical Psychologist",
      npiState: "TX",
      certificationOrg: "Texas State Board of Examiners of Psychologists",
      certificationId: "TX-PSY-38491",
      isFoundingLee: false,
      nonClinicalAttested: false,
      reviewStatus: "verified_license",
    },
    verificationStatus: "verified_license",
    urgentPhone: "+15125550148",
    urgentPledges: [
      { id: "p-lic-em-1", dayOfWeek: 1, startTime: "08:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
      { id: "p-lic-em-2", dayOfWeek: 2, startTime: "18:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
    ],
    yieldPoints: 1120,
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-pro-darius-bennett",
    displayName: "Darius Bennett, LCSW",
    roleKind: "licensed",
    specialtyTag: "Men's Masking, Trauma & Couples",
    headline: "Men's Neurodivergent Masking, Trauma & Relationship Therapist",
    bio: "Helps masked men, fathers, and couples replace silent shutdowns with honest check-ins. Speaks plain English and builds real-world relationship rhythms.",
    locationCity: "Atlanta",
    locationState: "GA",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$135 / session · Insurance superbill ready",
    lovePacing: "Zero judgment, slow space to exhale before talking about fixes.",
    herePacing: "Clear reflection on relationship friction + one practical script for home.",
    livePacing: "Direct challenge + concrete weekly relationship & work boundaries.",
    communicationStyles: ["direct_action", "warm_reflective"],
    communicationChannels: ["Video", "Voice", "In person"],
    neuroFamiliarity: {
      adhd: 5,
      trauma: 5,
      rejection_sensitivity: 5,
      social_anxiety: 4,
      impostor_syndrome: 5,
      reentry_advocacy: 4,
    },
    livedDomains: ["adhd", "trauma"],
    credential: {
      pathway: "licensed",
      licenseType: "LCSW",
      licenseNumber: "GA-CSW006412",
      issuingState: "GA",
      npiNumber: "1982736459",
      npiLookupStatus: "matched",
      npiProviderName: "BENNETT, DARIUS",
      npiTaxonomy: "Clinical Social Worker",
      npiState: "GA",
      certificationOrg: "Georgia Composite Board of Professional Counselors",
      certificationId: "GA-CSW006412",
      isFoundingLee: false,
      nonClinicalAttested: false,
      reviewStatus: "verified_license",
    },
    verificationStatus: "verified_license",
    urgentPhone: "+14045550133",
    urgentPledges: [
      { id: "p-lic-db", dayOfWeek: 4, startTime: "18:00", endTime: "21:00", timezone: "America/New_York", channel: "call", isActive: true },
    ],
    yieldPoints: 760,
    featuredBoost: false,
    directoryVisible: true,
  },
  {
    userId: "seed-pro-samira-patel-md",
    displayName: "Dr. Samira Patel, MD",
    roleKind: "licensed",
    specialtyTag: "Board-Certified Psychiatrist · Medication & Sleep",
    headline: "Adult ADHD Psychiatry, Medication Clarity & Sleep Care",
    bio: "Translates pharmacology into plain English so you actually understand what helps, what drains sleep, and how to partner calmly with medical care without rushed 7-minute visits.",
    locationCity: "San Diego",
    locationState: "CA",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: false,
    zeroJargonPledge: true,
    rateLabel: "$210 / medical consult · Superbill ready",
    lovePacing: "Calm, unhurried medical review — track sensitivities gently without rushing dosage changes.",
    herePacing: "Structured sleep + focus baseline review + clear side-effect roadmap.",
    livePacing: "Crisp evidence-backed medical evaluation + coordinated therapist/coach notes.",
    communicationStyles: ["direct_action", "warm_reflective"],
    communicationChannels: ["Video", "In person"],
    neuroFamiliarity: {
      adhd: 5,
      autism: 4,
      sensory_processing: 4,
      social_anxiety: 5,
      trauma: 4,
      ocpd: 4,
    },
    livedDomains: [],
    credential: {
      pathway: "licensed",
      licenseType: "MD",
      licenseNumber: "CA-A162904",
      issuingState: "CA",
      npiNumber: "1003000126",
      npiLookupStatus: "matched",
      npiProviderName: "PATEL, SAMIRA MD",
      npiTaxonomy: "Psychiatry & Neurology",
      npiState: "CA",
      certificationOrg: "Medical Board of California",
      certificationId: "CA-A162904",
      isFoundingLee: false,
      nonClinicalAttested: false,
      reviewStatus: "verified_license",
    },
    verificationStatus: "verified_license",
    urgentPledges: [
      { id: "p-lic-sp", dayOfWeek: 2, startTime: "17:00", endTime: "19:00", timezone: "America/Los_Angeles", channel: "call", isActive: true },
    ],
    yieldPoints: 910,
    featuredBoost: true,
    directoryVisible: true,
  },
];
