"use client";

import "@xyflow/react/dist/style.css";

import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from "react";
import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type EdgeTypes,
  type FitViewOptions,
  type NodeChange,
  type NodeTypes,
  type ReactFlowInstance
} from "@xyflow/react";
import { buildFlowGraph, type FlowNode } from "@/lib/graph/transforms";
import type { ClaimGraph } from "@/types/claimgraph";
import { ClaimEdge } from "@/components/graph/edges/ClaimEdge";
import { ClaimNode } from "@/components/graph/nodes/ClaimNode";
import { CounterclaimNode } from "@/components/graph/nodes/CounterclaimNode";
import { EvidenceNode } from "@/components/graph/nodes/EvidenceNode";
import { GapNode } from "@/components/graph/nodes/GapNode";
import { QuestionNode } from "@/components/graph/nodes/QuestionNode";

const nodeTypes = {
  question: QuestionNode,
  claim: ClaimNode,
  counterclaim: CounterclaimNode,
  evidence: EvidenceNode,
  gap: GapNode
} satisfies NodeTypes;

const edgeTypes = {
  claim: ClaimEdge
} satisfies EdgeTypes;

const NODE_CLICK_DISTANCE_PX = 8;
const NODE_DRAG_THRESHOLD_PX = 4;
const COMPACT_VIEW_QUERY = "(max-width: 640px)";
const CONSTRAINED_VIEW_QUERY = "(max-width: 1100px)";
const COMPACT_VIEW_NEIGHBOR_LIMIT = 2;
const COMPACT_VIEW_NEIGHBOR_DISTANCE = 560;
const DESKTOP_FOCUS_PADDING = 0.1;
const COMPACT_FOCUS_PADDING = 0.2;
const DESKTOP_FOCUS_MAX_ZOOM = 1.16;
const COMPACT_FOCUS_MAX_ZOOM = 1.04;
const WHOLE_MAP_PADDING = 0.04;
const WHOLE_MAP_MAX_ZOOM = 1;
/** Below this zoom card text stops being readable, so frame the focus instead. */
const WHOLE_MAP_MIN_ZOOM = 0.58;
const VIEW_SETTLE_MS = 60;
const VIEW_TRANSITION_MS = 320;
const SELECTION_EDGE_MARGIN = 16;
const FRAME_RETRY_LIMIT = 12;
const FRAME_RETRY_MS = 80;
const DIMMED_NODE_OPACITY = 0.72;
const DIMMED_EDGE_OPACITY = 0.28;

function getNodeCenter(node: FlowNode) {
  return {
    x: node.position.x + (node.width ?? 0) / 2,
    y: node.position.y + (node.height ?? 0) / 2
  };
}

function getFitZoom(
  nodes: FlowNode[],
  canvas: { width: number; height: number },
  padding: number
) {
  if (!nodes.length || !canvas.width || !canvas.height) {
    return 1;
  }

  const left = Math.min(...nodes.map((node) => node.position.x));
  const top = Math.min(...nodes.map((node) => node.position.y));
  const right = Math.max(...nodes.map((node) => node.position.x + (node.width ?? 0)));
  const bottom = Math.max(...nodes.map((node) => node.position.y + (node.height ?? 0)));
  const usable = 1 - padding * 2;

  return Math.min(
    (canvas.width * usable) / Math.max(1, right - left),
    (canvas.height * usable) / Math.max(1, bottom - top)
  );
}

function matchesMediaQuery(query: string) {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(query).matches
  );
}

function getNodeDistance(left: FlowNode, right: FlowNode) {
  const leftCenter = getNodeCenter(left);
  const rightCenter = getNodeCenter(right);

  return Math.hypot(leftCenter.x - rightCenter.x, leftCenter.y - rightCenter.y);
}

function sortNodesByDistance(nodes: FlowNode[], anchor: FlowNode) {
  const anchorCenter = getNodeCenter(anchor);

  return [...nodes].sort((left, right) => {
    const leftCenter = getNodeCenter(left);
    const rightCenter = getNodeCenter(right);
    const leftDistance = Math.hypot(leftCenter.x - anchorCenter.x, leftCenter.y - anchorCenter.y);
    const rightDistance = Math.hypot(rightCenter.x - anchorCenter.x, rightCenter.y - anchorCenter.y);

    return leftDistance - rightDistance;
  });
}

