import assert from "node:assert/strict";
import { test } from "node:test";
import { moveWithinWalkable, movementVector, type WalkRect } from "../src/lib/first-person-navigation.ts";

const room: WalkRect = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
function close(actual: number, expected: number, tolerance = 1e-5): void {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≈ ${expected}`);
}

test("forward and strafe use Three.js yaw conventions", () => {
  const forward = movementVector(1, 0, 0, 4, .25);
  close(forward.x, 0); close(forward.z, -1);
  const right = movementVector(0, 1, 0, 4, .25);
  close(right.x, 1); close(right.z, 0);
  const turned = movementVector(1, 0, Math.PI / 2, 4, .25);
  close(turned.x, -1); close(turned.z, 0);
  const turnedRight = movementVector(0, 1, Math.PI / 2, 4, .25);
  close(turnedRight.x, 0); close(turnedRight.z, -1);
});

test("diagonal walking has the same speed while analog inputs retain their magnitude", () => {
  const diagonal = movementVector(1, 1, .7, 5, .2);
  close(Math.hypot(diagonal.x, diagonal.z), 1);
  const analog = movementVector(.5, 0, 0, 5, .2);
  close(Math.hypot(analog.x, analog.z), .5);
  assert.deepEqual(movementVector(0, 0, 0, 5, .2), { x: 0, z: 0 });
  close(movementVector(-1, 0, 0, 5, .2).z, 1);
});

test("movement rejects invalid or backward time and preserves elapsed-time scaling", () => {
  assert.deepEqual(movementVector(1, 0, 0, 4, -1), { x: 0, z: 0 });
  assert.deepEqual(movementVector(1, 0, NaN, 4, .2), { x: 0, z: 0 });
  assert.deepEqual(movementVector(1, 0, 0, -1, .2), { x: 0, z: 0 });
  close(movementVector(1, 0, 0, 4, 1 / 30).z * 30, movementVector(1, 0, 0, 4, 1 / 60).z * 60);
});

test("open-floor motion preserves its requested destination without mutating inputs", () => {
  const position = { x: 0, z: 0 };
  const delta = { x: 2, z: -1 };
  const result = moveWithinWalkable(position, delta, [room]);
  close(result.x, 2); close(result.z, -1);
  assert.deepEqual(position, { x: 0, z: 0 });
  assert.deepEqual(delta, { x: 2, z: -1 });
});

test("the default circular footprint stops at outer walls and slides along them", () => {
  const result = moveWithinWalkable({ x: 4, z: 0 }, { x: 3, z: 2 }, [room]);
  close(result.x, 4.7); close(result.z, 2);
  const corner = moveWithinWalkable({ x: 4, z: 4 }, { x: 3, z: 3 }, [room]);
  close(corner.x, 4.7); close(corner.z, 4.7);
});

test("overlapping and exactly adjoining courtyard/corridor transitions have no phantom walls", () => {
  const courtyard: WalkRect = { minX: -3, maxX: 3, minZ: -3, maxZ: 0 };
  for (const minZ of [-1, 0]) {
    const corridor = { minX: -.8, maxX: .8, minZ, maxZ: 4 };
    const result = moveWithinWalkable({ x: 0, z: -1 }, { x: 0, z: 4 }, [courtyard, corridor]);
    close(result.x, 0); close(result.z, 3);
  }
});

test("a footprint cannot squeeze through a corridor narrower than its diameter", () => {
  const floors = [
    { minX: -2, maxX: 2, minZ: -3, maxZ: 0 },
    { minX: -.2, maxX: .2, minZ: -.1, maxZ: 3 },
  ];
  const result = moveWithinWalkable({ x: 0, z: -1 }, { x: 0, z: 3 }, floors);
  assert.ok(result.z < 0);
  // The circle can approach a concave opening until it touches the two corners.
  close(result.z, -Math.sqrt(.3 ** 2 - .2 ** 2));
});

test("large moves cannot tunnel across an unwalkable gap into another floor", () => {
  const islands = [
    { minX: -2, maxX: 0, minZ: -2, maxZ: 2 },
    { minX: .001, maxX: 8, minZ: -2, maxZ: 2 },
  ];
  const result = moveWithinWalkable({ x: -1, z: 0 }, { x: 7, z: 0 }, islands);
  close(result.x, -.3);
  const point = moveWithinWalkable({ x: -1, z: 0 }, { x: 7, z: 0 }, islands, 0);
  close(point.x, 0);
});

test("a diagonal cannot cut across a missing concave floor corner", () => {
  const elbow = [
    { minX: -3, maxX: 1, minZ: -1, maxZ: 1 },
    { minX: -1, maxX: 1, minZ: -1, maxZ: 4 },
  ];
  const result = moveWithinWalkable({ x: -2, z: 0 }, { x: 1, z: 3 }, elbow);
  assert.ok(result.x >= -1.3 && result.x <= -1 + 1e-5);
  assert.ok(result.z <= .71, "cannot end in the unwalkable upper-left corner");
});

test("empty, invalid and out-of-bounds spawn inputs remain stable", () => {
  const start = { x: 0, z: 0 };
  assert.deepEqual(moveWithinWalkable(start, { x: 1, z: 1 }, []), start);
  assert.deepEqual(moveWithinWalkable(start, { x: 1, z: 1 }, [{ ...room, maxX: NaN }]), start);
  assert.deepEqual(moveWithinWalkable(start, { x: Infinity, z: 1 }, [room]), start);
  assert.deepEqual(moveWithinWalkable({ x: 9, z: 9 }, { x: -8, z: -8 }, [room]), { x: 9, z: 9 });
});
