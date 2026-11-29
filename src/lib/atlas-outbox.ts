import {
  MAX_GUEST_PROGRESS_EVENTS, normalizeProgressEvents, progressEventKey, validateProgressEvent,
  type AtlasProgressEvent, type ProgressValidationOptions,
} from "./atlas-progress.ts";

/** One immutable entry per logical action, rather than a whole-queue read/modify/write. */
export const ATLAS_OUTBOX_PREFIX = "lost-atlas:outbox:v1:";
export const MAX_OUTBOX_EVENTS = MAX_GUEST_PROGRESS_EVENTS;
const MAX_ENTRY_CHARACTERS = 1600;
const MAX_STORAGE_KEYS = 20_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface AtlasOutboxStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export type OutboxFailureReason = "invalid-account" | "invalid" | "conflict" | "capacity" | "unavailable";
export type ReadOutboxResult =
  | { ok: true; events: AtlasProgressEvent[]; entryCount: number }
  | { ok: false; reason: OutboxFailureReason; events: []; entryCount: number };
export type EnqueueOutboxResult =
  | { ok: true; status: "added" | "duplicate" }
  | { ok: false; reason: OutboxFailureReason };
export type AcknowledgeOutboxResult =
  | { ok: true; removed: number }
  | { ok: false; reason: OutboxFailureReason; removed: number };
interface OutboxEntry {
  version: 1;
  event: AtlasProgressEvent;
  /** A guess remains reloadable after its visit's own key has been acknowledged. */
  visit?: AtlasProgressEvent;
}

function accountPrefix(userId: string): string | null {
  return typeof userId === "string" && UUID.test(userId) ? `${ATLAS_OUTBOX_PREFIX}${userId.toLowerCase()}:` : null;
}
function keyFor(prefix: string, event: AtlasProgressEvent): string { return `${prefix}${progressEventKey(event)}`; }
function sameAction(a: AtlasProgressEvent, b: AtlasProgressEvent): boolean {
  return progressEventKey(a) === progressEventKey(b) && a.destinationId === b.destinationId && a.guessId === b.guessId;
}
function exactEvent(a: AtlasProgressEvent, b: AtlasProgressEvent): boolean {
  return sameAction(a, b) && a.id === b.id && a.occurredAt === b.occurredAt;
}
function parseEntry(encoded: string, key: string, prefix: string, options: ProgressValidationOptions): OutboxEntry | null {
  if (encoded.length > MAX_ENTRY_CHARACTERS) return null;
  try {
    const raw = JSON.parse(encoded);
    if (!raw || raw.version !== 1) return null;
    const event = validateProgressEvent(raw.event, options);
    if (!event || keyFor(prefix, event) !== key) return null;
    if (event.kind === "visit") return raw.visit === undefined ? { version: 1, event } : null;
    const visit = validateProgressEvent(raw.visit, options);
    if (!visit || visit.kind !== "visit" || visit.expeditionId !== event.expeditionId
      || visit.roundIndex !== event.roundIndex || visit.destinationId !== event.destinationId
      || visit.id === event.id || visit.occurredAt > event.occurredAt) return null;
    return { version: 1, event, visit };
  } catch { return null; }
}

/**
 * Reads an account's entire bounded queue. Oversized/corrupt queues fail explicitly;
 * a partial subset must not be mistaken for the complete unsynchronized journal.
 */
export function readOutbox(storage: AtlasOutboxStorage, userId: string, options: ProgressValidationOptions = {}): ReadOutboxResult {
  const prefix = accountPrefix(userId);
  if (!prefix) return { ok: false, reason: "invalid-account", events: [], entryCount: 0 };
  let entryCount = 0;
  try {
    const length = storage.length;
    if (!Number.isInteger(length) || length < 0 || length > MAX_STORAGE_KEYS) {
      return { ok: false, reason: "capacity", events: [], entryCount };
    }
    // Snapshot the names first. A concurrently added different key remains durable
    // and will be included on the next read; acknowledgements only touch sent keys.
    const keys = new Set<string>();
    for (let index = 0; index < length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(prefix)) keys.add(key);
    }
    if (keys.size > MAX_OUTBOX_EVENTS) return { ok: false, reason: "capacity", events: [], entryCount: keys.size };
    const flat: AtlasProgressEvent[] = [];
    const logical = new Map<string, AtlasProgressEvent>();
    const ids = new Map<string, AtlasProgressEvent>();
    for (const key of keys) {
      const encoded = storage.getItem(key);
      if (encoded === null) continue; // Another tab has already acknowledged this key.
      entryCount++;
      const entry = parseEntry(encoded, key, prefix, options);
      if (!entry) return { ok: false, reason: "invalid", events: [], entryCount };
      for (const event of [...(entry.visit ? [entry.visit] : []), entry.event]) {
        const priorLogical = logical.get(progressEventKey(event));
        const priorId = ids.get(event.id);
        if ((priorLogical && !exactEvent(priorLogical, event)) || (priorId && !exactEvent(priorId, event))) {
          return { ok: false, reason: "conflict", events: [], entryCount };
        }
        if (!priorLogical) {
          logical.set(progressEventKey(event), event);
          ids.set(event.id, event);
          flat.push(event);
        }
      }
    }
    if (flat.length > MAX_OUTBOX_EVENTS) return { ok: false, reason: "capacity", events: [], entryCount };
    return { ok: true, events: normalizeProgressEvents(flat, options), entryCount };
  } catch { return { ok: false, reason: "unavailable", events: [], entryCount }; }
}

