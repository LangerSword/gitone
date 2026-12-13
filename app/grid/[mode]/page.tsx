import { notFound } from "next/navigation";
import { Paddock } from "@/components/Paddock";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import "./club.css";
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
