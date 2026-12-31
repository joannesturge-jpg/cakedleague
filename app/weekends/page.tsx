import type { Metadata, Viewport } from "next";
import { prisma } from "@/lib/prisma";
import { getMember } from "@/lib/weekends/auth";
import { loadState } from "@/lib/weekends/state";
import { App } from "./App";
import "./weekends.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Weekend Club",
  description: "Our weekends, all in one place.",
  robots: { index: false, follow: false },
  manifest: "/weekend-club/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Weekend Club", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#eea256",
};

export default async function WeekendsPage({ searchParams }: { searchParams: { invite?: string } }) {
  const me = await getMember();
  const invite = typeof searchParams.invite === "string" ? searchParams.invite : "";
  const firstEver = !me && !(await prisma.weekendGroup.findUnique({ where: { id: "main" } }));
  return <App initial={me ? await loadState(me.id) : null} invite={invite} firstEver={firstEver} />;
}
