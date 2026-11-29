import assert from "node:assert/strict";
import { test } from "node:test";
import { CITY_SCENES } from "../src/lib/scenes.ts";
import { createExpedition, DESTINATIONS, GAMES, getDestination, scoreGuess, searchDestinations } from "../src/lib/jrpg-atlas.ts";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

test("the catalogue has unique cities and valid game associations", () => {
  assert.equal(DESTINATIONS.length, 73);
  assert.equal(new Set(DESTINATIONS.map((entry) => entry.id)).size, DESTINATIONS.length);
  assert.equal(new Set(GAMES.map((game) => game.id)).size, 7);
  for (const entry of DESTINATIONS) {
    assert.ok(GAMES.some((game) => game.id === entry.gameId), entry.id);
    assert.ok(entry.name && entry.description, entry.id);
    assert.equal(getDestination(entry.id), entry);
  }
  assert.equal(getDestination("unknown"), undefined);
});

test("eighteen playable scenes include the existing twelve and six new game worlds", () => {
  const playable = DESTINATIONS.filter((entry) => entry.playable);
  assert.equal(playable.length, 18);
  assert.deepEqual(playable.filter((entry) => entry.gameId === "ff9").map((entry) => entry.id).sort(), CITY_SCENES.map((entry) => entry.id).sort());
  assert.deepEqual(playable.filter((entry) => entry.gameId !== "ff9").map((entry) => entry.id).sort(), ["balamb", "bale", "luca", "midgar", "narshe", "zeal"]);
  assert.ok(playable.every((entry) => entry.sceneId === entry.id && !!entry.landmark));
  assert.ok(DESTINATIONS.filter((entry) => !entry.playable).every((entry) => entry.sceneId === undefined));
});

test("five-round expeditions favor five different games and never repeat a location", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const deck = createExpedition({ random: seeded(seed) });
    assert.equal(deck.length, 5);
    assert.equal(new Set(deck.map((entry) => entry.gameId)).size, 5);
    assert.equal(new Set(deck.map((entry) => entry.id)).size, 5);
    assert.ok(deck.every((entry) => entry.playable));
  }
});

test("long expeditions exhaust every built scene without admitting catalogue-only choices", () => {
  const deck = createExpedition({ rounds: 100, random: seeded(42) });
  assert.equal(deck.length, 18);
  assert.equal(new Set(deck.map((entry) => entry.id)).size, 18);
  assert.equal(new Set(deck.slice(0, 7).map((entry) => entry.gameId)).size, 7);
  assert.deepEqual(deck.map((entry) => entry.id).sort(), DESTINATIONS.filter((entry) => entry.playable).map((entry) => entry.id).sort());
});

test("game filters shorten the expedition to available worlds, without padding or leaking another game", () => {
  assert.equal(createExpedition({ gameId: "ff9", rounds: 5, random: seeded(7) }).length, 5);
  assert.equal(createExpedition({ gameId: "ff9", rounds: 99, random: seeded(7) }).length, 12);
  for (const game of GAMES) {
    const deck = createExpedition({ gameId: game.id, random: seeded(9) });
    assert.ok(deck.every((entry) => entry.gameId === game.id));
    assert.equal(deck.length, game.id === "ff9" ? 5 : 1);
  }
  assert.deepEqual(createExpedition({ gameId: "unknown" }), []);
});

test("seeded expeditions reproduce the same deck without mutating the catalogue", () => {
  const initial = DESTINATIONS.map((entry) => entry.id);
  const first = createExpedition({ rounds: 18, random: seeded(7) }).map((entry) => entry.id);
  assert.deepEqual(createExpedition({ rounds: 18, random: seeded(7) }).map((entry) => entry.id), first);
  assert.notDeepEqual(createExpedition({ rounds: 18, random: seeded(8) }).map((entry) => entry.id), first);
  assert.deepEqual(DESTINATIONS.map((entry) => entry.id), initial);
});

test("round bounds and invalid random generators cannot produce invalid cards", () => {
  assert.deepEqual(createExpedition({ rounds: -2 }), []);
  assert.deepEqual(createExpedition({ rounds: 0 }), []);
  assert.equal(createExpedition({ rounds: 2.9, random: seeded(4) }).length, 2);
  assert.equal(createExpedition({ rounds: NaN, random: seeded(4) }).length, 5);
  assert.equal(createExpedition({ rounds: Infinity, random: seeded(4) }).length, 5);
  for (const value of [NaN, -0.1, 1, Infinity]) {
    assert.throws(() => createExpedition({ random: () => value }), RangeError);
  }
});

test("search ignores accents, hyphens, case and spaces while preserving the game filter", () => {
  assert.deepEqual(searchDestinations(" CÓNDE–PETIE ").map((entry) => entry.id), ["conde-petie"]);
  assert.deepEqual(searchDestinations("blackmagevillage").map((entry) => entry.id), ["black-mage-village"]);
  assert.deepEqual(searchDestinations("MADAIN SARI", "ff9").map((entry) => entry.id), ["madain-sari"]);
  assert.deepEqual(searchDestinations("MADAIN SARI", "ff8"), []);
  assert.equal(searchDestinations("ff9").length, 12);
  assert.equal(searchDestinations("Legend of Dragoon").length, 13);
  assert.equal(searchDestinations("", "ff10").length, 7);
  assert.equal(searchDestinations(" ").length, 73);
  assert.deepEqual(searchDestinations("", "unknown"), []);
  assert.ok(searchDestinations("Kalm").some((entry) => !entry.playable));
});

test("a correct known playable answer scores 1000, and wrong or invalid answers score zero", () => {
  assert.equal(scoreGuess("alexandria", "alexandria"), 1000);
  assert.equal(scoreGuess("narshe", "narshe"), 1000);
  assert.equal(scoreGuess("alexandria", "lindblum"), 0);
  assert.equal(scoreGuess("narshe", "kalm"), 0);
  assert.equal(scoreGuess("unknown", "unknown"), 0);
  assert.equal(scoreGuess("", ""), 0);
  assert.equal(scoreGuess("kalm", "kalm"), 0);
});
