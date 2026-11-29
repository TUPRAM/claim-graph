import { MapPreview } from "@/components/home/MapPreview";

/**
 * The screen between asking a question and seeing its map. It keeps the
 * workspace's own shape (top bar, pegboard, cards) so the real map appears to
 * fill in rather than replace a blank page.
 */
export function WorkspaceLoading({
  message = "Drawing the map"
}: {
  message?: string;
}) {
  return (
    <main className="workspace-loading" aria-busy="true">
      <div className="workspace-loading__bar" aria-hidden="true">
        <span className="workspace-loading__mark" />
        <span className="workspace-loading__line workspace-loading__line--title" />
        <span className="workspace-loading__line workspace-loading__line--chip" />
        <span className="workspace-loading__spacer" />
        <span className="workspace-loading__line workspace-loading__line--button" />
        <span className="workspace-loading__line workspace-loading__line--button" />
      </div>
      <div className="workspace-loading__stage">
        <MapPreview skeleton label="The map is loading" />
      </div>
      <div className="workspace-loading__status" role="status">
        <span className="workspace-loading__spinner" aria-hidden="true" />
        <h1>{message}</h1>
        <p>Preparing workspace...</p>
      </div>
    </main>
  );
}
