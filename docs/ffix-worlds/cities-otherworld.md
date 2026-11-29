# FFIX reference study: Cleyra, Black Mage Village, Daguerreo, Bran Bal

Captured 2026-11-29T03:38:00Z (November 28, America/Los_Angeles). Research only, pending review. No new assets are approved for production by this document.

## Evidence and fidelity rule

I visually inspected 26 actual game screenshots hosted in RPGClassics and Jegged walkthroughs, plus the four current generated website paintings. The image URLs and local research copies are indexed in `reference-otherworld/sources.json`. The screenshots supply the game's art and screen composition directly; walkthrough prose supplies connections between screens. They are not evidence for exact 3D dimensions or hidden geometry. Jegged labels its newer captures PS4; RPGClassics provides older, lower-resolution captures. No Moguri-upscaled or fan-remake image was used as the visual authority.

Every proposed short route below is a **design inference** based on those visible screens, not a claim that the original game contains that continuous first-person layout. A convincing reconstruction should preserve the original compositions and connecting directions, then resolve the small unseen areas between them. Keep the stylized proportions and recognizable silhouettes while improving surface detail, light transport, and scale cues. Realism should not turn all four places into ordinary medieval streets.

Implementation was stopped at the parent request. `src/lib/city-worlds-east.ts` contains a 336-line **unvalidated, unintegrated partial draft** from before the reference review. Its shared straight promenade and several architectural assumptions conflict with these findings. Treat that draft as parked exploration, not a researched implementation.

## Cleyra — a vertical garden settlement in the tree

### Direct visual evidence

