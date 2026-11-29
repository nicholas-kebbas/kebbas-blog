import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acknowledgeOutbox, ATLAS_OUTBOX_PREFIX, enqueueOutbox, MAX_OUTBOX_EVENTS, readOutbox,
} from "../src/lib/atlas-outbox.ts";
import type { AtlasProgressEvent } from "../src/lib/atlas-progress.ts";

const options = { now: Date.parse("2026-11-29T21:00:00.000Z") };
const uuid = (id: number) => `00000000-0000-4000-8000-${id.toString(16).padStart(12, "0")}`;
const user = uuid(10000);
function event(id: number, change: Partial<AtlasProgressEvent> = {}): AtlasProgressEvent {
  return { id: uuid(id), expeditionId: uuid(100), roundIndex: 0, destinationId: "alexandria", kind: "visit", occurredAt: "2026-11-29T20:00:00.000Z", ...change };
}
const visit = event(1);
const guess = event(2, { kind: "guess", guessId: "alexandria", occurredAt: "2026-11-29T20:01:00.000Z" });
function storage() {
  const data = new Map<string, string>();
  let writes = 0;
  return {
    data, get writes() { return writes; }, get length() { return data.size; },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { writes++; data.set(key, value); },
    removeItem: (key: string) => { writes++; data.delete(key); },
  };
}

function events(store: ReturnType<typeof storage>, account = user): AtlasProgressEvent[] {
  const result = readOutbox(store, account, options);
  assert.ok(result.ok, JSON.stringify(result));
  return result.events;
}

test("a second tab's newly queued expedition survives an acknowledgement from a stale first-tab snapshot", () => {
  const store = storage();
  assert.deepEqual(enqueueOutbox(store, user, visit, [], options), { ok: true, status: "added" });
  const tabASent = events(store);
  const tabBVisit = event(3, { expeditionId: uuid(200), destinationId: "zeal" });
  assert.ok(enqueueOutbox(store, user, tabBVisit, [], options).ok);
  assert.deepEqual(acknowledgeOutbox(store, user, tabASent, options), { ok: true, removed: 1 });
  assert.deepEqual(events(store), [tabBVisit]);
});

test("a guess bundles its visit after that visit was acknowledged, so reload cannot lose the guess", () => {
  const store = storage();
  enqueueOutbox(store, user, visit, [], options);
  const sentVisit = events(store);
  acknowledgeOutbox(store, user, sentVisit, options);
  assert.equal(store.length, 0);
  assert.ok(enqueueOutbox(store, user, guess, [visit], options).ok);
  assert.equal(store.length, 1);
  assert.deepEqual(events(store), [visit, guess]);
  // A delayed duplicate visit acknowledgement never touches the new guess key.
  acknowledgeOutbox(store, user, sentVisit, options);
  assert.deepEqual(events(store), [visit, guess]);
  assert.deepEqual(acknowledgeOutbox(store, user, events(store), options), { ok: true, removed: 1 });
  assert.deepEqual(events(store), []);
});

test("a new guess written during visit synchronization survives the old visit-only acknowledgement", () => {
  const store = storage();
  enqueueOutbox(store, user, visit, [], options);
  const sent = events(store);
  enqueueOutbox(store, user, guess, [visit], options);
  assert.equal(store.length, 2);
  acknowledgeOutbox(store, user, sent, options);
  assert.equal(store.length, 1);
  assert.deepEqual(events(store), [visit, guess]);
});

test("accounts have isolated keys, and invalid account IDs cannot read, write or clear another queue", () => {
  const store = storage();
  enqueueOutbox(store, user, visit, [], options);
  enqueueOutbox(store, uuid(20000), guess, [visit], options);
  assert.deepEqual(events(store), [visit]);
  acknowledgeOutbox(store, user, events(store), options);
  assert.deepEqual(events(store, uuid(20000)), [visit, guess]);
  const saved = [...store.data.entries()];
  assert.equal(readOutbox(store, "../other", options).ok, false);
  assert.equal(enqueueOutbox(store, "", visit, [], options).ok, false);
  assert.equal(acknowledgeOutbox(store, "bad", [visit], options).ok, false);
  assert.deepEqual([...store.data.entries()], saved);
});

