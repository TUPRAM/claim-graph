import { describe, expect, it } from "vitest";
import { buildStarterDataset, DEFAULT_DEMO_QUESTION } from "@/lib/demo/graph-template";
import {
  buildRoundedPath,
  getRouteLabelPoint,
  getRouteWaypoints
} from "@/lib/graph/edge-path";
import { buildFlowGraph, type FlowNode } from "@/lib/graph/transforms";
import type { ClaimGraph } from "@/types/claimgraph";

function box(node: FlowNode) {
  return {
    left: node.position.x,
    top: node.position.y,
    right: node.position.x + (node.width ?? 0),
    bottom: node.position.y + (node.height ?? 0),
    centreX: node.position.x + (node.width ?? 0) / 2,
    centreY: node.position.y + (node.height ?? 0) / 2
  };
}

function overlaps(left: FlowNode, right: FlowNode) {
  const a = box(left);
  const b = box(right);
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function demoFlow() {
  const { graph } = buildStarterDataset(DEFAULT_DEMO_QUESTION);
  return { graph, ...buildFlowGraph(graph) };
}

function byKind(nodes: FlowNode[], kind: FlowNode["data"]["kind"]) {
  return nodes.filter((node) => node.data.kind === kind);
}

describe("argument map layout", () => {
  it("reads top to bottom: question, then positions, then evidence", () => {
    const { nodes } = demoFlow();
    const question = box(byKind(nodes, "question")[0]);
    const positions = [...byKind(nodes, "claim"), ...byKind(nodes, "counterclaim")].map(box);
    const evidence = byKind(nodes, "evidence").map(box);

    expect(positions.length).toBeGreaterThan(0);
    expect(evidence.length).toBeGreaterThan(0);

    for (const position of positions) {
      expect(position.top).toBeGreaterThan(question.bottom);
    }

    const lowestPosition = Math.max(...positions.map((position) => position.bottom));

    for (const item of evidence) {
      expect(item.top).toBeGreaterThan(lowestPosition);
    }
  });

  it("keeps claims left of the question's centre and counterclaims right of it", () => {
    const { nodes } = demoFlow();
    const centre = box(byKind(nodes, "question")[0]).centreX;

    for (const claim of byKind(nodes, "claim")) {
      expect(box(claim).right).toBeLessThan(centre);
    }

    for (const counterclaim of byKind(nodes, "counterclaim")) {
      expect(box(counterclaim).left).toBeGreaterThan(centre);
    }
  });

  it("puts all positions on one row so opposing cards face each other", () => {
    const { nodes } = demoFlow();
    const tops = new Set(
      [...byKind(nodes, "claim"), ...byKind(nodes, "counterclaim")].map((node) => node.position.y)
    );

    expect(tops.size).toBe(1);
  });

  it("places the strongest conflict either side of the centre and draws it as one straight line", () => {
    const { graph, nodes, edges } = demoFlow();
    const kindById = new Map(graph.nodes.map((node) => [node.id, node.kind]));
    const conflicts = graph.edges
      .filter(
        (edge) =>
          edge.relation === "refutes" &&
          kindById.get(edge.from) === "counterclaim" &&
          kindById.get(edge.to) === "claim"
      )
      .sort((left, right) => right.strength - left.strength);
    const strongest = conflicts[0];
    const centre = box(byKind(nodes, "question")[0]).centreX;
    const innermostClaim = byKind(nodes, "claim").sort(
      (left, right) => box(right).right - box(left).right
    )[0];
    const innermostCounter = byKind(nodes, "counterclaim").sort(
      (left, right) => box(left).left - box(right).left
    )[0];

    expect(strongest).toBeDefined();
    expect(innermostClaim.id).toBe(strongest.to);
    expect(innermostCounter.id).toBe(strongest.from);
    expect(centre - box(innermostClaim).right).toBeCloseTo(box(innermostCounter).left - centre);

    const flowEdge = edges.find((edge) => edge.id === strongest.id);

    expect(flowEdge?.data).toMatchObject({ role: "conflict", route: { kind: "straight" } });
    expect(flowEdge?.sourceHandle).toBe("left-source");
    expect(flowEdge?.targetHandle).toBe("right-target");
  });

  it("stacks each evidence card under the position it backs", () => {
    const { graph, nodes, edges } = demoFlow();
    const nodeById = new Map(nodes.map((node) => [node.id, node]));
    const kindById = new Map(graph.nodes.map((node) => [node.id, node.kind]));

    for (const edge of graph.edges) {
      if (kindById.get(edge.from) !== "evidence") {
        continue;
      }

      const evidence = box(nodeById.get(edge.from)!);
      const parent = box(nodeById.get(edge.to)!);

      expect(evidence.left).toBeGreaterThan(parent.left);
      expect(evidence.right).toBeLessThanOrEqual(parent.right);
      expect(evidence.top).toBeGreaterThan(parent.bottom);
      expect(edges.find((item) => item.id === edge.id)?.data).toMatchObject({ role: "stem" });
    }
  });

  it("never overlaps two cards", () => {
    const { nodes } = demoFlow();

    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        expect(overlaps(nodes[i], nodes[j]), `${nodes[i].id} overlaps ${nodes[j].id}`).toBe(false);
      }
    }
  });

  it("is deterministic", () => {
    const first = demoFlow().nodes.map((node) => [node.id, node.position]);
    const second = demoFlow().nodes.map((node) => [node.id, node.position]);

    expect(second).toEqual(first);
  });

  it("places every node of a dense or irregular graph without overlap", () => {
    const graph: ClaimGraph = {
      question: "Dense question?",
      graphSummary: "Dense fixture.",
      nodes: [
        { id: "q", kind: "question", title: "Dense question?", summary: "", sourceIds: [], snippetIds: [] },
        ...["a", "b", "c", "d"].map((id) => ({
          id: `claim_${id}`,
          kind: "claim" as const,
          title: `Claim ${id}`,
          summary: "",
          sourceIds: ["s"],
          snippetIds: ["n"]
        })),
        ...["a", "b", "c"].map((id) => ({
          id: `counter_${id}`,
          kind: "counterclaim" as const,
          title: `Counter ${id}`,
          summary: "",
          sourceIds: ["s"],
          snippetIds: ["n"]
        })),
        ...["a", "b", "c", "d"].map((id) => ({
          id: `gap_${id}`,
          kind: "gap" as const,
          title: `Gap ${id}`,
          summary: "",
          sourceIds: ["s"],
          snippetIds: ["n"]
        })),
        ...["1", "2", "3", "4", "5", "orphan"].map((id) => ({
          id: `e_${id}`,
          kind: "evidence" as const,
          title: `Evidence ${id}`,
          summary: "",
          sourceIds: ["s"],
          snippetIds: ["n"]
        }))
      ],
      edges: [
        { id: "x1", from: "e_1", to: "claim_a", relation: "supports", strength: 0.7 },
        { id: "x2", from: "e_2", to: "claim_a", relation: "supports", strength: 0.7 },
        { id: "x3", from: "e_3", to: "claim_a", relation: "refutes", strength: 0.7 },
        { id: "x4", from: "e_4", to: "counter_b", relation: "supports", strength: 0.7 },
        { id: "x5", from: "e_5", to: "gap_a", relation: "supports", strength: 0.7 },
        { id: "x6", from: "counter_a", to: "claim_b", relation: "refutes", strength: 0.9 },
        { id: "x7", from: "counter_c", to: "claim_d", relation: "refutes", strength: 0.4 },
        { id: "x8", from: "claim_c", to: "claim_a", relation: "qualifies", strength: 0.5 },
        { id: "x9", from: "gap_b", to: "counter_c", relation: "depends_on", strength: 0.5 }
      ],
      disagreementClusters: []
    };
    const { nodes, edges } = buildFlowGraph(graph);

    expect(nodes).toHaveLength(graph.nodes.length);
    expect(edges).toHaveLength(graph.edges.length);

    for (const node of nodes) {
      expect(Number.isFinite(node.position.x)).toBe(true);
      expect(Number.isFinite(node.position.y)).toBe(true);
    }

    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        expect(overlaps(nodes[i], nodes[j]), `${nodes[i].id} overlaps ${nodes[j].id}`).toBe(false);
      }
    }

    for (const edge of edges) {
      expect(edge.sourceHandle).toMatch(/-source$/);
      expect(edge.targetHandle).toMatch(/-target$/);
    }
  });
});

describe("edge paths", () => {
  it("routes a lane edge down, across, then down", () => {
    const waypoints = getRouteWaypoints(
      { kind: "lane", anchor: "source", offset: 40 },
      { x: 0, y: 0 },
      { x: 200, y: 120 }
    );

    expect(waypoints).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 40 },
      { x: 200, y: 40 },
      { x: 200, y: 120 }
    ]);
    expect(getRouteLabelPoint(waypoints)).toEqual({ x: 100, y: 40 });
  });

  it("starts and ends exactly on the given points and rounds the corners", () => {
    const path = buildRoundedPath([
      { x: 0, y: 0 },
      { x: 0, y: 40 },
      { x: 200, y: 40 }
    ]);

    expect(path.startsWith("M 0 0")).toBe(true);
    expect(path.endsWith("L 200 40")).toBe(true);
    expect(path).toContain("Q 0 40");
  });

  it("collapses to a straight line when the points are collinear or repeated", () => {
    expect(
      buildRoundedPath([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 50, y: 0 }
      ])
    ).toBe("M 0 0 L 50 0");
    expect(buildRoundedPath([{ x: 1, y: 1 }])).toBe("");
  });
});
