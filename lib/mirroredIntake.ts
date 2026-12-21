/**
 * Mirrored Nquizzy Onboarding & Track 3 Domain Model.
 * Mirrors Nquizzy SDA (`assessments.ts`) & Onboarding (`sections.ts`) so
 * Seeker needs and Practitioner/LEE pacing align without clinical jargon.
 */

export type MoodMode = "love" | "here" | "live";

export type PractitionerRoleKind = "licensed" | "coach" | "lee";

export type CommunicationStyleId = "direct_action" | "warm_reflective" | "visual_story";

export type CommunicationChannel = "Text" | "Voice" | "Video" | "In person";

export type NeuroDomainId =
  | "adhd"
  | "autism"
  | "executive_function"
  | "rejection_sensitivity"
  | "sensory_processing"
  | "impostor_syndrome"
  | "ocpd"
  | "social_anxiety"
  | "learning_differences"
  | "collecting"
  | "trauma"
  | "reentry_advocacy";

export interface NeuroDomainMeta {
  id: NeuroDomainId;
  label: string;
  emoji: string;
  nquizzyMirrorPrompt: string;
  practitionerMirrorPrompt: string;
}

export const MOOD_MODES: Array<{
  id: MoodMode;
  label: string;
  range: string;
  summary: string;
  bgClass: string;
  badgeClass: string;
  defaultScore: number;
}> = [
  {
    id: "love",
    label: "Love Mode",
    range: "1–4",
    summary: "Low battery, tender, or carrying heavy weight — needs warmth and low pressure.",
    bgClass: "bg-rose-50 border-rose-200 text-rose-900",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
    defaultScore: 3,
  },
  {
    id: "here",
    label: "Here Mode",
    range: "5–6",
    summary: "Grounded and steady — ready for clear thinking at a human pace.",
    bgClass: "bg-teal/5 border-teal/25 text-ink",
    badgeClass: "bg-teal/10 text-teal border-teal/25",
    defaultScore: 5,
  },
  {
    id: "live",
    label: "Live Mode",
    range: "7–10",
    summary: "High-voltage and ready to move — wants crisp action and momentum.",
    bgClass: "bg-slate-900 border-slate-800 text-white",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    defaultScore: 8,
  },
];

export function moodBandFromScore(score: number): MoodMode {
  if (score <= 4) return "love";
  if (score <= 6) return "here";
  return "live";
}

export const COMMUNICATION_STYLES: Array<{
  id: CommunicationStyleId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "direct_action",
    label: "Direct & action-focused",
    shortLabel: "Direct & Action",
    description: "Short sentences, clear next steps, body-doubling momentum — zero rambling.",
  },
  {
    id: "warm_reflective",
    label: "Warm & reflective",
    shortLabel: "Warm & Reflective",
    description: "Safe space first, gentle pacing, helps untangle feelings before planning.",
  },
  {
    id: "visual_story",
    label: "Visual & story-driven",
    shortLabel: "Visual & Story",
    description: "Whiteboards, analogies, lived stories, and plain-English mental maps.",
  },
];

export const COMMUNICATION_CHANNELS: CommunicationChannel[] = [
  "Text",
  "Voice",
  "Video",
  "In person",
];

