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
  const wantedStyles = seeker.preferredStyles.length ? seeker.preferredStyles : (["warm_reflective"] as CommunicationStyleId[]);
  const matchedStyles = wantedStyles.filter((s) => pro.communicationStyles.includes(s));
  const styleRatio = matchedStyles.length / wantedStyles.length;

  const wantedChannels = seeker.preferredChannels.length ? seeker.preferredChannels : (["Video"] as CommunicationChannel[]);
  const matchedChannels = wantedChannels.filter((c) => pro.communicationChannels.includes(c));
  const channelRatio = matchedChannels.length / wantedChannels.length;

  const communication = Math.round(styleRatio * 17 + channelRatio * 8);

  // 3. Neurodivergent Lived & Clinical Familiarity (0..30)
  const domains = seeker.sdaDomains.length ? seeker.sdaDomains : (["adhd", "executive_function"] as NeuroDomainId[]);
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
  const badge = getTrustBadge(pro.verificationStatus, pro.roleKind);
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
    const label = COMMUNICATION_STYLES.find((s) => s.id === matchedStyles[0])?.label ?? matchedStyles[0];
    reasons.push(`Matches your style (${label}${pro.zeroJargonPledge ? " — zero clinical jargon" : ""})`);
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

/** Baseline verified practitioners & Founding L.E.E.s so seekers can match immediately. */
export const SEED_PRACTITIONERS: PractitionerProfile[] = [
  {
    userId: "seed-pro-elena-morales",
    displayName: "Dr. Elena Morales, PsyD",
    roleKind: "licensed",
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
      { id: "p1", dayOfWeek: 1, startTime: "08:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
      { id: "p2", dayOfWeek: 2, startTime: "18:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
      { id: "p3", dayOfWeek: 4, startTime: "18:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
    ],
    yieldPoints: 1120,
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-pro-marcus-vance",
    displayName: "Marcus Vance — Founding L.E.E.",
    roleKind: "lee",
    headline: "3F Strategies & FreeWay thru LeeWay Founding Peer Guide",
    bio: "Undiagnosed until 39. Walked through re-entry, rebuilding family trust, and building a business with severe time blindness. Non-clinical street-level lived guidance.",
    locationCity: "Houston",
    locationState: "TX",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: true,
    zeroJargonPledge: true,
    rateLabel: "$45 / peer session · Community sponsorship available",
    lovePacing: "Real talk & breathing room — text me before a call if speaking feels too heavy.",
    herePacing: "Cut the 10-item list to the 2 real moves that keep your week intact.",
    livePacing: "Direct & fast body-doubling sprint to get the hard thing shipped today.",
    communicationStyles: ["direct_action", "visual_story"],
    communicationChannels: ["Text", "Voice", "Video"],
    neuroFamiliarity: {
      adhd: 5,
      executive_function: 5,
      reentry_advocacy: 5,
      impostor_syndrome: 5,
      rejection_sensitivity: 4,
      trauma: 4,
      collecting: 3,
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
      certificationId: "3F-LEE-004",
      isFoundingLee: true,
      nonClinicalAttested: true,
      reviewStatus: "certified_lee",
    },
    verificationStatus: "certified_lee",
    urgentPhone: "+17135550192",
    urgentPledges: [
      { id: "p4", dayOfWeek: 1, startTime: "07:00", endTime: "22:00", timezone: "America/Chicago", channel: "sms", isActive: true },
      { id: "p5", dayOfWeek: 3, startTime: "17:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
      { id: "p6", dayOfWeek: 5, startTime: "16:00", endTime: "20:00", timezone: "America/Chicago", channel: "sms", isActive: true },
    ],
    yieldPoints: 890,
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-pro-jordan-kim",
    displayName: "Jordan Kim, ACC",
    roleKind: "coach",
    headline: "Executive Function & Sensory-Friendly Workflow Coach",
    bio: "ICF & ADDCA certified coach helping AuDHD founders and parents build gentle calendars, money routines, and camera-optional check-ins.",
    locationCity: "Chicago",
    locationState: "IL",
    remoteAvailable: true,
    acceptingClients: true,
    slidingScale: false,
    zeroJargonPledge: true,
    rateLabel: "$95 / coaching session",
    lovePacing: "Camera optional, low-stim 25-minute check-in + written recap afterward.",
    herePacing: "Clean step-by-step Notion/calendar reset + sensory buffer planning.",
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
      { id: "p7", dayOfWeek: 2, startTime: "18:00", endTime: "20:00", timezone: "America/Chicago", channel: "sms", isActive: true },
    ],
    yieldPoints: 540,
    featuredBoost: true,
    directoryVisible: true,
  },
  {
    userId: "seed-pro-darius-bennett",
    displayName: "Darius Bennett, LCSW",
    roleKind: "licensed",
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
      { id: "p8", dayOfWeek: 4, startTime: "18:00", endTime: "21:00", timezone: "America/New_York", channel: "call", isActive: true },
    ],
    yieldPoints: 760,
    featuredBoost: false,
    directoryVisible: true,
  },
];
