# Little escapes — November 28, 2026

Follow-up prototype: Alexandria now branches into the [first-person direction check](./alexandria-first-person.md). The implementation below remains in place for the other 25 scenes; its original Alexandria route is retained as historical data.

Every one of the 26 visual scenes has an opt-in, short playable walk. “Enter this world” pins the nearest scene and opens a full-screen native dialog. The original, code-drawn lantern traveler follows a small authored path through each painting; the abstract scenes get a foreground light path. This is a 2.5D excursion, not an open-world reconstruction of Final Fantasy IX.

## Controls and continuity

- Click or tap near a path to choose a walking destination; the target projects onto the walkable route.
- WASD or the arrow keys move forward/back along the path. Touch and assistive technology can use Walk back / Walk on.
- Three lights reveal short location descriptions. There is no timer, score, account, or saved visitor tracking.
- Another world cycles through the full scene list. Escape / Back to site restores the exact original scroll position and focus. Browser fragment navigation is respected.
- Nick’s compact name and email link remain available in exploration.

## Implementation

`WorldExplorer.astro`, `world-explorer.ts`, and `world-explorer.css` own the modal and movement. `worlds.ts` contains image-space routes matched to the existing artwork. `world-navigation.ts` contains independently tested polyline projection and motion. Painting, paths, lights, and character share one coordinate plane; a clamped camera follows on small screens. The play area reserves space for the controls and location text.

Movement renders only while the traveler/camera moves. Background gallery rendering stays input-driven. Blur, hidden-tab, pointer cancellation, and close clear movement. Reduced motion removes camera easing and walking bob while retaining direct travel. Painting loading failures leave exit and scene switching available and disable walking. No new dependency, data collection, external service, or artwork file is introduced. The original artwork provenance remains in `ffix-cities-artwork.json`.
