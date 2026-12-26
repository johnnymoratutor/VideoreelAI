import {
  CONTENT_CATEGORIES,
  type ContentCategory,
  type EditorialConfig,
  type PublicationHistoryEntry,
  type TopicBankEntry,
} from '../schema/automation.schema';
import { EDITORIAL_TOPIC_BANK } from './topic-bank';

const DAY_NAMES_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export interface PlannedWeeklySlot {
  slotIndex: number;
  weekId: string;
  category: ContentCategory;
  topic: TopicBankEntry;
  scheduledIso: string;
  scheduledLocalLabel: string;
  nextCategoryCursor: number;
}

/**
 * Formats an ISO instant into Dominican Republic local time (America/Santo_Domingo, fixed UTC-4).
 */
export function formatDominicanLocalLabel(isoString: string): string {
  const date = new Date(isoString);
  const rdMs = date.getTime() - 4 * 60 * 60 * 1000;
  const rd = new Date(rdMs);
  const dayName = DAY_NAMES_ES[rd.getUTCDay()] ?? 'Día';
  const y = rd.getUTCFullYear();
  const m = String(rd.getUTCMonth() + 1).padStart(2, '0');
  const d = String(rd.getUTCDate()).padStart(2, '0');
  const hh = String(rd.getUTCHours()).padStart(2, '0');
  const mm = String(rd.getUTCMinutes()).padStart(2, '0');
  return `${dayName} ${y}-${m}-${d} ${hh}:${mm} (RD · UTC-4)`;
}

/**
 * Computes ISO week identifier (YYYY-Www) in Dominican Republic local time.
 */
export function getDominicanWeekId(referenceDate: Date): string {
  const rd = new Date(referenceDate.getTime() - 4 * 60 * 60 * 1000);
  const d = new Date(Date.UTC(rd.getUTCFullYear(), rd.getUTCMonth(), rd.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Computes the exact UTC ISO timestamps for the next configured weekly slots
 * evaluated strictly in America/Santo_Domingo (UTC-4, no DST).
 */
export function computeUpcomingWeeklySlots(
  config: EditorialConfig,
  referenceDate: Date = new Date(),
): Array<{ slotIndex: number; scheduledIso: string; scheduledLocalLabel: string; weekId: string }> {
  const rdNowMs = referenceDate.getTime() - 4 * 60 * 60 * 1000;
  const rdNow = new Date(rdNowMs);
  const baseMidnightUtcMs = Date.UTC(
    rdNow.getUTCFullYear(),
    rdNow.getUTCMonth(),
    rdNow.getUTCDate(),
  );

  // Move to upcoming Monday if today is past the first slot, or schedule forward cleanly from today
  const sortedSlots = [...config.slots]
    .slice(0, config.videosPerWeek)
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek);

  const results: Array<{
    slotIndex: number;
    scheduledIso: string;
    scheduledLocalLabel: string;
    weekId: string;
  }> = [];

  for (let i = 0; i < sortedSlots.length; i += 1) {
    const slot = sortedSlots[i]!;
    const [hhStr, mmStr] = slot.timeHHmm.split(':');
    const hh = Number(hhStr ?? 12);
    const mm = Number(mmStr ?? 0);

    const todayDow = rdNow.getUTCDay();
    let deltaDays = (slot.dayOfWeek - todayDow + 7) % 7;

    // Local RD timestamp -> convert to UTC by adding 4 hours
    let candidateUtcMs =
      baseMidnightUtcMs + deltaDays * 86400000 + (hh + 4) * 3600000 + mm * 60000;

    // Ensure every slot is strictly in the future (at least 15 min ahead)
    if (candidateUtcMs <= referenceDate.getTime() + 15 * 60 * 1000) {
      deltaDays += 7;
      candidateUtcMs =
        baseMidnightUtcMs + deltaDays * 86400000 + (hh + 4) * 3600000 + mm * 60000;
    }

    const scheduledIso = new Date(candidateUtcMs).toISOString();
    results.push({
      slotIndex: i,
      scheduledIso,
      scheduledLocalLabel: formatDominicanLocalLabel(scheduledIso),
      weekId: getDominicanWeekId(new Date(candidateUtcMs)),
    });
  }

  return results.sort((a, b) => a.scheduledIso.localeCompare(b.scheduledIso));
}

/**
 * Selects the next N weekly topics alternating across all 5 categories (A-E)
 * without repeating any category in the same week or any topic published within noRepeatWeeks.
 */
export function selectWeeklyTopics(
  config: EditorialConfig,
  history: PublicationHistoryEntry[],
  lastCategoryCursor = 0,
  referenceDate: Date = new Date(),
  alreadyQueuedTopicIds: string[] = [],
): PlannedWeeklySlot[] {
  const cutoffMs =
    referenceDate.getTime() - config.noRepeatWeeks * 7 * 24 * 60 * 60 * 1000;

  const recentlyUsedTopicIds = new Set<string>(alreadyQueuedTopicIds);
  for (const entry of history) {
    const publishedMs = Date.parse(entry.publishedAt);
    if (Number.isFinite(publishedMs) && publishedMs >= cutoffMs) {
      recentlyUsedTopicIds.add(entry.topicId);
    }
  }

  const slotTimes = computeUpcomingWeeklySlots(config, referenceDate);
  const chosenTopicsInBatch = new Set<string>();
  const planned: PlannedWeeklySlot[] = [];
  let cursor = lastCategoryCursor % CONTENT_CATEGORIES.length;

  for (let i = 0; i < slotTimes.length; i += 1) {
    const slotTime = slotTimes[i]!;
    const category = CONTENT_CATEGORIES[cursor % CONTENT_CATEGORIES.length]!;
    cursor = (cursor + 1) % CONTENT_CATEGORIES.length;

    const candidates = EDITORIAL_TOPIC_BANK.filter(
      (t) => t.category === category && !chosenTopicsInBatch.has(t.id),
    );
    const freshCandidate = candidates.find((t) => !recentlyUsedTopicIds.has(t.id));
    const chosen = freshCandidate ?? candidates[0] ?? EDITORIAL_TOPIC_BANK[i % EDITORIAL_TOPIC_BANK.length]!;

    chosenTopicsInBatch.add(chosen.id);
    planned.push({
      slotIndex: i,
      weekId: slotTime.weekId,
      category,
      topic: chosen,
      scheduledIso: slotTime.scheduledIso,
      scheduledLocalLabel: slotTime.scheduledLocalLabel,
      nextCategoryCursor: cursor,
    });
  }

  return planned;
}