- [Settlement overview, RPGClassics](https://shrines.rpgclassics.com/psx/ffix/Pics/cleyrasettlement.jpg): multiple stair flights and compact landings nest inside a giant forked trunk. Dense leaves frame the view; dwellings are embedded in wood, with steep little roofs. The place feels enclosed by the tree, rather than a distant city on one bare branch.
- [Town-area house](https://shrines.rpgclassics.com/psx/ffix/Pics/hidden.jpg): irregular, overlapping blue-gray reflective shingles; narrow pointed/rounded windows, little carved roof ornaments, hanging white flower baskets, immense bark buttresses, and rounded grown-wood stair rails. This facade is an especially useful close-range material reference.
- [Water Mill Area](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00519-Cleyras-Settlement-Thunder-Gloves.webp): a small round landing, winding stairs, twisted living wood columns, blue-green and russet worn surfaces, trailing white flowers, and a curved hanging sign. Open gaps reveal pale yellow atmospheric haze.
- [Windmill Area](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00524-Cleyras-Settlement-Phoenix-Pinion.webp): rope footbridges, branching wood arches, blue shingle pavilion roofs and turquoise water falling over the edge. This is an intricate cluster of terraces, not a long level bridge.
- [Cathedral exterior](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00526-Cleyras-Settlement.webp): the defining roof is violet with large pale-gold circular/lattice ornament. The front is low, rounded/flared and almost botanical, with curling golden volutes around an oversized pointed entry. Flower beds, a rustic signpost, and shallow steps soften its approach. It is not a tall, skeletal, gold Gothic spire.
- [Cathedral inner chamber](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00536-Cleyras-Settlement-Cathedral-Emerald.webp): a bright open-sided chamber, pale curving tracery with purple/blue mosaic details, hanging gold lanterns, a round blue decorative window, warm wooden floor, and a patterned runner toward the harp platform. [Lower cathedral chamber](https://shrines.rpgclassics.com/psx/ffix/Pics/message.jpg) also shows curving wood staircases and pale cutout window panels.

### Spatial connections and grounded landmarks

The [RPGClassics walkthrough](https://shrines.rpgclassics.com/psx/ffix/cleyra.shtml) and [Jegged walkthrough](https://jegged.com/Games/Final-Fantasy-IX/Walkthrough/Disc-2/14-Cleyra.html) corroborate entrance stairs, the Water Mill Area, the inn/town area, Windmill Area, observation platform, and cathedral at the top. **There really is a Windmill Area**; the correction is its form and integration, not deleting it. The [wiki's location summary](https://finalfantasy.fandom.com/wiki/Cleyra) identifies the windmill's relation to drawing water up the tree and the harp in the cathedral. This functional interpretation is secondary-source corroboration.

### Proposed first-person slice

Start on the Water Mill landing, facing a curved stair and grown-wood arch. Climb a short turn toward the inn facade, then cross a narrow rope bridge to a lookout with water below. A second small ascent ends at the flower-lined cathedral threshold. This produces three recognizable compositions in about a minute, with optional looking into the sanctuary. A level boardwalk can be accessible, but removing all height changes would erase an important part of Cleyra's identity.

### Correct the current painting/draft

Retain tree scale, greenery, hanging bridges, blue/purple accents, and sand-colored distance. Replace the painting's very tall gold openwork cathedral with the broad violet patterned sanctuary; replace uniform ochre cottages with root-grown, blue-shingle houses. Shift from dramatic orange sunset to warm filtered daylight. Avoid modeling the large visible spiral sandstorm as if it is visible from every local path: the field screens emphasize tree canopy and hazy gaps. The parked code's sandstone Gothic church, flat symmetrical procession, and plain cylindrical windmill do not meet this reference.

### Uncertainty

The exact windmill mechanism silhouette, the cathedral's reverse side, and full vertical path lengths need further frames before geometry sign-off. Screen connections are known; meter distances are not. Use the peaceful pre-attack settlement consistently rather than combining destruction-era details with its inhabited gardens.

## Black Mage Village — small, handmade and irregular

### Direct visual evidence

- [Entrance/hut exterior](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01543-Black-Mage-Village-ATEs.webp): a low bulbous gray-brown hut under ragged pinkish-brown thatch, two square upper shutters and a curved lower opening that gives the facade a face-like character. Splintered planks wrap the building; a small set of steps meets a dirt path. Flowers and vines grow around the porch.
- [Entrance context](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01542-Black-Mage-Village-ATEs-Everyday-Life.webp): uneven earth paths fork between squat huts, mushrooms, wild grass, cut stumps, and rough twig fences. The atmosphere is daylight filtered through woodland, with readable brown, green, and dusty rose materials.
- [Shops/pond-side passage](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01545-Black-Mage-Village-ATEs-Life-on-the-Run.webp): tightly packed curved plaster/wood walls, broad aged boards, small connecting bridges and stoops above dark water, asymmetrical doors, clay jars and creeping plants. The human-scale closeness matters more than an expansive forest vista.
- [Cemetery](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00699-Black-Mage-Village-Graveyard.webp): a separate small grassy rise reached by log steps, simple uneven timber fencing, curled carved grave markers and a hat-shaped marker/scarecrow form, with visible blue sky and ordinary conifer silhouettes behind. This is a distinct contemplative destination.
- [Weapon shop interior](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-00703-Black-Mage-Village-Weapon-Shop.webp): rounded wood-lined room, rough wide floorboards, irregular timber beams, shelves, rope/cloth, a curved copper-colored counter, clay vessels, and warm candlelight. This is evidence for crafted material variation rather than polished fantasy stone.

### Spatial connections and grounded landmarks

The [Jegged walkthrough](https://jegged.com/Games/Final-Fantasy-IX/Walkthrough/Disc-2/20-Black-Mage-Village.html) traces an entrance hub, raised wooden route around a hut, item shop with two sides, synthesis shop and rooftop, cemetery path, inn, and the northeast chocobo stable. The [wiki location inventory](https://finalfantasy.fandom.com/wiki/Black_Mage_Village) confirms a pond below the shops and a Water Mill where the chocobo egg is cared for. The existence of that mill is corroborated; its exact exterior wheel design is not established by the inspected frames.

### Proposed first-person slice

Enter the central dirt clearing, pass the face-like hat hut and take the uneven plank path around it. Stop at the pond-side shop connection, then branch a few steps up toward the cemetery. A second short branch could reveal the mill/stable once its screen is inspected. Keep small clear forks, characteristically low doors and broken-up sight lines; the user can explore without having to learn a large maze.

### Correct the current painting/draft

The painting's tidy cream-stone cottages, giant polished red hatbands, luminous teal rainforest, extensive waterfalls, and serial identical lanterns exaggerate or replace the game's forms. Preserve the hat resemblance but make it specific: a squat irregular body and ragged thatch with face-like shutters. Use compact timber walkways and earthy ground, rather than making every path a grand railing-lined bridge. The parked draft's identical cone huts, large blue stream, uniform rails, and evenly spaced trees are inadequate.

### Uncertainty and source caution

The precise waterwheel construction, stable exterior, and route elevations remain to be visually checked. Day and night screens both exist; use daytime as the default for the initial reconstruction. The [Square Enix Music video](https://www.youtube.com/watch?v=arbdFt1x3A4) is an official additional reference candidate, but its video was not playable through the text fetch and is **not counted as visually inspected**. Behrooz Roozbeh's original [portfolio URL](http://www.rooz3d.com/final-fantasy) was discovered but unavailable; early test art may differ from shipped screens and should not outrank them.

## Daguerreo — circular library and water machinery

### Direct visual evidence

- [Entrance title screen](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01200-Daguerreo-Title-Screen.webp): a broad curving bridge with flame-topped piers meets a round central landing. Two tiers of book alcoves bend around it. Tall cylindrical stone piers divide the shelving, and a monumental framed relief panel anchors the back wall. The vault is dark and enclosed.
- [Lower water/entrance](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01201-Daguerreo-Capricorn-Stellazzio.webp): dark blue water runs around the central platform, under low stone posts and thin walkways. Water has local turbulence; the central monument remains the strongest visual anchor. This is not a turquoise ocean in a huge open chasm.
- [Upper gallery](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01206-Daguerreo-Young-Man.webp): a tight curved balustrade overlooks the central hall; broad rough stone columns, small warm wall lights, arched doorways, and a recessed work counter line the upper level.
- [Upper switch alcove](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01207-Daguerreo-Press-the-Button.webp): irregular warm-gray masonry, shadowed book stacks, small arches within thick walls, and a narrow suspended connection. The atmosphere is amber lamplight against charcoal recesses.
- [Lift chamber](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01210-Daguerreo-Switches.webp): a large patterned square stone lift block, floor roundel with a serpentine motif, flanking bookcases, a carved wall recess with a lever, and a plain support rod. The machinery is heavy stone rather than a hanging wooden crane elevator.

### Spatial connections and grounded landmarks

The [Jegged side-quest walkthrough](https://jegged.com/Games/Final-Fantasy-IX/Side-Quests/Daguerreo.html) corroborates right and left side rooms, an upper curved passage, a lower/intermediate gallery, lifts, ladder access, and the central Aquamarine mechanism. The [Japanese map guide](https://cour89.com/ff9/maps/daguerreo.php) independently describes three moving lift blocks in the left hall. These sources support the mechanical room connections, not precise free-camera geometry.

### Proposed first-person slice

Walk the flame-lit approach bridge to the central relief platform; look down into dark water and up at the ring of books. Turn into one side chamber to inspect the patterned lift block. A short stair/lift transition can lead to the upper curved reading gallery, with the same relief visible below as an orientation cue. This gives one compact two-level loop rather than a long straight causeway.

### Correct the current painting/draft

Replace the painting's massive stalactite chasm, bright skylight, tiers of huge waterfalls, exposed wooden crane, and distant stacked bridges with the enclosed circular masonry library and its central relief. Preserve books, warm lamps, water, and layered viewpoints, but reduce the apparent scale and turquoise saturation. The parked draft's straight twin galleries and flat end-wall apse miss the circular room; its water-lift platform is also the wrong mechanism. Include the actual square stone lift forms and rounded shelves/upper balcony.

### Uncertainty

The relief is visibly a large serpentine/dragon-like carving; identifying its exact deity or reproducing its unseen depth requires another primary frame. In the chosen screenshots the vault edge is dark: do not invent a large daylight opening as a confirmed feature. The image titled “Synthesis Shop” is largely a menu and was inspected but adds no useful architectural evidence.

## Bran Bal — alien, ribbed and mineral, not an elven village

### Direct visual evidence

- [Entrance/portal](https://shrines.rpgclassics.com/psx/ffix/Pics/branbal.jpg): a broad stair rises toward a brilliant green force field framed by paired, swept horn/fin-like forms and dark ribs. Surrounding rails/roof edges are purple-black and reddish, with blue hanging forms and cyan depth behind them. This is the strongest instantly recognizable arrival composition.
- [Pond path](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01303-Terra-Entrance.webp): the walkway has an irregular fitted-stone pattern of gray/cyan and muted pink-red pieces. Pond edges are ribbed purple organic masses with red striations; cold cyan light and clear reflections come from below.
- [Pond and surrounding entrances](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01311-Terra-Angel-Earrings.webp): heavy irregular blue-violet walls, rounded/recessed cave-like entrances, twisting layered columns, tiny cyan light sources, and thick enclosing structures. The small pool is embedded in the settlement rather than a river between many ivory cottages.
- [Bridge leaving the village](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01313-Terra.webp): pale webbed ribs and translucent cyan paving connect to a rising walkway with red inner walls, purple segmented coping, and repeated ivory supports. This image is useful for the material transition and the bridge's anatomical quality, not for adding numerous ordinary arched bridges.
- [Meeting hall](https://jegged.com/img/Games/Final-Fantasy-IX/Walkthrough-PS4/FFIX-01307-Terra.webp): an inverted/faceted luminous blue-white stone hovers over a circular gold-edged platform and patterned floor. Dark masonry cylinders, tapered vessels, suspended strands, and triangular patterned panels surround it. [Inn interior](https://shrines.rpgclassics.com/psx/ffix/Pics/eyeonship.jpg) carries the same blue/red mineral palette and irregular fitted paving.

### Spatial connections and grounded landmarks

The [RPGClassics walkthrough](https://shrines.rpgclassics.com/psx/ffix/branbal.shtml) and [Jegged walkthrough](https://jegged.com/Games/Final-Fantasy-IX/Walkthrough/Disc-3/39-Bran-Bal.html) corroborate stairs from the gate, a lower pond-side loop, an inn, a meeting hall, a laboratory below it, storage on the opposite side, and a green-light exit toward Pandemonium. Use those connections and distinguish the village from the later red organic castle.

### Proposed first-person slice

Start at the bottom of the gate stair with the green light above. Descend/curve to the luminous pond, follow its irregular edge past a recessed entry, and enter a small meeting-hall threshold where the hovering stone becomes visible. An optional backtrack toward the portal provides a clear end landmark. This should feel quiet and uncanny, with a contained route and no generic outdoor city skyline.

### Correct the current painting/draft

The painting correctly suggests blue alien light, sculptural materials, and water, but its clean white shell cottages, rows of garden crystals, violet sunset, elven arched bridges, and flowery landscaping are a different fantasy city. Replace them with heavier dark ribbed forms, red/cyan paving contrasts, asymmetric pond edges, green portal, and the singular meeting-hall stone. The parked draft's repeated pointed ivory shell houses and decorative crystal garden are not faithful enough to extend.

### Uncertainty

The exact substance of roofs/walls cannot be determined from pixels: “bone,” “metal,” “stone,” and “shell” are visual analogies, not verified lore materials. The gate changes accessibility with story progression; choose one explicitly peaceful snapshot. First-person dimensions and the back of the portal frame need an authored inference approved against the known front silhouette.

## Confidence and adjacency ledger

| City | High-confidence visible forms | Corroborated adjacency, not a surveyed plan | Unseen geometry and design inference |
| --- | --- | --- | --- |
| Cleyra | Blue shingle root-grown homes, twisting rails, rope bridge, purple patterned cathedral, flowers, daytime tree canopy | Entrance steps lead toward Water Mill/Town; inn connects by paths/stairs toward Windmill and cathedral. Walkthrough navigation and multiple screenshots support this sequence. | Exact turn angles, stair rise, total elevation, reverse cathedral facade, full windmill shape and the hidden tree-side backs of buildings. A continuous 3D route must resolve these without pretending it is extracted geometry. |
| Black Mage Village | Ragged thatch, face-like shutters, dirt clearing, plank porches, pond-side cramped shops, log steps to cemetery | Entrance branches to paths around the huts; shops connect to pond area and cemetery; stable/mill is a distinct branch. Guides establish screen transitions. | House rear walls, pond depth, waterwheel exterior, exact turn angles and shop dimensions. Keep the first slice to entrance → hut-side planks → pond edge; cemetery can be a later branch. |
| Daguerreo | Curved bridge and landing, two-tier book alcoves, central relief, dark water, upper curved balustrade, stone lift blocks | Entrance has side halls; upper passage connects library areas; lower/intermediate gallery and lifts provide vertical movement. | Complete rotunda circumference, unseen vault, exact relief depth and physical shaft mechanics. First slice can be only entrance bridge → central platform → one side-room threshold, with upper balcony as scenery. |
| Bran Bal | Green portal, purple/red ribbed framing, cyan pond, pink/gray paving, recessed entries, floating stone in meeting hall | Gate stairs descend to pond; inn and meeting hall adjoin that area; meeting hall descends to laboratory; opposite side reaches storage. | Exterior roof backfaces, wall substance, map distances, hidden pond bank. First slice can be only gate stair landing → pond edge → meeting-hall threshold. |

**Confidence summary:** high for the pictured silhouettes, material colors, and light relationships; medium for room/screen adjacency corroborated in walkthroughs; low for precise first-person scale and anything behind the original camera. Proposed routes are deliberately compact and can end at visible thresholds. They should not grow into whole-city inventions.

## Review outcome

**Hold the current east-city code draft.** All four scenes need layout and silhouette work informed by the screenshots before polish. The common technical interaction/controller can be shared, but a common rectangular promenade with differently colored props would undermine the requested loyalty to the game.

Recommended next review artifact: one annotated plan and one eye-level concept view per city, showing the exact screenshot-to-landmark correspondence and clearly marking unseen geometry as reconstruction. Only then build and compare the same views in 3D. Use the screenshots for reference; they have not been licensed as website textures and should remain out of production assets.
