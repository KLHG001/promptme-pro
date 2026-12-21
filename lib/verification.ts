import type { PractitionerRoleKind } from "@/lib/mirroredIntake";

export type VerificationStatus =
  | "unverified"
  | "pending_review"
  | "npi_matched_pending_board"
  | "verified_license"
  | "verified_coach"
  | "certified_lee"
  | "rejected";

export interface CredentialRecord {
  pathway: PractitionerRoleKind;
  licenseType: string;
  licenseNumber: string;
  issuingState: string;
  npiNumber: string;
  npiLookupStatus: "not_checked" | "matched" | "state_mismatch" | "not_found" | "error";
  npiProviderName?: string;
  npiTaxonomy?: string;
  npiState?: string;
  certificationOrg: string;
  certificationId: string;
  isFoundingLee: boolean;
  nonClinicalAttested: boolean;
  reviewStatus: VerificationStatus;
}

export const LICENSE_TYPES = [
  "LCSW",
  "LPC",
  "LMFT",
  "PsyD",
  "PhD",
  "MD",
  "DO",
  "PMHNP",
  "LMHC",
  "Other State License",
] as const;

export const COACH_CERT_ORGS = [
  "ICF (ACC / PCC / MCC)",
  "PAAC / ADDCA ADHD Coach",
  "NBHWC Health & Wellness Coach",
  "Certified Peer Support Specialist",
  "3F Strategies / FreeWay thru LeeWay Founding LEE",
] as const;

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY","DC",
] as const;

/** Validate a 10-digit US NPI number using CMS Luhn algorithm (prefix 80840). */
export function isValidNpiFormat(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (!/^[12]\d{9}$/.test(digits)) return false;
  const prefixed = `80840${digits}`;
  let sum = 0;
  let alt = false;
  for (let i = prefixed.length - 1; i >= 0; i--) {
    let n = Number(prefixed[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export interface TrustBadgeInfo {
  label: string;
  scopeTag: string;
  detailTag?: string;
  tone: "emerald" | "teal" | "amber" | "slate";
  isVerified: boolean;
  disclaimer: string;
}

export function getTrustBadge(
  status: VerificationStatus,
  roleKind: PractitionerRoleKind,
  credential?: Pick<CredentialRecord, "licenseType" | "issuingState" | "isFoundingLee">,
): TrustBadgeInfo {
  const licenseDetail =
    credential?.licenseType && credential?.issuingState
      ? `${credential.licenseType} · ${credential.issuingState}`
      : undefined;

  switch (status) {
    case "verified_license":
      return {
        label: "Verified State License ✓",
        scopeTag: licenseDetail ? `Clinical & Medical · ${licenseDetail}` : "State-Licensed Clinical Care",
        detailTag: licenseDetail,
        tone: "emerald",
        isVerified: true,
        disclaimer: "Active NPI & state license reviewed. Independent licensed practitioner.",
      };
    case "verified_coach":
      return {
        label: "Verified Coach ✓",
        scopeTag: "Non-Clinical Coaching",
        tone: "teal",
        isVerified: true,
        disclaimer: "Coaching & practical strategy support — non-clinical guidance.",
      };
    case "certified_lee":
      return {
        label: "Certified L.E.E. ✓",
        scopeTag: "Non-Clinical Lived Experience Guidance",
        tone: "amber",
        isVerified: true,
        disclaimer:
          "Non-clinical Lived Experience Expert (3F Strategies / FreeWay thru LeeWay) — not therapy or medical care.",
      };
    case "npi_matched_pending_board":
      return {
        label: "NPI Matched · State Review Pending",
        scopeTag: licenseDetail ? `Pending State Check · ${licenseDetail}` : "Pending State Board Check",
        detailTag: licenseDetail,
        tone: "amber",
        isVerified: false,
        disclaimer: "CMS NPPES active NPI confirmed; final state board cross-check queued.",
      };
    case "pending_review":
      return {
        label:
          roleKind === "lee"
            ? "LEE Review Pending"
            : roleKind === "coach"
              ? "Coach Verification Pending"
              : "Pending Verification",
        scopeTag:
          roleKind === "licensed"
            ? "Clinical Verification Queued"
            : "Non-Clinical Verification Queued",
        tone: "amber",
        isVerified: false,
        disclaimer: "Submitted credentials are in admin review before public directory listing.",
      };
    default:
      return {
        label: "Unverified Draft",
        scopeTag: "Draft Profile",
        tone: "slate",
        isVerified: false,
        disclaimer: "Complete onboarding & credential verification to earn a public trust badge.",
      };
  }
}
