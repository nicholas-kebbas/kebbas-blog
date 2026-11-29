# Luca, Bale, and Zeal — scene reference notes

Reviewed November 29, 2026. Builder: `src/lib/city-worlds-jrpg.ts`.

These are original geometry studies for a fan-made place-guessing game. They use the existing procedural material toolkit. No game model, texture, screenshot, character, soundtrack, logo, or extracted map ships in the scenes. The linked game imagery was inspected as reference only. There are no city-name signs in world geometry; the caller must withhold landmark names until the answer is revealed.

## Luca — Final Fantasy X

**Version basis:** the original game's harbor and stadium, viewed in HD Remaster screenshots. This does not combine X-2's later city state with X.

References inspected:

- [Luca walkthrough and field-area sequence](https://jegged.com/Games/Final-Fantasy-X/Walkthrough/09-Luca.html).
- [Arrival cinematic frame](https://jegged.com/img/Games/Final-Fantasy-X/Walkthrough/FFX-HD-00266-Luca-Opening-Cinematic.webp).
- [Stadium aerial cinematic frame](https://jegged.com/img/Games/Final-Fantasy-X/Walkthrough/FFX-HD-00298-Luca-Blitzball-Cinematic.webp) — pixels inspected directly.

**Observed cues:** a maritime stadium with a circular bowl, repeated ivory radial extensions, golden edges, colored braziers, and small vessels in blue water. The guide distinguishes the stadium gate, multiple docks, bridge, theater, and city square; these are not one interchangeable location.

**Authored interpretation:** a short waterfront promenade points toward the offshore arena. Curved sails, moorings, mosaic inlays and domed neighboring buildings provide scale. The player can walk to either overlook and the stadium-facing end. The glassy water dome is a compact visual abstraction of the arena and the arrival view. The six radial arms, scale, promenade joins, nearby buildings, ornament, and camera positions are authored; this is neither an exact field map nor a playable blitzball arena. No game alphabet or stadium name is reproduced.

## Bale — The Legend of Dragoon

**Version basis:** PlayStation game's opening visit to Bale; not a sequel or speculative rebuild.

References inspected:

- [Bale community reference and field-map inventory](https://legendofdragoon.org/wiki/Bale).
- [Bale preview field image](https://legendofdragoon.org/w/images/thumb/f/fe/Bale_Preview.webp/640px-Bale_Preview.webp.png) — pixels inspected directly.
- [Bale appearance description](https://legendofdragoon.fandom.com/wiki/Bale).

**Observed cues:** warm clay roofs curve up toward finials; dark timber defines rounded facades; a tiered fountain anchors a paved street; blue-green waterways pass beneath bridges and iron rails. Slender Indels Castle spires remain visible over the roofline. The map inventory separates the public fountain street, Slambert Plaza's well, and the castle/waterway screens.

**Authored interpretation:** the player enters fountain street, circles the fountain, reaches a canal bridge, and gets a closer castle outlook. The fountain and buildings are excluded from the walking envelope. Roof profiles, timber rings, a market canopy and autumn foliage adapt the field image into a small first-person space. The castle is a distant silhouette study, not an accessible interior. The route compresses several visual cues; it does not claim exact street adjacency. The fountain is not mislabeled as Slambert Plaza's well, and the scene contains no invented navigable underground route.

## Zeal — Chrono Trigger

**Version basis:** SNES-era Kingdom of Zeal overworld, 12,000 BC, before its destruction. “Zeal” names a kingdom rather than one municipal settlement; the game catalogue should label it as a kingdom/region.

References inspected:

- [Kingdom of Zeal overworld reference](https://shop.nesmaps.com/product/chrono-trigger-the-kingdom-of-zeal-overworld-24-x-18-poster/).
- [Overworld image](https://i0.wp.com/shop.nesmaps.com/wp-content/uploads/2017/10/ChronoTriggerZeal800.png?fit=800%2C600&ssl=1) — pixels inspected directly.
- [Chrono Compendium Zeal reference](https://www.chronocompendium.com/Term/Zeal.html) — unavailable during this review (HTTP 502); no claims rely on its unread contents.

**Observed cues:** grassy islands with exposed rock underneath float above an uninterrupted cloud sea. Long waterfalls descend from the islands. A taller central mountain carries the palace; smaller settlements occupy lower islands. The source image labels the palace, Kajar, Enhasa and land bridges separately.

**Authored interpretation:** a safe marble arrival terrace overlooks the cloud sea, neighboring island settlements, waterfalls, and a palace peak. The tiled seal, railings, colonnade, first-person scale, palace details and visitor route are imagined adaptations. The terrain cues derive from the overworld, not evidence for an explorable terrace in the shipped game. There is no fabricated claim that the islands connect by a playable bridge, and no conflation of this sky palace with the underwater Ocean Palace or Black Omen.

## Implementation and checks

- Each scene has one connected, bounded floor union, a clear spawn and three reachable viewing landmarks.
- Distinct landmark silhouettes are sampled as first visible surfaces from both desktop and portrait-phone camera aspect ratios.
- Tests cover route traversal, actual supporting floor geometry, finite mesh data, a 250,000-triangle ceiling, fewer than 65 scene meshes, and repeat-safe disposal.
- All static geometry goes through `CityKit` material batching. Water uses the existing owned/disposed shader; no added asset downloads or audio.
- The test verifies readable scene structure rather than asserting visual equivalence to the source games. Exact fidelity, texture detail and unseen surfaces remain artistic interpretation.
