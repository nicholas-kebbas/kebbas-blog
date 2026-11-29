/** Coordinates and travel distances are measured in the background image's unit square. */
export interface Point {
  x: number;
  y: number;
}

export interface RoutePosition extends Point {
  tangentX: number;
  tangentY: number;
}

interface Segment {
  start: Point;
  dx: number;
  dy: number;
  length: number;
}

function segments(points: readonly Point[]): Segment[] {
  const result: Segment[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const start = points[i - 1];
    const dx = points[i].x - start.x;
    const dy = points[i].y - start.y;
    const length = Math.hypot(dx, dy);
    if (length > 0) result.push({ start, dx, dy, length });
  }
  return result;
}

function clampDistance(distance: number, length: number): number {
  return Number.isNaN(distance) ? 0 : Math.min(length, Math.max(0, distance));
}

export function routeLength(points: readonly Point[]): number {
  return segments(points).reduce((total, segment) => total + segment.length, 0);
}

/** Exact corners use the outgoing segment's unit tangent; stationary routes have no tangent. */
export function pointAtDistance(
  points: readonly Point[],
  distance: number,
): RoutePosition {
  const route = segments(points);
  if (!route.length) {
    const point = points[0] ?? { x: 0, y: 0 };
    return { x: point.x, y: point.y, tangentX: 0, tangentY: 0 };
  }

  const length = route.reduce((total, segment) => total + segment.length, 0);
  let remaining = clampDistance(distance, length);
  for (let i = 0; i < route.length; i += 1) {
    const segment = route[i];
    if (remaining < segment.length || i === route.length - 1) {
      const ratio = Math.min(1, remaining / segment.length);
      return {
        x: segment.start.x + segment.dx * ratio,
        y: segment.start.y + segment.dy * ratio,
        tangentX: segment.dx / segment.length,
        tangentY: segment.dy / segment.length,
      };
    }
    remaining -= segment.length;
  }

  // The final segment always returns above.
  return { ...points[0], tangentX: 0, tangentY: 0 };
}

/**
 * Project a click using the displayed image's width/height ratio, while keeping
 * the returned travel distance in normalized route units. Ties use the earliest position.
 */
export function nearestRouteDistance(
  points: readonly Point[],
  target: Point,
  aspectRatio = 1,
): number {
  const aspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;
  let offset = 0;
  let nearestDistance = 0;
  let nearestSquaredGap = Infinity;

  for (const segment of segments(points)) {
    const displayDx = segment.dx * aspect;
    const targetDx = (target.x - segment.start.x) * aspect;
    const projection =
      (targetDx * displayDx +
        (target.y - segment.start.y) * segment.dy) /
      (displayDx * displayDx + segment.dy * segment.dy);
    const ratio = Math.min(1, Math.max(0, projection));
    const x = segment.start.x + segment.dx * ratio;
    const y = segment.start.y + segment.dy * ratio;
    const squaredGap = ((target.x - x) * aspect) ** 2 + (target.y - y) ** 2;
    if (squaredGap < nearestSquaredGap) {
      nearestSquaredGap = squaredGap;
      nearestDistance = offset + segment.length * ratio;
    }
    offset += segment.length;
  }
  return nearestDistance;
}

/** Move toward a target without overshooting it or jumping after a suspended browser frame. */
export function stepAlongRoute(
  distance: number,
  target: number,
  deltaSeconds: number,
  speed: number,
  length: number,
): number {
  const routeSize = Number.isFinite(length) ? Math.max(0, length) : 0;
  const current = clampDistance(distance, routeSize);
  const destination = clampDistance(target, routeSize);
  const elapsed = Number.isFinite(deltaSeconds)
    ? Math.min(0.05, Math.max(0, deltaSeconds))
    : 0;
  const velocity = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  const step = Math.min(Math.abs(destination - current), elapsed * velocity);
  return current + Math.sign(destination - current) * step;
}
