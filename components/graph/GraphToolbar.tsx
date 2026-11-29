"use client";

import type { RefObject } from "react";
import type { NodeKind } from "@/types/claimgraph";

type FilterableKind = Exclude<NodeKind, "question">;
const KINDS: FilterableKind[] = ["claim", "counterclaim", "evidence", "gap"];

const KIND_LABELS: Record<FilterableKind, string> = {
  claim: "Claims",
  counterclaim: "Counterclaims",
  evidence: "Evidence",
  gap: "Open questions"
};
const KIND_SHORTCUTS: Record<FilterableKind, string> = {
  claim: "1",
  counterclaim: "2",
  evidence: "3",
  gap: "4"
};

export interface GraphToolbarKindCount {
  total: number;
  visible: number;
}

export interface GraphToolbarProps {
  strongestOnly: boolean;
  unresolvedOnly: boolean;
  canFocusUnresolved: boolean;
  hiddenKinds: NodeKind[];
  kindCounts: Record<FilterableKind, GraphToolbarKindCount>;
  mobileFiltersOpen?: boolean;
  mobileFilterTriggerRef?: RefObject<HTMLButtonElement | null>;
  mobileFilterCloseButtonRef?: RefObject<HTMLButtonElement | null>;
  focusedClusterId?: string | null;
  focusedClusterTitle?: string | null;
  focusedClusterIndex?: number;
  clusterCount?: number;
  clusterOptions?: Array<{
    id: string;
    title: string;
    score: number;
  }>;
  onToggleStrongest: () => void;
  onToggleUnresolved: () => void;
  onSelectCluster?: (clusterId: string) => void;
  onPreviousCluster?: () => void;
  onNextCluster?: () => void;
  onToggleKind: (kind: NodeKind) => void;
  onResetView: () => void;
  onOpenMobileFilters?: () => void;
  onCloseMobileFilters?: () => void;
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function KindFilterButtons({
  hiddenKinds,
  kindCounts,
  onToggleKind
}: {
  hiddenKinds: NodeKind[];
  kindCounts: Record<FilterableKind, GraphToolbarKindCount>;
  onToggleKind: (kind: NodeKind) => void;
}) {
  return (
    <>
      {KINDS.map((kind) => {
        const hidden = hiddenKinds.includes(kind);
        const counts = kindCounts[kind];
        const visibleSummary = counts.total > 0 ? `${counts.visible}/${counts.total}` : "0/0";

        return (
          <button
            key={kind}
            type="button"
            className={`ws-chip ws-chip--${kind}`}
            onClick={() => onToggleKind(kind)}
            aria-pressed={!hidden}
            aria-keyshortcuts={KIND_SHORTCUTS[kind]}
            aria-label={`${KIND_LABELS[kind]} ${visibleSummary}`}
            title={`${hidden ? "Show" : "Hide"} ${KIND_LABELS[kind].toLowerCase()} (${KIND_SHORTCUTS[kind]})`}
          >
            <span className="ws-chip__marker" aria-hidden="true" />
            <span>{KIND_LABELS[kind]}</span>
            <span className="ws-chip__count">{counts.total}</span>
          </button>
        );
      })}
    </>
  );
}

/**
 * The map's one toolbar, in reading order: what to focus on, which conflict,
 * which kinds of card to show, and a way back to the whole map.
 */
export function GraphToolbar({
  strongestOnly,
  unresolvedOnly,
  canFocusUnresolved,
  hiddenKinds,
  kindCounts,
  mobileFiltersOpen = false,
  mobileFilterTriggerRef,
  mobileFilterCloseButtonRef,
  focusedClusterId,
  focusedClusterTitle,
  clusterCount = 0,
  clusterOptions = [],
  onToggleStrongest,
  onToggleUnresolved,
  onSelectCluster,
  onPreviousCluster,
  onNextCluster,
  onToggleKind,
  onResetView,
  onOpenMobileFilters,
  onCloseMobileFilters
}: GraphToolbarProps) {
  const showClusterPicker = strongestOnly && clusterCount > 1 && Boolean(onSelectCluster);

  return (
    <div className="ws-tools">
      <div className="ws-tools__focus" role="group" aria-label="Map focus">
        <button
          type="button"
          className="ws-seg"
          onClick={onToggleStrongest}
          aria-pressed={strongestOnly}
          aria-keyshortcuts="D"
          title="Focus the main conflict (D)"
        >
          Main conflict
        </button>
        <button
          type="button"
          className="ws-seg"
          onClick={onToggleUnresolved}
          disabled={!canFocusUnresolved}
          aria-pressed={unresolvedOnly}
          aria-keyshortcuts="U"
          title="Show only what is still open (U)"
        >
          Open questions
        </button>
      </div>

      {showClusterPicker ? (
        <div className="ws-tools__cluster">
          <button
            type="button"
            className="ws-icon"
            onClick={onPreviousCluster}
            aria-keyshortcuts="["
            aria-label="Previous conflict"
            title="Previous conflict ([)"
          >
            <Icon path="M15 6l-6 6 6 6" />
          </button>
          <select
            className="ws-tools__select"
            aria-label="Conflict"
            value={focusedClusterId ?? ""}
            onChange={(event) => onSelectCluster?.(event.target.value)}
          >
            {clusterOptions.map((cluster, index) => (
              <option key={cluster.id} value={cluster.id}>
                {`${index + 1} of ${clusterOptions.length}: ${cluster.title}`}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ws-icon"
            onClick={onNextCluster}
            aria-keyshortcuts="]"
            aria-label="Next conflict"
            title="Next conflict (])"
          >
            <Icon path="M9 6l6 6-6 6" />
          </button>
        </div>
      ) : null}
      {strongestOnly && focusedClusterTitle && clusterCount <= 1 ? (
        <span className="ws-tools__title">{focusedClusterTitle}</span>
      ) : null}

      <span className="ws-tools__divider" aria-hidden="true" />

      <div className="ws-tools__kinds" role="group" aria-label="Show on the map">
        <KindFilterButtons
          hiddenKinds={hiddenKinds}
          kindCounts={kindCounts}
          onToggleKind={onToggleKind}
        />
      </div>

      {onOpenMobileFilters ? (
        <button
          type="button"
          ref={mobileFilterTriggerRef}
          className="ws-icon ws-tools__filters-trigger"
          onClick={onOpenMobileFilters}
          aria-expanded={mobileFiltersOpen}
          aria-controls="workspace-mobile-filter-sheet"
          aria-label="Filters"
        >
          <Icon path="M4 7h16M7 12h10M10 17h4" />
        </button>
      ) : null}

      <button
        type="button"
        className="ws-icon"
        onClick={onResetView}
        aria-keyshortcuts="Escape"
        aria-label="Reset"
        title="Reset the map view (Escape)"
      >
        <Icon path="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" />
      </button>

      {mobileFiltersOpen ? (
        <section
          id="workspace-mobile-filter-sheet"
          className="ws-tools__sheet"
          aria-label="Map filters"
        >
          <div className="ws-tools__sheet-header">
            <h2>Show on the map</h2>
            <button
              type="button"
              ref={mobileFilterCloseButtonRef}
              className="ws-btn ws-btn--ghost"
              onClick={onCloseMobileFilters}
            >
              Close
            </button>
          </div>
          <div className="ws-tools__sheet-grid">
            <KindFilterButtons
              hiddenKinds={hiddenKinds}
              kindCounts={kindCounts}
              onToggleKind={onToggleKind}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
