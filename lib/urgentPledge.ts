/**
 * Dedicated Urgent Text / Call Pledge Scheduler & Non-Clinical 988/911 Guardrail.
 */

export interface UrgentPledgeBlock {
  id: string;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startTime: string; // "18:00"
  endTime: string; // "21:00"
  timezone: string; // IANA e.g. "America/Chicago"
  channel: "sms" | "call" | "both";
  isActive: boolean;
}

export const DAY_NAMES_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const SUPPORTED_TIMEZONES: Array<{ id: string; label: string; short: string }> = [
  { id: "America/Chicago", label: "Central (CST/CDT)", short: "CST" },
  { id: "America/New_York", label: "Eastern (EST/EDT)", short: "EST" },
  { id: "America/Denver", label: "Mountain (MST/MDT)", short: "MST" },
  { id: "America/Los_Angeles", label: "Pacific (PST/PDT)", short: "PST" },
];

export const URGENT_SAFETY_GUARDRAIL = {
  headline: "Non-Emergency Grounding & Priority Check-In Only",
  body: "Pledged urgent windows provide fast human grounding, practical de-escalation, and priority text/call check-ins. If you or someone nearby is experiencing a medical emergency, active self-harm risk, or immediate danger, call or text 988 (Suicide & Crisis Lifeline) or dial 911 immediately.",
};

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return h * 60 + m;
}

export function formatTime12h(hhmm: string): string {
  const [rawH, rawM] = hhmm.split(":").map(Number);
  if (!Number.isFinite(rawH) || !Number.isFinite(rawM)) return hhmm;
  const ampm = rawH >= 12 ? "PM" : "AM";
  const h = rawH % 12 || 12;
  const m = String(rawM).padStart(2, "0");
  return `${h}:${m} ${ampm}`;
}

export function shortTimezone(tz: string): string {
  return SUPPORTED_TIMEZONES.find((t) => t.id === tz)?.short ?? tz;
}

/** Formats weekly blocks into a readable summary like "Tue & Thu 6:00 PM – 9:00 PM CST". */
export function formatPledgeSummary(blocks: UrgentPledgeBlock[]): string {
  const active = blocks.filter((b) => b.isActive);
  if (active.length === 0) return "No urgent check-in windows pledged yet";

  const groups = new Map<string, number[]>();
  for (const b of active) {
    const key = `${b.startTime}|${b.endTime}|${b.timezone}`;
    const list = groups.get(key) ?? [];
    if (!list.includes(b.dayOfWeek)) list.push(b.dayOfWeek);
    groups.set(key, list);
  }

  const parts: string[] = [];
  for (const [key, days] of groups.entries()) {
    days.sort((a, b) => a - b);
    const [start, end, tz] = key.split("|");
    const dayStr =
      days.length === 1
        ? DAY_NAMES_SHORT[days[0]]
        : days.length === 2
          ? `${DAY_NAMES_SHORT[days[0]]} & ${DAY_NAMES_SHORT[days[1]]}`
          : days.map((d) => DAY_NAMES_SHORT[d]).join(", ");
    parts.push(`${dayStr} ${formatTime12h(start)} – ${formatTime12h(end)} ${shortTimezone(tz)}`);
  }

  return `Pledged Urgent Window: ${parts.join(" · ")}`;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Evaluates whether any active urgent pledge block covers `now` in its pledged timezone. */
export function isUrgentWindowActiveNow(
  blocks: UrgentPledgeBlock[],
  now: Date = new Date(),
): UrgentPledgeBlock | null {
  for (const block of blocks) {
    if (!block.isActive) continue;
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: block.timezone || "America/Chicago",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const parts = formatter.formatToParts(now);
      const wk = parts.find((p) => p.type === "weekday")?.value ?? "";
      const hr = Number(parts.find((p) => p.type === "hour")?.value ?? NaN);
      const min = Number(parts.find((p) => p.type === "minute")?.value ?? NaN);
      const dayIdx = WEEKDAY_MAP[wk];
      if (dayIdx === undefined || !Number.isFinite(hr) || !Number.isFinite(min)) continue;
      if (dayIdx !== block.dayOfWeek) continue;

      const curMin = (hr === 24 ? 0 : hr) * 60 + min;
      const startMin = toMinutes(block.startTime);
      const endMin = toMinutes(block.endTime);
      if (startMin >= 0 && endMin > startMin && curMin >= startMin && curMin <= endMin) {
        return block;
      }
    } catch {
      /* invalid timezone fallback: ignore */
    }
  }
  return null;
}
