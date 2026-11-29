import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDevPasswordHash,
  createDevSessionCookieValue,
  DEV_SESSION_COOKIE_NAME
} from "@/lib/server/dev-auth";
import {
  ACCOUNT_REQUIRED_CODE,
  getGuestAccessPolicy,
  requireLiveAnalysisAccess,
  requireMapCreationAccess
} from "@/lib/server/guest-access";

const ORIGIN = "http://localhost:3000";

function guestRequest(path: string, init: RequestInit = {}) {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    ...init,
    headers: { origin: ORIGIN, ...(init.headers ?? {}) }
  });
}

describe("guest access policy", () => {
  const saved = { ...process.env };

  beforeEach(() => {
    // The suite default is "open"; these tests exercise the real default.
    delete process.env.CLAIMGRAPH_GUEST_ACCESS;
    process.env.DEV_MODE_SESSION_SECRET = "s".repeat(48);
    process.env.DEV_MODE_PASSWORD_HASH = createDevPasswordHash("operator-password");
  });

  afterEach(() => {
    process.env = { ...saved };
    vi.resetModules();
  });

  it("locks guests out unless the policy is explicitly open", () => {
    expect(getGuestAccessPolicy({})).toBe("demo-only");
    expect(getGuestAccessPolicy({ CLAIMGRAPH_GUEST_ACCESS: "" })).toBe("demo-only");
    expect(getGuestAccessPolicy({ CLAIMGRAPH_GUEST_ACCESS: "anything-else" })).toBe("demo-only");
    expect(getGuestAccessPolicy({ CLAIMGRAPH_GUEST_ACCESS: " OPEN " })).toBe("open");
  });

  it("refuses map creation and live analysis for a guest", async () => {
    for (const check of [requireMapCreationAccess, requireLiveAnalysisAccess]) {
      const response = check(guestRequest("/api/workspaces"));

      expect(response?.status).toBe(403);
      expect((await response!.json()).code).toBe(ACCOUNT_REQUIRED_CODE);
    }
  });

  it("allows a signed-in developer session", () => {
    const request = guestRequest("/api/workspaces", {
      headers: { cookie: `${DEV_SESSION_COOKIE_NAME}=${createDevSessionCookieValue()}` }
    });

    expect(requireMapCreationAccess(request)).toBeNull();
    expect(requireLiveAnalysisAccess(request)).toBeNull();
  });

  it("does not accept a forged developer cookie", () => {
    const request = guestRequest("/api/workspaces", {
      headers: { cookie: `${DEV_SESSION_COOKIE_NAME}=not-a-real-session` }
    });

    expect(requireMapCreationAccess(request)?.status).toBe(403);
  });

  it("rejects a guest at the create route before anything is stored", async () => {
    const { POST } = await import("@/app/api/workspaces/route");
    const response = await POST(
      guestRequest("/api/workspaces", {
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: "Should cities ban cars downtown?" })
      })
    );

    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe(ACCOUNT_REQUIRED_CODE);
  });

  it("rejects a guest at the analyze route for any map except the demo", async () => {
    const { POST } = await import("@/app/api/workspaces/[workspaceId]/analyze/route");
    const response = await POST(guestRequest("/api/workspaces/some-real-map/analyze"), {
      params: Promise.resolve({ workspaceId: "some-real-map" })
    });

    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe(ACCOUNT_REQUIRED_CODE);
  });

  it("lets everything through when the policy is open", () => {
    process.env.CLAIMGRAPH_GUEST_ACCESS = "open";

    expect(requireMapCreationAccess(guestRequest("/api/workspaces"))).toBeNull();
    expect(requireLiveAnalysisAccess(guestRequest("/api/workspaces/x/analyze"))).toBeNull();
  });
});
