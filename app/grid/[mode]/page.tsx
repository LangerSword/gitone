import { notFound } from "next/navigation";
import { Paddock } from "@/components/Paddock";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import "./club.css";
const previews = {
  garage: [
    "Driver garage",
    "Collect driver cards, unlock special finishes and track your rating history.",
  ],
  weekly: [
    "Weekly championship",
    "Follow the race for 70 points across seven days of GitHub activity.",
  ],
  weekend: [
    "Organization weekend",
    "Race the public members of a GitHub organization and replay the standings.",
  ],
};
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string }>;
  searchParams: Promise<{ org?: string }>;
}) {
  const { mode } = await params;
  if (!Object.hasOwn(previews, mode)) return {title:"Page not found",robots:{index:false,follow:false}};
  const [name, description] = previews[mode as keyof typeof previews];
  const { org } = await searchParams;
  const handle =
    mode === "weekend" &&
    typeof org === "string" &&
    /^[a-z0-9-]{1,39}$/i.test(org)
      ? org
      : null;
  const title = handle ? `@${handle} · ${name}` : name;
  const url = `/grid/${mode}${handle ? "?org=" + handle : ""}`;
  const images = [
    { url: `/og-${mode}-v6.png`, width: 1200, height: 630, alt: name },
  ];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title: `${title} · GitOne`, description, url, images },
    twitter: {
      card: "summary_large_image",
      title: `${title} · GitOne`,
      description,
      images,
    },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ mode: string }>;
}) {
  const { mode } = await params;
  const view =
    mode === "garage"
      ? "save"
      : mode === "weekly"
        ? "enter"
        : mode === "weekend"
          ? "org"
          : null;
  if (!view) notFound();
  return (
    <main className="club-page">
      <SiteHeader back />
      <Paddock key={view} mode={view} />
      <SiteFooter />
    </main>
  );
}
