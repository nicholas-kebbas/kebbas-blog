# FFIX immersion and detail pass — November 28, 2026

## Intent and source boundary

Build on the twelve short first-person scenes after the owner requested iterative improvements to immersion and detail. The [reference standard](art-direction.md) and the three city studies remain authoritative. This pass adds original modeled surfaces and small environmental details around the same routes. Hidden geometry, dimensions and ordinary dressing remain interpretations, not new claims about the game map.

## Shared improvements

- Organic tapered tree trunks, branching roots and individual needle sprays replace stacked conifer cones.
- Two leaf tones, irregular bark relief and small wind movements add close-range variation. Tree movement remains restrained; it does not require recalculating shadow maps every frame.
- Slow cloud drift, subtle lamp variation and locally appropriate dust give otherwise still views some life.
- Burmecia gains rain rings on the actual walking surfaces and low, depth-tested haze. Snow cover in Esto Gaza does not automatically introduce snowfall; the woodland scenes do not gain invented magical fireflies.
- Camera height follows real stair elevations smoothly. Reduced-motion settings retain direct positioning and static atmospheric time, with no artificial head bob.

## City-specific review

The builders retain distinct architectural languages and unchanged walkable footprints. Urban details focus on projecting facades, rooflines, mechanical joinery, damaged ornament and dock furnishings. Rural work focuses on rounded village frontages, supported coastal terraces, load-bearing tree roots and eroded ruins. The otherworld scenes focus on enclosing vegetation, rooted terraces, book galleries and alien ribbed forms.

Visual review corrected unsupported masonry in Madain Sari, a terrain edge behind Dali, and foundation gaps in Conde Petie. Clearance review also moved Lindblum downpipes back and narrowed the Conde entrance transition to keep the player out of its stone facade. Daguerreo received a small ambient-light increase so its book tiers remain visible.

New dressing must leave the walking routes clear. Scene construction, resources and effects remain local to one active city; no new runtime services, external texture requests or dependencies are introduced.

## Verification

All 65 tests pass, including atmospheric surface placement and disposal; strict TypeScript and the production build pass. Every city was inspected in the browser, including follow-up captures after geometry fixes, plus the dense forest scene at a 390×844 viewport with working movement controls. These are observed layout checks, not a physical handset performance benchmark.

Final visual checks, test results and publication receipt are recorded in the local release ledger under `work/kebbas-redesign/2026-11-28/ffix-detail-pass/`. A local screenshot or requested deployment alone does not establish a verified production release.
