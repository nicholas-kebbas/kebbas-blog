/** A catalogue of answer choices. Only playable entries have an explorable scene. */
export type GameId = "ff6" | "ff7" | "ff8" | "ff9" | "ff10" | "dragoon" | "chrono";

export interface Game {
  readonly id: GameId;
  readonly name: string;
  readonly shortName: string;
}

export interface Destination {
  readonly id: string;
  readonly name: string;
  readonly gameId: GameId;
  readonly playable: boolean;
  readonly sceneId?: string;
  /** Setting cues shown only after a guess, never a plot summary. */
  readonly description: string;
  readonly landmark?: string;
}

export const GAMES: readonly Game[] = Object.freeze([
  { id: "ff6", name: "Final Fantasy VI", shortName: "FF VI" },
  { id: "ff7", name: "Final Fantasy VII", shortName: "FF VII" },
  { id: "ff8", name: "Final Fantasy VIII", shortName: "FF VIII" },
  { id: "ff9", name: "Final Fantasy IX", shortName: "FF IX" },
  { id: "ff10", name: "Final Fantasy X", shortName: "FF X" },
  { id: "dragoon", name: "The Legend of Dragoon", shortName: "Legend of Dragoon" },
  { id: "chrono", name: "Chrono Trigger", shortName: "Chrono Trigger" },
] satisfies Game[]);

const playableIds = new Set([
  "alexandria", "dali", "lindblum", "burmecia", "treno", "cleyra", "conde-petie",
  "black-mage-village", "madain-sari", "esto-gaza", "daguerreo", "bran-bal",
  "narshe", "midgar", "balamb", "luca", "bale", "zeal",
]);

type Entry = readonly [id: string, name: string, description: string, landmark?: string];
function catalogue(gameId: GameId, entries: readonly Entry[]): Destination[] {
  return entries.map(([id, name, description, landmark]) => Object.freeze({
    id, name, gameId, description, ...(landmark ? { landmark } : {}),
    playable: playableIds.has(id),
    ...(playableIds.has(id) ? { sceneId: id } : {}),
  }));
}

