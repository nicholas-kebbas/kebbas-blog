# JRPG Atlas: location catalogue and reveal cues

Checked November 29, 2026. This is an independent fan project. Names identify the games' fictional places; the implementation does not imply publisher affiliation. No game music, extracted models or third-party screenshot assets were acquired for production by this catalogue work.

## Scope

The catalogue in `src/lib/jrpg-atlas.ts` contains **73 answer choices across seven games**. It includes towns, villages and inhabited castle/kingdom settings alongside cities. **18 entries are marked playable**: the existing twelve FFIX scenes, plus Narshe, Midgar, Balamb, Luca, Bale and Zeal. The other 55 entries are answer choices only and have no `sceneId`. Adding a catalogue entry does not create an explorable world.

`playable` is a routing contract for the scene implementation; it is not a claim that this note independently verifies rendering or deployment. The scene renderer and browser checks must pass before the game is released.

| Game | Answer choices | Playable scene IDs |
| --- | ---: | --- |
| Final Fantasy VI | 12 | `narshe` |
| Final Fantasy VII | 13 | `midgar` |
| Final Fantasy VIII | 8 | `balamb` |
| Final Fantasy IX | 12 | `alexandria`, `dali`, `lindblum`, `burmecia`, `treno`, `cleyra`, `conde-petie`, `black-mage-village`, `madain-sari`, `esto-gaza`, `daguerreo`, `bran-bal` |
| Final Fantasy X | 7 | `luca` |
| The Legend of Dragoon | 13 | `bale` |
| Chrono Trigger | 8 | `zeal` |

## Association and naming sources

Sources below were read as text/indexes. They establish game associations, names and short setting cues, not a complete geometric survey. Detailed first-person layouts remain authored adaptations. The older FFIX research linked below contains separate image-based observations.

