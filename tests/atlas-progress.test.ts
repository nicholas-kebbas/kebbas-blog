import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendProgressEvent, ATLAS_GUEST_STORAGE_KEY, MAX_GUEST_PROGRESS_EVENTS, normalizeProgressEvents,
  readGuestProgress, summarizeProgress, validateProgressEvent, writeGuestProgress, type AtlasProgressEvent,
} from "../src/lib/atlas-progress.ts";

const now = Date.parse("2026-11-29T21:00:00.000Z");
const options = { now };
function uuid(index: number): string { return `00000000-0000-4000-8000-${index.toString(16).padStart(12, "0")}`; }
function event(id: number, overrides: Partial<AtlasProgressEvent> = {}): AtlasProgressEvent {
  return { id: uuid(id), expeditionId: uuid(100), roundIndex: 0, destinationId: "alexandria", kind: "visit", occurredAt: "2026-11-29T20:00:00.000Z", ...overrides };
}
const visit = event(1);
const correct = event(2, { kind: "guess", guessId: "alexandria", occurredAt: "2026-11-29T20:01:00.000Z" });

function memoryStorage() {
  const data = new Map<string, string>();
  return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
}

test("events admit playable destinations, all known answer choices, and only public fields", () => {
  assert.deepEqual(validateProgressEvent({ ...visit, password: "must not survive", email: "private" }, options), visit);
  assert.ok(validateProgressEvent({ ...correct, guessId: "kalm" }, options));
  for (const change of [
    { id: "not-a-uuid" }, { expeditionId: "bad" }, { roundIndex: -1 }, { roundIndex: 0.5 }, { roundIndex: 25 },
    { destinationId: "kalm" }, { destinationId: "missing" }, { kind: "other" }, { guessId: "alexandria" },
  ]) assert.equal(validateProgressEvent({ ...visit, ...change }, options), null, JSON.stringify(change));
  assert.equal(validateProgressEvent({ ...correct, guessId: "missing" }, options), null);
  assert.equal(validateProgressEvent({ ...correct, guessId: undefined }, options), null);
});

test("invalid, rolled-over and future dates do not enter saved progress", () => {
  for (const occurredAt of ["2026-11-29", "not-a-date", "2026-02-30T20:00:00.000Z", "2026-11-29T25:00:00.000Z", "2026-11-29T21:06:00.000Z", "1999-11-29T20:00:00.000Z"]) {
    assert.equal(validateProgressEvent({ ...visit, occurredAt }, options), null, occurredAt);
  }
  assert.ok(validateProgressEvent({ ...visit, occurredAt: "2026-11-29T21:04:59.000Z" }, options));
});

test("a correct guess cannot manufacture an explored city without its scene-open event", () => {
  assert.deepEqual(normalizeProgressEvents([correct], options), []);
  assert.equal(appendProgressEvent([], correct, options).status, "invalid");
  assert.equal(summarizeProgress([correct], options).totals.matched, 0);
  assert.deepEqual(normalizeProgressEvents([correct, visit], options), [visit, correct]);
  assert.deepEqual(normalizeProgressEvents([visit, { ...correct, occurredAt: "2026-11-29T19:59:00.000Z" }], options), [visit]);
});

test("retries and reused UUIDs cannot double-count or replace a locked answer", () => {
  const wrong = { ...correct, guessId: "lindblum" };
  const changedAnswer = event(4, { ...correct, id: uuid(4) });
  const existing = [visit, wrong];
  assert.equal(appendProgressEvent(existing, { ...wrong, id: uuid(3) }, options).status, "duplicate");
  assert.equal(appendProgressEvent(existing, changedAnswer, options).status, "conflict");
  assert.equal(appendProgressEvent(existing, { ...visit, expeditionId: uuid(101) }, options).status, "conflict");
  assert.equal(appendProgressEvent(existing, { ...visit, id: uuid(9), destinationId: "dali" }, options).status, "conflict");
  const summary = summarizeProgress([...existing, changedAnswer, changedAnswer, ...existing], options);
  assert.equal(summary.totals.attempts, 1);
  assert.equal(summary.totals.score, 0);
});

test("an earlier timestamp in a conflicting import never overrides the first accepted answer", () => {
  const original = { ...correct, guessId: "lindblum" };
  const changed = { ...correct, id: uuid(7), occurredAt: "2026-11-29T20:00:30.000Z" };
  assert.deepEqual(normalizeProgressEvents([visit, original, changed], options), [visit, original]);
});

