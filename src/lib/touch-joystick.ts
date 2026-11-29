export type JoystickInput = { x: number; y: number; knobX: number; knobY: number };

/** Radial analog input; screen coordinates are positive right/down. */
export function joystickInput(
  deltaX: number,
  deltaY: number,
  radius: number,
  deadZone = .14,
): JoystickInput {
  const neutral = { x: 0, y: 0, knobX: 0, knobY: 0 };
  if (![deltaX, deltaY, radius, deadZone].every(Number.isFinite)
    || radius <= 0 || deadZone < 0 || deadZone >= 1) return neutral;

  const largest = Math.max(Math.abs(deltaX), Math.abs(deltaY));
  if (largest === 0) return neutral;
  // Normalize before measuring, so even very large finite deltas stay bounded.
  const normalizedX = deltaX / largest;
  const normalizedY = deltaY / largest;
  const length = Math.hypot(normalizedX, normalizedY);
  const directionX = normalizedX / length;
  const directionY = normalizedY / length;
  const deflection = Math.min(1, (largest / radius) * length);
  const strength = Math.max(0, (deflection - deadZone) / (1 - deadZone));
  const knobDistance = Math.min(radius, largest * length);
  return {
    x: directionX * strength || 0,
    y: directionY * strength || 0,
    knobX: directionX * knobDistance || 0,
    knobY: directionY * knobDistance || 0,
  };
}
