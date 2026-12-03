import { NextResponse } from "next/server";
import { hasDevSessionFromCookies, hasDevSessionFromRequest } from "@/lib/server/dev-auth";

/**
 * What a visitor without an account may do.
 *
 * ClaimGraph has no accounts yet. Until it does, a visitor is a guest, and a
 * guest may only read: the demo map and maps shared by link. Creating a map,
 * starting analysis, uploading files and storing a PNG export copy are
 * refused, so a guest can never spend the deployment's own model-provider key
 * or add stored content.
 *
 * The upload and PNG checks matter for maps made before the lock: their owners
 * still hold a write capability, and without these checks they could keep
 * adding files or browser-supplied PNG bytes to object storage.
 * Removing data (deleting a file or a whole map, cancelling a run) stays open
 * to capability holders, so earlier owners can still clean up after
 * themselves.
 *
 * The default is the locked policy. `CLAIMGRAPH_GUEST_ACCESS=open` restores
 * the earlier behaviour (anyone may create and analyse) and is meant for local
 * development and automated tests only. A signed-in developer session is
 * always allowed, so the operator can still exercise the live path.
 */

export type GuestAccessPolicy = "demo-only" | "open";

export const ACCOUNT_REQUIRED_CODE = "account_required";

export function getGuestAccessPolicy(
  env: Record<string, string | undefined> = process.env
): GuestAccessPolicy {
  return env.CLAIMGRAPH_GUEST_ACCESS?.trim().toLowerCase() === "open" ? "open" : "demo-only";
}

function accountRequired(message: string) {
  return NextResponse.json(
    { error: message, code: ACCOUNT_REQUIRED_CODE },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}

function requestIsAllowed(request: Request) {
  return getGuestAccessPolicy() === "open" || hasDevSessionFromRequest(request);
}

/** Returns a 403 response when this request may not create a map, else null. */
export function requireMapCreationAccess(request: Request) {
  return requestIsAllowed(request)
    ? null
    : accountRequired(
        "Creating a map needs an account, and accounts are not available yet. The demo map is open to everyone."
      );
}

/** Returns a 403 response when this request may not start analysis, else null. */
export function requireLiveAnalysisAccess(request: Request) {
  return requestIsAllowed(request)
    ? null
    : accountRequired(
        "Building a map needs an account with its own model key, and accounts are not available yet."
      );
}

/** Returns a 403 response when this request may not upload files, else null. */
export function requireFileUploadAccess(request: Request) {
  return requestIsAllowed(request)
    ? null
    : accountRequired(
        "Adding files to a map needs an account, and accounts are not available yet."
      );
}

/**
 * Returns a 403 response when this request may not store a browser-captured
 * PNG export on the server, else null. The download itself happens in the
 * browser and is unaffected.
 */
export function requireExportArtifactStorageAccess(request: Request) {
  return requestIsAllowed(request)
    ? null
    : accountRequired(
        "Saving a PNG export on the server needs an account, and accounts are not available yet. Your download is not affected."
      );
}

/** For server components: may the current visitor create maps? */
export async function visitorMayCreateMaps() {
  return getGuestAccessPolicy() === "open" || (await hasDevSessionFromCookies());
}
