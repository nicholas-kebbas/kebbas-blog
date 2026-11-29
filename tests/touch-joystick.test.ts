import assert from "node:assert/strict";
import { test } from "node:test";
import { joystickInput } from "../src/lib/touch-joystick.ts";

const neutral = { x: 0, y: 0, knobX: 0, knobY: 0 };
function close(actual: number, expected: number, tolerance = 1e-10): void {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≈ ${expected}`);
}

test("center and radial dead zone stop motion while the knob follows the thumb", () => {
  assert.deepEqual(joystickInput(0, 0, 100), neutral);
  for (const [x, y] of [[6, 8], [-6, -8], [14, 0]]) {
    const input = joystickInput(x, y, 100);
    assert.equal(input.x, 0); assert.equal(input.y, 0);
    close(input.knobX, x); close(input.knobY, y);
  }
});

test("leaving the dead zone starts gently and preserves partial walking speed", () => {
  const nearEdge = joystickInput(14.0001, 0, 100);
  assert.ok(nearEdge.x > 0 && nearEdge.x < .000002);
  const halfway = joystickInput(57, 0, 100);
  close(halfway.x, .5); close(halfway.y, 0);
  close(halfway.knobX, 57);
  close(joystickInput(100, 0, 100).x, 1);
});

test("diagonal directions retain analog magnitude without a diagonal speed boost", () => {
  const input = joystickInput(30, -40, 100);
  close(Math.hypot(input.x, input.y), (.5 - .14) / .86);
  close(input.x / -input.y, 3 / 4);
  close(input.knobX, 30); close(input.knobY, -40);
});

test("outside drags clamp movement and knob to the circular rim in every quadrant", () => {
  for (const [x, y] of [[300, 400], [-300, 400], [300, -400], [-300, -400]]) {
    const input = joystickInput(x, y, 100);
    close(Math.hypot(input.x, input.y), 1);
    close(Math.hypot(input.knobX, input.knobY), 100);
    close(input.x, x / 500); close(input.y, y / 500);
    close(input.knobX, x / 5); close(input.knobY, y / 5);
  }
});

test("custom zero dead zone allows fine motion immediately", () => {
  const input = joystickInput(-5, 0, 50, 0);
  close(input.x, -.1); assert.equal(input.y, 0);
  close(input.knobX, -5);
});

test("invalid coordinates, radii, and dead zones are safely neutral", () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.deepEqual(joystickInput(value, 1, 50), neutral);
    assert.deepEqual(joystickInput(1, value, 50), neutral);
    assert.deepEqual(joystickInput(1, 1, value), neutral);
    assert.deepEqual(joystickInput(1, 1, 50, value), neutral);
  }
  for (const radius of [0, -1]) assert.deepEqual(joystickInput(20, 20, radius), neutral);
  for (const deadZone of [-.1, 1, 2]) assert.deepEqual(joystickInput(20, 20, 50, deadZone), neutral);
});

test("extreme finite drags still produce finite bounded output", () => {
  const input = joystickInput(Number.MAX_VALUE, -Number.MAX_VALUE, 50);
  close(Math.hypot(input.x, input.y), 1);
  close(Math.hypot(input.knobX, input.knobY), 50);
  close(input.x, Math.SQRT1_2); close(input.y, -Math.SQRT1_2);
});
