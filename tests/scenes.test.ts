import assert from "node:assert/strict";
import { test } from "node:test";
import { CITY_SCENES, FUTURISTIC_SCENES, galleryImageLayersAt, galleryIndexForHash, getGalleryScenes, IMAGE_SCENES, imageLayersAt, LAST_PROCEDURAL_SCENE_INDEX, LAST_SCENE_INDEX, legacyGalleryRedirect, nearbyGalleryImageScenes, nearbyImageScenes, proceduralProgressAt, SCENES } from "../src/lib/scenes.ts";

test("the default gallery contains all twelve cities, and futuristic keeps fourteen distinct original stops", () => {
  assert.equal(getGalleryScenes(), CITY_SCENES);
  assert.equal(getGalleryScenes("cities"), CITY_SCENES);
  assert.equal(getGalleryScenes("futuristic"), FUTURISTIC_SCENES);
  assert.equal(CITY_SCENES.length, 12);
  assert.equal(FUTURISTIC_SCENES.length, 14);
  assert.equal(CITY_SCENES[0].id, "alexandria");
  assert.ok(CITY_SCENES.every(scene => scene.image));
  assert.ok(FUTURISTIC_SCENES.every(scene => !scene.image));
  assert.deepEqual([...CITY_SCENES, ...FUTURISTIC_SCENES].map(scene => scene.id).sort(), SCENES.map(scene => scene.id).sort());
});

test("native city anchors and the previous Alexandria alias resolve in the local city coordinate system", () => {
  assert.equal(galleryIndexForHash("#alexandria", CITY_SCENES), 0);
  assert.equal(galleryIndexForHash("#dunes", CITY_SCENES), 0);
  assert.equal(galleryIndexForHash("#top", CITY_SCENES), 0);
  assert.equal(galleryIndexForHash("#treno", CITY_SCENES), 4);
  assert.equal(galleryIndexForHash("#bran-bal", CITY_SCENES), 11);
  assert.equal(galleryIndexForHash("#aurora", CITY_SCENES), -1);
  assert.equal(galleryIndexForHash("#%broken", CITY_SCENES), -1);
});

test("legacy futuristic links move from the cities gallery to their exact new stop without redirecting again", () => {
  for (const scene of FUTURISTIC_SCENES.filter(scene => scene.id !== "top")) {
    assert.equal(legacyGalleryRedirect(`#${scene.id}`, "cities"), `/futuristic/#${scene.id}`);
    assert.equal(legacyGalleryRedirect(`#${scene.id}`, "futuristic"), null);
  }
  assert.equal(legacyGalleryRedirect("#%61urora", "cities"), "/futuristic/#aurora");
  assert.equal(legacyGalleryRedirect("#aurora"), null);
});

test("city, top, content, and unrecognized fragments stay on the current gallery", () => {
  for (const hash of [...CITY_SCENES.map(scene => `#${scene.id}`), "#top", "#dunes", "#main", "#unknown", "#%broken", ""]) {
    assert.equal(legacyGalleryRedirect(hash, "cities"), null, hash);
    assert.equal(legacyGalleryRedirect(hash, "futuristic"), null, hash);
  }
});

test("each futuristic stop retains its original shader palette despite the removed Alexandria position", () => {
  FUTURISTIC_SCENES.forEach((scene, index) => assert.equal(proceduralProgressAt(index), SCENES.indexOf(scene) / LAST_SCENE_INDEX));
  assert.equal(proceduralProgressAt(9.5), 10 / LAST_SCENE_INDEX);
  assert.equal(proceduralProgressAt(-1), 0);
  assert.equal(proceduralProgressAt(99), LAST_PROCEDURAL_SCENE_INDEX / LAST_SCENE_INDEX);
});

