import { createExpedition, DESTINATIONS, GAMES, getDestination, scoreGuess, searchDestinations, type Destination, type GameId } from '../lib/jrpg-atlas';
import type { createAlexandriaExperience } from './alexandria-runtime';
import { initializeJournal, subscribeJournal, getJournalState, journalOwner, recordJournalEvent } from './atlas-progress-session';

type Phase = 'loading' | 'explore' | 'choose' | 'reveal' | 'results' | 'error';
type Answer = { destination: Destination; guess: Destination; points: number };
const element = <T extends HTMLElement = HTMLElement>(name: string) => document.querySelector<T>(`[data-atlas-${name}]`)!;
const dialog = element<HTMLDialogElement>('dialog');
const view = element('view');
const launch = element<HTMLFormElement>('launch');
const filter = document.querySelector<HTMLSelectElement>('#atlas-game')!;
const search = element<HTMLInputElement>('search');
const answers = element('answers');
const lock = element<HTMLButtonElement>('lock');
const start = element<HTMLButtonElement>('start');
const gameName = (id: GameId) => GAMES.find(game => game.id === id)!.name;
let deck: Destination[] = [];
let history: Answer[] = [];
let round = 0;
let phase: Phase = 'loading';
let selected: Destination | undefined;
let controller: AbortController | undefined;
let experience: Awaited<ReturnType<typeof createAlexandriaExperience>> | undefined;
let session = 0;
let activeFilter: GameId | 'all' = 'all';
let savedScroll = 0;
let expeditionId = '';
let progressOwner = 'guest';

