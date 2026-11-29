import type { AuthChangeEvent, SupabaseClient, User } from '@supabase/supabase-js';
import { normalizeProgressEvents, validateProgressEvent, type AtlasProgressEvent } from './atlas-progress.ts';

export interface AtlasUser { id: string; email?: string }
export interface AtlasAuthChange { user: AtlasUser | null; event: AuthChangeEvent }
export interface AtlasCloud {
  getUser(): Promise<AtlasUser | null>;
  signUp(email: string, password: string): Promise<{ user: AtlasUser | null; confirmationRequired: boolean }>;
  signIn(email: string, password: string): Promise<AtlasUser>;
  sendPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Callback must remain synchronous. Queue any subsequent SDK work outside the callback. */
  subscribeAuth(callback: (change: AtlasAuthChange) => void): () => void;
  loadProgress(): Promise<AtlasProgressEvent[]>;
  /** Explicitly import or sync events for the currently signed-in account. Existing events win. */
  saveProgress(events: readonly AtlasProgressEvent[], expectedUserId: string): Promise<AtlasProgressEvent[]>;
}

function publicConfig(): { url: string; key: string } | null {
  const url = import.meta.env?.PUBLIC_SUPABASE_URL?.trim();
  const key = import.meta.env?.PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  // Refuse secret/service-role keys, including the older JWT form. Only a browser publishable key is valid here.
  if (!url || !key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/') return null;
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) return null;
    return { url: parsed.origin, key };
  } catch { return null; }
}

export function atlasCloudConfigured(): boolean { return publicConfig() !== null; }
const publicUser = (user: User | null): AtlasUser | null => user ? { id: user.id, ...(user.email ? { email: user.email } : {}) } : null;
const accountError = () => new Error('Please sign in again to sync your progress.');
const syncError = () => new Error('Cloud progress could not be saved or loaded. Your progress on this device is still available; try syncing again.');

function authError(error: { code?: string } | null, fallback: string): Error {
  switch (error?.code) {
    case 'invalid_credentials': return new Error('The email or password did not match. Try again or reset your password.');
    case 'email_not_confirmed': return new Error('Confirm your email before signing in.');
    case 'weak_password': return new Error('Choose a stronger password with at least 12 characters.');
    case 'same_password': return new Error('Choose a password you have not used for this account.');
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit': return new Error('Too many attempts. Please wait a few minutes and try again.');
    case 'email_address_not_authorized': return new Error('Account email delivery is not ready yet. Please try again later.');
    default: return new Error(fallback);
  }
}

function progressRedirect(): string {
  return new URL('/atlas/progress/', window.location.origin).href;
}

interface CloudEventRow {
  event_id: string; expedition_id: string; round_index: number; destination_id: string;
  kind: 'visit' | 'guess'; guess_id: string | null; occurred_at: string;
}
const eventColumns = 'event_id,expedition_id,round_index,destination_id,kind,guess_id,occurred_at';

