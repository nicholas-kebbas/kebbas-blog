# FFIX gallery and first-person worlds

## Current implementation

The home route, `/`, now presents the twelve FFIX destinations as the default painted gallery. Each destination opens its own compact first-person scene. The separate `/futuristic/` route retains the fourteen procedural scenes and their existing exploratory experience. Both galleries provide a link to the other experience and retain the name, email contact, scene picker, scrolling transitions and shrinking name treatment.

Only the selected first-person city is constructed when entered. The shared controls support desktop mouse/keyboard navigation and the mobile touch layout. The paintings remain gallery artwork; the walkable worlds use authored geometry and material surfaces.

These are original fan interpretations of specific FFIX places. They are **not complete cities or one-to-one game maps**. Fixed-camera references establish visible shapes, colors and local relationships; first-person dimensions, hidden backsides and small connecting spaces are authored interpretations. Scenic doors, distant buildings, vehicles and lower decks do not imply playable interiors or transport.

## Research to implemented slice

The [art-direction reference](art-direction.md) defines the evidence hierarchy and fidelity standard. The three city studies retain exact screenshot links, inspected observations, route evidence and uncertainties.

| City | Implemented short scene | Research |
| --- | --- | --- |
| Alexandria | Intact daylight street and ticket square; bowed red roofs, projecting bays, patterned cobbles, a walk-around ticket kiosk, an alley endpoint and the distant castle with its upright crystal blade. | [Urban study](cities-urban.md#alexandria--town-before-destruction-daylight) |
| Lindblum | Intact Theater Avenue; shallow steps, the clock-fronted hideout, a high curved parapet and a distant suspended aircab. | [Urban study](cities-urban.md#lindblum--first-visit-intact-theater-district) |
| Burmecia | Rain-soaked first-visit entry and damaged stair court; blue organic ornament, wreckage and a right-hand stair ending at a closed door. | [Urban study](cities-urban.md#burmecia--the-partys-first-visit-already-damaged) |
| Treno | Nighttime upper terrace and dock overlook; circular paving, a red-roofed tower, elevated masonry and modest timber stalls below. | [Urban study](cities-urban.md#treno--night-both-public-terrace-and-lower-docks) |
| Dali | A winding village lane between rounded houses, ending beside the integrated windmill. | [Rural study](cities-rural.md#dali--a-compact-curving-village-lane) |
| Esto Gaza | Curved temple exterior, a short stair and the column-supported island-view terrace above the cold sea. | [Rural study](cities-rural.md#esto-gaza--curved-temple-and-ocean-view-terrace) |
| Conde Petie | Rising giant-root approach, compressed carved entrance and an enclosed market hall with small side openings. | [Rural study](cities-rural.md#conde-petie--architecture-enclosed-by-enormous-roots) |
| Madain Sari | Broken fountain plaza, a narrow ruined passage and the circular Eidolon Wall enclosure. | [Rural study](cities-rural.md#madain-sari--broken-fountain-carved-wall-cliffside-home) |
| Cleyra | Tree landing and flowered approach to the raised threshold of the broad violet cathedral; grown-wood rails and blue-shingle pavilions. | [Otherworld study](cities-otherworld.md#cleyra--a-vertical-garden-settlement-in-the-tree) |
| Black Mage Village | Earthen clearing, a face-like thatched hut and a close pond-side plank passage. | [Otherworld study](cities-otherworld.md#black-mage-village--small-handmade-and-irregular) |
| Daguerreo | Curved flame-lit bridge and circular relief platform, with book-lined galleries and stone lift machinery as surrounding scenery. | [Otherworld study](cities-otherworld.md#daguerreo--circular-library-and-water-machinery) |
| Bran Bal | Lower luminous pond-side paths and a gate overlook, with dark ribbed forms, red/gray paving and a meeting-hall glimpse. | [Otherworld study](cities-otherworld.md#bran-bal--alien-ribbed-and-mineral-not-an-elven-village) |

The implementation is grouped into [urban](../../src/lib/city-worlds-urban.ts), [rural](../../src/lib/city-worlds-rural.ts) and [otherworld](../../src/lib/city-worlds-otherworld.ts) builders. Each builder records source correspondence in comments. Shared construction, materials, water and navigation keep the interaction consistent without imposing one town layout on every destination.

## Historical research status

The studies preserve their original research-stage wording, including “paused,” “hold,” “unvalidated” and proposed routes. Those statements describe the **preliminary drafts before the research review**, especially the archived `city-worlds-west.ts` and `city-worlds-east.ts` sketches. They are retained as a record of rejected assumptions and are superseded for implementation status by this README and the three current builders.

Some proposed research routes were intentionally reduced to shorter implemented scenes. For example, Cleyra does not include the full mill route, Black Mage Village does not include the cemetery, Daguerreo does not offer an upper-gallery loop, and Bran Bal's gate is an overlook. The table above describes the implemented scope.

Downloaded game screenshots and contact sheets remained in the local research workspace. They were not added to production assets or used as shipped textures. Source links document visual evidence; they do not assert a license to redistribute the referenced images. The new city geometry is original, including the necessary unseen surfaces and relief interpretations.

## Iterative detail work

The [November 28 immersion pass](immersion-pass-2026-11-28.md) adds city-specific architectural layers, vegetation, weather details and smoother stair movement while retaining these short scene boundaries.

## Verification and release status

Integration verification reported **62 passing tests**, a successful build and a successful strict TypeScript check. Desktop city renders and mobile layouts were reviewed, with follow-up fixes to visible geometry, navigation boundaries and presentation. These checks cover the implementation and inspected layouts; they do not establish identical performance on every device or exact fidelity to unobserved game geometry.

The first researched release, commit `a631822`, was deployed and publicly verified on November 28, 2026 (America/Los_Angeles). Subsequent iterations keep their separate test, deployment and public-readback records in the local release ledger. A code change or requested deployment alone does not confirm a production update.
