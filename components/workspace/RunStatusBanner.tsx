"use client";

import type { Run } from "@/types/claimgraph";
import type { PublicGraphQuality } from "@/lib/graph/public-quality";

interface RunStatusBannerProps {
  run: Run | null;
  starterMode: boolean;
  graphSourceLabel: string;
  publicGraphQuality: PublicGraphQuality;
  sourceCountLabel: string;
  nodeCount: number;
  openGapCount: number;
  strongestDisagreementScore: number | null;
}

function isActiveStatus(status?: Run["status"]): boolean {
  return (
    status === "queued" ||
    status === "ingesting" ||
    status === "gathering" ||
    status === "extracting" ||
    status === "assembling"
  );
}

function formatPercent(score: number | null): string | null {
  if (score === null || Number.isNaN(score)) {
    return null;
  }

  return `${Math.round(score * 100)}%`;
}

function buildStatus(
  run: Run | null,
  starterMode: boolean,
  publicGraphQuality: PublicGraphQuality,
  graphSourceLabel: string
): {
  label: string;
  tone: "ready" | "working" | "complete" | "warning";
  message: string;
} {
  if (isActiveStatus(run?.status)) {
    return {
      label: "Building graph",
      tone: "working",
      message: "ClaimGraph is reading the sources and updating the map.",
    };
  }

  if (run?.status === "failed") {
    return {
      label: "Not enough evidence",
      tone: "warning",
      message:
        "The graph could not be rebuilt from the current sources. The saved map remains available.",
    };
  }

  if (starterMode) {
    return {
      label: "Curated demo",
      tone: "ready",
      message:
        "This is sample starter data. Add sources and rebuild before treating it as evidence-backed.",
    };
  }

  if (run?.status === "completed") {
    return {
      label:
        graphSourceLabel === "Web-sourced graph" || publicGraphQuality.label !== "Graph complete"
          ? publicGraphQuality.label
          : "Graph complete",
      tone: publicGraphQuality.tone,
      message:
        graphSourceLabel === "Web-sourced graph" || publicGraphQuality.label !== "Graph complete"
          ? publicGraphQuality.message
          : "The map is ready to inspect.",
    };
  }

  if (run?.status === "canceled") {
    return {
      label: "Build canceled",
      tone: "warning",
      message: "The latest build was canceled. The saved map remains available.",
    };
  }

  return {
    label: "Ready",
    tone: "ready",
    message: "Add or review sources, then build the argument map.",
  };
}

/**
 * The map's status, folded into the top bar: a dot, a label and the source
 * count. The explanation and the remaining facts open on demand, so the bar
 * stays one line.
 */
export function RunStatusBanner({
  run,
  starterMode,
  graphSourceLabel,
  publicGraphQuality,
  sourceCountLabel,
  nodeCount,
  openGapCount,
  strongestDisagreementScore,
}: RunStatusBannerProps) {
  const strongestDisagreement = formatPercent(strongestDisagreementScore);
  const status = buildStatus(
    run,
    starterMode,
    publicGraphQuality,
    graphSourceLabel
  );
  const mainConflictLabel = strongestDisagreement
    ? `Main conflict ${strongestDisagreement}`
    : run?.status === "completed" && !starterMode
      ? "Main conflict not found"
      : "Main conflict pending";

  return (
    <details className={`ws-status ws-status--${status.tone}`}>
      <summary className="ws-status__summary" aria-label={`Map status: ${status.label}. Show details`}>
        <span className="ws-status__dot" aria-hidden="true" />
        <span className="ws-status__label">{status.label}</span>
        <span className="ws-status__count">{sourceCountLabel}</span>
      </summary>
      <div className="ws-status__body">
        <p className="ws-status__message">{status.message}</p>
        <ul className="ws-status__facts" aria-label="Map summary">
          <li>{nodeCount} cards</li>
          <li>{mainConflictLabel}</li>
          <li>
            {openGapCount} open question{openGapCount === 1 ? "" : "s"}
          </li>
        </ul>
      </div>
    </details>
  );
}