- **Final Fantasy VI:** [Final Fantasy Kingdom world maps](https://www.finalfantasykingdom.net/6snesworldmaps.php) lists all twelve selected locations in its World of Balance index. [FantasyAnime's FFVI map index](https://fantasyanime.com/finalfantasy/ff6/ff6maps.htm) corroborates the canonical spelling **Kohlingen**; the former source misspells it “Kohligen.” Descriptions that depend on the original world layout explicitly say World of Balance. The catalogue does not treat the later world map as unchanged.
- **Final Fantasy VII:** [Jegged's location index](https://jegged.com/Games/Final-Fantasy-VII/Locations/) lists all thirteen choices. The [Japanese-English game-text project scene index](https://jackindisguise.github.io/final-fantasy-vii-catalog/scenes.html) corroborates the names used in the original game. **North Corel** is kept distinct from Corel Prison. **Icicle Inn** denotes the settlement, not just an inn building. [Square Enix's Rebirth world page](https://www.square-enix.com/ffvii/en-us/games/rebirth/world/) corroborates shared identity cues for Kalm, Junon, Costa del Sol, Gongaga, Cosmo Canyon and Nibelheim; it is not authority to silently substitute a Remake-era layout for the original game's.
- **Final Fantasy VIII:** [Gamer Corner location table](https://guides.gamercorner.net/ffviii/tables/locations?d=a&s=nam) and [Final Fantasy Online's world catalogue](https://www.ffonline.com/ff8/world/Balamb-Town) establish the eight settlements. **Balamb** means the harbor town, not Balamb Garden. **Fishermans Horizon** follows the English in-game label without an inserted apostrophe. Esthar denotes the city, not the whole country.
- **Final Fantasy IX:** The existing [urban](../ffix-worlds/cities-urban.md), [rural](../ffix-worlds/cities-rural.md) and [otherworld](../ffix-worlds/cities-otherworld.md) studies cover the twelve names and setting cues, with linked game captures and walkthroughs. The [location index](https://jegged.com/Games/Final-Fantasy-IX/Locations/) organizes them by continent. Alexandria's castle cue follows the November 28 follow-up in the urban study, superseding its earlier silhouette deferral. Preserve the castle and crystal blade.
- **Final Fantasy X:** [Jegged's location index](https://jegged.com/Games/Final-Fantasy-X/Locations/) covers Besaid, Kilika, Luca, Guadosalam, Bevelle, Home and Zanarkand. **Home** is displayed as the game's name, with the stable internal ID `al-bhed-home`. Zanarkand's reveal text avoids merging the opening city and the later ruins into one physical state; it is not playable in this release.
- **The Legend of Dragoon:** The community project's [Locations table](https://legendofdragoon.org/wiki/Locations) lists all thirteen selected names and their regions. Its [Stardust guide](https://legendofdragoon.org/wiki/Stardust) corroborates civic landmarks such as Kazas's Black Castle, Fletz's Twin Castle and Furni's boat routes. Neet is identified as remains rather than a currently intact city. Source spelling **Mille Seseau** is retained.
- **Chrono Trigger:** The [era/location index](https://www.wiki.ctjot.com/doku.php?id=areas) corroborates Truce, Porre, Dorino, Medina, Choras, Ioka, Laruba and Zeal-area names with their era labels. This is a randomizer project's reference index: only unchanged names and eras are used, not its altered gameplay. [SNES Maps](https://snesmaps.com/maps/ChronoTrigger/ChronoTriggerMapSelect.html) provides an original-game map index for corroboration. **Zeal** is the floating kingdom, not a claim that it is a single municipality; Kajar and Enhasa are not separately playable. Repeated towns across eras are one answer choice, avoiding ambiguous duplicate names. Laruba is described as ruins.

## Recognition cues for the six added worlds

These are short reveal hints, not claims of one-to-one geometry or of every landmark being traversable.

| Location | Source-backed cue | Evidence |
| --- | --- | --- |
| Narshe | Snow, mountain mines, boilers and pipes | [Narshe geography](https://finalfantasy.fandom.com/wiki/Narshe), [opening walkthrough](https://vorxu.com/final-fantasy-6-pixel-remaster/walkthrough/narshe); [Square Enix Pixel Remaster Narshe artwork](https://www.jp.square-enix.com/ff_pixelremaster/digital-contents/download/FF_PR_bookcover_03_A3.pdf) is an official visual-reference pointer. |
| Midgar | Mako reactors, raised plate, Shinra skyline | [Square Enix FFVII Special Part 4](https://na.finalfantasy.com/topics/165) explicitly identifies eight mako reactors and the headquarters; [Midgar's geography summary](https://en.wikipedia.org/wiki/Midgar) corroborates the upper plate and lower streets. |
| Balamb | Harbor, station and hotel | [Final Fantasy Online: Balamb Town](https://www.ffonline.com/ff8/world/Balamb-Town) describes those facilities and distinguishes the town from Garden. |
| Luca | Coastal port and blitzball stadium | [Jegged: Luca](https://jegged.com/Games/Final-Fantasy-X/Locations/Luca.html) identifies the port, stadium and arrival docks. |
| Bale | Brick/clay streets, Indels Castle, waterways | [Legend of Dragoon community project: Bale](https://legendofdragoon.org/wiki/Bale) describes Basil's capital, its building materials, castle spires and waterways. |
| Zeal | Floating islands, cloud layer and waterfalls | The [Chrono Trigger map index](https://snesmaps.com/maps/ChronoTrigger/ChronoTriggerMapSelect.html) identifies the Kingdom of Zeal; [gamevironments' Zeal study, Figure 5](https://journals.suub.uni-bremen.de/index.php/gamevironments/article/download/287/424/3197) reproduces and discusses the game's floating archipelago. Use the game-era label **12,000 BC**; do not repeat inconsistent AD/BC labels in the article's prose. |

The text search result for Narshe supplied the geography extract; direct Fandom index opens returned access errors and were not treated as successfully read pages. An Almanauts FFVIII map returned 410 and an Eyes on Final Fantasy page timed out; neither is the sole evidence for any included entry. No access workaround was attempted.

## Game rules and verification

- A default expedition contains up to five playable destinations. Shuffle the game pools and take one destination from each before revisiting a game, so five available games produce five distinct-game rounds.
- A game filter draws only that game's built scenes, capped by availability. A one-scene game produces one round, not five repeats.
- `random` is injectable for repeatable decks. Shuffles use Fisher–Yates; the catalogue is never mutated.
- The complete catalogue remains searchable as answers, including places not yet built. Search ignores letter case, accents, spaces and punctuation.
- A correct known playable answer earns 1,000 points. A wrong or invalid answer earns zero. There is no speed penalty, so exploring or using accessible controls costs no points.
- `tests/jrpg-atlas.test.ts` checks catalogue uniqueness, seven game mappings, exact playable coverage, distinct-game sampling, filtered short decks, no repeated destinations, seeded reproducibility, round bounds, search normalization and scoring.