test("city image requests stay local and futuristic never requests city paintings", () => {
  assert.deepEqual(nearbyGalleryImageScenes(0, CITY_SCENES), [0, 1]);
  assert.deepEqual(nearbyGalleryImageScenes(4, CITY_SCENES), [3, 4, 5]);
  assert.deepEqual(nearbyGalleryImageScenes(11, CITY_SCENES), [10, 11]);
  for (let position = 0; position < 14; position += .1) {
    assert.deepEqual(nearbyGalleryImageScenes(position, FUTURISTIC_SCENES), []);
    assert.ok(nearbyGalleryImageScenes(position, CITY_SCENES).length <= 3);
  }
});

test("the city gallery stays opaque through dissolves, skipped stops, and final boundaries", () => {
  assert.deepEqual([...galleryImageLayersAt(0, new Set([0]), CITY_SCENES)], [[0, 1]]);
  const layers = galleryImageLayersAt(.5, new Set([0, 1]), CITY_SCENES);
  assert.equal(layers.get(0), 1);
  assert.ok(Math.abs(layers.get(1)! - .5) < .000001);
  assert.deepEqual([...galleryImageLayersAt(8, new Set([0]), CITY_SCENES, 0)], [[0, 1]]);
  assert.deepEqual([...galleryImageLayersAt(11, new Set([11]), CITY_SCENES)], [[11, 1]]);
  assert.equal(galleryImageLayersAt(0, new Set([0]), FUTURISTIC_SCENES).size, 0);
});

test("the original scene positions and native city anchors stay stable", () => {
  assert.equal(SCENES.length, 26);
  assert.equal(new Set(SCENES.map((scene) => scene.id)).size, 26);
  assert.equal(SCENES[10].id, "alexandria");
  assert.equal(SCENES[14].id, "zenith");
  assert.equal(LAST_PROCEDURAL_SCENE_INDEX, 14);
  assert.equal(SCENES[LAST_SCENE_INDEX].id, "bran-bal");
  assert.equal(IMAGE_SCENES.length, 12);
});

test("the opening downloads no paintings, while a distant destination loads only its neighborhood", () => {
  assert.deepEqual(nearbyImageScenes(0), []);
  assert.deepEqual(nearbyImageScenes(10), [10]);
  assert.deepEqual(nearbyImageScenes(18), [17, 18, 19]);
  assert.deepEqual(nearbyImageScenes(25), [24, 25]);
  for (let position = 0; position <= LAST_SCENE_INDEX; position += .1) {
    assert.ok(nearbyImageScenes(position).length <= 3);
  }
});

test("neighboring paintings dissolve over an opaque outgoing image, without revealing WebGL", () => {
  const layers = imageLayersAt(17.5, new Set([16, 17, 18, 19]));
  assert.equal(layers.size, 2);
  assert.equal(layers.get(17), 1);
  assert.ok(Math.abs(layers.get(18)! - .5) < .000001);
  assert.equal(layers.has(16), false);
  assert.equal(layers.has(19), false);
});

test("slow destination images retain a decoded painting during a fast jump", () => {
  assert.deepEqual([...imageLayersAt(17.5, new Set([17]))], [[17, 1]]);
  assert.deepEqual([...imageLayersAt(17.5, new Set([18]))], [[18, 1]]);
  assert.deepEqual([...imageLayersAt(25, new Set([10]), 10)], [[10, 1]]);
  assert.equal(imageLayersAt(25, new Set()).size, 0);
});

test("Alexandria still dissolves independently into the surrounding procedural scenes", () => {
  const ready = new Set([10, 15]);
  assert.equal(imageLayersAt(9, ready).size, 0);
  assert.ok(Math.abs(imageLayersAt(9.5, ready).get(10)! - .5) < .000001);
  assert.equal(imageLayersAt(10, ready).get(10), 1);
  assert.ok(Math.abs(imageLayersAt(10.5, ready).get(10)! - .5) < .000001);
  assert.equal(imageLayersAt(11, ready).size, 0);
});

test("quantized reduced-motion positions show one complete still painting, including the final stop", () => {
  const ready = new Set(IMAGE_SCENES.map((scene) => scene.index));
  for (const scene of IMAGE_SCENES) {
    assert.deepEqual([...imageLayersAt(scene.index, ready)], [[scene.index, 1]]);
  }
});
