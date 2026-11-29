import { BaseEdge, type Edge, type EdgeProps } from "@xyflow/react";
import {
  buildRoundedPath,
  getRouteLabelPoint,
  getRouteWaypoints,
  type EdgeRoute
} from "@/lib/graph/edge-path";
import type { LayoutEdgeData } from "@/lib/graph/layout";

const FALLBACK_ROUTE: EdgeRoute = { kind: "elbow", first: "vertical" };

/**
 * Draws an edge along the route the layout chose for it, so lines follow
 * shared lanes instead of each picking its own path across the map.
 */
export function ClaimEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  label,
  labelStyle,
  labelBgStyle,
  markerEnd,
  style,
  interactionWidth
}: EdgeProps<Edge<LayoutEdgeData>>) {
  const waypoints = getRouteWaypoints(
    data?.route ?? FALLBACK_ROUTE,
    { x: sourceX, y: sourceY },
    { x: targetX, y: targetY }
  );
  const labelPoint = getRouteLabelPoint(waypoints);

  return (
    <BaseEdge
      id={id}
      path={buildRoundedPath(waypoints)}
      label={label}
      labelX={labelPoint.x}
      labelY={labelPoint.y}
      labelStyle={labelStyle}
      labelBgStyle={labelBgStyle}
      labelBgPadding={[6, 3]}
      labelBgBorderRadius={6}
      markerEnd={markerEnd}
      style={style}
      interactionWidth={interactionWidth}
    />
  );
}