// Source scope and naming decisions: docs/jrpg-atlas/catalog-sources.md.
// Towns, villages and inhabited castle/kingdom locations are included alongside cities.
export const DESTINATIONS: readonly Destination[] = Object.freeze([
  ...catalogue("ff6", [
    ["narshe", "Narshe", "A snowbound mining town, with boilers and pipework tucked against mountain cliffs.", "Snowy mine entrance and steam pipes"],
    ["figaro-castle", "Figaro Castle", "A royal castle standing amid the desert."],
    ["south-figaro", "South Figaro", "A town south of Figaro Castle."],
    ["kohlingen", "Kohlingen", "A settlement on the western continent in the World of Balance."],
    ["jidoor", "Jidoor", "A town near the opera house on the western continent."],
    ["zozo", "Zozo", "A city north of Jidoor."],
    ["mobliz", "Mobliz", "A village on the edge of the Veldt."],
    ["thamasa", "Thamasa", "A village on a remote eastern island."],
    ["tzen", "Tzen", "A town on the southern continent in the World of Balance."],
    ["albrook", "Albrook", "A port on the southern continent in the World of Balance."],
    ["maranda", "Maranda", "A town southwest of Vector in the World of Balance."],
    ["vector", "Vector", "The Imperial capital in the World of Balance."],
  ]),
  ...catalogue("ff7", [
    ["midgar", "Midgar", "Mako reactors power a vast city of raised plates and lower streets beneath Shinra's headquarters.", "Mako reactors and the overhead plate"],
    ["kalm", "Kalm", "A small town near Midgar."],
    ["junon", "Junon", "A coastal city with a towering Shinra military installation."],
    ["costa-del-sol", "Costa del Sol", "A seaside resort across the ocean from Junon."],
    ["north-corel", "North Corel", "A mountain settlement on the route to the Gold Saucer."],
    ["gongaga", "Gongaga", "A village near the remains of a mako reactor."],
    ["cosmo-canyon", "Cosmo Canyon", "A rocky canyon settlement with an observatory."],
    ["nibelheim", "Nibelheim", "A village at the foot of Mount Nibel."],
    ["rocket-town", "Rocket Town", "A town built beside a space rocket."],
    ["wutai", "Wutai", "A settlement on the western continent, known for its pagoda."],
    ["icicle-inn", "Icicle Inn", "A snowy northern village on the way to the Great Glacier."],
    ["mideel", "Mideel", "A settlement on the southern islands."],
    ["bone-village", "Bone Village", "An archaeological settlement beside the Sleeping Forest."],
  ]),
  ...catalogue("ff8", [
    ["balamb", "Balamb", "A harbor town with a railway station, a waterfront hotel and fishing docks.", "Harbor, station and seaside hotel"],
    ["dollet", "Dollet", "A coastal town beneath a communications tower."],
    ["timber", "Timber", "A railway town in Galbadia."],
    ["deling-city", "Deling City", "Galbadia's capital, with a prominent triumphal arch."],
    ["fishermans-horizon", "Fishermans Horizon", "A settlement along the railway bridge across the ocean."],
    ["esthar", "Esthar", "A vast futuristic city on the eastern continent."],
    ["winhill", "Winhill", "A small village in southern Galbadia."],
    ["shumi-village", "Shumi Village", "An underground village in the far north."],
  ]),
  ...catalogue("ff9", [
    ["alexandria", "Alexandria", "Close red-roofed streets sit below the pale towers and great crystal blade of Alexandria Castle.", "Castle towers and crystal blade"],
    ["dali", "Dali", "A compact village lane winds past rounded houses toward its windmill.", "Windmill and curved village lane"],
    ["lindblum", "Lindblum", "An elevated city of aircabs, pipes and layered districts; the Theater District has a clock-fronted hideout.", "Clock facade and aircab skyline"],
    ["burmecia", "Burmecia", "Rain washes over broken streets and curved blue-gray architecture.", "Rain, blue ornament and damaged masonry"],
    ["treno", "Treno", "Ornate elevated stone paths look down on modest wooden waterfront stalls beneath a night sky.", "Upper terraces and lower docks"],
    ["cleyra", "Cleyra", "A settlement high in a giant tree, reached through its immense trunk.", "Giant tree and canopy settlement"],
    ["conde-petie", "Conde Petie", "Huge roots frame a compact bridge settlement above a canyon.", "Root-framed entrance and carved stone"],
    ["black-mage-village", "Black Mage Village", "A secluded forest village with rounded wooden dwellings and oversized pointed roofs.", "Forest huts with pointed roofs"],
    ["madain-sari", "Madain Sari", "Weathered amber ruins surround a broken fountain and the circular Eidolon Wall.", "Broken fountain and Eidolon Wall"],
    ["esto-gaza", "Esto Gaza", "A snow-dusted religious complex overlooks the cold sea from a curved stone terrace.", "Colonnaded sea overlook and brazier"],
    ["daguerreo", "Daguerreo", "A secluded library combines stone chambers, bookshelves and flowing water.", "Library shelves and water channels"],
    ["bran-bal", "Bran Bal", "Blue light and organic forms surround this settlement on Terra.", "Blue glow and organic structures"],
  ]),
  ...catalogue("ff10", [
    ["besaid", "Besaid", "An island village with a temple on the southern edge of Spira."],
    ["kilika", "Kilika", "An island port linked to its temple by a forest path."],
    ["luca", "Luca", "A busy port gathers around Spira's great blitzball stadium.", "Blitzball stadium and curved harbor"],
    ["guadosalam", "Guadosalam", "The Guado settlement at the entrance to the Farplane."],
    ["bevelle", "Bevelle", "A great city and center of Yevon in Spira."],
    ["zanarkand", "Zanarkand", "The storied city associated with the opening of Tidus's journey."],
    ["al-bhed-home", "Home", "The Al Bhed settlement on Bikanel Island."],
  ]),
  ...catalogue("dragoon", [
    ["bale", "Bale", "Basil's capital has warm brick-and-clay streets and Indels Castle rising above waterways.", "Indels Castle and brick streets"],
    ["seles", "Seles", "A village in Serdio."],
    ["hoax", "Hoax", "A settlement in Serdio."],
    ["lohan", "Lohan", "A commercial city in Serdio."],
    ["kazas", "Kazas", "A city in Serdio with the Black Castle."],
    ["fletz", "Fletz", "The Tiberoan city of the Twin Castle."],
    ["donau", "Donau", "A port city in Tiberoa."],
    ["fueno", "Fueno", "A coastal town in Tiberoa."],
    ["furni", "Furni", "A waterside settlement in Mille Seseau."],
    ["deningrad", "Deningrad", "A city in Mille Seseau."],
    ["neet", "Neet", "The remains of a settlement in Mille Seseau."],
    ["rouge", "Rouge", "A settlement in the Broken Islands."],
    ["ulara", "Ulara", "A Wingly city in Gloriano."],
  ]),
  ...catalogue("chrono", [
    ["truce", "Truce", "A town in Guardia, home to the Millennial Fair in 1000 AD."],
    ["porre", "Porre", "A town visited in both 600 AD and 1000 AD."],
    ["dorino", "Dorino", "A village in the Middle Ages of 600 AD."],
    ["medina", "Medina", "A village in the present era of 1000 AD."],
    ["choras", "Choras", "A town found in both the Middle Ages and present era."],
    ["ioka-village", "Ioka Village", "A settlement in the prehistoric era of 65,000,000 BC."],
    ["laruba", "Laruba", "A prehistoric settlement encountered as ruins."],
    ["zeal", "Zeal", "A magical kingdom of islands suspended above the clouds in 12,000 BC.", "Floating islands, waterfalls and palace"],
  ]),
]);

