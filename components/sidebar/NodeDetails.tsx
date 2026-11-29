"use client";

import { useMemo } from "react";
import {
  formatPublicSnippetRationale,
  formatPublicSourceReference,
  getSnippetPublicText
} from "@/lib/provenance/public-provenance";
import { getSnippetOriginLabel, resolveSnippetOrigin } from "@/lib/provenance/snippets";
import { getSourceNoteLimitation } from "@/lib/provenance/source-notes";
import { isStarterDemoSnippet } from "@/lib/provenance/starter-demo";
import {
  buildSourceReviewFlags,
  formatGapTypeLabel,
  getNodeGapType,
  getNodeQualifiers
} from "@/lib/review/citation-context";
import {
  getNodeProvenance,
  getRelatedNodes,
  type RelatedNodeSummary
} from "@/lib/sidebar/inspection";
import type { ClaimGraph, GraphNode, NodeKind, Snippet, Source } from "@/types/claimgraph";

/**
 * The details panel for one selected map card.
 *
 * It answers four questions, in the order a reader asks them: what does this
 * say, how well is it supported, where does it come from, and what is it
 * connected to. Everything about the map as a whole (filters, saved views, the
 * conflict comparison) lives elsewhere.
 */

const KIND_LABEL: Record<NodeKind, string> = {
  question: "Question",
  claim: "Claim · for",
  counterclaim: "Counterclaim · against",
  evidence: "Evidence",
  gap: "Open question"
};

export function getNodeKindLabel(kind: NodeKind) {
  return KIND_LABEL[kind];
}

