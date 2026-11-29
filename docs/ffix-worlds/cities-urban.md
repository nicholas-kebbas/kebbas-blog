# FFIX urban environments: observed references and first-person route proposals

Research date: 2026-11-28 America/Los_Angeles. Status: research only; implementation paused following the owner's instruction. No new site assets or source edits made during this research phase.

## Evidence standard

- Inspected 25 environment screenshots embedded in Jegged's **PS4 rerelease** walkthrough, plus the four existing generated paintings. These show the game's rendered environments, not a fan remake; the displayed characters/UI come from the rerelease. They establish visible forms, colors, local relationships and traversal order. They do **not** establish exact metric dimensions, hidden reverse sides, uninterrupted 3D city geography, or original PS1 pixel color values.
- Square Enix's official [rain retrospective, June 8, 2023](https://eu.finalfantasy.com/topics/448) directly corroborates Burmecia's light-blue city, continuous rain and devastated state when the party arrives.
- Route sequences are corroborated with the listed walkthrough pages. Proposed first-person corridors below are design adaptations, not claims that the game supplies a continuous first-person map.
- Artist portfolio attempts at rooz3d.com, Jake Rowell's old FFIX blog and the Wesley Cann ArtStation portfolio did not expose inspectable art in this run. MobyGames promo page returned 403. These are **not evidence**. No requests to artists, login or access expansion.
- A search result incorrectly labeled a Lindblum cinematic as Alexandria. Machine-generated image captions are not reliable; the observations below come from inspected pixels and the game's contextual walkthrough location.
- Root located the official [Itahana 20th anniversary interview](https://na.finalfantasy.com/topics/193) via indexed text, although direct open returned 404. Its relevant principle is to preserve the artist's selective contrast and route legibility. This memo does not claim direct access to that page or its images.

## Alexandria — town before destruction, daylight

### Observed visual identity

The narrow main street has irregular pale cobbles arranged in flowing/circular patterns; close, cream/greenish plaster walls; projecting rounded window bays; curved orange/red tiled roofs; baskets, plants, striped cloth and hanging signs. The town square centers on an extravagant red/yellow ticket kiosk with an organ-like structure and bunting; it is not an empty formal courtyard. Steeple Road is confined by low plaster houses with chipped red roofs and curved gables. Rooftops have chimneys, small dormers and temporary wooden planks/ladders. These differences in scale and silhouette matter more than adding generic stone detail.

Direct inspected game images:

- [Main Street: patterned cobbles, rounded bays and shop clutter](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00030-Alexandria-Potion.webp).
- [Square: ticket kiosk, organ-like prop, paired projecting roof bays and bunting](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00038-Alexandria-Phoenix-Pinion.webp).
- [Ticket kiosk close view: shaped timber, posters and carved panels](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00037-Alexandria-Ticketmaster.webp).
- [Steeple Road: irregular roof tiles, curved gables and close street walls](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00043-Alexandria-Alleyway.webp).
- [Roof route: actual planks/ladders, dormers and chimney](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00047-Alexandria-Rooftops.webp).
- [Castle-side fountain and water frontage](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00070-Alexandria-Castle-Haagen.webp) is a separate scene from the town route.

### Bounded route proposal

**Main Street → ticket square → alley mouth → Steeple Road.** The [Alexandria walkthrough](https://jegged.com/Games/Final-Fantasy-IX/Walkthrough/Disc-1/02-Alexandria.html) corroborates that ordering. Make the ticket kiosk a walk-around landmark, with the side alley visibly inviting. Stop at the steeple entrance; do not invent an open shortcut to the castle. The roof sequence is a distinct traversal segment requiring ladders and should be a later scope.

### Changes versus current artwork/model

The current generated painting and Alexandria scene use a wide cliff bridge, waterfalls, an aurora, many sharp slate spires and a castle/sword skyline. Those are not established by the inspected town-route references. Retain the first-person controls and rendering system, but rework this route around intimate red-roofed streets, the kiosk and genuine alley turns. Remove the universal aurora for a faithful daylight town edition. Do not call the current gorge-bridge route a reconstruction of the game's Main Street. Castle/sword proportions require a separately verified cinematic reference before a silhouette rebuild; the inspected street images do not resolve them.

### November 28 follow-up — castle skyline restored

The street-focused implementation removed the castle altogether. The owner correctly identified that loss of Alexandria's iconic landmark. The earlier silhouette deferral above is now superseded by direct inspection of these original-game cinematic captures:

- [Opening cinematic, frame 003](https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/01%20-%20Alexandria/ff9shot003.jpg): dense terracotta town, pale castle towers and a separate walled waterfront precinct. This is not Lindblum's mountain citadel.
- [Castle front, frame 850](https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/21%20-%20Bahamut%20Attacks/ff9shot850.jpg): paired cylindrical towers, broad projecting circular galleries with corbels, pointed blue-gray caps and smaller side turrets. Alexander's summoned wings behind the castle are excluded from the intact scene.
- [Tower detail, frame 846](https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/21%20-%20Bahamut%20Attacks/ff9shot846.jpg): gallery bands and roof profiles. Night illumination is not evidence for exact daylight material colors.
- [Crystal tip, frame 872](https://fantasyanime.com/finalfantasy/ff9/screenshots/media/large/21%20-%20Bahamut%20Attacks/ff9shot872.jpg): a broad faceted crystal pointing upward, without a golden crossguard or hilt above it. The summoned body behind it is excluded.

The [castle builder](../../src/lib/city-alexandria-castle.ts) restores this distant silhouette above the red roofs, and the entry camera frames the entire blade. It uses original geometry and existing materials. Placement, proportions and unseen surfaces are authored for this short first-person scene; the town-to-castle sightline does not establish a canonical continuous route. Existing walking boundaries remain intact. Castle access, the earlier invented cliff bridge and waterfalls are not restored.

## Lindblum — first visit, intact Theater District

### Observed visual identity

Lindblum's cinematic establishes a massive mechanically equipped citadel on a rocky elevated base. Street images show warm masonry and paving, arched/tall windows, exposed metal pipes, green roofs/awnings, vertical stacking and multiple stair levels. Theater Avenue has the recognizable clock-fronted Tantalus building, a curved elevated parapet, lamp posts, a deep view down the city, and an aircab in the distance. The nearby terminal square has a rounded red facade, steps, rooftop finials and dense city elevation behind it. Industrial Way visibly intensifies pipes, ducts and patched metal roofs.

Direct inspected game images:

- [Citadel cinematic: tiered massing, round mechanical towers, cliff base](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00216-Lindblum.webp).
- [Business District: raised sidewalks, planters, metal pipes and lamps](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00227-Lindblum-Business-District.webp).
- [Industrial Way: dense pipes and green/gray metal roofing](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00234-Lindblum-Industrial-District-Bronze-Vest.webp).
- [Theater terminal exterior: curved roofline and stair layout](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00235-Lindblum-Theater-District.webp).
- [Theater Avenue: clock facade, curved parapet, height and aircab](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00237-Lindblum.webp).

### Bounded route proposal

**Theater aircab terminal exterior → descending steps → Tantalus clock facade → curved balcony overlook.** This adjacent route is supported by the [Theater District section](https://jegged.com/Games/Final-Fantasy-IX/Walkthrough/Disc-1/08-Lindblum.html). The Business, Industrial and Theater districts are linked by aircab, so do not assemble all of their landmarks into one invented continuous street. A stationary distant aircab can communicate identity without adding travel simulation.

### Changes versus current painting

The generated scene's steam, aerial scale and cliff city are directionally related, but its huge hangar arch and repeated quaint houses do not identify Theater Avenue. Build the clock-fronted hideout, curved balcony, mechanical wall detail and vertical streets first. Use blue daylight/haze, not the shared purple aurora. Realism should retain the game's slightly exaggerated curved rooflines and warm surfaces. Preserve intact first-visit state; avoid mixing later destruction/reconstruction screens.

## Burmecia — the party's first visit, already damaged

### Observed visual identity

The game's Burmecia is rain-soaked, gray-blue/green, damaged and largely deserted. It uses organic bulging walls, pointed/curved openings, sweeping ribs, ornamental blue patterns, curved balcony rails and circular/teardrop details. Broken ornament, masonry and carts interrupt the wet street. The upper courtyard includes highly patterned walls, a central sculpted form and damaged statuary; the throne setting has a huge seated figure with hands brought together. The official [Square Enix retrospective](https://eu.finalfantasy.com/topics/448) confirms both the original blue wash and attack damage.

Direct inspected game images:

- [Entrance street: blue-gray curved masonry, rounded roof, wet paving and wreckage](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00355-Burmecia-Cancer-Stellazzio.webp).
- [Stair court: organic facade, broken architectural element and right-hand stair](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00360-Burmecia.webp).
- [Upper courtyard: patterned tile-like facades and damaged sculpture](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00372-Burmecia.webp).
- [Throne setting: monumental seated sculpture and surrounding silhouettes](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00380-Burmecia-Brahne-Beatrix.webp).

### Bounded route proposal

**Entrance street → ruined stair court → foot of right-hand stairs.** This is a short, legible first slice with the wet street, debris and curving architecture doing the work. The [walkthrough](https://jegged.com/Games/Final-Fantasy-IX/Walkthrough/Disc-1/10-Burmecia.html) has indoor balconies, a collapsing walkway, jumps and a bell-locked door before later courtyards. Do not pretend the throne is visible straight ahead from the entrance or compress that entire sequence into one boulevard.

### Changes versus current painting

The current painting's rain is appropriate. Its pristine violet Gothic cathedral, monumental formal staircase, neat flower beds and waterfalls miss the original organic blue ornament and recent destruction. Replace those dominant forms; dim the warm interior lights, bring debris and worn plaster near the viewer, and show continuous rain/surface runoff. Keep a navigable strip clear through the rubble. A pristine pre-attack Burmecia is an extrapolation, not the actual first-visit state; label it if chosen later.

## Treno — night, both public terrace and lower docks

### Observed visual identity

Treno's defining contrast is between elegant elevated stone routes and the rough lower waterfront. The entrance has a circular paved area, curved steps/railings and ornate lamps under a dark blue sky. A compact red-roofed tower interrupts an elevated stone walkway. The lower shops occupy worn wooden platforms: uneven plank paths, supplies and richly colored cloth over modest stalls. Upper areas have thick masonry, narrow arched openings and warm light. Queen Stella's house has a striking bright red door and a large cage-like structure beside it; it should not be confused with the auction house.

Direct inspected game images:

- [Entrance fountain area: circular paving, curved parapets, dark skyline](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00439-Treno-Wishing-Well-Gemini-Stellazzio.webp).
- [Tower walkway: red roof, solid stone bridge/parapet and changing levels](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00428-Treno-ATE-Pursuit-Ambition.webp).
- [Lower docks: timber walkways, stall canopy and cramped waterfront](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00443-Treno-Taurus-Stellazzio.webp).
- [Knight's House exterior route: monumental round stone masses and narrow paths](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00444-Treno-Mogrich-Moogle.webp).
- [Queen Stella's exterior: red door, small domes and adjacent cage-like structure](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00447-Treno-Queens-House.webp).

### Bounded route proposal

**Entrance circle → right-hand stairs → dock overlook**, with the actual lower stall as a visual destination. The [Treno walkthrough](https://jegged.com/Games/Final-Fantasy-IX/Walkthrough/Disc-2/12-Treno.html) confirms a ladder descent to the lower docks. If ladder navigation is outside scope, end at the overlook or offer an explicit transition; do not replace the ladder with a supposedly canonical grand staircase. A later separate short route could serve the tower/card-stadium side.

### Changes versus current painting

The generated image gets night, water, warm windows and ornament broadly right, but overstates uniform golden wealth and flowers. The large central blue-domed glass hall has not been matched to an actual Treno building. Replace it with verified local massing, more muted masonry, dark voids and modest dock structures below. Drop the aurora. Keep the class/level contrast perceptible from the route rather than flattening the city into a single ornate waterfront.

## Common construction gate

Choose a named game screen sequence and story state before modeling. Match three recognition views (entrance, middle landmark, endpoint) against these source images before detailed textures. Preserve collision and route clarity; unseen backsides and human-eye-height transitions remain explicit reconstruction choices. Photographic materials can improve close-up detail, but color, curvature, density and landmark position must come from FFIX's art, not a universal medieval/cathedral kit. No original game music, ripped assets or third-party remake assets were acquired for production in this research.