function setPhase(next: Phase) {
  phase = next;
  dialog.dataset.phase = next;
  dialog.dispatchEvent(new Event('exploration:pause'));
  element('explore').hidden = next !== 'explore';
  element('chooser').hidden = next !== 'choose';
  element('reveal').hidden = next !== 'reveal';
  element('results').hidden = next !== 'results';
  element('loading').hidden = next !== 'loading' && next !== 'error';
  element('retry').hidden = next !== 'error';
  view.inert = next !== 'explore';
  view.tabIndex = next === 'explore' ? 0 : -1;
}
function stopWorld() {
  session++;
  controller?.abort();
  controller = undefined;
  experience?.dispose();
  experience = undefined;
}
function updateRoundCount() {
  const available = DESTINATIONS.filter(item => item.playable && (filter.value === 'all' || item.gameId === filter.value)).length;
  const count = Math.min(5, available);
  element('rounds').textContent = `${count} ${count === 1 ? 'location' : 'locations'} · one guess each · take your time`;
  start.disabled = !count;
}
function showError() {
  if (!dialog.open) return;
  // A committed guess survives GPU loss: keep its reveal and Next action usable.
  if (phase === 'reveal') {
    stopWorld();
    element('world-warning').hidden = false;
    return;
  }
  setPhase('error');
  dialog.querySelector<HTMLElement>('[data-alexandria-loading]')!.textContent = 'This world could not open. Try again, or leave the expedition. Your completed guesses are kept until you leave.';
  element('retry').focus({ preventScroll: true });
}
async function loadRound() {
  stopWorld();
  const version = session;
  controller = new AbortController();
  const signal = controller.signal;
  selected = undefined;
  lock.disabled = true;
  setPhase('loading');
  element('progress').textContent = `Round ${round + 1} of ${deck.length} · ${history.reduce((total, answer) => total + answer.points, 0).toLocaleString()} pts`;
  document.querySelector('#atlas-round-title')!.textContent = 'Somewhere familiar';
  view.setAttribute('aria-label', 'Mystery location. Drag to look, use WASD to walk.');
  dialog.querySelector<HTMLElement>('[data-alexandria-loading]')!.textContent = 'Finding your next destination…';
  element('exit').focus({ preventScroll: true });
  try {
    const { createAlexandriaExperience } = await import('./alexandria-runtime');
    signal.throwIfAborted();
    const runtime = await createAlexandriaExperience(dialog, view, signal, deck[round].sceneId!, {
      anonymous: true,
      canNavigate: () => phase === 'explore',
      onError: showError,
      onFirstFrame: () => {
        if (version !== session || signal.aborted || !dialog.open) return;
        recordJournalEvent({ id: crypto.randomUUID(), expeditionId, roundIndex: round, destinationId: deck[round].id, kind: 'visit', occurredAt: new Date().toISOString() }, progressOwner);
        setPhase('explore');
        view.focus({ preventScroll: true });
      },
    });
    if (version !== session || signal.aborted || !dialog.open) { runtime.dispose(); return; }
    experience = runtime;
  } catch (error) {
    if (version !== session || signal.aborted) return;
    console.error('The expedition view could not open.', error);
    showError();
  }
}
function begin() {
  if (!getJournalState().ready) return;
  activeFilter = filter.value as GameId | 'all';
  deck = createExpedition({ gameId: activeFilter, rounds: 5 });
  if (!deck.length) return;
  history = [];
  round = 0;
  expeditionId = crypto.randomUUID();
  progressOwner = journalOwner();
  if (!dialog.open) {
    savedScroll = window.scrollY;
    document.documentElement.dataset.atlasActive = '';
    dialog.showModal();
  }
  void loadRound();
}
function renderChoices() {
  const matches = searchDestinations(search.value);
  answers.replaceChildren();
  element('answer-count').textContent = `${matches.length} ${matches.length === 1 ? 'place' : 'places'}${search.value.trim() ? ' found' : ' in the atlas'}`;
  if (!matches.length) {
    const empty = document.createElement('p'); empty.className = 'atlas-empty';
    empty.textContent = 'No places found. Try a city name or a game, like “Final Fantasy IX”.'; answers.append(empty);
  }
  for (const destination of matches) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'atlas-answer';
    button.dataset.destination = destination.id;
    button.setAttribute('aria-pressed', String(selected?.id === destination.id));
    const lines = document.createElement('span');
    const city = document.createElement('strong'); city.textContent = destination.name;
    const game = document.createElement('small'); game.textContent = gameName(destination.gameId);
    lines.append(city, game); button.append(lines); answers.append(button);
  }
}
function choose() {
  if (phase !== 'explore') return;
  setPhase('choose');
  search.value = '';
  renderChoices();
  element('selection').textContent = selected ? `${selected.name} · ${gameName(selected.gameId)}` : 'Select a city to make your guess.';
  search.focus({ preventScroll: true });
}
function returnToExplore() {
  if (phase !== 'choose') return;
  setPhase('explore'); view.focus({ preventScroll: true });
}
function confirmGuess() {
  if (phase !== 'choose' || !selected || history.length !== round) return;
  const destination = deck[round];
  const points = scoreGuess(destination.id, selected.id);
  history.push({ destination, guess: selected, points });
  recordJournalEvent({ id: crypto.randomUUID(), expeditionId, roundIndex: round, destinationId: destination.id, kind: 'guess', guessId: selected.id, occurredAt: new Date().toISOString() }, progressOwner);
  element('progress').textContent = `Round ${round + 1} of ${deck.length} · ${history.reduce((total, answer) => total + answer.points, 0).toLocaleString()} pts`;
  element('world-warning').hidden = true;
  setPhase('reveal');
  element('verdict').textContent = points ? '✧ You remembered.' : 'A familiar world. A different place.';
  element('reveal-game').textContent = gameName(destination.gameId);
  element('reveal-title').textContent = destination.name;
  element('description').textContent = destination.description;
  element('landmark').textContent = destination.landmark ?? destination.description;
  element('your-guess').textContent = `Your guess: ${selected.name} · ${gameName(selected.gameId)}`;
  element('points').textContent = `+${points.toLocaleString()} points`;
  element('next').textContent = round + 1 === deck.length ? 'See results' : 'Next location';
  view.setAttribute('aria-label', `First-person view of ${destination.name}`);
  document.querySelector('#atlas-round-title')!.textContent = destination.name;
  element('next').focus({ preventScroll: true });
}
function showResults() {
  stopWorld();
  setPhase('results');
  const score = history.reduce((total, answer) => total + answer.points, 0);
  const total = history.length * 1000;
  element('progress').textContent = 'Expedition complete';
  document.querySelector('#atlas-round-title')!.textContent = 'Expedition complete';
  element('final-score').replaceChildren();
  element('final-score').append(document.createTextNode(score.toLocaleString() + ' '));
  const outOf = document.createElement('small'); outOf.textContent = `/ ${total.toLocaleString()} points`; element('final-score').append(outOf);
  const correct = history.filter(answer => answer.points).length;
  element('results-note').textContent = `${correct} of ${history.length} ${history.length === 1 ? 'place' : 'places'} remembered. ${correct === history.length ? 'Your memory knows the way.' : 'There’s always another journey.'}`;
  const list = element('results-list'); list.replaceChildren();
  history.forEach((answer, index) => {
    const row = document.createElement('li'); row.className = 'atlas-result-row';
    const number = document.createElement('span'); number.className = 'atlas-result-number'; number.textContent = String(index + 1).padStart(2, '0');
    const info = document.createElement('div');
    const title = document.createElement('strong'); title.textContent = answer.destination.name;
    const details = document.createElement('small'); details.textContent = `${gameName(answer.destination.gameId)} · ${answer.points ? 'Correct' : `You chose ${answer.guess.name}`}`;
    info.append(title, details);
    const points = document.createElement('span'); points.className = 'atlas-result-points'; points.textContent = `+${answer.points.toLocaleString()}`;
    row.append(number, info, points); list.append(row);
  });
  element('replay').focus({ preventScroll: true });
}
launch.addEventListener('submit', event => { event.preventDefault(); begin(); });
filter.addEventListener('change', updateRoundCount);
element('guess').addEventListener('click', choose);
element('back').addEventListener('click', returnToExplore);
search.addEventListener('input', renderChoices);
answers.addEventListener('click', event => {
  if (phase !== 'choose' || !(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLButtonElement>('[data-destination]');
  if (!button) return;
  selected = getDestination(button.dataset.destination!);
  if (!selected) return;
  for (const choice of answers.querySelectorAll('[data-destination]')) choice.setAttribute('aria-pressed', String(choice === button));
  lock.disabled = false;
  element('selection').textContent = `${selected.name} · ${gameName(selected.gameId)}`;
});
lock.addEventListener('click', confirmGuess);
element('next').addEventListener('click', () => {
  if (phase !== 'reveal') return;
  if (round + 1 === deck.length) showResults();
  else { round++; void loadRound(); }
});
element('retry').addEventListener('click', () => { if (phase === 'error') void loadRound(); });
element('replay').addEventListener('click', () => {
  if (phase !== 'results') return;
  filter.value = activeFilter; begin();
});
for (const name of ['exit', 'home']) element(name).addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', event => { if (phase === 'choose') { event.preventDefault(); returnToExplore(); } });
dialog.addEventListener('close', () => {
  stopWorld();
  delete document.documentElement.dataset.atlasActive;
  window.scrollTo({ top: savedScroll, behavior: 'instant' });
  start.focus({ preventScroll: true });
});
window.addEventListener('pagehide', () => { if (dialog.open) dialog.close(); });
subscribeJournal(state => {
  for (const label of document.querySelectorAll<HTMLElement>('[data-journal-save-status]')) label.textContent = state.status;
  start.disabled = !state.ready;
});
void initializeJournal().then(updateRoundCount);
