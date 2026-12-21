import test from "node:test";
import assert from "node:assert/strict";
import { computeBrainFitMatch, SEED_PRACTITIONERS, type SeekerProfile } from "./matching";
import { isValidNpiFormat, getTrustBadge } from "./verification";
import { formatPledgeSummary, isUrgentWindowActiveNow, type UrgentPledgeBlock } from "./urgentPledge";
import { getTierProgress } from "./yieldPoints";

test("isValidNpiFormat checks CMS 10-digit Luhn checksum cleanly", () => {
  assert.equal(isValidNpiFormat("1234567893"), true);
  assert.equal(isValidNpiFormat("1234567890"), false);
  assert.equal(isValidNpiFormat("3234567893"), false); // must start with 1 or 2
  assert.equal(isValidNpiFormat("12345"), false);
});

test("getTrustBadge distinguishes Verified State License, Verified Coach, and non-clinical L.E.E.", () => {
  const lic = getTrustBadge("verified_license", "licensed");
  assert.equal(lic.label, "Verified State License ✓");
  assert.equal(lic.isVerified, true);

  const lee = getTrustBadge("certified_lee", "lee");
  assert.equal(lee.label, "Certified L.E.E. ✓");
  assert.match(lee.disclaimer, /non-clinical/i);

  const coach = getTrustBadge("verified_coach", "coach");
  assert.equal(coach.label, "Verified Coach ✓");
  assert.equal(coach.isVerified, true);
});

test("formatPledgeSummary groups matching hours & days into clean label", () => {
  const blocks: UrgentPledgeBlock[] = [
    { id: "1", dayOfWeek: 2, startTime: "18:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
    { id: "2", dayOfWeek: 4, startTime: "18:00", endTime: "21:00", timezone: "America/Chicago", channel: "both", isActive: true },
  ];
  assert.equal(formatPledgeSummary(blocks), "Pledged Urgent Window: Tue & Thu 6:00 PM – 9:00 PM CST");
});

test("isUrgentWindowActiveNow detects live pledged CST window accurately", () => {
  // Monday 2026-12-21 at 19:30 America/Chicago (CST = UTC-6 => 2026-12-22T01:30:00Z)
  const mondayEveningCst = new Date("2026-12-22T01:30:00.000Z");
  const blocks: UrgentPledgeBlock[] = [
    { id: "mon", dayOfWeek: 1, startTime: "18:00", endTime: "21:00", timezone: "America/Chicago", channel: "sms", isActive: true },
  ];
  assert.ok(isUrgentWindowActiveNow(blocks, mondayEveningCst));

  // Outside window (15:00 CST => 21:00Z)
  const mondayAfternoonCst = new Date("2026-12-21T21:00:00.000Z");
  assert.equal(isUrgentWindowActiveNow(blocks, mondayAfternoonCst), null);
});

test("computeBrainFitMatch scores aligned Nquizzy SDA profile higher with transparent reasons", () => {
  const seeker: SeekerProfile = {
    alias: "Tester",
    moodScore: 3,
    mode: "love",
    preferredStyles: ["direct_action", "visual_story"],
    preferredChannels: ["Text", "Video"],
    sdaDomains: ["adhd", "executive_function", "reentry_advocacy"],
    sourceLabel: "Test",
  };
  const lee = SEED_PRACTITIONERS.find((p) => p.userId === "seed-pro-marcus-vance")!;
  const coach = SEED_PRACTITIONERS.find((p) => p.userId === "seed-pro-jordan-kim")!;

  const leeScore = computeBrainFitMatch(seeker, lee, new Date("2026-12-22T01:30:00.000Z"));
  const coachScore = computeBrainFitMatch(seeker, coach, new Date("2026-12-22T01:30:00.000Z"));

  assert.ok(leeScore.overallScore > coachScore.overallScore);
  assert.ok(leeScore.reasons.some((r) => r.includes("Love (1–4)")));
  assert.ok(leeScore.activeUrgentBlock !== null);
});

test("getTierProgress computes Explorer -> Educator -> Founding Pro milestones", () => {
  assert.equal(getTierProgress(150).tier, "Explorer");
  assert.equal(getTierProgress(150).featuredBoostUnlocked, false);

  const edu = getTierProgress(450, 75);
  assert.equal(edu.tier, "Educator");
  assert.equal(edu.featuredBoostUnlocked, true);
  assert.equal(edu.mileageCoins, 525);

  const founder = getTierProgress(1050);
  assert.equal(founder.tier, "Founding Pro");
  assert.equal(founder.displayTierLabel, "Entrepreneur / Founding Pro");
  assert.equal(founder.pct, 100);
});
