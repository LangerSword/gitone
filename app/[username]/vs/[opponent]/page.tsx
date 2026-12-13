import type { Metadata } from "next";
import {Recovery} from "@/components/Recovery";
import { notFound } from "next/navigation";
import { computeDuel } from "@/lib/duel";
import { loadCard } from "@/lib/scout";
import type { GithubError } from "@/lib/github/client";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SupportPills } from "@/components/SupportPills";

import { DuelView } from "@/components/DuelView";
import { WarmOnView } from "@/components/WarmOnView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; opponent: string }>;
}): Promise<Metadata> {
  const { username, opponent } = await params;
  const profiles=await Promise.all([loadCard(username),loadCard(opponent)]);
  if(profiles.some(r=>'error' in r))return {title:'Duel unavailable',robots:{index:false,follow:false},openGraph:{images:['/og-root-v6.png']},twitter:{card:'summary_large_image',images:['/og-root-v6.png']}};
  const description = `🏁 ${username} vs ${opponent} on gitone — a GitHub scout duel, sector by sector. Who wins the grid?`;
  return {
    title: `${username} vs ${opponent}`,
    alternates:{canonical:`/${username}/vs/${opponent}`},
    description,
    openGraph: {
      title: `${username} vs ${opponent} · gitone`,
      description,
      images: [`/${username}/vs/${opponent}/opengraph-image?ogv=12`],
    },
    twitter: { card: "summary_large_image", title: `${username} vs ${opponent} · gitone`, description, images: [`/${username}/vs/${opponent}/opengraph-image?ogv=12`] },
  };
}

export default async function VsPage({
  params,
}: {
  params: Promise<{ username: string; opponent: string }>;
}) {
  const { username, opponent } = await params;
  const [a,b]=await Promise.all([loadCard(username),loadCard(opponent)]);

  if ("error" in a || "error" in b) {
    const errRes = "error" in a ? a : (b as { error: GithubError });
    const err = errRes.error;
    if (err.type === "notfound" || err.type === "invalid") notFound();
    return <Recovery kind="retry"/>;
  }

  const duel = computeDuel(a.card, b.card);

  // The server loads both cards and computes the duel; the broadcast itself
  // (walkout → live shootout → chequered flag → settled) is a client reveal.
  return (
    <main
      className="race-page flex min-h-screen flex-col"
      style={{ "--livery": duel.challenger.constructor.color } as React.CSSProperties}
    >
      <SiteHeader back backHref={`/${duel.challenger.login}`} backLabel="← BACK TO THE REPORT" />
      <DuelView duel={duel} />
      <WarmOnView kind="teaser" a={duel.challenger.login} b={duel.opponent.login} selector="[data-duel-container]" delay={800} />
      <div className="checker h-2 opacity-30" aria-hidden/>
      <SiteFooter />
      <aside className="partners"><SupportPills /></aside>
    </main>
  );
}