const byId = new Map(DESTINATIONS.map((destination) => [destination.id, destination]));
const gameById = new Map(GAMES.map((game) => [game.id, game]));

export function getDestination(id: string): Destination | undefined {
  return byId.get(id);
}

/** Ignore accents, punctuation, letter case and spaces in city or game names. */
function normalize(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function searchDestinations(query: string, gameId: string = "all"): Destination[] {
  const needle = normalize(query);
  return DESTINATIONS.filter((destination) => {
    if (gameId !== "all" && destination.gameId !== gameId) return false;
    const game = gameById.get(destination.gameId)!;
    return [destination.name, destination.id, game.name, game.shortName, game.id]
      .some((value) => normalize(value).includes(needle));
  });
}

export interface ExpeditionOptions {
  gameId?: string;
  rounds?: number;
  /** Supply a seeded generator for a reproducible expedition. Values must be in [0, 1). */
  random?: () => number;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError("The random generator must return a number in [0, 1).");
    }
    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Draw only built scenes, never repeating a destination to fill the requested length.
 * Across all games, take one from each shuffled game pool before revisiting a game.
 */
export function createExpedition({ gameId = "all", rounds = 5, random = Math.random }: ExpeditionOptions = {}): Destination[] {
  const requested = Number.isFinite(rounds) ? Math.max(0, Math.floor(rounds)) : 5;
  if (requested === 0) return [];
  const available = DESTINATIONS.filter((destination) => destination.playable && (gameId === "all" || destination.gameId === gameId));
  const count = Math.min(requested, available.length);
  if (!count) return [];
  if (gameId !== "all") return shuffled(available, random).slice(0, count);

  const pools = GAMES.map((game) => available.filter((destination) => destination.gameId === game.id)).filter((pool) => pool.length);
  const orderedPools = shuffled(pools, random).map((pool) => shuffled(pool, random));
  const deck: Destination[] = [];
  while (deck.length < count) {
    for (const pool of orderedPools) {
      const next = pool.pop();
      if (next) deck.push(next);
      if (deck.length === count) break;
    }
  }
  return deck;
}

/** Only a known playable destination can be a round's correct answer. */
export function scoreGuess(correctId: string, guessId: string): number {
  return correctId === guessId && getDestination(correctId)?.playable ? 1000 : 0;
}
