import type { Metadata, Viewport } from "next";
import { prisma } from "@/lib/prisma";
import { getMember } from "@/lib/auth";
import { loadState } from "@/lib/state";
import { App } from "./App";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Weekend Club",
  description: "Our weekends, all in one place.",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Weekend Club", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fd9ac3",
};

export default async function WeekendsPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const query = await searchParams;
  const me = await getMember();
  const invite = typeof query.invite === "string" ? query.invite : "";
  const firstEver = !me && !(await prisma.weekendGroup.findUnique({ where: { id: "main" } }));
  return <App initial={me ? await loadState(me.id) : null} invite={invite} firstEver={firstEver} />;
}
