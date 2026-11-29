export type WalkRect = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

type Position = { x: number; z: number };
type Edge = { a: Position; b: Position };
const EPSILON = 1e-9;

function validRegion(rect: WalkRect): boolean {
  return [rect.minX, rect.maxX, rect.minZ, rect.maxZ].every(Number.isFinite)
    && rect.maxX > rect.minX && rect.maxZ > rect.minZ;
}

/** Keep only exposed edges of the union; shared room/corridor edges are not walls. */
function boundaryEdges(regions: readonly WalkRect[]): Edge[] {
  const edges: Edge[] = [];
  for (const rect of regions) {
    const sides = [
      { horizontal: true, fixed: rect.minZ, low: rect.minX, high: rect.maxX, lower: true },
      { horizontal: true, fixed: rect.maxZ, low: rect.minX, high: rect.maxX, lower: false },
      { horizontal: false, fixed: rect.minX, low: rect.minZ, high: rect.maxZ, lower: true },
      { horizontal: false, fixed: rect.maxX, low: rect.minZ, high: rect.maxZ, lower: false },
    ];
    for (const side of sides) {
      let uncovered = [[side.low, side.high]];
      for (const other of regions) {
        const outwardLow = side.horizontal ? other.minZ : other.minX;
        const outwardHigh = side.horizontal ? other.maxZ : other.maxX;
        const coversOutside = side.lower
          ? outwardLow < side.fixed && outwardHigh >= side.fixed
          : outwardLow <= side.fixed && outwardHigh > side.fixed;
        if (!coversOutside) continue;
        const low = side.horizontal ? other.minX : other.minZ;
        const high = side.horizontal ? other.maxX : other.maxZ;
        uncovered = uncovered.flatMap(([a, b]) => {
          if (high <= a || low >= b) return [[a, b]];
          const remaining: number[][] = [];
          if (low > a) remaining.push([a, Math.min(low, b)]);
          if (high < b) remaining.push([Math.max(high, a), b]);
          return remaining;
        });
      }
      for (const [a, b] of uncovered) {
        edges.push(side.horizontal
          ? { a: { x: a, z: side.fixed }, b: { x: b, z: side.fixed } }
          : { a: { x: side.fixed, z: a }, b: { x: side.fixed, z: b } });
      }
    }
  }
  return edges;
}

function squaredPointGap(point: Position, edge: Edge): number {
  const x = edge.b.x - edge.a.x;
  const z = edge.b.z - edge.a.z;
  const denominator = x * x + z * z;
  const t = denominator === 0 ? 0 : Math.max(0, Math.min(1,
    ((point.x - edge.a.x) * x + (point.z - edge.a.z) * z) / denominator));
  return (point.x - edge.a.x - x * t) ** 2 + (point.z - edge.a.z - z * t) ** 2;
}

function cross(a: Position, b: Position, c: Position): number {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

function squaredSegmentGap(first: Edge, second: Edge): number {
  // A proper crossing has zero separation. Collinear/end-point contact is
  // covered by the point-to-segment distances below.
  if (cross(first.a, first.b, second.a) * cross(first.a, first.b, second.b) < 0
    && cross(second.a, second.b, first.a) * cross(second.a, second.b, first.b) < 0) return 0;
  return Math.min(
    squaredPointGap(first.a, second), squaredPointGap(first.b, second),
    squaredPointGap(second.a, first), squaredPointGap(second.b, first),
  );
}

/** Exact interval coverage prevents even a point-sized traveler from crossing a narrow gap. */
function pathInsideUnion(start: Position, end: Position, regions: readonly WalkRect[]): boolean {
  const intervals: number[][] = [];
  for (const rect of regions) {
    let low = 0;
    let high = 1;
    for (const axis of ["x", "z"] as const) {
      const min = axis === "x" ? rect.minX : rect.minZ;
      const max = axis === "x" ? rect.maxX : rect.maxZ;
      const change = end[axis] - start[axis];
      if (change === 0) {
        if (start[axis] < min - EPSILON || start[axis] > max + EPSILON) high = -1;
      } else {
        const a = (min - start[axis]) / change;
        const b = (max - start[axis]) / change;
        low = Math.max(low, Math.min(a, b));
        high = Math.min(high, Math.max(a, b));
      }
    }
    if (low <= high + EPSILON) intervals.push([low, high]);
  }
  intervals.sort((a, b) => a[0] - b[0]);
  let covered = 0;
  for (const [low, high] of intervals) {
    if (low > covered + EPSILON) return false;
    covered = Math.max(covered, high);
    if (covered >= 1 - EPSILON) return true;
  }
  return false;
}

/** Move a circular footprint across a floor union, sliding along its exterior walls. */
export function moveWithinWalkable(
  position: Position,
  delta: Position,
  regions: WalkRect[],
  radius = .3,
): Position {
  let current = { ...position };
  if (![position.x, position.z, delta.x, delta.z].every(Number.isFinite)) return current;
  const floors = regions.filter(validRegion);
  if (!floors.length) return current;
  const footprint = Number.isFinite(radius) ? Math.max(0, radius) : .3;
  const boundary = boundaryEdges(floors);
  const minimumGap = Math.max(0, footprint - EPSILON) ** 2;
  const canMove = (start: Position, end: Position): boolean =>
    pathInsideUnion(start, end, floors)
    && (footprint === 0 || boundary.every(edge => squaredSegmentGap({ a: start, b: end }, edge) >= minimumGap));
  // Invalid spawns are kept in place rather than snapping through a wall.
  if (!canMove(current, current)) return current;

  const steps = Math.min(512, Math.max(1,
    Math.ceil(Math.hypot(delta.x, delta.z) / Math.max(.05, footprint * .5))));
  const step = { x: delta.x / steps, z: delta.z / steps };
  const slideAxis = (axis: "x" | "z", amount: number): void => {
    if (amount === 0) return;
    const end = { ...current, [axis]: current[axis] + amount };
    if (canMove(current, end)) { current = end; return; }
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i += 1) {
      const fraction = (low + high) / 2;
      const candidate = { ...current, [axis]: current[axis] + amount * fraction };
      if (canMove(current, candidate)) low = fraction;
      else high = fraction;
    }
    current = { ...current, [axis]: current[axis] + amount * low };
  };
  for (let i = 0; i < steps; i += 1) {
    const end = { x: current.x + step.x, z: current.z + step.z };
    if (canMove(current, end)) current = end;
    else { slideAxis("x", step.x); slideAxis("z", step.z); }
  }
  return current;
}

/** Three.js camera yaw: zero faces -Z; positive yaw turns toward -X; positive strafe moves right. */
export function movementVector(
  forward: number,
  strafe: number,
  yaw: number,
  speed: number,
  dt: number,
): Position {
  if (![forward, strafe, yaw, speed, dt].every(Number.isFinite)) return { x: 0, z: 0 };
  const inputLength = Math.max(1, Math.hypot(forward, strafe));
  const travel = Math.max(0, speed) * Math.max(0, dt) / inputLength;
  return {
    x: (-forward * Math.sin(yaw) + strafe * Math.cos(yaw)) * travel || 0,
    z: (-forward * Math.cos(yaw) - strafe * Math.sin(yaw)) * travel || 0,
  };
}
