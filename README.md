# Nick Kebbas — kebbas.com

An experimental personal site built with static Astro. Native scrolling moves through 26 visual zones: a chrome sculpture, thirteen procedural light scenes, and twelve original FFIX-inspired city and settlement illustrations. Nick’s name, contact link, and projects remain visible. The galleries and guest game work without an account or runtime server. Lost Atlas also has an optional Supabase account integration; it stays unavailable until the database and account email delivery are configured.

## Develop

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Use Node 24 (matching the existing Vercel project). Site content lives in `src/pages/index.astro`, and the shared scene names and order are in `src/lib/scenes.ts`. Global styles are in `src/styles/global.css`; the sculpture is in `src/components/ObservatoryCanvas.astro`, the procedural backgrounds in `src/components/AuroraBackdrop.astro`, navigation in `src/components/DimensionTransitions.astro`, and scroll / motion behavior in `src/scripts/observatory.ts`.

See [design notes](docs/observatory-design.md) for the interaction map and inspiration, [artwork provenance](docs/art-direction-v2-assets.md) for original image prompts, and [Alexandria artwork](docs/alexandria-artwork.md) for the FFIX-inspired backdrop and its generation prompt.

## Lost Atlas

[Play Lost Atlas](https://kebbas.com/atlas/) is a standalone JRPG location-guessing game: explore an anonymous first-person world, search 73 places, then lock in your guess. The first release has 18 playable scenes across Final Fantasy VI–X, The Legend of Dragoon and Chrono Trigger. See [game rules, scope and sources](docs/jrpg-atlas/README.md).

### My Atlas

[My Atlas](https://kebbas.com/atlas/progress/) keeps a guest journal of places explored, correct matches, points, and recent expeditions. Progress is saved in this browser; clearing browser data clears the guest journal. Account sign-in and cross-device sync are implemented but configuration-gated. See [account setup and verification](docs/atlas-accounts.md) before enabling public sign-ups. No hosted auth service has been provisioned for this release.

## Playable scenes

Click **Enter this world** to take a short walk through any scene with a lantern-carrying traveler. Click/tap to walk, use WASD or arrow keys, or use the touch buttons. Find three lights, try another world, or press Escape to return. See [world exploration](docs/world-exploration.md) for controls and implementation.

## Accessibility and performance

- Static HTML content works without JavaScript; the artwork has an inline SVG fallback.
- The opening sculpture stays still until dragged. Arrow keys rotate the focused sculpture; Home resets its pose. On touchscreens, horizontal dragging rotates it and vertical swiping scrolls the page. It stops exactly where released, with no automatic rotation or inertia.
- Native scrolling reveals Aurora, Tidal, Corona, Afterglow, Prism, Nebula, Eclipse, Flux, Glacial, Alexandria, Orbit, Bloom, Vortex, and Zenith. The scene markers are ordinary links; the narrow-phone layout uses two rows so every marker remains available. There is no wheel interception, scroll snapping, or autonomous background animation; rendering runs only on input, resize, or lifecycle recovery.
- The name shrinks as scrolling begins; contact and project links stay available. Reduced motion retains full-size typography and switches between still scenes instead of morphing them.
- Keyboard navigation, visible focus, and a skip link. Exploration offers explicit enter, walk, change-world, and exit controls.
- A fixed viewport keeps the composition visible through the scrollable page. Compact layouts retain the project links and the work-together invitation.
- Native modified clicks and browser history remain intact. Transitions have a bounded recovery and support Escape.
- “Let’s work together” opens the visitor’s email app addressed to nickkebbas@gmail.com.
- No JavaScript means a single static scene and native links. No WebGL means the inline SVG sculpture and CSS light-field fallback remain available.
- Fonts are self-hosted. Syne is licensed under the included SIL Open Font License.

## Publishing

Production domain: **kebbas.com**, existing Vercel project `kebbas-blog` (`prj_kQtfNYsdZ7dOZdD9JBuMWblSiRjM`).

The original source was `gg-ai-ops/kebbas-blog`. The redesign is maintained in `nicholas-kebbas/kebbas-blog` because the currently connected GitHub account cannot push to the original repository. The Vercel project's existing Git connection is unchanged; pushing this fork alone does not establish automatic production deployment. Deploy a reviewed source commit to the existing project through the authorized Vercel connection. Do not create another hosting project or move the domain.

The former gaming article and RSS feed were retired. `/blog` redirects to the homepage; the removed article and RSS URLs return the site's 404 page. Git history retains the old content.
