# November 29: skip freely and explore closer

## Play flow

“Skip this location” advances immediately, without selecting or submitting an answer. It is available in the world, the answer picker, and the load-error panel. Skips appear separately in the expedition summary and do not inflate attempts, incorrect guesses, correct matches, or possible points. A round that rendered successfully keeps its existing journal visit as “Explored · no guess.” A world that failed before rendering earns no visit credit.

The two main controls remain above the phone thumbsticks; Reset view is beside the navigation hint. Movement pauses in answer panels, and changing rounds aborts and disposes the outgoing world. The existing five-location expedition format remains intact.

## World detail

All 18 playable worlds receive original modeled detail. The existing research in this folder and `docs/ffix-worlds/` remains authoritative for each scene's game/version, silhouette, and bounded route. Small construction details below are authored interpretations, not newly discovered game assets or claims of exact map fidelity.

| World | Added close-range detail |
| --- | --- |
| Alexandria | Leaded bays, planted window boxes, overlapping eave tiles, rainpipes and street drains; castle and crystal silhouette retained. |
| Lindblum | Pipe flanges, valve spokes, ventilation slats, terrace supports and flush grates. |
| Burmecia | Broken window tracery, damaged drainage chains, water-dark seams and interrupted court patterns. |
| Treno | Open plank-built boat with ribs, seats and an oar; dock pulley, cord coils, netting and eave fittings. |
| Dali | Slatted shutters, deep window sills and projecting round shop signs without answer-bearing text. |
| Esto Gaza | Cornice joints, tapering icicles and finer lookout-upright carving. |
| Conde Petie | Woven market baskets, counter joinery, awning fringe and suspended brackets. |
| Madain Sari | Eroded radial inlays, abstract circular reliefs and weathered passage surfaces. |
| Cleyra | Rail lashings, suspended garden lanterns and shallow leaf-pattern path inlays. |
| Black Mage Village | Nailed boardwalk bearers, slender pond reeds and knotted porch ties. |
| Daguerreo | Bridge masonry joints and studs, hanging lamps, reading-book pages and worn platform tooling. |
| Bran Bal | Fine shell sutures, shallow mineral bank plates and nested gate segments. |
| Narshe | House joinery, ice, bearing blocks, machinery fittings and an ore-bin silhouette. |
| Midgar | Riveted patches, conduits, workshop electrical boxes, roof vents and service fittings. |
| Balamb | Shutters, hotel relief and entrance ornament, paving inlays, nautical railing details and harbor equipment. |
| Luca | Recessed stadium bays, stepped fascia, pavilion ribs and waterfront furnishings. |
| Bale | Timber braces, market cloth and baskets, canal masonry and a more articulated castle facade. |
| Zeal | Fine colonnade ornament, planted terraces, mineral fragments and palace details. |

## Construction and verification

Details use the existing material-batched CityKit and are built only for the current world. Existing walking boundaries, landmark positions, disposal ownership, and geometry ceilings remain in force. Facade, overhead, flush-surface, and off-route details keep passages open. No extracted game artwork, new external service, account configuration or tracking is added.

Automated checks cover all worlds' finite geometry, supported routes, clear headroom, landmark visibility and resource disposal, including Alexandria's castle on desktop and phone aspect ratios. Skip tests cover all-skipped and mixed expeditions and journal visits without guess credit. Browser checks cover both skip controls, replay/guessing, persisted no-guess visits, portrait and short-landscape layout, and representative rendered scenes. These checks do not establish performance on a physical handset or exact game-map fidelity. The local release ledger records the final verified commit and deployment.
