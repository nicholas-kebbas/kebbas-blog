# Lost Atlas

A standalone place-guessing game at `/atlas/`, added November 29, 2026. The personal city gallery at `/` and futuristic experience at `/futuristic/` remain available.

## First release

- 18 compact, first-person world vignettes: twelve FFIX locations, plus Narshe (FFVI), Midgar (original FFVII), Balamb (FFVIII), Luca (FFX), Bale (The Legend of Dragoon), and the Kingdom of Zeal (Chrono Trigger).
- 73 searchable answer choices across those seven games. The remaining 55 entries are answer choices, not yet explorable scenes.
- A mixed expedition draws five different games before repeating any game. A single-game expedition contains up to five built locations; six games currently have one built location each.
- One locked guess per round, or **Skip this location** to move straight to the next world. Skipping is available while exploring, in the answer picker and after a load error. Correct answers earn 1,000 points; incorrect answers earn zero. Skips create no guess and contribute no possible points. There is no timer or speed bonus.
- The city, game and landmark notes are withheld until the guess is committed. Then the answer and its recognition cues appear; the final summary lists guesses and skipped places separately. An entirely skipped expedition shows “Just exploring” instead of a misleading 0/0 score.
- Desktop: drag to look, WASD to walk, arrow keys to move and turn. Phone: separate analog walk/look pads. Search and reveal panels pause movement. Escape closes the answer panel first, then leaves the expedition.
- A guest journal at `/atlas/progress/` stores explored and correctly matched locations in this browser. A successful rendered frame records a visit; skipping preserves that visit as “Explored · no guess,” while a failed world does not receive visit credit. Leaving or refreshing ends the active expedition, but saved visits and guesses persist. Account sync is implemented behind configuration gates and remains disabled until the owner configures and verifies Supabase and email delivery. There is no leaderboard or telemetry. This client-side game is casual: source inspection can reveal the answers; no anti-cheat claim is made.

## Fidelity and scope

These are original fan interpretations, not extracted game maps or complete cities. The walkable area is a short, bounded route. Source images are research references and are not shipped in this release. City silhouettes, routes and scale have been adapted for first-person viewing. The game also includes settlements and a kingdom, not only municipal cities. Game names belong to their respective owners; there is no affiliation or endorsement.

Reference records:

- [Skip controls and November 29 world detail pass](detail-pass-2026-11-29.md)
- [Catalogue, naming and answer-only scope](catalog-sources.md)
- [Narshe, Midgar and Balamb](ff678.md)
- [Luca, Bale and Zeal](spira-dragoon-zeal.md)
- [Existing FFIX research](../ffix-worlds/README.md)

## Structure and expansion

- `src/lib/jrpg-atlas.ts`: games, destinations, filtered search, shuffled decks and scoring. Only a `playable` destination with a valid `sceneId` may be drawn.
- `src/pages/atlas.astro`, `src/styles/jrpg-atlas.css`, `src/scripts/jrpg-atlas.ts`: lobby, accessible answer controls, round/reveal/results flow and resource lifecycle.
- `src/lib/city-worlds.ts`: shared scene ownership; builds just the current world.
- `src/lib/city-worlds-ff678.ts`, `src/lib/city-worlds-jrpg.ts`: six added original scene builders. Existing FFIX builders are reused.
- `src/scripts/alexandria-runtime.ts`: shared renderer, optional anonymous mode and navigation suspension. Existing gallery calls retain their prior behavior.

Before marking another location playable, research its particular game/version, author its recognizable landmark and bounded route, document adaptations, add floor/clearance/entry visibility checks, and inspect the rendered world. Adding a name to the answer catalogue alone does not produce a scene.

## Verification

`npm test` covers game selection, no repeated destinations, 1,000-point scoring contract, search normalization, finite scene geometry, actual supporting floors, connected bounded routes, entry landmark visibility at desktop and phone aspect ratios, and resource disposal. The original Alexandria castle visibility regression remains in place.

`npm run build` produces the static page. Browser review covers start, hidden identity, walking, search without movement, one committed guess, correct and incorrect reveals, skip from world and answer panels, all-skipped and mixed results, next round, replay, exit, and phone control/panel layout. GPU errors before a guess allow retry; errors after a committed guess preserve the reveal and Next action. No physical-handset performance or exact game-map fidelity is implied by these checks.
