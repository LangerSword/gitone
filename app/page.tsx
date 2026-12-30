import type { Metadata } from "next";

import { Grid } from "@/components/Grid";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SupportPills } from "@/components/SupportPills";
import { getRepoStars } from "@/lib/github/stars";
import { getScoutCount } from "@/lib/analytics";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Static shell, revalidated; the two counts are the only server data and both
// degrade to null. No client fetch on first paint.
export const revalidate = 120;

export default async function Home() {
  const [stars, scoutCount] = await Promise.all([getRepoStars(), getScoutCount()]);

  return (
    <main className="garage flex min-h-dvh flex-col">
      <SiteHeader stars={stars} />
      <Grid scoutCount={scoutCount}>
        <>
          <h1 className="display">Race your<br/><em>GitHub</em></h1>
          <p>Get your rating out of 99 or race a rival across six sectors</p>
        </>
      </Grid>
      <div className="checker h-2 opacity-40" />
      <SiteFooter />
      <aside className="partners"><SupportPills /></aside>

      {/* structured data — SoftwareApplication so search engines and answer
          engines both resolve what this is, who makes it, and where it lives */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "GitOne",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web",
            description:
              "Turn any GitHub profile into an F1 26 driver card. EXP, RAC, AWA and PAC scored live from real commits, PRs and reviews, then raced head-to-head.",
            url: "https://gitone.langersword.in",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            sameAs: ["https://github.com/LangerSword/gitone", "https://x.com/langersword"],
            author: { "@type": "Person", name: "Lakshaya Sharma", url: "https://langersword.in" },
          }),
        }}
      />
    </main>
  );
}