/**
 * Only the new logical entry is written. existingEvents supplies the matching visit
 * when its standalone queue key has already synchronized. Web Locks may additionally
 * serialize same-origin writes; localStorage itself has no compare-and-swap primitive.
 */
export function enqueueOutbox(
  storage: AtlasOutboxStorage, userId: string, raw: unknown, existingEvents: readonly unknown[],
  options: ProgressValidationOptions = {},
): EnqueueOutboxResult {
  const prefix = accountPrefix(userId);
  if (!prefix) return { ok: false, reason: "invalid-account" };
  const event = validateProgressEvent(raw, options);
  if (!event) return { ok: false, reason: "invalid" };
  const read = readOutbox(storage, userId, options);
  if (!read.ok) return { ok: false, reason: read.reason };
  const known = [...read.events, ...normalizeProgressEvents(existingEvents, options)];
  for (const prior of known) {
    if ((prior.id === event.id && !sameAction(prior, event))
      || (progressEventKey(prior) === progressEventKey(event) && !sameAction(prior, event))) {
      return { ok: false, reason: "conflict" };
    }
  }
  const entry: OutboxEntry = { version: 1, event };
  if (event.kind === "guess") {
    const visit = known.find((candidate) => candidate.kind === "visit"
      && candidate.expeditionId === event.expeditionId && candidate.roundIndex === event.roundIndex);
    if (!visit || visit.destinationId !== event.destinationId || visit.occurredAt > event.occurredAt || visit.id === event.id) {
      return { ok: false, reason: "invalid" };
    }
    entry.visit = visit;
  }
  const key = keyFor(prefix, event);
  const encoded = JSON.stringify(entry);
  if (encoded.length > MAX_ENTRY_CHARACTERS) return { ok: false, reason: "capacity" };
  try {
    const prior = storage.getItem(key);
    if (prior !== null) {
      const existing = parseEntry(prior, key, prefix, options);
      return existing && sameAction(existing.event, event)
        ? { ok: true, status: "duplicate" } : { ok: false, reason: "conflict" };
    }
    const candidate = normalizeProgressEvents([...read.events, ...(entry.visit ? [entry.visit] : []), event], options);
    if (candidate.length > MAX_OUTBOX_EVENTS || read.entryCount >= MAX_OUTBOX_EVENTS) return { ok: false, reason: "capacity" };
    // A second read prevents overwriting an entry written while this call enumerated
    // storage. Separate expeditions have distinct UUID keys and never collide.
    const latest = storage.getItem(key);
    if (latest !== null) {
      const existing = parseEntry(latest, key, prefix, options);
      return existing && sameAction(existing.event, event)
        ? { ok: true, status: "duplicate" } : { ok: false, reason: "conflict" };
    }
    storage.setItem(key, encoded);
    const readback = storage.getItem(key);
    if (readback !== encoded) return { ok: false, reason: "conflict" };
    const after = readOutbox(storage, userId, options);
    if (!after.ok) {
      // If another tab crossed the capacity boundary concurrently, undo only this
      // exact entry. Existing work and every other tab's key remain untouched.
      if (storage.getItem(key) === encoded) storage.removeItem(key);
      return { ok: false, reason: after.reason };
    }
    return { ok: true, status: "added" };
  } catch { return { ok: false, reason: "unavailable" }; }
}

/** Remove only exact acknowledged entries, never a snapshot replacement of the queue. */
export function acknowledgeOutbox(
  storage: AtlasOutboxStorage, userId: string, acknowledgedEvents: readonly unknown[],
  options: ProgressValidationOptions = {},
): AcknowledgeOutboxResult {
  const prefix = accountPrefix(userId);
  if (!prefix) return { ok: false, reason: "invalid-account", removed: 0 };
  const events = acknowledgedEvents.map((raw) => validateProgressEvent(raw, options));
  if (events.some((event) => !event)) return { ok: false, reason: "invalid", removed: 0 };
  let removed = 0;
  try {
    for (const event of events as AtlasProgressEvent[]) {
      const key = keyFor(prefix, event);
      const encoded = storage.getItem(key);
      if (encoded === null) continue;
      const entry = parseEntry(encoded, key, prefix, options);
      if (!entry) return { ok: false, reason: "invalid", removed };
      if (!exactEvent(entry.event, event)) continue;
      // Bundled dependencies are not removed as separate entries by this action.
      // In particular, acknowledging a visit cannot erase an unsent guess key.
      if (storage.getItem(key) === encoded) { storage.removeItem(key); removed++; }
    }
    return { ok: true, removed };
  } catch { return { ok: false, reason: "unavailable", removed }; }
}