/** Mirrors Nquizzy's live SDA checks + Trauma & Re-entry/Advocacy lived domains. */
export const NEURO_DOMAINS: NeuroDomainMeta[] = [
  {
    id: "adhd",
    label: "ADHD & Attention Rhythm",
    emoji: "🧠",
    nquizzyMirrorPrompt: "Focus, starting tasks, losing track of time, hyperfocus.",
    practitionerMirrorPrompt: "How my brain or practice works with non-linear attention & time blindness.",
  },
  {
    id: "executive_function",
    label: "Executive Function & Follow-Through",
    emoji: "⚙️",
    nquizzyMirrorPrompt: "Breaking big tasks into steps without freeze or overwhelm.",
    practitionerMirrorPrompt: "Scaffolding task initiation, sequencing, and realistic accountability.",
  },
  {
    id: "autism",
    label: "Autism & Pattern Communication",
    emoji: "🌈",
    nquizzyMirrorPrompt: "Direct literal clarity, sensory predictability, social battery.",
    practitionerMirrorPrompt: "Supporting direct low-masking communication and predictable session structure.",
  },
  {
    id: "rejection_sensitivity",
    label: "Rejection Sensitivity (RSD)",
    emoji: "💔",
    nquizzyMirrorPrompt: "Shame spirals, fear of letting people down, heavy reaction to feedback.",
    practitionerMirrorPrompt: "De-escalating shame spirals with honest, zero-judgment reflection.",
  },
  {
    id: "sensory_processing",
    label: "Sensory Processing",
    emoji: "🎧",
    nquizzyMirrorPrompt: "Noise, lighting, textures, nervous system recovery after overload.",
    practitionerMirrorPrompt: "Honoring sensory limits, camera-optional calls, and low-stim pacing.",
  },
  {
    id: "impostor_syndrome",
    label: "Impostor Syndrome & Self-Doubt",
    emoji: "🛡️",
    nquizzyMirrorPrompt: "Feeling like a fraud despite hard wins, hiding burnout.",
    practitionerMirrorPrompt: "Rebuilding self-trust around high-masking achievement and late discovery.",
  },
  {
    id: "ocpd",
    label: "Perfectionism & All-or-Nothing",
    emoji: "🔄",
    nquizzyMirrorPrompt: "Getting stuck on 'just right', rigid standards blocking action.",
    practitionerMirrorPrompt: "Helping perfectionistic minds ship 'good enough' safely.",
  },
  {
    id: "social_anxiety",
    label: "Social Battery & Connection",
    emoji: "💬",
    nquizzyMirrorPrompt: "Replaying conversations, dread before calls or unfamiliar rooms.",
    practitionerMirrorPrompt: "Text-first warmups and low-pressure relationship rebuilding.",
  },
  {
    id: "learning_differences",
    label: "Learning Differences (Dyslexia / Dyscalculia / Dyspraxia)",
    emoji: "📖",
    nquizzyMirrorPrompt: "Reading fatigue, numbers/money fog, coordination, audio preference.",
    practitionerMirrorPrompt: "Voice-first summaries, visual budgets, and non-text-heavy workflows.",
  },
  {
    id: "collecting",
    label: "Holdings, Stuff & Letting Go",
    emoji: "📦",
    nquizzyMirrorPrompt: "Emotional attachment to belongings, cluttered spaces, decision fatigue.",
    practitionerMirrorPrompt: "Shame-free sorting and story-respecting declutter support.",
  },
  {
    id: "trauma",
    label: "Trauma & Late-Discovery Grief",
    emoji: "🕊️",
    nquizzyMirrorPrompt: "Carrying years of misunderstanding before anyone explained your wiring.",
    practitionerMirrorPrompt: "Grounding around late-diagnosis grief, nervous-system safety, and trust.",
  },
  {
    id: "reentry_advocacy",
    label: "Re-entry & Practical Advocacy",
    emoji: "🧭",
    nquizzyMirrorPrompt: "Rebuilding structure after major life transitions, work, or legal hurdles.",
    practitionerMirrorPrompt: "FreeWay thru LeeWay style navigation, structure, and street-level advocacy.",
  },
];

export const PACE_OPTIONS_BY_MODE: Record<MoodMode, string[]> = {
  love: [
    "Gentle grounding first — zero pressure on action lists today",
    "Listen closely, name one tiny relief step, protect their nervous system",
    "Quiet text-based check-in before asking them to speak on video",
  ],
  here: [
    "Balanced 20-minute reflection + 1–2 concrete experiments for the week",
    "Map the real bottleneck cleanly on one visual page together",
    "Steady rhythm with clear check-ins and honest feedback",
  ],
  live: [
    "High-clarity sprint — lock priorities, cut noise, and build momentum fast",
    "Body-double kickoff + direct accountability check-ins between sessions",
    "Channel big energy into 1–3 high-leverage wins without burnout",
  ],
};
