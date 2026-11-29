import { GAMES, getDestination, type GameId } from '../lib/jrpg-atlas';
import { summarizeProgress, progressEventKey } from '../lib/atlas-progress';
import { getAtlasCloud } from '../lib/atlas-cloud';
import { initializeJournal, subscribeJournal, getJournalState, journalCloudAvailable, getGuestEvents, importGuestJournal, syncJournal } from './atlas-progress-session';

const el = <T extends HTMLElement = HTMLElement>(name: string) => document.querySelector<T>(`[data-journal-${name}]`)!;
const gameFilter = document.querySelector<HTMLSelectElement>('#journal-game')!;
const statusFilter = document.querySelector<HTMLSelectElement>('#journal-state')!;
const gameName = (id: GameId) => GAMES.find(game => game.id === id)!.name;
const date = (iso: string) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
const number = (value: number) => value.toLocaleString();
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, className = '') {
  const item = document.createElement(tag); item.textContent = text; if (className) item.className = className; return item;
}
const auth = el<HTMLDialogElement>('auth');
const authForm = el<HTMLFormElement>('auth-form');
const email = document.querySelector<HTMLInputElement>('#auth-email')!;
const password = document.querySelector<HTMLInputElement>('#auth-password')!;
type AuthMode = 'signin' | 'signup' | 'reset' | 'recovery';
let authMode: AuthMode = 'signin';
let handledRecovery = false;
let authBusy = false;
let lastEvents: unknown;
let lastFilters = '';
function render() {
  const state = getJournalState();
  const unavailable = !state.ready || state.unavailable;
  const summary = summarizeProgress(state.events);
  el('account-name').textContent = state.user ? `Your account · ${state.user.email ?? 'Explorer'}` : 'Guest journal';
  el('storage-note').textContent = state.user
    ? 'Your collection belongs to this account and is private. Pending progress stays on this device until it syncs.'
    : 'Saved in this browser. Clearing browser data clears this guest journal.';
  el('status').textContent = state.status;
  el('auth-open').hidden = !journalCloudAvailable() || !!state.user;
  el('signout').hidden = !state.user;
  el('change-password').hidden = !state.user;
  el('sync').hidden = !state.user || (!state.pending && !state.unavailable);
  for (const [name, value] of Object.entries({ matched: summary.totals.matched, seen: summary.totals.seen, correct: summary.totals.correct, score: summary.totals.score, journeys: summary.totals.expeditions })) el(name).textContent = unavailable ? '—' : number(value);
  el('completion').textContent = `of ${summary.totals.playable} playable places`;
  const keys = new Set(state.events.map(progressEventKey));
  const guest = getGuestEvents();
  const importable = guest.some(event => !keys.has(progressEventKey(event)));
  el('import').hidden = !state.user || unavailable || !importable;
  el('import-note').textContent = `${summarizeProgress(guest).totals.seen} explored places in this browser’s guest journal. Add this progress only if it’s yours.`;
  if (state.recovery && !handledRecovery) { handledRecovery = true; openAuth('recovery'); }
  const filters = `${gameFilter.value}:${statusFilter.value}:${unavailable}`;
  if (lastEvents === state.events && lastFilters === filters) return;
  lastEvents = state.events; lastFilters = filters;
  const cities = summary.cities.filter(city => (gameFilter.value === 'all' || city.gameId === gameFilter.value) && (statusFilter.value === 'all' || (statusFilter.value === 'matched' ? city.status === 'matched' : city.status !== 'matched')));
  el('cities').replaceChildren();
  el('count').textContent = unavailable ? 'Journal unavailable' : `${cities.length} ${cities.length === 1 ? 'place' : 'places'}`;
  el('empty').hidden = unavailable || cities.length > 0;
  if (!unavailable) for (const city of cities) {
    // A visit is saved immediately, so exposing its individual marker, name,
    // game or date would give away an active round in another tab.
    const matched = city.status === 'matched';
    const card = node('article', '', 'journal-city'); card.dataset.status = matched ? 'matched' : 'unseen';
    const heading = node('div', '', 'journal-city-heading');
    const symbol = node('span', matched ? '✧' : '○', 'journal-city-symbol'); symbol.setAttribute('aria-hidden', 'true');
    heading.append(node('span', matched ? gameName(city.gameId) : 'A world to remember', 'journal-city-game'), symbol);
    card.append(heading, node('h3', matched ? city.name : 'Uncharted'));
    card.append(node('p', matched ? 'Matched correctly' : 'Make a correct guess to reveal this place.', 'journal-city-state'));
    if (matched && city.firstMatchedAt) card.append(node('p', `First matched ${date(city.firstMatchedAt)}`, 'journal-city-detail'));
    if (matched && city.attempts) card.append(node('p', `${city.correctMatches} correct / ${city.attempts} ${city.attempts === 1 ? 'guess' : 'guesses'}`, 'journal-city-detail'));
    el('cities').append(card);
  }
  const history = el('history'); history.replaceChildren();
  if (unavailable) { history.append(node('p', 'Your journal will appear here once it connects.', 'journal-empty')); return; }
  if (!summary.expeditions.length) { history.append(node('p', 'Your first journey is still ahead. Step into a world and your journal begins.', 'journal-empty')); return; }
  for (const expedition of summary.expeditions.slice(0, 20)) {
    const details = node('details', ''); const heading = node('summary', '');
    const description = node('span', '');
    description.append(node('strong', date(expedition.startedAt)), node('small', `${expedition.visitedCount} explored · ${expedition.answeredCount ? `${expedition.correctCount} correct of ${expedition.answeredCount} ${expedition.answeredCount === 1 ? 'guess' : 'guesses'}` : 'no guesses'}`));
    heading.append(description, node('span', `${number(expedition.score)} pts`, 'journal-history-score'));
    const rounds = node('ol', '', 'journal-rounds');
    for (const round of expedition.rounds) {
      const destination = getDestination(round.destinationId)!;
      const answered = round.guessId !== null;
      const row = node('li', ''); const label = node('span', answered ? destination.name : 'Unknown location');
      if (answered) label.append(node('small', gameName(destination.gameId)));
      const result = node('span', round.correct === null ? 'Explored · no guess' : round.correct ? '✧ Correct · +1,000' : `Chose ${getDestination(round.guessId!)!.name}`);
      row.append(label, result); rounds.append(row);
    }
    details.append(heading, rounds); history.append(details);
  }
}
function openAuth(mode: AuthMode) {
  authMode = mode;
  const titles = { signin: 'Welcome back.', signup: 'Begin your journal.', reset: 'Find your way back.', recovery: 'A fresh start.' };
  document.querySelector('#auth-title')!.textContent = titles[mode];
  el('auth-note').textContent = mode === 'signup' ? 'Create an account to carry your collection across devices.' : mode === 'reset' ? 'We’ll send a password reset link to your email.' : mode === 'recovery' ? 'Choose a new password for your account.' : 'Sign in to keep your journal across devices.';
  el('auth-submit').textContent = mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'recovery' ? 'Save new password' : 'Sign in';
  el('email-field').hidden = mode === 'recovery'; email.required = mode !== 'recovery';
  el('password-field').hidden = mode === 'reset'; password.required = mode !== 'reset';
  password.minLength = mode === 'signin' ? 1 : 12;
  password.autocomplete = mode === 'signin' ? 'current-password' : 'new-password'; password.value = '';
  el('password-help').hidden = mode === 'signin' || mode === 'reset';
  el('auth-switch').hidden = mode === 'recovery';
  el('auth-switch').textContent = mode === 'signin' ? 'Create an account' : 'Already have an account? Sign in';
  el('auth-reset').hidden = mode !== 'signin';
  el('auth-status').textContent = '';
  if (!auth.open) auth.showModal();
  (mode === 'recovery' ? password : email).focus();
}
el('change-password').addEventListener('click', () => openAuth('recovery'));
el('auth-open').addEventListener('click', () => openAuth('signin'));
el('auth-close').addEventListener('click', () => auth.close());
auth.addEventListener('close', () => { password.value = ''; email.value = ''; });
el('auth-switch').addEventListener('click', () => { if (!authBusy) openAuth(authMode === 'signin' ? 'signup' : 'signin'); });
el('auth-reset').addEventListener('click', () => { if (!authBusy) openAuth('reset'); });
authForm.addEventListener('submit', async event => {
  event.preventDefault(); if (authBusy) return;
  const cloud = await getAtlasCloud(); if (!cloud) return;
  authBusy = true; el<HTMLButtonElement>('auth-submit').disabled = true; el('auth-status').textContent = 'One moment…';
  const value = password.value; password.value = '';
  try {
    if (authMode === 'signin') { await cloud.signIn(email.value.trim(), value); auth.close(); }
    else if (authMode === 'signup') {
      const result = await cloud.signUp(email.value.trim(), value);
      if (result.confirmationRequired) el('auth-status').textContent = 'Check your email for a confirmation link. Once confirmed, come back and sign in.';
      else auth.close();
    } else if (authMode === 'reset') {
      await cloud.sendPasswordReset(email.value.trim());
      el('auth-status').textContent = 'If an account exists for that email, a reset link will arrive shortly.';
    } else {
      await cloud.updatePassword(value); auth.close();
      el('status').textContent = 'Your password has been updated.';
    }
  } catch (error) { el('auth-status').textContent = error instanceof Error ? error.message : 'Something went wrong. Please try again.'; }
  finally { authBusy = false; el<HTMLButtonElement>('auth-submit').disabled = false; }
});
el('signout').addEventListener('click', async () => {
  const button = el<HTMLButtonElement>('signout'); button.disabled = true;
  try { await (await getAtlasCloud())?.signOut(); }
  catch { el('status').textContent = 'Sign-out could not finish. Please retry.'; }
  finally { button.disabled = false; }
});
el('import-button').addEventListener('click', async () => {
  const button = el<HTMLButtonElement>('import-button'); button.disabled = true;
  try { await importGuestJournal(); }
  catch { el('status').textContent = 'Guest progress has not been confirmed in your account. It is still in this browser; retry when connected.'; }
  finally { button.disabled = false; }
});
el('sync').addEventListener('click', () => void syncJournal());
gameFilter.addEventListener('change', render); statusFilter.addEventListener('change', render);
subscribeJournal(render);
void initializeJournal();