test("duplicate actions preserve their first event and conflicting answers or acknowledgements cannot overwrite it", () => {
  const store = storage();
  enqueueOutbox(store, user, visit, [], options);
  enqueueOutbox(store, user, guess, [visit], options);
  const writes = store.writes;
  assert.deepEqual(enqueueOutbox(store, user, { ...guess, id: uuid(8) }, [visit], options), { ok: true, status: "duplicate" });
  assert.deepEqual(enqueueOutbox(store, user, { ...guess, id: uuid(9), guessId: "dali" }, [visit], options), { ok: false, reason: "conflict" });
  assert.deepEqual(acknowledgeOutbox(store, user, [{ ...guess, id: uuid(8) }], options), { ok: true, removed: 0 });
  assert.deepEqual(acknowledgeOutbox(store, user, [{ ...guess, occurredAt: "2026-11-29T20:02:00.000Z" }], options), { ok: true, removed: 0 });
  assert.equal(store.writes, writes);
  assert.deepEqual(events(store), [visit, guess]);
});

test("a full queue rejects a new event before any mutation and oversized reads never return a truncated success", () => {
  const store = storage();
  // Seed valid immutable entries directly to avoid O(n²) setup through the public API.
  for (let index = 0; index < MAX_OUTBOX_EVENTS; index++) {
    const item = event(index + 1000, { expeditionId: uuid(index + 100000) });
    store.data.set(`${ATLAS_OUTBOX_PREFIX}${user}:${item.expeditionId}:0:visit`, JSON.stringify({ version: 1, event: item }));
  }
  assert.equal(events(store).length, MAX_OUTBOX_EVENTS);
  const writes = store.writes;
  assert.deepEqual(enqueueOutbox(store, user, visit, [], options), { ok: false, reason: "capacity" });
  assert.equal(store.writes, writes);
  assert.equal(store.length, MAX_OUTBOX_EVENTS);
  store.data.set(`${ATLAS_OUTBOX_PREFIX}${user}:${visit.expeditionId}:0:visit`, JSON.stringify({ version: 1, event: visit }));
  const oversized = readOutbox(store, user, options);
  assert.equal(oversized.ok, false);
  assert.deepEqual(oversized.events, []);
});

test("bundled dependencies count toward capacity even after standalone visit entries were acknowledged", () => {
  const store = storage();
  for (let index = 0; index < MAX_OUTBOX_EVENTS / 2; index++) {
    const dependency = event(index * 2 + 1000, { expeditionId: uuid(index + 100000) });
    const answer = event(index * 2 + 1001, {
      expeditionId: dependency.expeditionId, kind: "guess", guessId: "alexandria",
      occurredAt: "2026-11-29T20:01:00.000Z",
    });
    store.data.set(`${ATLAS_OUTBOX_PREFIX}${user}:${answer.expeditionId}:0:guess`, JSON.stringify({ version: 1, event: answer, visit: dependency }));
  }
  assert.equal(store.length, MAX_OUTBOX_EVENTS / 2);
  assert.equal(events(store).length, MAX_OUTBOX_EVENTS);
  const writes = store.writes;
  assert.deepEqual(enqueueOutbox(store, user, visit, [], options), { ok: false, reason: "capacity" });
  assert.equal(store.writes, writes);
});

test("invalid or corrupted entries fail explicitly", () => {
  const store = storage();
  assert.deepEqual(enqueueOutbox(store, user, guess, [], options), { ok: false, reason: "invalid" });
  assert.equal(store.length, 0);
  enqueueOutbox(store, user, visit, [], options);
  const key = store.key(0)!;
  store.data.set(key, "bad JSON");
  assert.deepEqual(readOutbox(store, user, options), { ok: false, reason: "invalid", events: [], entryCount: 1 });
  const writes = store.writes;
  assert.deepEqual(enqueueOutbox(store, user, guess, [visit], options), { ok: false, reason: "invalid" });
  assert.equal(store.writes, writes);
});

test("blocked storage is reported and payloads do not carry unrelated private fields", () => {
  const store = storage();
  enqueueOutbox(store, user, { ...visit, email: "private", token: "secret" }, [], options);
  assert.ok([...store.data.values()].every((value) => !value.includes("private") && !value.includes("secret")));
  const blocked = { ...store, getItem() { throw new Error("blocked"); } };
  assert.deepEqual(readOutbox(blocked, user, options), { ok: false, reason: "unavailable", events: [], entryCount: 0 });
  assert.deepEqual(enqueueOutbox(blocked, user, guess, [visit], options), { ok: false, reason: "unavailable" });
});
