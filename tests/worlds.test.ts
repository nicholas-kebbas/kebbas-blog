import assert from "node:assert/strict";
import { test } from "node:test";
import { SCENES } from "../src/lib/scenes.ts";
import { WORLD_ROUTES } from "../src/lib/worlds.ts";
import {
  nearestRouteDistance,
  pointAtDistance,
  routeLength,
} from "../src/lib/world-navigation.ts";

test("every gallery scene has exactly one explorable world", () => {
  assert.deepEqual(
    Object.keys(WORLD_ROUTES).sort(),
    SCENES.map((scene) => scene.id).sort(),
  );
});

test("world routes contain finite image coordinates and a nonzero walk", () => {
  for (const [id, route] of Object.entries(WORLD_ROUTES)) {
    assert.ok(route.points.length >= 2, `${id}: needs two points`);
    const distinct = new Set(route.points.map(({ x, y }) => `${x},${y}`));
    assert.ok(distinct.size >= 2, `${id}: needs distinct points`);
    for (const point of route.points) {
      for (const coordinate of [point.x, point.y]) {
        assert.ok(Number.isFinite(coordinate), `${id}: coordinate must be finite`);
        assert.ok(coordinate >= 0 && coordinate <= 1, `${id}: coordinate outside image`);
      }
    }
    const length = routeLength(route.points);
    assert.ok(Number.isFinite(length) && length > 0, `${id}: needs a finite, nonzero route`);
  }
});

test("every world has three discoveries with reachable beacons inside the image", () => {
  for (const [id, route] of Object.entries(WORLD_ROUTES)) {
    assert.equal(route.discoveries.length, 3, `${id}: needs three discoveries`);
    for (const discovery of route.discoveries) {
      assert.ok(discovery.trim().length > 0, `${id}: discovery cannot be empty`);
    }

    const length = routeLength(route.points);
    for (const fraction of [.26, .58, .90]) {
      const distance = fraction * length;
      const beacon = pointAtDistance(route.points, distance);
      assert.ok(Number.isFinite(beacon.x) && Number.isFinite(beacon.y), `${id}: beacon must be finite`);
      assert.ok(beacon.x >= 0 && beacon.x <= 1 && beacon.y >= 0 && beacon.y <= 1, `${id}: beacon outside image`);
      for (const aspectRatio of [1, 1672 / 941]) {
        assert.ok(
          Math.abs(nearestRouteDistance(route.points, beacon, aspectRatio) - distance) < 1e-10,
          `${id}: beacon at ${fraction} must project back to its route location`,
        );
      }
    }
  }
});
