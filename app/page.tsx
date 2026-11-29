import { visitorMayCreateMaps } from "@/lib/server/guest-access";
import { HomeSidebar } from "@/components/home/HomeSidebar";
import Link from "next/link";
import { getClaimGraphRuntimeConfig, getClaimGraphRuntimeInfo } from "@/lib/claimgraph/config";
import { QuestionComposer } from "@/components/workspace/QuestionComposer";
import { DEFAULT_DEMO_QUESTION } from "@/lib/demo/graph-template";
import { publicBetaPrivacyCopy } from "@/lib/server/public-beta-policy";
import { isHostedFullModeFileIntakeBlocked } from "@/lib/server/provider-file-retention";

export const dynamic = "force-dynamic";

const exampleQuestions = [
  "Should cities ban cars downtown?",
  "Should schools start later?",
  "Should companies require office days?"
];

export default async function HomePage() {
  const runtime = getClaimGraphRuntimeInfo();
  const runtimeConfig = getClaimGraphRuntimeConfig();
  const canCreateMaps = await visitorMayCreateMaps();
  const supportsFileIntake = !isHostedFullModeFileIntakeBlocked({
    mode: runtime.mode
  });
  const manualSourceLabel = runtime.supportsUrlIntake
    ? supportsFileIntake ? "links or files" : "public links"
    : supportsFileIntake ? "files" : null;
  const intakeDescription = manualSourceLabel
    ? `Ask a contested question. Add ${manualSourceLabel} when you want stronger grounding.`
    : runtime.supportsWebSearch
      ? "Ask a contested question. ClaimGraph can search the public web for grounding."
      : "Ask a contested question to create an argument map you can inspect.";

  return (
    <main className="landing-shell landing-shell--minimal home">
      <HomeSidebar privacyNotice={publicBetaPrivacyCopy()} canCreateMaps={canCreateMaps} />

      <div className="home__main">
        <header className="home__header">
          <Link href="/workspace/demo" className="minimal-home__demo-link">
            Open demo
          </Link>
        </header>

        <section className="minimal-home" aria-labelledby="minimal-home-title">
          <div className="minimal-home__center" id="map-question">
            <h1 id="minimal-home-title">What disagreement should we map?</h1>
            <p className="minimal-home__lede">
              {canCreateMaps
                ? intakeDescription
                : "ClaimGraph turns a contested question into a map of claims, counterclaims and evidence. Explore the demo map to see how it works."}
            </p>
            <QuestionComposer
              variant="command"
              defaultQuestion=""
              runtime={{
                supportsUrlIntake: runtime.supportsUrlIntake,
                supportsWebSearch: runtime.supportsWebSearch,
                supportsFileIntake
              }}
              defaultSettings={runtimeConfig.defaultWorkspaceSettings}
              exampleQuestions={canCreateMaps ? exampleQuestions : []}
              locked={!canCreateMaps}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