/** Dependency-injected service; the production caller always supplies the official browser SDK. */
export function createAtlasCloudService(client: SupabaseClient): AtlasCloud {
  const listeners = new Set<(change: AtlasAuthChange) => void>();
  let latestChange: AtlasAuthChange | null = null;
  let pendingRecovery: AtlasAuthChange | null = null;
  // Register immediately: URL recovery can finish before the caller awaits this lazy service.
  client.auth.onAuthStateChange((event, session) => {
    const change = { user: publicUser(session?.user ?? null), event };
    latestChange = change;
    if (event === 'PASSWORD_RECOVERY') pendingRecovery = change;
    if (event === 'SIGNED_OUT') pendingRecovery = null;
    if (listeners.size) {
      for (const listener of listeners) listener(change);
      if (event === 'PASSWORD_RECOVERY') pendingRecovery = null;
    }
  });
  async function getUser(): Promise<AtlasUser | null> {
    const { data, error } = await client.auth.getUser();
    if (error) {
      if (error.name === 'AuthSessionMissingError') return null;
      throw authError(error, 'Your account could not be reached. Please check your connection and try again.');
    }
    return publicUser(data.user);
  }

  async function requireUser(expectedId?: string): Promise<AtlasUser> {
    const user = await getUser();
    if (!user || (expectedId && user.id !== expectedId)) throw accountError();
    return user;
  }

  async function readProgress(userId: string): Promise<AtlasProgressEvent[]> {
    const events: AtlasProgressEvent[] = [];
    // Pagination avoids Supabase's default response cap. A guard fails explicitly rather than silently truncating a collection.
    for (let offset = 0; offset < 100_000;) {
      const { data, error } = await client.from('atlas_progress_events').select(eventColumns)
        .eq('user_id', userId).order('occurred_at').order('event_id').range(offset, offset + 999);
      if (error || !data) throw syncError();
      for (const raw of data as CloudEventRow[]) {
        const date = new Date(raw.occurred_at);
        if (!Number.isFinite(date.valueOf())) throw syncError();
        const event = validateProgressEvent({
          id: raw.event_id, expeditionId: raw.expedition_id, roundIndex: raw.round_index,
          destinationId: raw.destination_id, kind: raw.kind,
          ...(raw.guess_id ? { guessId: raw.guess_id } : {}), occurredAt: date.toISOString(),
        });
        if (!event) throw syncError();
        events.push(event);
      }
      if (data.length === 0) {
        await requireUser(userId);
        return normalizeProgressEvents(events);
      }
      // Advance by actual rows, not the requested page size: hosted maxRows may be lower than 1,000.
      offset += data.length;
    }
    throw new Error('Your collection is too large for this view. Please contact the site owner; no progress has been removed.');
  }

  return {
    getUser,
    async signUp(email, password) {
      if (password.length < 12) throw new Error('Choose a password with at least 12 characters.');
      const { data, error } = await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: progressRedirect() } });
      if (error) throw authError(error, 'Your account could not be created. Please try again later.');
      return { user: publicUser(data.user), confirmationRequired: !data.session };
    },
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.user) throw authError(error, 'Sign-in did not complete. Please try again.');
      return publicUser(data.user)!;
    },
    async sendPasswordReset(email) {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: progressRedirect() });
      if (error) throw authError(error, 'The reset email could not be requested. Please try again later.');
    },
    async updatePassword(password) {
      if (password.length < 12) throw new Error('Choose a password with at least 12 characters.');
      await requireUser();
      const { error } = await client.auth.updateUser({ password });
      if (error) throw authError(error, 'Your password could not be changed. Please request a new reset link and try again.');
    },
    async signOut() {
      // Clear this browser's session. Other devices keep their sessions until the owner signs them out.
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw authError(error, 'Sign-out did not complete. Please try again.');
    },
    subscribeAuth(callback) {
      listeners.add(callback);
      const initial = pendingRecovery ?? latestChange;
      if (initial) queueMicrotask(() => {
        if (!listeners.has(callback) || latestChange?.user?.id !== initial.user?.id) return;
        callback(initial);
        if (initial.event === 'PASSWORD_RECOVERY') pendingRecovery = null;
      });
      return () => { listeners.delete(callback); };
    },
    async loadProgress() {
      return readProgress((await requireUser()).id);
    },
    async saveProgress(events, expectedUserId) {
      if (events.length > 2000 || events.some((event) => !validateProgressEvent(event))) throw new Error('This progress batch is invalid. No cloud changes were requested.');
      const user = await requireUser(expectedUserId);
      const existing = await readProgress(user.id);
      const knownIds = new Set(existing.map((event) => event.id));
      // Existing account answers are authoritative. Normalize also rejects orphan or conflicting guesses.
      const merged = normalizeProgressEvents([...existing, ...events]);
      const pending = merged.filter((event) => !knownIds.has(event.id));
      for (const kind of ['visit', 'guess'] as const) {
        const rows = pending.filter((event) => event.kind === kind);
        for (let offset = 0; offset < rows.length; offset += 100) {
          await requireUser(user.id);
          const values = rows.slice(offset, offset + 100).map((event) => ({
            user_id: user.id, event_id: event.id, expedition_id: event.expeditionId,
            round_index: event.roundIndex, destination_id: event.destinationId, kind: event.kind,
            guess_id: event.guessId ?? null, occurred_at: event.occurredAt,
          }));
          const { error } = await client.from('atlas_progress_events').upsert(values, {
            onConflict: 'user_id,expedition_id,round_index,kind', ignoreDuplicates: true,
          });
          // Uncertain writes are not retried here. A subsequent explicit sync reconciles first.
          if (error) throw syncError();
        }
      }
      return readProgress(user.id);
    },
  };
}

let service: Promise<AtlasCloud | null> | undefined;
/** Missing public configuration is an expected deployment state, not a build-time crash. */
export function getAtlasCloud(): Promise<AtlasCloud | null> {
  if (!service) service = (async () => {
    const config = publicConfig();
    if (!config || typeof window === 'undefined') return null;
    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(config.url, config.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'lost-atlas-auth' },
    });
    return createAtlasCloudService(client);
  })();
  return service;
}
