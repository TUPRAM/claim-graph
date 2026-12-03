import { rmSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDevPasswordHash,
  createDevSessionCookieValue,
  DEV_SESSION_COOKIE_NAME
} from "@/lib/server/dev-auth";
import {
  ACCOUNT_REQUIRED_CODE,
  getGuestAccessPolicy,
  requireFileUploadAccess,
  requireLiveAnalysisAccess,
  requireMapCreationAccess
} from "@/lib/server/guest-access";
import {
  WORKSPACE_WRITE_CAPABILITY_HEADER,
  generateWorkspaceWriteCapability
} from "@/lib/server/workspace-capability";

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

  it("refuses map creation, live analysis and uploads for a guest", async () => {
    for (const check of [
      requireMapCreationAccess,
      requireLiveAnalysisAccess,
      requireFileUploadAccess
    ]) {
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
    expect(requireFileUploadAccess(request)).toBeNull();
  });

  it("does not accept a forged developer cookie", () => {
    const request = guestRequest("/api/workspaces", {
      headers: { cookie: `${DEV_SESSION_COOKIE_NAME}=not-a-real-session` }
    });

    expect(requireMapCreationAccess(request)?.status).toBe(403);
    expect(requireFileUploadAccess(request)?.status).toBe(403);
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
    expect(requireFileUploadAccess(guestRequest("/api/workspaces/x/files"))).toBeNull();
  });
});

describe("guest access for maps made before the lock", () => {
  const saved = { ...process.env };
  const testDataDir = path.join(
    process.cwd(),
    "runtime_data",
    "test_state",
    "guest-access-legacy-maps"
  );

  beforeEach(() => {
    process.env.CLAIMGRAPH_DATA_DIR = testDataDir;
    process.env.DEV_MODE_SESSION_SECRET = "s".repeat(48);
    process.env.DEV_MODE_PASSWORD_HASH = createDevPasswordHash("operator-password");
    rmSync(testDataDir, { recursive: true, force: true });
  });

  afterEach(async () => {
    const { resetStoreForTests } = await import("@/lib/server/store");
    resetStoreForTests();
    rmSync(testDataDir, { recursive: true, force: true });
    process.env = { ...saved };
    vi.resetModules();
  });

  function workspaceContext(workspaceId: string) {
    return { params: Promise.resolve({ workspaceId }) };
  }

  function uploadRequest(workspaceId: string, headers: Record<string, string>) {
    const form = new FormData();
    form.append(
      "files",
      new File(["Grounded source note"], "source.txt", { type: "text/plain" })
    );

    return guestRequest(`/api/workspaces/${workspaceId}/files`, {
      headers,
      body: form
    });
  }

  // A map created while guests were still allowed to create one. Its owner
  // keeps the write capability after the policy is locked.
  async function createPreLockWorkspace() {
    process.env.CLAIMGRAPH_GUEST_ACCESS = "open";
    const { resetStoreForTests } = await import("@/lib/server/store");
    resetStoreForTests();
    const { POST: createWorkspace } = await import("@/app/api/workspaces/route");
    const capability = generateWorkspaceWriteCapability();
    const response = await createWorkspace(
      guestRequest("/api/workspaces", {
        headers: {
          "content-type": "application/json",
          [WORKSPACE_WRITE_CAPABILITY_HEADER]: capability
        },
        body: JSON.stringify({ question: "Should cities ban cars downtown?" })
      })
    );

    expect(response.status).toBe(200);
    const { workspaceId } = (await response.json()) as { workspaceId: string };
    delete process.env.CLAIMGRAPH_GUEST_ACCESS;

    return { workspaceId, capability };
  }

  it("refuses an upload from a guest holding a valid write capability", async () => {
    const { workspaceId, capability } = await createPreLockWorkspace();
    const { POST: uploadFiles } = await import(
      "@/app/api/workspaces/[workspaceId]/files/route"
    );
    const { localClaimGraphStore } = await import("@/lib/server/storage/local-store");

    const response = await uploadFiles(
      uploadRequest(workspaceId, { [WORKSPACE_WRITE_CAPABILITY_HEADER]: capability }),
      workspaceContext(workspaceId)
    );

    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe(ACCOUNT_REQUIRED_CODE);
    expect(await localClaimGraphStore.getWorkspaceFiles(workspaceId)).toHaveLength(0);
  });

  it("still lets a signed-in developer session upload to that map", async () => {
    const { workspaceId, capability } = await createPreLockWorkspace();
    const { POST: uploadFiles } = await import(
      "@/app/api/workspaces/[workspaceId]/files/route"
    );

    const response = await uploadFiles(
      uploadRequest(workspaceId, {
        [WORKSPACE_WRITE_CAPABILITY_HEADER]: capability,
        cookie: `${DEV_SESSION_COOKIE_NAME}=${createDevSessionCookieValue()}`
      }),
      workspaceContext(workspaceId)
    );

    expect(response.status).toBe(200);
    expect((await response.json()).files).toHaveLength(1);
  });

  it("still lets the capability holder upload when the policy is open", async () => {
    const { workspaceId, capability } = await createPreLockWorkspace();
    process.env.CLAIMGRAPH_GUEST_ACCESS = "open";
    const { POST: uploadFiles } = await import(
      "@/app/api/workspaces/[workspaceId]/files/route"
    );

    const response = await uploadFiles(
      uploadRequest(workspaceId, { [WORKSPACE_WRITE_CAPABILITY_HEADER]: capability }),
      workspaceContext(workspaceId)
    );

    expect(response.status).toBe(200);
  });

  it("still lets the capability holder delete the map they made", async () => {
    const { workspaceId, capability } = await createPreLockWorkspace();
    const { DELETE: deleteWorkspace } = await import(
      "@/app/api/workspaces/[workspaceId]/route"
    );
    const { localClaimGraphStore } = await import("@/lib/server/storage/local-store");

    const response = await deleteWorkspace(
      guestRequest(`/api/workspaces/${workspaceId}`, {
        method: "DELETE",
        headers: { [WORKSPACE_WRITE_CAPABILITY_HEADER]: capability }
      }),
      workspaceContext(workspaceId)
    );

    expect(response.status).toBe(200);
    expect(await localClaimGraphStore.getWorkspace(workspaceId)).toBeNull();
  });
});
