/**
 * Yield Points & Ecosystem Mileage System for Track 3 Professionals & LEEs.
 * Aligns Tier status (Explorer -> Educator -> Entrepreneur / Founding Pro)
 * with MasterVault / Reflexsion coin mileage.
 */

export type YieldTier = "Explorer" | "Educator" | "Founding Pro";

export type YieldEventKey =
  | "mirrored_onboarding"
  | "credential_submitted"
  | "credential_verified"
  | "urgent_pledge_active"
  | "session_checkin_logged"
  | "urgent_support_fulfilled";

export interface YieldEvent {
  id: string;
  eventKey: YieldEventKey;
  label: string;
  points: number;
  refId: string;
  createdAt: string;
}

export const YIELD_RULES: Record<YieldEventKey, { label: string; points: number }> = {
  mirrored_onboarding: { label: "Completed Mirrored Nquizzy Intake", points: 100 },
  credential_submitted: { label: "Submitted Credential / LEE Verification", points: 150 },
  credential_verified: { label: "Earned Verified Trust Badge", points: 250 },
  urgent_pledge_active: { label: "Active Weekly Urgent Support Pledge", points: 50 },
  session_checkin_logged: { label: "Logged Member Session Check-In", points: 40 },
  urgent_support_fulfilled: { label: "Fulfilled Urgent Check-In Block", points: 75 },
};

export interface TierProgress {
  tier: YieldTier;
  displayTierLabel: string;
  points: number;
  mileageCoins: number;
  nextTier: YieldTier | null;
  pointsToNext: number;
  pct: number;
  featuredBoostUnlocked: boolean;
}

export function getTierProgress(points: number, vaultCoinBalance = 0): TierProgress {
  const safePts = Math.max(0, Math.round(points));
  let tier: YieldTier = "Explorer";
  let displayTierLabel = "Explorer";
  let nextTier: YieldTier | null = "Educator";
  let floor = 0;
  let ceil = 400;

  if (safePts >= 1000) {
    tier = "Founding Pro";
    displayTierLabel = "Entrepreneur / Founding Pro";
    nextTier = null;
    floor = 1000;
    ceil = 1000;
  } else if (safePts >= 400) {
    tier = "Educator";
    displayTierLabel = "Educator";
    nextTier = "Founding Pro";
    floor = 400;
    ceil = 1000;
  }

  const pct = nextTier ? Math.min(100, Math.round(((safePts - floor) / (ceil - floor)) * 100)) : 100;

  return {
    tier,
    displayTierLabel,
    points: safePts,
    mileageCoins: safePts + Math.max(0, vaultCoinBalance),
    nextTier,
    pointsToNext: nextTier ? Math.max(0, ceil - safePts) : 0,
    pct,
    featuredBoostUnlocked: safePts >= 400,
  };
}
