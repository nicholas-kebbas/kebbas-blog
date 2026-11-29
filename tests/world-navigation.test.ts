import assert from "node:assert/strict";
import { test } from "node:test";
import {
  nearestRouteDistance,
  pointAtDistance,
  routeLength,
  stepAlongRoute,
  type Point,
} from "../src/lib/world-navigation.ts";

const corner: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 0.5, y: 0 },
  { x: 0.5, y: 1 },
];

function close(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} ≈ ${expected}`);
}

test("route length and position follow a polyline through its corner", () => {
  assert.equal(routeLength(corner), 1.5);
  assert.deepEqual(pointAtDistance(corner, 0.25), {
    x: 0.25, y: 0, tangentX: 1, tangentY: 0,
  });
  assert.deepEqual(pointAtDistance(corner, 0.5), {
    x: 0.5, y: 0, tangentX: 0, tangentY: 1,
  });
  assert.deepEqual(pointAtDistance(corner, 0.75), {
    x: 0.5, y: 0.25, tangentX: 0, tangentY: 1,
  });
});

test("positions clamp at both endpoints and return a unit diagonal tangent", () => {
  assert.deepEqual(pointAtDistance(corner, -10), {
    x: 0, y: 0, tangentX: 1, tangentY: 0,
  });
  assert.deepEqual(pointAtDistance(corner, 10), {
    x: 0.5, y: 1, tangentX: 0, tangentY: 1,
  });
  const diagonal = [{ x: 0, y: 0 }, { x: 0.3, y: 0.4 }];
  close(routeLength(diagonal), 0.5);
  const midpoint = pointAtDistance(diagonal, 0.25);
  close(midpoint.x, 0.15);
  close(midpoint.y, 0.2);
  close(midpoint.tangentX, 0.6);
  close(midpoint.tangentY, 0.8);
});

test("click projection finds the closest segment, rather than just a waypoint", () => {
  close(nearestRouteDistance(corner, { x: 0.2, y: 0.1 }), 0.2);
  close(nearestRouteDistance(corner, { x: 0.7, y: 0.6 }), 1.1);
  assert.equal(nearestRouteDistance(corner, { x: -1, y: -1 }), 0);
  assert.equal(nearestRouteDistance(corner, { x: 1, y: 2 }), 1.5);
  const diagonal = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
  close(nearestRouteDistance(diagonal, { x: 0, y: 1 }), Math.SQRT1_2);
});

test("equally close overlapping segments use the earliest route position", () => {
  const overlapping = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }];
  assert.equal(nearestRouteDistance(overlapping, { x: 0.25, y: 0.1 }), 0.25);
});

test("click projection accounts for the displayed image aspect ratio", () => {
  const diagonal = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
  // In a 2:1 image, the diagonal is (0,0) → (2,1) in visible coordinates.
  // A click at (0,1) projects one fifth of the way along it, not halfway.
  close(nearestRouteDistance(diagonal, { x: 0, y: 1 }, 2), Math.SQRT2 / 5);
  // Weighting also changes which segment is visually closest.
  close(nearestRouteDistance(corner, { x: 0.2, y: 0.4 }), 0.9);
  close(nearestRouteDistance(corner, { x: 0.2, y: 0.4 }, 2), 0.2);
});

test("duplicate points preserve travel and do not divide by zero", () => {
  const repeated = [corner[0], corner[0], corner[1], corner[1], corner[2], corner[2]];
  assert.equal(routeLength(repeated), routeLength(corner));
  for (const distance of [0, 0.25, 0.5, 0.75, 1.5, 10]) {
    assert.deepEqual(pointAtDistance(repeated, distance), pointAtDistance(corner, distance));
  }
  assert.equal(nearestRouteDistance(repeated, { x: 0.5, y: 0.5 }), 1);
});

test("empty and stationary routes return stable positions and no travel", () => {
  assert.equal(routeLength([]), 0);
  assert.deepEqual(pointAtDistance([], 4), { x: 0, y: 0, tangentX: 0, tangentY: 0 });
  assert.equal(nearestRouteDistance([], { x: 1, y: 1 }), 0);
  const point = { x: 0.4, y: 0.7 };
  for (const points of [[point], [point, point, point]]) {
    assert.equal(routeLength(points), 0);
    assert.deepEqual(pointAtDistance(points, 4), { ...point, tangentX: 0, tangentY: 0 });
    assert.equal(nearestRouteDistance(points, { x: 1, y: 1 }), 0);
  }
  assert.equal(stepAlongRoute(1, 3, 0.02, 1, 0), 0);
});

test("motion works in either direction and stops exactly on the target", () => {
  close(stepAlongRoute(0.5, 1, 0.02, 2, 1.5), 0.54);
  close(stepAlongRoute(0.5, 0, 0.02, 2, 1.5), 0.46);
  assert.equal(stepAlongRoute(0.5, 0.51, 0.05, 2, 1.5), 0.51);
  assert.equal(stepAlongRoute(0.5, 0.49, 0.05, 2, 1.5), 0.49);
  assert.equal(stepAlongRoute(0.5, 0.5, 0.05, 2, 1.5), 0.5);
});

test("motion clamps route bounds, negative time and speed, and long frames", () => {
  assert.equal(stepAlongRoute(-1, -2, 0.05, 1, 1.5), 0);
  assert.equal(stepAlongRoute(2, 3, 0.05, 1, 1.5), 1.5);
  assert.equal(stepAlongRoute(0.5, 1, -2, 1, 1.5), 0.5);
  assert.equal(stepAlongRoute(0.5, 1, 0.05, -1, 1.5), 0.5);
  close(stepAlongRoute(0.5, 1.5, 30, 2, 1.5), 0.6);
  assert.equal(stepAlongRoute(0.5, 1, NaN, 1, 1.5), 0.5);
  assert.equal(stepAlongRoute(0.5, 1, 0.05, Infinity, 1.5), 0.5);
});

test("equal elapsed time produces equal travel across normal frame rates", () => {
  function advance(frames: number): number {
    let distance = 0;
    for (let frame = 0; frame < frames; frame += 1) {
      distance = stepAlongRoute(distance, 1.5, 1 / frames, 0.8, 1.5);
    }
    return distance;
  }
  close(advance(30), 0.8);
  close(advance(60), 0.8);
  close(advance(144), 0.8);
});
