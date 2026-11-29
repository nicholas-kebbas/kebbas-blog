import { DESTINATIONS, getDestination, scoreGuess, type GameId } from "./jrpg-atlas.ts";

/** Public gameplay only. Never include names, email addresses, session tokens or passwords. */
export interface AtlasProgressEvent {
  readonly id: string;
  readonly expeditionId: string;
  /** Zero-based position in an expedition. */
  readonly roundIndex: number;
  readonly destinationId: string;
  readonly kind: "visit" | "guess";
  readonly guessId?: string;
  readonly occurredAt: string;
}

export interface ProgressValidationOptions {
  /** Inject a clock for tests. Client times are observations, not proof of identity or achievement. */
  now?: number;
}

export const ATLAS_GUEST_STORAGE_KEY = "lost-atlas:guest-progress:v1";
export const MAX_GUEST_PROGRESS_EVENTS = 2000;
export const MAX_PROGRESS_ROUNDS = 25;
const MAX_STORAGE_CHARACTERS = 1_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function validDate(value: unknown, now: number): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && time >= Date.UTC(2000, 0, 1)
    && time <= now + 5 * 60_000 && new Date(time).toISOString() === value;
}

/** Validate and copy only the permitted fields; never persist unrelated fields from an import. */
export function validateProgressEvent(raw: unknown, { now = Date.now() }: ProgressValidationOptions = {}): AtlasProgressEvent | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !Number.isFinite(now)) return null;
  const event = raw as Record<string, unknown>;
  if (typeof event.id !== "string" || !UUID.test(event.id)
    || typeof event.expeditionId !== "string" || !UUID.test(event.expeditionId)
    || typeof event.roundIndex !== "number" || !Number.isInteger(event.roundIndex)
    || event.roundIndex < 0 || event.roundIndex >= MAX_PROGRESS_ROUNDS
    || typeof event.destinationId !== "string" || !getDestination(event.destinationId)?.playable
    || (event.kind !== "visit" && event.kind !== "guess") || !validDate(event.occurredAt, now)) return null;
  if (event.kind === "guess" && (typeof event.guessId !== "string" || !getDestination(event.guessId))) return null;
  if (event.kind === "visit" && event.guessId !== undefined) return null;
  return {
    id: event.id.toLowerCase(), expeditionId: event.expeditionId.toLowerCase(),
    roundIndex: event.roundIndex, destinationId: event.destinationId, kind: event.kind,
    ...(event.kind === "guess" ? { guessId: event.guessId as string } : {}),
    occurredAt: event.occurredAt,
  };
}

export function progressEventKey(event: AtlasProgressEvent): string {
  return `${event.expeditionId}:${event.roundIndex}:${event.kind}`;
}
function roundKey(event: AtlasProgressEvent): string {
  return `${event.expeditionId}:${event.roundIndex}`;
}
function compareEvents(a: AtlasProgressEvent, b: AtlasProgressEvent): number {
  return a.occurredAt.localeCompare(b.occurredAt)
    || a.expeditionId.localeCompare(b.expeditionId)
    || a.roundIndex - b.roundIndex
    || (a.kind === b.kind ? 0 : a.kind === "visit" ? -1 : 1);
}
function sameAction(a: AtlasProgressEvent, b: AtlasProgressEvent): boolean {
  return progressEventKey(a) === progressEventKey(b)
    && a.destinationId === b.destinationId && a.guessId === b.guessId;
}

/**
 * The first accepted action for an expedition/round/kind wins, even if a conflicting
 * later import claims an earlier time. Pass authoritative cloud records first when merging.
 * A guess never creates a visit: it requires a matching successful scene-open event.
 * Input order need not be chronological; visits are validated before guesses.
 */
export function normalizeProgressEvents(raw: readonly unknown[], options: ProgressValidationOptions = {}): AtlasProgressEvent[] {
  const accepted: AtlasProgressEvent[] = [];
  const ids = new Set<string>();
  const keys = new Set<string>();
  const visits = new Map<string, AtlasProgressEvent>();
  const valid = raw.map((event) => validateProgressEvent(event, options)).filter((event): event is AtlasProgressEvent => !!event);
  for (const kind of ["visit", "guess"] as const) {
    for (const event of valid) {
      if (event.kind !== kind || ids.has(event.id) || keys.has(progressEventKey(event))) continue;
      if (kind === "guess") {
        const visit = visits.get(roundKey(event));
        if (!visit || visit.destinationId !== event.destinationId || event.occurredAt < visit.occurredAt) continue;
      }
      accepted.push(event);
      ids.add(event.id);
      keys.add(progressEventKey(event));
      if (kind === "visit") visits.set(roundKey(event), event);
    }
  }
  return accepted.sort(compareEvents);
}

