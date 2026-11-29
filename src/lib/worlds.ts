/**
 * Small, authored walks through the existing artwork. Coordinates are fractions
 * of the complete 1672 × 941 painting, not of a potentially cropped viewport.
 * Keep the artwork and route in the same coordinate plane when resizing.
 */
export interface WorldRoute {
  points: readonly { x: number; y: number }[];
  accent: string;
  note: string;
  discoveries: readonly string[];
  travelerScale?: number;
}

// The abstract studies use an explicit light path in the foreground. The path
// is part of exploration mode, so it does not suggest terrain in the artwork.
const lightPath = (
  accent: string,
  discoveries: readonly string[],
): WorldRoute => ({
  points: [
    { x: .15, y: .88 },
    { x: .29, y: .82 },
    { x: .43, y: .85 },
    { x: .58, y: .78 },
    { x: .73, y: .80 },
    { x: .87, y: .72 },
  ],
  accent,
  note: "Follow the light path. There are three glimmers to find.",
  discoveries,
});

export const WORLD_ROUTES: Record<string, WorldRoute> = {
  top: lightPath("#b9d9ff", ["A silver reflection", "The folded horizon", "A little light in the chrome"]),
  aurora: lightPath("#8dffc9", ["The first green ribbon", "Beneath the curtains", "Where the lights meet"]),
  tidal: lightPath("#87e9ff", ["A quiet current", "The violet shallows", "A wave of light"]),
  corona: lightPath("#ffc589", ["The warm edge", "A golden arc", "The heart of the glow"]),
  afterglow: lightPath("#b8d4ff", ["A pale reflection", "The blue hour", "The last glimmer"]),
  prism: lightPath("#ffb6e8", ["A color split", "Through the prism", "All the colors at once"]),
  nebula: lightPath("#c6b2ff", ["A distant spark", "A cloud of stars", "The violet horizon"]),
  eclipse: lightPath("#ffe0a2", ["The shadow's edge", "A thin ring of light", "The other side"]),
  flux: lightPath("#8bf8e2", ["The first ripple", "A crossing of currents", "The changing light"]),
  glacial: lightPath("#b6f5ff", ["A blue reflection", "The frozen glow", "Light beneath the ice"]),
  orbit: lightPath("#b2c8ff", ["The inner ring", "A small satellite", "The far arc"]),
  bloom: lightPath("#ffb7d5", ["A bright seed", "The opening petals", "The outer bloom"]),
  vortex: lightPath("#b0a5ff", ["The outer spiral", "A turn in the light", "The quiet center"]),
  zenith: lightPath("#f7e1ab", ["The horizon line", "The rising glow", "A last look upward"]),

  // Cross the visible stone bridge, keeping clear of its walls and the gorge.
  alexandria: {
    points: [
      { x: .539, y: .587 },
      { x: .571, y: .595 },
      { x: .609, y: .607 },
      { x: .650, y: .622 },
      { x: .686, y: .632 },
      { x: .711, y: .637 },
    ],
    accent: "#ffd99b",
    travelerScale: .68,
    note: "Take a short walk across the lantern bridge.",
    discoveries: ["Waterfalls below the bridge", "The lantern crossing", "The castle above the rooftops"],
  },
  dali: {
    points: [
      { x: .816, y: .976 },
      { x: .737, y: .942 },
      { x: .671, y: .899 },
      { x: .636, y: .863 },
      { x: .671, y: .821 },
      { x: .719, y: .776 },
      { x: .764, y: .735 },
      { x: .782, y: .704 },
    ],
    accent: "#ffcf85",
    note: "Follow the village lane toward the windmill.",
    discoveries: ["The sunset over the fields", "A cottage window", "The lantern by the lane"],
  },
  // This panorama has no broad foreground street. Its elevated wooden dock is
  // deliberately a short, distant walk; use a smaller traveler for this scene.
  lindblum: {
    points: [
      { x: .369, y: .411 },
      { x: .393, y: .420 },
      { x: .421, y: .429 },
      { x: .450, y: .439 },
      { x: .477, y: .448 },
      { x: .495, y: .451 },
    ],
    accent: "#ffc88b",
    travelerScale: .46,
    note: "Step onto the airship dock for a view of the city.",
    discoveries: ["The mist below the dock", "A lantern above the valley", "The airship city"],
  },
  burmecia: {
    points: [
      { x: .489, y: .954 },
      { x: .573, y: .917 },
      { x: .612, y: .874 },
      { x: .648, y: .838 },
      { x: .701, y: .800 },
      { x: .737, y: .748 },
      { x: .774, y: .689 },
      { x: .813, y: .630 },
      { x: .843, y: .590 },
    ],
    accent: "#bebfff",
    note: "Cross the rain-soaked courtyard and climb the stone steps.",
    discoveries: ["Rain in the courtyard", "The ivy-covered stair", "Light behind the high windows"],
  },
  treno: {
    points: [
      { x: .962, y: .951 },
      { x: .904, y: .920 },
      { x: .853, y: .894 },
      { x: .858, y: .848 },
      { x: .876, y: .797 },
      { x: .892, y: .746 },
      { x: .908, y: .690 },
      { x: .915, y: .653 },
    ],
    accent: "#ffd595",
    note: "Follow the canal-side steps past the warm windows.",
    discoveries: ["Gold reflected in the canal", "The flower-lined steps", "The lantern above the water"],
  },
  cleyra: {
    points: [
      { x: .853, y: .973 },
      { x: .912, y: .914 },
      { x: .960, y: .843 },
      { x: .958, y: .771 },
      { x: .922, y: .707 },
      { x: .868, y: .654 },
      { x: .812, y: .613 },
      { x: .786, y: .556 },
    ],
    accent: "#ffe0a5",
    note: "Take the winding wooden path through the treetops.",
    discoveries: ["The clouds beneath the branches", "The village in the canopy", "A bridge toward the golden hall"],
  },
  // A foreground lookout is safer than the far bridge's hidden floor. The
  // route ends before the ledge, rather than crossing the pictured ravine.
  "conde-petie": {
    points: [
      { x: .263, y: .965 },
      { x: .293, y: .923 },
      { x: .329, y: .885 },
      { x: .369, y: .874 },
      { x: .408, y: .893 },
      { x: .445, y: .917 },
    ],
    accent: "#f7d79d",
    note: "Explore a small rocky lookout above the valley.",
    discoveries: ["Wildflowers on the lookout", "The bridge village", "The giant roots on the horizon"],
  },
  "black-mage-village": {
    points: [
      { x: .736, y: .977 },
      { x: .793, y: .906 },
      { x: .846, y: .831 },
      { x: .874, y: .759 },
      { x: .855, y: .703 },
      { x: .816, y: .669 },
      { x: .774, y: .643 },
      { x: .731, y: .630 },
    ],
    accent: "#bde8a8",
    note: "Follow the boardwalk beside the stream.",
    discoveries: ["The lantern at the bend", "The round cottage door", "The waterwheel by the stream"],
  },
  "madain-sari": {
    points: [
      { x: .714, y: .975 },
      { x: .681, y: .939 },
      { x: .638, y: .902 },
      { x: .612, y: .863 },
      { x: .608, y: .813 },
      { x: .602, y: .766 },
      { x: .627, y: .722 },
      { x: .662, y: .675 },
    ],
    accent: "#ffc0ae",
    note: "Climb the old stone lane toward the painted wall.",
    discoveries: ["Wildflowers between the stones", "The quiet cottage", "A glimpse of the great mural"],
  },
  "esto-gaza": {
    points: [
      { x: .791, y: .976 },
      { x: .816, y: .925 },
      { x: .841, y: .870 },
      { x: .844, y: .815 },
      { x: .814, y: .777 },
      { x: .792, y: .735 },
      { x: .805, y: .691 },
      { x: .830, y: .648 },
    ],
    accent: "#c4eaff",
    note: "Follow the snowy approach to the mountain sanctuary.",
    discoveries: ["The sea below the mountains", "A lantern in the snow", "The warm sanctuary doorway"],
  },
  daguerreo: {
    points: [
      { x: .384, y: .640 },
      { x: .425, y: .627 },
      { x: .476, y: .614 },
      { x: .528, y: .610 },
      { x: .579, y: .620 },
      { x: .627, y: .642 },
      { x: .674, y: .673 },
    ],
    accent: "#97e6e0",
    travelerScale: .66,
    note: "Cross the stone bridge inside the cavern library.",
    discoveries: ["Light on the underground water", "The library bridge", "Books beside the waterfall"],
  },
  "bran-bal": {
    points: [
      { x: .820, y: .975 },
      { x: .758, y: .935 },
      { x: .716, y: .901 },
      { x: .715, y: .859 },
      { x: .751, y: .816 },
      { x: .796, y: .770 },
      { x: .820, y: .716 },
      { x: .808, y: .665 },
      { x: .775, y: .622 },
      { x: .744, y: .584 },
    ],
    accent: "#a0dfff",
    note: "Follow the pale stone path through the crystal village.",
    discoveries: ["Crystals beside the stream", "The curve of the stone path", "A blue light in the doorway"],
  },
};