interface SupportReading {
  level: "none" | "thin" | "moderate" | "solid";
  label: string;
  detail: string;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function readSupport(node: GraphNode): SupportReading | null {
  if (node.kind === "question") {
    return null;
  }

  const sources = node.sourceIds.length;
  const excerpts = node.snippetIds.length;
  const detail = `${plural(sources, "source")}, ${plural(excerpts, "excerpt")}`;

  if (!sources || !excerpts) {
    return { level: "none", label: "No sources attached", detail };
  }

  if (sources === 1 && excerpts === 1) {
    return { level: "thin", label: "Thin", detail };
  }

  if (sources === 1) {
    return { level: "moderate", label: "Single source", detail };
  }

  return { level: "solid", label: "Several sources", detail };
}

interface ConnectionGroup {
  label: string;
  items: GraphNode[];
}

function connectionLabel(self: GraphNode, related: RelatedNodeSummary) {
  const other = related.node;
  const outgoing = related.direction === "outgoing";

  if (self.kind === "question") {
    if (other.kind === "claim") {
      return "Arguments for";
    }

    if (other.kind === "counterclaim") {
      return "Arguments against";
    }

    return other.kind === "gap" ? "Open questions" : "Related";
  }

  if (self.kind === "gap") {
    return "Affects";
  }

  if (other.kind === "gap") {
    return "Depends on";
  }

  switch (related.relation) {
    case "supports":
      if (other.kind === "question") {
        return "Answers";
      }

      return outgoing ? "Supports" : "Backed by";
    case "refutes":
      if (other.kind === "question") {
        return "Answers";
      }

      return outgoing ? "Argues against" : "Challenged by";
    case "qualifies":
      return outgoing ? "Qualifies" : "Qualified by";
    case "depends_on":
      return outgoing ? "Depends on" : "Needed by";
  }
}

const CONNECTION_ORDER = [
  "Arguments for",
  "Arguments against",
  "Open questions",
  "Argues against",
  "Challenged by",
  "Depends on",
  "Backed by",
  "Supports",
  "Qualified by",
  "Qualifies",
  "Needed by",
  "Affects",
  "Answers"
];

export function groupConnections(self: GraphNode, related: RelatedNodeSummary[]) {
  const groups = new Map<string, GraphNode[]>();

  for (const item of related) {
    const label = connectionLabel(self, item);
    const items = groups.get(label) ?? [];

    if (!items.some((node) => node.id === item.node.id)) {
      items.push(item.node);
    }

    groups.set(label, items);
  }

  return [...groups.entries()]
    .map(([label, items]): ConnectionGroup => ({ label, items }))
    .sort(
      (left, right) =>
        CONNECTION_ORDER.indexOf(left.label) - CONNECTION_ORDER.indexOf(right.label)
    );
}

function snippetLocation(snippet: Snippet) {
  const parts: string[] = [];

  if (snippet.locationLabel) {
    parts.push(snippet.locationLabel);
  }

  if (typeof snippet.pageNumber === "number") {
    parts.push(`page ${snippet.pageNumber}`);
  }

  if (typeof snippet.offsetStart === "number" && typeof snippet.offsetEnd === "number") {
    parts.push(`offset ${snippet.offsetStart}-${snippet.offsetEnd}`);
  }

  return parts.length ? `Location: ${parts.join(" / ")}` : null;
}

function EvidenceItem({ snippet, source }: { snippet: Snippet; source?: Source }) {
  const origin = resolveSnippetOrigin(snippet, source);
  const rationale = formatPublicSnippetRationale(snippet.rationale, origin);
  const location = snippetLocation(snippet);
  const limitations = source
    ? [
        ...buildSourceReviewFlags(source),
        ...(getSourceNoteLimitation(source, [snippet]) ? ["summarised by a source note"] : [])
      ]
    : [];

  return (
    <li className="node-details__evidence">
      <blockquote className="node-details__quote">{getSnippetPublicText(snippet)}</blockquote>
      <p className="node-details__source">
        {source?.url ? (
          <a href={source.url} target="_blank" rel="noreferrer">
            {source.title}
          </a>
        ) : (
          <span>{source?.title ?? "Unknown source"}</span>
        )}
      </p>
      <p className="node-details__facts">
        {source ? <span>{formatPublicSourceReference(source)}</span> : null}
        <span>{getSnippetOriginLabel(origin)}</span>
        {location ? <span>{location}</span> : null}
      </p>
      {rationale ? <p className="node-details__why">{rationale}</p> : null}
      {limitations.length ? (
        <p className="node-details__limits">Limits: {limitations.join("; ")}</p>
      ) : null}
    </li>
  );
}

export interface NodeDetailsProps {
  graph: ClaimGraph;
  node: GraphNode;
  sources: Source[];
  snippets: Snippet[];
  onSelectNode: (nodeId: string) => void;
}

export function NodeDetails({ graph, node, sources, snippets, onSelectNode }: NodeDetailsProps) {
  const provenance = useMemo(
    () => getNodeProvenance({ node, sources, snippets }),
    [node, snippets, sources]
  );
  const connections = useMemo(
    () => groupConnections(node, getRelatedNodes(graph, node.id)),
    [graph, node]
  );
  const support = readSupport(node);
  const qualifiers = getNodeQualifiers(node);
  const gapType = getNodeGapType(node);
  const sourceById = new Map(provenance.sources.map((source) => [source.id, source]));
  const allSample =
    provenance.snippets.length > 0 && provenance.snippets.every(isStarterDemoSnippet);
  const summary = node.summary.trim();
  const showSummary = summary && summary.toLowerCase() !== node.title.trim().toLowerCase();

  return (
    <div className="node-inspector node-details" data-node-kind={node.kind}>
      {showSummary || qualifiers.length || gapType ? (
        <section className="node-details__section" aria-label="Summary">
          <h3 className="node-details__heading">What it says</h3>
          {showSummary ? <p className="node-details__body">{summary}</p> : null}
          {gapType ? (
            <p className="node-details__note">Why it is open: {formatGapTypeLabel(gapType)}.</p>
          ) : null}
          {qualifiers.length ? (
            <ul className="node-details__qualifiers" aria-label="Scope and caveats">
              {qualifiers.map((qualifier) => (
                <li key={qualifier}>{qualifier}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {support ? (
        <section className="node-details__section" aria-label="Support">
          <h3 className="node-details__heading">How well supported</h3>
          <p className="node-details__support">
            <span className={`node-details__meter node-details__meter--${support.level}`} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className={`node-details__level node-details__level--${support.level}`}>
              {support.label}
            </span>
            <span className="node-details__support-detail">{support.detail}</span>
          </p>
          <p className="node-details__note">
            This describes how much sourced evidence stands behind the card. It is not a
            judgement of whether the card is true.
          </p>
        </section>
      ) : null}

      {node.kind !== "question" ? (
        <section className="node-details__section" aria-label="Evidence">
          <h3 className="node-details__heading">Where this came from</h3>
          {allSample ? (
            <p className="node-details__sample">
              Sample starter content. These are curated demo excerpts, not fetched citations.
            </p>
          ) : null}
          {provenance.snippets.length ? (
            <ul className="node-details__evidence-list">
              {provenance.snippets.map((snippet) => (
                <EvidenceItem
                  key={snippet.id}
                  snippet={snippet}
                  source={sourceById.get(snippet.sourceId)}
                />
              ))}
            </ul>
          ) : (
            <p className="node-details__note">
              No source excerpt is attached to this card, so it should not be treated as
              grounded.
            </p>
          )}
        </section>
      ) : null}

      {connections.length ? (
        <section className="node-details__section" aria-label="Connections">
          <h3 className="node-details__heading">Connected to</h3>
          {connections.map((group) => (
            <div key={group.label} className="node-details__group">
              <p className="node-details__group-label">{group.label}</p>
              <ul className="node-details__links">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="node-details__link"
                      data-node-kind={item.kind}
                      onClick={() => onSelectNode(item.id)}
                    >
                      <span className="node-details__link-kind">{KIND_LABEL[item.kind]}</span>
                      <span className="node-details__link-title">{item.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
