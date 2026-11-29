import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Bricolage_Grotesque, Newsreader } from "next/font/google";
import { DevEntry } from "@/components/dev/DevEntry";
import { THEME_INIT_SCRIPT } from "@/components/ui/ThemeToggle";
import { ensureAnalysisRuntimeBootstrapped } from "@/lib/server/analyze-runner";
import { isHostedStorageDriverSelected } from "@/lib/server/storage/config";
import "./globals.css";

// Display type for the few large lines; an italic serif for quoted sources,
// so an excerpt never reads as something ClaimGraph said.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-bricolage",
  display: "swap"
});
const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400"],
  style: ["italic"],
  variable: "--font-newsreader",
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL("https://claim-graph.vercel.app"),
  applicationName: "ClaimGraph",
  title: "ClaimGraph | Visual argument mapping",
  description:
    "Graph-first analysis workspace for claims, counterclaims, evidence, gaps, and auditable provenance.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" }
    ],
    apple: "/apple-icon.png"
  },
  openGraph: {
    type: "website",
    siteName: "ClaimGraph",
    title: "ClaimGraph | Map the disagreement",
    description:
      "Turn difficult questions and source material into an inspectable map of claims, counterclaims, evidence, and unresolved gaps.",
    images: [
      {
        url: "/brand/github-social-preview.png",
        width: 1280,
        height: 640,
        alt: "ClaimGraph visual argument mapping"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "ClaimGraph | Map the disagreement",
    description:
      "Visual argument mapping with inspectable claims, counterclaims, evidence, provenance, and gaps.",
    images: ["/brand/github-social-preview.png"]
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (!isHostedStorageDriverSelected()) {
    ensureAnalysisRuntimeBootstrapped();
  }

  const showDevEntry = process.env.CLAIMGRAPH_SHOW_DEV_ENTRY === "true";

  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} ${bricolage.variable} ${newsreader.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {children}
        {showDevEntry ? <DevEntry /> : null}
      </body>
    </html>
  );
}