export type AppendProgressStatus = "added" | "duplicate" | "conflict" | "invalid" | "capacity";
export interface AppendProgressResult {
  events: AtlasProgressEvent[];
  status: AppendProgressStatus;
}
/** Append without changing an earlier answer. Set maxEvents for bounded guest storage. */
export function appendProgressEvent(
  existing: readonly unknown[], raw: unknown,
  options: ProgressValidationOptions & { maxEvents?: number } = {},
): AppendProgressResult {
  const events = normalizeProgressEvents(existing, options);
  const event = validateProgressEvent(raw, options);
  if (!event) return { events, status: "invalid" };
  const reusedId = events.find((item) => item.id === event.id);
  if (reusedId && !sameAction(reusedId, event)) return { events, status: "conflict" };
  const existingAction = events.find((item) => progressEventKey(item) === progressEventKey(event));
  if (existingAction) return { events, status: sameAction(existingAction, event) ? "duplicate" : "conflict" };
  if (event.kind === "guess") {
    const visit = events.find((item) => item.kind === "visit" && roundKey(item) === roundKey(event));
    if (!visit || event.occurredAt < visit.occurredAt) return { events, status: "invalid" };
    if (visit.destinationId !== event.destinationId) return { events, status: "conflict" };
  }
  if (options.maxEvents !== undefined && events.length >= options.maxEvents) return { events, status: "capacity" };
  return { events: [...events, event].sort(compareEvents), status: "added" };
}

export interface AtlasCityProgress {
  destinationId: string;
  name: string;
  gameId: GameId;
  status: "unseen" | "seen" | "matched";
  visits: number;
  attempts: number;
  correctMatches: number;
  score: number;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
  firstMatchedAt: string | null;
  lastMatchedAt: string | null;
}
export interface AtlasRoundProgress {
  roundIndex: number;
  destinationId: string;
  seenAt: string;
  guessId: string | null;
  guessedAt: string | null;
  correct: boolean | null;
  points: number;
}
export interface AtlasExpeditionProgress {
  id: string;
  startedAt: string;
  lastActivityAt: string;
  visitedCount: number;
  answeredCount: number;
  correctCount: number;
  score: number;
  rounds: AtlasRoundProgress[];
}
export interface AtlasProgressSummary {
  cities: AtlasCityProgress[];
  expeditions: AtlasExpeditionProgress[];
  totals: { seen: number; matched: number; attempts: number; correct: number; score: number; expeditions: number; playable: number };
  updatedAt: string | null;
}

