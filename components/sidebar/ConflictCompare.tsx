"use client";

import { useMemo } from "react";
import { getSnippetPublicText } from "@/lib/provenance/public-provenance";
import { getInspectionCluster } from "@/lib/sidebar/inspection";
import type { ClaimGraph, GraphNode, Snippet, Source } from "@/types/claimgraph";

/**
 * The two sides of one conflict, set next to each other: what each side says,
 * the excerpts behind it, and the open questions the disagreement turns on.
 */

export interface ConflictCompareProps {
  graph: ClaimGraph;
  sources: Source[];
  snippets: Snippet[];
  clusters: Array<{ id: string; title: string }>;
  focusedClusterId: string | null;
  onSelectCluster: (clusterId: string) => void;
  onSelectNode: (nodeId: string) => void;
}

function Side({
  node,
  snippets,
  sourceById,
  onSelectNode
}: {
  node: GraphNode;
  snippets: Snippet[];
  sourceById: Map<string, Source>;
  onSelectNode: (nodeId: string) => void;
}) {
  const side = node.kind === "counterclaim" ? "against" : "for";

  return (
    <article className={`conflict__side conflict__side--${side}`}>
      <p className="conflict__side-label">{side === "for" ? "For" : "Against"}</p>
      <button type="button" className="conflict__side-title" onClick={() => onSelectNode(node.id)}>
        {node.title}
      </button>
      {node.summary.trim() ? <p className="conflict__side-summary">{node.summary}</p> : null}
      {snippets.length ? (
        <ul className="conflict__excerpts">
          {snippets.map((snippet) => (
            <li key={snippet.id}>
              <blockquote className="node-details__quote">{getSnippetPublicText(snippet)}</blockquote>
              <p className="node-details__source-meta">
                {sourceById.get(snippet.sourceId)?.title ?? "Unknown source"}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="node-details__note">No source excerpt is attached to this side.</p>
      )}
    </article>
  );
}

export function ConflictCompare({
  graph,
  sources,
  snippets,
  clusters,
  focusedClusterId,
  onSelectCluster,
  onSelectNode
}: ConflictCompareProps) {
  const inspection = useMemo(
    () =>
      getInspectionCluster({
        graph,
        selectedNodeId: null,
        focusClusterId: focusedClusterId,
        strongestOnly: true,
        sources,
        snippets
      }),
    [focusedClusterId, graph, snippets, sources]
  );

  if (!inspection) {
    return (
      <div className="conflict" aria-label="Conflict comparison">
        <p className="node-details__note">
          This map has no direct conflict between two positions yet, so there is nothing to
          compare.
        </p>
      </div>
    );
  }

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const index = Math.max(
    0,
    clusters.findIndex((cluster) => cluster.id === inspection.cluster.id)
  );
  const total = clusters.length;
  const step = (offset: number) => {
    const next = clusters[(index + offset + total) % total];

    if (next) {
      onSelectCluster(next.id);
    }
  };
  const sides = [inspection.leftClaim, inspection.rightClaim]
    .filter((node): node is GraphNode => Boolean(node))
    // "For" first, so the panel mirrors the map: claims left, counterclaims right.
    .sort((left, right) => (left.kind === "counterclaim" ? 1 : 0) - (right.kind === "counterclaim" ? 1 : 0));

  return (
    <section className="conflict" aria-label="Conflict comparison">
      <header className="conflict__header">
        <div className="conflict__count">
          <span>{total > 1 ? `Conflict ${index + 1} of ${total}` : "The conflict"}</span>
          {total > 1 ? (
            <span className="conflict__steps">
              <button type="button" className="ws-icon" aria-label="Compare previous conflict" onClick={() => step(-1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </button>
              <button type="button" className="ws-icon" aria-label="Compare next conflict" onClick={() => step(1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </span>
          ) : null}
        </div>
        <h3 className="conflict__title">{inspection.cluster.title}</h3>
        {inspection.cluster.explanation.trim() ? (
          <p className="conflict__why">{inspection.cluster.explanation}</p>
        ) : null}
      </header>

      <div className="conflict__sides">
        {sides.map((node) => (
          <Side
            key={node.id}
            node={node}
            snippets={node.id === inspection.leftClaim?.id ? inspection.leftSnippets : inspection.rightSnippets}
            sourceById={sourceById}
            onSelectNode={onSelectNode}
          />
        ))}
      </div>

      {inspection.unresolvedNodes.length ? (
        <div className="conflict__open">
          <h4 className="node-details__heading">It turns on</h4>
          <ul className="node-details__links">
            {inspection.unresolvedNodes.map((node) => (
              <li key={node.id}>
                <button
                  type="button"
                  className="node-details__link"
                  data-node-kind="gap"
                  onClick={() => onSelectNode(node.id)}
                >
                  <span className="node-details__link-kind">Open question</span>
                  <span className="node-details__link-title">{node.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
