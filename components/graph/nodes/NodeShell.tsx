import { Fragment } from "react";
import { Handle, Position } from "@xyflow/react";
import type { CSSProperties, PropsWithChildren } from "react";
import type { HandleSide } from "@/lib/graph/layout";

export interface NodeShellProps extends PropsWithChildren {
  tone: "question" | "claim" | "counterclaim" | "evidence" | "gap";
  kindLabel: string;
  title: string;
  summary: string;
  stance?: string;
  confidence?: number;
  sourceCount?: number;
  selected?: boolean;
  sourcePosition?: Position;
  targetPosition?: Position;
}

/**
 * Connection points the layout routes edges through. "top-alt" and
 * "bottom-rail" sit off-centre so lines that share a card edge do not overlap.
 */
const HANDLES: Array<{ side: HandleSide; position: Position; style?: CSSProperties }> = [
  { side: "top", position: Position.Top },
  { side: "top-alt", position: Position.Top, style: { left: "78%" } },
  { side: "bottom", position: Position.Bottom },
  { side: "bottom-rail", position: Position.Bottom, style: { left: 18 } },
  { side: "left", position: Position.Left },
  { side: "right", position: Position.Right }
];

export function NodeShell({
  tone,
  kindLabel,
  title,
  summary,
  stance,
  sourceCount,
  selected
}: NodeShellProps) {
  const normalizedSummary = summary.trim();
  const showSummary =
    tone === "question" &&
    normalizedSummary.length > 0 &&
    normalizedSummary.toLowerCase() !== title.trim().toLowerCase();
  const showFooter = typeof sourceCount === "number" && sourceCount > 0;
  const hiddenHandleStyle: CSSProperties = {
    width: 1,
    height: 1,
    minWidth: 0,
    minHeight: 0,
    opacity: 0,
    pointerEvents: "none",
    border: 0,
    background: "transparent"
  };

  return (
    <div
      className={[
        "graph-node",
        `graph-node--${tone}`,
        selected ? "graph-node--selected" : ""
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {HANDLES.map((handle) => (
        <Fragment key={handle.side}>
          <Handle
            id={`${handle.side}-target`}
            type="target"
            position={handle.position}
            isConnectable={false}
            style={{ ...hiddenHandleStyle, ...handle.style }}
          />
          <Handle
            id={`${handle.side}-source`}
            type="source"
            position={handle.position}
            isConnectable={false}
            style={{ ...hiddenHandleStyle, ...handle.style }}
          />
        </Fragment>
      ))}
      <div className="graph-node__accent" aria-hidden="true" />
      <div className="graph-node__header">
        <span className="graph-node__kind">{kindLabel}</span>
        {stance ? <span className="graph-node__badge">{stance}</span> : null}
      </div>
      <h3 className="graph-node__title">{title}</h3>
      {showSummary ? <p className="graph-node__summary">{normalizedSummary}</p> : null}
      {showFooter ? (
        <div className="graph-node__footer">
          <span
            className="graph-node__meta"
            aria-label={`${sourceCount} linked source${sourceCount === 1 ? "" : "s"}`}
          >
            <span className="graph-node__meta-dot" aria-hidden="true" />
            {sourceCount} source{sourceCount === 1 ? "" : "s"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