/** All built cities are represented. Answer-choice-only places never inflate completion. */
export function summarizeProgress(raw: readonly unknown[], options: ProgressValidationOptions = {}): AtlasProgressSummary {
  const events = normalizeProgressEvents(raw, options);
  const cities: AtlasCityProgress[] = DESTINATIONS.filter((destination) => destination.playable).map((destination) => ({
    destinationId: destination.id, name: destination.name, gameId: destination.gameId,
    status: "unseen", visits: 0, attempts: 0, correctMatches: 0, score: 0,
    firstSeenAt: null, lastSeenAt: null, firstMatchedAt: null, lastMatchedAt: null,
  }));
  const cityById = new Map(cities.map((city) => [city.destinationId, city]));
  const expeditions = new Map<string, AtlasExpeditionProgress>();
  const rounds = new Map<string, AtlasRoundProgress>();
  for (const event of events) {
    const city = cityById.get(event.destinationId)!;
    let expedition = expeditions.get(event.expeditionId);
    if (!expedition) {
      expedition = {
        id: event.expeditionId, startedAt: event.occurredAt, lastActivityAt: event.occurredAt,
        visitedCount: 0, answeredCount: 0, correctCount: 0, score: 0, rounds: [],
      };
      expeditions.set(event.expeditionId, expedition);
    }
    expedition.lastActivityAt = event.occurredAt;
    if (event.kind === "visit") {
      city.visits++;
      city.firstSeenAt ??= event.occurredAt;
      city.lastSeenAt = event.occurredAt;
      if (city.status === "unseen") city.status = "seen";
      expedition.visitedCount++;
      const round: AtlasRoundProgress = {
        roundIndex: event.roundIndex, destinationId: event.destinationId, seenAt: event.occurredAt,
        guessId: null, guessedAt: null, correct: null, points: 0,
      };
      rounds.set(roundKey(event), round);
      expedition.rounds.push(round);
    } else {
      const points = scoreGuess(event.destinationId, event.guessId!);
      const round = rounds.get(roundKey(event))!;
      round.guessId = event.guessId!;
      round.guessedAt = event.occurredAt;
      round.correct = points > 0;
      round.points = points;
      city.attempts++;
      city.score += points;
      expedition.answeredCount++;
      expedition.score += points;
      if (points) {
        city.correctMatches++;
        city.status = "matched";
        city.firstMatchedAt ??= event.occurredAt;
        city.lastMatchedAt = event.occurredAt;
        expedition.correctCount++;
      }
    }
  }
  const recent = [...expeditions.values()].sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt) || a.id.localeCompare(b.id));
  for (const expedition of recent) expedition.rounds.sort((a, b) => a.roundIndex - b.roundIndex);
  return {
    cities, expeditions: recent,
    totals: {
      seen: cities.filter((city) => city.visits > 0).length,
      matched: cities.filter((city) => city.correctMatches > 0).length,
      attempts: cities.reduce((total, city) => total + city.attempts, 0),
      correct: cities.reduce((total, city) => total + city.correctMatches, 0),
      score: cities.reduce((total, city) => total + city.score, 0),
      expeditions: recent.length, playable: cities.length,
    },
    updatedAt: events.at(-1)?.occurredAt ?? null,
  };
}

export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export interface ReadGuestProgressResult {
  events: AtlasProgressEvent[];
  status: "ok" | "empty" | "recovered" | "invalid" | "unavailable";
}
/** No global localStorage access: blocked/private browsing can fail without breaking gameplay. */
export function readGuestProgress(storage: Pick<ProgressStorage, "getItem">, options: ProgressValidationOptions = {}): ReadGuestProgressResult {
  let encoded: string | null;
  try { encoded = storage.getItem(ATLAS_GUEST_STORAGE_KEY); }
  catch { return { events: [], status: "unavailable" }; }
  if (encoded === null) return { events: [], status: "empty" };
  if (encoded.length > MAX_STORAGE_CHARACTERS) return { events: [], status: "invalid" };
  try {
    const raw = JSON.parse(encoded);
    if (!raw || raw.version !== 1 || !Array.isArray(raw.events) || raw.events.length > MAX_GUEST_PROGRESS_EVENTS) {
      return { events: [], status: "invalid" };
    }
    const events = normalizeProgressEvents(raw.events, options);
    return { events, status: events.length === raw.events.length ? "ok" : "recovered" };
  } catch { return { events: [], status: "invalid" }; }
}
export function writeGuestProgress(
  storage: Pick<ProgressStorage, "setItem">, raw: readonly unknown[], options: ProgressValidationOptions = {},
): { ok: true } | { ok: false; reason: "invalid" | "capacity" | "unavailable" } {
  if (raw.some((event) => !validateProgressEvent(event, options))) return { ok: false, reason: "invalid" };
  const events = normalizeProgressEvents(raw, options);
  // An import may recover usable records, but a save must never silently drop a
  // caller's conflicting answer or an orphan guess and then claim success.
  const acceptedByKey = new Map(events.map((event) => [progressEventKey(event), event]));
  const acceptedById = new Map(events.map((event) => [event.id, event]));
  for (const value of raw) {
    const event = validateProgressEvent(value, options)!;
    const action = acceptedByKey.get(progressEventKey(event));
    const reusedId = acceptedById.get(event.id);
    if (!action || !sameAction(action, event) || (reusedId && !sameAction(reusedId, event))) {
      return { ok: false, reason: "invalid" };
    }
  }
  if (events.length > MAX_GUEST_PROGRESS_EVENTS) return { ok: false, reason: "capacity" };
  const encoded = JSON.stringify({ version: 1, events });
  if (encoded.length > MAX_STORAGE_CHARACTERS) return { ok: false, reason: "capacity" };
  try { storage.setItem(ATLAS_GUEST_STORAGE_KEY, encoded); return { ok: true }; }
  catch { return { ok: false, reason: "unavailable" }; }
}
