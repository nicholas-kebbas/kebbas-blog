# Alexandria first-person prototype — November 28, 2026

Direction check requested by the owner: enter the background, zoom in, and explore in first person without a visible character. This prototype replaces only Alexandria's earlier image-space walk. All other gallery scenes retain their existing behavior. The owner approved and published the realism pass on November 28, 2026 (commit `7d5a549`).

## Experience

- Select Alexandria in Scenes, then choose Step into Alexandria.
- The existing painting zooms into a small, original 3D interpretation of a lantern courtyard, stone bridge and castle terrace, beneath an aurora sky.
- Drag to look; WASD moves relative to the camera. Up/down arrows walk and left/right arrows turn. Touch controls provide separate walking and looking thumbsticks; the view also supports drag-to-look.
- The camera stays at eye height with no head bob, visible avatar, jump or forced mouse capture. Physical floor boundaries stop visitors at parapets and walls.
- Back to the courtyard resets the view. Escape or Back to site restores the gallery's exact scroll position and focus. Browser fragment navigation takes precedence over restoration.
- The scene has no account, tracking, score, save system or network service. It is a small atmosphere/interaction prototype, not a reconstruction of the full game's city.

## Implementation and safeguards

`AlexandriaExplorer.astro` and `alexandria-explorer.css` provide the modal and controls. `alexandria-explorer.ts` loads `alexandria-runtime.ts` only on entry; Three.js and the scene do not enter the initial gallery JavaScript bundle. `alexandria-scene.ts` provides original code-built geometry. `first-person-navigation.ts` tests movement against the union of the floor rectangles with a circular footprint, wall sliding and swept collision checks.

The opening transition begins after scene construction. Reduced-motion preference removes the entry motion and decorative animation. Blur, hidden tabs and pointer cancellation clear movement. Rendering stops in hidden tabs; exit disposes geometry, materials, textures, renderer, context, observers and per-visit input listeners. Opening failures and context loss leave the Back control available.

The original painting provenance remains in `alexandria-artwork.md`. No extracted game asset or remote model is downloaded. CC0 surface photographs are self-hosted as described below. The new `three` dependency is MIT licensed. Subsequent cities and larger environments are intentionally outside this direction check.

## Realism and detail pass — November 28, 2026

The owner requested substantially more detail after the first movement prototype. Alexandria now uses separate architecture, landscape, materials and rendering modules:

- Original modeled stonework, carved window surrounds, leaded panes, timber gables, dormers, chimneys, buttresses, corbels, bridge arches and a layered castle skyline. Small props stay outside the walking footprint.
- Six self-hosted CC0 Poly Haven surface sets with color, normal and packed roughness/occlusion maps. Stone and paving use 2K maps; other surfaces use 1K maps. A 1K dusk HDRI supplies environment light. Source authors, URLs, license and exact hashes are in `alexandria-materials.json`. The current nineteen files total about 18.61 MB, requested only on entry.
- Static directional shadows, image-based lighting, half-resolution contact shading, restrained bloom and actual city reflections in small rain pools. Puddle reflections use a 512-pixel target. The render pixel ratio is capped and limited by a 2.4-million-pixel budget.
- Detailed gorge foundations, irregular rocks, alpha-cut leaves, trees and ivy; animated water, waterfalls, spray and soft mist; layered blue-hour clouds and aurora curtains.
- Abortable same-origin texture and HDR requests. Image decodes are owned and closed, including late results after cancellation. Texture loading precedes WebGL allocation. Closing during HDR initialization releases the pending GPU context immediately.

This is a small real-time, original fantasy interpretation of Alexandria. It has a bounded walking area and does not reproduce the complete game city. Desktop browser frame timing is an observation on the test machine, not a mobile-device performance guarantee. All other city scenes retain their existing exploration.

## Mobile controls follow-up — November 28, 2026

The owner found the six-button layout awkward on mobile. Two large thumb pads now separate walking from looking. The left pad moves and strafes relative to the view; the right pad turns and tilts the camera continuously while held. Release either thumb to stop that input. A radial dead zone prevents small resting movements, with analog speed increasing smoothly toward the rim. Touch walking tops out at about 2.5 m/s, compared with keyboard walking at 3.2 m/s.

Each pad captures its own pointer, so walking and looking can run together. Cancellation, lost capture, reset, viewport changes, blur, hidden tabs and exit clear active input. Keyboard control remains available; the look pad's arrow keys turn and tilt when it has focus. Safe-area spacing keeps the thumb pads clear of phone edges, and a labeled Reset view button returns to the courtyard.

Exiting preserves the gallery's relative position after phone rotation, so Alexandria stays selected even when the viewport height changes during the walk. At an unchanged viewport size the original pixel position is retained.
