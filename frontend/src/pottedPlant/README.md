# Potted plants

Seeded, procedurally drawn plants in pots. The same seed always gives the same plant, so a habit stores one integer and its plant is rebuilt anywhere.

This page is a guide to the folder and a record of what was built in it. For the full algorithm and every rule, read [docs/frontend/plant-generation.md](../../../docs/frontend/plant-generation.md). To add a plant, follow the step-by-step [docs/frontend/creating-a-plant.md](../../../docs/frontend/creating-a-plant.md). A live page is at `/plants` (`src/app/plants/PlantLab.tsx`, with its wilt, stage-up and dark-theme sections in `LabSections.tsx`). Run the tests with `npm test` in `frontend/`.

The folder has two halves that are drawn and styled separately: `plants/` (every plant, one folder per species, on a shared engine) and `pots/` (the pot and its finishes). `PottedPlant.tsx` puts one of each together, and the files at this level are shared by both. On this page, plant paths such as `pothos/pothosConfig.ts` are relative to `plants/`, and pot paths start with `pots/`.

## Folders

| Folder or file | What it is |
| --- | --- |
| `plants/staged/` | The shared stage engine. Places leaves on stems inside a dome, one scaled copy per growth stage. Nothing here is specific to one plant |
| `plants/pothos/` | The pothos: heart-shaped leaves |
| `plants/peaceLily/` | The peace lily: wide pointed leaves, fanned outer leaves, and flowers that bud and bloom |
| `plants/snakePlant/` | The snake plant: tall, upright sword blades with pale-yellow margins and cross-banding (no flowers) |
| `plants/kimberlyQueen/` | The Kimberly Queen fern: an upright crown of tall, gently arching sword fronds, each a slim lance of small rounded pinnae alternating up a central rachis (no flowers) |
| `plants/spiderPlant/` | The spider plant (shown only on `/plants`, not offered by the app): a full mound of up to 22 long, thin, grass-like blades on visible stems of different lengths rooted across the pot, arching in every direction (some back across the middle), with short outer blades drooping over the pot rim (the engine's opt-in `hang`), green with a cream stripe down the middle (no flowers) |
| `plants/lily/` | The lily: lance leaves that fan, with six-petalled stargazer flowers that bud and bloom |
| `plants/rose/` | The rose: rounded veined leaves with layered red blooms (rings of petals) that bud and bloom |
| `plants/monstera/` | The Monstera deliciosa: a few large, broad, glossy heart leaves with fenestrations (holes near the midrib and splits cut in from the edge; no flowers) |
| `plants/philodendron/` | The Philodendron 'Sun Red' / Rojo Congo: broad, rounded paddle leaves in an upright crown on thick reddish-maroon petioles; the newest, most upright leaves are deep burgundy-red, the older outer ones glossy green and arching (no flowers) |
| `plants/pilea/` | The pilea (Pilea peperomioides): round, flat coin leaves on thin stalks that radiate from the base, with baby "pups" beside the main plant (no flowers) |
| `plants/calathea/` | The calathea (a prayer plant; shown only on `/plants`, not offered by the app): broad oval leaves on stems, dark green with lighter herringbone stripes from a pale midrib and a muted purple rim, in three layers (tall upright leaves, a ring angled out and a low skirt of small leaves that stay at or above level, up to 11 leaves, using the engine's `layerAngle` and `layerScale`) (no flowers) |
| `plants/lotus/` | The lotus: a water plant with lily pads floating on the pot's water, and round leaves and pink flowers held above on thin stems |
| `plants/plantTypes.tsx` | The list of the ten plant types the app offers (mirrored by the backend's `PLANT_TYPES`), with each one's preview component. The spider plant and calathea are not in it |
| `pots/` | The pot, separate from the plants: palettes, shape, the pot's look (`potLookFromSeed`) and the finish registry |
| `PottedPlant.tsx` | The picture of a potted plant: the shared canvas, the pot, then a plant drawn on top |
| `genome.ts`, `geometry.ts`, `rng.ts`, `habitSeed.ts` | Shared helpers: canvas and soil point, geometry, seeded random numbers, and the seed made from a habit's id |

## How to change a plant

Every number is in a named config, never in the engine. The usual places:

| To change | Edit |
| --- | --- |
| How many leaves a plant has | `stages.maxLeaves` in `pothos/pothosConfig.ts` or `peaceLily/peaceLilyConfig.ts` |
| Leaf length, stems, how dense the foliage is | `leaves`, `stems`, `coverage` in the same configs |
| How far the outer leaves fan | `fan` in `peaceLilyConfig.ts`, and `LILY_LEAF_FAN.sweep` in `peaceLily/leaf.ts` |
| Peace lily flowers: count, size, height, spread, when they bud and bloom | `FLOWER_CONFIG` in `peaceLilyConfig.ts` |
| Peace lily flower look | `FLOWER_STYLE` in `peaceLily/Flower.tsx` |
| Pot colors | `POT_PALETTES` in `pots/palettes.ts` |
| How likely a pot is to have the stripe | `POT_BAND_ODDS` in `pots/palettes.ts` |
| Pot shape and stripe | `POT_SHAPE` in `pots/shape.ts` |
| How likely each pot finish is | `POT_FINISH_WEIGHTS` in `pots/style.ts` |
| Add a pot finish | One file in `pots/finishes/`, one entry in `pots/finishes/index.ts`, one weight in `POT_FINISH_WEIGHTS` |

A config is checked by `validateConfig` when a plant is built, and it lists everything that does not fit together.

## What was added

### Peace lily (`peaceLily/`)

- Built on the stage engine, so it follows the same rules as the pothos: four stages, scaled copies, containment, and `scale` never moves anything.
- Leaves are wide pointed blades (`shape.ts`, `leaf.ts`, `LilyLeafShape.tsx`), up to 8 per plant (2, 4, 6, 8 over four stages).
- **Outer leaves fan outward.** Leaves rooted toward the outside bend away from the middle and show their inner face, with the lighter half on the side toward the middle. Other leaves are untouched. The engine supports this through an optional `fan` section in the config, so plants without it, such as the pothos, are not affected.
- **Flowers** (`flowers.ts`, `Flower.tsx`): 1 to 3 per plant, each a stalk with a white hood and a cream spike.
  - None in stages 1 and 2, a closed bud in stage 3, an open bloom in stage 4.
  - The top of each flower stands between 60% and 120% of the plant's maximum height.
  - Every flower head sits within 30 degrees of straight up from the middle of the pot.
  - Flowers grow with the plant: they are placed once at full size and scaled with each stage.
- It replaced an older, unused peace lily (`PeaceLily.tsx` and `lily.ts`), which was removed.

### Pilea (`pilea/`)

- Ported from the older continuous-growth engine onto the stage engine, like the pothos and snake plant: four stages, scaled copies, containment, a leaf cap, and `scale` never moves anything.
- Leaves are round, flat **coins** held face-on (`pileaLeaf.ts`, `PileaLeafShape.tsx`): a near-circular blade with a lighter right half, fine veins radiating from a central dimple, and one soft white highlight. Up to 6 coins per plant (2, 3, 5, 6 over four stages) on thin stalks that radiate from the base.
- **Pups** (`pileaPups` in `pileaStages.ts`): 1 to 2 baby clusters of small coins beside the main plant. They appear from stage 2 and scale with each stage, drawn through the engine's `renderBehindLeaves` slot, from their own seed streams so they never move the main coins.
- It replaced the older `Pilea.tsx` and `pileaGenome.ts`, which were removed along with the now-unused continuous-growth helpers (`SIZE_MIN`, `SIZE_MAX`, `VinePoint`, `pointAt`) in `genome.ts`.

### The engine (`staged/`)

- `StemmedPlant` draws the plant only, with no pot and no `svg`. It has two optional drawing slots, `renderBehindLeaves` and `renderAboveLeaves`, so a plant can add its own parts. The peace lily uses them for flower stalks and heads.
- The config has an optional `fan` section, and each placed leaf carries a `fan` value from -1 to 1. A species can use it to bend its outer leaves.
- The leaf outline function takes an optional `fan` argument. The pothos ignores it, and an optional `angle` argument that the spider plant reads.
- Other opt-in config sections: `hang` (leaves may fall past the soil, used by the spider plant), `layerAngle` and `layerScale` (leaf direction and size by height, used by the calathea) and `stems.leafLean`.
- **Wilt.** A plant takes a `wilt` amount from 0 to 1, or gets it from a `WiltProvider` (`staged/WiltContext.tsx`). Stems bend, leaves droop and about half of them brown (`staged/wilt.ts`). The pot never changes. Every stage-engine plant wilts; the lotus does not.
- **Moving up a stage** animates: leaves spring to their new places with bursts around the plant (`staged/growth.ts`, `accents.ts`, `GrowthAccents.tsx`). `ShrinkProvider` and `EmergeProvider` add a move down a stage and a plant that grows in when first drawn.

### Pots (`pots/`)

- The pot was split from the plants. A plant draws only its stems, leaves and flowers. A pot has its own look, `PotLook` (palette, band, finish and a pattern seed), chosen by `potLookFromSeed(seed)` from a random stream made from the seed alone. Existing seeds gave a different plant and pot once when this changed.
- `PottedPlant` puts a pot and a plant together. Each plant has a bare drawing (such as `PothosDrawing` and `LotusDrawing`) and a composed component (`Pothos`, `PeaceLily`, `SnakePlant`, and the rest) that takes an optional `pot` look and defaults to the one its seed gives. Any pot can go with any plant.
- A **finish** is a way to fill the pot body, registered in `pots/finishes/index.ts`. The first is `solid`: the body color with the stripe if the look has one. To add one, write a file in `pots/finishes/`, add it to the registry, and add its weight to `POT_FINISH_WEIGHTS` in `pots/style.ts`.
- The dotted band is gone. A pot has either no band or the stripe, chosen by weighted odds (`POT_BAND_ODDS`, none 1 part and stripe 2).

### The `/plants` page

- One four-stages section with a plant picker (pothos, peace lily, pilea, lotus, snake plant, Kimberly Queen, spider plant, lily, rose, monstera, philodendron and calathea) and a Grow another button that regrows the chosen plant. Each plant keeps its own seed, and arrows and a number box step through seeds.
- A pot finish picker that overrides the finish of every pot on the page, and a row of consecutive seeds' pots to compare.
- Galleries of eight seeds for the pothos, peace lily, snake plant, lily, rose and pilea at the last stage.
- A Wilted look section (one plant in its three health states, or every plant fully wilted), a Stage-up animation section and a Dark theme section (`LabSections.tsx`).

## Tests

| File | Checks |
| --- | --- |
| `pothos/pothosStages.test.tsx` | The stage rules for the pothos, over 60 seeds |
| `staged/engine.test.ts` | The engine follows whatever config it is given |
| `peaceLily/peaceLily.test.tsx` | Flower stages, flower height and spread, the leaf cap, the outer-leaf fan, and scale |
| `snakePlant/snakePlant.test.tsx` | The stage rules for the snake plant: stage counts, containment, roots, buried bases, scaling, and scale-invariance |
| `kimberlyQueen/kimberlyQueen.test.tsx` | The stage rules for the Kimberly Queen fern: stage counts, containment, coverage, roots, frond identity, scaling, and scale-invariance |
| `spiderPlant/spiderPlant.test.tsx` | The stage rules for the spider plant: stage counts, the 22-blade cap, containment, coverage, roots, blade identity, the arch of every blade, scaling, and scale-invariance |
| `lily/lily.test.tsx` | Flower stages, the leaf cap and fan, and the stage rules for the lily |
| `rose/rose.test.tsx` | Flower stages, the leaf cap, and the stage rules for the rose |
| `monstera/monstera.test.tsx` | The stage rules for the monstera: stage counts, containment, coverage, roots, leaf identity, scaling, and scale-invariance |
| `pilea/pilea.test.tsx` | The stage rules for the pilea: stage counts, containment, coverage, roots, leaf identity, scaling, scale-invariance, and that pups appear from stage 2 |
| `philodendron/philodendron.test.tsx` | The stage rules for the philodendron: stage counts, containment, coverage, roots, leaf identity, scaling, scale-invariance, red stems, and that the newest upright leaves are burgundy |
| `calathea/calathea.test.tsx` | The stage rules for the calathea (stage counts, containment, coverage, roots, leaf identity, scaling, scale-invariance), and that every stripe stays inside the leaf outline |
| `staged/wilt.test.tsx`, `staged/growth.test.ts`, `staged/accents.test.tsx`, `staged/shrink.test.tsx`, `staged/emerge.test.tsx` | The wilted look, the stage-up spring, its accents, and the opt-in shrink and emerge motions |
| `peaceLily/flowerLook.test.tsx` | How open and how big the flowers are during a move between stages |
| `pots/pot.test.tsx` | Pot geometry, `potLookFromSeed`, palettes, bands (including that no dots are drawn), and the band odds |
| `pots/finishes/finishes.test.tsx` | The finish registry, its weights, the weighted pick and the solid finish |
| `pots/finishes/addingAFinish.test.tsx` | A finish that exists only in the test is drawn inside the pot's clip |
| `PottedPlant.test.tsx` | The split: plants carry no pot, the pot is drawn before the plant, any pot with any plant, and scale |

## Known gaps

- The lotus is not on the stage engine, so it does not wilt or animate between stages.
- The spider plant and calathea are drawn only on `/plants`. They are not in `plantTypes.tsx` or the backend's plant list.
- A seed check test (a fingerprint of a few fixed seeds per plant) is planned in [plant-generation.md](../../../docs/frontend/plant-generation.md) but not written.
- Flower settings are not covered by `validateConfig`, only by the tests.