test("explored and matched city counts are unique, and a later miss cannot erase a match", () => {
  const laterVisit = event(3, { expeditionId: uuid(101), occurredAt: "2026-11-29T20:02:00.000Z" });
  const laterMiss = event(4, { expeditionId: uuid(101), kind: "guess", guessId: "kalm", occurredAt: "2026-11-29T20:03:00.000Z" });
  const abandoned = event(5, { expeditionId: uuid(101), roundIndex: 1, destinationId: "zeal", occurredAt: "2026-11-29T20:04:00.000Z" });
  const summary = summarizeProgress([laterMiss, abandoned, correct, laterVisit, visit], options);
  assert.deepEqual(summary.totals, { seen: 2, matched: 1, attempts: 2, correct: 1, score: 1000, expeditions: 2, playable: 18 });
  const city = summary.cities.find((entry) => entry.destinationId === "alexandria")!;
  assert.equal(city.status, "matched");
  assert.equal(city.visits, 2);
  assert.equal(city.attempts, 2);
  assert.equal(city.firstMatchedAt, correct.occurredAt);
  assert.equal(city.lastSeenAt, laterVisit.occurredAt);
  assert.equal(summary.cities.find((entry) => entry.destinationId === "zeal")!.status, "seen");
  assert.equal(summary.cities.find((entry) => entry.destinationId === "bale")!.status, "unseen");
  assert.equal(summary.cities.some((entry) => entry.destinationId === "kalm"), false);
  assert.equal(summary.expeditions[0].id, uuid(101));
  assert.equal(summary.expeditions[0].visitedCount, 2);
  assert.equal(summary.expeditions[0].answeredCount, 1);
  assert.equal(summary.expeditions[0].rounds[1].correct, null);
  assert.equal(summary.updatedAt, abandoned.occurredAt);
});

test("local storage round-trip keeps only validated events and distinguishes corrupt or blocked storage", () => {
  const storage = memoryStorage();
  assert.equal(readGuestProgress(storage, options).status, "empty");
  assert.deepEqual(writeGuestProgress(storage, [correct, visit, visit], options), { ok: true });
  assert.deepEqual(readGuestProgress(storage, options), { events: [visit, correct], status: "ok" });
  assert.deepEqual(Object.keys(JSON.parse(storage.data.get(ATLAS_GUEST_STORAGE_KEY)!)), ["version", "events"]);
  storage.setItem(ATLAS_GUEST_STORAGE_KEY, JSON.stringify({ version: 1, events: [visit, { ...correct, guessId: "bad" }] }));
  assert.deepEqual(readGuestProgress(storage, options), { events: [visit], status: "recovered" });
  storage.setItem(ATLAS_GUEST_STORAGE_KEY, "{ broken");
  assert.equal(readGuestProgress(storage, options).status, "invalid");
  storage.setItem(ATLAS_GUEST_STORAGE_KEY, JSON.stringify({ version: 9, events: [visit] }));
  assert.equal(readGuestProgress(storage, options).status, "invalid");
  const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.equal(readGuestProgress(blocked, options).status, "unavailable");
  assert.deepEqual(writeGuestProgress(blocked, [visit], options), { ok: false, reason: "unavailable" });
});

test("bounded guest storage never silently discards older matches or overwrites the saved file", () => {
  const storage = memoryStorage();
  writeGuestProgress(storage, [visit, correct], options);
  const saved = storage.data.get(ATLAS_GUEST_STORAGE_KEY);
  const manyVisits = Array.from({ length: MAX_GUEST_PROGRESS_EVENTS + 1 }, (_, i) => event(i + 10, { expeditionId: uuid(i + 10_000) }));
  assert.deepEqual(writeGuestProgress(storage, manyVisits, options), { ok: false, reason: "capacity" });
  assert.equal(storage.data.get(ATLAS_GUEST_STORAGE_KEY), saved);
  const next = event(8, { expeditionId: uuid(200) });
  const append = appendProgressEvent([visit, correct], next, { ...options, maxEvents: 2 });
  assert.equal(append.status, "capacity");
  assert.deepEqual(append.events, [visit, correct]);
});

test("saving an orphan or conflicting answer fails without replacing the last good journal", () => {
  const storage = memoryStorage();
  writeGuestProgress(storage, [visit, correct], options);
  const saved = storage.data.get(ATLAS_GUEST_STORAGE_KEY);
  assert.deepEqual(writeGuestProgress(storage, [correct], options), { ok: false, reason: "invalid" });
  assert.equal(storage.data.get(ATLAS_GUEST_STORAGE_KEY), saved);
  const conflicting = { ...correct, id: uuid(88), guessId: "dali" };
  assert.deepEqual(writeGuestProgress(storage, [visit, correct, conflicting], options), { ok: false, reason: "invalid" });
  assert.equal(storage.data.get(ATLAS_GUEST_STORAGE_KEY), saved);
});

test("summaries preserve visit-before-guess at equal timestamps and do not mutate caller records", () => {
  const sameTime = Object.freeze({ ...correct, occurredAt: visit.occurredAt });
  const frozenVisit = Object.freeze(visit);
  const input = Object.freeze([sameTime, frozenVisit]);
  const summary = summarizeProgress(input, options);
  assert.equal(summary.totals.score, 1000);
  assert.equal(summary.expeditions[0].rounds[0].points, 1000);
  assert.equal(input[0], sameTime);
});