function chooseCompactViewportNodes(
  viewportNodes: FlowNode[],
  selectedNodeId: string | null,
  includeQuestion = false,
  includePeer = true
) {
  if (viewportNodes.length <= 2) {
    return viewportNodes;
  }

  const selectedNode =
    selectedNodeId ? viewportNodes.find((node) => node.id === selectedNodeId) ?? null : null;
  const anchorNode =
    selectedNode?.data.kind !== "question"
      ? selectedNode
      : viewportNodes.find((node) => node.data.kind === "claim" || node.data.kind === "counterclaim") ??
        viewportNodes.find((node) => node.data.kind === "gap") ??
        selectedNode ??
        viewportNodes[0];

  if (!anchorNode) {
    return viewportNodes;
  }

  const preferredPeers = sortNodesByDistance(
    viewportNodes.filter(
      (node) =>
        node.id !== anchorNode.id &&
        (node.data.kind === "claim" || node.data.kind === "counterclaim")
    ),
    anchorNode
  );
  const fallbackPeers = sortNodesByDistance(
    viewportNodes.filter(
      (node) =>
        node.id !== anchorNode.id &&
        node.data.kind !== "question" &&
        !preferredPeers.some((peer) => peer.id === node.id)
    ),
    anchorNode
  );
  const peerCandidate = preferredPeers[0] ?? fallbackPeers[0] ?? null;
  const peerNode =
    includePeer &&
    peerCandidate &&
    getNodeDistance(peerCandidate, anchorNode) <= COMPACT_VIEW_NEIGHBOR_DISTANCE
      ? peerCandidate
      : null;
  const questionNode = includeQuestion
    ? viewportNodes.find((node) => node.data.kind === "question") ?? null
    : null;
  const uniqueFitNodes = new Map<string, FlowNode>();

  for (const node of [anchorNode, peerNode, questionNode]) {
    if (node) {
      uniqueFitNodes.set(node.id, node);
    }
  }

  const fitNodes = [...uniqueFitNodes.values()];

  return fitNodes.length ? fitNodes : [anchorNode];
}

export interface ClaimGraphCanvasProps {
  graph: ClaimGraph;
  selectedNodeId: string | null;
  focusNodeIds: Set<string> | null;
  visibleNodeIds: Set<string> | null;
  viewportNodeIds: Set<string> | null;
  viewportKey?: string;
  focusClusterId?: string | null;
  selectionFitToken?: number;
  resetToken: number;
  fitPadding?: number;
  showMiniMap?: boolean;
  captureRef?: Ref<HTMLDivElement>;
  onNodeSelect: (nodeId: string) => void;
}

