import { appendProgressEvent, normalizeProgressEvents, progressEventKey, readGuestProgress, writeGuestProgress, MAX_GUEST_PROGRESS_EVENTS, type AtlasProgressEvent } from '../lib/atlas-progress';
import { readOutbox, enqueueOutbox, acknowledgeOutbox } from '../lib/atlas-outbox';
import { atlasCloudConfigured, getAtlasCloud, type AtlasCloud } from '../lib/atlas-cloud';

type User = { id: string; email?: string };
export type JournalState = {
  ready: boolean; user: User | null; events: AtlasProgressEvent[];
  status: string; pending: boolean; unavailable: boolean; recovery: boolean;
};
let state: JournalState = { ready: false, user: null, events: [], status: 'Opening your journal…', pending: false, unavailable: false, recovery: false };
let cloud: AtlasCloud | null = null;
let initialized: Promise<void> | undefined;
let generation = 0;
let pending: AtlasProgressEvent[] = [];
let syncing = false;
let guestMemory: AtlasProgressEvent[] = [];
const listeners = new Set<(value: JournalState) => void>();
function storage() { try { return window.localStorage; } catch { return undefined; } }
function emit() { for (const listener of listeners) listener(state); }
function readGuest() {
  const store = storage();
  const result = store ? readGuestProgress(store) : { events: [], status: 'unavailable' };
  return { ...result, events: normalizeProgressEvents([...result.events, ...guestMemory]) };
}
function readPending(id: string) {
  const store = storage();
  if (!store) return { ok: false as const, reason: 'unavailable' as const, events: [] as AtlasProgressEvent[] };
  return readOutbox(store, id);
}
function useGuest() {
  generation++;
  pending = []; syncing = false;
  const guest = readGuest();
  state = { ...state, ready: true, user: null, events: guest.events, pending: false, unavailable: false, recovery: false,
    status: guest.status === 'unavailable' ? 'Browser storage is unavailable. This journal lasts only while this page stays open.' : guest.status === 'invalid' ? 'The saved guest journal could not be read. Its original data has been left in this browser.' : guest.status === 'recovered' ? 'Some saved entries were damaged. Only recoverable progress is shown.' : 'Saved in this browser.' };
  emit();
}
async function useAccount(user: User) {
  const version = ++generation;
  const outbox = readPending(user.id);
  pending = outbox.ok ? outbox.events : []; syncing = false;
  state = { ...state, ready: false, user, events: [], status: 'Loading your account journal…', pending: pending.length > 0, unavailable: false };
  emit();
  try {
    const remote = await cloud!.loadProgress();
    if (version !== generation) return;
    state.events = normalizeProgressEvents([...remote, ...pending]);
    state.ready = true;
    if (!outbox.ok && outbox.reason !== 'unavailable') {
      state.unavailable = true;
      state.status = 'Saved device progress needs attention and has been left untouched. Retry to reconnect your journal; no new progress will be saved until this is resolved.';
    } else state.status = outbox.ok ? 'Account journal up to date.' : 'Account journal loaded. Browser storage is unavailable; keep this page open until new progress syncs.';
    emit();
    if (pending.length) void syncJournal();
  } catch {
    if (version !== generation) return;
    state.ready = true; state.events = pending; state.unavailable = true;
    state.status = 'Your account journal could not load. Retry to see your saved progress; incomplete totals are hidden.'; emit();
  }
}
export function getJournalState() { return state; }
export function subscribeJournal(listener: (value: JournalState) => void) { listeners.add(listener); listener(state); return () => listeners.delete(listener); }
export function journalOwner() { return state.user?.id ?? (state.unavailable ? 'unavailable' : 'guest'); }
export function journalCloudAvailable() { return atlasCloudConfigured(); }
export function getGuestEvents() { return readGuest().events; }
export function initializeJournal() {
  return initialized ??= (async () => {
    try {
      cloud = await getAtlasCloud();
      if (!cloud) { useGuest(); return; }
      cloud.subscribeAuth(({ user, event }) => {
        if (event === 'PASSWORD_RECOVERY') { state.recovery = true; emit(); }
        // Supabase auth callbacks must finish before another auth request begins.
        setTimeout(() => {
          if (user?.id === state.user?.id && state.ready && !state.unavailable) return;
          if (user) void useAccount(user); else if (event === 'SIGNED_OUT') useGuest();
        }, 0);
      });
      const user = await cloud.getUser();
      if (user) await useAccount(user); else useGuest();
    } catch {
      state = { ...state, ready: true, unavailable: true, status: 'Account connection is unavailable. Reload before playing to keep progress attached to the right journal.' }; emit();
    }
  })();
}
export async function syncJournal() {
  if (!cloud || !state.user || syncing) return;
  const user = state.user; const version = generation;
  if (state.unavailable) { await useAccount(user); return; }
  syncing = true;
  state.status = 'Saving your journal…'; emit();
  try {
    while (pending.length && version === generation) {
      const batch = [...pending];
      const authoritative = await cloud.saveProgress(batch, user.id);
      if (version !== generation) return;
      const remoteKeys = new Set(authoritative.map(progressEventKey));
      if (batch.some(event => !remoteKeys.has(progressEventKey(event)))) throw new Error('Cloud readback did not confirm every action.');
      const sent = new Set(batch.map(progressEventKey));
      const unsent = pending.filter(event => !sent.has(progressEventKey(event)));
      const store = storage();
      let durableRemaining: AtlasProgressEvent[] = [];
      if (store) {
        const ack = acknowledgeOutbox(store, user.id, batch);
        if (!ack.ok) throw new Error('Could not confirm the local save.');
        const remaining = readPending(user.id);
        if (!remaining.ok) throw new Error('Could not read pending progress.');
        durableRemaining = remaining.events;
      }
      const dependencies = unsent.filter(event => event.kind === 'guess').flatMap(event => authoritative.filter(visit => visit.kind === 'visit' && visit.expeditionId === event.expeditionId && visit.roundIndex === event.roundIndex));
      pending = normalizeProgressEvents([...durableRemaining, ...dependencies, ...unsent]);
      state.events = normalizeProgressEvents([...authoritative, ...pending]);
    }
    if (version !== generation) return;
    state.pending = false; state.status = 'Saved to your account.'; emit();
  } catch {
    if (version !== generation) return;
    state.pending = pending.length > 0;
    const durable = readPending(user.id);
    const durableKeys = new Set(durable.events.map(progressEventKey));
    const retained = durable.ok && pending.every(event => durableKeys.has(progressEventKey(event)));
    state.status = retained ? 'Sync paused. New progress is saved on this device for this account. Retry when connected.' : 'Sync paused and browser storage is unavailable. Keep this page open and retry to save your progress.'; emit();
  } finally { if (version === generation) syncing = false; }
}
let recording = Promise.resolve();
export function recordJournalEvent(event: AtlasProgressEvent, owner: string) {
  // Every tab uses the same guest lock; account outbox writes use independent event keys.
  recording = recording.then(async () => {
    const save = () => recordEvent(event, owner);
    if (navigator.locks) await navigator.locks.request('lost-atlas-journal-write', save);
    else save();
  }).catch(() => { state.status = 'Your progress could not be saved. Keep this page open and retry.'; emit(); });
  return recording;
}
function recordEvent(event: AtlasProgressEvent, owner: string) {
  if (!state.ready || state.unavailable || journalOwner() !== owner) {
    state.status = 'Progress could not be saved for this expedition. Return to the lobby and start a new one after your journal connects.'; emit(); return;
  }
  const existing = owner === 'guest' ? normalizeProgressEvents([...readGuest().events, ...state.events]) : state.events;
  const result = appendProgressEvent(existing, event, { maxEvents: owner === 'guest' ? MAX_GUEST_PROGRESS_EVENTS : Infinity });
  if (result.status === 'duplicate') return;
  if (result.status !== 'added') {
    state.status = result.status === 'capacity' ? 'Your guest journal is full. Sign in and import it to keep collecting places.' : 'This visit could not be added to your journal.'; emit(); return;
  }
  if (!state.user) {
    const before = readGuest();
    state.events = result.events; guestMemory = result.events;
    const store = storage();
    // Do not overwrite a corrupted journal while showing the recovered in-memory view.
    const saved = before.status !== 'invalid' && store && writeGuestProgress(store, result.events);
    state.status = saved && saved.ok ? 'Saved in this browser.' : 'Your journal could not be written. Keep this page open; new progress has not been saved.';
    emit(); return;
  }
  const visit = event.kind === 'guess' ? result.events.find(item => item.expeditionId === event.expeditionId && item.roundIndex === event.roundIndex && item.kind === 'visit') : undefined;
  const durable = readPending(state.user.id);
  const candidate = normalizeProgressEvents([...(durable.ok ? durable.events : []), ...pending, ...(visit ? [visit] : []), event]);
  if (candidate.length > MAX_GUEST_PROGRESS_EVENTS) {
    state.status = 'Offline journal limit reached. Sync your pending progress before continuing.'; emit(); return;
  }
  const store = storage();
  const queued = store && enqueueOutbox(store, state.user.id, event, result.events);
  if (queued && !queued.ok && (queued.reason === 'capacity' || queued.reason === 'invalid' || queued.reason === 'conflict')) {
    state.status = 'New progress was not saved. Sync your pending journal before continuing.'; emit(); return;
  }
  state.events = result.events;
  pending = candidate;
  state.pending = true; emit(); void syncJournal();
}
export async function importGuestJournal() {
  if (!cloud || !state.user || !state.ready || state.unavailable) throw new Error('Sign in and load your journal first.');
  const user = state.user; const version = generation;
  const guest = getGuestEvents();
  const authoritative = await cloud.saveProgress(guest, user.id);
  if (version !== generation || state.user?.id !== user.id) throw new Error('Your account changed. Please retry.');
  state.events = normalizeProgressEvents([...authoritative, ...pending]);
  state.status = 'Guest progress added to your account. A copy remains in this browser.'; emit();
}
window.addEventListener('online', () => void syncJournal());
window.addEventListener('storage', () => { if (state.ready && !state.user && !state.unavailable) useGuest(); });
