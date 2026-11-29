export interface PathPoint {
  x: number;
  y: number;
}

export type EdgeRoute =
  | { kind: "straight" }
  /** Horizontal first, then vertical: an evidence card reaching its parent's rail. */
  | { kind: "elbow"; first: "horizontal" | "vertical" }
  /** Vertical, horizontal along a shared lane, then vertical again. */
  | { kind: "lane"; anchor: "source" | "target"; offset: number };

const CORNER_RADIUS = 10;

function dedupe(points: PathPoint[]) {
  return points.filter(
    (point, index) =>
      index === 0 ||
      point.x !== points[index - 1].x ||
      point.y !== points[index - 1].y
  );
}

/**
 * Builds an SVG path through axis-aligned waypoints with rounded corners.
 * Corners shrink to fit short segments so the path never overshoots a point.
 */
export function buildRoundedPath(waypoints: PathPoint[], radius = CORNER_RADIUS) {
  const points = dedupe(waypoints);

  if (points.length < 2) {
    return "";
  }

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1];
    const corner = points[index];
    const next = points[index + 1];
    const inLength = Math.hypot(corner.x - previous.x, corner.y - previous.y);
    const outLength = Math.hypot(next.x - corner.x, next.y - corner.y);
    const cut = Math.min(radius, inLength / 2, outLength / 2);

    if (cut <= 0) {
      path += ` L ${corner.x} ${corner.y}`;
      continue;
    }

    const entry = {
      x: corner.x - ((corner.x - previous.x) / inLength) * cut,
      y: corner.y - ((corner.y - previous.y) / inLength) * cut
    };
    const exit = {
      x: corner.x + ((next.x - corner.x) / outLength) * cut,
      y: corner.y + ((next.y - corner.y) / outLength) * cut
    };

    path += ` L ${entry.x} ${entry.y} Q ${corner.x} ${corner.y} ${exit.x} ${exit.y}`;
  }

  const last = points[points.length - 1];
  return `${path} L ${last.x} ${last.y}`;
}

export function getRouteWaypoints(
  route: EdgeRoute,
  source: PathPoint,
  target: PathPoint
): PathPoint[] {
  switch (route.kind) {
    case "straight":
      return [source, target];
    case "elbow":
      return route.first === "horizontal"
        ? [source, { x: target.x, y: source.y }, target]
        : [source, { x: source.x, y: target.y }, target];
    case "lane": {
      const laneY = (route.anchor === "source" ? source.y : target.y) + route.offset;
      return [source, { x: source.x, y: laneY }, { x: target.x, y: laneY }, target];
    }
  }
}

/** Midpoint of the longest segment: a stable place for an edge label. */
export function getRouteLabelPoint(waypoints: PathPoint[]): PathPoint {
  const points = dedupe(waypoints);
  let best = { x: points[0]?.x ?? 0, y: points[0]?.y ?? 0 };
  let bestLength = -1;

  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const length = Math.hypot(to.x - from.x, to.y - from.y);

    if (length > bestLength) {
      bestLength = length;
      best = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    }
  }

  return best;
}