export function ClaimGraphCanvas({
  graph,
  selectedNodeId,
  focusNodeIds,
  visibleNodeIds,
  viewportNodeIds,
  viewportKey,
  focusClusterId,
  selectionFitToken = 0,
  resetToken,
  fitPadding = 0.18,
  showMiniMap = true,
  captureRef,
  onNodeSelect
}: ClaimGraphCanvasProps) {
  const [instance, setInstance] = useState<ReactFlowInstance<FlowNode> | null>(null);
  const [displayNodes, setDisplayNodes] = useState<FlowNode[]>([]);
  const [isCompactView, setIsCompactView] = useState(
    () => matchesMediaQuery(COMPACT_VIEW_QUERY)
  );
  const [isConstrainedView, setIsConstrainedView] = useState(
    () => matchesMediaQuery(CONSTRAINED_VIEW_QUERY)
  );
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const shellRef = useRef<HTMLDivElement | null>(null);
  const setShellRef = useCallback(
    (element: HTMLDivElement | null) => {
      shellRef.current = element;

      if (typeof captureRef === "function") {
        captureRef(element);
      } else if (captureRef) {
        (captureRef as { current: HTMLDivElement | null }).current = element;
      }
    },
    [captureRef]
  );

  useEffect(() => {
    const element = shellRef.current;

    if (!element) {
      return;
    }

    const measure = () => {
      const rect = element.getBoundingClientRect();
      const next = { width: Math.round(rect.width), height: Math.round(rect.height) };

      setCanvasSize((current) =>
        current.width === next.width && current.height === next.height ? current : next
      );
    };

    measure();

    if (typeof ResizeObserver !== "function") {
      return;
    }

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const handledSelectionFitTokenRef = useRef(0);
  const minimapNodeColor = (node: FlowNode) => {
    switch (node.data.kind) {
      case "claim":
        return "rgba(52, 211, 153, 0.92)";
      case "counterclaim":
        return "rgba(251, 113, 133, 0.92)";
      case "evidence":
        return "rgba(192, 132, 252, 0.92)";
      case "gap":
        return "rgba(96, 165, 250, 0.92)";
      default:
        return "rgba(148, 163, 184, 0.92)";
    }
  };

  const renderedGraph = useMemo(() => {
    const { nodes, edges } = buildFlowGraph(graph);
    const filteredNodes = nodes.filter(
      (node) => !visibleNodeIds || visibleNodeIds.has(node.id)
    );
    const visibleIds = new Set(filteredNodes.map((node) => node.id));

    const filteredEdges = edges.filter(
      (edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target)
    );

    const highlightedEdgeIds =
      focusNodeIds == null
        ? null
        : new Set(
            filteredEdges
              .filter((edge) => focusNodeIds.has(edge.source) && focusNodeIds.has(edge.target))
              .map((edge) => edge.id)
          );

    return {
      nodes: filteredNodes.map((node) => {
        const dimmed = focusNodeIds ? !focusNodeIds.has(node.id) : false;
        return {
          ...node,
          selected: node.id === selectedNodeId,
          zIndex: node.id === selectedNodeId ? 3 : dimmed ? 0 : 2,
          style: {
            ...node.style,
            opacity: dimmed ? DIMMED_NODE_OPACITY : 1,
            transition: "opacity 140ms ease"
          }
        };
      }),
      edges: filteredEdges.map((edge) => {
        const dimmed = focusNodeIds ? !highlightedEdgeIds?.has(edge.id) : false;
        const relatedToSelection = Boolean(
          selectedNodeId && (edge.source === selectedNodeId || edge.target === selectedNodeId)
        );
        const labelActive = hoveredEdgeId === edge.id;
        const edgeClasses = [
          "claim-flow-edge",
          highlightedEdgeIds?.has(edge.id) ? "claim-flow-edge--focused" : null,
          relatedToSelection ? "claim-flow-edge--related" : null,
          labelActive ? "claim-flow-edge--label-active" : null,
          dimmed ? "claim-flow-edge--dimmed" : null
        ].filter(Boolean).join(" ");

        return {
          ...edge,
          className: edgeClasses,
          style: {
            ...(edge.style ?? {}),
            opacity: dimmed ? DIMMED_EDGE_OPACITY : 1
          }
        } satisfies Edge;
      })
    };
  }, [focusNodeIds, graph, hoveredEdgeId, selectedNodeId, visibleNodeIds]);

  useEffect(() => {
    setDisplayNodes((currentNodes) => {
      const currentPositionsById = new Map(
        currentNodes.map((node) => [node.id, node.position])
      );

      return renderedGraph.nodes.map((node) => ({
        ...node,
        position: currentPositionsById.get(node.id) ?? node.position
      }));
    });
  }, [renderedGraph.nodes]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return;
    }

    const compactMediaQuery = window.matchMedia(COMPACT_VIEW_QUERY);
    const constrainedMediaQuery = window.matchMedia(CONSTRAINED_VIEW_QUERY);

    function updateViewportMode() {
      setIsCompactView(compactMediaQuery.matches);
      setIsConstrainedView(constrainedMediaQuery.matches);
    }

    updateViewportMode();
    compactMediaQuery.addEventListener("change", updateViewportMode);
    constrainedMediaQuery.addEventListener("change", updateViewportMode);

    return () => {
      compactMediaQuery.removeEventListener("change", updateViewportMode);
      constrainedMediaQuery.removeEventListener("change", updateViewportMode);
    };
  }, []);

  // --- Viewport policy -----------------------------------------------------
  // 1. The map is framed whenever the *view* changes: first load, a different
  //    focus or filter, Reset, or the canvas itself resizing (the inspector
  //    opening or closing). On wide screens the whole map is shown if it stays
  //    readable; otherwise the focused nodes are framed.
  // 2. Selecting a node never re-frames the map on wide screens. It only pans
  //    if the selected card would otherwise be off-canvas.
  const nodeIdsKey = useMemo(
    () => renderedGraph.nodes.map((node) => node.id).join("|"),
    [renderedGraph.nodes]
  );
  const viewportNodeIdsKey = useMemo(
    () => (viewportNodeIds ? [...viewportNodeIds].sort().join("|") : ""),
    [viewportNodeIds]
  );
  const focusNodeIdsKey = useMemo(
    () => (focusNodeIds ? [...focusNodeIds].sort().join("|") : ""),
    [focusNodeIds]
  );
  const latestRef = useRef({ displayNodes, viewportNodeIds, focusNodeIds, selectedNodeId });
  latestRef.current = { displayNodes, viewportNodeIds, focusNodeIds, selectedNodeId };

  useEffect(() => {
    if (!instance || !nodeIdsKey) {
      return;
    }

    let cancelled = false;
    let retryTimer: number | undefined;

    // fitView is a no-op until React Flow has measured the nodes, so retry
    // briefly instead of leaving a freshly loaded map at the origin.
    const frame = (options: FitViewOptions<FlowNode>, attempt = 0) => {
      void Promise.resolve(instance.fitView(options)).then((framed) => {
        if (framed || cancelled || attempt >= FRAME_RETRY_LIMIT) {
          return;
        }

        retryTimer = window.setTimeout(() => frame(options, attempt + 1), FRAME_RETRY_MS);
      });
    };

    const timer = window.setTimeout(() => {
      const latest = latestRef.current;
      const allNodes = latest.displayNodes;

      if (!allNodes.length) {
        return;
      }

      const subsetIds = latest.viewportNodeIds?.size
        ? latest.viewportNodeIds
        : focusClusterId && latest.focusNodeIds?.size
          ? latest.focusNodeIds
          : null;
      const subsetNodes = subsetIds
        ? allNodes.filter((node) => subsetIds.has(node.id))
        : [];

      if (isConstrainedView) {
        const compactNodes = subsetNodes.length
          ? chooseCompactViewportNodes(subsetNodes, latest.selectedNodeId, false, false)
          : [];
        const fitNodes = compactNodes.length >= 2 ? compactNodes : subsetNodes;

        frame({
          ...(fitNodes.length ? { nodes: fitNodes } : {}),
          padding: Math.max(fitPadding, isCompactView ? COMPACT_FOCUS_PADDING : DESKTOP_FOCUS_PADDING),
          maxZoom: isCompactView ? COMPACT_FOCUS_MAX_ZOOM : DESKTOP_FOCUS_MAX_ZOOM,
          duration: VIEW_TRANSITION_MS
        });
        return;
      }

      const wholeMapZoom = getFitZoom(allNodes, canvasSize, WHOLE_MAP_PADDING);
      const showWholeMap = !subsetNodes.length || wholeMapZoom >= WHOLE_MAP_MIN_ZOOM;

      frame({
        ...(showWholeMap ? {} : { nodes: subsetNodes }),
        padding: WHOLE_MAP_PADDING,
        maxZoom: WHOLE_MAP_MAX_ZOOM,
        duration: VIEW_TRANSITION_MS
      });
    }, VIEW_SETTLE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(retryTimer);
    };
  }, [
    canvasSize,
    fitPadding,
    focusClusterId,
    focusNodeIdsKey,
    instance,
    isCompactView,
    isConstrainedView,
    nodeIdsKey,
    resetToken,
    viewportKey,
    viewportNodeIdsKey
  ]);

  useEffect(() => {
    if (!instance || selectionFitToken <= handledSelectionFitTokenRef.current) {
      return;
    }

    handledSelectionFitTokenRef.current = selectionFitToken;

    // Wait for the inspector to take its space and the map to re-frame.
    const timer = window.setTimeout(() => {
      const latest = latestRef.current;
      const selectedNode = latest.displayNodes.find(
        (node) => node.id === latest.selectedNodeId
      );

      if (!selectedNode) {
        return;
      }

      if (isCompactView) {
        const neighbourIds = new Set<string>();

        for (const edge of renderedGraph.edges) {
          if (edge.source === selectedNode.id) {
            neighbourIds.add(edge.target);
          }

          if (edge.target === selectedNode.id) {
            neighbourIds.add(edge.source);
          }
        }

        const neighbours = sortNodesByDistance(
          latest.displayNodes.filter(
            (node) =>
              neighbourIds.has(node.id) &&
              getNodeDistance(node, selectedNode) <= COMPACT_VIEW_NEIGHBOR_DISTANCE
          ),
          selectedNode
        ).slice(0, COMPACT_VIEW_NEIGHBOR_LIMIT);

        instance.fitView({
          nodes: [selectedNode, ...neighbours],
          padding: Math.max(fitPadding, COMPACT_FOCUS_PADDING),
          maxZoom: COMPACT_FOCUS_MAX_ZOOM,
          duration: VIEW_TRANSITION_MS
        });
        return;
      }

      const viewport = instance.getViewport();
      const left = selectedNode.position.x * viewport.zoom + viewport.x;
      const top = selectedNode.position.y * viewport.zoom + viewport.y;
      const right = left + (selectedNode.width ?? 0) * viewport.zoom;
      const bottom = top + (selectedNode.height ?? 0) * viewport.zoom;
      const fullyVisible =
        left >= SELECTION_EDGE_MARGIN &&
        top >= SELECTION_EDGE_MARGIN &&
        right <= canvasSize.width - SELECTION_EDGE_MARGIN &&
        bottom <= canvasSize.height - SELECTION_EDGE_MARGIN;

      if (!fullyVisible) {
        const centre = getNodeCenter(selectedNode);
        instance.setCenter(centre.x, centre.y, {
          zoom: viewport.zoom,
          duration: VIEW_TRANSITION_MS
        });
      }
    }, VIEW_SETTLE_MS + VIEW_TRANSITION_MS + 80);

    return () => window.clearTimeout(timer);
  }, [
    canvasSize,
    fitPadding,
    instance,
    isCompactView,
    renderedGraph.edges,
    selectionFitToken
  ]);

  function onNodesChange(changes: NodeChange<FlowNode>[]) {
    setDisplayNodes((currentNodes) => applyNodeChanges(changes, currentNodes));
  }

  return (
    <div className="canvas-shell" ref={setShellRef} data-claimgraph-canvas="true">
      <ReactFlow
        nodes={displayNodes}
        edges={renderedGraph.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={setInstance}
        onNodesChange={onNodesChange}
        onNodeClick={(_event: unknown, node: { id: string }) => onNodeSelect(node.id)}
        onEdgeMouseEnter={(_event: unknown, edge: Edge) => setHoveredEdgeId(edge.id)}
        onEdgeMouseLeave={() => setHoveredEdgeId(null)}
        nodesConnectable={false}
        connectOnClick={false}
        nodeClickDistance={NODE_CLICK_DISTANCE_PX}
        nodeDragThreshold={NODE_DRAG_THRESHOLD_PX}
        ariaLabelConfig={{
          "controls.ariaLabel": "Map zoom and fit controls",
          "controls.zoomIn.ariaLabel": "Zoom argument map in",
          "controls.zoomOut.ariaLabel": "Zoom argument map out",
          "controls.fitView.ariaLabel": "Fit argument map to screen",
          "minimap.ariaLabel": "Argument map overview"
        }}
        minZoom={0.35}
        maxZoom={1.4}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.2}
          color="rgba(168, 179, 200, 0.24)"
        />
        <Controls position="bottom-left" aria-label="Map zoom and fit controls" />
        {showMiniMap ? (
          <MiniMap
            pannable
            zoomable
            nodeColor={minimapNodeColor}
            maskColor="rgba(4, 10, 22, 0.72)"
            style={{
              width: 188,
              height: 132
            }}
          />
        ) : null}
      </ReactFlow>
    </div>
  );
}
